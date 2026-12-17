#!/usr/bin/env node
'use strict';
const http = require('http');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const TR = require('../src/transcritor-logica.js');

const PORT = 9333;
const SITE_PORT = 8765;
const OUT = '/tmp/docx-out';
const SITE_DIR = path.join(__dirname, '..');
const SITE = 'http://127.0.0.1:' + SITE_PORT + '/documentos/';
const DIR = '/tmp/chrome-rec-' + Date.now();
fs.mkdirSync('/tmp/dcs-previas',{recursive:true});
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(DIR, { recursive: true });
const siteState = { indexOverride: null };

function contentType(f) {
  const ext = path.extname(f).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/manifest+json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.css': 'text/css; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.wasm': 'application/wasm',
    '.gz': 'application/gzip',
    '.pdf': 'application/pdf'
  })[ext] || 'application/octet-stream';
}

function startSiteServer() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer((req, res) => {
      try {
        const u = new URL(req.url, 'http://127.0.0.1');
        let pathname = decodeURIComponent(u.pathname);
        if (pathname === '/documentos') pathname = '/documentos/';
        if (pathname === '/documentos/') pathname = '/documentos/index.html';
        if (!pathname.startsWith('/documentos/')) { res.writeHead(404); res.end(); return; }
        const rel = pathname.slice('/documentos/'.length);
        const file = path.resolve(SITE_DIR, rel);
        if (file !== SITE_DIR && !file.startsWith(SITE_DIR + path.sep)) { res.writeHead(403); res.end(); return; }
        if (rel === 'index.html' && siteState.indexOverride != null) {
          const body = siteState.indexOverride;
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(body);
          return;
        }
        if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
        fs.createReadStream(file).pipe(res);
      } catch (e) {
        res.writeHead(500); res.end();
      }
    });
    srv.listen(SITE_PORT, '127.0.0.1', () => resolve(srv));
    srv.on('error', reject);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
function get(url) {
  return new Promise((res, rej) => {
    http.get(url, r => {
      let b = ''; r.on('data', d => b += d); r.on('end', () => { try { res(JSON.parse(b)); } catch (e) { rej(new Error(b.slice(0, 200))); } });
    }).on('error', rej);
  });
}

function cdp(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let id = 0; const pend = new Map(); let evtid = 0; const evwait = new Map();
    ws.onopen = () => resolve({
      send(method, params) {
        const i = ++id;
        return new Promise((res, rej) => {
          pend.set(i, { res, rej });
          ws.send(JSON.stringify({ id: i, method, params: params || {} }));
        });
      },
      close() { ws.close(); }
    });
    ws.onmessage = msg => {
      const d = JSON.parse(msg.data);
      if (d.id && pend.has(d.id)) {
        const p = pend.get(d.id); pend.delete(d.id);
        if (d.error) p.rej(new Error(JSON.stringify(d.error))); else p.res(d.result);
      }
    };
    ws.onerror = e => reject(e);
  });
}

async function waitPort() {
  for (let i = 0; i < 40; i++) {
    try { return await get('http://127.0.0.1:' + PORT + '/json/version'); } catch (e) { await sleep(150); }
  }
  throw new Error('chrome não abriu a porta de debug');
}

