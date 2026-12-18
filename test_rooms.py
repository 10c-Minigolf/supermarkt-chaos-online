import asyncio, aiohttp, os, io, zipfile

url = os.getenv('TEST_URL','http://127.0.0.1:8787')

async def main():
    async with aiohttp.ClientSession() as session:
        async def join(code='', error=False):
            ws = await session.ws_connect(url+'/ws')
            await ws.send_json(dict(t='join',room=code,name='Sam'))
            m = await ws.receive_json(timeout=4)
            assert m['t']==('error' if error else 'welcome'),m
            if error:
                await ws.close()
            return ws,m
        async def read(ws,t):
            m = await ws.receive_json(timeout=4)
            assert m['t']==t, m
            return m
        async def run():
            h,info = await join()
            key=info['room']
            assert info['role']=='host' and len(key)==6
            await read(h,'roster')
            guests=[]
            for n in range(3):
                g,m = await join(key.lower())
                guests.append(g)
                assert m['role']=='guest'
                for p in [h,*guests]:
                    assert len((await read(p,'roster'))['players'])==n+2
            await join(key,True)
            await g.send_json(dict(t='host-left',to=info['id']))
            await g.send_json(dict(t='pos',x=1,z=2,ry=0))
            assert (await read(h,'pos'))['from']==m['id']
            await h.send_json(dict(t='snap',money=123,room=key))
            for p in guests:
                assert (await read(p,'snap'))['room']==key
            await g.close()
            for p in [h,*guests[:2]]:
                await read(p,'peer-left')
                await read(p,'roster')
            g,_=await join(key)
            guests[2]=g
            for p in [h,*guests]:
                await read(p,'roster')
            await h.close()
            for p in guests:
                await read(p,'host-left')
                await p.close()
            await join(key,True)
            return key
        async with session.get(url+'/health') as r:
            assert (await r.json())['ok']
        async with session.get(url+'/crazygames.zip') as r:
            with zipfile.ZipFile(io.BytesIO(await r.read())) as z:
                assert z.testzip() is None and url.encode() in z.read('index.html')
        for _ in range(3):
            assert len(set(await asyncio.gather(*(run() for _ in range(10)))))==10
        print('PASS 3 rounds x 10 concurrent rooms')
asyncio.run(main())
