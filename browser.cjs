const {chromium}=require('playwright'),assert=require('node:assert')
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME||chromium.executablePath(),args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
 const errors=[],pages=[]
 async function page(name,url='http://127.0.0.1:8800/'){
 const p=await b.newPage({viewport:{width:480,height:360}})
 pages.push(p)
 p.setDefaultTimeout(30000)
 p.on('pageerror',e=>{errors.push(e);console.log(name,e.stack.slice(0,480))})
 p.on('console',e=>{if(e.type()==='error')console.log(name,e.text().slice(0,150))})
 await p.route('https://sdk.crazygames.com/**',r=>r.fulfill({contentType:'text/javascript',body:'window.CrazyGames={SDK:{async init(){},game:{updateRoom(m){window.roomInfo=m},gameplayStart(){window.started=true}}}}'} ))
 p.messages=[]
 p.on('websocket',ws=>ws.on('framereceived',({payload})=>{const m=JSON.parse(payload);p.messages.push(m);if(!['pos','snap'].includes(m.t))console.log(name,m.t,m.msg||'')}))
 await p.goto(url);await p.fill('#nameInput',name);await p.click('#btnOnline');return p
 }
 try{
 let h=await page('Alex'),g=await page('Max','http://127.0.0.1:8787/')
 await h.fill('#storeNameInput','Berlin Markt');await h.click('#btnCreate');await h.waitForSelector('#roomCode')
 const code=await h.innerText('#roomCode');console.log(code)
 await g.fill('#roomInput','ABCDEF');await g.click('#btnJoin');await g.waitForSelector('#lobbyError')
 await g.fill('#roomInput',code.toLowerCase());await g.click('#btnJoin')
 await Promise.all([h,g].map(async p=>{await p.waitForSelector('#intro:not(.hidden),#hud:not(.hidden)',{state:'attached',timeout:90000});console.log('loaded');await p.keyboard.press('Space');await p.waitForSelector('#hud:not(.hidden)',{state:'attached',timeout:90000});assert.equal(await p.textContent('#introName'),'Berlin Markt');console.log(await p.innerText('#players'))}))
 assert.equal(await h.evaluate(()=>window.roomInfo.roomId),code);await g.bringToFront();await g.keyboard.down('w');for(let i=0;i<80;i++){if(h.messages.some(m=>m.t==="pos"&&m.z!==10.4)&&g.messages.some(m=>m.t==="snap"&&m.players.length===2))break;await g.waitForTimeout(500)};await g.keyboard.up('w')
 console.log('snaps',g.messages.filter(m=>m.t==='snap').length,'pos',h.messages.filter(m=>m.t==='pos').length)
 assert(g.messages.some(m=>m.t==='snap'&&m.players.length===2))
 assert(h.messages.some(m=>m.t==='pos'&&m.z!==10.4))
 const joinExtra=name=>{
 const ws=new WebSocket('ws://127.0.0.1:8787/ws')
 ws.onopen=()=>ws.send(JSON.stringify({t:'join',room:code,name}))
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.t==='welcome')ws.uid=m.id;if(m.t==='init')ws.ready=true}
 return ws
 }
 const third=joinExtra('Mia'),fourth=joinExtra('Tom')
 const until=async check=>{for(let i=0;i<150;i++){if(check())return;await g.waitForTimeout(200)}throw Error('Missing update')}
 await until(()=>third.ready&&fourth.ready)
 await h.waitForFunction(()=>window.roomInfo.isJoinable===false)
 const stock=g.messages.findLast(m=>m.t==='snap').warehouse
 const id=stock.findIndex(x=>x>0)
 assert(id>=0)
 third.send(JSON.stringify({t:'take',id}))
 await until(()=>g.messages.some(m=>m.t==='snap'&&m.players.some(p=>p.id===third.uid&&p.carry?.id===id)&&m.warehouse[id]<stock[id]))
 const index=g.messages.length
 third.close()
 await until(()=>g.messages.slice(index).some(m=>m.t==='snap'&&m.warehouse[id]===stock[id]))
 await h.waitForFunction(()=>window.roomInfo.isJoinable===true)
 fourth.close()
 console.log('Late join, stock, disconnect and room availability OK')
 await h.close();await g.waitForSelector('#restart');console.log(await g.innerText('#veilText'))
 assert.equal(errors.length,0);console.log('PASS')
 }catch(e){console.log(e);process.exitCode=1;for(const p of pages)if(!p.isClosed())console.log((await p.innerText('body')).slice(-370))}
 finally{await b.close()}
})()
