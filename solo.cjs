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
 const p=await page('Solo')
 await p.fill('#storeNameInput','Solo Shop')
 await p.click('#btnCreate');await p.waitForSelector('#roomCode');await p.click('#btnSoloAnyway')
 await p.waitForSelector('#intro:not(.hidden),#hud:not(.hidden)',{state:'attached',timeout:90000})
 await p.keyboard.press('Space');await p.waitForSelector('#hud:not(.hidden)',{state:'attached',timeout:90000})
 assert.equal(await p.innerText('#roomLabel'),'ALLEIN')
 assert.equal(await p.textContent('#introName'),'Solo Shop')
 assert.equal(errors.length,0);console.log('PASS')
 }catch(e){console.log(e);process.exitCode=1;for(const p of pages)if(!p.isClosed())console.log((await p.innerText('body')).slice(-370))}
 finally{await b.close()}
})()
