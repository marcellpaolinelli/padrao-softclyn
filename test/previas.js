#!/usr/bin/env node
// Gera as prévias (PNG) em previas/ com dados fictícios (P. EXEMPLO). Uso: node test/previas.js
'use strict';
const http=require('http'),{spawn}=require('child_process'),fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),OUT=path.join(ROOT,'previas'),PORT=9344,SP=8766,DIR='/tmp/chrome-prev-'+Date.now();
fs.mkdirSync(OUT,{recursive:true});fs.mkdirSync(DIR,{recursive:true});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);const rel=u==='/'?'index.html':u.slice(1);const f=path.resolve(ROOT,rel);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}
  r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.json')?'application/json':f.endsWith('.png')?'image/png':f.endsWith('.wasm')?'application/wasm':f.endsWith('.gz')?'application/gzip':'text/javascript'});fs.createReadStream(f).pipe(r);});
const get=u=>new Promise((res,rej)=>http.get(u,r=>{let b='';r.on('data',d=>b+=d);r.on('end',()=>{try{res(JSON.parse(b));}catch(e){rej(e);}});}).on('error',rej));
(async()=>{
  await new Promise(r=>srv.listen(SP,'127.0.0.1',r));
  const ch=spawn('google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port='+PORT,'--user-data-dir='+DIR,'--no-first-run','about:blank'],{stdio:'ignore'});
  let tabs;for(let i=0;i<40;i++){try{tabs=await get('http://127.0.0.1:'+PORT+'/json');break;}catch(e){await sleep(150);}}
  const pg=tabs.find(t=>t.type==='page');const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend=new Map();ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend.has(d.id)){const p=pend.get(d.id);pend.delete(d.id);d.error?p.rej(new Error(JSON.stringify(d.error))):p.res(d.result);}};
  const ev=(m,p)=>new Promise((res,rej)=>{const i=++id;pend.set(i,{res,rej});ws.send(JSON.stringify({id:i,method:m,params:p||{}}));});
  const ex=async e=>{const r=await ev('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails).slice(0,300));return r.result.value;};
  const shot=async n=>{await ex('window.scrollTo(0,0)');const s=await ev('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,fromSurface:true});fs.writeFileSync(path.join(OUT,n),Buffer.from(s.data,'base64'));};
  await ev('Page.enable');await ev('Runtime.enable');
  const D=async(w,h,mob)=>ev('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:mob?2:1,mobile:mob});
  await ev('Page.navigate',{url:'http://127.0.0.1:'+SP+'/'});await sleep(1500);
  const rec=['-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-METFORMINA 850MG','TOMAR 01 COMPRIMIDO APÓS O ALMOÇO E 01 APÓS O JANTAR'];
  for(const [w,h,mob,suf] of [[1400,1000,false,'desktop'],[390,844,true,'mobile']]){
    await D(w,h,mob);
    await ex(`ReceituarioUI.setAba('conversao')`);await sleep(300);await shot(`conversao-${suf}.png`);
    await ex(`ReceituarioUI.setAba('receituarios');ReceituarioUI.setTipo('receita');ReceituarioUI.preencher(${JSON.stringify(rec)})`);await sleep(500);await shot(`receituario-${suf}.png`);
    await ex(`ReceituarioUI.setAba('exames');ReceituarioUI.setTipo('mapa')`);await sleep(300);
    await sleep(300);await shot(`exames-${suf}.png`);
    await ex(`ReceituarioUI.setAba('atendimentos')`);await sleep(300);await shot(`atendimentos-${suf}.png`);
    await ex(`ReceituarioUI.setAba('prescricoes');ReceituarioUI.setTipo('vitd-b12-mg')`);await sleep(300);await shot(`prescricoes-${suf}.png`);
    await ex(`ReceituarioUI.setAba('atendimentos');ReceituarioUI.setTipo('risco-cirurgico-f')`);await sleep(300);await shot(`risco-${suf}.png`);
  }
  // t140: exame anexado na Conversão (laudos FICTÍCIOS de test/fixtures-exames: PDF digital + PNG)
  const fx=f=>fs.readFileSync(path.join(ROOT,'test','fixtures-exames',f)).toString('base64');
  const arq=(f,t)=>`(function(){var s=atob(${JSON.stringify(fx(f))}),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new File([u],'x',{type:'${t}'});})()`;
  for(const [w,h,mob,suf] of [[1400,1000,false,'desktop'],[390,844,true,'mobile']]){
    await D(w,h,mob);
    await ex(`ReceituarioUI.limpar();ReceituarioUI.setAba('conversao')`);await sleep(200);
    await ex(`ReceituarioUI.anexarArquivos([${arq('lab-ficticio-digital.pdf','application/pdf')},${arq('ecg-ficticio.png','image/png')}])`);
    await ex(`ReceituarioUI.ajustarEscalaFolha&&ReceituarioUI.ajustarEscalaFolha()`);await sleep(500);
    await shot(`conversao-exame-${suf}.png`);
  }
  await ex(`ReceituarioUI.limpar()`);
  console.log('previas ok');ws.close();ch.kill('SIGKILL');srv.close();process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
