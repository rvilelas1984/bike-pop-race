// Teste do POP PARTY modo celular (/jogo, o mesmo do app): contra virtuais (sem servidor) e sala com 2 celulares.
// Precisa de: node tests/party-server.mjs (porta 8798) rodando e party/dist gerado.
const {chromium,devices}=require('playwright');const fs=require('fs');
const B='http://127.0.0.1:8798',OUT='test-output';fs.mkdirSync(OUT,{recursive:true});
const until=async(f,ms=30000,msg='condição')=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(await f())return}catch(e){}await new Promise(r=>setTimeout(r,250))}throw new Error('tempo esgotado: '+msg)};
const shot=async(p,n)=>{try{await p.screenshot({path:`${OUT}/jogo-${n}.png`,timeout:15000})}catch(e){console.log('screenshot pulado',n)}};
async function mirar(p,i){const ok=await p.evaluate(()=>__jogo.tela==='hud'&&__jogo.S?.phase==='aim'&&!__jogo.G.sent&&!!__jogo.P.get(__jogo.pid)?.s?.alive&&!__jogo.P.get(__jogo.pid)?.s?.aimed);if(!ok)return false;
 const v=p.viewportSize();const x=v.width/2,y=v.height*.45;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+30+i*25,y+110,{steps:4});await p.mouse.up();
 await p.click('#aimOk',{timeout:3000}).catch(()=>{});return true}
async function jogar(ps,nome){let miras=0,foto=false;const t0=Date.now();
 while(Date.now()-t0<200000){if((await ps[0].evaluate(()=>__jogo.S?.phase))==='end')break;
  for(const [i,p] of ps.entries())if(await mirar(p,i)){miras++;if(!foto){await shot(p,nome+'-mira');foto=true}}
  await ps[0].waitForTimeout(300)}
 if((await ps[0].evaluate(()=>__jogo.S?.phase))!=='end')throw new Error(nome+': a partida não terminou');
 for(const p of ps)await until(()=>p.evaluate(()=>!document.getElementById('res').hidden),15000,nome+' resultado');
 return miras}
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const errs=[];
 const mk=async n=>{const c=await b.newContext({...devices['Pixel 7']});const p=await c.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(n+': '+m.text())});return p};
 // 1) contra virtuais, sem servidor
 const a=await mk('celular A');await a.goto(B+'/jogo');await a.waitForTimeout(1500);await shot(a,'1-inicio');
 await a.fill('#hNome','Aluno Um');await a.click('[data-bots="3"]');await a.click('#goLocal');
 await until(()=>a.evaluate(()=>__jogo.S?.phase==='intro'),10000,'intro local');await a.click('#iGo');
 const m1=await jogar([a],'2-local');await shot(a,'2-local-fim');console.log('local: miras',m1,'resultado',(await a.evaluate(()=>__jogo.S.result.length)));
 await a.click('#rSair');await until(()=>a.evaluate(()=>__jogo.tela==='home'),5000,'volta ao início');
 // 2) sala com amigo
 await a.click('#goCriar');await until(()=>a.evaluate(()=>__jogo.S?.players?.length===1),15000,'sala criada');const code=await a.evaluate(()=>__jogo.sala.code);console.log('sala',code);
 const bb=await mk('celular B');await bb.goto(`${B}/jogo/${code}`);await bb.fill('#hNome','Aluno Dois');await bb.click('#goEntrar');
 await until(()=>a.evaluate(()=>__jogo.S.players.length===2),15000,'amigo entrou');await a.click('#lAdd');await until(()=>a.evaluate(()=>__jogo.S.players.length===3),5000,'virtual');
 await a.waitForTimeout(2000);await shot(a,'3-sala');await shot(bb,'3-sala-amigo');
 if(await bb.evaluate(()=>!document.getElementById('lHost').hidden))throw new Error('amigo não deveria ver os comandos');
 await a.click('#lStart');await until(()=>bb.evaluate(()=>__jogo.S?.phase==='intro'),10000,'intro amigo');await a.click('#iGo');
 const m2=await jogar([a,bb],'4-sala');await shot(a,'4-sala-fim');await shot(bb,'4-sala-fim-amigo');console.log('sala: miras',m2);
 if(m2<2)throw new Error('os dois celulares deveriam mirar');
 console.log('erros',errs);await b.close();if(errs.length)process.exit(1);console.log('OK POP PARTY modo celular')})().catch(e=>{console.error(e);process.exit(1)});
