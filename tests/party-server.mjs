// Servidor local de teste do POP PARTY: as mesmas páginas e a mesma sala (Party) do Cloudflare, com Node + ws.
// Uso: node tests/party-server.mjs [porta] (PARTY_FAST=10 deixa os tempos 10x mais rápidos)
import http from 'node:http';import {readFileSync} from 'node:fs';import {WebSocketServer} from 'ws';
import {Party,CODE_RE} from '../party/server/room.mjs';
const port=+process.argv[2]||8798,dir=new URL('../party/dist/public/',import.meta.url).pathname,rooms=new Map();
const page=n=>readFileSync(dir+n);
const srv=http.createServer((req,res)=>{const p=new URL(req.url,'http://x').pathname;let f=null;
 if(p==='/'||p==='/telao')f='telao.html';else if(/^\/j(\/[A-Za-z0-9]{0,4})?\/?$/.test(p))f='celular.html';else if(/^\/prof\/[A-Za-z0-9]{4}\/?$/.test(p))f='professor.html';else if(p==='/prototipo')f='prototipo.html';else if(/^\/jogo(\/[A-Za-z0-9]{0,4})?\/?$/.test(p))f='jogo.html';
 if(!f){res.writeHead(404);return res.end('não encontrado')}res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(page(f))});
const wss=new WebSocketServer({noServer:true});
srv.on('upgrade',(req,sock,head)=>{const u=new URL(req.url,'http://x');const m=u.pathname.match(/^\/ws\/([A-Za-z0-9]{4})$/);const code=m?.[1].toUpperCase();
 if(!code||!CODE_RE.test(code)){sock.destroy();return}
 wss.handleUpgrade(req,sock,head,ws=>{let room=rooms.get(code);if(!room){room=new Party(null,{PARTY_FAST:process.env.PARTY_FAST||1});rooms.set(code,room)}
  room.attach(ws,Object.fromEntries(u.searchParams))})});
srv.listen(port,()=>console.log('POP PARTY de teste em http://127.0.0.1:'+port));
