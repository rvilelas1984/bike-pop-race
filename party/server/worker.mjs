// POP PARTY · Worker da Cloudflare: entrega as páginas e liga cada sala ao seu Durable Object.
//   /             telão (16:9)          /j/CODE      celular do aluno (9:16)
//   /prof/CODE    painel do professor   /ws/CODE     WebSocket da sala
//   /jogo[/CODE]  modo celular (o jogo inteiro no celular; o mesmo do app Bike Pop Race)
import {Party,CODE_RE} from './room.mjs';
export {Party};
const PAGES={tv:'/telao.html',j:'/celular.html',prof:'/professor.html',jogo:'/jogo.html'};
export default{
 async fetch(req,env){const url=new URL(req.url),path=url.pathname;
  if(path==='/health')return Response.json({ok:true,game:'pop-party'});
  const ws=path.match(/^\/ws\/([A-Za-z0-9]{4})$/);
  if(ws){const code=ws[1].toUpperCase();if(!CODE_RE.test(code))return new Response('código inválido',{status:400});
   return env.PARTY.get(env.PARTY.idFromName(code)).fetch(req)}
  let page=null;
  if(path==='/'||path==='/telao')page=PAGES.tv;
  else if(/^\/j(\/[A-Za-z0-9]{0,4})?\/?$/.test(path))page=PAGES.j;
  else if(/^\/prof\/[A-Za-z0-9]{4}\/?$/.test(path))page=PAGES.prof;
  else if(/^\/jogo(\/[A-Za-z0-9]{0,4})?\/?$/.test(path))page=PAGES.jogo;
  if(!page)return new Response('não encontrado',{status:404});
  const r=await env.ASSETS.fetch(new Request(new URL(page,url)));
  const h=new Headers(r.headers);h.set('cache-control','no-cache');h.set('content-type','text/html; charset=utf-8');
  return new Response(r.body,{status:r.status,headers:h})}
};
