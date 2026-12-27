// Teste de ponta a ponta do POP PARTY: telão + 2 celulares + painel do professor numa sala local.
// Precisa de: node tests/party-server.mjs (porta 8798) rodando e party/dist gerado.
const {chromium,devices}=require('playwright');const fs=require('fs');
const B='http://127.0.0.1:8798',OUT='test-output';fs.mkdirSync(OUT,{recursive:true});
const until=async(f,ms=30000,msg='condição')=>{const t0=Date.now();while(Date.now()-t0<ms){try{if(await f())return}catch(e){}await new Promise(r=>setTimeout(r,250))}throw new Error('tempo esgotado: '+msg)};
const shot=async(p,n)=>{try{await p.screenshot({path:`${OUT}/party-${n}.png`,timeout:15000})}catch(e){console.log('screenshot pulado',n)}};
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const errs=[];
 const mk=async(name,opt)=>{const c=await b.newContext(opt);const p=await c.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text())});return p};
 const tv=await mk('telão',{viewport:{width:1280,height:720}});
 await tv.goto(B+'/');await until(()=>tv.evaluate(()=>!!window.__tv?.S),20000,'telão conectado');
 await tv.click('[data-mode=mini]');const sala=await tv.evaluate(()=>__tv.sala);console.log('sala',sala.code);
 const ph=[];for(const n of ['Aluno Um','Aluno Dois']){const p=await mk(n,{...devices['Pixel 7']});await p.goto(`${B}/j/${sala.code}`);
  await p.fill('#jName',n);await p.click('#jForm button[type=submit]');await until(()=>p.evaluate(()=>__cel.tela==='sPick'&&!!__cel.me),15000,n+' entrou');ph.push(p)}
 await ph[0].click('[data-char=nina]');await ph[0].click('[data-acc=coroa]');await ph[1].click('[data-char=rex]');
 for(const p of ph)await p.click('#pkOk');
 await until(()=>tv.evaluate(()=>__tv.S.players.filter(p=>p.ready).length===2),10000,'2 prontos');
 const prof=await mk('professor',{...devices['Pixel 7']});await prof.goto(`${B}/prof/${sala.code}#${sala.key}`);
 await until(()=>prof.evaluate(()=>!!__prof.S),10000,'professor conectado');
 await prof.fill('#nFill','3');await prof.click('#bFill');await until(()=>tv.evaluate(()=>__tv.S.players.length===5),10000,'3 virtuais');
 // reconexão: o celular recarrega e continua sendo o mesmo jogador
 const pid0=await ph[0].evaluate(()=>__cel.pid);await ph[0].reload();await until(()=>ph[0].evaluate(()=>__cel.me?.ready===true),15000,'reconectou');
 if(await ph[0].evaluate(()=>__cel.pid)!==pid0)throw new Error('reconexão trocou o jogador');
 if(await tv.evaluate(()=>__tv.S.players.length)!==5)throw new Error('reconexão duplicou o jogador');
 // professor remove um virtual
 const bot=await tv.evaluate(()=>__tv.S.players.find(p=>p.bot).id);await prof.evaluate(id=>__prof.cmd('kick',{id}),bot);
 await until(()=>tv.evaluate(()=>__tv.S.players.length===4),10000,'remover');
 await tv.waitForTimeout(2500);await shot(tv,'1-sala');await shot(ph[0],'1-celular-personagem');await shot(prof,'1-professor');
 await tv.click('#lStart');await until(()=>tv.evaluate(()=>__tv.S.phase==='intro'),10000,'intro');await tv.waitForTimeout(1200);await shot(tv,'2-regras');
 await prof.click('#bSkip');
 let mirou=0,fotoMira=false,fotoLance=false;const t0=Date.now();
 while(Date.now()-t0<180000){const fase=await tv.evaluate(()=>__tv.S.phase);if(fase==='end')break;
  for(const [i,p] of ph.entries()){if(await p.evaluate(()=>__cel.tela)!=='sAim')continue;
   const bx=await p.locator('#pad').boundingBox();const cx=bx.x+bx.width/2,cy=bx.y+bx.height/2;
   await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx-40-i*20,cy+70,{steps:4});await p.mouse.up();
   if(!fotoMira){await shot(p,'3-celular-mira');await shot(tv,'3-mira');fotoMira=true}
   await p.click('#aimOk');mirou++}
  if(!fotoLance&&await tv.evaluate(()=>__tv.G.phase==='go')){await tv.waitForTimeout(600);await shot(tv,'4-lance');fotoLance=true}
  await tv.waitForTimeout(300)}
 if(await tv.evaluate(()=>__tv.S.phase)!=='end')throw new Error('a partida não terminou');
 const r=await tv.evaluate(()=>({res:__tv.S.result,round:__tv.S.round}));console.log('rodadas',r.round,'miras enviadas',mirou,'1º',r.res[0].id.slice(0,3));
 if(mirou<2)throw new Error('celulares não miraram');if(r.res.length!==4)throw new Error('resultado incompleto');
 await until(()=>tv.evaluate(()=>__tv.mode==='result'),15000,'tela de resultado');await shot(tv,'5-resultado');
 for(const [i,p] of ph.entries()){await until(()=>p.evaluate(()=>__cel.tela==='sEnd'),10000,'celular resultado');await shot(p,'5-celular-fim-'+i)}
 // volta para a sala
 await prof.click('#bLobby',{noWaitAfter:true}).catch(()=>{});
 console.log('erros',errs);await b.close();if(errs.length)process.exit(1);console.log('OK POP PARTY ponta a ponta')})().catch(e=>{console.error(e);process.exit(1)});
