/* Formatação numérica da receita (Documentos).
   Usa o módulo do Transcritor de Receita Médica (src/transcritor-logica.js, cópia fiel)
   para converter linhas como "LOSARTANA 50 MG 1-0-1" em
   "-LOSARTANA 50MG" + "TOMAR 01 COMPRIMIDO DE 12/12H", com o bloco
   USO SUBCUTÂNEO CONTÍNUO: para insulina. Sem DOM, sem armazenamento. */
(function (root) {
  'use strict';
  var T = root.Transcritor || (typeof require === 'function' ? require('./transcritor-logica.js') : null);

  var RE_POSO = /\b(?:TOMAR|APLICAR|INALAR)\b/i;
  var RE_CAB = /^USO\s.*:\s*$/i;
  var RE_CAB_SUB = /^USO\s+SUBCUT[ÂA]NEO.*:\s*$/i;
  var RE_NOME = /^NOME\s*:/i;
  var HEAD_ORAL = 'USO ORAL CONTÍNUO:';
  var HEAD_SUB = 'USO SUBCUTÂNEO CONTÍNUO:';
  var HEAD_INAL = 'USO INALATÓRIO:';

  function ehPoso(l) { return RE_POSO.test(String(l || '')); }
  function vazia(l) { return String(l || '').trim() === ''; }
  function proxNaoVazia(lin, i) {
    for (var k = i + 1; k < lin.length; k++) if (!vazia(lin[k])) return lin[k];
    return '';
  }

  // ---------- texto livre abreviado (t108) ----------
  // "aas 100mg", "anastrozol 1cp/dia", "aradois 25 mg 12/12H", "PERIVASC 450MG 2X", "SANY D 7000 1CP/SEM"...
  // Regras: número colado ao nome ou à dose (7000, 25 MG, 450MG) nunca é código de posologia;
  // o código só vale com hífen (1-0-1) ou, no formato compacto antigo, logo depois de uma dose (LEVOTIROXINA 75 MCG 101).
  var RE_UN = '(?:COMPRIMIDOS?|COMPR?|CPS?|C[ÁA]PSULAS?|CAPS?)';
  var RE_PER = '(DIA|NOITE|MANH[ÃA]|SEM(?:ANA)?|M[ÊE]S)';
  var RE_CAB_LIVRE = /^\s*MEDICAMENTOS(?:\s+EM\s+USO)?\s*:?\s*$/i;
  // fora do alcance do texto livre: via/forma incerta; fica fiel ao texto, sem conversão (dúvida clínica a confirmar)
  var NAO_CONVERTER = /\bSUPLEMENTO\b/;
  var RE_SO_NOME = /^[A-ZÀ-Ú][^:]*\b\d+(?:[.,]\d+)?\s*(?:MG|MCG|G|UI|ML)$/;


  // ---------- listas (t109) ----------
  function palavras(lista) {
    return new RegExp('\\b(?:' + lista.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*'); }).join('|') + ')\\b');
  }
  var INALATORIOS = ['TIOTRÓPIO','TIOTROPIO','UMECLIDÍNIO','UMECLIDINIO','GLICOPIRRÔNIO','GLICOPIRRONIO','IPRATRÓPIO','IPRATROPIO',
    'FORMOTEROL','SALMETEROL','VILANTEROL','INDACATEROL','OLODATEROL','SALBUTAMOL','FENOTEROL',
    'BUDESONIDA','BECLOMETASONA','FLUTICASONA','CICLESONIDA',
    'SPIRIVA','SPIOLTO','STIOLTO','ANORO','TRELEGY','BREZTRI','ULTIBRO','SERETIDE','SYMBICORT','ALENIA','FORASEQ','VANNAIR','FOSTAIR','RELVAR','INCRUSE',
    'ONBREZ','SEEBRI','ATROVENT','BEROTEC','BERODUAL','AEROLIN','CLENIL','MIFLASONA','MIFLONIDE','PULMICORT','BUSONID','FLIXOTIDE','ALVESCO','OXIS','FORADIL','SEREVENT','DUOVENT','COMBIVENT'];
  var RE_INAL_NOME = palavras(INALATORIOS);
  var RE_INAL_TEXTO = /BOMBINHA|SPRAY\s+ORAL|INALAT|AEROSSOL|AEROSOL|\bPUFFS?\b|\bJATOS?\b|NEBULIZ/;
  // mometasona só conta se o texto indicar via inalatória (pode ser nasal/tópica)
  var RE_MOMETASONA = /\bMOMETASONA\b/;
  var ESTATINAS = ['ROSUVASTATINA','SINVASTATINA','ATORVASTATINA','PRAVASTATINA','PITAVASTATINA','LOVASTATINA','FLUVASTATINA',
    'ROSUVA','SINVA','ATORVA','CRESTOR','LIPITOR','VIVACOR','ZOCOR','LIVALO'];
  var BENZOS = ['CLONAZEPAM','ALPRAZOLAM','DIAZEPAM','LORAZEPAM','BROMAZEPAM','MIDAZOLAM','FLUNITRAZEPAM','CLOXAZOLAM','CLOBAZAM','NITRAZEPAM',
    'RIVOTRIL','FRONTAL','LEXOTAN','VALIUM','LORAX','OLCADIL','URBANIL'];
  var RE_NOITE_NOME = palavras(ESTATINAS.concat(BENZOS));
  function ehInalatorio(t) {
    var u = String(t || '').toUpperCase();
    return RE_INAL_NOME.test(u) || RE_INAL_TEXTO.test(u);
  }
  function prefereNoite(nome) { return RE_NOITE_NOME.test(String(nome || '').toUpperCase()); }

  function tirar(t, m) { return (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
  function pad2(q) { return q < 10 ? '0' + q : String(q); }
  // quantidade: inteiro ou fração (1/2, ½); devolve número (inteiro) ou texto da fração
  function qtd(t) {
    t = String(t).replace(/\s+/g, '');
    if (t === '½') return '1/2'; if (t === '¼') return '1/4'; if (t === '¾') return '3/4';
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    if (/^(1\/2|1\/4|3\/4)$/.test(t)) return t;
    return null;
  }
  function posDeVezes(n, q) {
    if (n === 1) return [q, 0, 0];
    if (n === 2) return [q, 0, q];
    if (n === 3) return [q, q, q];
    if (n === 4) return [q, q, q, q];
    return null;
  }
  function temCodigoHifen(t) { return /\d(?:[.,]\d+)?\s*-\s*[\dX½¼¾]/i.test(t); }

  // Lê a posologia abreviada de uma linha. Devolve { resto, pos, periodo, q, forma } ou null.
  function lerAbreviada(t) {
    var m, q = null, forma = null, resto, unid;
    var QTD = '(\\d+\\s*\\/\\s*\\d+|\\d+|[½¼¾])';
    var reQ = new RegExp(QTD + '\\s*(' + RE_UN + ')\\b', 'i');
    // 1) QTD UNIDADE [1X] / PERÍODO   (1CP/DIA, 1 COMPRIMIDO 1X/SEMANA)
    m = new RegExp(QTD + '\\s*(' + RE_UN + ')\\s*(?:1\\s*X\\s*)?\\/\\s*' + RE_PER + '(?![A-ZÀ-Úa-zà-ú0-9])', 'i').exec(t);
    if (m) {
      q = qtd(m[1]); if (q == null) return null; forma = /^(?:C[ÁA]PSULAS?|CAPS?)$/i.test(m[2]) ? 'capsula' : null;
      return fim(tirar(t, m), m[3], q, 1, forma);
    }
    // 4b) N JATOS [N X] / PERÍODO ou N JATOS intervalo (2 JATOS 12/12H): guardado como jatos
    m = new RegExp('\\b(\\d+)\\s*(JATOS?|PUFFS?)(?:\\s*(\\d+)\\s*X)?\\s*(?:\\/\\s*' + RE_PER + ')?(?![A-ZÀ-Úa-zà-ú0-9])', 'i').exec(t);
    if (m && (m[3] || m[4])) {
      var qj = parseInt(m[1], 10), vz = m[3] ? parseInt(m[3], 10) : 1;
      return { resto: tirar(t, m), jatos: qj, vezes: vz, periodo: m[4] ? m[4].toUpperCase() : 'DIA', pos: null, q: qj, forma: null };
    }
    m = /\b(\d+)\s*(JATOS?|PUFFS?)\b/i.exec(t);
    var mi = /\b(\d{1,2})\s*\/\s*(\d{1,2})\s*H\b/i.exec(t);
    if (m && mi && mi[1] === mi[2]) {
      var nj = { 24: 1, 12: 2, 8: 3, 6: 4 }[parseInt(mi[1], 10)];
      if (nj) { var r0 = tirar(tirar(t, mi), m); return { resto: r0, jatos: parseInt(m[1], 10), vezes: nj, periodo: 'DIA', pos: null, q: parseInt(m[1], 10), forma: null }; }
    }
    // 4) intervalo: 12/12H, 8/8H, 6/6H
    m = /\b(\d{1,2})\s*\/\s*(\d{1,2})\s*H\b/i.exec(t);
    if (m && m[1] === m[2]) {
      var n = { 24: 1, 12: 2, 8: 3, 6: 4 }[parseInt(m[1], 10)];
      if (n) {
        resto = tirar(t, m);
        var mq = reQ.exec(resto);
        if (mq) { q = qtd(mq[1]); resto = tirar(resto, mq); if (q == null) return null; }
        return { resto: resto, pos: posDeVezes(n, q || 1), periodo: 'DIA', q: q || 1, forma: null };
      }
    }
    // 2) N X / PERÍODO   (1X/DIA, 2X/DIA)
    m = new RegExp('\\b(\\d+)\\s*X\\s*\\/\\s*' + RE_PER + '(?![A-ZÀ-Úa-zà-ú0-9])', 'i').exec(t);
    if (m) return fim(tirar(t, m), m[2], 1, parseInt(m[1], 10), null);
    // 3) /NOITE, /MANHÃ, /DIA colados à dose (10MG/NOITE): 1 unidade
    m = /\s*\/\s*(NOITE|MANH[ÃA]|DIA)(?![A-ZÀ-Úa-zà-ú0-9])/i.exec(t);
    if (m) return fim(tirar(t, m), m[1], 1, 1, null);
    // 5) N X no fim (2X = 2 vezes ao dia)
    m = /\s(\d+)\s*X$/i.exec(t);
    if (m && parseInt(m[1], 10) >= 1 && parseInt(m[1], 10) <= 4) {
      resto = tirar(t, m);
      var mq2 = reQ.exec(resto);
      var q2 = 1;
      if (mq2) { q2 = qtd(mq2[1]); resto = tirar(resto, mq2); if (q2 == null) return null; }
      return { resto: resto, pos: posDeVezes(parseInt(m[1], 10), q2), periodo: 'DIA', q: q2, forma: null };
    }
    // 6) t112: horário solto no fim, sem barra e sem "cp" (CLONAZEPAM 2MG NOITE, X 10MG MANHÃ, À NOITE, PELA MANHÃ, AO DEITAR, ALMOÇO)
    m = /\s(?:(?:ÀS|AS|À|A|PELA|PELO|AO|NO|NA|DE|APÓS|APOS)\s+(?:O\s+|A\s+)?)?(NOITE|MANH[ÃA]|DEITAR|DORMIR|ALMO[ÇC]O|JANTAR|TARDE)\s*$/i.exec(t);
    if (m) {
      var pre = m[1].toUpperCase();
      var hora = /^(NOITE|DEITAR|DORMIR|JANTAR)$/.test(pre) ? 'NOITE' : /^MANH/.test(pre) ? 'MANHÃ' : 'ALMOÇO';
      resto = t.slice(0, m.index).replace(/\s+/g, ' ').trim();
      var qq = 1;
      var mq3 = reQ.exec(resto);
      if (mq3) { qq = qtd(mq3[1]); resto = tirar(resto, mq3); if (qq == null) return null; }
      if (/[A-ZÀ-Ú]/i.test(resto)) {
        return { resto: resto, pos: hora === 'NOITE' ? [0, 0, qq] : hora === 'MANHÃ' ? [qq, 0, 0] : [0, qq, 0], periodo: hora, q: qq, forma: null };
      }
    }
    return null;
    function fim(resto0, per, qtd, vezes, forma0) {
      per = per.toUpperCase();
      var p = /^SEM/.test(per) ? 'SEMANA' : /^M[ÊE]S/.test(per) ? 'MÊS' : per.replace('MANHA', 'MANHÃ');
      if ((p === 'SEMANA' || p === 'MÊS') && (vezes !== 1 || typeof qtd !== 'number')) return null;
      var pos = p === 'DIA' ? posDeVezes(vezes, qtd) : p === 'NOITE' ? [0, 0, qtd] : p === 'MANHÃ' ? [qtd, 0, 0] : null;
      if ((p === 'DIA') && !pos) return null;
      return { resto: resto0, pos: pos, periodo: p, q: qtd, forma: forma0 };
    }
  }

  function itemSoNome(nome) {
    var r = T.transcrever(nome + ' 1-0-0', { sentido: 'codigo' });
    var it0 = r.itens && r.itens[0];
    if (!it0 || it0.status === 'nao-interpretado' || it0.regra === 'insulina') return null;
    return { original: nome, nome: it0.nome, status: 'ok', warnings: [], posologia: '', codigo: null, numerica: it0.nome, regra: it0.regra || 'geral', forma: 'comprimido', semPoso: true, livre: true };
  }

  // ---------- inalatórios ----------
  function vezesPalavra(n) { return n === 1 ? '1 VEZ' : n + ' VEZES'; }
  function numOu(x) { return typeof x === 'number' ? x : x; }
  // Devolve { frase, freq } ou null. frase sem o "INALAR "; freq = texto abreviado para a forma numérica.
  function posoInalatoria(a) {
    var intervalo = { 2: '12/12H', 3: '8/8H', 4: '6/6H' };
    if (a.jatos != null) {
      var j = a.jatos, v = a.vezes || 1, per = a.periodo || 'DIA';
      var jt = j + ' ' + (j > 1 ? 'JATOS' : 'JATO');
      if (/^SEM/.test(per)) return v === 1 ? { frase: jt + ' UMA VEZ POR SEMANA', freq: j + ' JATOS 1X/SEMANA' } : null;
      if (per === 'NOITE') return { frase: jt + ' À NOITE', freq: j + ' JATOS/NOITE' };
      if (per === 'MANHÃ' || per === 'MANHA') return { frase: jt + ' PELA MANHÃ', freq: j + ' JATOS/MANHÃ' };
      if (v === 1) return { frase: jt + ' 1 VEZ AO DIA', freq: j + ' JATOS 1X/DIA' };
      if (intervalo[v]) return { frase: jt + ' DE ' + intervalo[v], freq: j + ' JATOS ' + intervalo[v] };
      return null;
    }
    if (!a.pos) return null;
    var pos = a.pos, nz = pos.filter(function (x) { return x; });
    if (!nz.length) return null;
    var q = nz[0];
    if (a.periodo === 'NOITE') return { frase: vezesPalavra(1) + ' À NOITE', freq: '1X/NOITE' };
    if (a.periodo === 'MANHÃ') return { frase: vezesPalavra(1) + ' PELA MANHÃ', freq: '1X/MANHÃ' };
    if (nz.length === 1) {
      if (pos[0]) return { frase: '1 VEZ AO DIA', freq: '1X/DIA' };
      return { frase: '1 VEZ AO DIA', freq: '1X/DIA' };
    }
    if (iguaisN(nz)) {
      if (nz.length === 2 && pos.length === 3) return { frase: '2 VEZES AO DIA (DE 12/12H)', freq: '2X' };
      if (iguaisN(pos)) return { frase: nz.length + ' VEZES AO DIA (DE ' + intervalo[nz.length] + ')', freq: nz.length + 'X' };
    }
    return null;
    function iguaisN(arr) { return arr.length > 0 && arr.every(function (x) { return x === arr[0]; }); }
  }
  function itemInalatorio(t, nome0, a, numericaOriginal) {
    var pi = posoInalatoria(a);
    if (!pi) return null;
    var nome = nome0.replace(/\s+/g, ' ').trim();
    var num = (numericaOriginal != null ? numericaOriginal : t).replace(/\s+/g, ' ').trim();
    return { original: t, nome: nome, status: 'ok', warnings: [], codigo: null, regra: 'inalatorio', forma: 'inalatorio',
      inalatorio: true, numerica: num, posologia: 'INALAR ' + pi.frase, livre: true };
  }

  function interpretarLivre(t) {
    if (temCodigoHifen(t)) return null;
    var a = lerAbreviada(t);
    if (!a) {
      // inalatório sem posologia reconhecida mas com jatos? (ex.: "SPIRIVA 2 JATOS") — fica fiel ao texto
      return null;
    }
    if (!/[A-ZÀ-Ú]/i.test(a.resto)) return null;
    var nome0 = a.resto.replace(/\s+/g, ' ').trim();
    if (ehInalatorio(t)) return itemInalatorio(t, nome0, a, t);
    if (a.jatos != null) return null;
    if (a.periodo === 'SEMANA' || a.periodo === 'MÊS') {
      var pr = T.transcrever(nome0 + ' 1-0-0', { sentido: 'codigo' }), p0 = pr.itens && pr.itens[0];
      if (!p0 || p0.status === 'nao-interpretado' || p0.regra === 'insulina') return null;
      var cps = a.forma === 'capsula' ? 'CÁPSULA' : 'COMPRIMIDO', un = a.q > 1 ? cps + 'S' : cps;
      var sufixo = a.periodo === 'SEMANA' ? '1X/SEMANA' : '1X/MÊS';
      return { original: t, nome: p0.nome, status: 'ok', warnings: [], regra: p0.regra || 'geral', forma: a.forma === 'capsula' ? 'capsula' : 'comprimido', codigo: null,
        numerica: p0.nome + ' ' + a.q + ' ' + un + ' ' + sufixo,
        posologia: 'TOMAR ' + pad2(a.q) + ' ' + un + ' UMA VEZ POR ' + (a.periodo === 'SEMANA' ? 'SEMANA' : 'MÊS'), livre: true };
    }
    var pos = a.pos.slice();
    // 1X/DIA sem horário: PELA MANHÃ, exceto estatinas e benzodiazepínicos (À NOITE)
    if (a.periodo === 'DIA' && pos.length === 3 && pos[0] && !pos[1] && !pos[2] && prefereNoite(nome0)) pos = [0, 0, pos[0]];
    var cod = pos.join('-');
    var r = T.transcrever(nome0 + (a.forma === 'capsula' ? ' caps ' : ' ') + cod, { sentido: 'codigo' });
    var it = r.itens && r.itens[0];
    if (!it || it.status === 'nao-interpretado' || it.codigo == null) return null;
    it.livre = true;
    return it;
  }

  // código compacto sem hífen (101) só vale como último termo e logo depois de uma dose
  function compactoValido(t) {
    var tk = t.split(/\s+/), ult = tk[tk.length - 1], ant = tk[tk.length - 2] || '';
    if (!/^\d{2,4}$/.test(ult)) return false;
    return /^(?:MG|MCG|G|UI|ML|%)\.?$/i.test(ant) || /^\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)*(?:MG|MCG|G|UI|ML|%)$/i.test(ant);
  }

  // Interpreta uma linha digitada (sem travessão inicial). Devolve o item do Transcritor ou null.
  function interpretar(linha) {
    var t = String(linha || '').replace(/^\s*[-–—•*]\s*/, '').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    var up = t.toUpperCase();
    if (RE_CAB_LIVRE.test(up) || NAO_CONVERTER.test(up)) return null;
    var livre = interpretarLivre(up);
    if (livre) return livre;
    var r = T.transcrever(t, { sentido: 'codigo' });
    var it = r.itens && r.itens[0];
    if (!it || it.status === 'nao-interpretado') return null;
    if (it.codigo != null && !temCodigoHifen(up) && !compactoValido(up)) return null; // 7000 colado ao nome não é código
    var tem = it.codigo != null || it.numerica || it.regra === 'fixa' || it.regra === 'jejum';
    return tem ? it : null;
  }

  function chave(l) { return String(l == null ? '' : l).replace(/\s+/g, ' ').trim().toUpperCase(); }

  function linhaNum(it) {
    if (!it) return '';
    if (it.numerica) return it.numerica;
    return it.codigo ? (it.nome + ' ' + it.codigo) : (it.nome || '');
  }

  function memorizarUm(memoria, it, numerica, escrita) {
    if (!memoria || !it) return;
    numerica = numerica || linhaNum(it);
    escrita = escrita || bloco(it);
    var par = { numerica: numerica, escrita: escrita.slice(), item: it };
    if (numerica) memoria[chave(numerica)] = par;
    if (escrita && escrita.length) memoria[chave(escrita.join('\n'))] = par;
    return par;
  }

  function memorizar(memoria, itens, linhas) {
    (itens || []).forEach(function (it, i) { memorizarUm(memoria, it, linhas && linhas[i]); });
  }

  function itemMem(memoria, l) {
    var v = memoria && memoria[chave(l)];
    if (!v) return null;
    if (v.item) return v.item;
    if (v.codigo != null) return v;
    return null;
  }

  function ehLinhaNumerica(linhas, i, memoria) {
    var l = linhas[i];
    if (vazia(l) || RE_CAB.test(l.trim()) || ehPoso(l)) return null;
    if (/^\s*[-–—•*]/.test(l) && ehPoso(proxNaoVazia(linhas, i))) return null; // nome de um bloco já escrito
    var lembrado = itemMem(memoria, l);
    if (lembrado && lembrado.semPoso && /^\s*[-–—•*]/.test(l)) return null; // "-AAS 100MG" já escrito
    if (lembrado && (lembrado.codigo != null || lembrado.numerica || lembrado.regra === 'fixa' || lembrado.regra === 'jejum')) return lembrado;
    return interpretar(l);
  }

  function limparCab(linhas) {
    return linhas.filter(function (l) { return !RE_CAB_LIVRE.test(String(l).trim()); });
  }

  // Itens por linha: num[i] = linha numérica (inclui "NOME DOSE" sem posologia no meio de uma lista numérica);
  // esc[i] = "-NOME DOSE" sem posologia no meio de uma lista já escrita.
  function classificar(linhas, memoria) {
    var num = [], esc = [], i, ini = 0;
    for (i = 0; i < linhas.length; i++) { num[i] = ehLinhaNumerica(linhas, i, memoria); esc[i] = null; }
    function secao(a, b) {
      var nNum = 0, nEsc = 0, k;
      for (k = a; k < b; k++) { if (num[k]) nNum++; else if (blocoEscritoEm(linhas, k)) nEsc++; }
      for (k = a; k < b; k++) {
        if (num[k]) continue;
        var l = linhas[k];
        if (vazia(l) || RE_CAB.test(l.trim()) || RE_NOME.test(l.trim()) || ehPoso(l) || blocoEscritoEm(linhas, k)) continue;
        var dash = /^\s*[-–—•*]/.test(l), nome = l.replace(/^\s*[-–—•*]\s*/, '').replace(/\s+/g, ' ').trim().toUpperCase();
        if (dash) {
          var m = itemMem(memoria, l);
          if (m && m.semPoso) { esc[k] = m; continue; }
        }
        if (!RE_SO_NOME.test(nome) || NAO_CONVERTER.test(nome)) continue;
        if (!dash && nNum > 0) num[k] = itemSoNome(nome);
        else if (dash && nEsc > 0 && nNum === 0) esc[k] = itemSoNome(nome);
      }
    }
    for (i = 0; i < linhas.length; i++) {
      if (RE_CAB.test(String(linhas[i]).trim())) { secao(ini, i); ini = i + 1; }
    }
    secao(ini, linhas.length);
    return { num: num, esc: esc };
  }

  function bloco(it) {
    if (it.semPoso) return ['-' + it.nome]; // sem posologia no texto: só nome e dose, sem inventar
    return ['-' + (it.nome || String(it.original || '').toUpperCase()), it.posologia || '(REVISAR POSOLOGIA)'];
  }

  function conteudoAposCab(out) {
    var k = out.length - 1;
    while (k >= 0 && (vazia(out[k]) || RE_NOME.test(String(out[k]).trim()))) k--;
    return !(k >= 0 && RE_CAB.test(String(out[k]).trim()));
  }

  // Converte as linhas numéricas da folha (sem a data). Linhas já escritas não mudam.
  function converter(par, memoria) {
    var linhas = limparCab((par || []).map(function (l) { return String(l == null ? '' : l); }));
    var ini = (linhas.length && RE_NOME.test(linhas[0].trim())) ? 1 : 0;
    var out = linhas.slice(0, ini), insulinas = [], n = 0, precisaBranco = false, i;
    var temCab = false, cls = classificar(linhas, memoria);
    // seção corrente na forma escrita: 'oral' | 'inal' | 'outra' (cabeçalho de outra via) | null
    var secaoAtual = null, ultimoCabEscrito = null;
    function trocarSecao(nova) {
      if (secaoAtual === nova) return;
      while (out.length && vazia(out[out.length - 1])) out.pop();
      // cabeçalho da folha ainda vazio (ex.: "USO ORAL CONTÍNUO:" antes de um inalatório): troca pelo da seção certa
      if (out.length && nova === 'inal' && RE_CAB.test(String(out[out.length - 1]).trim()) && /^USO\s+ORAL/i.test(String(out[out.length - 1]).trim()) && !conteudoAposCab(out)) {
        out[out.length - 1] = HEAD_INAL;
        out.push('');
        secaoAtual = nova;
        return;
      }
      if (out.length) out.push('');
      out.push(nova === 'inal' ? HEAD_INAL : HEAD_ORAL, '');
      secaoAtual = nova;
    }
    function escritoAntes(i) {
      for (var k = ini; k < i; k++) if (blocoEscritoEm(linhas, k)) return true;
      return false;
    }
    for (i = ini; i < linhas.length; i++) {
      var l = linhas[i], it = cls.num[i];
      if (RE_CAB.test(l.trim())) {
        temCab = true;
        ultimoCabEscrito = l.trim();
        secaoAtual = /^USO\s+INALAT/i.test(l.trim()) ? 'inal' : /^USO\s+ORAL/i.test(l.trim()) ? 'oral' : 'outra';
      }
      if (!it) {
        if (!vazia(l) && secaoAtual === 'inal' && !RE_CAB.test(l.trim())) trocarSecao('oral');
        if (!vazia(l) && precisaBranco && out.length && !vazia(out[out.length - 1])) out.push('');
        if (!vazia(l)) precisaBranco = false;
        out.push(l);
        continue;
      }
      n++;
      memorizarUm(memoria, it, l);
      memorizarUm(memoria, it, linhaNum(it));
      if (it.regra === 'insulina') { insulinas.push(it); continue; }
      if (it.inalatorio) trocarSecao('inal');
      else if ((!temCab && !escritoAntes(i)) || secaoAtual === 'inal') { trocarSecao('oral'); temCab = true; }
      else if (!temCab) { temCab = true; secaoAtual = 'oral'; } // t112: folha já escrita sem cabeçalho (blocos "-NOME / TOMAR ...") não ganha cabeçalho no meio
      if (out.length && !vazia(out[out.length - 1])) out.push('');
      bloco(it).forEach(function (x) { out.push(x); });
      precisaBranco = true;
    }
    if (insulinas.length) {
      var iSub = -1, k;
      for (k = 0; k < out.length; k++) if (RE_CAB_SUB.test(out[k].trim())) { iSub = k; break; }
      var blocos = [];
      insulinas.forEach(function (it, j) {
        if (j) blocos.push('');
        bloco(it).forEach(function (x) { blocos.push(x); });
      });
      if (iSub < 0) {
        while (out.length && vazia(out[out.length - 1])) out.pop();
        if (out.length) out.push('');
        out.push(HEAD_SUB, '');
        blocos.forEach(function (x) { out.push(x); });
      } else {
        var fim = out.length;
        for (k = iSub + 1; k < out.length; k++) if (RE_CAB.test(out[k].trim())) { fim = k; break; }
        var antes = out.slice(0, fim), depois = out.slice(fim);
        while (antes.length && vazia(antes[antes.length - 1])) antes.pop();
        antes.push('');
        blocos.forEach(function (x) { antes.push(x); });
        if (depois.length) { antes.push(''); }
        out = antes.concat(depois);
      }
    }
    while (out.length && vazia(out[out.length - 1])) out.pop();
    return { linhas: out, convertidas: n };
  }

  // Quantas linhas de um texto colado são numéricas (para decidir a conversão automática ao colar).
  function contar(texto) {
    var lin = limparCab(String(texto || '').replace(/\r\n?/g, '\n').split('\n')), n = 0, i, cls = classificar(lin);
    for (i = 0; i < lin.length; i++) if (cls.num[i]) n++;
    return n;
  }

  // Texto copiado do sistema de prescrição (Uso contínuo, | Oral |, Período, Recomendações...):
  // devolve as linhas numéricas padrão (NOME DOSE 0-0-1) e os itens, para lembrar a forma escrita.
  // t109 no texto do sistema: "1 vez ao dia" sem horário = PELA MANHÃ, exceto estatinas e benzodiazepínicos (À NOITE);
  // horário explícito prevalece. Inalatórios: forma numérica fiel ao texto, escrita "INALAR ...".
  function foldSimples(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function ajustarSistema(itens, texto) {
    (itens || []).forEach(function (it) {
      if (!it || /^USO\s+CONT/i.test(String(it.nome || ''))) return;
      var bruto = String(it.original || '');
      var f = foldSimples(bruto);
      var viaInal = /\|\s*inalat/.test(f) || /\binalatoria\b/.test(f);
      var inal = viaInal || RE_INAL_NOME.test(bruto.toUpperCase()) || /\bBOMBINHA\b|SPRAY\s+ORAL|AEROSSOL|\bPUFFS?\b|NEBULIZ/.test(bruto.toUpperCase());
      // linhas de posologia do sistema (com "|" ou começando por quantidade)
      var posos = bruto.split('\n').slice(1).filter(function (l) { return l.indexOf('|') !== -1; });
      var fp = foldSimples(posos.join(' '));
      if (inal) {
        var nomeI = String(it.nome || '').trim();
        var qtd = null, mj = /(\d+)\s*(?:jatos?|puffs?)/.exec(fp);
        if (mj) qtd = parseInt(mj[1], 10);
        var vezes = null, mv = /\b(\d+|uma|duas|tres)\s*(?:x|vez|vezes)\s*(?:ao|por|\/)\s*dia/.exec(fp);
        if (mv) vezes = { uma: 1, duas: 2, tres: 3 }[mv[1]] || parseInt(mv[1], 10);
        var interv = null, mint = /(?:a cada\s*|(\d+)\s*\/\s*\d+\s*h)/.exec(fp);
        var miv = /(\d+)\s*\/\s*\1\s*h/.exec(fp);
        if (miv) interv = { 24: 1, 12: 2, 8: 3, 6: 4 }[parseInt(miv[1], 10)] || null;
        var n = interv || vezes;
        var frase = null, freq = null;
        if (n) {
          var intervalo = { 2: '12/12H', 3: '8/8H', 4: '6/6H' };
          if (qtd != null) {
            var jt = qtd + ' ' + (qtd > 1 ? 'JATOS' : 'JATO');
            if (n === 1) { frase = jt + ' 1 VEZ AO DIA'; freq = qtd + ' JATOS 1X/DIA'; }
            else if (intervalo[n]) { frase = jt + ' DE ' + intervalo[n]; freq = qtd + ' JATOS ' + intervalo[n]; }
          } else {
            if (n === 1) { frase = '1 VEZ AO DIA'; freq = '1X/DIA'; }
            else if (n === 2) { frase = '2 VEZES AO DIA (DE 12/12H)'; freq = '2X'; }
            else if (intervalo[n]) { frase = n + ' VEZES AO DIA (DE ' + intervalo[n] + ')'; freq = n + 'X'; }
          }
        }
        if (frase) {
          it.inalatorio = true; it.regra = 'inalatorio';
          it.posologia = 'INALAR ' + frase;
          it.numerica = nomeI + ' ' + freq;
          it.codigo = null;
          it.status = 'ok';
          it.warnings = [];
        }
        return;
      }
      if (it.codigo !== '1-0-0' || !prefereNoite(it.nome)) return;
      var umaVez = /\b(?:1|uma)\s*(?:x|vez)\s*(?:ao|por|\/)\s*dia\b|\bdiariamente\b/.test(fp);
      var explicito = /manha|almoco|tarde|noite|jantar|deitar|jejum|cafe|refeic|cedo|dormir/.test(fp) || /manha|almoco|tarde|noite|jantar|deitar|jejum|refeic/.test(foldSimples((it.recomendacoes || []).join(' ')));
      if (umaVez && !explicito) {
        it.codigo = '0-0-1';
        if (it.numerica) it.numerica = it.numerica.replace(/1-0-0$/, '0-0-1');
        it.posologia = String(it.posologia || '').replace(/PELA MANHÃ/g, 'À NOITE');
        it.noitePreferida = true;
      }
    });
  }

  function sistema(texto) {
    if (!T.ehSistema || !T.ehSistema(texto)) return null;
    var r = T.transcrever(texto, { sentido: 'sistema', forma: 'numerica' });
    if (!r.itens.length) return null;
    ajustarSistema(r.itens, texto);
    var linhas = r.itens.map(function (it) {
      if (it.numerica) return it.numerica;
      var nome = it.nome || String(it.original || '').toUpperCase();
      return it.codigo ? nome + ' ' + it.codigo : nome + ' (REVISAR POSOLOGIA)';
    });
    return { linhas: linhas, itens: r.itens };
  }

  function contarEscritos(linhas) {
    var n = 0, i;
    for (i = 0; i < linhas.length; i++) {
      if (vazia(linhas[i]) || RE_CAB.test(linhas[i].trim()) || RE_NOME.test(linhas[i].trim()) || ehPoso(linhas[i])) continue;
      if (ehPoso(proxNaoVazia(linhas, i))) n++;
    }
    return n;
  }

  // t115: direção do botão escrito/numérico pela MAIORIA dos blocos de medicamento.
  // Cada bloco conta uma vez: bloco já escrito ("-NOME" + "TOMAR ...", com ou sem linhas em branco),
  // linha numérica (NOME DOSE 1-0-1, abreviações, horário solto como "CLONAZEPAM 2MG NOITE")
  // ou item só com nome e dose. Cabeçalhos, NOME: e textos soltos não contam.
  // Maioria escrita → estado 'escrita' (o botão converte tudo para numérico).
  // Maioria numérica → estado 'numerica' (o botão converte tudo para escrito).
  // Empate → 'numerica': converte para escrito, como antes, porque a forma escrita é a que vai para a receita.
  function contarFormas(linhas, memoria) {
    var cls = classificar(linhas, memoria), num = 0, esc = 0, i = 0;
    while (i < linhas.length) {
      var l = linhas[i];
      if (vazia(l) || RE_CAB.test(l.trim()) || RE_NOME.test(l.trim())) { i++; continue; }
      var bl = blocoEscritoEm(linhas, i);
      if (bl) { esc++; i = bl.fim + 1; continue; }
      if (cls.esc[i]) { esc++; i++; continue; }
      if (cls.num[i]) { num++; i++; continue; }
      i++;
    }
    return { num: num, esc: esc };
  }

  function estado(par) {
    var lin = limparCab((par || []).map(function (l) { return String(l == null ? '' : l); }));
    var c = contarFormas(lin);
    if (!c.num && !c.esc) return 'vazia';
    if (c.esc > c.num) return 'escrita';
    return 'numerica';
  }

  function blocoEscritoEm(linhas, i) {
    var l = linhas[i];
    if (vazia(l) || RE_CAB.test(l.trim()) || RE_NOME.test(l.trim()) || ehPoso(l)) return null;
    if (!ehPoso(proxNaoVazia(linhas, i))) return null;
    var j = i + 1;
    while (j < linhas.length && vazia(linhas[j])) j++;
    if (j >= linhas.length) return null;
    return { nome: l, poso: linhas[j], fim: j };
  }

  function reverso(nome, poso, memoria) {
    var v = memoria && (memoria[chave(nome + '\n' + poso)] || memoria[chave(nome)]);
    if (v && v.numerica) return v;
    // inalatório escrito ("INALAR ..."): volta para a linha numérica original quando lembrada; senão reconstrói a abreviação
    var mi = /^\s*INALAR\s+(.+?)\s*$/i.exec(String(poso || ''));
    if (mi) {
      var nmi = String(nome || '').replace(/^\s*[-–—•*]\s*/, '').replace(/\s+/g, ' ').trim();
      var fr = mi[1].toUpperCase(), freq = null, mj;
      if ((mj = /^(\d+)\s+(JATOS?)\s+DE\s+(\d+\/\d+H)$/.exec(fr))) freq = mj[1] + ' JATOS ' + mj[3];
      else if ((mj = /^(\d+)\s+(JATOS?)\s+(\d+)\s+VEZ(?:ES)?\s+AO\s+DIA$/.exec(fr))) freq = mj[1] + ' JATOS ' + mj[3] + 'X/DIA';
      else if (/^1\s+VEZ\s+AO\s+DIA$/.test(fr)) freq = '1X/DIA';
      else if ((mj = /^(\d+)\s+VEZES\s+AO\s+DIA\s+\(DE\s+(\d+\/\d+H)\)$/.exec(fr))) freq = mj[1] + 'X';
      else if ((mj = /^1\s+VEZ\s+(À NOITE|PELA MANHÃ)$/.exec(fr))) freq = mj[1] === 'À NOITE' ? '1X/NOITE' : '1X/MANHÃ';
      var nuI = nmi + (freq ? ' ' + freq : '');
      return { numerica: nuI, escrita: [nome, poso], item: { nome: nmi, numerica: nuI, posologia: poso, codigo: null, regra: 'inalatorio', inalatorio: true, livre: true } };
    }
    // UMA VEZ POR SEMANA / MÊS (padrão do t89): volta para "NOME 1 COMPRIMIDO 1X/SEMANA"
    var mp = /^\s*TOMAR\s+(\d+)\s+(COMPRIMIDOS?|C[ÁA]PSULAS?)\s+UMA\s+VEZ\s+POR\s+(SEMANA|M[ÊE]S)\s*$/i.exec(String(poso || ''));
    if (mp) {
      var qn = parseInt(mp[1], 10), nm = String(nome || '').replace(/^\s*[-–—•*]\s*/, '').replace(/\s+/g, ' ').trim();
      var unp = /^C/i.test(mp[2]) && /^C[ÁA]/i.test(mp[2]) ? (qn > 1 ? 'CÁPSULAS' : 'CÁPSULA') : (qn > 1 ? 'COMPRIMIDOS' : 'COMPRIMIDO');
      var nu = nm + ' ' + qn + ' ' + unp + ' ' + (/^SEM/i.test(mp[3]) ? '1X/SEMANA' : '1X/MÊS');
      return { numerica: nu, escrita: [nome, poso], item: { nome: nm, numerica: nu, posologia: poso, codigo: null, regra: 'geral', livre: true } };
    }
    var texto = String(nome || '').replace(/^\s*[-–—•*]\s*/, '') + '\n' + poso;
    var r = T.transcrever(texto, { sentido: 'texto' });
    var it = r.itens && r.itens[0];
    if (it && (it.codigo || it.numerica)) {
      var par = { numerica: linhaNum(it), escrita: [nome, poso], item: it };
      if (memoria) memorizarUm(memoria, it, par.numerica, par.escrita);
      return par;
    }
    return null;
  }

  // Converte blocos escritos de volta à forma numérica (NOME DOSE 0-0-1), na ordem original.
  // Usa o par guardado quando houver (para não perder EM JEJUM); senão, a lógica reversa do Transcritor.
  function paraNumerica(par, memoria) {
    var linhas = limparCab((par || []).map(function (l) { return String(l == null ? '' : l); }));
    var ini = (linhas.length && RE_NOME.test(linhas[0].trim())) ? 1 : 0;
    var pref = linhas.slice(0, ini), seq = [], n = 0, i = ini, cls = classificar(linhas, memoria);
    while (i < linhas.length) {
      var l = linhas[i];
      if (vazia(l) || RE_CAB.test(l.trim())) { i++; continue; }
      var bl = blocoEscritoEm(linhas, i);
      if (bl) {
        var parM = reverso(bl.nome, bl.poso, memoria);
        if (parM && parM.numerica) {
          n++;
          seq.push({ med: true, ins: !!(parM.item && parM.item.regra === 'insulina'), txt: parM.numerica });
        } else {
          seq.push({ rest: [bl.nome, bl.poso] });
        }
        i = bl.fim + 1;
        continue;
      }
      if (cls.esc[i]) { n++; seq.push({ med: true, ins: false, txt: cls.esc[i].numerica }); i++; continue; }
      var itN = cls.num[i];
      if (itN) {
        var linN = linhaNum(itN) || l;
        var guard = memoria && memoria[chave(l)];
        if (guard && guard.numerica) linN = guard.numerica;
        seq.push({ med: true, ins: itN.regra === 'insulina', txt: linN });
        i++;
        continue;
      }
      seq.push({ rest: [l] });
      i++;
    }
    var out = pref.slice(), k, ultimo = -1;
    while (out.length && vazia(out[out.length - 1])) out.pop();
    for (k = 0; k < seq.length; k++) if (seq[k].med && !seq[k].ins) ultimo = k;
    var temMed = seq.some(function (e) { return e.med; });
    if (temMed) {
      if (out.length) out.push('');
      out.push(HEAD_ORAL);
      // itens orais e textos soltos entre eles, na ordem original
      for (k = 0; k <= ultimo; k++) {
        if (seq[k].med && seq[k].ins) continue;
        if (seq[k].med) out.push(seq[k].txt); else seq[k].rest.forEach(function (x) { out.push(x); });
      }
      seq.forEach(function (e) { if (e.med && e.ins) out.push(e.txt); });
    }
    var trailing = [];
    for (k = temMed ? ultimo + 1 : 0; k < seq.length; k++) if (!seq[k].med) trailing = trailing.concat(seq[k].rest);
    if (trailing.length) {
      if (out.length && !vazia(out[out.length - 1])) out.push('');
      trailing.forEach(function (x) { out.push(x); });
    }
    while (out.length && vazia(out[out.length - 1])) out.pop();
    return { linhas: out, convertidas: n };
  }

  function alternar(par, memoria) {
    var est = estado(par);
    if (est === 'numerica') {
      var r = converter(par, memoria);
      r.estado = 'numerica';
      r.destino = 'escrita';
      return r;
    }
    if (est === 'escrita') {
      var r2 = paraNumerica(par, memoria);
      r2.estado = 'escrita';
      r2.destino = 'numerica';
      return r2;
    }
    return { linhas: (par || []).slice(), convertidas: 0, estado: 'vazia' };
  }

  var api = { converter: converter, paraNumerica: paraNumerica, alternar: alternar, estado: estado, contarFormas: contarFormas, contar: contar, interpretar: interpretar, sistema: sistema, memorizar: memorizar, chave: chave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ReceituarioNumerica = api;
})(typeof window !== 'undefined' ? window : globalThis);