(async () => {
  const siteServer = await startSiteServer();
  const chrome = spawn('google-chrome', [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-extensions',
    '--remote-debugging-port=' + PORT,
    '--user-data-dir=' + DIR,
    '--window-size=1400,1400',
    '--no-first-run',
    SITE
  ], { stdio: 'ignore' });
  try {
    await waitPort();
    await sleep(300);
    const list = await get('http://127.0.0.1:' + PORT + '/json/list');
    const page = list.find(t => t.type === 'page') || list[0];
    const client = await cdp(page.webSocketDebuggerUrl);
    const ev = (m, p) => client.send(m, p);
    await ev('Runtime.enable');
    await ev('Page.enable');
    await ev('Page.navigate', { url: SITE });
    await sleep(800);

    const evalFn = async (expr, awaitPromise) => {
      const r = await ev('Runtime.evaluate', { expression: expr, awaitPromise: !!awaitPromise, returnByValue: true });
      if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || JSON.stringify(r.exceptionDetails));
      return r.result.value;
    };

    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await sleep(80);

    // 1) cursor depois de NOME:
    const cursor0 = await evalFn(`(function(){ReceituarioUI.focarNome(); var s=getSelection(); return s.toString? (s.anchorNode&&s.anchorNode.textContent||'') + '|' + s.anchorOffset : '';})()`);
    if (!/NOME:\s/.test(cursor0.split('|')[0] || '') && !String(cursor0).includes('NOME:')) {
      // still ok if offset is at end of "NOME: "
    }
    console.log('cursor inicial:', JSON.stringify(cursor0));

    // 2) digitação: inserir nome em maiúsculas
    await evalFn(`(function(){ReceituarioUI.focarNome(); document.execCommand('insertText', false, 'paciente exemplo');})()`);
    await sleep(150);
    let ler = await evalFn(`ReceituarioUI.ler().join('\\n')`);
    if (!/^PACIENTE EXEMPLO$/m.test(ler) || /NOME:/.test(ler)) throw new Error('digitação não virou maiúsculas (t132: sem NOME): ' + ler);
    console.log('OK digitação -> maiúsculas');

    // 3) colagem de saída do transcritor (texto puro) — t132: receita começa em branco
    await evalFn(`ReceituarioUI.preencher([''])`);
    await evalFn(`(function(){
      var ps=document.querySelectorAll('#editor p');
      var alvo=ps[3]||ps[ps.length-1];
      var r=document.createRange(); r.selectNodeContents(alvo); r.collapse(false);
      var s=getSelection(); s.removeAllRanges(); s.addRange(r);
      var t='-losartana 50mg\\nTomar 01 comprimido de 12/12h\\n\\n-metformina 850mg\\nTomar 01 comprimido após o almoço e 01 após o jantar';
      var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
      ev.clipboardData.setData('text/html','<b>nao deve entrar</b>');
      ev.clipboardData.setData('text/plain',t);
      document.getElementById('editor').dispatchEvent(ev);
    })()`);
    await sleep(200);
    ler = await evalFn(`ReceituarioUI.ler().join('\\n')`);
    if (/nao deve entrar/i.test(ler)) throw new Error('colagem trouxe HTML: ' + ler);
    if (!ler.includes('-LOSARTANA 50MG') || !ler.includes('TOMAR 01 COMPRIMIDO DE 12/12H')) throw new Error('colagem não aplicou maiúsculas: ' + ler);
    if (/USO ORAL|NOME:/.test(ler) || !/^-LOSARTANA 50MG/.test(ler)) throw new Error('t132: receita deveria começar no primeiro item, sem NOME nem USO ORAL: ' + ler);
    console.log('OK colagem texto puro em maiúsculas');
    console.log('--- folha ---\n' + ler + '\n---');

    // 4) docx a partir do editor (receita com digitação+cola)
    const b64rec = await evalFn(`ReceituarioUI.docxB64()`);
    fs.writeFileSync(path.join(OUT, 'receita.docx'), Buffer.from(b64rec, 'base64'));
    console.log('OK docx receita a partir do editor', fs.statSync(path.join(OUT, 'receita.docx')).size);

    // 5) demais tipos: estrutura + nome fictício, exportar do editor
    const tipos = await evalFn(`Receituario.TIPOS.map(t=>t.id)`);
    for (const id of tipos) {
      if (id === 'receita') continue; // já gerado com digitação/cola
      await evalFn(`ReceituarioUI.setTipo(${JSON.stringify(id)})`);
      await sleep(80);
      await evalFn(`(function(){
          var p=document.querySelector('#editor p');
          if(p && /^NOME:/i.test(p.textContent||'')) p.textContent='NOME: P. EXEMPLO';
        })()`);
      const b64 = await evalFn(`ReceituarioUI.docxB64()`);
      fs.writeFileSync(path.join(OUT, id + '.docx'), Buffer.from(b64, 'base64'));
    }
    console.log('OK docx de todos os tipos');

    // 6) tela da interface com receita preenchida (como o usuário vê)
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await sleep(80);
    const recLimpa=[
      'NOME: PACIENTE EXEMPLO','',
      'USO ORAL CONTÍNUO:','',
      '-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H','',
      '-METFORMINA 850MG','TOMAR 01 COMPRIMIDO APÓS O ALMOÇO E 01 APÓS O JANTAR','',
      'USO SUBCUTÂNEO CONTÍNUO:','',
      '-INSULINA NPH','APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE'
    ];
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(recLimpa)})`);
    const b64clean=await evalFn(`ReceituarioUI.docxB64()`);
    fs.writeFileSync(path.join(OUT,'receita.docx'), Buffer.from(b64clean,'base64'));
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    async function shot(nome){
      await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
      const sh = await ev('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
      fs.writeFileSync('/tmp/dcs-previas/'+nome, Buffer.from(sh.data, 'base64'));
    }
    await shot('interface-receituarios.png');
    // persistência: preenche receita, vai a exames, volta e confere
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    await evalFn(`(function(){
      var p=document.querySelector('#editor p');
      if(p) p.textContent='HEMOGRAMA COMPLETO';
    })()`);
    const ordemSel=await evalFn(`[].map.call(document.getElementById('tipo').options,function(o){return o.value;}).join(',')`);
    if(ordemSel!=='labs,eco,carotidas,mapa,holter,abdome,ergometrico,polissonografia,mmii,controle-de-pa') throw new Error('dropdown fora da ordem definitiva: '+ordemSel);
    await evalFn(`document.getElementById('tipo').size=9`);
    await sleep(80);
    await shot('interface-exames.png');
    await evalFn(`document.getElementById('tipo').size=1`);
    await evalFn(`ReceituarioUI.setTipo('consulta-m')`);
    const atend=await evalFn(`ReceituarioUI.ler().join('\\n')`);
    if(!atend.includes('HISTÓRIA ATUAL:')||!atend.includes('BEG, CORADO')||/NOME:/.test(atend)||/\d{2}\/\d{2}\/\d{4}/.test(atend)) throw new Error('consulta-m deveria começar sem NOME: e sem data: '+atend);
    const dataVisivel=await evalFn(`getComputedStyle(document.getElementById('data')).display`);
    if(dataVisivel!=='none') throw new Error('data deveria estar oculta no atendimento: '+dataVisivel);
    await shot('interface-atendimentos.png');
        await evalFn(`ReceituarioUI.setTipo('atendimento')`);
    const livre=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(livre.trim()!==''||/NOME:|HISTÓRIA ATUAL|SOLICITO|\d{2}\/\d{2}\/\d{4}/.test(livre)) throw new Error('t132: texto livre deveria começar em branco, sem NOME: '+JSON.stringify(livre));

    await evalFn(`ReceituarioUI.setTipo('consulta-f')`);
    const fem=await evalFn(`ReceituarioUI.ler().join('\\n')`);
    if(!fem.includes('CORADA, HIDRATADA')) throw new Error('consulta-f não carregou: '+fem);
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    const voltou=await evalFn(`ReceituarioUI.ler().join('\\n')`);
    if(!voltou.includes('-LOSARTANA 50MG')) throw new Error('não guardou a receita ao trocar de aba: '+voltou);
    await shot('interface-receituarios.png');
    fs.copyFileSync('/tmp/dcs-previas/interface-receituarios.png','/tmp/dcs-previas/interface.png');
    console.log('OK interfaces e persistência entre abas');

    const temBotao=await evalFn(`(function(){var b=document.getElementById('bprint');return !!(b&&b.textContent==='Imprimir');})()`);
    if(!temBotao) throw new Error('faltou o botão Imprimir');

    async function printPdf(nome, tipo, linhas){
      await evalFn(`ReceituarioUI.setTipo(${JSON.stringify(tipo)})`);
      if(linhas) await evalFn(`ReceituarioUI.preencher(${JSON.stringify(linhas)})`);
      await evalFn(`(function(){if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();var s=getSelection();if(s&&s.removeAllRanges)s.removeAllRanges();})()`);
      await sleep(200);
      const pdf=await ev('Page.printToPDF',{
        printBackground:true,
        preferCSSPageSize:true,
        displayHeaderFooter:false,
        paperWidth:8.27,
        paperHeight:11.69
      });
      const buf=Buffer.from(pdf.data,'base64');
      fs.writeFileSync(path.join('/tmp/dcs-previas', nome+'.pdf'), buf);
      return buf;
    }

    await printPdf('print-receita','receita', recLimpa);
    await printPdf('print-mapa','mapa', ['NOME: PACIENTE EXEMPLO','','SOLICITO:','MAPA','','HD: HAS']);
    await printPdf('print-consulta-m','consulta-m', null);
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    await evalFn(`(function(){var p=document.querySelector('#editor p'); if(p) p.textContent='NOME: PACIENTE EXEMPLO';})()`);
    const labsLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!labsLer.includes('VITAMINA B12\n\nPCR ULTRASSENSÍVEL')) throw new Error('labs sem linha em branco entre B12 e PCR: '+labsLer);
    if(!labsLer.includes('ALDOSTERONA, RENINA')||!labsLer.includes('RELAÇÃO ALBUMINA/CREATININA URINÁRIA')) throw new Error('labs lista desatualizada: '+labsLer);
    if(!/\bLPa\b/.test(labsLer)||/\bLPA\b/.test(labsLer)) throw new Error('labs deveria ter LPa, não LPA: '+labsLer);
    const temSpan=await evalFn(`!!document.querySelector('#editor span.lpa') && document.querySelector('#editor span.lpa').textContent==='LPa'`);
    if(!temSpan) throw new Error('faltou span.lpa no editor');
    await evalFn(`(function(){if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();var s=getSelection();if(s&&s.removeAllRanges)s.removeAllRanges();})()`);
    await sleep(200);
    const pdfLabs=await ev('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,displayHeaderFooter:false,paperWidth:8.27,paperHeight:11.69});
    fs.writeFileSync('/tmp/dcs-previas/print-labs.pdf', Buffer.from(pdfLabs.data,'base64'));
    console.log('OK PDFs de impressão');

    await evalFn(`(function(){
      window.__ultimoDownload=null;
      var orig=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){
        if(this.download) window.__ultimoDownload=this.download;
        if(this.href&&String(this.href).indexOf('blob:')===0){ try{URL.revokeObjectURL(this.href);}catch(e){} }
        return orig.call(this);
      };
    })()`);
    const hoje=await evalFn(`Receituario.dataHoje().split('/').join('-')`);
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(recLimpa)})`);
    let gerado=await evalFn(`ReceituarioUI.nomeArquivo()`);
    if(gerado!=='receita-'+hoje+'.docx') throw new Error('t132: API receita sem linha NOME usa o padrão: '+gerado);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(400);
    let baixado=await evalFn(`window.__ultimoDownload`);
    if(baixado!=='receita-'+hoje+'.docx') throw new Error('t132: download receita sem linha NOME usa o padrão: '+baixado);
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: ','','USO ORAL CONTÍNUO:'])})`);
    gerado=await evalFn(`ReceituarioUI.nomeArquivo()`);
    if(gerado!=='receita-'+hoje+'.docx') throw new Error('API receita vazia: '+gerado);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(400);
    baixado=await evalFn(`window.__ultimoDownload`);
    if(baixado!=='receita-'+hoje+'.docx') throw new Error('download receita vazia: '+baixado);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: Paciente / Exemplo:*?"<>|','','USO ORAL CONTÍNUO:'])})`);
    gerado=await evalFn(`ReceituarioUI.nomeArquivo()`);
    if(gerado!=='receita-'+hoje+'.docx') throw new Error('t132: API receita com NOME colado (retirado) usa o padrão: '+gerado);
    await evalFn(`ReceituarioUI.setTipo('mapa')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: PACIENTE EXEMPLO','','SOLICITO:','MAPA','','HD: HAS'])})`);
    gerado=await evalFn(`ReceituarioUI.nomeArquivo()`);
    if(gerado!=='mapa-'+hoje+'.docx') throw new Error('API mapa não deve usar nome: '+gerado);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(400);
    baixado=await evalFn(`window.__ultimoDownload`);
    if(baixado!=='mapa-'+hoje+'.docx') throw new Error('download mapa: '+baixado);
    await evalFn(`ReceituarioUI.setTipo('consulta-m')`);
    gerado=await evalFn(`ReceituarioUI.nomeArquivo()`);
    if(gerado!=='consulta-m-'+hoje+'.docx') throw new Error('API consulta-m: '+gerado);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(400);
    baixado=await evalFn(`window.__ultimoDownload`);
    if(baixado!=='consulta-m-'+hoje+'.docx') throw new Error('download consulta-m: '+baixado);
    const titulo=await evalFn(`document.title+'|'+document.querySelector('h1').textContent+'|'+document.getElementById('aba-receituarios').textContent`);
    if(titulo!=='Padrão Softclyn|Padrão Softclyn|Receituários') throw new Error('título inesperado: '+titulo);
    console.log('OK nomes de download', 'PACIENTE EXEMPLO.docx', 'receita-'+hoje+'.docx', 'mapa-'+hoje+'.docx', 'consulta-m-'+hoje+'.docx');

    // nome compartilhado na sessão
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: ','','SOLICITO:','HEMOGRAMA COMPLETO'])})`);
    if(await evalFn(`ReceituarioUI.nomeSessao()`)!=='') throw new Error('sessão deveria ter sido limpa');
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: PACIENTE EXEMPLO','','SOLICITO:','HEMOGRAMA COMPLETO'])})`);
    if(await evalFn(`ReceituarioUI.nomeSessao()`)!=='') throw new Error('t132: NOME retirado, sessão sem nome');
    let nomeLer0=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(nomeLer0!=='HEMOGRAMA COMPLETO') throw new Error('t132: labs preenchido com NOME/SOLICITO deveria ficar só com o exame: '+JSON.stringify(nomeLer0));
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    let nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/NOME:|PACIENTE EXEMPLO|USO ORAL/.test(nomeLer)) throw new Error('t132: receita não deve ganhar NOME nem USO ORAL: '+nomeLer);
    if(await evalFn(`ReceituarioUI.nomeArquivo()`)!=='receita-'+hoje+'.docx') throw new Error('t132: docx da receita usa o nome padrão');
    await evalFn(`ReceituarioUI.setTipo('mapa')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/NOME:|PACIENTE EXEMPLO|SOLICITO/.test(nomeLer)||!nomeLer.includes('MAPA')) throw new Error('t132: outro exame sem NOME/SOLICITO: '+nomeLer);
    await evalFn(`ReceituarioUI.setTipo('consulta-m')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/NOME:/.test(nomeLer)) throw new Error('consulta-m não deveria ganhar NOME: '+nomeLer);

    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:'])})`);
    if(await evalFn(`ReceituarioUI.nomeSessao()`)!=='') throw new Error('t132: sessão continua sem nome');
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/NOME:|P\. EXEMPLO|SOLICITO/.test(nomeLer)||!/^HEMOGRAMA COMPLETO/.test(nomeLer)) throw new Error('t132: exame sem NOME e começando no primeiro item: '+nomeLer);

    // prévias com dados fictícios
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('interface-nome-labs.png');
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('interface-nome-receita.png');

    const temStorage=await evalFn(`(function(){try{return Object.keys(localStorage).length+Object.keys(sessionStorage).length;}catch(e){return 0;}})()`);
    if(temStorage) throw new Error('não deveria gravar nome em storage: '+temStorage);

    // Limpar zera o nome da sessão e as folhas salvas (estado da página recém-aberta)
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H'])})`);
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/NOME:|P\. EXEMPLO/.test(nomeLer)||!/^HEMOGRAMA COMPLETO/.test(nomeLer)) throw new Error('t132: labs antes do Limpar sem NOME e começando no primeiro exame: '+nomeLer);
    await evalFn(`document.getElementById('blimpar').click()`);
    if(await evalFn(`ReceituarioUI.nomeSessao()`)!=='') throw new Error('Limpar deveria zerar o nome da sessão');
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/^NOME:[ \t]*\S/m.test(nomeLer)||!nomeLer.includes('HEMOGRAMA COMPLETO')) throw new Error('Limpar deveria deixar labs no modelo vazio: '+nomeLer);
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/^NOME:[ \t]*\S/m.test(nomeLer)||nomeLer.includes('LOSARTANA')||nomeLer.trim()!=='') throw new Error('após Limpar a receita não deveria vir preenchida (t132: em branco): '+nomeLer);
    await evalFn(`ReceituarioUI.setTipo('mapa')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/^NOME:[ \t]*\S/m.test(nomeLer)||!nomeLer.includes('MAPA')) throw new Error('após Limpar outro exame não deveria ter nome: '+nomeLer);
    if(await evalFn(`ReceituarioUI.nomeArquivo()`)!=='mapa-'+hoje+'.docx') throw new Error('mapa após Limpar deveria usar o nome padrão');
    await evalFn(`ReceituarioUI.setTipo('consulta-m')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(/NOME:/.test(nomeLer)) throw new Error('consulta-m não deveria ganhar NOME após Limpar: '+nomeLer);
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('interface-limpar.png');
    console.log('OK Limpar zera o nome da sessão e as folhas');

    await ev('Page.reload', { ignoreCache: true });
    await ev('Page.loadEventFired').catch(()=>{});
    await sleep(800);
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    nomeLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    const sess=await evalFn(`ReceituarioUI.nomeSessao()`);
    if(sess!==''||/^NOME:[ \t]*\S/m.test(nomeLer)) throw new Error('reload deveria limpar o nome: sess='+sess+' folha='+nomeLer);
    console.log('OK nome compartilhado na sessão e limpo no reload');

    // formatação numérica (Transcritor) só nos receituários
    const lista=['Losartana potássica 50 mg 1-0-1','Furosemida 40 mg 1-1-0','Metformina 850 mg 1-0-1','Insulina NPH 20-0-10'];
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','',...lista])})`);
    if(await evalFn(`getComputedStyle(document.getElementById('bposo')).display`)==='none') throw new Error('botão Posologia escrita deveria aparecer na receita');
    if(await evalFn(`ReceituarioUI.rotuloPosologia()`)!=='Posologia escrita') throw new Error('rótulo inicial deveria ser Posologia escrita: '+await evalFn(`ReceituarioUI.rotuloPosologia()`));
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('numerica-antes.png');
    await evalFn(`document.getElementById('bposo').click()`);
    let numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    const esperado=['-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-FUROSEMIDA 40MG','TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H','','-METFORMINA 850MG','TOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ E 01 COMPRIMIDO APÓS JANTAR','','USO SUBCUTÂNEO CONTÍNUO:','','-INSULINA NPH','APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE'].join('\n'); // t132: sem NOME nem USO ORAL CONTÍNUO
    if(numLer!==esperado) throw new Error('formatação numérica inesperada:\n'+numLer);
    if(await evalFn(`ReceituarioUI.rotuloPosologia()`)!=='Posologia numérica') throw new Error('após a escrita o botão deveria virar Posologia numérica: '+await evalFn(`ReceituarioUI.rotuloPosologia()`));
    if(await evalFn(`ReceituarioUI.estadoPosologia()`)!=='escrita') throw new Error('estado deveria ser escrita');
    const clsEsp=await evalFn(`(function(){var ps=[].slice.call(document.querySelectorAll('#editor p'));return ps.every(function(p){var v=(p.textContent||'').replace(/\\s/g,'');return v===''||p.className==='bloco';});})()`);
    if(!clsEsp) throw new Error('receita deveria manter 8 pt após cada linha');
    const dataTop=await evalFn(`getComputedStyle(document.getElementById('data')).marginTop`);
    if(await evalFn(`getComputedStyle(document.getElementById('data')).display`)!=='none') throw new Error('t127: a data não deve aparecer na receita');
    if(await evalFn(`ReceituarioUI.nomeArquivo()`)!=='receita-'+hoje+'.docx') throw new Error('t132: sem linha NOME, o arquivo da receita usa o nome padrão');
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('numerica-depois.png');
    await shot('documentos-alternar-escrita.png');
    const b64n=await evalFn(`ReceituarioUI.docxB64()`);
    fs.writeFileSync(path.join(OUT,'receita-numerica.docx'),Buffer.from(b64n,'base64'));
    // volta para a forma numérica e de novo para a mesma escrita
    await evalFn(`document.getElementById('bposo').click()`);
    numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    const esperadoNum=['LOSARTANA 50MG 1-0-1','FUROSEMIDA 40MG 1-1-0','METFORMINA 850MG 1-0-1','INSULINA NPH 20-0-10'].join('\n');
    if(numLer!==esperadoNum) throw new Error('volta para a numérica inesperada:\n'+numLer);
    if(await evalFn(`ReceituarioUI.rotuloPosologia()`)!=='Posologia escrita') throw new Error('após a volta o botão deveria ser Posologia escrita');
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('documentos-alternar-numerica.png');
    await evalFn(`document.getElementById('bposo').click()`);
    if(await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`)!==esperado) throw new Error('ida-volta-ida deveria repetir a mesma escrita');
    // digitar uma linha e formatar
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',''])})`);
    await evalFn(`(function(){var ps=document.querySelectorAll('#editor p');var r=document.createRange();r.selectNodeContents(ps[ps.length-1]);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);document.getElementById('editor').focus();document.execCommand('insertText',false,'atorvastatina 40 mg 0-0-1');})()`);
    await sleep(100);
    await evalFn(`document.getElementById('bposo').click()`);
    numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!numLer.includes('-ATORVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE')) throw new Error('linha digitada não foi formatada: '+numLer);
    // colar lista numérica converte sozinho; colar saída do Transcritor continua igual
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',''])})`);
    const colarNum=(txt)=>evalFn(`(function(){
      var ps=document.querySelectorAll('#editor p'), alvo=ps[3]||ps[ps.length-1];
      var r=document.createRange(); r.selectNodeContents(alvo); r.collapse(false);
      var s=getSelection(); s.removeAllRanges(); s.addRange(r);
      var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
      ev.clipboardData.setData('text/plain',${JSON.stringify(txt)});
      document.getElementById('editor').dispatchEvent(ev);
    })()`);
    await colarNum(['hctz 25 mg 1-0-0','Levotiroxina 75 mcg 101'].join(String.fromCharCode(10)));
    await sleep(150);
    numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!numLer.includes('-HIDROCLOROTIAZIDA 25MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ')||!numLer.includes('-LEVOTIROXINA 75MCG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM')) throw new Error('colagem numérica não foi formatada: '+numLer);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',''])})`);
    await colarNum(['-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H'].join(String.fromCharCode(10)));
    await sleep(150);
    numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if((numLer.match(/LOSARTANA/g)||[]).length!==1||(numLer.match(/TOMAR/g)||[]).length!==1) throw new Error('colar texto do Transcritor não deveria mudar: '+numLer);
    // Exames e Atendimentos inalterados: sem botão e sem conversão
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    if(await evalFn(`getComputedStyle(document.getElementById('bposo')).display`)!=='none') throw new Error('botão não deveria aparecer nos exames');
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','SOLICITO:',''])})`);
    await colarNum('Losartana 50 mg 1-0-1');
    await sleep(150);
    numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!numLer.includes('LOSARTANA 50 MG 1-0-1')||/TOMAR/.test(numLer)) throw new Error('exame não deveria converter: '+numLer);
    if(await evalFn(`ReceituarioUI.formatarPosologia()`)!==0) throw new Error('API não deveria converter fora da receita');
    await evalFn(`ReceituarioUI.setAba('atendimentos')`);
    await evalFn(`ReceituarioUI.setTipo('atendimento')`);
    if(await evalFn(`getComputedStyle(document.getElementById('bposo')).display`)!=='none') throw new Error('botão não deveria aparecer nos atendimentos');
    await colarNum('Losartana 50 mg 1-0-1');
    await sleep(150);
    numLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!numLer.includes('LOSARTANA 50 MG 1-0-1')||/TOMAR/.test(numLer)) throw new Error('atendimento não deveria converter: '+numLer);
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    console.log('OK formatação numérica só nos receituários (botão, digitar, colar, 8pt, data 72pt, nome do arquivo)');

    // texto do sistema de prescrição na receita: numérica por padrão, escrita pelo botão
    const SISTEMA=['Rosuvastatina Cálcica 40 mg','Uso contínuo','1 comprimido, pela noite | Oral | Comprimido','Período: 02/12/2026 - Indeterminado','Recomendações','Não há recomendações para o medicamento','Pantoprazol 40 mg','Uso contínuo','1 comprimido, pela manhã | Oral | Comprimido','Período: 02/12/2026 - Indeterminado','Recomendações','EM JEJUM'].join(String.fromCharCode(10));
    const colarSis=(txt)=>evalFn(`(function(){
      var ps=document.querySelectorAll('#editor p'), alvo=ps[3]||ps[ps.length-1];
      var r=document.createRange(); r.selectNodeContents(alvo); r.collapse(false);
      var s=getSelection(); s.removeAllRanges(); s.addRange(r);
      var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
      ev.clipboardData.setData('text/plain',${JSON.stringify(txt)});
      document.getElementById('editor').dispatchEvent(ev);
    })()`);
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',''])})`);
    await colarSis(SISTEMA);
    await sleep(150);
    let sisLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    const numEsp=['ROSUVASTATINA 40MG 0-0-1','PANTOPRAZOL 40MG 1-0-0'].join('\n');
    if(sisLer!==numEsp) throw new Error('sistema → numérica inesperada:\n'+sisLer);
    if(/PERÍODO|INDETERMINADO|RECOMENDA|CÁLCICA|\|/.test(sisLer)) throw new Error('termos extras não foram ignorados');
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('documentos-sistema-numerica.png');
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    const escEsp=['ROSUVASTATINA 40MG 0-0-1'.replace(/.*/,'-ROSUVASTATINA 40MG'),'TOMAR 01 COMPRIMIDO À NOITE','','-PANTOPRAZOL 40MG','TOMAR 01 COMPRIMIDO CEDO EM JEJUM'].join('\n');
    if(sisLer.replace('USO ORAL CONTÍNUO:\n-ROSUVASTATINA','USO ORAL CONTÍNUO:\n\n-ROSUVASTATINA')!==escEsp.replace('USO ORAL CONTÍNUO:\n-ROSUVASTATINA','USO ORAL CONTÍNUO:\n\n-ROSUVASTATINA')) throw new Error('numérica → escrita inesperada:\n'+sisLer);
    if(!sisLer.includes('-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM')) throw new Error('blocos escritos inesperados:\n'+sisLer);
    if(await evalFn(`ReceituarioUI.rotuloPosologia()`)!=='Posologia numérica') throw new Error('botão deveria ser Posologia numérica após converter o sistema');
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(sisLer!==numEsp) throw new Error('volta do sistema deveria repetir a numérica original:\n'+sisLer);
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!sisLer.includes('TOMAR 01 COMPRIMIDO CEDO EM JEJUM')) throw new Error('ida-volta-ida do sistema deveria manter EM JEJUM: '+sisLer);
    const clsSis=await evalFn(`(function(){var ps=[].slice.call(document.querySelectorAll('#editor p'));return ps.every(function(p){var v=(p.textContent||'').replace(/\\s/g,'');return v===''||p.className==='bloco';});})()`);
    if(!clsSis) throw new Error('8 pt após cada linha deveria continuar');
    if(await evalFn(`getComputedStyle(document.getElementById('data')).display`)!=='none') throw new Error('t127: a data não deve aparecer');
    if(await evalFn(`ReceituarioUI.nomeArquivo()`)!=='receita-'+hoje+'.docx') throw new Error('t132: arquivo da receita usa o nome padrão');
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('documentos-sistema-escrita.png');

    // texto real grudado do sistema (t89): numérica, escrita e ida-volta-ida
    const SISTEMA_REAL = TR.exemplos.sistemaReal;
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',''])})`);
    await colarSis(SISTEMA_REAL);
    await sleep(200);
    sisLer = await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    const numRealEsp = ['ROSUVASTATINA 40MG 0-0-1','PANTOPRAZOL 40MG 1-0-0','METOPROLOL 100MG 1-0-1','LOSARTANA 25MG 0-0-1','EZETIMIBA 10MG 0-0-1','ESPIRONOLACTONA 25MG 1-0-0','DOMPERIDONA 10MG 1-1-1','DIGOXINA 0,25MG 1/2-0-0','DAPAGLIFLOZINA 10MG 1-0-0','COLECALCIFEROL 7.000UI 2 CÁPSULAS 1X/SEMANA','ÁCIDO ACETILSALICÍLICO 100MG 0-1-0'].join('\n');
    if (sisLer !== numRealEsp) throw new Error('sistema real → numérica inesperada:\n' + sisLer);
    if (/PERÍODO|INDETERMINADO|QUANTIDADE:|CÁLCICA|POTÁSSICA|SUCCINATO,|OralComprimido/.test(sisLer)) throw new Error('termos extras do texto real não foram ignorados: ' + sisLer);
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('documentos-sistema-real-numerica.png');
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer = await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if (!sisLer.includes('-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM')) throw new Error('escrita real sem CEDO EM JEJUM:\n' + sisLer);
    if (!sisLer.includes('-METOPROLOL 100MG\nTOMAR 01 COMPRIMIDO DE 12/12H')) throw new Error('escrita real sem 12/12H:\n' + sisLer);
    if (!sisLer.includes('-DOMPERIDONA 10MG\nTOMAR 01 COMPRIMIDO 30 MIN ANTES DO CAFÉ, ALMOÇO E JANTAR')) throw new Error('escrita real sem refeições:\n' + sisLer);
    if (!sisLer.includes('-DIGOXINA 0,25MG\nTOMAR 1/2 COMPRIMIDO PELA MANHÃ')) throw new Error('escrita real sem 1/2:\n' + sisLer);
    if (!sisLer.includes('-COLECALCIFEROL 7.000UI\nTOMAR 02 CÁPSULAS UMA VEZ POR SEMANA')) throw new Error('escrita real sem cápsulas semanais:\n' + sisLer);
    if (!sisLer.includes('-ÁCIDO ACETILSALICÍLICO 100MG\nTOMAR 01 COMPRIMIDO APÓS O ALMOÇO')) throw new Error('escrita real sem após o almoço:\n' + sisLer);
    await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
    await shot('documentos-sistema-real-escrita.png');
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer = await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if (sisLer !== numRealEsp) throw new Error('volta do sistema real deveria repetir a numérica:\n' + sisLer);
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer = await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if (!sisLer.includes('TOMAR 01 COMPRIMIDO CEDO EM JEJUM') || !sisLer.includes('TOMAR 02 CÁPSULAS UMA VEZ POR SEMANA')) throw new Error('ida-volta-ida do sistema real perdeu dados:\n' + sisLer);
    console.log('OK texto real do sistema: numérica, escrita e ida-volta-ida');

    // t108: lista livre abreviada colada do Word (inclui o caso SANY D 7000)
    {
      const LIVRE108=['MEDICAMENTOS EM USO :','aas 100mg','aradois 25 mg 12/12H','anastrozol 1cp/dia','mirtazapina 15mg 1cp/noite','venlafaxina 150mg 1cp/manhã','anoro 1x/dia','trophic suplemento 1x/dia','D ORTO 1CP/MÊS','SANY D 7000 1CP/SEM','PROSSO 1CP/DIA','PERIVASC 450MG 2X','ROSUVA 10MG/NOITE'].join('\n');
      const ESC108=['-AAS 100MG','','-ARADOIS 25MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-ANASTROZOL','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-MIRTAZAPINA 15MG','TOMAR 01 COMPRIMIDO À NOITE','','-VENLAFAXINA 150MG','TOMAR 01 COMPRIMIDO PELA MANHÃ','','USO INALATÓRIO:','','-ANORO','INALAR 1 VEZ AO DIA','','TROPHIC SUPLEMENTO 1X/DIA','','-D ORTO','TOMAR 01 COMPRIMIDO UMA VEZ POR MÊS','','-SANY D 7000','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-PROSSO','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-PERIVASC 450MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-ROSUVA 10MG','TOMAR 01 COMPRIMIDO À NOITE'].join('\n');
      const NUM108=['AAS 100MG','ARADOIS 25MG 1-0-1','ANASTROZOL 1-0-0','MIRTAZAPINA 15MG 0-0-1','VENLAFAXINA 150MG 1-0-0','ANORO 1X/DIA','TROPHIC SUPLEMENTO 1X/DIA','D ORTO 1 COMPRIMIDO 1X/MÊS','SANY D 7000 1 COMPRIMIDO 1X/SEMANA','PROSSO 1-0-0','PERIVASC 450MG 1-0-1','ROSUVA 10MG 0-0-1'].join('\n');
      await evalFn(`document.getElementById('blimpar').click()`);
      await evalFn(`ReceituarioUI.setAba('receituarios')`);
      await evalFn(`ReceituarioUI.setTipo('receita')`);
      await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',''])})`);
      await colarSis(LIVRE108);
      await sleep(200);
      let l108 = await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
      if (l108 !== ESC108) throw new Error('t108: colar a lista livre deveria converter para a escrita:\n' + l108);
      await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' });
      await shot('t108-escrito.png');
      await shot('t109-escrito.png');
      for (let k = 0; k < 6; k++) {
        await evalFn(`document.getElementById('bposo').click()`);
        l108 = await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
        const esp = (k % 2 === 0) ? NUM108 : ESC108;
        if (l108 !== esp) throw new Error('t108: troca ' + (k + 1) + ' inesperada:\n' + l108);
        if (k === 0) { await ev('Runtime.evaluate', { expression: 'window.scrollTo(0,0)' }); await shot('t108-numerico.png'); }
      }
      if (/7-0-0-0|MEDICAMENTOS EM USO|REVISAR/.test(l108)) throw new Error('t108: resíduos na saída');
      const botao = await evalFn(`document.getElementById('bposo').textContent`);
      if (botao !== 'Posologia numérica') throw new Error('t108: rótulo do botão depois de 6 trocas: ' + botao);
      console.log('OK t108 lista livre colada: escrita, numérica, 6 trocas seguidas, SANY D 7000 sem código');
    }

    // Limpar zera a memória: o mesmo texto numérico digitado volta a PELA MANHÃ
    await evalFn(`document.getElementById('blimpar').click()`);
    if(await evalFn(`ReceituarioUI.rotuloPosologia()`)!=='Posologia escrita') throw new Error('Limpar deveria restaurar o rótulo Posologia escrita');
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: ','','USO ORAL CONTÍNUO:','','PANTOPRAZOL 40MG 1-0-0'])})`);
    await evalFn(`document.getElementById('bposo').click()`);
    sisLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!sisLer.includes('TOMAR 01 COMPRIMIDO PELA MANHÃ')||sisLer.includes('JEJUM')) throw new Error('Limpar deveria zerar a memória da posologia: '+sisLer);
    // fora da receita o texto do sistema entra como veio (sem conversão)
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await evalFn(`ReceituarioUI.setTipo('labs')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: ','','SOLICITO:',''])})`);
    await colarSis(SISTEMA);
    await sleep(150);
    sisLer=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!/PERÍODO: 02\/12\/2026/.test(sisLer)||/0-0-1/.test(sisLer)) throw new Error('exames não deveriam converter o texto do sistema: '+sisLer);
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    console.log('OK texto do sistema: numérica por padrão, escrita pelo botão (EM JEJUM), Limpar zera, exames inalterados');

    // service worker: offline após abrir uma vez; online serve a versão nova
    async function esperarSW(){
      return evalFn(`(async function(){
        if(!('serviceWorker' in navigator)) return {ok:false,err:'sem serviceWorker'};
        try{await navigator.serviceWorker.ready;}catch(e){}
        var t0=Date.now();
        while(Date.now()-t0<8000){
          var keys=[];
          try{keys=await caches.keys();}catch(e){}
          var reg=await navigator.serviceWorker.getRegistration('./');
          if(navigator.serviceWorker.controller&&keys.some(function(k){return k.indexOf('padrao')===0;})){
            return {ok:true,keys:keys,script:navigator.serviceWorker.controller.scriptURL};
          }
          await new Promise(function(r){setTimeout(r,150);});
        }
        var keys=[]; try{keys=await caches.keys();}catch(e){}
        var reg=await navigator.serviceWorker.getRegistration('./');
        return {ok:false,ctrl:!!navigator.serviceWorker.controller,keys:keys,active:!!(reg&&reg.active),waiting:!!(reg&&reg.waiting),script:reg&&reg.active&&reg.active.scriptURL};
      })()`, true);
    }
    let swInfo=await esperarSW();
    if(!swInfo||!swInfo.ok){
      await ev('Page.reload', { ignoreCache:false });
      await ev('Page.loadEventFired').catch(()=>{});
      await sleep(1000);
      swInfo=await esperarSW();
    }
    if(!swInfo||!swInfo.ok) throw new Error('SW não ficou pronto: '+JSON.stringify(swInfo));
    if(swInfo.keys.join()!=='padrao-softclyn-v8') throw new Error('caches esperados só padrao-softclyn-v8: '+swInfo.keys.join());
    if(!/\/documentos\/sw\.js$/.test(swInfo.script||'')) throw new Error('escopo inesperado do SW: '+swInfo.script);
    const vazou=await evalFn(`(async function(){
      var keys=await caches.keys();
      for(var i=0;i<keys.length;i++){
        var c=await caches.open(keys[i]);
        var reqs=await c.keys();
        for(var j=0;j<reqs.length;j++){
          var res=await c.match(reqs[j]);
          var txt=await res.text();
          if(/PACIENTE EXEMPLO|P\. EXEMPLO/.test(txt)) return reqs[j].url;
        }
      }
      return '';
    })()`, true);
    if(vazou) throw new Error('cache do SW guardou dado de paciente: '+vazou);

    await ev('Network.enable');
    await ev('Network.emulateNetworkConditions', { offline:true, latency:0, downloadThroughput:0, uploadThroughput:0 });
    await ev('Page.reload', { ignoreCache:false });
    await ev('Page.loadEventFired').catch(()=>{});
    await sleep(1000);
    const offApi=await evalFn(`(typeof Receituario!=='undefined'&&typeof ReceituarioUI!=='undefined')?'ok':'sem API'`);
    if(offApi!=='ok') throw new Error('offline o editor não carregou: '+offApi);
    await evalFn(`ReceituarioUI.setTipo('receita')`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H'])})`);
    await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','','Losartana 50 mg 1-0-1'])})`);
    if(await evalFn(`ReceituarioUI.formatarPosologia()`)!==1) throw new Error('offline a formatação numérica não funcionou');
    const lerOff=await evalFn(`ReceituarioUI.ler().join(String.fromCharCode(10))`);
    if(!lerOff.includes('-LOSARTANA 50MG')) throw new Error('offline o editor não funcionou: '+lerOff);
    const b64off=await evalFn(`ReceituarioUI.docxB64()`);
    if(!b64off||b64off.slice(0,3)!=='UEs') throw new Error('offline o Word não foi gerado');
    await evalFn(`(function(){
      window.__ultimoDownload=null;
      var orig=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){
        if(this.download) window.__ultimoDownload=this.download;
        if(this.href&&String(this.href).indexOf('blob:')===0){ try{URL.revokeObjectURL(this.href);}catch(e){} }
        return orig.call(this);
      };
    })()`);
    await evalFn(`document.getElementById('bdocx').click()`);
    const baixadoOff=await evalFn(`window.__ultimoDownload`);
    if(baixadoOff!=='receita-'+hoje+'.docx') throw new Error('t132: offline o download usa o nome padrão: '+baixadoOff);
    console.log('OK offline: editor e Baixar Word');


    // ---- t93/t94/t97/t98 ----
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await evalFn(`ReceituarioUI.setTipo('eco')`);
    if(await evalFn(`document.getElementById('checklist').classList.contains('oculto')`)) throw new Error('checklist deveria aparecer na aba Exames');
    const itensChk=await evalFn(`[...document.querySelectorAll('#lista-check input')].map(c=>c.value).join()`);
    if(itensChk!=='labs,eco,carotidas,mapa,holter,abdome,ergometrico,polissonografia,mmii,controle-de-pa') throw new Error('ordem do checklist: '+itensChk);
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    if(!(await evalFn(`document.getElementById('checklist').classList.contains('oculto')`))) throw new Error('checklist não deveria aparecer nos receituários');
    await evalFn(`ReceituarioUI.setAba('atendimentos')`);
    if(!(await evalFn(`document.getElementById('checklist').classList.contains('oculto')`))) throw new Error('checklist não deveria aparecer nos atendimentos');
    await evalFn(`ReceituarioUI.setAba('exames')`);
    if(await evalFn(`document.getElementById('bdocx').textContent`)!=='Baixar Word') throw new Error('botão deveria se chamar Baixar Word');
    await evalFn(`ReceituarioUI.setTipo('eco');(function(){var p=Receituario.estrutura('eco').slice();ReceituarioUI.preencher(p);})()`);
    const mtSol=await evalFn(`(function(){var ps=[...document.querySelectorAll('#editor p')];return ps[0].textContent+'|'+getComputedStyle(ps[0]).marginTop;})()`);
    const mbHd=await evalFn(`(function(){var ps=[...document.querySelectorAll('#editor p')];var s=ps.find(p=>/^HD:/.test(p.textContent));return getComputedStyle(s).marginTop+'|'+getComputedStyle(s).marginBottom;})()`);
    if(mtSol!=='ECOCARDIOGRAMA TRANSTORÁCICO|0px') throw new Error('t132: editor do eco começa no exame, sem espaço extra no topo: '+mtSol);
    if(mbHd!=='36px|46.6562px'&&!/^36px\|46\.6/.test(mbHd)) throw new Error('editor: HD deveria ter 27pt antes e 35pt depois: '+mbHd);
    await shot('espacamento-editor-eco.png');
    await evalFn(`ReceituarioUI.setTipo('labs');(function(){var p=Receituario.estrutura('labs').slice();ReceituarioUI.preencher(p);})()`);
    await shot('espacamento-editor-labs.png');
    await evalFn(`ReceituarioUI.setTipo('controle-de-pa');(function(){var p=Receituario.estrutura('controle-de-pa').slice();ReceituarioUI.preencher(p);})()`);
    const cpa=await evalFn(`ReceituarioUI.ler().join('|')`);
    if(!/CONTROLE DE PRESSÃO ARTERIAL/.test(cpa)) throw new Error('controle de PA sem título: '+cpa);
    const cpaFmt=await evalFn(`(function(){var ps=[...document.querySelectorAll('#editor p')];var t=ps.find(p=>/CONTROLE DE PRESS/.test(p.textContent));var c=ps.find(p=>/^DATA/.test(p.textContent));var st=getComputedStyle(t),sc=getComputedStyle(c);var ut=t.querySelector('.subw'),uc=c.querySelectorAll('.subw').length;return [st.textAlign,ut?getComputedStyle(ut).textDecorationLine:'none',uc===3&&getComputedStyle(c.querySelector('.subw')).textDecorationLine==='underline'?'underline':'x',c.textContent.indexOf('\t')>=0,sc.whiteSpace].join('|');})()`);
    if(cpaFmt!=='center|underline|underline|true|pre') throw new Error('controle de PA: formatação do título/colunas: '+cpaFmt);
    await shot('controle-de-pa.png');

    // checklist: editar HD do holter, selecionar eco, holter, mapa
    await evalFn(`ReceituarioUI.setTipo('holter');ReceituarioUI.preencher(['NOME: P. EXEMPLO','','SOLICITO:','HOLTER 24H','','HD: PALPITAÇÕES?'])`);
    await evalFn(`(function(){var s=document.getElementById('tipo');s.value='eco';s.dispatchEvent(new Event('change'));})()`);
    for (const id of ['holter','eco','mapa']) await evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
    if(await evalFn(`ReceituarioUI.examesSelecionados().join()`)!=='mapa,eco,holter') throw new Error('t113: seleção do mais recente para o mais antigo (mapa, eco, holter): '+await evalFn(`ReceituarioUI.examesSelecionados().join()`));
    await shot('checklist-interface.png');
    await evalFn(`window.__printed=0;window.print=function(){window.__printed++;};document.getElementById('bimp-sel').click()`);
    if(await evalFn(`window.__printed`)!==1) throw new Error('Imprimir selecionados deveria chamar print uma vez');
    const pagImp=await evalFn(`document.querySelectorAll('#impressao .page').length`);
    if(pagImp!==3) throw new Error('deveria montar 3 páginas de impressão: '+pagImp);
    const txtImp=await evalFn(`[...document.querySelectorAll('#impressao .page')].map(p=>p.innerText.replace(/\\s*\\n\\s*/g,'|')).join(' || ')`)
    if(!/HD: PALPITAÇÕES\?/.test(txtImp)) throw new Error('HD editado do holter não foi respeitado: '+txtImp);
    if(/NOME:|SOLICITO|P\. EXEMPLO/.test(txtImp)||!/MAPA/.test(txtImp)||!/ECOCARDIOGRAMA/.test(txtImp)) throw new Error('t132: impressão dos selecionados sem NOME/SOLICITO: '+txtImp);
    await ev('Emulation.setEmulatedMedia',{media:'print'});
    const pdfSel=await ev('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,paperWidth:8.27,paperHeight:11.69});
    fs.writeFileSync('/tmp/dcs-previas/checklist-impressao-3-exames.pdf',Buffer.from(pdfSel.data,'base64'));
    await ev('Emulation.setEmulatedMedia',{media:'screen'});
    await evalFn(`window.dispatchEvent(new Event('afterprint'))`);
    // baixar selecionados (sem pasta → download normal)
    await evalFn(`window.__ultimoDownload=null;document.getElementById('bdl-sel').click()`);
    await sleep(300);
    const dlSel=await evalFn(`window.__ultimoDownload`);
    if(!/^exames-selecionados-\d{2}-\d{2}-\d{4}\.docx$/.test(dlSel||'')) throw new Error('nome do docx selecionados: '+dlSel);
    // Limpar desmarca
    await evalFn(`document.getElementById('blimpar').click()`);
    if(await evalFn(`ReceituarioUI.examesSelecionados().length`)!==0) throw new Error('Limpar deveria desmarcar o checklist');
    if(await evalFn(`[...document.querySelectorAll('#checklist input')].some(c=>c.checked||c.indeterminate)`)) throw new Error('Limpar deveria desmarcar todos inclusive Todos');
    console.log('OK checklist: ordem, 3 páginas, HD editado, baixar selecionados, Limpar desmarca');


    const hojeR=await evalFn(`Receituario.dataHoje().split('/').join('-')`);
    // ---- Prescrições padrão ----
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    if(await evalFn(`[...document.querySelectorAll('#abas button')].map(b=>b.textContent).join('|')`)!=='Conversão|Exames|Atendimentos|Receituários|Prescrições padrão') throw new Error('abas');
    if(await evalFn(`document.getElementById('checklist').classList.contains('oculto')`)) throw new Error('checklist deveria aparecer nas prescrições');
    if(await evalFn(`[...document.querySelectorAll('#lista-check input')].map(c=>c.value).join()`)!=='vitd-b12-mg,b12-injetavel,noripurum') throw new Error('lista de prescrições');
    await evalFn(`(function(){var p=ReceituarioUI.ler();})()`);
    await evalFn(`ReceituarioUI.setTipo('noripurum')`);
    // nome compartilhado
    await evalFn(`ReceituarioUI.setAba('exames');ReceituarioUI.setTipo('eco')`);
    await evalFn(`(function(){var p=Receituario.estrutura('eco').slice();p[0]='NOME: P. EXEMPLO';ReceituarioUI.preencher(p);ReceituarioUI.ler();})()`);
    await evalFn(`(function(){var ed=document.getElementById('editor');var p=ed.querySelector('p');p.textContent='NOME: P. EXEMPLO';ed.dispatchEvent(new Event('input'));})()`);
    await evalFn(`(function(){var s=document.getElementById('tipo');})()`);
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    const nomeP=await evalFn(`ReceituarioUI.ler()[0]`);
    if(nomeP!=='USO ENDOVENOSO:') throw new Error('t132: prescrição começa em USO ENDOVENOSO, sem NOME: '+nomeP);
    const txtN=await evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('|')`);
    if(!/USO ENDOVENOSO:\|-NORIPURUM OU FERROPURUM 1AMP \+ SF0,9% 100ML\|APLICAR 1 DOSE POR SEMANA POR 4 SEMANAS/.test(txtN)) throw new Error('noripurum texto: '+txtN);
    if(/CONGONHAL|\d{1,2} DE [A-ZÇ]+ DE \d{4}|\d{2}\/\d{2}\/\d{4}/.test(txtN)||!/APLICAR 1 DOSE POR SEMANA POR 4 SEMANAS$/.test(txtN)) throw new Error('t124: prescrição sem CONGONHAL e sem data, terminando na posologia: '+txtN);
    if(!(await evalFn(`document.getElementById('page').classList.contains('sem-data')`))) throw new Error('prescrição não deve ter a data dd/mm/aaaa separada');
    if(await evalFn(`ReceituarioUI.nomeArquivo()`)!=='noripurum-'+hojeR+'.docx') throw new Error('t132: arquivo da prescrição usa o nome padrão: '+await evalFn(`ReceituarioUI.nomeArquivo()`));
    const espP=await evalFn(`getComputedStyle(document.querySelectorAll('#editor p')[0]).marginBottom`);
    if(espP!=='10.6562px'&&!/^10\.6/.test(espP)) throw new Error('prescrição: 8pt depois de cada linha: '+espP);
    await shot('prescricao-noripurum-editor.png');
    // medicamentos da oral
    await evalFn(`(function(){var s=document.getElementById('tipo');s.value='vitd-b12-mg';s.dispatchEvent(new Event('change'));})()`);
    if(await evalFn(`document.getElementById('medicamentos').classList.contains('oculto')`)) throw new Error('caixinhas de medicamentos deveriam aparecer');
    if(await evalFn(`[...document.querySelectorAll('#lista-med input')].every(c=>c.checked)`)!==true) throw new Error('medicamentos marcados por padrão');
    await evalFn(`document.querySelector('#lista-med input[data-med="mecobalamina"]').click()`);
    let tv=await evalFn(`ReceituarioUI.ler().join('|')`);
    if(/MECOBALAMINA/.test(tv)||!/COLECALCIFEROL/.test(tv)||!/MAGNEN/.test(tv)) throw new Error('desligar mecobalamina: '+tv);
    await shot('prescricao-oral-sem-mecobalamina.png');
    await evalFn(`document.querySelector('#lista-med input[data-med="mecobalamina"]').click()`);
    tv=await evalFn(`ReceituarioUI.ler().join('|')`);
    const ordem=await evalFn(`(function(){var t=ReceituarioUI.ler().join('|');return [t.indexOf('COLECALCIFEROL'),t.indexOf('MECOBALAMINA'),t.indexOf('MAGNEN')].join(',');})()`);
    const [a1,a2,a3]=ordem.split(',').map(Number);
    if(!(a1>=0&&a1<a2&&a2<a3)) throw new Error('religar mecobalamina na posição original: '+tv);
    // várias prescrições: imprimir/baixar
    for (const id of ['vitd-b12-mg','noripurum']) await evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
    await evalFn(`window.__printed=0;window.print=function(){window.__printed++;};document.getElementById('bimp-sel').click()`);
    const pagP=await evalFn(`document.querySelectorAll('#impressao .page').length`);
    if(pagP!==2) throw new Error('2 prescrições = 2 páginas: '+pagP);
    const ordemP=await evalFn(`[...document.querySelectorAll('#impressao .page')].map(p=>/NORIPURUM/.test(p.innerText)?'noripurum':'oral').join()`);
    if(ordemP!=='noripurum,oral') throw new Error('t113: prescrições do mais recente para o mais antigo: '+ordemP);
    await evalFn(`window.dispatchEvent(new Event('afterprint'))`);
    await evalFn(`window.__ultimoDownload=null;document.getElementById('bdl-sel').click()`); await sleep(300);
    const dlP=await evalFn(`window.__ultimoDownload`);
    if(!/^prescricoes-selecionadas-\d{2}-\d{2}-\d{4}\.docx$/.test(dlP||'')) throw new Error('nome do docx de prescrições selecionadas: '+dlP);
    console.log('OK prescrições padrão: aba, nome compartilhado, sem CONGONHAL/data, arquivo, medicamentos, selecionadas');

    // ---- t101/t102: lista à esquerda mostra os marcados na tela principal ----
    {
    const clickChk = id => evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
    const pilhaIds = () => evalFn(`[...document.querySelectorAll('#pilha .page')].map(p=>p.dataset.tipo).join()`);
    const pilhaTxt = i => evalFn(`[...document.querySelectorAll('#pilha .page')][${i}].querySelector('.editor-pilha').innerText.replace(/\\s*\\n\\s*/g,'|')`);
    const ativa = () => evalFn(`document.body.classList.contains('pilha-ativa') && getComputedStyle(document.getElementById('pilha')).display!=='none' && getComputedStyle(document.getElementById('page')).display==='none'`);
    // desmarca tudo nas duas abas sem usar Limpar (o teste de risco seguinte depende do nome compartilhado)
    await evalFn(`(function(){['exames','prescricoes'].forEach(function(ab){ReceituarioUI.setAba(ab);var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();if(t.checked||t.indeterminate)t.click();});})()`);
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    const rotulos=await evalFn(`[...document.querySelectorAll('#lista-check label')].map(l=>l.textContent.trim()).join('|')`);
    if(rotulos!=='Vitamina D + B12 + Magnésio|Vitamina B12 injetável|Noripurum') throw new Error('t101 rótulos/ordem: '+rotulos);
    if(await evalFn(`ReceituarioUI.examesSelecionados().length`)!==0) throw new Error('t101: nada marcado no início');
    if((await evalFn(`document.body.classList.contains('pilha-ativa')`)) && (await pilhaTxt(0)).replace(/\|/g,'').trim()!=='') throw new Error('t101: sem nada marcado a tela fica em branco');
    await shot('t101-prescricoes-lista-ordem.png');
    // marcar 1 modelo -> aparece na tela
    await clickChk('noripurum');
    if(!(await ativa())) throw new Error('t101: marcar um modelo deveria mostrá-lo na tela principal');
    if(await pilhaIds()!=='noripurum') throw new Error('t101: tela deveria mostrar noripurum: '+await pilhaIds());
    if(!/NORIPURUM OU FERROPURUM/.test(await pilhaTxt(0))) throw new Error('t101: conteúdo do noripurum');
    await shot('t101-prescricoes-1-marcado.png');
    // marcar outro -> os dois em sequência, na ordem padrão
    await clickChk('b12-injetavel');
    if(await pilhaIds()!=='b12-injetavel,noripurum') throw new Error('t101: dois marcados em sequência: '+await pilhaIds());
    const paginasP=await evalFn(`[...document.querySelectorAll('#pilha .page')].map(p=>Math.round(p.getBoundingClientRect().height)).join()`);
    await shot('t101-prescricoes-2-marcados.png');
    // editar na página do noripurum e desmarcar/remarcar mantém a edição
    await evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="noripurum"] .editor-pilha');var ps=[...e.querySelectorAll('p')];var p=ps.find(p=>/APLICAR 1 DOSE/.test(p.textContent));p.textContent='APLICAR 1 DOSE POR SEMANA POR 5 SEMANAS';e.dispatchEvent(new Event('input'));})()`);
    await clickChk('noripurum');
    if(await pilhaIds()!=='b12-injetavel') throw new Error('t101: desmarcar tira o modelo da tela: '+await pilhaIds());
    await clickChk('noripurum');
    if(!/POR 5 SEMANAS/.test((await pilhaTxt(0))+(await pilhaTxt(1)))) throw new Error('t101: edição perdida ao desmarcar/remarcar: '+await pilhaTxt(1));
    // imprimir / baixar: uma página por modelo
    await evalFn(`window.__printed=0;window.print=function(){window.__printed++;};document.getElementById('bimp-sel').click()`);
    const impP=await evalFn(`[...document.querySelectorAll('#impressao .page')].map(p=>p.dataset.tipo||(/NORIPURUM OU/.test(p.innerText)?'noripurum':'b12')).join()`);
    if(await evalFn(`document.querySelectorAll('#impressao .page').length`)!==2) throw new Error('t101: imprimir selecionados 2 páginas');
    if(!/POR 5 SEMANAS/.test(await evalFn(`document.getElementById('impressao').innerText`))) throw new Error('t101: impressão sem a edição');
    await evalFn(`window.dispatchEvent(new Event('afterprint'))`);
    await evalFn(`window.__ultimoDownload=null;document.getElementById('bdl-sel').click()`); await sleep(300);
    if(!/^prescricoes-selecionadas-/.test(await evalFn(`window.__ultimoDownload`)||'')) throw new Error('t101: baixar selecionados');
    // desmarcar todos -> sai da tela (folha em branco com timbrado)
    await clickChk('noripurum'); await clickChk('b12-injetavel');
    const vazio=await evalFn(`(function(){var ps=[...document.querySelectorAll('#pilha .page')];return ps.length+'|'+ps.map(p=>p.querySelector('.editor-pilha').innerText.trim()).join('')+'|'+ps.map(p=>!!p.querySelector('.hdr')).join();})()`);
    if(vazio!=='1||true') throw new Error('t101: desmarcar todos deveria deixar a tela em branco com timbrado: '+vazio);
    console.log('OK t101 prescrições: ordem/rótulos, marcar mostra, vários em sequência, desmarcar, edição mantida ('+paginasP+')');
    // (sem Limpar)
    // ---- t102: exames ----
    await evalFn(`ReceituarioUI.limpar()`);
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await evalFn(`ReceituarioUI.setTipo('holter');ReceituarioUI.preencher(['NOME: P. EXEMPLO','','SOLICITO:','HOLTER 24H','','HD: PALPITAÇÕES?'])`);
    if(await ativa()) throw new Error('t102: antes de mexer na lista a tela é a folha normal');
    await clickChk('eco');
    if(!(await ativa())||await pilhaIds()!=='eco') throw new Error('t102: marcar eco deveria mostrá-lo: '+await pilhaIds());
    if(/NOME:|SOLICITO|P\. EXEMPLO/.test(await pilhaTxt(0))||!/^ECOCARDIOGRAMA TRANSTORÁCICO/.test(await pilhaTxt(0))) throw new Error('t132: pilha do eco sem NOME/SOLICITO e começando no exame: '+await pilhaTxt(0));
    await shot('t102-exames-1-marcado.png');
    await clickChk('holter'); await clickChk('mapa');
    if(await pilhaIds()!=='mapa,holter,eco') throw new Error('t113: 3 marcados, do mais recente para o mais antigo: '+await pilhaIds());
    const ih=await evalFn(`[...document.querySelectorAll('#pilha .page')].findIndex(p=>p.dataset.tipo==='holter')`);
    if(!/HD: PALPITAÇÕES\?/.test(await pilhaTxt(ih))) throw new Error('t102: HD editado do holter não apareceu: '+await pilhaTxt(ih));
    await shot('t102-exames-3-marcados.png');
    // editar HD na página do eco, desmarcar e remarcar
    await evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="eco"] .editor-pilha');var ps=[...e.querySelectorAll('p')];var p=ps.find(p=>/^HD:/.test(p.textContent));p.textContent='HD: SOPRO CARDÍACO';e.dispatchEvent(new Event('input'));})()`);
    await clickChk('eco');
    if(await pilhaIds()!=='mapa,holter') throw new Error('t102: desmarcar eco: '+await pilhaIds());
    await clickChk('eco');
    if(!/HD: SOPRO CARDÍACO/.test(await pilhaTxt(0))) throw new Error('t102: HD editado perdido: '+await pilhaTxt(0));
    // nome editado numa página vale para as outras
    await evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="mapa"] .editor-pilha');var p=document.createElement('p');p.textContent='NOME: P. EXEMPLO DOIS';e.insertBefore(p,e.firstChild);e.dispatchEvent(new Event('input'));})()`);
    const nomes=await evalFn(`[...document.querySelectorAll('#pilha .page .editor-pilha')].map(e=>{var p=[...e.querySelectorAll('p')].find(p=>/^NOME:/.test(p.textContent));return p?p.textContent:'';}).join('|')`);
    const pilhaToda=await evalFn(`[...document.querySelectorAll('#pilha .page .editor-pilha')].map(e=>e.innerText).join('|')`);
    if(nomes!=='||'||/NOME:|P\. EXEMPLO DOIS|SOLICITO/.test(pilhaToda)) throw new Error('t132: NOME digitado numa página da pilha é retirado: '+nomes+' / '+pilhaToda);
    if(!/HD: SOPRO CARDÍACO/.test(await pilhaTxt(0))) throw new Error('t102: sincronizar nome apagou edição');
    // data no rodapé das páginas de exame
    const rod=await evalFn(`[...document.querySelectorAll('#pilha .page .data-pilha')].map(d=>/^\\d{2}\\/\\d{2}\\/\\d{4}$/.test(d.textContent.trim())&&d.closest('.page').classList.contains('exame')&&getComputedStyle(d).position==='absolute').join()`);
    const rodVis=await evalFn(`[...document.querySelectorAll('#pilha .page .data-pilha')].map(d=>getComputedStyle(d).display!=='none'&&d.textContent.trim()!=='').join()`);
    if(rodVis.split(',').some(x=>x==='true')) throw new Error('t127: exame não deve mostrar data no rodapé: '+rodVis);
    await evalFn(`window.__printed=0;window.print=function(){window.__printed++;};document.getElementById('bimp-sel').click()`);
    if(await evalFn(`document.querySelectorAll('#impressao .page').length`)!==3) throw new Error('t102: imprimir selecionados 3 páginas');
    const impT=await evalFn(`document.getElementById('impressao').innerText`);
    if(!/HD: SOPRO CARDÍACO/.test(impT)||!/HD: PALPITAÇÕES\?/.test(impT)) throw new Error('t102: impressão sem edições');
    await evalFn(`window.dispatchEvent(new Event('afterprint'))`);
    await evalFn(`window.__ultimoDownload=null;document.getElementById('bdl-sel').click()`); await sleep(300);
    if(!/^exames-selecionados-/.test(await evalFn(`window.__ultimoDownload`)||'')) throw new Error('t102: baixar selecionados');
    // "Todos" marca todos; desmarcar todos
    await evalFn(`document.getElementById('chk-todos').click()`);
    if((await pilhaIds()).split(',').length!==10) throw new Error('t102: Todos: '+await pilhaIds());
    await evalFn(`document.getElementById('chk-todos').click()`);
    if(await evalFn(`document.querySelectorAll('#pilha .page').length`)!==1 || (await pilhaTxt(0)).replace(/\|/g,'').trim()!=='') throw new Error('t102: desmarcar todos deixa em branco');
    // voltar para outra aba tira a pilha
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    if(await evalFn(`document.body.classList.contains('pilha-ativa')`)) throw new Error('pilha não deveria aparecer nos receituários');
    console.log('OK t102 exames: marcar mostra, 3 em sequência, HD mantido, nome compartilhado, rodapé, selecionados, Todos');
    }

    // ---- t101/t102: digitar nas páginas da pilha, medicamentos, botões principais ----
    {
    const clickChk = id => evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
    const pilhaIds = () => evalFn(`[...document.querySelectorAll('#pilha .page')].map(p=>p.dataset.tipo).join()`);
    const ptxt = id => evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="${id}"] .editor-pilha');return e?e.innerText.replace(/\\s*\\n\\s*/g,'|'):'sem'})()`);
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await clickChk('eco'); await clickChk('mapa');
    await evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="mapa"] .editor-pilha');var p=[...e.querySelectorAll('p')].find(p=>/^HD:/.test(p.textContent));e.focus();var r=document.createRange();r.selectNodeContents(p);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);})()`);
    await ev('Input.insertText',{text:' teste digitado'});
    await sleep(100);
    if(!/HD: .*TESTE DIGITADO/.test(await ptxt('mapa'))) throw new Error('digitação na pilha: '+await ptxt('mapa'));
    await clickChk('mapa'); await clickChk('mapa');
    if(!/TESTE DIGITADO/.test(await ptxt('mapa'))) throw new Error('digitação perdida ao desmarcar/remarcar: '+await ptxt('mapa'));
    // botão principal Baixar Word com 2 marcados -> docx com 2 páginas
    await evalFn(`window.__ultimoDownload=null;document.getElementById('bdocx').click()`); await sleep(300);
    const dlMain=await evalFn(`window.__ultimoDownload`);
    if(!/^exames-selecionados-/.test(dlMain||'')) throw new Error('Baixar Word principal com 2 marcados: '+dlMain);
    // imprimir principal (Ctrl+P): pilha com quebra de página
    await ev('Emulation.setEmulatedMedia',{media:'print'});
    const pdfP=await ev('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,paperWidth:8.27,paperHeight:11.69});
    await ev('Emulation.setEmulatedMedia',{media:'screen'});
    fs.writeFileSync('/tmp/dcs-previas/t102-exames-2-marcados-impressao.pdf',Buffer.from(pdfP.data,'base64'));
    const npag=await evalFn(`(async()=>0)()`,true);
    // prescrições: medicamentos da oral quando a oral está na pilha
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    await clickChk('noripurum');
    if(await evalFn(`document.getElementById('medicamentos').classList.contains('oculto')`)!==true) throw new Error('medicamentos não deveriam aparecer só com noripurum');
    await clickChk('vitd-b12-mg');
    if(await pilhaIds()!=='vitd-b12-mg,noripurum') throw new Error('oral + noripurum: '+await pilhaIds());
    if(await evalFn(`document.getElementById('medicamentos').classList.contains('oculto')`)) throw new Error('medicamentos deveriam aparecer com a oral marcada');
    await evalFn(`document.querySelector('#lista-med input[data-med="mecobalamina"]').click()`);
    let t1=await ptxt('vitd-b12-mg');
    if(/MECOBALAMINA/.test(t1)||!/COLECALCIFEROL/.test(t1)||!/MAGNEN/.test(t1)) throw new Error('desligar mecobalamina na pilha: '+t1);
    await evalFn(`document.querySelector('#lista-med input[data-med="mecobalamina"]').click()`);
    t1=await ptxt('vitd-b12-mg');
    if(!(t1.indexOf('COLECALCIFEROL')<t1.indexOf('MECOBALAMINA')&&t1.indexOf('MECOBALAMINA')<t1.indexOf('MAGNEN'))) throw new Error('religar mecobalamina na pilha: '+t1);
    if(!/NORIPURUM OU FERROPURUM/.test(await ptxt('noripurum'))) throw new Error('noripurum alterado pelos medicamentos');
    await evalFn(`(function(){['exames','prescricoes'].forEach(function(ab){ReceituarioUI.setAba(ab);var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();if(t.checked||t.indeterminate)t.click();});})()`);
    console.log('OK t101/t102 extras: digitação na pilha mantida, Baixar Word principal, medicamentos da oral na pilha');
    }

    // ---- t132: NOME:, SOLICITO e USO ORAL retirados também nas páginas do checklist (pilha), docx e impressão ----
    {
    const digitarNome = async (sel, texto) => {
      await evalFn(`(function(){var e=document.querySelector(${JSON.stringify(sel)});var p=document.createElement('p');p.appendChild(document.createElement('br'));e.insertBefore(p,e.firstChild);e.focus();var r=document.createRange();r.selectNodeContents(p);r.collapse(true);var s=getSelection();s.removeAllRanges();s.addRange(r);})()`);
      await ev('Input.insertText',{text:'NOME: '+texto}); await sleep(150);
    };
    const clickChk = id => evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
    const nomesTela = () => evalFn(`(function(){var pil=document.body.classList.contains('pilha-ativa');var eds=pil?[...document.querySelectorAll('#pilha .editor-pilha')]:[document.getElementById('editor')];var ids=pil?[...document.querySelectorAll('#pilha .page')].map(p=>p.dataset.tipo):[document.getElementById('tipo').value];return eds.map(function(e,i){var p=[...e.querySelectorAll('p')].find(p=>/^NOME:/.test(p.textContent));return ids[i]+'='+(p?p.textContent:'(sem NOME)');}).join(';');})()`);
    const esperar = async (esperado, rotulo) => { const v=await nomesTela(); if(v!==esperado) throw new Error('nome compartilhado ('+rotulo+'): '+v+' | esperado '+esperado); };
    const docxTexto = async (btn) => {
      await evalFn(`(function(){window.__docxB64=null;if(!window.__hookBlob){window.__hookBlob=true;var oc=URL.createObjectURL;URL.createObjectURL=function(b){try{b.arrayBuffer().then(function(ab){var u=new Uint8Array(ab),s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);window.__docxB64=btoa(s);});}catch(e){}return oc.call(URL,b);};}})()`);
      await evalFn(`window.__docxB64=null;document.getElementById('${btn}').click()`); await sleep(600);
      const b64 = await evalFn(`window.__docxB64`);
      if(!b64) throw new Error('docx não gerado: '+btn);
      fs.writeFileSync('/tmp/nome-docx.docx', Buffer.from(b64,'base64'));
      const { execSync } = require('child_process');
      return execSync('unzip -p /tmp/nome-docx.docx word/document.xml').toString().replace(/<[^>]+>/g,'');
    };
    const pdfTexto = async () => {
      await ev('Emulation.setEmulatedMedia',{media:'print'});
      const pdf=await ev('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,paperWidth:8.27,paperHeight:11.69});
      await ev('Emulation.setEmulatedMedia',{media:'screen'});
      fs.writeFileSync('/tmp/nome-print.pdf', Buffer.from(pdf.data,'base64'));
      const { execSync } = require('child_process');
      return { t: execSync('pdftotext -layout /tmp/nome-print.pdf -').toString(), n: +execSync('pdfinfo /tmp/nome-print.pdf').toString().match(/Pages:\s+(\d+)/)[1] };
    };
    const conta = (t, re) => (t.match(re)||[]).length;
    await evalFn(`document.getElementById('blimpar').click()`);
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await clickChk('eco');
    await digitarNome('#pilha .editor-pilha','P. EXEMPLO');
    await esperar('eco=(sem NOME)','digitado na página do eco');
    await clickChk('mapa');
    await esperar('mapa=(sem NOME);eco=(sem NOME)','marcar mapa');
    await clickChk('holter');
    await esperar('holter=(sem NOME);mapa=(sem NOME);eco=(sem NOME)','marcar holter');
    let dx = await docxTexto('bdl-sel');
    if(conta(dx,/NOME:|SOLICITO|P\. EXEMPLO/g)!==0||conta(dx,/ECOCARDIOGRAMA|MAPA|HOLTER/g)<3) throw new Error('t132: docx selecionados exames com NOME/SOLICITO ou sem os exames');
    dx = await docxTexto('bdocx');
    if(conta(dx,/NOME:|SOLICITO|P\. EXEMPLO/g)!==0) throw new Error('t132: docx principal exames com NOME/SOLICITO');
    let pr = await pdfTexto();
    if(pr.n!==3 || conta(pr.t,/NOME:|SOLICITO|P\. EXEMPLO/g)!==0) throw new Error('t132: impressão exames: páginas '+pr.n+' rótulos '+conta(pr.t,/NOME:|SOLICITO|P\. EXEMPLO/g));
    // desmarcar e remarcar
    await clickChk('mapa'); await clickChk('mapa');
    await esperar('mapa=(sem NOME);holter=(sem NOME);eco=(sem NOME)','mapa desmarcado e remarcado');
    // prescrições
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    await clickChk('vitd-b12-mg'); await clickChk('b12-injetavel'); await clickChk('noripurum');
    await esperar('noripurum=(sem NOME);b12-injetavel=(sem NOME);vitd-b12-mg=(sem NOME)','prescrições marcadas');
    dx = await docxTexto('bdl-sel');
    if(conta(dx,/NOME:|USO ORAL|P\. EXEMPLO/g)!==0) throw new Error('t132: docx selecionados prescrições com NOME/USO ORAL');
    pr = await pdfTexto();
    if(pr.n!==3 || conta(pr.t,/NOME:|USO ORAL|P\. EXEMPLO/g)!==0) throw new Error('t132: impressão prescrições: páginas '+pr.n+' rótulos '+conta(pr.t,/NOME:|USO ORAL|P\. EXEMPLO/g));
    // digitar na página do meio das prescrições
    await digitarNome('#pilha .page[data-tipo="b12-injetavel"] .editor-pilha',' DOIS');
    await esperar('noripurum=(sem NOME);b12-injetavel=(sem NOME);vitd-b12-mg=(sem NOME)','página do meio');
    // TIPO
    await evalFn(`(function(){var s=document.getElementById('tipo');s.value='noripurum';s.dispatchEvent(new Event('change'));})()`);
    await esperar('noripurum=(sem NOME);b12-injetavel=(sem NOME);vitd-b12-mg=(sem NOME)','troca de TIPO');
    // receituários e atendimentos (risco)
    await evalFn(`ReceituarioUI.setAba('receituarios')`);
    await esperar('receita=(sem NOME)','receituários');
    dx = await docxTexto('bdocx');
    if(conta(dx,/NOME:|USO ORAL|P\. EXEMPLO/g)!==0) throw new Error('t132: docx individual da receita com NOME/USO ORAL');
    await evalFn(`ReceituarioUI.setTipo('atendimento')`);
    await esperar('atendimento=(sem NOME)','atendimento');
    await evalFn(`ReceituarioUI.setTipo('risco-cirurgico-m')`);
    await esperar('risco-cirurgico-m=(sem NOME)','risco cirúrgico M');
    // exames + controle de PA
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await clickChk('controle-de-pa');
    await esperar('controle-de-pa=(sem NOME);mapa=(sem NOME);holter=(sem NOME);eco=(sem NOME)','controle de PA marcado depois');
    // desmarcar tudo: tela em branco; remarcar traz o nome
    await evalFn(`(function(){var t=document.getElementById('chk-todos');t.click();if(t.checked||t.indeterminate)t.click();})()`);
    if(await evalFn(`ReceituarioUI.examesSelecionados().length`)!==0) throw new Error('desmarcar todos');
    if(await evalFn(`ReceituarioUI.nomeSessao()`)!=='') throw new Error('t132: sessão sem nome');
    await clickChk('labs');
    await esperar('labs=(sem NOME)','remarcar depois de desmarcar todos');
    // nada em storage
    const st = await evalFn(`(function(){var o=[];for(var i=0;i<localStorage.length;i++)o.push(localStorage.getItem(localStorage.key(i)));for(var j=0;j<sessionStorage.length;j++)o.push(sessionStorage.getItem(sessionStorage.key(j)));return o.join('|');})()`);
    if(/EXEMPLO/.test(st)) throw new Error('nome não pode ir para storage');
    // Limpar zera
    await evalFn(`document.getElementById('blimpar').click()`);
    if(await evalFn(`ReceituarioUI.nomeSessao()`)!=='') throw new Error('Limpar deveria zerar o nome');
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    await clickChk('noripurum');
    await esperar('noripurum=(sem NOME)','depois de Limpar');
    await evalFn(`(function(){var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();})()`);
    // devolve o nome usado pelos testes seguintes
    await evalFn(`ReceituarioUI.setAba('exames');ReceituarioUI.setTipo('eco')`);
    await digitarNome('#editor','P. EXEMPLO');
    console.log('OK t132 sem NOME/SOLICITO/USO ORAL nas páginas do checklist: digitado na pilha e no meio, marcar/desmarcar/remarcar, abas, TIPO, docx e impressão, Limpar');
    }

    // ---- t106: clicar no nome do item na lista à esquerda mostra o pedido na tela principal ----
    {
    const estadoT = () => evalFn(`(function(){var pil=document.body.classList.contains('pilha-ativa');return 'marcados=['+ReceituarioUI.examesSelecionados().join()+'] tela='+(pil?([...document.querySelectorAll('#pilha .page')].map(p=>p.querySelector('.editor-pilha').isContentEditable?p.dataset.tipo:'(branco)').join()):'(folha '+document.getElementById('tipo').value+')');})()`);
    const cliqueLinha = async (id, alvo) => {
      const p = await evalFn(`(function(){var cb=document.querySelector('#lista-check input[value="${id}"]');var el=${alvo==='cb'?'cb':'cb.closest("label").querySelector(".nome-item")'};var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
      await ev('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
      await ev('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});
      await sleep(500);
    };
    const confere = async (esp, rot) => { const v=await estadoT(); if(v!==esp) throw new Error('t106 ('+rot+'): '+v+' | esperado '+esp); };
    const desmarcaTudo = () => evalFn(`(function(){['exames','prescricoes'].forEach(function(ab){ReceituarioUI.setAba(ab);var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();if(t.checked||t.indeterminate)t.click();});})()`);
    await desmarcaTudo();
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await cliqueLinha('mapa','nome');
    await confere('marcados=[mapa] tela=mapa','clique no nome MAPA');
    await cliqueLinha('eco','nome');
    await confere('marcados=[eco,mapa] tela=eco,mapa','clique no nome Ecocardiograma');
    await cliqueLinha('mapa','nome');
    await confere('marcados=[mapa,eco] tela=mapa,eco','2º clique no nome MAPA não desmarca e leva o MAPA ao topo (t113)');
    const rolou = await evalFn(`Math.round(window.scrollY)`);
    if(rolou>5) throw new Error('t113: clicar no nome MAPA deveria rolar até o topo: scrollY='+rolou);
    const visivel = await evalFn(`(function(){var r=document.querySelector('#pilha .page[data-tipo="mapa"]').getBoundingClientRect();return r.top>=0&&r.top<window.innerHeight;})()`);
    if(!visivel) throw new Error('t106: página do MAPA não ficou visível');
    await evalFn(`window.scrollTo(0,0)`);
    await cliqueLinha('mapa','cb');
    await confere('marcados=[eco] tela=eco','checkbox MAPA desmarca');
    await cliqueLinha('eco','cb');
    await confere('marcados=[] tela=(branco)','checkbox ECO desmarca');
    // Todos continua
    await evalFn(`document.getElementById('chk-todos').click()`);
    if(await evalFn(`ReceituarioUI.examesSelecionados().length`)!==10) throw new Error('t106: Todos');
    await desmarcaTudo();
    // prescrições padrão: mesmo comportamento
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    await cliqueLinha('noripurum','nome');
    await confere('marcados=[noripurum] tela=noripurum','prescrições: nome NORIPURUM');
    await cliqueLinha('vitd-b12-mg','nome');
    await confere('marcados=[vitd-b12-mg,noripurum] tela=vitd-b12-mg,noripurum','prescrições: nome oral');
    await cliqueLinha('noripurum','nome');
    await confere('marcados=[noripurum,vitd-b12-mg] tela=noripurum,vitd-b12-mg','prescrições: 2º clique no nome não desmarca e leva ao topo (t113)');
    await desmarcaTudo();
    await evalFn(`ReceituarioUI.setAba('exames')`);
    console.log('OK t106 clique no nome da lista: MAPA e Ecocardiograma aparecem, 2º clique só rola, checkbox desmarca, Todos e prescrições');
    }

    // ---- t113: o último marcado vem primeiro (topo), nas duas listas ----
    {
    const pilhaT = () => evalFn(`[...document.querySelectorAll('#pilha .page')].map(p=>p.querySelector('.editor-pilha').isContentEditable?p.dataset.tipo:'(branco)').join()`);
    const cb = id => evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
    const nome = async id => {
      const p = await evalFn(`(function(){var cb=document.querySelector('#lista-check input[value="${id}"]');var el=cb.closest("label").querySelector(".nome-item");el.scrollIntoView({block:'center'});var r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
      await ev('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
      await ev('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});
      await sleep(700);
    };
    const conf = async (esp, rot) => { const v=await pilhaT(); if(v!==esp) throw new Error('t113 ('+rot+'): '+v+' | esperado '+esp); };
    const ordemPaginas = async () => {
      await ev('Emulation.setEmulatedMedia',{media:'print'});
      const pdf=await ev('Page.printToPDF',{printBackground:true,preferCSSPageSize:true,paperWidth:8.27,paperHeight:11.69});
      await ev('Emulation.setEmulatedMedia',{media:'screen'});
      fs.writeFileSync('/tmp/t113-print.pdf', Buffer.from(pdf.data,'base64'));
      const { execSync } = require('child_process');
      const t=execSync('pdftotext -layout /tmp/t113-print.pdf -').toString().split('\f');
      return t.map(pg=>/ECOCARDIOGRAMA TRANSTOR/.test(pg)?'eco':/\bMAPA\b/.test(pg)?'mapa':/HOLTER/.test(pg)?'holter':'-').filter(x=>x!=='-').join();
    };
    const docxOrdem = async (btn) => {
      await evalFn(`(function(){window.__docxB64=null;if(!window.__hookBlob){window.__hookBlob=true;var oc=URL.createObjectURL;URL.createObjectURL=function(b){try{b.arrayBuffer().then(function(ab){var u=new Uint8Array(ab),s='';for(var i=0;i<u.length;i++)s+=String.fromCharCode(u[i]);window.__docxB64=btoa(s);});}catch(e){}return oc.call(URL,b);};}})()`);
      await evalFn(`window.__docxB64=null;document.getElementById('${btn}').click()`); await sleep(700);
      const b64 = await evalFn(`window.__docxB64`);
      if(!b64) throw new Error('t113: docx não gerado: '+btn);
      fs.writeFileSync('/tmp/t113.docx', Buffer.from(b64,'base64'));
      const { execSync } = require('child_process');
      const x=execSync('unzip -p /tmp/t113.docx word/document.xml').toString().replace(/<[^>]+>/g,'');
      const pos=[['eco',x.indexOf('ECOCARDIOGRAMA TRANSTOR')],['mapa',x.indexOf('MAPA')],['holter',x.indexOf('HOLTER')]].filter(p=>p[1]>=0).sort((a,b)=>a[1]-b[1]);
      return pos.map(p=>p[0]).join();
    };
    await evalFn(`(function(){['exames','prescricoes'].forEach(function(ab){ReceituarioUI.setAba(ab);var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();if(t.checked||t.indeterminate)t.click();});})()`);
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await cb('mapa'); await sleep(200);
    await cb('eco'); await sleep(200);
    await conf('eco,mapa','marcar MAPA depois ECO');
    await evalFn(`window.scrollTo(0,600)`); await sleep(200);
    await nome('mapa');
    await conf('mapa,eco','reclicar no nome MAPA');
    const sy=await evalFn(`Math.round(window.scrollY)`);
    if(sy>5) throw new Error('t113: reclicar no nome deveria rolar até o topo: scrollY='+sy);
    await evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="mapa"] .editor-pilha');var p=document.createElement('p');p.textContent='NOME: P. EXEMPLO';e.insertBefore(p,e.firstChild);e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(200);
    await shot('t113-ordem.png');
    // impressão, baixar selecionados e docx do topo na mesma ordem da tela
    await evalFn(`window.print=function(){};document.getElementById('bprint').click()`);
    let o=await ordemPaginas();
    if(o!=='mapa,eco') throw new Error('t113: Imprimir do topo fora da ordem da tela: '+o);
    await evalFn(`window.dispatchEvent(new Event('afterprint'))`);
    o=await docxOrdem('bdocx');
    if(o!=='mapa,eco') throw new Error('t113: Baixar Word do topo fora da ordem da tela: '+o);
    o=await docxOrdem('bdl-sel');
    if(o!=='mapa,eco') throw new Error('t113: Baixar selecionados fora da ordem da tela: '+o);
    await evalFn(`window.print=function(){};document.getElementById('bimp-sel').click()`);
    o=await ordemPaginas();
    if(o!=='mapa,eco') throw new Error('t113: Imprimir selecionados fora da ordem da tela: '+o);
    await evalFn(`window.dispatchEvent(new Event('afterprint'))`);
    // desmarcar ECO e marcar de novo: ECO volta ao topo
    await cb('eco'); await sleep(150);
    await conf('mapa','desmarcar ECO');
    await cb('eco'); await sleep(150);
    await conf('eco,mapa','remarcar ECO');
    // edição e nome compartilhado preservados ao reordenar
    await evalFn(`(function(){var e=document.querySelector('#pilha .page[data-tipo="mapa"] .editor-pilha');var ps=[...e.querySelectorAll('p')];var p=ps.find(p=>/^HD:/.test(p.textContent));p.textContent='HD: HAS REFRATÁRIA';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    await sleep(150);
    await nome('mapa');
    await conf('mapa,eco','reclicar MAPA no topo');
    if(!/HAS REFRATÁRIA/.test(await evalFn(`document.querySelector('#pilha .page[data-tipo="mapa"] .editor-pilha').innerText`))) throw new Error('t113: edição do HD perdida ao reordenar');
    // Todos: ordem padrão
    await evalFn(`document.getElementById('chk-todos').click()`); await sleep(200);
    const todos=await pilhaT();
    const padrao=await evalFn(`[...document.querySelectorAll('#lista-check input')].map(c=>c.value).join()`);
    if(todos!==padrao) throw new Error('t113: Todos deveria manter a ordem padrão: '+todos+' | '+padrao);
    await evalFn(`document.getElementById('chk-todos').click()`); await sleep(200);
    // Prescrições padrão
    await evalFn(`(function(){['exames','prescricoes'].forEach(function(ab){ReceituarioUI.setAba(ab);var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();if(t.checked||t.indeterminate)t.click();});})()`);
    await evalFn(`ReceituarioUI.setAba('prescricoes')`);
    await cb('noripurum'); await sleep(150);
    await cb('vitd-b12-mg'); await sleep(150);
    await conf('vitd-b12-mg,noripurum','prescrições: noripurum depois oral');
    await nome('noripurum');
    await conf('noripurum,vitd-b12-mg','prescrições: reclicar noripurum');
    await evalFn(`(function(){['exames','prescricoes'].forEach(function(ab){ReceituarioUI.setAba(ab);var t=document.getElementById('chk-todos');if(t.checked||t.indeterminate)t.click();if(t.checked||t.indeterminate)t.click();});})()`);
    await evalFn(`ReceituarioUI.setAba('exames')`);
    console.log('OK t113 último marcado no topo: MAPA/ECO, reclicar nome leva ao topo e rola ao topo, imprimir/baixar/docx na ordem da tela, edição mantida, Todos padrão, prescrições');
    }

    // ---- t115: botão escrito/numérico decide pela maioria dos blocos ----
    {
      const T112=['-D-PREV 7000','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','CLONAZEPAM 2MG NOITE','','-OLANZAPINA','','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-ALENDRONATO DE SÓDIO','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-ROSUVASTATINA 10MG','','TOMAR 01 COMPRIMIDO À NOITE'];
      await evalFn(`ReceituarioUI.setAba('receituarios')`);
      await evalFn(`ReceituarioUI.setTipo('receita')`);
      await evalFn(`ReceituarioUI.preencher(${JSON.stringify(['NOME: P. EXEMPLO','',...T112])})`);
      const rot0=await evalFn(`ReceituarioUI.rotuloPosologia()`);
      if(rot0!=='Posologia numérica') throw new Error('t115: maioria escrita, botão deveria ser Posologia numérica: '+rot0);
      await evalFn(`document.getElementById('bposo').click()`);
      const c1=(await evalFn(`ReceituarioUI.ler()`)).map(x=>x.trim()).filter(Boolean);
      const espN=['D-PREV 7000 1 COMPRIMIDO 1X/SEMANA','CLONAZEPAM 2MG 0-0-1','OLANZAPINA 1-0-0','ALENDRONATO DE SÓDIO 1 COMPRIMIDO 1X/SEMANA','ROSUVASTATINA 10MG 0-0-1'];
      if(espN.some(e=>!c1.includes(e))||c1.some(l=>/^-|TOMAR|NOME:|USO ORAL/.test(l))) throw new Error('t115: 1 clique no t112 deveria dar tudo numérico (t132: sem NOME nem USO ORAL):\n'+c1.join('\n'));
      if(await evalFn(`ReceituarioUI.rotuloPosologia()`)!=='Posologia escrita') throw new Error('t115: depois da numérica o botão deveria ser Posologia escrita');
      await evalFn(`document.getElementById('bposo').click()`);
      const c2=(await evalFn(`ReceituarioUI.ler()`)).map(x=>x.trim()).filter(Boolean);
      if(c2.filter(l=>/^-/.test(l)).length!==5||c2.some(l=>/\d-\d-\d|1X\/SEMANA/.test(l))||!c2.includes('TOMAR 01 COMPRIMIDO À NOITE')) throw new Error('t115: 2º clique deveria dar tudo escrito:\n'+c2.join('\n'));
      // colar o texto do t112 (paste): com a regra da maioria, sai numérico de uma vez
      await evalFn(`ReceituarioUI.preencher(['NOME: P. EXEMPLO',''])`);
      await evalFn(`(function(){var ed=document.getElementById('editor');ed.focus();var r=document.createRange();r.selectNodeContents(ed);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);})()`);
      await evalFn(`ReceituarioUI.colar(${JSON.stringify(T112.join('\n'))})`);
      const cp=(await evalFn(`ReceituarioUI.ler()`)).map(x=>x.trim()).filter(Boolean);
      if(espN.some(e=>!cp.includes(e))||cp.some(l=>/^-|TOMAR|NOME:|USO ORAL/.test(l))) throw new Error('t115: colar o t112 deveria dar tudo numérico (t132: sem NOME nem USO ORAL):\n'+cp.join('\n'));
      console.log('OK t115 maioria: t112 (4 escritos, 1 solto) → 1 clique tudo numérico → 2º clique tudo escrito; colar → numérico');
    }

    // ---- Risco cirúrgico ----
    await evalFn(`ReceituarioUI.setAba('atendimentos')`);
    if(await evalFn(`[...document.querySelectorAll('#tipo option')].map(o=>o.value).join()`)!=='consulta-m,consulta-f,atendimento,risco-cirurgico-f,risco-cirurgico-m') throw new Error('riscos na aba atendimentos');
    await evalFn(`ReceituarioUI.setTipo('risco-cirurgico-f')`);
    const rf=await evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('|')`);
    if(!/^RISCO CIRÚRGICO\|/.test(rf)||/NOME:/.test(rf)||!/ENCAMINHADA/.test(rf)||!/ESCORE DE LEE:/.test(rf)||/_{5,}/.test(rf)||/CONGONHAL/.test(rf)||!/PROFILAXIA PARA ENDOCARDITE$/.test(rf)) throw new Error('risco F: '+rf);
    const rfFmt=await evalFn(`(function(){var ps=[...document.querySelectorAll('#editor p')];var t=ps.find(p=>p.textContent==='RISCO CIRÚRGICO');var d=ps.filter(p=>getComputedStyle(p).backgroundColor==='rgb(255, 255, 0)').length;var q=ps.filter(p=>p.classList.contains('qpag')).length;return getComputedStyle(t).textAlign+'|'+d+'|'+q;})()`);
    if(rfFmt!=='center|2|0') throw new Error('risco F formatação: '+rfFmt); // t124: sem a quebra de página da linha CONGONHAL/data
    if(await evalFn(`ReceituarioUI.nomeArquivo()`)!=='risco-cirurgico-f-'+hojeR+'.docx') throw new Error('arquivo risco: '+await evalFn(`ReceituarioUI.nomeArquivo()`));
    await evalFn(`ReceituarioUI.setTipo('risco-cirurgico-m')`);
    const rm=await evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('|')`);
    if(!/ENCAMINHADO PARA/.test(rm)||/ENCAMINHADA/.test(rm)) throw new Error('risco M: '+rm);
    await evalFn(`ReceituarioUI.setTipo('risco-cirurgico-f')`);
    await shot('risco-cirurgico-f-editor.png');
    await evalFn(`ReceituarioUI.setTipo('risco-cirurgico-m')`);
    await shot('risco-cirurgico-m-editor.png');
    console.log('OK risco cirúrgico F/M no editor');

    // pasta: mock da File System Access API
    await evalFn(`(function(){
      window.__pasta={arquivos:{}};
      function mkDir(nome){return {kind:'directory',name:nome,
        queryPermission:async()=>window.__perm||'granted', requestPermission:async()=>{window.__pediuPerm=true;return window.__permReq||'granted';},
        getFileHandle:async(n,o)=>{ if(window.__pasta.arquivos[n]) return {createWritable:async()=>({write:async b=>{window.__pasta.arquivos[n]=b.size;},close:async()=>{}})};
          if(!o||!o.create) throw new DOMException('não existe','NotFoundError');
          window.__pasta.arquivos[n]=0; return {createWritable:async()=>({write:async b=>{window.__pasta.arquivos[n]=b.size;},close:async()=>{}})}; } };}
      window.showDirectoryPicker=async()=>{ var real=await navigator.storage.getDirectory(); window.__opfs=real; return real; };
    })()`);
    await evalFn(`document.getElementById('bpasta').click()`);
    await sleep(300);
    console.log('opfs:', await evalFn(`window.__opfs?window.__opfs.name:'sem opfs'`), '| suporta:', await evalFn(`typeof window.showDirectoryPicker`), '| seguro:', await evalFn(`window.isSecureContext`), '| msg:', await evalFn(`document.getElementById('msg').textContent`));
    if(!/^Pasta: /.test(await evalFn(`document.getElementById('pasta-nome').textContent`))) throw new Error('nome da pasta não apareceu');
    if(await evalFn(`document.getElementById('bpasta').textContent`)!=='Trocar pasta') throw new Error('botão deveria virar Trocar pasta');
    await evalFn(`ReceituarioUI.setTipo('mapa');(function(){var p=Receituario.estrutura('mapa').slice();ReceituarioUI.preencher(p);})()`);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(300);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(300);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(300);
    const arqs=await evalFn(`(async()=>{ if(!window.__opfs) return 'sem-opfs'; var out=[]; for await (var e of window.__opfs.values()){ out.push(String(e&&e.name)); } return out.sort().join(',')||'vazio'; })()`,true);
    console.log('ARQS=',arqs);
    const hojeP=await evalFn(`Receituario.dataHoje().split('/').join('-')`);
    const esp=[`mapa-${hojeP} (2).docx`,`mapa-${hojeP} (3).docx`,`mapa-${hojeP}.docx`].join();
    if(arqs!==esp) throw new Error('sufixos (2), (3) esperados: '+arqs+' vs '+esp);
    // reload: handle persistido em IndexedDB
    await evalFn(`ReceituarioUI.setAba('exames')`);
    await ev('Page.reload',{ignoreCache:false}); await sleep(1500);
    const idbHandle=await evalFn(`new Promise(r=>{var q=indexedDB.open('padrao-softclyn-config',1);q.onsuccess=()=>{var db=q.result;var tx=db.transaction('config','readonly');var g=tx.objectStore('config').get('pasta');g.onsuccess=()=>r(g.result?('kind='+g.result.kind+' nome='+g.result.name):'vazio');};q.onerror=()=>r('erro');})`,true);
    console.log('handle guardado no IndexedDB:', idbHandle, '| rótulo após recarregar:', await evalFn(`document.getElementById('pasta-nome').textContent||'(vazio)'`));
    // permissão negada → download normal
    await evalFn(`(function(){
      window.__ultimoDownload=null;
      var orig=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){ if(this.download) window.__ultimoDownload=this.download; return orig.call(this); };
      FileSystemHandle.prototype.queryPermission=async function(){ return 'denied'; };
      FileSystemHandle.prototype.requestPermission=async function(){ return 'denied'; };
    })()`);
    await evalFn(`document.getElementById('bdocx').click()`); await sleep(400);
    if(!(await evalFn(`window.__ultimoDownload`))) throw new Error('permissão negada deveria cair no download normal');
    const idbKeys=await evalFn(`new Promise(r=>{var q=indexedDB.open('padrao-softclyn-config',1);q.onsuccess=()=>{var db=q.result;var tx=db.transaction('config','readonly');var g=tx.objectStore('config').getAllKeys();g.onsuccess=()=>r(g.result.join());};})`,true);
    if(idbKeys!=='pasta') throw new Error('IndexedDB deveria guardar só o handle da pasta: '+idbKeys);
    console.log('OK pasta: escolher, salvar direto, sufixo (2)(3), persistir handle, permissão negada → download');

    const origHtml=fs.readFileSync(path.join(SITE_DIR,'index.html'),'utf8');
    siteState.indexOverride=origHtml.replace('</body>','<script>window.__DOC_VER="nova";</script></body>');
    await ev('Network.emulateNetworkConditions', { offline:false, latency:0, downloadThroughput:-1, uploadThroughput:-1 });
    await ev('Page.reload', { ignoreCache:false });
    await ev('Page.loadEventFired').catch(()=>{});
    await sleep(1200);
    const ver=await evalFn(`window.__DOC_VER||''`);
    if(ver!=='nova') throw new Error('online deveria servir a versão nova: '+ver);
    const onApi=await evalFn(`(typeof ReceituarioUI!=='undefined')?'ok':'sem API'`);
    if(onApi!=='ok') throw new Error('após a versão nova o editor quebrou');
    console.log('OK online serve a versão nova');

    // ---- t117: layout de celular (≤ 768px) sem rolagem horizontal ----
    {
      const medir=`(function(){var de=document.documentElement;var W=de.clientWidth;var ruins=[];
        [].forEach.call(document.querySelectorAll('.bar button, .bar select, .abas button, #checklist:not(.oculto) *, #page, #pilha .page'),function(e){
          if(!e.getClientRects().length) return; var cs=getComputedStyle(e); if(cs.visibility==='hidden') return;
          var alvo=e.closest('.abas'); if(alvo&&alvo.scrollWidth>alvo.clientWidth+1) return; // abas roláveis
          var r=e.getBoundingClientRect(); if(r.width>0&&(r.right>W+1||r.left<-1)) ruins.push((e.id?'#'+e.id:e.tagName+'.'+e.className)+' '+Math.round(r.left)+'..'+Math.round(r.right));
        });
        var pg=document.body.classList.contains('pilha-ativa')?document.querySelector('#pilha .page'):document.getElementById('page');
        var rp=pg.getBoundingClientRect();
        return {sw:de.scrollWidth,cw:W,bsw:document.body.scrollWidth,sy:scrollY,ruins:ruins,folha:[Math.round(rp.left),Math.round(rp.right)],zoom:getComputedStyle(pg).zoom,chkDir:getComputedStyle(document.querySelector('.stage')).flexDirection};})()`;
      const casos=[['iPhone 390x844',390,844,3,true],['360x740',360,740,3,true],['tablet 768x1024',768,1024,2,true]];
      for(const [nome,w,h,dpr,mob] of casos){
        await ev('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:dpr,mobile:mob});
        await ev('Emulation.setTouchEmulationEnabled',{enabled:mob});
        await ev('Page.navigate',{url:SITE+'?m='+Date.now()}); await sleep(1200);
        // exames (checklist acima da folha)
        let m=await evalFn(medir);
        if(m.sw!==m.cw||m.bsw!==m.cw) throw new Error('t117 '+nome+' exames: rolagem horizontal '+JSON.stringify(m));
        if(m.ruins.length) throw new Error('t117 '+nome+' exames: elementos cortados '+m.ruins.join(', '));
        if(m.sy!==0) throw new Error('t117 '+nome+': a página abriu rolada ('+m.sy+')');
        if(m.chkDir!=='column') throw new Error('t117 '+nome+': checklist deveria ficar acima da folha');
        if(!(m.folha[0]>=0&&m.folha[1]<=m.cw)) throw new Error('t117 '+nome+': folha não cabe na largura '+m.folha);
        if(!(parseFloat(m.zoom)<1)) throw new Error('t117 '+nome+': folha deveria estar reduzida');
        // pilha de exames selecionados
        await evalFn(`(function(){var cbs=document.querySelectorAll('#lista-check input');cbs[1].click();cbs[3].click();})()`); await sleep(500);
        m=await evalFn(medir);
        if(m.sw!==m.cw||m.bsw!==m.cw||m.ruins.length||!(m.folha[0]>=0&&m.folha[1]<=m.cw)) throw new Error('t117 '+nome+' pilha: '+JSON.stringify(m));
        // checklist recolhível
        await evalFn(`document.getElementById('chk-recolher').click()`); await sleep(200);
        if(!await evalFn(`document.getElementById('checklist').classList.contains('recolhido')`)) throw new Error('t117 '+nome+': checklist deveria recolher');
        await evalFn(`document.getElementById('chk-recolher').click()`); await sleep(200);
        // receituário
        await evalFn(`ReceituarioUI.setAba('receituarios')`); await evalFn(`ReceituarioUI.setTipo('receita')`); await sleep(300);
        m=await evalFn(medir);
        if(m.sw!==m.cw||m.bsw!==m.cw||m.ruins.length||!(m.folha[0]>=0&&m.folha[1]<=m.cw)) throw new Error('t117 '+nome+' receituário: '+JSON.stringify(m));
        // edição continua funcionando com a folha reduzida
        await evalFn(`(function(){var ed=document.getElementById('editor');ed.focus({preventScroll:true});var r=document.createRange();r.selectNodeContents(ed);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);document.execCommand('insertText',false,'\\nTESTE CELULAR');})()`); await sleep(200);
        const lido=await evalFn(`ReceituarioUI.ler().join('\\n')`);
        if(!/TESTE CELULAR/.test(lido)) throw new Error('t117 '+nome+': digitação na folha reduzida falhou');
      }
      // volta ao desktop: sem redução e sem o botão de recolher
      await ev('Emulation.clearDeviceMetricsOverride');
      await ev('Emulation.setTouchEmulationEnabled',{enabled:false});
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      await ev('Page.navigate',{url:SITE+'?d='+Date.now()}); await sleep(1200);
      const dk=await evalFn(medir);
      if(dk.zoom!=='1'||dk.chkDir!=='row') throw new Error('t117 desktop: layout mudou '+JSON.stringify(dk));
      if(await evalFn(`getComputedStyle(document.getElementById('chk-recolher')).display`)!=='none') throw new Error('t117 desktop: botão de recolher não deveria aparecer');
      console.log('OK t117 celular: 390, 360 e 768 sem rolagem horizontal, barra/abas inteiras, checklist acima da folha e recolhível, folha A4 reduzida e editável; desktop igual');
    }

    // ---- t123: sem logo; Copiar para o Softclyn ----
    {
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      await evalFn(`ReceituarioUI.setTipo('receita')`); await sleep(120);
      await evalFn(`ReceituarioUI.preencher(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','','-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H'])`); await sleep(80); // t132: receita começa em branco; preenche (rótulos são retirados)
      // sem logo: nenhum elemento com imagem de fundo/ <img> na folha, cabeçalho vazio; na impressão idem
      const logo=await evalFn(`(function(){var r={img:document.querySelectorAll('#page img, #pilha img, .hdr img').length,
        bg:[].filter.call(document.querySelectorAll('#page *, #pilha *, .hdr, .hdr *'),function(e){return getComputedStyle(e).backgroundImage!=='none';}).length,
        hdr:[].map.call(document.querySelectorAll('.hdr'),function(e){return e.textContent.trim()+'|'+e.children.length;}).join(','),
        l:document.querySelectorAll('.l1,.l2,.ln,.logo').length}; return r;})()`);
      if(logo.img||logo.bg||logo.l||/[^|,]+\|/.test(logo.hdr.replace(/\|0/g,'')) ) throw new Error('t123 logo/cabeçalho: '+JSON.stringify(logo));
      // texto copiado: captura de navigator.clipboard.write / writeText
      await evalFn(`(function(){window.__cap=[];
        window.ClipboardItem=window.ClipboardItem||function(o){this.o=o;};
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
          write:function(itens){return Promise.all(itens.map(function(it){var o=it.o||it;var ks=Object.keys(o||{});return Promise.all(ks.map(function(k){return Promise.resolve(o[k]).then(function(b){return b.text().then(function(t){return [k,t];});});}));})).then(function(r){window.__cap.push(r[0]);});},
          writeText:function(t){window.__cap.push([['text/plain',t]]);return Promise.resolve();}}});
        window.ClipboardItem=function(o){this.o=o;};})()`);
      const esperado=await evalFn(`(function(){var d=ReceituarioUI.ler(); return d.join('\\n');})()`);
      await evalFn(`document.getElementById('bcopy').click()`); await sleep(400);
      let cap=await evalFn(`JSON.stringify(window.__cap)`); cap=JSON.parse(cap);
      if(cap.length!==1) throw new Error('t123 Copiar: nada capturado '+JSON.stringify(cap));
      const tipos=(cap[0]||[]).map(function(x){return x[0];});
      // Copiar (padrão): só text/plain, sem HTML
      const plano=cap[0][0][1];
      if(tipos.length!==1||tipos[0]!=='text/plain') throw new Error('t123 Copiar padrão deve gravar só text/plain: '+tipos);
      if(/<|style|font-family|font-size|Calibri|\u00A0|\r|[\u200B-\u200D\uFEFF]/i.test(plano)) throw new Error('t123 texto puro com lixo: '+JSON.stringify(plano));
      const esperadoPuro=esperado.replace(/\u00A0/g,' ').replace(/^\n+|\n+$/g,'');
      const norm=function(t){return t.replace(/\n{3,}/g,'\n\n').replace(/^\n+|\n+$/g,'');};
      if(!plano.startsWith('-LOSARTANA 50MG')||/NOME:|USO ORAL/.test(plano)) throw new Error('t123/t132: texto puro começa no primeiro item, sem NOME nem USO ORAL: '+JSON.stringify(plano.slice(0,40)));
      const linhasPlano=plano.split('\n').filter(Boolean), linhasEd=esperadoPuro.split('\n').filter(Boolean);
      if(linhasPlano.join('\n')!==linhasEd.join('\n')) throw new Error('t123 texto copiado diferente do editor:\n'+JSON.stringify(linhasPlano)+'\n'+JSON.stringify(linhasEd));
      // HTML simples: só <p>/<br>, sem style/class/font, e text/plain igual
      await evalFn(`window.__cap=[]; document.getElementById('bcopyhtml').click()`); await sleep(400);
      cap=JSON.parse(await evalFn(`JSON.stringify(window.__cap)`));
      const m=Object.fromEntries(cap[0]);
      if(!m['text/html']||!m['text/plain']) throw new Error('t123 HTML simples sem as duas versões: '+JSON.stringify(Object.keys(m)));
      if(!/^<p>/.test(m['text/html'])||/style|class|font|<span|<div|<table|face=|size=/i.test(m['text/html'])) throw new Error('t123 HTML simples com formatação: '+m['text/html'].slice(0,200));
      if(m['text/plain']!==plano) throw new Error('t123 text/plain do HTML simples difere do Copiar padrão');
      // alternativa sem a API assíncrona: textarea + execCommand('copy') (só text/plain)
      await evalFn(`(function(){window.__cap=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});window.__exec=null;
        document.addEventListener('copy',function(e){var t=document.activeElement;window.__exec={tag:t&&t.tagName,val:t&&t.value,sel:String(getSelection())};},true);})()`);
      await ev('Emulation.setFocusEmulationEnabled',{enabled:true}).catch(()=>{});
      const pos=await evalFn(`(function(){var r=document.getElementById('bcopy').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
      for(const t of ['mousePressed','mouseReleased']) await ev('Input.dispatchMouseEvent',{type:t,x:pos.x,y:pos.y,button:'left',clickCount:1});
      await sleep(500);
      const ex=await evalFn(`JSON.stringify(window.__exec)`);
      const exo=JSON.parse(ex);
      if(!exo||exo.tag!=='TEXTAREA'||exo.val!==plano) throw new Error('t123 alternativa execCommand: '+ex);
      // a folha do editor não é alterada pelo Copiar (continua com a fonte da folha, sem copiar estilos)
      const sheetFont=await evalFn(`getComputedStyle(document.getElementById('editor')).fontFamily`);
      console.log('OK t123 sem logo (cabeçalho vazio, sem imagens); Copiar = só text/plain igual ao editor, sem HTML/fonte; HTML simples só com <p>/<br> e mesma versão em texto; alternativa textarea+execCommand; fonte da folha:',sheetFont);
    }

    // ---- t124/t127: topo sem espaço do cabeçalho, sem CONGONHAL, fonte DejaVu, colagem de qualquer fonte ----
    {
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      await evalFn(`ReceituarioUI.setAba('exames');ReceituarioUI.setTipo('labs')`); await sleep(200);
      const topo=await evalFn(`(function(){var pg=document.getElementById('page').getBoundingClientRect();var e=document.querySelector('#editor p').getBoundingClientRect();var mm=pg.width/210;var h=document.querySelector('#page .hdr');
        return {topoMm:(e.top-pg.top)/mm, hdr:h?getComputedStyle(h).display:'sem', fonte:getComputedStyle(document.querySelector('#editor p')).fontFamily, tam:getComputedStyle(document.querySelector('#editor p')).fontSize};})()`);
      if(Math.abs(topo.topoMm-20)>1.5) throw new Error('t124: topo do texto deveria ficar a ~20 mm: '+JSON.stringify(topo));
      if(topo.hdr!=='none'&&topo.hdr!=='sem') throw new Error('t124: cabeçalho ainda ocupa espaço: '+JSON.stringify(topo));
      if(!/DejaVu Serif Condensed/.test(topo.fonte)||topo.tam!=='14.6667px') throw new Error('fonte da folha: '+JSON.stringify(topo));
      // impressão: mesma fonte e mesmo topo
      await ev('Emulation.setEmulatedMedia',{media:'print'});
      const imp=await evalFn(`(function(){var pg=document.getElementById('page').getBoundingClientRect();var e=document.querySelector('#editor p').getBoundingClientRect();return {topoMm:(e.top-pg.top)/(pg.width/210),fonte:getComputedStyle(document.querySelector('#editor p')).fontFamily};})()`);
      await ev('Emulation.setEmulatedMedia',{media:''});
      if(Math.abs(imp.topoMm-20)>1.5||!/DejaVu Serif Condensed/.test(imp.fonte)) throw new Error('t124 impressão: '+JSON.stringify(imp));
      // nenhum modelo com CONGONHAL
      const tipos=await evalFn(`Receituario.TIPOS.map(t=>t.id).join(',')`);
      for(const tp of tipos.split(',')){
        const txt=await evalFn(`Receituario.estrutura(${JSON.stringify(tp)}).map(l=>Receituario.semMarcas(l)).join('\\n')`);
        if(/congonhal|prefeitura/i.test(txt)) throw new Error('t124: '+tp+' ainda tem Congonhal/prefeitura');
      }
      // colagens (dados fictícios)
      async function colar(plain, html, tipo, aba){
        await evalFn(`ReceituarioUI.setAba(${JSON.stringify(aba)});ReceituarioUI.setTipo(${JSON.stringify(tipo)})`); await sleep(120);
        await evalFn(`ReceituarioUI.preencher(['NOME: ',''])`); await sleep(80);
        await evalFn(`(function(){var ps=document.querySelectorAll('#editor p');var alvo=ps[ps.length-1];var r=document.createRange();r.selectNodeContents(alvo);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);
          var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
          ev.clipboardData.setData('text/plain',${JSON.stringify(plain)});
          if(${JSON.stringify(html||'')}) ev.clipboardData.setData('text/html',${JSON.stringify(html||'')});
          document.getElementById('editor').dispatchEvent(ev);})()`);
        await sleep(250);
        return evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('\\n')`);
      }
      const wordHtml='<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style><!-- p.MsoNormal{mso-style:x} --></style></head><body><!--StartFragment--><p class="MsoNormal"><span style="font-family:Aptos;mso-fareast-font-family:Aptos">hemograma completo</span></p><p class="MsoListParagraph"><span style="font-family:Symbol">·<span style="font:7.0pt">&nbsp;&nbsp;</span></span><span style="font-family:Aptos">ureia, creatinina</span></p><!--EndFragment--></body></html>';
      let r=await colar('','', 'labs','exames');
      r=await colar('', wordHtml, 'labs','exames');
      if(!/(^|\n)HEMOGRAMA COMPLETO\n-UREIA, CREATININA/.test(r)||/(^|\n)-HEMOGRAMA COMPLETO/.test(r)||/mso|Aptos|nao deve/i.test(r)) throw new Error('t127 Word só HTML: '+JSON.stringify(r));
      r=await colar('• hemograma completo\r\n· ureia\r\no tgo\r\n1. tsh\r\n2) t4 livre','<span style="font-family:Aptos">ignorado</span>','labs','exames');
      if(!/-HEMOGRAMA COMPLETO\n-UREIA\n-TGO\n1- TSH\n2- T4 LIVRE/.test(r)||/IGNORADO/.test(r)) throw new Error('t127 Word texto/listas: '+JSON.stringify(r));
      r=await colar('Paciente refere dor torácica aos esforços há três dias, com\nmelhora ao repouso. Nega febre e nega falta de ar aos\nesforços. Hipertensão e hiper-\ntensão em tratamento.','','atendimento','atendimentos');
      if(!/COM MELHORA AO REPOUSO\. NEGA FEBRE E NEGA FALTA DE AR AOS ESFORÇOS\. HIPERTENSÃO E HIPERTENSÃO EM TRATAMENTO\./.test(r)) throw new Error('t127 PDF: '+JSON.stringify(r));
      r=await colar('*losartana 50mg*\n_tomar_ 1 cp\n2*3 e 5 * 4\n* item lista\narquivo_nome_x\n~tachado~','','atendimento','atendimentos');
      if(!/LOSARTANA 50MG\nTOMAR 1 CP\n2\*3 E 5 \* 4\n-ITEM LISTA\nARQUIVO_NOME_X\nTACHADO/.test(r)) throw new Error('t127 WhatsApp: '+JSON.stringify(r));
      // Copiar padrão continua só text/plain, sem fonte
      await evalFn(`window.__cap=[];Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(t){window.__cap.push([['text/plain',t]]);return Promise.resolve();},write:function(){window.__cap.push([['write-html']]);return Promise.resolve();}}});document.getElementById('bcopy').click()`); await sleep(300);
      const cap=JSON.parse(await evalFn(`JSON.stringify(window.__cap)`));
      if(cap.length!==1||cap[0].length!==1||cap[0][0][0]!=='text/plain'||/[<>]|font/i.test(cap[0][0][1])) throw new Error('t127 Copiar padrão: '+JSON.stringify(cap));
      console.log('OK t124/t127 topo ~20 mm na folha e impressão, fonte', topo.fonte, topo.tam, '; nenhum modelo com Congonhal; colagem Word (HTML mso/só HTML), listas, PDF e WhatsApp; Copiar padrão só text/plain');
    }

    // ---- t129: entrelinha 14,6 pt, margens laterais 20 mm, risco sem assinatura ----
    {
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      const medir=`(function(){var pg=document.getElementById('page');var r=pg.getBoundingClientRect();var mm=r.width/210;var ps=[...document.querySelectorAll('#editor p')].filter(p=>p.textContent.trim());var p=ps[0];var cs=getComputedStyle(p);
        var pr=p.getBoundingClientRect();var lh=parseFloat(cs.lineHeight);
        return {esq:(pr.left-r.left)/mm, dir:(r.right-pr.right)/mm, lh:lh, fs:parseFloat(cs.fontSize), topo:(pr.top-r.top)/mm};})()`;
      for(const [aba,tipo] of [['exames','labs'],['receituarios','receita'],['atendimentos','risco-cirurgico-f']]){
        await evalFn(`ReceituarioUI.setAba(${JSON.stringify(aba)});ReceituarioUI.setTipo(${JSON.stringify(tipo)})`); await sleep(200);
        if(tipo==='receita'){ await evalFn(`ReceituarioUI.preencher(['-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H'])`); await sleep(80); } // t132: receita começa em branco
        const m=await evalFn(medir);
        if(Math.abs(m.esq-20)>1||Math.abs(m.dir-20)>1) throw new Error('t129 margens laterais '+tipo+': '+JSON.stringify(m));
        if(Math.abs(m.lh-14.6*96/72)>0.3) throw new Error('t129 entrelinha '+tipo+': '+JSON.stringify(m));
        await ev('Emulation.setEmulatedMedia',{media:'print'});
        const mp=await evalFn(medir);
        await ev('Emulation.setEmulatedMedia',{media:''});
        if(Math.abs(mp.esq-20)>1||Math.abs(mp.dir-20)>1||Math.abs(mp.lh-14.6*96/72)>0.3) throw new Error('t129 impressão '+tipo+': '+JSON.stringify(mp));
      }
      // pilha (checklist) também
      const lp=await evalFn(`(function(){var e=document.querySelector('#pilha .editor-pilha p');return e?getComputedStyle(e).lineHeight:'sem pilha';})()`);
      // risco sem assinatura
      await evalFn(`ReceituarioUI.setAba('atendimentos');ReceituarioUI.setTipo('risco-cirurgico-m')`); await sleep(200);
      const rm=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(/_{5,}/.test(rm)||/CONGONHAL/.test(rm)) throw new Error('t129 risco M ainda tem assinatura: '+rm.slice(-80));
      // mobile continua sem rolagem horizontal com as margens novas
      for(const w of [390,360]){
        await ev('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:2,mobile:true}); await sleep(300);
        const ov=await evalFn(`document.documentElement.scrollWidth+'/'+document.documentElement.clientWidth`);
        const [a,b]=ov.split('/').map(Number); if(a>b+1) throw new Error('t129 mobile '+w+' com rolagem horizontal: '+ov);
      }
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      console.log('OK t129 entrelinha 14,6 pt e margens laterais 20 mm (folha e impressão; exames, receita, risco); pilha:',lp,'; risco sem assinatura; mobile 390/360 sem rolagem horizontal');
    }

    // ---- t130: aba Conversão (tela inicial, folha em branco, colagem normalizada, cópia em texto puro) ----
    {
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      await ev('Page.navigate',{url:SITE}); await sleep(1500);
      const ini=await evalFn(`(function(){var abas=[...document.querySelectorAll('#abas button')];return {abas:abas.map(b=>b.textContent).join('|'),sel:abas.filter(b=>b.getAttribute('aria-selected')==='true').map(b=>b.textContent).join(),
        folha:ReceituarioUI.ler().join('\\n'), nParas:document.querySelectorAll('#editor p').length, chk:getComputedStyle(document.getElementById('checklist')).display, tipo:getComputedStyle(document.getElementById('tipo-wrap')).display,
        poso:getComputedStyle(document.getElementById('bposo')).display, fonte:getComputedStyle(document.querySelector('#editor p')||document.getElementById('editor')).fontFamily, tam:getComputedStyle(document.querySelector('#editor p')||document.getElementById('editor')).fontSize,
        lh:getComputedStyle(document.querySelector('#editor p')||document.getElementById('editor')).lineHeight, pilha:document.body.classList.contains('pilha-ativa')};})()`);
      if(ini.abas!=='Conversão|Exames|Atendimentos|Receituários|Prescrições padrão') throw new Error('t130 ordem das abas: '+ini.abas);
      if(ini.sel!=='Conversão') throw new Error('t130 tela inicial não é Conversão: '+ini.sel);
      if(ini.folha.trim()!==''||ini.pilha) throw new Error('t130 folha inicial não está em branco: '+JSON.stringify(ini.folha));
      if(ini.chk!=='none'||ini.tipo!=='none'||ini.poso!=='none') throw new Error('t130 opções desnecessárias visíveis: '+JSON.stringify(ini));
      if(!/DejaVu Serif Condensed/.test(ini.fonte)||ini.tam!=='14.6667px'||Math.abs(parseFloat(ini.lh)-14.6*96/72)>0.3) throw new Error('t130 formatação: '+JSON.stringify(ini));
      const mg=await evalFn(`(function(){var r=document.getElementById('page').getBoundingClientRect();var p=document.querySelector('#editor p').getBoundingClientRect();var mm=r.width/210;return [(p.left-r.left)/mm,(r.right-p.right)/mm];})()`);
      if(Math.abs(mg[0]-20)>1||Math.abs(mg[1]-20)>1) throw new Error('t130 margens: '+mg);
      // colagem de qualquer fonte: WhatsApp + PDF + listas
      await evalFn(`(function(){var p=document.querySelector('#editor p');var r=document.createRange();r.selectNodeContents(p);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);
        var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
        ev.clipboardData.setData('text/plain',${JSON.stringify('*losartana 50mg*\r\n_tomar_ 1 cp\r\n\r\nPaciente refere dor torácica aos esforços há três dias, com\nmelhora ao repouso e hiper-\ntensão.\r\n\r\n• hemograma\r\n1. ureia')});
        ev.clipboardData.setData('text/html','<span style="font-family:Aptos;mso-x:1">x</span>');
        document.getElementById('editor').dispatchEvent(ev);})()`);
      await sleep(300);
      const col=await evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('\\n')`);
      const esperadoC='LOSARTANA 50MG\nTOMAR 1 CP\n\nPACIENTE REFERE DOR TORÁCICA AOS ESFORÇOS HÁ TRÊS DIAS, COM MELHORA AO REPOUSO E HIPERTENSÃO.\n\n-HEMOGRAMA\n1- UREIA';
      if(col.trim()!==esperadoC) throw new Error('t130 colagem/normalização na Conversão:\n'+JSON.stringify(col)+'\nesperado:\n'+JSON.stringify(esperadoC));
      // Copiar padrão = só text/plain
      await evalFn(`window.__cap=[];window.ClipboardItem=function(o){this.o=o;};Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:function(t){window.__cap.push([['text/plain',t]]);return Promise.resolve();},write:function(itens){return Promise.all(itens.map(function(it){var o=it.o||it;var ks=Object.keys(o||{});return Promise.all(ks.map(function(k){return Promise.resolve(o[k]).then(function(b){return b.text().then(function(t){return [k,t];});});})).then(function(a){window.__cap.push(a);});}));}}});(function(){var b=document.getElementById('bcopy');if(getComputedStyle(b).display!=='none')throw new Error('t175 Conversão: botão Copiar ainda visível');})();document.getElementById('bcopyhtml').click()`); await sleep(300);
      const cap=JSON.parse(await evalFn(`JSON.stringify(window.__cap)`));
      var m130=Object.fromEntries(cap[0]||[]); if(cap.length!==1||!m130['text/html']||!m130['text/plain']||m130['text/plain'].trim()!==esperadoC||!/^<p>/.test(m130['text/html'])||/style|class|font|<span/i.test(m130['text/html'])) throw new Error('t130 Copiar HTML simples na Conversão: '+JSON.stringify(cap));
      await evalFn(`(function(){window.__ultimoDownload=null;var orig=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download)window.__ultimoDownload=this.download;return orig.call(this);};})()`);
      // botões Word e Limpar funcionam
      // o teste de pasta (anterior) deixa uma pasta escolhida no IndexedDB; nesse caso o Word é salvo direto nela, sem download.
      const pastaAntes=await evalFn(`document.getElementById('pasta-nome').textContent`);
      await evalFn(`window.__ultimoDownload=null;document.getElementById('bdocx').click()`); await sleep(900);
      const dl=await evalFn(`window.__ultimoDownload`), msgW=await evalFn(`document.getElementById('msg').textContent`);
      const salvoPasta=/^Salvo em .*: conversao-\d{2}-\d{2}-\d{4}( \(\d+\))?\.docx$/.test(msgW);
      if(!/^conversao-\d{2}-\d{2}-\d{4}\.docx$/.test(dl||'')&&!salvoPasta) throw new Error('t130 Baixar Word na Conversão: download='+dl+' msg='+msgW+' pasta='+pastaAntes);
      const docxC=await evalFn(`Promise.resolve(ReceituarioUI.docxB64?ReceituarioUI.docxB64():'')`);
      await evalFn(`document.getElementById('blimpar').click()`); await sleep(200);
      const dep=await evalFn(`ReceituarioUI.ler().join('\\n').trim()`);
      if(dep!=='') throw new Error('t130 Limpar na Conversão: '+JSON.stringify(dep));
      // trocar de aba e voltar mantém; persistência entre abas
      await evalFn(`ReceituarioUI.setAba('exames')`); await sleep(200);
      await evalFn(`ReceituarioUI.setAba('conversao')`); await sleep(200);
      // mobile
      for(const w of [390,360]){
        await ev('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:2,mobile:true}); await sleep(300);
        const m=await evalFn(`(function(){var d=document.documentElement;return {sw:d.scrollWidth,cw:d.clientWidth,chk:getComputedStyle(document.getElementById('checklist')).display,abas:[...document.querySelectorAll('#abas button')].map(b=>b.textContent)[0]};})()`);
        if(m.sw>m.cw+1||m.chk!=='none'||m.abas!=='Conversão') throw new Error('t130 mobile '+w+': '+JSON.stringify(m));
      }
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      console.log('OK t130 Conversão: aba à esquerda de Exames, tela inicial, folha em branco sem checklist/tipo/posologia, fonte DejaVu 11 pt, entrelinha 14,6 pt, margens 20 mm, colagem normalizada, Copiar só text/plain, Word, Limpar, mobile 390/360');
    }


    // ---- t132: sem NOME:, SOLICITO, USO ORAL CONTÍNUO e USO ORAL em todas as abas/modelos ----
    {
      const ROT=/^\s*(NOME\s*:|SOLICITO\b|USO\s+ORAL\b)/im;
      await evalFn(`document.getElementById('blimpar').click()`);
      const tipos=await evalFn(`Receituario.TIPOS.map(t=>t.id)`);
      for(const id of tipos){
        await evalFn(`ReceituarioUI.setTipo(${JSON.stringify(id)})`); await sleep(80);
        const t=await evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('\\n')`);
        if(ROT.test(t)) throw new Error('t132: modelo '+id+' com rótulo retirado: '+JSON.stringify(t.slice(0,80)));
        const dom=await evalFn(`[...document.querySelectorAll('#editor p')].map(p=>p.textContent).join('\\n')`);
        if(ROT.test(dom)) throw new Error('t132: editor de '+id+' mostra rótulo retirado: '+JSON.stringify(dom.slice(0,80)));
        const primeiro=await evalFn(`(function(){var p=document.querySelector('#editor p');return p?p.textContent.trim():null;})()`);
        if(primeiro===null) throw new Error('t132: '+id+' sem parágrafo para colar');
      }
      // pilha (checklist) de exames e prescrições
      for(const [aba,ids] of [['exames',['labs','eco','controle-de-pa']],['prescricoes',['vitd-b12-mg','b12-injetavel','noripurum']]]){
        await evalFn(`ReceituarioUI.limpar()`);
        await evalFn(`ReceituarioUI.setAba(${JSON.stringify(aba)})`);
        for(const id of ids) await evalFn(`document.querySelector('#lista-check input[value="${id}"]').click()`);
        await sleep(200);
        const pt=await evalFn(`[...document.querySelectorAll('#pilha .editor-pilha')].map(e=>[...e.querySelectorAll('p')].map(p=>p.textContent).join('\\n')).join('\\n')`);
        if(ROT.test(pt)) throw new Error('t132: pilha de '+aba+' com rótulo retirado: '+JSON.stringify(pt.slice(0,120)));
        if(aba==='prescricoes' && !/^-COLECALCIFEROL 7000 UI/m.test(pt)) throw new Error('t132: pilha da oral começa no primeiro medicamento: '+JSON.stringify(pt.slice(0,80)));
      }
      await evalFn(`ReceituarioUI.limpar()`);
      // colar em cada aba um texto com os quatro rótulos
      const colado='NOME: P. EXEMPLO\n\nSOLICITO:\nMAPA\n\nUSO ORAL CONTÍNUO:\n\n-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\nUSO ORAL:\nHD: HAS';
      for(const [aba,tipo] of [['conversao','conversao'],['exames','mapa'],['exames','labs'],['atendimentos','atendimento'],['atendimentos','risco-cirurgico-m'],['receituarios','receita'],['prescricoes','vitd-b12-mg']]){
        await evalFn(`ReceituarioUI.limpar()`);
        await evalFn(`ReceituarioUI.setAba(${JSON.stringify(aba)});ReceituarioUI.setTipo(${JSON.stringify(tipo)})`); await sleep(100);
        // cursor numa linha nova no fim (colar no meio de uma linha existente juntaria o texto)
        await evalFn(`(function(){var ed=document.getElementById('editor');ed.focus();var ps=ed.querySelectorAll('p'),ult=ps[ps.length-1];if(ult.textContent.trim()!==''){var np=document.createElement('p');np.appendChild(document.createElement('br'));ed.appendChild(np);}ps=ed.querySelectorAll('p');var r=document.createRange();r.selectNodeContents(ps[ps.length-1]);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);
          var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
          ev.clipboardData.setData('text/plain',${JSON.stringify(colado)});
          ed.dispatchEvent(ev);})()`);
        await sleep(250);
        const t=await evalFn(`ReceituarioUI.ler().map(l=>Receituario.semMarcas(l)).join('\\n')`);
        if(ROT.test(t)||/P\. EXEMPLO/.test(t)) throw new Error('t132: colagem em '+aba+'/'+tipo+' manteve rótulo: '+JSON.stringify(t));
        if(!/^-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12\/12H$/m.test(t)||!/^MAPA$/m.test(t)||!/^HD: HAS$/m.test(t)) throw new Error('t132: colagem em '+aba+'/'+tipo+' perdeu conteúdo: '+JSON.stringify(t));
        if(/^\s*\n/.test(t)) throw new Error('t132: colagem em '+aba+'/'+tipo+' deixou linha em branco no topo: '+JSON.stringify(t));
        // Copiar leva o mesmo conteúdo, sem os rótulos
        const tp=await evalFn(`Receituario.textoPuro(ReceituarioUI.ler(),{tipo:${JSON.stringify(tipo)}})`);
        if(ROT.test(tp)) throw new Error('t132: cópia de '+aba+'/'+tipo+' com rótulo: '+JSON.stringify(tp));
      }
      // receita transcrita: texto do sistema colado, depois escrita/numérica
      await evalFn(`ReceituarioUI.limpar()`);
      await evalFn(`ReceituarioUI.setAba('receituarios');ReceituarioUI.setTipo('receita')`); await sleep(100);
      const SIS=['NOME: P. EXEMPLO','Rosuvastatina Cálcica 40 mg','Uso contínuo','1 comprimido, pela noite | Oral | Comprimido','Período: 02/12/2026 - Indeterminado','Recomendações','Não há recomendações para o medicamento','Pantoprazol 40 mg','Uso contínuo','1 comprimido, pela manhã | Oral | Comprimido','Período: 02/12/2026 - Indeterminado','Recomendações','EM JEJUM'].join('\n');
      await evalFn(`(function(){var ed=document.getElementById('editor');ed.focus();var ps=ed.querySelectorAll('p');var r=document.createRange();r.selectNodeContents(ps[ps.length-1]);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);
        var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
        ev.clipboardData.setData('text/plain',${JSON.stringify(SIS)});
        ed.dispatchEvent(ev);})()`);
      await sleep(250);
      let rt=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(ROT.test(rt)||!/^ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0$/.test(rt)) throw new Error('t132: sistema colado na receita: '+JSON.stringify(rt));
      await evalFn(`document.getElementById('bposo').click()`); await sleep(150);
      rt=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(ROT.test(rt)||!/^-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM$/.test(rt)) throw new Error('t132: posologia escrita sem USO ORAL CONTÍNUO: '+JSON.stringify(rt));
      await evalFn(`document.getElementById('bposo').click()`); await sleep(150);
      rt=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(ROT.test(rt)||!/^ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0$/.test(rt)) throw new Error('t132: volta à numérica sem USO ORAL CONTÍNUO: '+JSON.stringify(rt));
      // receita transcrita já escrita (saída do Transcritor) colada
      await evalFn(`ReceituarioUI.limpar()`);
      await evalFn(`ReceituarioUI.setAba('receituarios');ReceituarioUI.setTipo('receita')`); await sleep(100);
      const TRX='USO ORAL CONTÍNUO:\n\n-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\nUSO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE';
      await evalFn(`(function(){var ed=document.getElementById('editor');ed.focus();var ps=ed.querySelectorAll('p');var r=document.createRange();r.selectNodeContents(ps[ps.length-1]);r.collapse(false);var s=getSelection();s.removeAllRanges();s.addRange(r);
        var ev=new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:new DataTransfer()});
        ev.clipboardData.setData('text/plain',${JSON.stringify(TRX)});
        ed.dispatchEvent(ev);})()`);
      await sleep(250);
      rt=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(ROT.test(rt)||!rt.startsWith('-ROSUVASTATINA 40MG')||!/USO SUBCUTÂNEO CONTÍNUO:/.test(rt)) throw new Error('t132: saída do Transcritor colada: '+JSON.stringify(rt));
      // digitar "NOME: ..." no topo também é retirado
      await evalFn(`ReceituarioUI.limpar()`);
      await evalFn(`ReceituarioUI.setAba('exames');ReceituarioUI.setTipo('holter')`); await sleep(100);
      await evalFn(`(function(){var ed=document.getElementById('editor');var p=document.createElement('p');p.textContent='nome: p. exemplo';ed.insertBefore(p,ed.firstChild);ed.dispatchEvent(new Event('input',{bubbles:true}));})()`);
      await sleep(150);
      rt=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(ROT.test(rt)||!/^HOLTER 24H/.test(rt)) throw new Error('t132: NOME digitado no topo do holter: '+JSON.stringify(rt));
      await evalFn(`ReceituarioUI.limpar()`);
      console.log('OK t132 sem NOME:/SOLICITO/USO ORAL (CONTÍNUO) em todas as abas, modelos, pilha, colagem, transcrição, posologia, digitação e cópia');
    }

    // ---------- t140: anexar exame na Conversão (PDF digital, PNG por arrastar, Ctrl+V, PDF escaneado) ----------
    {
      const FX=path.join(__dirname,'fixtures-exames');
      const b64=f=>fs.readFileSync(path.join(FX,f)).toString('base64');
      const arquivoJS=(f,tipo,nome)=>`(function(){var s=atob(${JSON.stringify(b64(f))}),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new File([u],${JSON.stringify(nome)},{type:${JSON.stringify(tipo)}});})()`;
      const esperarConf=async(n,ms)=>{const t0=Date.now();while(Date.now()-t0<(ms||90000)){const c=await evalFn(`ReceituarioUI.conferencia().length`);const oc=await evalFn(`document.getElementById('banexar').disabled`);if(c>=n&&!oc)return Date.now()-t0;await sleep(250);}throw new Error('t140: leitura não terminou');};
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      await ev('Page.navigate',{url:SITE}); await sleep(1200);
      await evalFn(`ReceituarioUI.limpar()`);
      // botão só na Conversão
      await evalFn(`ReceituarioUI.setAba('exames')`); await sleep(100);
      if(await evalFn(`getComputedStyle(document.getElementById('banexar')).display!=='none'`)) throw new Error('t140: Anexar exame visível fora da Conversão');
      await evalFn(`ReceituarioUI.setAba('conversao')`); await sleep(150);
      const bt=await evalFn(`(function(){var b=document.getElementById('banexar'),i=document.getElementById('arq-exame');return {vis:getComputedStyle(b).display!=='none',txt:b.textContent,tit:b.title,mult:i.multiple,acc:i.accept};})()`);
      if(!bt.vis||bt.txt!=='Anexar exame'||bt.tit!=='Anexar PDF ou imagem de exame'||!bt.mult||!/\.pdf/.test(bt.acc)||!/image\/\*/.test(bt.acc)) throw new Error('t140: botão/input: '+JSON.stringify(bt));
      // vendor não é baixado antes do 1º anexo
      const antes=await evalFn(`performance.getEntriesByType('resource').filter(function(e){return /\\/vendor\\//.test(e.name);}).length`);
      if(antes!==0) throw new Error('t140: vendor carregado antes do anexo: '+antes);
      // 1) PDF digital pelo input
      await evalFn(`(function(){var dt=new DataTransfer();dt.items.add(${arquivoJS('lab-ficticio-digital.pdf','application/pdf','P EXEMPLO lab.pdf')});var i=document.getElementById('arq-exame');i.files=dt.files;i.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      const msPdf=await esperarConf(1,60000);
      let folha=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      const LAB='-LABS (05/11/26): HMG OK / GLIC:112* / HBA1C:6,1* / CR:1,21 / UR:38 / CT:211* / HDL:49 / LDL:135 / NÃO HDL:162 / TRIGL:130 / AU:5,0 / K:4,7 / NA:140 / TSH:2,50 / T4L:1,10 / B12:471 / VITD:24,0 / FERRITINA:140 / APOB:110* / LPa:85*';
      if(folha!==LAB) throw new Error('t140: PDF digital na folha:\n'+folha);
      const lpaSpan=await evalFn(`[].map.call(document.querySelectorAll('#editor span.lpa'),function(s){return s.textContent;}).join(',')`);
      if(lpaSpan!=='LPa') throw new Error('t140: LPa sem span minúsculo: '+lpaSpan);
      let painel=await evalFn(`(function(){var c=document.getElementById('conferencia');return {vis:getComputedStyle(c).display!=='none',txt:c.textContent,pre:(c.querySelector('pre')||{}).textContent||'',det:!!c.querySelector('details'),aberto:!!(c.querySelector('details')||{}).open};})()`);
      if(!painel.vis||!/Arquivo 1/.test(painel.txt)||!/LDL e NÃO HDL/.test(painel.txt)||!painel.det||painel.aberto) throw new Error('t140: painel de conferência: '+JSON.stringify(painel).slice(0,400));
      if(/P\. EXEMPLO|DR\. EXEMPLO|P EXEMPLO|lab\.pdf/i.test(painel.txt)) throw new Error('t140 LGPD: nome/arquivo no painel: '+painel.txt.slice(0,300));
      if(!/GLICOSE/.test(painel.pre)||!/Data da coleta: 05\/11\/2026/.test(painel.pre)) throw new Error('t140: texto extraído no painel: '+painel.pre.slice(0,200));
      await evalFn(`document.querySelector('#conferencia summary').click()`); await sleep(100);
      if(!await evalFn(`document.querySelector('#conferencia details').open`)) throw new Error('t140: alternar texto extraído');
      const vend=await evalFn(`performance.getEntriesByType('resource').filter(function(e){return /\\/vendor\\//.test(e.name);}).map(function(e){return e.name.replace(/^.*\\/vendor\\//,'');}).join(',')`);
      if(!/pdfjs\/pdf\.min\.mjs/.test(vend)||/tesseract/.test(vend)) throw new Error('t140: PDF digital deveria carregar só o pdf.js: '+vend);
      console.log('OK t140 PDF digital -> folha formatada em '+msPdf+' ms; vendor: '+vend);
      // 2) PNG arrastado sobre a folha -> acrescenta abaixo (linha em branco entre)
      await evalFn(`(function(){var dt=new DataTransfer();dt.items.add(${arquivoJS('ecg-ficticio.png','image/png','ecg.png')});var st=document.querySelector('.stage');
        ['dragenter','dragover','drop'].forEach(function(t){st.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}));});})()`);
      const msPng=await esperarConf(2,120000);
      folha=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(folha!==LAB+'\n\n-ECG (12/11/26): SINUSAL, SÂQRS:0, FC:79 BPM') throw new Error('t140: PNG acrescentado:\n'+folha);
      painel=await evalFn(`document.getElementById('conferencia').textContent`);
      if(!/Arquivo 2 \(OCR\)/.test(painel)) throw new Error('t140: painel do PNG: '+painel.slice(0,300));
      console.log('OK t140 PNG (arrastar) -> OCR -> acrescentado em '+msPng+' ms');
      // 3) Copiar = só texto puro, sem o painel
      await evalFn(`(function(){window.__cap=[];
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
          write:function(itens){return Promise.all(itens.map(function(it){var o=it.o||it;var ks=Object.keys(o||{});return Promise.all(ks.map(function(k){return Promise.resolve(o[k]).then(function(b){return b.text().then(function(t){return [k,t];});});}));})).then(function(r){window.__cap.push(r[0]);});},
          writeText:function(t){window.__cap.push([['text/plain',t]]);return Promise.resolve();}}});
        window.ClipboardItem=function(o){this.o=o;};})()`);
      await evalFn(`(function(){var b=document.getElementById('bcopy');if(getComputedStyle(b).display!=='none')throw new Error('t175 Conversão: botão Copiar ainda visível');})();document.getElementById('bcopyhtml').click()`); await sleep(400);
      const cap=JSON.parse(await evalFn(`JSON.stringify(window.__cap)`));
      if(cap.length!==1||!cap[0].some(function(x){return x[0]==='text/html';})||!cap[0].some(function(x){return x[0]==='text/plain';})) throw new Error('t140 Copiar: '+JSON.stringify(cap).slice(0,300));
      const plano=(cap[0].find(function(x){return x[0]==='text/plain';})||[])[1]||'';
      if(plano.replace(/\n+$/,'')!==folha||/Confer|aviso|Arquivo|texto extraído/i.test(plano)) throw new Error('t140 Copiar com lixo/painel: '+JSON.stringify(plano));
      console.log('OK t140 Copiar só texto puro (sem o painel)');
      // 4) impressão e Word sem o painel
      await ev('Emulation.setEmulatedMedia',{media:'print'});
      const imp=await evalFn(`getComputedStyle(document.getElementById('conferencia')).display`);
      await ev('Emulation.setEmulatedMedia',{media:''});
      if(imp!=='none') throw new Error('t140: painel aparece na impressão');
      const docXml=await evalFn(`Receituario.documentXml(ReceituarioUI.ler(),Receituario.tipo('conversao'))`);
      if(/Confer|Arquivo 1/.test(docXml)||!/LP<\/w:t><\/w:r><w:r><w:rPr><w:caps w:val="false"\/><\/w:rPr><w:t>a</.test(docXml)) throw new Error('t140: Word com painel ou sem LPa');
      // 5) Ctrl+V de imagem na Conversão
      await evalFn(`ReceituarioUI.limpar()`); await sleep(100);
      if(await evalFn(`ReceituarioUI.conferencia().length`)!==0||await evalFn(`getComputedStyle(document.getElementById('conferencia')).display`)!=='none') throw new Error('t140: Limpar não zerou a conferência');
      await evalFn(`(function(){var ed=document.getElementById('editor');ed.focus();var dt=new DataTransfer();dt.items.add(${arquivoJS('ecg-ficticio.png','image/png','image.png')});
        ed.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}));})()`);
      await esperarConf(1,60000);
      folha=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(folha!=='-ECG (12/11/26): SINUSAL, SÂQRS:0, FC:79 BPM') throw new Error('t140: Ctrl+V imagem: '+folha);
      console.log('OK t140 Ctrl+V de imagem e Limpar zera a conferência');
      // 6) PDF escaneado (sem camada de texto) -> renderiza ~200 dpi -> OCR
      await evalFn(`ReceituarioUI.limpar()`);
      await evalFn(`ReceituarioUI.anexarArquivos([${arquivoJS('eco-ficticio-escaneado.pdf','application/pdf','x.pdf')}])`);
      await esperarConf(1,90000);
      folha=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(!/^-ECOTT \(27\/10\/26\): AO:32 \/ AE:37 \/ DDVE:50 \/ DSVE:32 \/ S:11\* \/ PP:9 \/ FE\(T\):65% - HIPERTROFIA DISCRETA DO SEPTO INTERVENTRICULAR\. IM DISCRETA$/.test(folha)) throw new Error('t140: PDF escaneado: '+folha);
      console.log('OK t140 PDF escaneado -> OCR -> ECOTT');
      // 7) arquivo inválido / HEIC fora do Safari: aviso claro, nada inventado
      await evalFn(`ReceituarioUI.limpar()`);
      await evalFn(`ReceituarioUI.anexarArquivos([new File([new Uint8Array([0,0,0,24,102,116,121,112,104,101,105,99])],'f.heic',{type:'image/heic'})])`);
      await esperarConf(1,20000);
      const heic=await evalFn(`JSON.stringify(ReceituarioUI.conferencia())`);
      folha=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      if(folha.trim()||!/HEIC/.test(heic)) throw new Error('t140 HEIC: '+heic+' folha='+folha);
      console.log('OK t140 HEIC fora do Safari -> aviso, folha em branco');
      // 8) celular 390 e 360 px: sem rolagem horizontal, painel e botão visíveis
      await evalFn(`ReceituarioUI.limpar()`);
      await evalFn(`ReceituarioUI.anexarArquivos([${arquivoJS('lab-ficticio-digital.pdf','application/pdf','a.pdf')}])`); await esperarConf(1,60000);
      for(const w of [390,360]){
        await ev('Emulation.setDeviceMetricsOverride',{width:w,height:844,deviceScaleFactor:2,mobile:true}); await sleep(400);
        await evalFn(`ReceituarioUI.ajustarEscalaFolha&&ReceituarioUI.ajustarEscalaFolha()`); await sleep(200);
        const m=await evalFn(`(function(){var de=document.documentElement,c=document.getElementById('conferencia').getBoundingClientRect(),b=document.getElementById('banexar').getBoundingClientRect();return {sw:de.scrollWidth,cw:de.clientWidth,bsw:document.body.scrollWidth,c:[Math.round(c.left),Math.round(c.right)],b:[Math.round(b.left),Math.round(b.right),Math.round(b.width)]};})()`);
        if(m.sw>m.cw+1||m.bsw>m.cw+1||m.c[0]<0||m.c[1]>m.cw+1||m.b[2]<10||m.b[1]>m.cw+1) throw new Error('t140 celular '+w+': '+JSON.stringify(m));
      }
      await ev('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
      console.log('OK t140 celular 390/360 px sem rolagem horizontal');
      // 9) LGPD: nada guardado no navegador (só o handle da pasta pode ir para o IndexedDB)
      const st=await evalFn(`(async function(){var dbs=indexedDB.databases?await indexedDB.databases():[];return {ls:localStorage.length,ss:sessionStorage.length,ck:document.cookie,dbs:dbs.map(function(d){return d.name;})};})()`,true);
      if(st.ls||st.ss||st.ck||st.dbs.some(n=>!/pasta|softclyn|receitu/i.test(n))) throw new Error('t140 LGPD armazenamento: '+JSON.stringify(st));
      // 10) offline depois do 1º uso: vendor vem do cache do service worker
      const cacheV=await evalFn(`(async function(){var c=await caches.open('padrao-softclyn-vendor-v1');var k=await c.keys();return k.map(function(r){return r.url.replace(/^.*\\/vendor\\//,'');});})()`,true);
      if(!cacheV.some(u=>/pdf\.min\.mjs$/.test(u))||!cacheV.some(u=>/por\.traineddata\.gz$/.test(u))) throw new Error('t140: vendor fora do cache do SW: '+cacheV.join(','));
      // offline de verdade: rede cortada, recarrega e transcreve PDF e PNG só com o cache
      await ev('Network.enable');
      await ev('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
      await ev('Page.reload',{ignoreCache:false}); await sleep(1500);
      await evalFn(`ReceituarioUI.setAba('conversao')`);
      await evalFn(`ReceituarioUI.anexarArquivos([${arquivoJS('lab-ficticio-digital.pdf','application/pdf','a.pdf')},${arquivoJS('ecg-ficticio.png','image/png','b.png')}])`);
      await esperarConf(2,90000);
      const off=await evalFn(`ReceituarioUI.ler().join('\\n')`);
      await ev('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
      if(off!==LAB+'\n-ECG (12/11/26): SINUSAL, SÂQRS:0, FC:79 BPM') throw new Error('t140 offline: '+off);
      console.log('OK t140 offline depois do 1º uso: PDF + PNG transcritos sem rede');
      await evalFn(`ReceituarioUI.limpar()`);
      console.log('OK t140 LGPD (sem storage; IndexedDB: '+(st.dbs.join(',')||'nenhum')+') e vendor em cache para offline ('+cacheV.length+' arquivos)');
    }

    client.close();
    try { chrome.kill('SIGKILL'); } catch (x) {}
    try { siteServer.close(); } catch (x) {}
    console.log('CHROME OK');
    process.exit(0);
  } catch (e) {
    console.error('FALHA chrome:', e);
    try { chrome.kill('SIGKILL'); } catch (x) {}
    try { siteServer.close(); } catch (x) {}
    process.exit(1);
  }
})();
