const R=require('../src/core.js'),fs=require('fs'),path=require('path'),assert=require('assert');
const assets={header:fs.readFileSync(path.join(__dirname,'../assets/header1.xml'),'utf8')};
let n=0;const ok=(c,m)=>{assert(c,m);n++};
const D='03/12/2026';
// maiúsculas + data + nome
let p=R.montar({tipo:'mapa',nome:'ana teste',texto:'',hd:'has',data:D});
ok(p.join('|')==='MAPA||HD: HAS',p.join('|')); // t132: sem NOME nem SOLICITO
// nome vazio
p=R.montar({tipo:'mapa',texto:'',data:D});ok(p[0]==='MAPA'&&!p.some(l=>/NOME:/.test(l)),'t132: sem NOME');
// transcritor colado não duplica cabeçalho
p=R.montar({tipo:'receita',texto:'USO ORAL CONTÍNUO:\n\n-losartana 50mg\nTomar 01 comprimido de 12/12h\n\nUSO SUBCUTÂNEO CONTÍNUO:\n\n-insulina nph\nAplicar 20 UI pela manhã e 10 UI à noite\n',data:D});
ok(p.filter(l=>/USO ORAL/.test(l)).length===0,'t132: USO ORAL CONTÍNUO retirado');ok(p[0]==='-LOSARTANA 50MG','t132: receita começa no primeiro item');ok(p.includes('-LOSARTANA 50MG'));ok(p.includes('APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE'));ok(p.includes('USO SUBCUTÂNEO CONTÍNUO:'));
ok(p[p.length-1]==='APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE','t127: receita termina no último item, sem data');
// receita sem cabeçalho
p=R.montar({tipo:'receita',texto:'a\nb',data:D});ok(p.join('|')==='A|B','t132: receita sem NOME nem USO ORAL CONTÍNUO: '+p.join('|'));
// NOME: colado
p=R.montar({tipo:'labs',texto:'Nome: fulano x\nhemograma\n\n\n\ntsh',data:D});ok(!p.some(l=>/NOME:/.test(l))&&p[0]==='HEMOGRAMA'&&p.includes('TSH'),'t132: NOME colado é retirado');
ok(p.filter(l=>l==='').length===1,'vazios: no máximo 1 vazio seguido (t132: sem os vazios do NOME)');
// solicito colado
p=R.montar({tipo:'labs',texto:'solicito:\nhemograma',data:D});ok(p.filter(l=>/SOLICITO/.test(l)).length===0&&p[0]==='HEMOGRAMA','t132: SOLICITO colado é retirado');
ok(R.TIPOS.length===20,'14 tipos + Controle de PA + 3 prescrições padrão + 2 riscos cirúrgicos');
ok(R.ABAS.length===5&&R.ABAS.map(a=>a.id).join()==='conversao,exames,atendimentos,receituarios,prescricoes','4 abas, Prescrições padrão por último');
ok(R.tiposDaAba('exames').length===10&&R.tiposDaAba('receituarios')[0].id==='receita');
ok(R.tiposDaAba('exames').map(t=>t.id).join()==='labs,eco,carotidas,mapa,holter,abdome,ergometrico,polissonografia,mmii,controle-de-pa','ordem da aba Exames (Controle de PA por último)');
ok(R.abaDoTipo('mapa').id==='exames'&&R.abaDoTipo('receita').id==='receituarios'&&R.abaDoTipo('atendimento').id==='atendimentos');
ok(R.htmlRico(['A','']).includes('font-size:11pt'));
ok(R.dataHoje(new Date(2026,0,5))==='05/01/2026');
ok(R.crc32(Buffer.from('123456789'))===0xCBF43926);
// HD padrão dos modelos (sem hd no objeto)
ok(R.montar({tipo:'polissonografia',data:D}).includes('HD: SAOS'));
ok(R.montar({tipo:'mapa',data:D}).includes('HD: HAS'));
ok(R.montar({tipo:'holter',data:D}).includes('HD: ARRITMIA?'));
ok(R.montar({tipo:'eco',data:D}).includes('HD: ROTINA - HAS'));
ok(R.montar({tipo:'carotidas',data:D}).includes('HD: ATEROMATOSE?'));
ok(R.montar({tipo:'ergometrico',data:D}).includes('HD: DOR ATÍPICA'));
ok(R.montar({tipo:'mmii',data:D}).includes('HD: INSUFICIÊNCIA VENOSA PERIFÉRICA?'));
ok(R.montar({tipo:'abdome',data:D}).includes('HD: ESTEATOSE HEPÁTICA? ATEROMATOSE?'));
ok(!R.montar({tipo:'labs',data:D}).some(l=>/^HD:/.test(l)),'labs sem HD');
ok(!R.montar({tipo:'receita',data:D}).some(l=>/^HD:/.test(l)));
ok(R.montar({tipo:'mapa',hd:'',data:D}).every(l=>!/^HD:/.test(l)),'hd vazio remove padrão');
ok(R.montar({tipo:'mapa',hd:'outra',data:D}).includes('HD: OUTRA'));
// receita: 8pt depois de cada linha; exames/atendimentos: junto no bloco
p=R.montar({tipo:'receita',texto:'-losartana 50mg\nTomar 01\n\n-metformina\nTomar 02',data:D});
ok(R.aposCadaLinha('receita')&&!R.aposCadaLinha('mapa')&&!R.aposCadaLinha('consulta-m'));
const sp=R.espacos(p,{tipo:'receita'});
const iLos=p.indexOf('-LOSARTANA 50MG'), iTom=p.indexOf('TOMAR 01'), iMet=p.indexOf('-METFORMINA');
ok(sp[iLos]===160,'8pt entre med e posologia na receita');ok(sp[iTom]===160);ok(sp[iMet]===160);
ok(sp[p.indexOf('-LOSARTANA 50MG')]===160,'t132: 8pt também na primeira linha da receita');
const html=R.htmlRico(p,{tipo:'receita'});
ok(html.includes('margin:0;')&&html.includes('margin:0 0 8pt 0'));
ok(!/margin:\s*18pt/.test(html),'t124: sem o espaço de 18 pt após o timbre no HTML');
const xml=R.documentXml(p,{tipo:'receita'});
ok(xml.includes('w:after="160"'));
ok(!xml.includes('w:before="360"'),'t124: sem o espaço de 18 pt após o timbre no docx');ok(xml.includes('w:top="1134"')&&!/headerReference/.test(xml),'t124: Word com margem superior de 20 mm e sem cabeçalho');
ok(R.ESPACO_ANTES_DATA===1440);
ok(!/margin:\s*72pt/.test(html),'t127: sem o espaço de 72 pt da data no HTML');
ok(!xml.includes('w:before="1440"'),'t127: sem o espaço de 72 pt da data no docx');
ok(!p.includes(D),'t127: sem data no corpo');
ok(xml.indexOf('-LOSARTANA')>0);
const around=xml.slice(xml.indexOf('-LOSARTANA')-80, xml.indexOf('TOMAR 01')+80);
ok(around.includes('after="160"')&&xml.slice(xml.indexOf('TOMAR 01')-120, xml.indexOf('TOMAR 01')+40).includes('after="160"'), around.slice(0,200));
const pMapaSp=R.montar({tipo:'mapa',data:D});
const spM=R.espacos(pMapaSp,{tipo:'mapa'});
ok(pMapaSp[0]==='MAPA'&&spM[pMapaSp.indexOf('MAPA')]===160,'exame: linhas do bloco juntas (t132: começa no exame)');
const spC=R.espacos(R.estrutura('consulta-m'),{tipo:'consulta-m'});
ok(spC[0]===0,'consulta: linhas juntas');
// docx por tipo (HD padrão do modelo)
const amostra={receita:'USO ORAL CONTÍNUO:\n\n-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\n-METFORMINA 850MG\nTOMAR 01 COMPRIMIDO APÓS O ALMOÇO E 01 APÓS O JANTAR\n\nUSO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE',labs:'hemograma completo\nureia, creatinina\ntsh, t4 livre\nglicemia de jejum, hb glicada\ncolesterol total e frações\ntriglicérides'};
fs.mkdirSync('/tmp/docx-out',{recursive:true});
R.TIPOS.forEach(t=>{const par=R.montar({tipo:t.id,nome:'p. exemplo',texto:amostra[t.id]||'',data:D});
 const u=R.docx(par,assets,{tipo:t.id});fs.writeFileSync('/tmp/docx-out/'+t.id+'.docx',u);ok(u[0]===0x50&&u.length>3000&&u.length<30000,'docx '+t.id+' sem imagens (logo/endereço) no pacote: '+u.length);ok(!Buffer.from(u).includes('word/media')&&!Buffer.from(u).includes('image1.png'),'docx '+t.id+' sem word/media');});

// estrutura inicial (sem data)
const eRec=R.estrutura('receita');
ok(eRec.length===0&&!eRec.some(l=>/^\d{2}\/\d{2}\/\d{4}$/.test(l)),'t132: receita começa em branco, sem NOME nem USO ORAL CONTÍNUO');
ok(R.estrutura('mapa').join('|')==='MAPA||HD: HAS','t132: '+R.estrutura('mapa').join('|'));
ok(R.estrutura('polissonografia').includes('HD: SAOS'));
ok(R.estrutura('holter').includes('HD: ARRITMIA?'));
ok(R.estrutura('eco').includes('HD: ROTINA - HAS'));
ok(R.estrutura('carotidas').includes('HD: ATEROMATOSE?'));
ok(R.estrutura('ergometrico').includes('HD: DOR ATÍPICA'));
const eMm=R.estrutura('mmii');ok(eMm.includes('USG DOPPLER VENOSO DE MEMBROS INFERIORES')&&eMm.includes('HD: INSUFICIÊNCIA VENOSA PERIFÉRICA?'));
const eAbd=R.estrutura('abdome');ok(eAbd.includes('USG DE ABDOME TOTAL')&&eAbd.includes('HD: ESTEATOSE HEPÁTICA? ATEROMATOSE?'));
const labsItens=['HEMOGRAMA COMPLETO','UREIA, CREATININA','SÓDIO, POTÁSSIO','TSH, T4 LIVRE','GLICEMIA DE JEJUM, HB GLICADA','ÁCIDO ÚRICO','COLESTEROL TOTAL E FRAÇÕES','TRIGLICÉRIDES','25 (OH) VITAMINA D','VITAMINA B12','','PCR ULTRASSENSÍVEL','TGO, TGP','FERRO, FERRITINA','ALDOSTERONA, RENINA','CPK','BNP','PSA TOTAL E LIVRE','DIGOXINEMIA','RELAÇÃO ALBUMINA/CREATININA URINÁRIA','APO B','LPa'];
const eLabs=R.estrutura('labs');
ok(!eLabs.some(l=>/^HD:/.test(l))&&!eLabs.some(l=>/SOLICITO/.test(l)),'t132: labs sem HD e sem SOLICITO');
ok(eLabs[0]==='HEMOGRAMA COMPLETO'&&eLabs.join('|')===labsItens.join('|'),'labs com a lista completa do modelo, começando no primeiro exame (t132)');
ok(labsItens.filter(l=>l).length===21,'21 exames, com linha em branco entre B12 e PCR');
ok(eLabs[eLabs.indexOf('VITAMINA B12')+1]===''&&eLabs[eLabs.indexOf('VITAMINA B12')+2]==='PCR ULTRASSENSÍVEL');
ok(eLabs[eLabs.length-1]==='LPa');
ok(R.up('lpa')==='LPa'&&R.up('LPA')==='LPa'&&R.formaLPa('LPA')==='LPa');
ok(R.up('culpa')==='CULPA'&&R.up('a culpa lpa')==='A CULPA LPa','LPa só como palavra isolada');
ok(R.up('lpac')==='LPAC'&&R.up('lpa,')==='LPa,');
const htmlLabs=R.htmlRico(eLabs.concat(['',D]),{tipo:'labs'});
ok(htmlLabs.includes('text-transform:none')&&htmlLabs.includes('>LPa<')&&!/CULPA/.test(htmlLabs.replace(/text-transform/g,''))||htmlLabs.includes('LPa'),'html com LPa');
ok(htmlLabs.includes('>LPa</span>')&&!htmlLabs.includes('>LPA<'),'html não força LPA');
const xmlLabs=R.documentXml(eLabs.concat(['',D]),{tipo:'labs'});
ok(xmlLabs.includes('>LP<')&&xmlLabs.includes('w:val="false"')&&xmlLabs.includes('>a<')&&!/>LPA</.test(xmlLabs),'docx: a sem caps');
ok(xmlLabs.includes('VITAMINA B12')&&xmlLabs.includes('ALDOSTERONA, RENINA')&&xmlLabs.includes('RELAÇÃO ALBUMINA/CREATININA URINÁRIA'));
ok(R.estrutura('atendimento').length===0,'t132: texto livre começa em branco, sem NOME');
const eCm=R.estrutura('consulta-m'), eCf=R.estrutura('consulta-f');
ok(eCm[0]==='HISTÓRIA ATUAL:'&&!eCm.some(l=>/^NOME:/.test(l))&&eCm.includes('BEG, CORADO, HIDRATADO, ANICTÉRICO, ACIANÓTICO')&&eCm.includes('CONDUTA:'));
ok(!eCf.some(l=>/^NOME:/.test(l)));
ok(!R.montar({tipo:'consulta-m',data:D}).some(l=>/^NOME:/.test(l)));
ok(eCf.includes('BEG, CORADA, HIDRATADA, ANICTÉRICA, ACIANÓTICA')&&!eCf.includes('CORADO, HIDRATADO'));
ok(R.tiposDaAba('atendimentos').map(t=>t.id).join()==='consulta-m,consulta-f,atendimento,risco-cirurgico-f,risco-cirurgico-m','riscos cirúrgicos no fim da aba Atendimentos');
ok(R.abaDoTipo('consulta-m').id==='atendimentos');
ok(!R.montar({tipo:'atendimento',texto:'nota de consulta',data:D}).includes('SOLICITO:')&&R.montar({tipo:'atendimento',texto:'nota de consulta',data:D}).includes('NOTA DE CONSULTA'));

