// Servidor local de teste: a mesma sala (Room) do Cloudflare, com WebSocket do Node (pacote ws).
// Servidor local de teste: o mesmo Room do Cloudflare, com WebSocket do Node.
import {WebSocketServer} from 'ws';
let cur=null;
class Srv{constructor(){this.l={}}accept(){}addEventListener(t,f){(this.l[t]||=[]).push(f)}send(s){cur.send(s)}emit(t,d){for(const f of this.l[t]||[])f({data:d})}close(){}}
globalThis.WebSocketPair=class{constructor(){this[0]={};this[1]=new Srv()}};
globalThis.Response=class{constructor(b,o){this.status=o?.status}};
const {Room}=await import('./fixtures/rooms-worker.mjs');const rooms=new Map();
const wss=new WebSocketServer({port:8799});
wss.on('connection',async(ws,req)=>{const code=req.url.split('/').pop();const room=rooms.get(code)||new Room({});rooms.set(code,room);
 if(room.players.size>=4){ws.close();return}
 const sock=new Srv();globalThis.WebSocketPair=class{constructor(){this[0]={};this[1]=sock}};
 sock.send=s=>ws.send(s);await room.fetch({});
 ws.on('message',d=>sock.emit('message',d.toString()));ws.on('close',()=>sock.emit('close'))});
console.log('salas de teste em ws://127.0.0.1:8799');
