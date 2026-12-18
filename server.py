"""One asyncio process owns all ephemeral co-op rooms."""
import asyncio, json, os, secrets, time, io, zipfile, re
from pathlib import Path
from aiohttp import web, WSMsgType

GAME = Path(__file__).parent / 'game'
rooms = {}
alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
limit = int(os.getenv('MAX_ROOMS', '250'))

def code():
    while True:
        key = ''.join(secrets.choice(alphabet) for _ in range(6))
        if key not in rooms:
            return key

def roster(room):
    return [dict(id=i, name=p['name'], host=i==room['hostId'])
            for i,p in room['players'].items()]

def emit(room, data, target=None, skip=None):
    raw = json.dumps(data, ensure_ascii=True, separators=(',', ':'), allow_nan=False)
    for i,p in list(room['players'].items()):
        if i == skip or (target is not None and i != target):
            continue
        try:
            p['queue'].put_nowait(raw)
        except asyncio.QueueFull:
            p['writer'].cancel()

async def write(ws, queue):
    try:
        while True:
            await asyncio.wait_for(ws.send_str(await queue.get()), 8)
    finally:
        await ws.close()

def valid_guest(m):
    t = m['t']
    if t == 'pos':
        return all(type(m.get(k)) in (int,float) and abs(m[k]) < 1000 for k in ('x','z','ry'))
    if t in ('take','order','reg.scan','fill'):
        n = m.get('index' if t=='fill' else 'id')
        return type(n) is int and 0 <= n < 10000
    if t == 'reg.cash':
        return type(m.get('entered')) in (int,float) and 0 <= m['entered'] <= 10000000
    return t in ('return','reg.open','reg.card','reg.next','reg.close')

async def socket(req):
    ws = web.WebSocketResponse(heartbeat=25, max_msg_size=131072, compress=False, timeout=3)
    await ws.prepare(req)
    async def fail(msg):
        await ws.send_json(dict(t='error',msg=msg))
        return ws
    try:
        first = await ws.receive_str(timeout=12)
        join = json.loads(first) if len(first)<512 else None
    except (ValueError,TypeError,TimeoutError,RecursionError):
        return ws
    if not isinstance(join,dict) or join.get('t')!='join':
        return ws
    key = str(join.get('room','')).strip().upper()
    uid = secrets.token_hex(6)
    if key:
        if key not in rooms:
            return await fail('Raum nicht gefunden. Prüfe den Code oder frag den Host.')
        room = rooms[key]
        if len(room['players'])>=4:
            return await fail('Dieser Raum ist voll (4/4).')
    else:
        if len(rooms)>=limit:
            return await fail('Server ausgelastet. Bitte versuche es später erneut.')
        key = code()
        room = rooms[key] = dict(hostId=uid,players={})
    host = room['hostId']==uid
    name = re.sub(r'[^\w .-]', '', str(join.get('name',''))).strip()[:16] or 'Spieler'
    queue = asyncio.Queue(32)
    writer = asyncio.create_task(write(ws,queue))
    room['players'][uid] = dict(name=name,queue=queue,writer=writer,ws=ws)
    try:
        info = dict(players=roster(room),hostId=room['hostId'])
        emit(room,dict(t='welcome',id=uid,role='host' if host else 'guest',room=key,**info),target=uid)
        emit(room,dict(t='roster',**info))
        start, count, size = time.monotonic(),0,0
        async for packet in ws:
            if packet.type != WSMsgType.TEXT or rooms.get(key) is not room:
                break
            now = time.monotonic()
            if now-start>=1:
                start,count,size = now,0,0
            count += 1
            size += len(packet.data)
            if count>90 or size>(1500000 if host else 24000):
                break
            try:
                m = json.loads(packet.data)
                if not isinstance(m,dict) or not isinstance(m.get('t'),str):
                    continue
                m['from'] = uid
                if host and m['t'] in ('init','snap','toast','sale'):
                    emit(room,m,target=m.get('to'),skip=uid)
                elif not host and 'to' not in m and valid_guest(m):
                    emit(room,m,target=room['hostId'])
            except (ValueError,TypeError,RecursionError,OverflowError):
                break
    finally:
        room['players'].pop(uid,None)
        writer.cancel()
        if host:
            rooms.pop(key,None)
            peers = list(room['players'].values())
            async def end(p):
                try:
                    await asyncio.wait_for(p['ws'].send_json({'t':'host-left'}),2)
                finally:
                    await p['ws'].close()
            await asyncio.gather(*(end(p) for p in peers),return_exceptions=True)
        elif rooms.get(key) is room:
            emit(room,dict(t='peer-left',id=uid,name=name))
            emit(room,dict(t='roster',players=roster(room),hostId=room['hostId']))
        await asyncio.gather(writer,return_exceptions=True)
    return ws

async def health(req):
    return web.json_response({'ok':True})

async def home(req):
    return web.FileResponse(GAME/'index.html',headers={'Cache-Control':'no-store'})

def build(origin):
    if not re.fullmatch(r'https://[a-zA-Z0-9.-]+|http://(?:localhost|127\.0\.0\.1):\d+',origin):
        raise ValueError('Set PUBLIC_URL to an HTTPS origin')
    buf = io.BytesIO()
    with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED) as z:
        for path in GAME.rglob('*'):
            if path.is_file():
                data = path.read_bytes()
                if path.name=='index.html':
                    data=data.replace(b'data-server=""',f'data-server="{origin}"'.encode())
                z.writestr(path.relative_to(GAME).as_posix(),data)
    return buf.getvalue()

archive = None
async def download(req):
    global archive
    origin = os.getenv('PUBLIC_URL') or os.getenv('RENDER_EXTERNAL_URL')
    if not origin:
        raise web.HTTPServiceUnavailable(text='Für den Export PUBLIC_URL setzen.')
    if archive is None:
        archive = build(origin.rstrip('/'))
    return web.Response(body=archive,content_type='application/zip',
        headers={'Content-Disposition':'attachment; filename="Supermarkt-CrazyGames.zip"'})

app = web.Application()
app.add_routes([web.get('/',home), web.get('/health',health),web.get('/ws',socket),
                web.get('/crazygames.zip',download),web.static('/assets',GAME/'assets')])
if __name__=='__main__':
    web.run_app(app,host='0.0.0.0',port=int(os.getenv('PORT','8787')))