ok(!R.dataNoRodape('mapa')&&!R.dataNoRodape('labs')&&!R.dataNoRodape('eco')&&!R.dataNoRodape('abdome'),'t127: exames sem data no rodapé');
ok(!R.dataNoRodape('receita')&&!R.dataNoRodape('consulta-m')&&!R.dataNoRodape('consulta-f')&&!R.dataNoRodape('atendimento'));
const pEx=R.montar({tipo:'mapa',nome:'p. exemplo',data:D});
const xmlEx=R.documentXml(pEx,{tipo:'mapa'});
ok(!xmlEx.includes('footerReference'),'t127: exame sem rodapé de data');
ok(!xmlEx.includes(D),'data do exame não vai no corpo');
ok(!xmlEx.includes('w:before="1440"'),'exame sem 72pt da data no corpo');
const htmlEx=R.htmlRico(pEx,{tipo:'mapa'});
ok(!htmlEx.includes('<table')&&!htmlEx.includes(D),'t127: html de exame sem data');
ok(!/margin:\s*72pt/.test(R.htmlRico(p,{tipo:'receita'}))&&!R.htmlRico(p,{tipo:'receita'}).includes('<table'),'t127: receita sem 72pt e sem tabela de rodapé');
const xmlRec2=R.documentXml(p,{tipo:'receita'});
ok(!xmlRec2.includes(D)&&!xmlRec2.includes('footerReference'),'t127: receita sem data no corpo');
ok(!R.temData('receita')&&!R.temData('mapa')&&!R.temData('consulta-m')&&!R.temData('consulta-f')&&!R.temData('atendimento'),'t127: nenhum modelo tem data automática');
const pCm=R.montar({tipo:'consulta-m',data:D});
ok(!pCm.some(l=>R.ehData(l))&&!pCm.includes(D),'consulta-m sem data');
const xmlCm=R.documentXml(pCm,{tipo:'consulta-m'});
ok(!xmlCm.includes(D)&&!xmlCm.includes('footerReference')&&!xmlCm.includes('w:before="1440"'),'consulta-m docx sem data e sem 72pt');
const htmlCm=R.htmlRico(pCm,{tipo:'consulta-m'});
ok(!htmlCm.includes(D)&&!/margin:\s*72pt/.test(htmlCm)&&!htmlCm.includes('<table'),'consulta-m html sem data');
ok(!R.montar({tipo:'atendimento',texto:'nota',data:D}).some(l=>R.ehData(l)),'texto livre sem data');
ok(!R.montar({tipo:'consulta-f',data:D}).some(l=>R.ehData(l)),'consulta-f sem data');
const {execSync}=require('child_process');
ok(!fs.existsSync('/tmp/docx-out/mapa.docx')||(()=>{try{execSync('unzip -p /tmp/docx-out/mapa.docx word/footer1.xml',{stdio:'pipe'});return false;}catch(e){return true;}})(),'t127: docx do mapa sem footer1.xml');
const corpoMapa=execSync('unzip -p /tmp/docx-out/mapa.docx word/document.xml',{encoding:'utf8'});
ok(!corpoMapa.includes(D)&&!corpoMapa.includes('footerReference'),'t127: mapa sem data e sem rodapé');
const corpoRec=execSync('unzip -p /tmp/docx-out/receita.docx word/document.xml',{encoding:'utf8'});
ok(!corpoRec.includes(D)&&!corpoRec.includes('footerReference'),'t127: receita sem data no corpo');
ok(!corpoRec.includes('w:before="1440"'),'t127: receita docx sem 72pt da data');
const corpoCm=execSync('unzip -p /tmp/docx-out/consulta-m.docx word/document.xml',{encoding:'utf8'});
ok(!/\d{2}\/\d{2}\/\d{4}/.test(corpoCm)&&!corpoCm.includes('footerReference'),'consulta-m arquivo sem data');
const corpoAt=execSync('unzip -p /tmp/docx-out/atendimento.docx word/document.xml',{encoding:'utf8'});
ok(!/\d{2}\/\d{2}\/\d{4}/.test(corpoAt),'texto livre arquivo sem data');
// nome do arquivo Word: só a receita usa o nome do paciente
ok(R.nomeArquivo(['NOME: PACIENTE EXEMPLO','','USO ORAL CONTÍNUO:'],'receita',D)==='PACIENTE EXEMPLO.docx','receita com nome');
ok(R.nomeArquivo(['NOME:','','USO ORAL CONTÍNUO:'],'receita',D)==='receita-03-12-2026.docx','receita sem nome');
ok(R.nomeArquivo(['NOME:  '],'receita',D)==='receita-03-12-2026.docx','receita NOME vazio');
ok(R.nomeArquivo(['NOME: Paciente / Exemplo:*?"<>|'],'receita',D)==='PACIENTE EXEMPLO.docx','remove caracteres inválidos');
ok(R.nomeArquivo(['NOME:  P.   EXEMPLO  '],'receita',D)==='P. EXEMPLO.docx','espaços duplicados');
ok(R.nomeArquivo(['NOME: José Exemplo'],'receita',D)==='JOSÉ EXEMPLO.docx','mantém acento');
ok(R.nomeArquivo(['NOME: PACIENTE EXEMPLO','','SOLICITO:','MAPA'],'mapa',D)==='mapa-03-12-2026.docx','exame ignora o nome');
ok(R.nomeArquivo(['NOME: PACIENTE EXEMPLO'],'labs',D)==='labs-03-12-2026.docx');
ok(R.nomeArquivo(['NOME: PACIENTE EXEMPLO'],'atendimento',D)==='atendimento-03-12-2026.docx','atendimento ignora o nome');
ok(R.nomeArquivo(R.estrutura('consulta-m'),'consulta-m',D)==='consulta-m-03-12-2026.docx','consulta-m sem NOME');
ok(R.nomeArquivo(R.estrutura('consulta-f'),'consulta-f',D)==='consulta-f-03-12-2026.docx','consulta-f sem NOME');
ok(R.nomeArquivo(['NOME: '+('A'.repeat(200))],'receita',D)===('A'.repeat(120)+'.docx'),'limita o tamanho');
ok(R.nomeArquivo(['NOME: ***///:::'],'receita',D)==='receita-03-12-2026.docx','só inválidos volta ao padrão');
ok(!R.estrutura('consulta-m').some(l=>/^NOME:/.test(l)));
// nome do paciente compartilhado na sessão (aplicarNome, sem gravar em storage)
const eMap=R.estrutura('mapa');
ok(R.aplicarNome(eMap,'paciente exemplo').join('|')===eMap.join('|')&&!eMap.some(l=>/^NOME/.test(l)),'t132: aplicarNome não cria NOME: (folha sem linha NOME fica igual)');
ok(R.nomeDoPaciente(eMap)==='','t132: sem linha NOME, nome do paciente vazio');
ok(R.aplicarNome(eMap,'')[0]==='MAPA','t132: nome vazio não cria NOME:');
const eCmNome=R.aplicarNome(R.estrutura('consulta-m'),'PACIENTE EXEMPLO');
ok(eCmNome[0]==='HISTÓRIA ATUAL:'&&!eCmNome.some(l=>/^NOME:/.test(l)),'consulta-m não ganha NOME:');
ok(!R.aplicarNome(R.estrutura('consulta-f'),'PACIENTE EXEMPLO').some(l=>/^NOME:/.test(l)));
ok(R.nomeArquivo(R.aplicarNome(R.estrutura('receita'),'PACIENTE EXEMPLO'),'receita',D)==='receita-03-12-2026.docx','t132: receita sem linha NOME usa o nome padrão do arquivo');
ok(R.nomeArquivo(R.aplicarNome(R.estrutura('mapa'),'PACIENTE EXEMPLO'),'mapa',D)==='mapa-03-12-2026.docx');
// Limpar: nome vazio devolve o campo em branco (estado inicial) nos tipos que têm NOME:
['labs','receita','mapa','atendimento'].forEach(function(id){
  const comNome=R.aplicarNome(R.estrutura(id),'PACIENTE EXEMPLO');
  const limpo=R.aplicarNome(comNome,'');
  ok(!limpo.some(l=>/^NOME/.test(l))&&limpo.join('|')===R.estrutura(id).join('|'),'t132: Limpar volta ao modelo sem NOME em '+id);
  ok(R.nomeDoPaciente(limpo)==='');
});
ok(R.nomeArquivo(R.aplicarNome(R.estrutura('receita'),''),'receita',D)==='receita-03-12-2026.docx','receita sem nome volta ao padrão');
const eCmLimpo=R.aplicarNome(R.aplicarNome(R.estrutura('consulta-m'),'PACIENTE EXEMPLO'),'');
ok(eCmLimpo[0]==='HISTÓRIA ATUAL:'&&!eCmLimpo.some(l=>/^NOME:/.test(l)),'consulta-m continua sem NOME após limpar');
// service worker: network-first, sem dados de paciente
const sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
ok(/skipWaiting/.test(sw),'skipWaiting');
ok(/clients\.claim/.test(sw),'clients.claim');
ok(/caches\.delete/.test(sw),'apaga caches antigos');
ok(/TIMEOUT\s*=\s*3000/.test(sw),'timeout de 3s');
ok(/cache:\s*['"]no-store['"]/.test(sw),'fetch ignora cache HTTP');
ok(!/localStorage/.test(sw)&&!/sessionStorage/.test(sw),'SW sem storage');
ok(/padrao-softclyn-v8/.test(sw)&&!/padrao-softclyn-v7/.test(sw),'versão do cache atualizada');
// t140: vendor/ fora do precache, em cache próprio (cache-first) e preservado nas trocas de versão
ok(/CACHE_VENDOR\s*=\s*'padrao-softclyn-vendor-v1'/.test(sw)&&/k !== CACHE && k !== CACHE_VENDOR/.test(sw),'t140: cache do vendor preservado');
ok(/\\\/vendor\\\//.test(sw)&&/vendorCacheFirst/.test(sw),'t140: vendor cache-first');
ok(!/vendor/.test((/PRECACHE\s*=\s*\[[^\]]*\]/.exec(sw)||[''])[0]),'t140: vendor fora do precache');
{
  const tplE=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8'), idx=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  ok(/id="banexar"[^>]*title="Anexar PDF ou imagem de exame"/.test(tplE)&&/id="arq-exame" accept="\.pdf,application\/pdf,image\/\*" multiple/.test(tplE),'t140: botão e input de anexo');
  ok(/@@EXAMESOCR@@/.test(tplE)&&/window\.ExamesOCR|raiz\.ExamesOCR/.test(idx)&&!/@@[A-Z]+@@/.test(idx),'t140: exames-ocr.js embutido no build');
  ok(/cacheMethod:'none'/.test(tplE),'t140: tesseract sem cache em IndexedDB');
  ok(!/localStorage|sessionStorage|document\.cookie/.test(tplE),'t140: UI sem storage');
  { const blocoE=tplE.slice(tplE.indexOf('t140: transcrição'),tplE.indexOf('window.ReceituarioUI={'));
    ok(blocoE.length>1000&&!blocoE.split('\n').some(l=>/textContent|avisos\.push|msg\(/.test(l)&&/\.name\b/.test(l.replace(/e&&e\.name/g,''))),'t140: nome do arquivo não aparece na conferência'); }
  ok(/\.conferencia,#ocr-status\{display:none!important\}/.test(tplE),'t140: conferência não imprime');
  ['vendor/pdfjs/pdf.min.mjs','vendor/pdfjs/pdf.worker.min.mjs','vendor/pdfjs/wasm/openjpeg.wasm','vendor/pdfjs/wasm/jbig2.wasm','vendor/pdfjs/wasm/qcms_bg.wasm','vendor/tesseract/tesseract.min.js','vendor/tesseract/worker.min.js','vendor/tesseract/tesseract-core-lstm.wasm.js','vendor/tesseract/tesseract-core-simd-lstm.wasm.js','vendor/tesseract/tesseract-core-relaxedsimd-lstm.wasm.js','vendor/tesseract/por.traineddata.gz'].forEach(f=>ok(fs.existsSync(path.join(__dirname,'..',f)),'t140: '+f));
  const eq=(a,b,m)=>{assert.strictEqual(a,b,m);n++};
  // "x" minúsculo nas pressões (como Marcell anota), LPa continua igual
  eq(R.up('pa 146x104 / lpa 85 / 2x ao dia'),'PA 146x104 / LPa 85 / 2X AO DIA');
  ok(/<w:caps w:val="false"\/><\/w:rPr><w:t>x<\/w:t>/.test(R.documentXml?R.documentXml(['MAPA: VIG:146X104*'],R.tipo('conversao')):''),'t140: x minúsculo no Word');
  eq(R.textoPuro(['-MAPA (25/08/26): VIG:146x104*']).trim(),'-MAPA (25/08/26): VIG:146x104*');
}
ok(/index\.html/.test(sw)&&/manifest\.json/.test(sw));
const tplSw=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8');
ok(/serviceWorker\.register\(\s*['"]\.\/sw\.js['"]\s*,\s*\{\s*scope:\s*['"]\.\/['"]\s*\}/.test(tplSw),'registro com escopo relativo');
ok(/rel="manifest"/.test(tplSw));
ok(!/localStorage/.test(tplSw)&&!/sessionStorage/.test(tplSw),'UI sem storage');
const man=JSON.parse(fs.readFileSync(path.join(__dirname,'../manifest.json'),'utf8'));
ok(man.name==='Padrão Softclyn'&&man.short_name==='Padrão Softclyn','manifest nome');
ok(man.start_url==='./'&&(man.scope==='./'||man.scope==='/padrao-softclyn/'));
ok(man.display==='standalone');
ok(fs.existsSync(path.join(__dirname,'../icon-192.png'))&&fs.existsSync(path.join(__dirname,'../icon-512.png')),'ícones');
// ---- formatação numérica (porte do Transcritor) ----
const crypto=require('crypto'),cp=require('child_process');
const TR=require('../src/transcritor-logica.js'),NUM=require('../src/numerica.js');
ok(crypto.createHash('sha256').update(fs.readFileSync(path.join(__dirname,'../src/transcritor-logica.js'))).digest('hex')==='56c613ebe41a2a3cd8ee5601a209b30920c5eb507b8df1754b0f921fe2643805','módulo compartilhado idêntico ao do Transcritor (formato real do sistema de prescrição)');
const saidaT=cp.execFileSync(process.execPath,[path.join(__dirname,'transcritor.test.js')],{encoding:'utf8'});
ok(/154 ok, 0 falhou/.test(saidaT),'154 testes do Transcritor (incluindo o texto real grudado do sistema) passam no Documentos');
if(fs.existsSync('/workspace/transcritor/testes/transcritor-logica.js')) ok(fs.readFileSync('/workspace/transcritor/testes/transcritor-logica.js','utf8')===fs.readFileSync(path.join(__dirname,'../src/transcritor-logica.js'),'utf8'),'mesmo arquivo nos dois sites');
const lista=['Losartana potássica 50 mg 1-0-1','Besilato de anlodipino 5 mg 1-0-0','HCTZ 25 mg 1-0-0','Metformina 850 mg 1-0-1','Levotiroxina 75 mcg 101','Omeprazol 20 mg caps 1-0-0','B12 1000 mcg 1-0-0','D-PREV 7000UI/SEM','Furosemida 40 mg 1-1-0','Insulina NPH 20-0-10','Sinvastatina 20 mg 1/2-0-1/2'];
const conv=NUM.converter(['NOME: PACIENTE EXEMPLO','','USO ORAL CONTÍNUO:','',...lista]);
ok(conv.convertidas===lista.length,'converteu todas as linhas');
ok(conv.linhas.slice(0,2).join('|')==='NOME: PACIENTE EXEMPLO|','NOME intacto');
ok(conv.linhas.slice(2).join('\n')===TR.transcrever(lista.join('\n'),{sentido:'codigo'}).saida.replace(/\n+$/,''),'mesma saída do Transcritor (lista completa)');
const um=(s)=>NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','',s]).linhas.slice(4).join('\n');
ok(um('Losartana 50 mg 1-0-1')==='-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H');
ok(um('Furosemida 40 mg 1-1-0')==='-FUROSEMIDA 40MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H','furosemida 1-1-0');
ok(um('Metformina 850 mg 1-1-1')==='-METFORMINA 850MG\nTOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ, ALMOÇO E JANTAR');
ok(um('Atorvastatina 40 mg 0-0-1')==='-ATORVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE');
ok(um('Sinvastatina 20 mg 1/2-0-1/2')==='-SINVASTATINA 20MG\nTOMAR 1/2 COMPRIMIDO DE 12/12H');
const ins=NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','','Losartana 50 mg 1-0-1','Insulina NPH 20-0-10']).linhas;
ok(ins.join('\n')==='NOME: \n\nUSO ORAL CONTÍNUO:\n\n-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\nUSO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE','insulina no bloco subcutâneo');
const soIns=NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','','NPH 10-0-0']).linhas;
ok(soIns.join('\n').includes('USO SUBCUTÂNEO CONTÍNUO:\n\n-NPH\nAPLICAR 10 UI PELA MANHÃ'),'só insulina');
// idempotência e linhas já escritas
ok(NUM.converter(ins).convertidas===0&&NUM.converter(ins).linhas.join('\n')===ins.join('\n'),'segunda conversão não muda nada');
const manual=['NOME: ','','USO ORAL CONTÍNUO:','','-VITAMINA D 7000UI','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-LEVOTIROXINA 75MCG','TOMAR 01 COMPRIMIDO CEDO EM JEJUM'];
ok(NUM.converter(manual).convertidas===0,'blocos já escritos (fixa/jejum) não duplicam');
ok(NUM.contar('-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\n-METFORMINA 850MG\nTOMAR 01 COMPRIMIDO DE 12/12H')===0,'colar saída do Transcritor não converte');
ok(NUM.contar('Losartana 50 mg 1-0-1\nSem código aqui')===1);
ok(NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','','USO CONTÍNUO SEM CÓDIGO']).convertidas===0,'linha sem código fica como está');
// mistura: escrito + numérico + insulina já existente
const mix=NUM.converter(['NOME: X','','USO ORAL CONTÍNUO:','','-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H','','HCTZ 25 mg 1-0-0','','USO SUBCUTÂNEO CONTÍNUO:','','-INSULINA NPH','APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE','','Insulina NPH 10-0-0']).linhas;
ok(mix.join('\n')==='NOME: X\n\nUSO ORAL CONTÍNUO:\n\n-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\n-HIDROCLOROTIAZIDA 25MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ\n\nUSO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE\n\n-INSULINA NPH\nAPLICAR 10 UI PELA MANHÃ','mistura sem duplicar cabeçalhos');
ok(NUM.converter(['NOME: ','','Losartana 50 mg 1-0-1']).linhas.includes('USO ORAL CONTÍNUO:'),'insere cabeçalho oral quando falta');
// espaçamento da receita continua: 8 pt após cada linha, nome e data
ok(R.espacos(conv.linhas,{tipo:'receita'}).every((v,i)=>v===(conv.linhas[i]===''?0:160)),'8 pt após cada linha na receita');
// ---- texto do sistema de prescrição no Documentos (receita) ----
const SIST=['Rosuvastatina Cálcica 40 mg','Uso contínuo','1 comprimido, pela noite | Oral | Comprimido','Período: 02/12/2026 - Indeterminado','Recomendações','Não há recomendações para o medicamento','Pantoprazol 40 mg','Uso contínuo','1 comprimido, pela manhã | Oral | Comprimido','Período: 02/12/2026 - Indeterminado','Recomendações','EM JEJUM'].join('\n');
const sisR=NUM.sistema(SIST);
ok(sisR&&sisR.linhas.join('\n')==='ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0','Documentos: sistema → numérica (exemplo exato)');
ok(NUM.sistema('Losartana 50 mg 1-0-1')===null&&NUM.sistema('-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO')===null,'só o formato do sistema é reconhecido');
const mem={};sisR.itens.forEach((it,i)=>{mem[NUM.chave(sisR.linhas[i])]=it;});
const base=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','',...sisR.linhas];
const esc=NUM.converter(base,mem);
ok(esc.convertidas===2,'botão converte as duas linhas');
ok(esc.linhas.join('\n')==='NOME: P. EXEMPLO\n\nUSO ORAL CONTÍNUO:\n\n-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM','Documentos: numérica → escrita lembra EM JEJUM');
ok(NUM.converter(base).linhas.join('\n').includes('-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ'),'sem a memória, 1-0-0 vira PELA MANHÃ (regra numérica)');
const editado=['NOME: ','','USO ORAL CONTÍNUO:','','PANTOPRAZOL 40MG 1-0-1'];
ok(NUM.converter(editado,mem).linhas.join('\n').includes('TOMAR 01 COMPRIMIDO DE 12/12H'),'linha editada ignora a memória');
const insS=NUM.sistema(['Insulina Humana NPH 100 UI/mL','Uso contínuo','20 UI, pela manhã | Subcutânea | Frasco','10 UI, pela noite | Subcutânea | Frasco','Período: 02/12/2026 - Indeterminado','Recomendações','Não há recomendações para o medicamento'].join('\n'));
ok(insS.linhas.join('')==='INSULINA HUMANA NPH 20-0-10');
const memI={};insS.itens.forEach((it,i)=>{memI[NUM.chave(insS.linhas[i])]=it;});
ok(NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','',...insS.linhas],memI).linhas.join('\n').includes('USO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA HUMANA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE'),'insulina do sistema vai ao bloco subcutâneo');
ok(R.espacos(esc.linhas,{tipo:'receita'}).every((v,i)=>v===(esc.linhas[i]===''?0:160)),'8 pt mantido');
// ---- alternância escrita ↔ numérica (sem perder EM JEJUM, insulina, furosemida, frações) ----
ok(NUM.estado(['NOME: ','','USO ORAL CONTÍNUO:'])==='vazia');
ok(NUM.estado(['NOME: ','','USO ORAL CONTÍNUO:','ROSUVASTATINA 40MG 0-0-1'])==='numerica');
ok(NUM.estado(['NOME: ','','USO ORAL CONTÍNUO:','','-ROSUVASTATINA 40MG','TOMAR 01 COMPRIMIDO À NOITE'])==='escrita');
const memAlt={};
NUM.memorizar(memAlt,sisR.itens,sisR.linhas);
const folhaSis=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:',...sisR.linhas];
const ida=NUM.alternar(folhaSis,memAlt);
ok(ida.destino==='escrita'&&ida.convertidas===2);
ok(ida.linhas.join('\n')==='NOME: P. EXEMPLO\n\nUSO ORAL CONTÍNUO:\n\n-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM','ida: escrita com EM JEJUM');
ok(NUM.estado(ida.linhas)==='escrita');
const volta=NUM.alternar(ida.linhas,memAlt);
ok(volta.destino==='numerica'&&volta.linhas.join('\n')==='NOME: P. EXEMPLO\n\nUSO ORAL CONTÍNUO:\nROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0','volta reproduz a numérica original');
const ida2=NUM.alternar(volta.linhas,memAlt);
ok(ida2.linhas.join('\n')===ida.linhas.join('\n'),'ida-volta-ida devolve a mesma escrita');
// furosemida, insulina, fração
const memL={};
const origL=['NOME: ','','USO ORAL CONTÍNUO:','','Furosemida 40 mg 1-1-0','Sinvastatina 20 mg 1/2-0-1/2','Insulina NPH 20-0-10'];
const eL=NUM.alternar(origL,memL);
ok(eL.linhas.join('\n').includes('-FUROSEMIDA 40MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H'));
ok(eL.linhas.join('\n').includes('-SINVASTATINA 20MG\nTOMAR 1/2 COMPRIMIDO DE 12/12H'));
ok(eL.linhas.join('\n').includes('USO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE'));
const vL=NUM.alternar(eL.linhas,memL);
ok(vL.linhas.join('\n')==='NOME: \n\nUSO ORAL CONTÍNUO:\nFUROSEMIDA 40MG 1-1-0\nSINVASTATINA 20MG 1/2-0-1/2\nINSULINA NPH 20-0-10','volta canônica com insulina no fim da lista');
ok(NUM.alternar(vL.linhas,memL).linhas.join('\n')===eL.linhas.join('\n'),'ida-volta-ida da lista mista');
// escrita sem memória: reversa do Transcritor; linha sem código fica como está
const reverso=NUM.paraNumerica(['NOME: ','','USO ORAL CONTÍNUO:','','-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-ALGO SEM POSOLOGIA']);
ok(reverso.linhas.join('\n')==='NOME: \n\nUSO ORAL CONTÍNUO:\nLOSARTANA 50MG 1-0-1\n\n-ALGO SEM POSOLOGIA','reversa + linha desconhecida intacta');
// edição manual da linha numérica: a memória antiga não vale
const memEd={}; NUM.memorizar(memEd,sisR.itens,sisR.linhas);
const edit=['NOME: ','','USO ORAL CONTÍNUO:','PANTOPRAZOL 40MG 1-0-1'];
ok(NUM.alternar(edit,memEd).linhas.join('\n').includes('TOMAR 01 COMPRIMIDO DE 12/12H'),'edição 1-0-1 ignora o par 1-0-0');
const num=fs.readFileSync(path.join(__dirname,'../src/numerica.js'),'utf8');

// ---- texto real grudado do sistema (t89) ----
const SIST_REAL=TR.exemplos.sistemaReal;
const sisReal=NUM.sistema(SIST_REAL);
ok(sisReal&&sisReal.linhas.join('\n')==='ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0\nMETOPROLOL 100MG 1-0-1\nLOSARTANA 25MG 0-0-1\nEZETIMIBA 10MG 0-0-1\nESPIRONOLACTONA 25MG 1-0-0\nDOMPERIDONA 10MG 1-1-1\nDIGOXINA 0,25MG 1/2-0-0\nDAPAGLIFLOZINA 10MG 1-0-0\nCOLECALCIFEROL 7.000UI 2 CÁPSULAS 1X/SEMANA\nÁCIDO ACETILSALICÍLICO 100MG 0-1-0','Documentos: sistema real → numérica');
ok(sisReal.itens.every(it=>it.status==='ok'),'sistema real sem (REVISAR POSOLOGIA)');
const memReal={};
NUM.memorizar(memReal,sisReal.itens,sisReal.linhas);
const folhaReal=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','',...sisReal.linhas];
const idaR=NUM.alternar(folhaReal,memReal);
ok(idaR.linhas.join('\n')==='NOME: P. EXEMPLO\n\nUSO ORAL CONTÍNUO:\n\n-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM\n\n-METOPROLOL 100MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\n-LOSARTANA 25MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-EZETIMIBA 10MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-ESPIRONOLACTONA 25MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ\n\n-DOMPERIDONA 10MG\nTOMAR 01 COMPRIMIDO 30 MIN ANTES DO CAFÉ, ALMOÇO E JANTAR\n\n-DIGOXINA 0,25MG\nTOMAR 1/2 COMPRIMIDO PELA MANHÃ\n\n-DAPAGLIFLOZINA 10MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ\n\n-COLECALCIFEROL 7.000UI\nTOMAR 02 CÁPSULAS UMA VEZ POR SEMANA\n\n-ÁCIDO ACETILSALICÍLICO 100MG\nTOMAR 01 COMPRIMIDO APÓS O ALMOÇO','ida: escrita do texto real (jejum, 12/12H, refeições, 1/2, semanal, após almoço)');
const voltaR=NUM.alternar(idaR.linhas,memReal);
ok(voltaR.linhas.join('\n')==='NOME: P. EXEMPLO\n\nUSO ORAL CONTÍNUO:\nROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0\nMETOPROLOL 100MG 1-0-1\nLOSARTANA 25MG 0-0-1\nEZETIMIBA 10MG 0-0-1\nESPIRONOLACTONA 25MG 1-0-0\nDOMPERIDONA 10MG 1-1-1\nDIGOXINA 0,25MG 1/2-0-0\nDAPAGLIFLOZINA 10MG 1-0-0\nCOLECALCIFEROL 7.000UI 2 CÁPSULAS 1X/SEMANA\nÁCIDO ACETILSALICÍLICO 100MG 0-1-0','volta: numérica do texto real inclusive 2 CÁPSULAS 1X/SEMANA');
ok(NUM.alternar(voltaR.linhas,memReal).linhas.join('\n')===idaR.linhas.join('\n'),'ida-volta-ida do texto real');

ok(!/localStorage|sessionStorage|document\.cookie/.test(num+fs.readFileSync(path.join(__dirname,'../src/transcritor-logica.js'),'utf8')),'sem storage no porte');

// ---- t108: texto livre abreviado (lista do Word) ----
{
  const LIVRE=['MEDICAMENTOS EM USO :','aas 100mg','aradois 25 mg 12/12H','anastrozol 1cp/dia','mirtazapina 15mg 1cp/noite','venlafaxina 150mg 1cp/manhã','anoro 1x/dia','trophic suplemento 1x/dia','D ORTO 1CP/MÊS','SANY D 7000 1CP/SEM','PROSSO 1CP/DIA','PERIVASC 450MG 2X','ROSUVA 10MG/NOITE'].map(l=>l.toUpperCase());
  const folha=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','',...LIVRE];
  const ESCRITA=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','','-AAS 100MG','','-ARADOIS 25MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-ANASTROZOL','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-MIRTAZAPINA 15MG','TOMAR 01 COMPRIMIDO À NOITE','','-VENLAFAXINA 150MG','TOMAR 01 COMPRIMIDO PELA MANHÃ','','USO INALATÓRIO:','','-ANORO','INALAR 1 VEZ AO DIA','','USO ORAL CONTÍNUO:','','TROPHIC SUPLEMENTO 1X/DIA','','-D ORTO','TOMAR 01 COMPRIMIDO UMA VEZ POR MÊS','','-SANY D 7000','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-PROSSO','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-PERIVASC 450MG','TOMAR 01 COMPRIMIDO DE 12/12H','','-ROSUVA 10MG','TOMAR 01 COMPRIMIDO À NOITE'];
  const NUMERICA=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','AAS 100MG','ARADOIS 25MG 1-0-1','ANASTROZOL 1-0-0','MIRTAZAPINA 15MG 0-0-1','VENLAFAXINA 150MG 1-0-0','ANORO 1X/DIA','TROPHIC SUPLEMENTO 1X/DIA','D ORTO 1 COMPRIMIDO 1X/MÊS','SANY D 7000 1 COMPRIMIDO 1X/SEMANA','PROSSO 1-0-0','PERIVASC 450MG 1-0-1','ROSUVA 10MG 0-0-1'];
  ok(NUM.estado(folha)==='numerica','t108: texto livre é reconhecido');
  ok(NUM.contar(LIVRE.join('\n'))>=10,'t108: colar a lista livre dispara a conversão');
  const e1=NUM.alternar(folha,{});
  ok(e1.destino==='escrita'&&e1.linhas.join('\n')===ESCRITA.join('\n'),'t108: numérica → escrita linha a linha (sem MEDICAMENTOS EM USO, ordem original, sem observações)');
  ok(!e1.linhas.some(l=>/MEDICAMENTOS EM USO|REVISAR/.test(l)),'t108: sem cabeçalho nem (REVISAR POSOLOGIA)');
  ok(e1.linhas.indexOf('-SANY D 7000')>e1.linhas.indexOf('-D ORTO')&&e1.linhas.indexOf('-AAS 100MG')<e1.linhas.indexOf('-ARADOIS 25MG'),'t108: SANY D 7000 não vai para o topo');
  ok(!/7-0-0-0/.test(e1.linhas.join('\n')),'t108: 7000 nunca vira código de posologia');
  const n1=NUM.alternar(e1.linhas,{});
  ok(n1.destino==='numerica'&&n1.linhas.join('\n')===NUMERICA.join('\n'),'t108: escrita → numérica linha a linha (sem memória)');
  // várias trocas seguidas, com e sem memória: estável e sem perder item
  for(const usaMem of [false,true]){
    const mem={}; let cur=folha, ult=null;
    for(let k=0;k<8;k++){
      const r=NUM.alternar(cur,usaMem?mem:{});
      ok(r.convertidas===11,'t108: troca '+(k+1)+(usaMem?' (memória)':' (sem memória)')+' converte os 10 itens');
      ok(r.linhas.join('\n')===(k%2===0?ESCRITA:NUMERICA).join('\n'),'t108: troca '+(k+1)+(usaMem?' (memória)':' (sem memória)')+' = esperado');
      cur=r.linhas;
    }
  }
  // unitários da tabela de abreviações
  const um1=s=>NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','',s.toUpperCase()]).linhas.slice(4).join('\n');
  ok(um1('anastrozol 1cp/dia')==='-ANASTROZOL\nTOMAR 01 COMPRIMIDO PELA MANHÃ','1cp/dia = 1 vez ao dia (1-0-0)');
  ok(um1('anastrozol 1x/dia')===um1('anastrozol 1CP/DIA'),'1x/dia = 1CP/DIA');
  ok(um1('x 10mg 1cp/noite')==='-X 10MG\nTOMAR 01 COMPRIMIDO À NOITE'&&um1('x 10mg/noite')===um1('x 10mg 1cp/noite'),'/NOITE = 0-0-1');
  ok(um1('x 10mg 1cp/manhã')==='-X 10MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ','1cp/manhã = 1-0-0');
  ok(um1('x 25 mg 12/12H')==='-X 25MG\nTOMAR 01 COMPRIMIDO DE 12/12H','12/12H = 1-0-1');
  ok(um1('x 450mg 2X')==='-X 450MG\nTOMAR 01 COMPRIMIDO DE 12/12H','2X = 2 vezes ao dia = 1-0-1');
  ok(um1('x 7000 1CP/SEM')==='-X 7000\nTOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','1CP/SEM = 1X/SEMANA');
  ok(um1('x 1CP/MÊS')==='-X\nTOMAR 01 COMPRIMIDO UMA VEZ POR MÊS','1CP/MÊS = 1X/MÊS');
  ok(um1('aas 100mg')==='AAS 100MG','item sem posologia sozinho não é inventado');
  ok(um1('trophic suplemento 1x/dia')==='TROPHIC SUPLEMENTO 1X/DIA','TROPHIC suplemento fica fiel ao texto');
  ok(NUM.interpretar('SANY D 7000')===null&&NUM.interpretar('SANY D 7000 UI')===null,'7000 colado ao nome não é código (sem hífen)');
  ok(NUM.interpretar('Levotiroxina 75 mcg 101').codigo==='1-0-1','compacto 101 depois da dose continua valendo');
  ok(NUM.interpretar('losartana 50mg 1-0-1').codigo==='1-0-1','hífen continua valendo');
  // ordem preservada na volta, inclusive com textos soltos no meio
  ok(NUM.alternar(ESCRITA,{}).linhas.join('\n')===NUMERICA.join('\n'),'volta preserva a ordem original');
  // sistema real (t89) continua igual
  ok(NUM.sistema(TR.exemplos.sistemaReal).linhas.length===11,'t108: texto real do sistema (t89) inalterado');
}

// ---- t109: inalatórios, estatinas e benzodiazepínicos ----
{
  const um2=x=>NUM.converter(['NOME: ','','USO ORAL CONTÍNUO:','',x.toUpperCase()]).linhas.slice(2).join('\n');
  // inalatórios: lista ampla
  ['ANORO 1X/DIA','SPIRIVA 1X/DIA','TIOTRÓPIO 1X/DIA','SALBUTAMOL 2X','BUDESONIDA 2X','FLUTICASONA 2X','SERETIDE 2X','FORADIL 2X','RELVAR 1X/DIA','BERODUAL 2X'].forEach(l=>{
    const r=um2(l);
    ok(/USO INALATÓRIO:/.test(r)&&/INALAR /.test(r)&&!/TOMAR/.test(r),'t109: inalatório sai INALAR sob USO INALATÓRIO: '+l+' → '+r.replace(/\n/g,' / '));
  });
  ['ALGO BOMBINHA 1X/DIA','ALGO SPRAY ORAL 1X/DIA','ALGO AEROSSOL 1X/DIA','ALGO INALATÓRIO 1X/DIA','ALGO 2 PUFFS 12/12H','ALGO NEBULIZAÇÃO 1X/DIA'].forEach(l=>{
    ok(/INALAR /.test(um2(l)),'t109: texto com indicação de via inalatória: '+l+' → '+um2(l).replace(/\n/g,' / '));
  });
  ok(um2('ANORO 1X/DIA')==='USO INALATÓRIO:\n\n-ANORO\nINALAR 1 VEZ AO DIA','t109: ANORO 1X/DIA → INALAR 1 VEZ AO DIA');
  ok(um2('SERETIDE 2X')==='USO INALATÓRIO:\n\n-SERETIDE\nINALAR 2 VEZES AO DIA (DE 12/12H)','t109: inalatório 2X → INALAR 2 VEZES AO DIA (DE 12/12H)');
  ok(um2('SPIRIVA 2 JATOS 12/12H')==='USO INALATÓRIO:\n\n-SPIRIVA\nINALAR 2 JATOS DE 12/12H','t109: 2 JATOS 12/12H → INALAR 2 JATOS DE 12/12H');
  ok(!/INALAR/.test(um2('TROPHIC SUPLEMENTO 1X/DIA')),'t109: TROPHIC suplemento continua como escrito');
  // estatina / benzo 1x/dia sem horário → À NOITE (0-0-1)
  ['ROSUVASTATINA 10MG 1X/DIA','SINVASTATINA 20MG 1CP/DIA','ATORVASTATINA 40MG 1X/DIA','PRAVASTATINA 40MG 1X/DIA','PITAVASTATINA 2MG 1X/DIA','LOVASTATINA 20MG 1X/DIA','FLUVASTATINA 80MG 1X/DIA','ROSUVA 10MG 1X/DIA','SINVA 20MG 1X/DIA','ATORVA 20MG 1CP/DIA','CRESTOR 10MG 1X/DIA','LIPITOR 20MG 1X/DIA','VIVACOR 10MG 1X/DIA','ZOCOR 20MG 1X/DIA','LIVALO 2MG 1X/DIA','ROSUVASTATINA + EZETIMIBA 10/10MG 1CP/DIA'].forEach(l=>{
    ok(/À NOITE/.test(um2(l))&&!/PELA MANHÃ/.test(um2(l)),'t109: estatina 1x/dia à noite: '+l+' → '+um2(l).replace(/\n/g,' / '));
  });
  ['CLONAZEPAM 2MG 1CP/DIA','ALPRAZOLAM 1MG 1X/DIA','DIAZEPAM 10MG 1X/DIA','LORAZEPAM 2MG 1X/DIA','BROMAZEPAM 3MG 1X/DIA','MIDAZOLAM 15MG 1X/DIA','FLUNITRAZEPAM 1MG 1X/DIA','CLOXAZOLAM 2MG 1X/DIA','CLOBAZAM 10MG 1X/DIA','NITRAZEPAM 5MG 1X/DIA','RIVOTRIL 2MG 1X/DIA','FRONTAL 1MG 1X/DIA','LEXOTAN 3MG 1X/DIA','VALIUM 10MG 1X/DIA','LORAX 2MG 1X/DIA','OLCADIL 2MG 1X/DIA','URBANIL 10MG 1X/DIA'].forEach(l=>{
    ok(/À NOITE/.test(um2(l))&&!/PELA MANHÃ/.test(um2(l)),'t109: benzodiazepínico 1x/dia à noite: '+l+' → '+um2(l).replace(/\n/g,' / '));
  });
  ok(/PELA MANHÃ/.test(um2('EZETIMIBA 10MG 1X/DIA')),'t109: ezetimiba sozinha não é estatina');
  ok(/PELA MANHÃ/.test(um2('ANASTROZOL 1CP/DIA')),'t109: demais 1x/dia continuam PELA MANHÃ');
  // horário explícito prevalece
  ok(/PELA MANHÃ/.test(um2('ROSUVA 10MG 1CP/MANHÃ'))&&!/À NOITE/.test(um2('ROSUVA 10MG 1CP/MANHÃ')),'t109: estatina com manhã explícita fica PELA MANHÃ');
  ok(/À NOITE/.test(um2('CLONAZEPAM 2MG 1CP/NOITE')),'t109: benzo à noite explícito');
  // ida e volta
  const folhaI=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','','ANORO 1X/DIA','ROSUVA 10MG 1X/DIA','CLONAZEPAM 2MG 1CP/DIA','SPIRIVA 2 JATOS 12/12H'];
  for (const usaMem of [true,false]) {
    const mem={}; let cur=folhaI; const vistos=[];
    for (let k=0;k<6;k++){ const r=NUM.alternar(cur,usaMem?mem:{}); vistos.push(r.linhas.join('\n')); cur=r.linhas; }
    ok(vistos[0]===vistos[2]&&vistos[2]===vistos[4],'t109: escrita estável em várias trocas'+(usaMem?' (memória)':''));
    ok(vistos[1]===vistos[3]&&vistos[3]===vistos[5],'t109: numérica estável em várias trocas'+(usaMem?' (memória)':''));
    ok(/-ANORO\nINALAR 1 VEZ AO DIA/.test(vistos[0])&&/USO INALATÓRIO:/.test(vistos[0]),'t109: escrita com inalatório');
    ok(/ANORO 1X\/DIA/.test(vistos[1])&&/SPIRIVA 2 JATOS 12\/12H/.test(vistos[1])&&/ROSUVA 10MG 0-0-1/.test(vistos[1])&&/CLONAZEPAM 2MG 0-0-1/.test(vistos[1]),'t109: numérica mantém ANORO 1X/DIA e põe estatina/benzo 0-0-1: '+vistos[1].replace(/\n/g,' / '));
  }
  // texto do sistema (t89): 1 vez ao dia sem horário
  const mkS=(nome,pos,via)=>nome+'\n'+pos+' | '+via+' | Comprimido\nPeríodo: Contínuo';
  const sisT=['Uso contínuo',mkS('Rosuvastatina 10 mg','1 comprimido, 1 vez ao dia','Oral'),mkS('Clonazepam 2 mg','1 comprimido, 1 vez ao dia','Oral'),mkS('Anastrozol 1 mg','1 comprimido, 1 vez ao dia','Oral'),mkS('Rosuvastatina 20 mg','1 comprimido, 1 vez ao dia, pela manhã','Oral'),mkS('Rivotril 2 mg','1 comprimido, após almoço','Oral'),mkS('Ezetimiba 10 mg','1 comprimido, 1 vez ao dia','Oral'),mkS('Anoro Ellipta','1 vez ao dia','Inalatória'),mkS('Spiriva Respimat','2 jatos, 1 vez ao dia','Inalatória')].join('\n');
  const sT=NUM.sistema(sisT);
  const sl=sT.linhas.join('\n');
  ok(/ROSUVASTATINA 10MG 0-0-1/.test(sl)&&/CLONAZEPAM 2MG 0-0-1/.test(sl),'t109: sistema: estatina/benzo 1 vez ao dia sem horário → 0-0-1');
  ok(/ANASTROZOL 1MG 1-0-0/.test(sl)&&/EZETIMIBA 10MG 1-0-0/.test(sl),'t109: sistema: demais e ezetimiba → 1-0-0');
  ok(/ROSUVASTATINA 20MG 1-0-0/.test(sl),'t109: sistema: horário explícito (pela manhã) prevalece');
  ok(/RIVOTRIL 2MG 0-1-0/.test(sl),'t109: sistema: após almoço explícito prevalece');
  ok(/ANORO ELLIPTA 1X\/DIA/.test(sl)&&/SPIRIVA RESPIMAT 2 JATOS 1X\/DIA/.test(sl),'t109: sistema: inalatório na forma numérica fiel');
  const memS={}; NUM.memorizar(memS,sT.itens,sT.linhas);
  const escS=NUM.alternar(['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','',...sT.linhas],memS).linhas.join('\n');
  ok(/-ANORO ELLIPTA\nINALAR 1 VEZ AO DIA/.test(escS)&&/USO INALATÓRIO:/.test(escS)&&/-SPIRIVA RESPIMAT\nINALAR 2 JATOS 1 VEZ AO DIA/.test(escS),'t109: sistema: escrito inalatório: '+escS.replace(/\n/g,' / '));
  ok(/-ROSUVASTATINA 10MG\nTOMAR 01 COMPRIMIDO À NOITE/.test(escS),'t109: sistema: escrito estatina à noite');
}

// ---- t93 espaçamento dos exames ----
{
  const mg=id=>{const p=R.estrutura(id).slice(); if(/^NOME/.test(p[0]||''))p[0]='NOME: P. EXEMPLO'; return {p,m:R.margens(p,{tipo:id})};};
  let {p,m}=mg('eco');
  ok(R.ESPACO_EXTRA_EXAME===540,'extra de 27 pt (≈ 2 linhas)');
  ok(p[0]==='ECOCARDIOGRAMA TRANSTORÁCICO'&&m.antes.every(v=>v===0||/^HD:/.test(p[m.antes.indexOf(v)])),'t132: eco começa no exame, sem espaço extra no topo');
  ok(m.antes[p.findIndex(l=>/^HD:/.test(l))]===540,'eco: +27 pt antes do HD');
  ok(m.depois[p.findIndex(l=>/^HD:/.test(l))]===700,'eco: 8 pt + 27 pt depois do HD');
  ({p,m}=mg('labs'));
  ok(p[0]==='HEMOGRAMA COMPLETO'&&m.antes.every(v=>v===0),'t132: labs começa no primeiro exame, sem espaço extra');
  ({p,m}=mg('controle-de-pa'));
  ok(m.antes.every(v=>v===0),'controle de PA: sem o espaço extra do t93 (espaçamento do modelo)');
  for (const id of ['receita','consulta-m','consulta-f','atendimento']) {
    const q=R.estrutura(id), mm=R.margens(q,{tipo:id});
    ok(mm.antes.every(v=>v===0)&&mm.depois.join()===R.espacos(q,{tipo:id}).join(),id+': espaçamento inalterado');
  }
  const xe=R.documentXml(mg('eco').p,{tipo:'eco'});
  ok(!/SOLICITO:|NOME:/.test(xe)&&xe.includes('w:before="540"'),'docx do eco com espaço extra antes do HD, sem SOLICITO nem NOME (t132)');
  const he=R.htmlRico(mg('eco').p,{tipo:'eco'});
  ok(!he.includes('27pt 0 0 0')&&he.includes('27pt 0 35pt 0'),'HTML do eco com o espaço extra antes/depois do HD (t132: sem o espaço do SOLICITO)');
  // vários exames: quebra de página e rodapé em todas as páginas
  const docs=['eco','holter','mapa'].map(id=>({par:mg(id).p.concat(['','09/12/2026']),tipo:id}));
  const vx=R.documentXmlVarios(docs).xml;
  ok((vx.match(/w:pageBreakBefore/g)||[]).length===2,'duas quebras de página para três exames');
  ok(!/footerReference/.test(vx),'t127: vários exames sem rodapé de data');
  const um=R.documentXml(docs[0].par,{tipo:'eco'});
  ok(!/footerReference/.test(um),'t127: docx de um exame sem rodapé de data');
  const uv=R.docxVarios(docs,assets); ok(uv[0]===0x50&&uv.length>3000&&!Buffer.from(uv).includes('word/media'),'docx vários gerado, sem imagens');
}
// ---- t98 Controle de PA ----
{
  const c=R.estrutura('controle-de-pa');
  const limpo=c.map(l=>R.semMarcas(l));
  ok(limpo[0]==='CONTROLE DE PRESSÃO ARTERIAL'&&R.infoLinha(c[0]).centro&&R.infoLinha(c[0]).sub,'controle de PA: começa no título do modelo (t132: sem NOME), centralizado e sublinhado');
  ok(limpo[4].split('\t').join('|')==='DATA||||||HORÁRIO||| PRESSÃO ARTERIAL'&&R.infoLinha(c[4]).sub,'controle de PA: colunas com tabulações, sublinhadas');
  ok(c.length===12&&c.slice(5).every(l=>l===''),'controle de PA: linhas em branco para preencher (t132: sem NOME e sem as linhas em branco do topo)');
  ok(!R.temData('controle-de-pa'),'controle de PA: sem data');
  const xc=R.documentXml(c,{tipo:'controle-de-pa'});
  ok(!/[\u0001-\u0007\uE007]/.test(xc)&&/<w:jc w:val="center"\/>/.test(xc)&&/<w:tab\/>/.test(xc)&&/<w:u w:val="single"\/>/.test(xc),'controle de PA: docx válido com centro, sublinhado e tabulações');
  ok(R.nomeArquivo(c,'controle-de-pa','09/12/2026')==='controle-de-pa-09-12-2026.docx','arquivo controle-de-pa-dd-mm-aaaa.docx');
  const ex=R.tiposDaAba('exames').map(t=>t.id); ok(ex[ex.length-1]==='controle-de-pa','Controle de PA é o último da aba Exames');
}

// ---- Prescrições padrão ----
{
  const ids=R.tiposDaAba('prescricoes').map(t=>t.id);
  ok(ids.join()==='vitd-b12-mg,b12-injetavel,noripurum','prescrições: 3 modelos na ordem');
  const n=R.estrutura('noripurum').map(l=>R.semMarcas(l));
  ok(n.join('\n')===['USO ENDOVENOSO:','-NORIPURUM OU FERROPURUM 1AMP + SF0,9% 100ML','APLICAR 1 DOSE POR SEMANA POR 4 SEMANAS'].join('\n'),'noripurum: texto do modelo, sem a linha CONGONHAL e sem as linhas em branco finais');
  const b=R.estrutura('b12-injetavel').map(l=>R.semMarcas(l));
  ok(b.indexOf('-BEDOZE  5MG/ML')>0&&b.includes('APLICAR 1 AMPOLA POR SEMANA POR 6 SEMANAS')&&b.includes('EM SEGUIDA APLICAR 1 AMPOLA, UMA VEZ POR MÊS, CONTÍNUO')&&b.includes('USO INTRAMUSCULAR:'),'b12: texto do modelo');
  const v=R.estrutura('vitd-b12-mg').map(l=>R.semMarcas(l));
  ok(v.includes('-COLECALCIFEROL 7000 UI')&&v.includes('TOMAR 01 COMPRIMIDO POR SEMANA, POR 3 MESES')&&v.includes('-MECOBALAMINA 1000 MCG')&&v.includes('TOMAR 01 COMPRIMIDO EM JEJUM, SUBLINGUAL AO DIA POR 3 MESES')&&v.includes('-MAGNEN B6')&&v.includes('TOMAR 02 COMPRIMIDOS AO DIA POR 1 MÊS'),'vit d + b12 + mg: texto do modelo');
  ok(R.dataExtenso(new Date(2026,11,9))==='9 de dezembro de 2026','data por extenso');
  const pn=R.estrutura('noripurum'); pn[0]='NOME: P. EXEMPLO';
  ok(R.nomeArquivo(pn,'noripurum','09/12/2026')==='P. EXEMPLO.docx','prescrição: arquivo NOME DO PACIENTE.docx');
  ok(R.nomeArquivo(R.estrutura('noripurum'),'noripurum','09/12/2026')==='noripurum-09-12-2026.docx','prescrição sem nome: nome padrão');
  const mn=R.margens(R.estrutura('noripurum'),{tipo:'noripurum'});
  ok(mn.depois[0]===160&&mn.depois[1]===160&&mn.antes.every(x=>x===0),'prescrição: espaçamento do receituário (8 pt depois de cada linha)');
  ok(!R.temData('noripurum'),'prescrição: sem a data dd/mm/aaaa separada');
  const docs=ids.map(id=>({par:R.estrutura(id),tipo:id}));
  const vx=R.documentXmlVarios(docs).xml;
  ok((vx.match(/w:pageBreakBefore/g)||[]).length===2,'prescrições selecionadas: uma por página');
}
// ---- Risco cirúrgico ----
{
  const f=R.estrutura('risco-cirurgico-f'), m=R.estrutura('risco-cirurgico-m');
  const lf=f.map(l=>R.semMarcas(l)), lm=m.map(l=>R.semMarcas(l));
  ok(lf[0]==='RISCO CIRÚRGICO'&&!lf.some(l=>/^NOME:/.test(l)),'risco: começa no título, sem NOME: (t132)');
  ok(lf.some(l=>/ENCAMINHADA PARA/.test(l))&&lm.some(l=>/ENCAMINHADO PARA/.test(l)),'risco: concordância ENCAMINHADA/ENCAMINHADO');
  ok(lf.includes('BEG, CORADA, HIDRATADA, ANICTÉRICA, ACIANÓTICA')&&lm.includes('BEG, CORADO, HIDRATADO, ANICTÉRICO, ACIANÓTICO'),'risco: concordância CORADA/CORADO');
  const dif=lf.filter((l,i)=>l!==lm[i]).length + Math.abs(lf.length-lm.length);
  ok(dif===2,'risco: F e M diferem só nas duas linhas de concordância');
  ok(lf.includes('ESCORE DE LEE:')&&lf.includes('ESCORE AUB-HAS2:')&&lf.includes('IDADE ≥ 75 ANOS: 1 PONTO')&&lf.includes('HB < 12: 1 PONTO'),'risco: bloco de escores linha a linha');
  ok(f.filter(l=>R.infoLinha(l).dest).length===2,'risco: duas linhas em amarelo como no modelo');
  ok(lf[lf.length-1]==='PROFILAXIA PARA ENDOCARDITE'&&!lf.some(l=>/_{5,}/.test(l))&&!lm.some(l=>/_{5,}/.test(l)),'t129: risco termina em PROFILAXIA PARA ENDOCARDITE, sem linha de assinatura e sem CONGONHAL/data');
  ok(R.infoLinha(f[0]).centro&&R.semMarcas(f[0])==='RISCO CIRÚRGICO','risco: título centralizado (t132: primeira linha)');
  ok(R.nomeArquivo(f,'risco-cirurgico-f','09/12/2026')==='risco-cirurgico-f-09-12-2026.docx','risco: arquivo no padrão dos atendimentos');
  ok(!R.temData('risco-cirurgico-f'),'risco: sem data dd/mm/aaaa extra');
  const xf=R.documentXml(f,{tipo:'risco-cirurgico-f'});
  ok(!/[\u0001-\u0007\uE007]/.test(xf)&&!/<w:pageBreakBefore\/>/.test(xf)&&/w:highlight w:val="yellow"/.test(xf),'t124: risco: docx sem marcas internas, sem a quebra da página da data, com destaque');
}


// ---- t112: horário solto numa linha livre no meio de um texto escrito ----
{
  const T112=['-D-PREV 7000','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','CLONAZEPAM 2MG NOITE','','-OLANZAPINA','','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-ALENDRONATO DE SÓDIO','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-ROSUVASTATINA 10MG','','TOMAR 01 COMPRIMIDO À NOITE'];
  const NUM112=['USO ORAL CONTÍNUO:','D-PREV 7000 1 COMPRIMIDO 1X/SEMANA','CLONAZEPAM 2MG 0-0-1','OLANZAPINA 1-0-0','ALENDRONATO DE SÓDIO 1 COMPRIMIDO 1X/SEMANA','ROSUVASTATINA 10MG 0-0-1'];
  const ESC112=['-D-PREV 7000','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-CLONAZEPAM 2MG','TOMAR 01 COMPRIMIDO À NOITE','','-OLANZAPINA','','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-ALENDRONATO DE SÓDIO','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-ROSUVASTATINA 10MG','','TOMAR 01 COMPRIMIDO À NOITE'];
  const pn=NUM.paraNumerica(T112,{});
  ok(pn.linhas.join('\n')===NUM112.join('\n'),'t112: escrita → numérica com CLONAZEPAM 2MG NOITE → 0-0-1');
  const cv=NUM.converter(T112,{});
  ok(cv.linhas.join('\n')===ESC112.join('\n'),'t112: numérica → escrita com CLONAZEPAM 2MG NOITE → -CLONAZEPAM 2MG / TOMAR 01 COMPRIMIDO À NOITE, sem cabeçalho no meio');
  const volta=NUM.paraNumerica(cv.linhas,{});
  ok(volta.linhas.join('\n')===NUM112.join('\n'),'t112: ida e volta');
  for (const [l,cod] of [['CLONAZEPAM 2MG NOITE','0-0-1'],['X 10MG MANHÃ','1-0-0'],['LOSARTANA 50MG À NOITE','0-0-1'],['LOSARTANA 50MG PELA MANHÃ','1-0-0'],['LOSARTANA 50MG AO DEITAR','0-0-1'],['LOSARTANA 50MG ALMOÇO','0-1-0']]) {
    const it=NUM.interpretar(l);
    ok(it&&it.codigo===cod,'t112: horário solto '+l+' → '+cod);
  }
}

// ---- t115: botão escrito/numérico decide pela maioria dos blocos ----
{
  const T112=['-D-PREV 7000','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','CLONAZEPAM 2MG NOITE','','-OLANZAPINA','','TOMAR 01 COMPRIMIDO PELA MANHÃ','','-ALENDRONATO DE SÓDIO','','TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA','','-ROSUVASTATINA 10MG','','TOMAR 01 COMPRIMIDO À NOITE'];
  const NUM112=['USO ORAL CONTÍNUO:','D-PREV 7000 1 COMPRIMIDO 1X/SEMANA','CLONAZEPAM 2MG 0-0-1','OLANZAPINA 1-0-0','ALENDRONATO DE SÓDIO 1 COMPRIMIDO 1X/SEMANA','ROSUVASTATINA 10MG 0-0-1'];
  const c=NUM.contarFormas(T112);
  ok(c.esc===4&&c.num===1,'t115: t112 tem 4 blocos escritos e 1 numérico (solto)');
  ok(NUM.estado(T112)==='escrita','t115: maioria escrita → estado escrita');
  const a1=NUM.alternar(T112,{});
  ok(a1.destino==='numerica'&&a1.linhas.join('\n')===NUM112.join('\n'),'t115: 1 clique no texto do t112 → tudo numérico');
  const a2=NUM.alternar(a1.linhas,{});
  ok(a2.destino==='escrita'&&a2.linhas.filter(l=>/^-/.test(l)).length===5,'t115: 2º clique → tudo escrito');
  const a3=NUM.alternar(a2.linhas,{});
  ok(a3.destino==='numerica'&&a3.linhas.join('\n')===NUM112.join('\n'),'t115: 3º clique volta à mesma numérica');
  // maioria numérica → escrito
  const MN=['USO ORAL CONTÍNUO:','LOSARTANA 50MG 1-0-1','FUROSEMIDA 40MG 1-1-0','','CLONAZEPAM 2MG NOITE','','-OLANZAPINA','TOMAR 01 COMPRIMIDO PELA MANHÃ'];
  const cm=NUM.contarFormas(MN);
  ok(cm.num===3&&cm.esc===1,'t115: 3 numéricos e 1 escrito');
  const m1=NUM.alternar(MN,{});
  ok(NUM.estado(MN)==='numerica'&&m1.destino==='escrita'&&m1.linhas.filter(l=>/^-/.test(l)).length===4&&!m1.linhas.some(l=>/\d-\d-\d/.test(l)),'t115: maioria numérica → 1 clique, tudo escrito');
  // empate → escrito (como antes)
  const EM=['-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H','','CLONAZEPAM 2MG NOITE'];
  const ce=NUM.contarFormas(EM);
  ok(ce.num===1&&ce.esc===1&&NUM.estado(EM)==='numerica'&&NUM.alternar(EM,{}).destino==='escrita','t115: empate 1 a 1 → converte para escrito');
  // cabeçalho e NOME: não contam
  const CB=['NOME: P. EXEMPLO','','USO ORAL CONTÍNUO:','','-LOSARTANA 50MG','','TOMAR 01 COMPRIMIDO DE 12/12H','','-OLANZAPINA','','TOMAR 01 COMPRIMIDO PELA MANHÃ','','CLONAZEPAM 2MG NOITE'];
  ok(JSON.stringify(NUM.contarFormas(CB))==='{"num":1,"esc":2}'&&NUM.estado(CB)==='escrita','t115: cabeçalho e NOME: não entram na contagem; blocos escritos com linhas em branco contam uma vez');
  // só numérica e só escrita continuam como antes; vazia
  ok(NUM.estado(['LOSARTANA 50MG 1-0-1'])==='numerica','t115: só numérica → estado numerica');
  ok(NUM.estado(['-LOSARTANA 50MG','TOMAR 01 COMPRIMIDO DE 12/12H'])==='escrita','t115: só escrita → estado escrita');
  ok(NUM.estado(['NOME: P. EXEMPLO',''])==='vazia','t115: sem medicamentos → vazia');
}

// ---- t123: sem logo, cópia para o Softclyn (texto puro / HTML simples) ----
{
  const tpl=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8'), idx=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  ok(!/\.l1|\.l2|\.ln\b|@@LOGO@@|@@END@@|logo\.png|endereco\.jpg|prefeitura/i.test(tpl.replace(/title="[^"]*"/g,'')),'t123: o modelo da página não tem logo, endereço nem referência à prefeitura');
  ok(!/data:image\/(png|jpeg);base64/.test(idx)&&!/prefeitura/i.test(idx),'t123: index.html sem imagens embutidas nem texto da prefeitura');
  ok(!/<w:drawing|r:embed|<w:pict/.test(assets.header),'t123: header1.xml do Word sem desenho/imagem');
  const par=R.montar({tipo:'receita',nome:'p. exemplo',texto:'-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE',data:D});
  const tp=R.textoPuro(par,{tipo:'receita'});
  ok(tp.indexOf('-LOSARTANA 50MG')===0,'t123/t132: texto puro começa no primeiro item (sem NOME, sem USO ORAL CONTÍNUO, sem linha em branco no início): '+JSON.stringify(tp.slice(0,30)));
  ok(!/[<>]|font|style|\u0001|\u0002|\u0003|\u0004|\u0005|\uE007|\uE008/i.test(tp),'t123: texto puro sem HTML, fonte, estilo nem marcas internas');
  ok(!/\r|\u00A0|[ \t]+\n|\n{4,}/.test(tp),'t123: texto puro sem CR, NBSP, espaços no fim da linha nem 3+ linhas em branco');
  ok(/-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12\/12H\n/.test(tp),'t123: quebras de linha preservadas');
  ok(!tp.includes(D)&&/APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE$/.test(tp),'t127: texto copiado sem data no fim');
  const hs=R.htmlSimples(par,{tipo:'receita'});
  ok(/^<p>/.test(hs)&&!/style|class|font|<span|<div|<table|size=/i.test(hs),'t123: HTML simples só com <p> e <br>, sem style/class/font');
  ok(hs.replace(/<br>/g,'\n').replace(/<\/p><p>/g,'\n\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&')===tp.replace(/\n{3,}/g,'\n\n').replace(/^\n+|\n+$/g,''),'t123: HTML simples tem o mesmo texto do texto puro (blocos separados por linha em branco): '+hs.slice(0,160));
  // exame com tabulação (Controle de PA): tabs mantidas no texto puro
  const cpa=R.montar({tipo:'controle-de-pa',nome:'p. exemplo',texto:'',data:D});
  const tcp=R.textoPuro(cpa,{tipo:'controle-de-pa'});
  ok(!/[\u0001-\u0005]/.test(tcp),'t123: Controle de PA: marcas internas fora do texto puro');
  // tipos sem data não copiam a data
  const tSem=R.textoPuro(R.montar({tipo:'atendimento',nome:'p. exemplo',texto:'x',data:D}),{tipo:'atendimento'});
  ok(typeof tSem==='string'&&tSem.length>0,'t123: atendimento copia');
  // o copiar da página não usa mais htmlRico (Calibri/11pt inline)
  ok(!/htmlRico/.test(tpl),'t123: a página não chama mais htmlRico ao copiar');
  ok(/R\.textoPuro\(par,opts\)/.test(tpl)&&/R\.htmlSimples\(par,opts\)/.test(tpl),'t123: botões usam textoPuro e htmlSimples');
  // normalizador compartilhado com o limpador (mesmo arquivo)
  const Nn=require('../src/normalizar.js');
  ok(Nn.normalizar('a\u00A0b\r\n\u200Bc  \n\n\n\nz')==='a b\nc\n\nz','t123: normalização (NBSP, CRLF, zero-width, espaços no fim, linhas em branco)');
  if(fs.existsSync('/workspace/softclyn-texto/normalizar.js')){
    const orig=fs.readFileSync('/workspace/softclyn-texto/normalizar.js','utf8').replace(/\r/g,'');
    const nov=fs.readFileSync(path.join(__dirname,'../src/normalizar.js'),'utf8');
    ok(nov.includes('function htmlParaTexto')&&nov.includes('RE_INVISIVEIS'),'t123: normalizar.js derivado do limpador (com a opção manterTabs)');
  }
  ok(!/localStorage|sessionStorage|document\.cookie|indexedDB/.test(fs.readFileSync(path.join(__dirname,'../src/normalizar.js'),'utf8')),'t123: normalizador sem armazenamento');
}

// ---- t124: sem espaço do cabeçalho; sem CONGONHAL/data nas prescrições; sem menções em nenhum modelo ----
{
  const tpl=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8');
  ok(/\.page\{[^}]*padding:20mm 20mm 22\.51mm 20mm/.test(tpl),'t124: folha com margem superior de 20 mm');
  ok(/\.hdr\{display:none\}/.test(tpl)&&!/height:34\.5mm/.test(tpl),'t124: espaço do cabeçalho removido');
  ok(!/padding-top:calc\(6mm \+ 18pt\)/.test(tpl),'t124: sem o recuo de 6 mm + 18 pt acima do texto');
  R.TIPOS.forEach(t=>{
    const e=R.estrutura(t.id).map(l=>R.semMarcas(l)).join('\n');
    const m=R.montar({tipo:t.id,nome:'p. exemplo',texto:'',data:D}).map(l=>R.semMarcas(l)).join('\n');
    ok(!/congonhal|prefeitura/i.test(e+'\n'+m),'t124: modelo '+t.id+' sem Congonhal/prefeitura');
    const x=R.documentXml(R.estrutura(t.id),{tipo:t.id});
    ok(!/congonhal|prefeitura/i.test(x)&&!/headerReference/.test(x),'t124: docx de '+t.id+' sem Congonhal/prefeitura e sem cabeçalho');
    const u=Buffer.from(R.docx(R.montar({tipo:t.id,nome:'p. exemplo',texto:'',data:D}),assets,{tipo:t.id}));
    ok(!u.includes('word/header1.xml')&&!u.includes('word/media'),'t124: pacote docx de '+t.id+' sem header1.xml');
  });
  ['noripurum','b12-injetavel','vitd-b12-mg'].forEach(id=>{
    const e=R.estrutura(id).map(l=>R.semMarcas(l));
    ok(e[e.length-1]!==''&&!/\d{1,2} de [a-zç]+ de \d{4}/.test(e.join('\n'))&&!/\d{2}\/\d{2}\/\d{4}/.test(e.join('\n')),'t124: '+id+' sem data e sem linhas em branco no fim');
    const tp=R.textoPuro(R.montar({tipo:id,nome:'p. exemplo',texto:'',data:D}),{tipo:id});
    ok(!/congonhal/i.test(tp)&&!/\d{1,2} de [a-zç]+ de \d{4}/.test(tp),'t124: '+id+' copiado sem Congonhal e sem data');
  });
  // datas automáticas que NÃO são Congonhal: exames e receituário continuam com dd/mm/aaaa no fim (decisão do Marcell)
  ok(!R.temData('receita')&&!R.temData('mapa')&&!R.temData('controle-de-pa'),'t127: nenhum modelo tem data automática (o Softclyn põe a data)');
}

// ---- fonte Softclyn (PDF de referência, medido) e t127: colagem de qualquer fonte ----
{
  const tpl=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8');
  ok(/font-family:'DejaVu Serif Condensed','DejaVu Serif',serif/.test(tpl)&&!/Calibri/.test(tpl),'fonte: folha/impressão em DejaVu Serif Condensed com fallback DejaVu Serif, serif; sem Calibri');
  ok(/font-size:11pt/.test(tpl),'fonte: 11 pt na folha');
  const st=R.docx?null:null;
  const u=Buffer.from(R.docx(R.montar({tipo:'receita',nome:'p. exemplo',texto:'',data:D}),assets,{tipo:'receita'}));
  ok(u.length>0,'docx gerado');
  const Nn=require('../src/normalizar.js');
  const P=(t,o)=>Nn.prepararColagem(t,o);
  // Word: HTML com mso-* e spans de fonte; o texto puro do Word já vem sem formatação
  const wordHtml='<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style><!-- p.MsoNormal {mso-style:x} --></style></head><body><!--StartFragment--><p class="MsoNormal"><span style="font-family:Aptos;mso-fareast-font-family:Aptos">NOME: P. EXEMPLO</span></p><p class="MsoNormal"><span style="font-family:Aptos">SOLICITO:</span></p><p class="MsoListParagraph"><span style="font-family:Symbol">·<span style="font:7.0pt">&nbsp;&nbsp;</span></span><span style="font-family:Aptos">HEMOGRAMA COMPLETO</span></p><!--EndFragment--></body></html>';
  ok(P('NOME: P. EXEMPLO\r\n\r\nSOLICITO:\r\n\r\n· HEMOGRAMA COMPLETO\r\n')==='NOME: P. EXEMPLO\n\nSOLICITO:\n\n-HEMOGRAMA COMPLETO\n','t127 Word texto puro: CRLF, marcador · vira -');
  const wh=P('',{html:wordHtml});
  ok(/NOME: P\. EXEMPLO/.test(wh)&&/SOLICITO:/.test(wh)&&/-HEMOGRAMA COMPLETO/.test(wh)&&!/mso|Aptos|font|style|<|>/i.test(wh),'t127 Word só HTML: texto sem mso/spans/fonte: '+JSON.stringify(wh));
  ok(P('TEXTO PURO',{html:wordHtml})==='TEXTO PURO','t127: havendo texto puro, o HTML é ignorado');
  // PDF: quebras no meio da frase e hifenização
  const pdf='Paciente refere dor torácica aos esforços há três dias, com\nmelhora ao repouso. Nega febre e nega falta de ar aos\nesforços.\nHipertensão e hiper-\ntensão? Não.\n\n-LOSARTANA 50MG\ntomar 01 comprimido\n';
  const pp=P(pdf);
  ok(pp.indexOf('com melhora ao repouso. Nega febre e nega falta de ar aos esforços.')>0,'t127 PDF: quebras no meio da frase juntadas: '+JSON.stringify(pp));
  ok(pp.indexOf('Hipertensão e hipertensão? Não.')>0,'t127 PDF: hifenização desfeita');
  ok(pp.indexOf('-LOSARTANA 50MG\ntomar 01 comprimido')>0,'t127 PDF: linhas curtas de medicamento/posologia não são juntadas');
  ok(P('linha longa que termina com hífen de palavra composta-\nOUTRA LINHA').indexOf('composta-\nOUTRA')>0,'t127: hífen seguido de maiúscula não é juntado');
  // WhatsApp
  const wa='*LOSARTANA 50MG*\n_tomar_ 1 cp\n2*3 e 5 * 4\n* item lista\narquivo_nome_x\n~tachado~';
  const wp=P(wa);
  ok(wp==='LOSARTANA 50MG\ntomar 1 cp\n2*3 e 5 * 4\n-item lista\narquivo_nome_x\ntachado','t127 WhatsApp: marcadores seguros removidos, 2*3, 5 * 4, a_b e lista preservados: '+JSON.stringify(wp));
  // bullets e numeração
  ok(P('• UM\n▪ DOIS\n- TRÊS\n– QUATRO\n* CINCO')==='-UM\n-DOIS\n-TRÊS\n-QUATRO\n-CINCO','t127: marcadores viram -ITEM');
  ok(P('1. UM\n2) DOIS\n10. DEZ')==='1- UM\n2- DOIS\n10- DEZ','t127: numeração 1. / 2) vira 1- / 2-');
  ok(P('PA 120/80. PESO 70 KG')==='PA 120/80. PESO 70 KG','t127: texto comum inalterado');
  // invisíveis e NBSP
  ok(P('A\u00A0B\u200bC')==='A BC','t127: NBSP e zero-width');
  // Controle de PA mantém tabulação
  ok(P('DATA\tHORÁRIO\tPA',{manterTabs:true})==='DATA\tHORÁRIO\tPA','t127: Controle de PA mantém tabs');
  // página usa prepararColagem nos dois editores
  ok((tpl.match(/prepararColagem\(/g)||[]).length>=3,'t127: página aplica prepararColagem na colagem (editor e pilha)');
}

// ---- t129: entrelinha 14,6 pt, margens laterais 20 mm, risco sem linha de assinatura ----
{
  const tpl=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8');
  ok(/#editor p,[^{]*\{[^}]*line-height:14\.6pt/.test(tpl)&&/#pilha \.editor-pilha p\{[^}]*line-height:14\.6pt/.test(tpl),'t129: entrelinha 14,6 pt no editor e na pilha');
  ok(!/line-height:1;/.test(tpl)&&!/line-height:1\.15/.test(tpl),'t129: sem entrelinha antiga (1 ou 1,15)');
  ok(/\.page\{[^}]*padding:20mm 20mm 22\.51mm 20mm/.test(tpl),'t129: margens laterais de 20 mm na folha');
  R.TIPOS.forEach(t=>{
    const x=R.documentXml(R.estrutura(t.id),{tipo:t.id});
    ok(/w:right="1134"/.test(x)&&/w:left="1134"/.test(x)&&/w:top="1134"/.test(x),'t129: docx de '+t.id+' com margens de 20 mm');
    const ps=x.match(/<w:spacing [^>]*\/>/g)||[];
    ok((ps.length>0||R.estrutura(t.id).length===0)&&ps.every(sp=>/w:line="292" w:lineRule="exact"/.test(sp)),'t129: docx de '+t.id+' com entrelinha exata de 14,6 pt em todos os parágrafos');
    if(R.estrutura(t.id).length===0){const xc=R.documentXml(['LINHA UM','LINHA DOIS'],{tipo:t.id});const pc=xc.match(/<w:spacing [^>]*\/>/g)||[];ok(pc.length===2&&pc.every(sp=>/w:line="292" w:lineRule="exact"/.test(sp)),'t129/t132: docx de '+t.id+' com texto tem entrelinha 14,6 pt');}
    if(false){const xc=R.documentXml(['LINHA UM','LINHA DOIS'],{tipo:'conversao'});const pc=xc.match(/<w:spacing [^>]*\/>/g)||[];ok(pc.length===2&&pc.every(sp=>/w:line="292" w:lineRule="exact"/.test(sp)),'t129/t130: docx da Conversão com texto tem entrelinha 14,6 pt');}
  });
  ['risco-cirurgico-f','risco-cirurgico-m'].forEach(id=>{
    const par=R.montar({tipo:id,nome:'p. exemplo',texto:'',data:D});
    ok(!par.some(l=>/_{5,}/.test(R.semMarcas(l))),'t129: '+id+' sem linha de assinatura');
    ok(!/_{5,}/.test(R.textoPuro(par,{tipo:id}))&&!/_{5,}/.test(R.htmlSimples(par,{tipo:id})),'t129: '+id+' copiado sem linha de assinatura');
    ok(!/_{5,}/.test(R.documentXml(par,{tipo:id})),'t129: '+id+' docx sem linha de assinatura');
  });
}

// ---- t130: aba Conversão ----
{
  ok(R.ABAS[0].id==='conversao'&&R.ABAS[0].nome==='Conversão'&&R.ABAS[1].id==='exames','t130: aba Conversão imediatamente à esquerda de Exames');
  ok(R.estrutura('conversao').length===0,'t130: folha da Conversão começa totalmente em branco');
  ok(R.montar({tipo:'conversao',nome:'p. exemplo',texto:'',data:D}).length===0,'t130: Conversão sem NOME, modelo ou data');
  ok(!R.temData('conversao'),'t130: Conversão sem data');
  const tpl=fs.readFileSync(path.join(__dirname,'../src/tpl.html'),'utf8');
  ok(/var abaAtual='conversao'/.test(tpl),'t130: Conversão é a tela inicial');
  const par=['texto colado de outra fonte','segunda linha'];
  const tp=R.textoPuro(par,{tipo:'conversao'});
  ok(tp==='TEXTO COLADO DE OUTRA FONTE\nSEGUNDA LINHA','t130: cópia da Conversão em texto puro: '+JSON.stringify(tp));
  ok(R.nomeArquivo(par,'conversao',D)==='conversao-'+D.replace(/\//g,'-')+'.docx','t130: nome do arquivo da Conversão');
}

// ---- t132: sem NOME:, SOLICITO, USO ORAL CONTÍNUO e USO ORAL em nenhuma aba/modelo ----
{
  const ROT=/(^|\n)\s*(NOME\s*:|SOLICITO\b|USO\s+ORAL\b)/i;
  const semRot=t=>!ROT.test('\n'+t);
  R.ABAS.forEach(a=>a.tipos.forEach(id=>{
    const e=R.estrutura(id), m=R.montar({tipo:id,nome:'p. exemplo',texto:'',data:D});
    ok(!e.some(l=>ROT.test('\n'+R.semMarcas(l))),'t132: estrutura de '+id+' sem NOME:/SOLICITO/USO ORAL');
    ok(!m.some(l=>ROT.test('\n'+R.semMarcas(l))),'t132: montar de '+id+' sem NOME:/SOLICITO/USO ORAL');
    ok(semRot(R.textoPuro(e,{tipo:id}))&&semRot(R.htmlSimples(e,{tipo:id})),'t132: cópia de '+id+' sem os rótulos');
    const x=R.documentXml(e,{tipo:id});
    ok(!/NOME:|SOLICITO|USO ORAL/.test(x.replace(/<[^>]+>/g,'')),'t132: docx de '+id+' sem os rótulos');
    ok(e.length===0||R.semMarcas(e[0]).trim()!=='','t132: '+id+' começa direto no conteúdo (sem linha em branco no topo)');
  }));
  // colado de outra fonte com os rótulos (inclusive receita transcrita com USO ORAL CONTÍNUO)
  const colado='NOME: P. EXEMPLO\n\nUSO ORAL CONTÍNUO:\n\n-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\nUSO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE';
  R.TIPOS.forEach(t=>{
    const tp=R.textoPuro(colado.split('\n'),{tipo:t.id});
    ok(semRot(tp)&&tp.indexOf('-LOSARTANA 50MG')===0&&/USO SUBCUTÂNEO CONTÍNUO:/.test(tp),'t132: cópia em '+t.id+' de receita colada sem NOME/USO ORAL, mantendo USO SUBCUTÂNEO: '+JSON.stringify(tp.slice(0,40)));
  });
  ok(R.semRotulos(['','nome : p. exemplo','SOLICITO: MAPA','USO ORAL:','uso oral contínuo','USO ENDOVENOSO:','USO INTRAMUSCULAR:','USO INALATÓRIO:','NOMES','SOLICITOU']).join('|')==='MAPA|USO ENDOVENOSO:|USO INTRAMUSCULAR:|USO INALATÓRIO:|NOMES|SOLICITOU','t132: semRotulos tira só os quatro rótulos');
  ok(R.semRotulos(['','LINHA','']).join('|')==='|LINHA|','t132: sem rótulo, nada muda (nem linhas em branco)');
  ok(!R.temRotulo(['MAPA','','HD: HAS'])&&R.temRotulo(['NOME: ']),'t132: temRotulo');
  const v=R.estrutura('vitd-b12-mg');
  ok(v[0]==='-COLECALCIFEROL 7000 UI','t132: Vitamina D + B12 + Magnésio começa no primeiro medicamento, sem USO ORAL:');
  ok(R.estrutura('noripurum')[0]==='USO ENDOVENOSO:'&&R.estrutura('b12-injetavel')[0]==='USO INTRAMUSCULAR:','t132: USO ENDOVENOSO e USO INTRAMUSCULAR continuam');
}

console.log(n+' testes OK');
