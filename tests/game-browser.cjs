// Teste do jogo no navegador (rode antes: node tests/room-server.mjs &).
// 1) Sozinho contra bots: polegares alternados aceleram, mesmo lado avisa, chega ao resultado.
// 2) Dois celulares na mesma sala: A cria, B entra pelo código, A larga, os dois pedalam e veem um ao outro.
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const path=require('path');const url='file://'+path.resolve(__dirname,'../app/src/main/assets/index.html')+'?srv=ws://127.0.0.1:8799';const assert=require('assert');const errs=[];
const mk=async(name,sex)=>{const p=await b.newPage({viewport:{width:412,height:860},hasTouch:true});p.on('pageerror',x=>errs.push(name+': '+x.message));await p.goto(url);await p.evaluate(()=>window.__ready);if(!(await p.isVisible('#jogos')))throw new Error('tela inicial deveria ser a lista de jogos');await p.click('#abrirRace');await p.fill('#nm',name);if(sex==='f')await p.click('[data-sex=f]');return p};

const S=await mk('Solo','m');await S.click('[data-goal="200"]');await S.click('[data-bots="3"]');await S.click('#goBots');await S.waitForFunction(()=>__game.sim.phase==='race');
for(let i=0;i<24;i++){await S.touchscreen.tap(i%2?310:100,700);await S.waitForTimeout(90)}
const sk=await S.evaluate(()=>__game.player().kmh);assert.ok(sk>5,'polegares aceleram: '+sk); // CI lento toca mais devagar que um celular
for(let i=0;i<3;i++)await S.touchscreen.tap(100,700);assert.ok(await S.evaluate(()=>document.getElementById('warn').classList.contains('on')),'aviso de alternar');
await S.evaluate(()=>{const g=__game;const id=setInterval(()=>{if(g.sim.phase!=='race'){clearInterval(id);return}g.player().dist+=4},50)});
await S.waitForFunction(()=>!document.getElementById('result').hidden,null,{timeout:60000});assert.match(await S.locator('#resList').innerText(),/Você/);await S.close();
const A=await mk('Renato','m'),B=await mk('Amiga','f');
await A.click('[data-goal="200"]');await A.click('[data-bots="3"]');await A.click('#goRoom');
await A.waitForFunction(()=>__game.NET.you);const code=await A.evaluate(()=>__game.NET.room);
await B.fill('#jc',code);await B.click('#goJoin');
await A.waitForFunction(()=>__game.NET.players.length===2);await A.waitForTimeout(400);
await A.screenshot({path:'test-output/d1-sala-dono.png'});await B.screenshot({path:'test-output/d2-sala-amiga.png'});
const bStart=await B.evaluate(()=>document.getElementById('rStart').hidden);
await A.click('#rStart');
await Promise.all([A.waitForFunction(()=>__game.sim.phase==='race'),B.waitForFunction(()=>__game.sim.phase==='race')]);
const t0=await Promise.all([A,B].map(p=>p.evaluate(()=>__game.sim.t)));
// A pedala rápido; B mais devagar
const pedal=async(p,ms,n)=>{for(let i=0;i<n;i++){await p.touchscreen.tap(i%2?310:100,700);await p.waitForTimeout(ms)}};
await Promise.all([pedal(A,90,50),pedal(B,160,30)]);
const st=async p=>p.evaluate(()=>{const g=__game;return g.riders().map(r=>[r.kind,r.name,Math.round(r.dist),r.kind==='bot'?r.dist.toFixed(2):''])});
const sa=await st(A),sb=await st(B);
assert.equal(sa.length,5);assert.deepEqual(sa.map(x=>x[1]).slice(2),sb.map(x=>x[1]).slice(2),'mesmos bots');
for(let i=2;i<5;i++)assert.ok(Math.abs(sa[i][2]-sb[i][2])<4,'bots no mesmo lugar');
assert.ok(Math.abs(sa[1][2]-sb[1][2])<6&&Math.abs(sa[0][2]-sb[0][2])<6,'cada um vê o outro onde ele está');
await A.screenshot({path:'test-output/d3-corrida-A.png'});
// termina: força as distâncias
for(const p of [A,B])await p.evaluate(()=>{const g=__game;const id=setInterval(()=>{if(g.sim.phase!=='race'){clearInterval(id);return}g.player().dist+=4},50)});
await Promise.all([A,B].map(p=>p.waitForFunction(()=>!document.getElementById('result').hidden,null,{timeout:60000})));
const ra=(await A.locator('#resList').innerText()).replace(/Você|Renato|Amiga/g,'X'),rb=(await B.locator('#resList').innerText()).replace(/Você|Renato|Amiga/g,'X');assert.equal(ra,rb,'mesma classificação nos dois');
await B.screenshot({path:'test-output/d4-result-B.png'});
await B.click('#again');await A.click('#again');await A.waitForTimeout(300);assert.ok(await A.evaluate(()=>!document.getElementById('rStart').disabled),'revanche: dono larga');assert.match(await B.locator('#rState').innerText(),/Aguarde/);
assert.ok(bStart,'só o dono vê Largar');assert.deepEqual(errs,[]);
console.log('PASS Bike Pop Race: polegares, aviso de alternar, corrida contra bots, sala com código, largada sincronizada, mesmos bots e mesma classificação, revanche');await b.close()})();
