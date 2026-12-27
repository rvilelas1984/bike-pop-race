// POP PARTY · painel do professor (no celular do professor). A chave da sala vem depois do # no endereço.
import {connect,wsBase,CODE_RE,esc} from './net.js';
const $=id=>document.getElementById(id);
const code=(location.pathname.match(/\/prof\/([A-Za-z0-9]{4})/)?.[1]||'').toUpperCase(),key=location.hash.slice(1);
let S=null,net=null;
const FASE={lobby:'Sala aberta (escolhendo personagens)',intro:'Explicando as regras',countdown:'Contagem',aim:'Mirando',play:'Lançamento',shrink:'Arena encolhendo',end:'Resultado'};
function onMsg(m){if(m.type==='state'){S=m;paint()}if(m.type==='err')toast(m.msg)}
function paint(){const ps=S.players,emJogo=['intro','countdown','aim','play','shrink'].includes(S.phase);
 $('fase').textContent=(S.paused?'⏸ PAUSADO · ':'')+(FASE[S.phase]||S.phase)+(S.round&&S.phase!=='lobby'?' · rodada '+S.round:'');
 $('cnt').textContent=ps.length+' / '+S.max;const prontos=ps.filter(p=>(p.ready||p.bot)&&p.on).length;
 $('bStart').disabled=emJogo||prontos<2;$('bStart').textContent=S.phase==='end'?'🔁 Jogar de novo ('+prontos+')':'▶ Começar Rei da Arena ('+prontos+')';
 $('bSkip').hidden=S.phase!=='intro';$('bPause').hidden=!emJogo;$('bPause').textContent=S.paused?'▶ Continuar':'⏸ Pausar';
 $('bLobby').hidden=S.phase==='lobby';$('bDel').disabled=!ps.some(p=>p.bot);$('bAdd').disabled=ps.length>=S.max;
 $('lista').innerHTML=ps.map(p=>`<li class="${p.on?'':'off'}"><span class="av" style="background:${p.cor}">${esc(p.name[0])}</span><b>${esc(p.name)}${p.bot?' 🤖':''}</b>
  <small>${!p.on?'📵 sem sinal':p.inGame&&S.phase!=='lobby'?(p.alive?'na arena':'caiu'):p.ready||p.bot?'✅ pronto':'⏳ escolhendo'} · ${p.coins} 🪙</small><button data-kick="${esc(p.id)}" data-nome="${esc(p.name)}">Remover</button></li>`).join('')||'<li class="vazio">Ninguém na sala ainda.</li>'}
const cmd=(d,x={})=>net.send({type:'cmd',do:d,...x});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.kick){if(confirm('Remover '+b.dataset.nome+' da sala?'))cmd('kick',{id:b.dataset.kick});return}
 const m={bStart:'start',bSkip:'skip',bAdd:'bot+',bDel:'bot-'}[b.id];if(m)return cmd(m);
 if(b.id==='bPause')return cmd(S?.paused?'resume':'pause');
 if(b.id==='bLobby'&&confirm('Encerrar e voltar para a sala?'))return cmd('lobby');
 if(b.id==='bFill'){const n=Math.max(0,Math.min(S.max-S.players.length,+$('nFill').value||0));if(n)cmd('bot+',{n})}});
let tT=null;function toast(t){const e=$('toast');e.textContent=t;e.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>e.classList.remove('on'),3000)}
$('code').textContent=code;
if(!CODE_RE.test(code)||!key){$('main').hidden=true;$('fim').hidden=false;$('fim').textContent='Abra o painel pelo QR Code do telão (botão “Painel do professor”).'}
else net=connect(`${wsBase()}/ws/${code}?role=prof&key=${encodeURIComponent(key)}`,{onMsg,onStatus:st=>{$('net').hidden=st==='on';if(st==='fim'){$('main').hidden=true;$('fim').hidden=false}}});
window.__prof={get S(){return S},cmd};
