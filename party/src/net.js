// Conexão com a sala (WebSocket) que se refaz sozinha quando a rede cai.
export function connect(url,{onMsg,onStatus=()=>{}}){
 let ws=null,tries=0,closed=false,ping=null;
 const open=()=>{if(closed)return;ws=new WebSocket(url);onStatus('wait');
  ws.onopen=()=>{tries=0;onStatus('on');clearInterval(ping);ping=setInterval(()=>send({type:'ping',t:Date.now()}),20000)};
  ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.fatal||m.type==='kicked')closed=true;onMsg(m)};
  ws.onclose=()=>{clearInterval(ping);if(closed){onStatus('fim');return}onStatus('off');setTimeout(open,Math.min(5000,400*2**tries++))}};
 const send=o=>{if(ws&&ws.readyState===1){ws.send(JSON.stringify(o));return true}return false};
 open();
 return {send,close(){closed=true;try{ws.close()}catch(e){}},get ok(){return ws&&ws.readyState===1}}}
// Endereço do servidor: o mesmo site da página (ou ?srv= para testes).
export const SERVIDOR='https://pop-party.renato-vilelas-personal.workers.dev';
export function wsBase(){const s=new URLSearchParams(location.search).get('srv');return (s||(/^https?:$/.test(location.protocol)?location.origin:SERVIDOR)).replace(/^http/,'ws')}
export const CODE_RE=/^[A-HJ-NP-Z2-9]{4}$/;
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
