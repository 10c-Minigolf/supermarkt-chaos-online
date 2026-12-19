import { DurableObject } from "cloudflare:workers";

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>alphabet[x%32]).join('');
}
export default {
  async fetch(req,env){
    const u=new URL(req.url);
    if(u.pathname==='/health')return Response.json({ok:true});
    if(u.pathname!=='/ws')return env.ASSETS.fetch(req);
    if(req.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
    const key=(u.searchParams.get('room')||'').trim().toUpperCase();
    if(key&&!/^[A-HJ-NP-Z2-9]{6}$/.test(key))return new Response(null,{status:400});
    const code=key||newCode(); const id=env.ROOMS.idFromName(code); req=new Request(req);req.headers.set("X-Room-Code",code);
    return env.ROOMS.get(id).fetch(req);
  }
};
function allowed(m){
  if(m.t==='pos')return [m.x,m.z,m.ry].every(x=>Number.isFinite(x)&&Math.abs(x)<1000)
  if(['take','fill','order','reg.scan'].includes(m.t)){
    let n=m.t==='fill'?m.index:m.id
    return Number.isInteger(n)&&n>=0&&n<10000
  }
  if(m.t==='reg.cash')return Number.isFinite(m.entered)&&m.entered>=0&&m.entered<=1e7
  return ['return','reg.open','reg.card','reg.next','reg.close'].includes(m.t)
}

export class Room extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.members=new Map();
    for(const s of ctx.getWebSockets()){
      const p=s.deserializeAttachment();
      if(p?.joined)this.members.set(p.id,s);
    }
  }
  fetch(req){
    const [client,s]=Object.values(new WebSocketPair());
    const create=!new URL(req.url).searchParams.get('room');
    this.ctx.acceptWebSocket(s);
    s.serializeAttachment({key:req.headers.get("X-Room-Code"),create,joined:false,id:crypto.randomUUID().slice(0,12),start:Date.now(),count:0,size:0});
    return new Response(null,{status:101,webSocket:client});
  }
  send(s,m){try{s.send(JSON.stringify(m))}catch{}}
  reject(s,msg){this.send(s,{t:'error',msg});s.close(1000)}
  emit(m,skip='',to=''){
    const raw=JSON.stringify(m);
    for(const [id,s] of this.members)if(id!==skip&&(!to||to===id)){
      try{s.send(raw)}catch{}
    }
  }
  roster(){
    const players=[...this.members.values()].map(s=>{
      const {id,name,host,order}=s.deserializeAttachment();
      return {id,name,host,order};
    }).sort((a,b)=>a.order-b.order);
    return {players,hostId:players.find(p=>p.host)?.id};
  }
  webSocketMessage(s,raw){
    const p=s.deserializeAttachment();
    if(!p||typeof raw!=='string'||raw.length>(p.host?131072:512))return s.close(1008);
    const now=Date.now();
    if(now-p.start>=1000){p.count=p.size=0;p.start=now}
    if(++p.count>60||(p.size+=raw.length)>(p.host?1000000:24000))return s.close(1008);
    s.serializeAttachment(p);
    let m;
    try{m=JSON.parse(raw)}catch{return s.close(1008)}
    if(!m||typeof m.t!=='string')return;
    if(!p.joined){
      if(m.t!=='join')return s.close(1008);
      const key=p.key;
      if(p.create&&this.members.size)return this.reject(s,'Code belegt. Bitte erneut erstellen.');
      if(!p.create&&(!this.members.size||String(m.room).toUpperCase()!==key))
        return this.reject(s,'Raum nicht gefunden. Prüfe den Code oder frag den Host.');
      if(this.members.size>=4)return this.reject(s,'Dieser Raum ist voll (4/4).');
      p.name=String(m.name||'').replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,16)||'Spieler';
      p.host=p.create;p.joined=true;
      p.order=Math.max(0,...this.roster().players.map(x=>x.order))+1;
      s.serializeAttachment(p);this.members.set(p.id,s);
      const info=this.roster();
      this.send(s,{t:'welcome',id:p.id,room:key,role:p.host?'host':'guest',...info});
      this.emit({t:'roster',...info});return;
    }
    if(!this.members.has(p.id))return;
    m.from=p.id;
    if(p.host){
      if(['init','snap','sale','toast'].includes(m.t))this.emit(m,p.id,m.to);
    }else if(!('to' in m)&&allowed(m)){
      const host=this.members.get(this.roster().hostId);
      if(host)this.send(host,m);
    }
  }
  webSocketClose(s){
    const p=s.deserializeAttachment();
    try{s.close(1000)}catch{}
    if(!p||!this.members.delete(p.id))return;
    if(p.host){
      this.emit({t:'host-left'});
      for(const other of this.members.values()){
        other.serializeAttachment(null);
        try{other.close(1000)}catch{}
      }
      this.members.clear();
    }else{
      this.emit({t:'peer-left',id:p.id,name:p.name});
      this.emit({t:'roster',...this.roster()});
    }
  }
  webSocketError(s){this.webSocketClose(s)}
}
