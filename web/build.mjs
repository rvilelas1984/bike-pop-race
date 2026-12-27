// Gera app/src/main/assets/index.html: three.js + jogo + ciclistas 3D num único HTML (o APK abre sem internet;
// só a sala com amigo usa a internet). Uso: cd web && npm ci && node build.mjs [saída]
import {build} from 'esbuild';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {dirname} from 'node:path';
const here=new URL('.',import.meta.url).pathname;
const out=process.argv[2]||here+'../app/src/main/assets/index.html';
const r=await build({entryPoints:[here+'game.js'],bundle:true,minify:true,format:'iife',loader:{'.glb':'binary'},write:false,legalComments:'none'});
const js=r.outputFiles[0].text.replaceAll('</script','<\\/script');
const tpl=readFileSync(here+'template.html','utf8');if(!tpl.includes('/*BUNDLE*/'))throw new Error('template sem /*BUNDLE*/');
mkdirSync(dirname(out),{recursive:true});writeFileSync(out,tpl.replace('/*BUNDLE*/',()=>js));console.log(out,(js.length/1048576).toFixed(1)+' MB');
