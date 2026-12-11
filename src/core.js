/* Receituário — núcleo (sem DOM). Roda no navegador e no Node (testes). */
(function (root) {
  'use strict';
  var CPA_TITULO = '\u0001'; // marca de linha centralizada e sublinhada (Controle de PA)
  var FMT_TIT = '\u0001';     // Controle de PA: título centralizado e sublinhado
  var FMT_CENTRO = '\u0002';  // centralizado (RISCO CIRÚRGICO)
  var FMT_SUB = '\u0003';     // sublinhado (cabeçalhos das colunas do Controle de PA)
  var FMT_DEST = '\u0004';    // amarelo (linhas destacadas do risco cirúrgico)
  var FMT_QDATA = '\u0005';   // quebra de página antes da linha (data sozinha na página seguinte, como no modelo)
  var RE_FMT = /[\u0001-\u0004]/g;
  var FMT_DATAR = '\uE008';  // espaço de 72 pt antes da data, como no receituário (prescrições padrão)
  var FMT_RISCO = '\uE007';   // parágrafos do corpo do risco cirúrgico: entrelinha 1,15 e 5 pt depois (como o modelo)
  var MARCA_DATA_CORPO = '\u0006'; // marca antiga da linha de data (não usada desde t124)

  function dataExtenso(d) {
    d = d || new Date();
    var meses = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    return d.getDate() + ' de ' + meses[d.getMonth()] + ' de ' + d.getFullYear();
  }

  // Prescrições padrão (modelos do Marcell). Espaçamento do receituário (8 pt depois de cada linha).
  // t124: sem linha de cidade/data.
  // t124: Prescrições padrão sem a linha "CONGONHAL, data" e sem as linhas em branco que a empurravam para baixo.
  function corpoPrescricao(linhas) { var l = linhas.slice(); while (l.length && l[l.length - 1] === '') l.pop(); return l; }
  var MED_ORAL = [
    { id: 'colecalciferol', nome: 'Colecalciferol 7000 UI', inicio: '-COLECALCIFEROL' },
    { id: 'mecobalamina', nome: 'Mecobalamina 1000 mcg', inicio: '-MECOBALAMINA' },
    { id: 'magnen', nome: 'Magnen B6', inicio: '-MAGNEN B6' }
  ];
  var PRESCRICOES = [
    { id: 'noripurum', nome: 'Noripurum', cab: '', fixo: '', hd: false, hdPadrao: '', semData: true, dataNoCorpo: true, corpo: corpoPrescricao([
      'USO ENDOVENOSO:',
      '-NORIPURUM OU FERROPURUM 1AMP + SF0,9% 100ML',
      'APLICAR 1 DOSE POR SEMANA POR 4 SEMANAS',
      '', '', '', '', '', '', ''
    ]) },
    { id: 'b12-injetavel', nome: 'Vitamina B12 injetável', cab: '', fixo: '', hd: false, hdPadrao: '', semData: true, dataNoCorpo: true, corpo: corpoPrescricao([
      'USO INTRAMUSCULAR:',
      '',
      '-BEDOZE  5MG/ML',
      'APLICAR 1 AMPOLA POR SEMANA POR 6 SEMANAS',
      'EM SEGUIDA APLICAR 1 AMPOLA, UMA VEZ POR MÊS, CONTÍNUO',
      '', '', '', ''
    ]) },
    { id: 'vitd-b12-mg', nome: 'Vitamina D + B12 + Magnésio', cab: '', fixo: '', hd: false, hdPadrao: '', semData: true, dataNoCorpo: true, medicamentos: MED_ORAL, corpo: corpoPrescricao([
      '-COLECALCIFEROL 7000 UI',
      'TOMAR 01 COMPRIMIDO POR SEMANA, POR 3 MESES',
      '',
      '-MECOBALAMINA 1000 MCG',
      'TOMAR 01 COMPRIMIDO EM JEJUM, SUBLINGUAL AO DIA POR 3 MESES',
      '',
      '-MAGNEN B6',
      'TOMAR 02 COMPRIMIDOS AO DIA POR 1 MÊS',
      '', '', '', ''
    ]) }
  ];

  // Risco cirúrgico (modelos do Marcell). Blocos de escores: linhas separadas por quebras de linha,
  // como no original. No original a data caía sozinha no topo da página 3.
  function corpoRisco(fem) {
    var enc = fem ? 'ENCAMINHADA' : 'ENCAMINHADO';
    var beg = fem ? 'BEG, CORADA, HIDRATADA, ANICTÉRICA, ACIANÓTICA' : 'BEG, CORADO, HIDRATADO, ANICTÉRICO, ACIANÓTICO';
    var escores = [
      'ESCORE DE RISCO CARDIOVASCULAR:',
      '',
      'ESCORE DE LEE:',
      'CORONARIOPATIA',
      'AVC PRÉVIO',
      'INSUFICIÊNCIA CARDÍACA',
      'DM INSULINO-DEPENDENTE',
      'CR > 2 MG/DL',
      'CIRURGIA INTRAPERITONEAL, INTRATORÁCICA OU VASCULAR SUPRAINGUINAL',
      '',
      'ESCORE DE LEE 0-1: BAIXO RISCO CARDIOVASCULAR',
      'ESCORE AUB-HAS2 0-1: BAIXO RISCO CARDIOVASCULAR',
      '',
      'ESCORE DE LEE 2: MODERADO RISCO CARDIOVASCULAR',
      'ESCORE DE LEE >2: ALTO RISCO CARDIOVASCULAR',
      '',
      'ESCORE AUB-HAS2:',
      'IDADE ≥ 75 ANOS: 1 PONTO',
      'HB < 12: 1 PONTO',
      'CARDIOPATIA (CORONARIOPATIA, IC, FA, DOENÇA VALVAR MODERADA/SEVERA): 1 PONTO',
      'ANGINA OU DISPNEIA: 1 PONTO',
      'CIRURGIA VASCULAR: 1 PONTO',
      'CIRURGIA DE URGÊNCIA: 1 PONTO',
      '',
      'ESCORE AUB-HAS2 2-3: RISCO CARDIOVASCULAR INTERMEDIÁRIO (AVALIAR BNP, TROPONINA, TESTE DE ESTRESSE, ECOTT)',
      'ESCORE AUB-HAS2 >3: RISCO CARDIOVASCULAR ELEVADO',
      '',
      'IMPRESSÕES E RECOMENDAÇÕES:',
      'PACIENTE EM BOM ESTADO GERAL, SEM CONTRAINDICAÇÕES AO PROCEDIMENTO CIRÚRGICO.',
      'MANTER MEDICAÇÕES DE USO CONTÍNUO',
      'EVITAR HIPERIDRATAÇÃO',
      'EVITAR MEDICAÇÕES NEFROTÓXICAS',
      '',
      FMT_DEST + 'PÓS-OPERATÓRIO EM UTI COM DOSAGEM DE TROPONINA E REALIZAÇÃO DE ECG PRÉ OPERATÓRIOS E DIARIAMENTE ATÉ 3º PO',
      FMT_DEST + 'PROFILAXIA PARA ENDOCARDITE'
    ];
    var p = [
      FMT_CENTRO + FMT_RISCO + 'RISCO CIRÚRGICO',
      FMT_RISCO + '',
      FMT_RISCO + 'PROCEDIMENTO PROPOSTO: ',
      FMT_RISCO + '',
      FMT_RISCO + '',
      FMT_RISCO + 'HISTÓRIA ATUAL: PACIENTE SEM SINTOMAS CARDIOVASCULARES: NEGA DOR TORÁCICA, NEGA DISPNEIA, NEGA PALPITAÇÕES. ' + enc + ' PARA AVALIAÇÃO DE RISCO CARDIOVASCULAR PERIOPERATÓRIO.',
      FMT_RISCO + 'CAPACIDADE FUNCIONAL REFERIDA MAIOR QUE 5 MET.',
      FMT_RISCO + '',
      FMT_RISCO + 'ANTECEDENTES PESSOAIS:',
      FMT_RISCO + '',
      FMT_RISCO + 'NEGA TABAGISMO',
      FMT_RISCO + 'NEGA ETILISMO',
      FMT_RISCO + 'NEGA ALERGIAS',
      FMT_RISCO + '',
      FMT_RISCO + 'CIRURGIAS PRÉVIAS:',
      FMT_RISCO + '',
      FMT_RISCO + 'MEDICAMENTOS DE USO CONTÍNUO: SEM',
      FMT_RISCO + '',
      FMT_RISCO + 'EXAMES COMPLEMENTARES:',
      FMT_RISCO + 'ECG (): SINUSAL, SÂQRS: GRAUS, INTERVALO PR E QR DENTRO DA NORMALIDADE, FC: BPM',
      FMT_RISCO + 'RX DE TÓRAX (): TRANSPARÊNCIA PULMONAR NORMAL. ÁREA CARDÍACA NORMAL. MEDIASTINO CENTRADO, SEM ALARGAMENTOS',
      FMT_RISCO + 'LABS (): ',
      FMT_RISCO + '',
      FMT_RISCO + 'EXAME FÍSICO:',
      FMT_RISCO + 'SINAIS VITAIS:',
      FMT_RISCO + 'PA: mmHg ; FC: bpm; SAT: % AA',
      FMT_RISCO + beg,
      FMT_RISCO + 'AR: MVF, SEM RA',
      FMT_RISCO + 'ACV: RCR, 2T, SEM SOPROS',
      FMT_RISCO + 'EXT: SEM EDEMAS, PANTURRILHAS LIVRES',
      FMT_RISCO + ''
    ];
    p = p.concat(escores);
    // t129: linha de assinatura "______" retirada
    // t124: linha "CONGONHAL, data" removida (a linha de assinatura "______" fica)
    return p;
  }
  var RISCOS = [
    { id: 'risco-cirurgico-f', nome: 'Risco cirúrgico (feminino)', cab: '', fixo: '', hd: false, hdPadrao: '', dataNoCorpo: true, corpo: corpoRisco(true) },
    { id: 'risco-cirurgico-m', nome: 'Risco cirúrgico (masculino)', cab: '', fixo: '', hd: false, hdPadrao: '', dataNoCorpo: true, corpo: corpoRisco(false) }
  ];
  var TIPOS = [
    { id: 'conversao', nome: 'Conversão', cab: '', fixo: '', hd: false, hdPadrao: '', semNome: true, semData: true, corpo: [] },
    { id: 'receita', nome: 'Receita (uso contínuo)', cab: '', fixo: '', hd: false, hdPadrao: '' },
    { id: 'polissonografia', nome: 'Polissonografia', cab: '', fixo: 'POLISSONOGRAFIA', hd: true, hdPadrao: 'SAOS' },
    { id: 'mapa', nome: 'MAPA', cab: '', fixo: 'MAPA', hd: true, hdPadrao: 'HAS' },
    { id: 'holter', nome: 'Holter 24h', cab: '', fixo: 'HOLTER 24H', hd: true, hdPadrao: 'ARRITMIA?' },
    { id: 'eco', nome: 'Ecocardiograma transtorácico', cab: '', fixo: 'ECOCARDIOGRAMA TRANSTORÁCICO', hd: true, hdPadrao: 'ROTINA - HAS' },
    { id: 'carotidas', nome: 'USG Doppler de carótidas e vertebrais', cab: '', fixo: 'USG DOPPLER DE CARÓTIDAS E VERTEBRAIS', hd: true, hdPadrao: 'ATEROMATOSE?' },
    { id: 'ergometrico', nome: 'Teste ergométrico', cab: '', fixo: 'TESTE ERGOMÉTRICO', hd: true, hdPadrao: 'DOR ATÍPICA' },
    { id: 'mmii', nome: 'USG Doppler de MMII', cab: '', fixo: 'USG DOPPLER VENOSO DE MEMBROS INFERIORES', hd: true, hdPadrao: 'INSUFICIÊNCIA VENOSA PERIFÉRICA?' },
    // t98: conteúdo padrão será enviado depois pelo Marcell — só o título, corpo editável vazio.
    // t100: modelo "Controle de Pressão Arterial" — título centralizado e sublinhado, colunas
    // DATA | HORÁRIO | PRESSÃO ARTERIAL (sublinhadas, separadas por tabulações padrão de 709 twips),
    // seguidas de linhas vazias para preencher. Sem SOLICITO nem HD. Sem data (como o modelo).
    { id: 'controle-de-pa', nome: 'Controle de PA', cab: '', fixo: '', hd: false, hdPadrao: '', semData: true, corpo: [
      '',
      CPA_TITULO + 'CONTROLE DE PRESSÃO ARTERIAL',
      '', '', '',
      FMT_SUB + 'DATA' + '\t\t\t\t\t\t' + 'HORÁRIO' + '\t\t\t ' + 'PRESSÃO ARTERIAL',
      '', '', '', '', '', '', ''
    ] },
    { id: 'abdome', nome: 'USG de abdome total', cab: '', fixo: 'USG DE ABDOME TOTAL', hd: true, hdPadrao: 'ESTEATOSE HEPÁTICA? ATEROMATOSE?' },
    { id: 'labs', nome: 'Exames laboratoriais', cab: '', fixo: '', hd: false, hdPadrao: '', corpo: [
      'HEMOGRAMA COMPLETO',
      'UREIA, CREATININA',
      'SÓDIO, POTÁSSIO',
      'TSH, T4 LIVRE',
      'GLICEMIA DE JEJUM, HB GLICADA',
      'ÁCIDO ÚRICO',
      'COLESTEROL TOTAL E FRAÇÕES',
      'TRIGLICÉRIDES',
      '25 (OH) VITAMINA D',
      'VITAMINA B12',
      '',
      'PCR ULTRASSENSÍVEL',
      'TGO, TGP',
      'FERRO, FERRITINA',
      'ALDOSTERONA, RENINA',
      'CPK',
      'BNP',
      'PSA TOTAL E LIVRE',
      'DIGOXINEMIA',
      'RELAÇÃO ALBUMINA/CREATININA URINÁRIA',
      'APO B',
      'LPa'
    ] },
    { id: 'consulta-m', nome: 'Consulta (masculino)', cab: '', fixo: '', hd: false, hdPadrao: '', semNome: true, corpo: null },
    { id: 'consulta-f', nome: 'Consulta (feminino)', cab: '', fixo: '', hd: false, hdPadrao: '', semNome: true, corpo: null },
    { id: 'atendimento', nome: 'Texto livre', cab: '', fixo: '', hd: false, hdPadrao: '' }
  ];

  // Novos modelos: acrescente o tipo em TIPOS e o id na aba desejada.
  var ABAS = [
    // t130: aba Conversão — folha em branco, tela inicial
    { id: 'conversao', nome: 'Conversão', tipos: ['conversao'] },
    { id: 'exames', nome: 'Exames', tipos: ['labs','eco','carotidas','mapa','holter','abdome','ergometrico','polissonografia','mmii','controle-de-pa'] },
    { id: 'atendimentos', nome: 'Atendimentos', tipos: ['consulta-m','consulta-f','atendimento'] },
    { id: 'receituarios', nome: 'Receituários', tipos: ['receita'] },
    { id: 'prescricoes', nome: 'Prescrições padrão', tipos: ['vitd-b12-mg','b12-injetavel','noripurum'] }
  ];
  (function () {
    ABAS.forEach(function (a) { if (a.id === 'atendimentos') a.tipos = a.tipos.concat(['risco-cirurgico-f','risco-cirurgico-m']); });
    PRESCRICOES.forEach(function (t) { TIPOS.push(t); });
    RISCOS.forEach(function (t) { TIPOS.push(t); });
  })();

  function corpoConsulta(fem) {
    var lin='_________________________________________________';
    var beg=fem
      ? 'BEG, CORADA, HIDRATADA, ANICTÉRICA, ACIANÓTICA'
      : 'BEG, CORADO, HIDRATADO, ANICTÉRICO, ACIANÓTICO';
    return [
      'HISTÓRIA ATUAL:', lin,
      'ANTECEDENTES PESSOAIS:', lin,
      'NEGA TABAGISMO','NEGA ETILISMO', lin,
      'ATIVIDADE FÍSICA: ', lin,
      'HISTÓRIA FAMILIAR: ', lin,
      'MEDICAMENTOS DE USO CONTÍNUO:', lin,
      'EXAMES COMPLEMENTARES:', lin,
      'EXAME FÍSICO:','SINAIS VITAIS:','PA: mmHg ; FC: bpm', beg,
      'AR:  MVF, SEM RA','ACV: RCR, 2T, SEM SOPROS','EXT: SEM EDEMAS, PANTURRILHAS LIVRES', lin,
      'HIPÓTESE DIAGNÓSTICA:', lin,
      'CONDUTA:'
    ];
  }
  (function(){
    for (var i=0;i<TIPOS.length;i++){
      if (TIPOS[i].id==='consulta-m') TIPOS[i].corpo=corpoConsulta(false);
      if (TIPOS[i].id==='consulta-f') TIPOS[i].corpo=corpoConsulta(true);
    }
  })();

  function formaLPa(s) {
    // LPa e o "x" entre números (pressões: 146x104) ficam minúsculos, como Marcell anota
    return String(s == null ? '' : s).replace(/\bLPA\b/g, 'LPa').replace(/(\d)X(?=\d)/g, '$1x');
  }
  function up(s) { return formaLPa(String(s == null ? '' : s).toUpperCase()); }
  // trechos minúsculos de uma linha já em maiúsculas: [{t, minus}]
  function pedacosMinusculos(s) {
    var re = /\bLPa\b|\dx(?=\d)/g, out = [], last = 0, m;
    while ((m = re.exec(s))) {
      var ini = m[0] === 'LPa' ? m.index : m.index + 1, txt = m[0] === 'LPa' ? 'LPa' : 'x';
      if (ini > last) out.push({ t: s.slice(last, ini), minus: false });
      out.push({ t: txt, minus: true }); last = ini + txt.length;
    }
    if (last < s.length) out.push({ t: s.slice(last), minus: false });
    return out;
  }
  function runLower(txt, rpr) {
    rpr = rpr || '';
    if (txt === 'LPa') return '<w:r>' + (rpr ? '<w:rPr>' + rpr + '</w:rPr>' : '') + '<w:t>LP</w:t></w:r><w:r><w:rPr>' + rpr + '<w:caps w:val="false"/></w:rPr><w:t>a</w:t></w:r>';
    return '<w:r><w:rPr>' + rpr + '<w:caps w:val="false"/></w:rPr><w:t>' + esc(txt) + '</w:t></w:r>';
  }
  function htmlComLPa(s) {
    return pedacosMinusculos(s).map(function (p) { return p.minus ? '<span style="text-transform:none">' + esc(p.t) + '</span>' : esc(p.t); }).join('');
  }
  function runsDeTexto(l) {
    if (!l) return '';
    var s = up(l), ps = pedacosMinusculos(s);
    if (ps.length === 1 && !ps[0].minus) return '<w:r><w:t xml:space="preserve">' + esc(s) + '</w:t></w:r>';
    return ps.map(function (p) { return p.minus ? runLower(p.t) : '<w:r><w:t xml:space="preserve">' + esc(p.t) + '</w:t></w:r>'; }).join('');
  }

  function dataHoje(d) {
    d = d || new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function tipo(id) { for (var i = 0; i < TIPOS.length; i++) if (TIPOS[i].id === id) return TIPOS[i]; return TIPOS[0]; }
  function aba(id) { for (var i = 0; i < ABAS.length; i++) if (ABAS[i].id === id) return ABAS[i]; return ABAS[0]; }
  function tiposDaAba(id) { return aba(id).tipos.map(tipo); }
  function abaDoTipo(tid) {
    var i, j;
    for (i = 0; i < ABAS.length; i++)
      for (j = 0; j < ABAS[i].tipos.length; j++)
        if (ABAS[i].tipos[j] === tid) return ABAS[i];
    return ABAS[0];
  }

  function dataNoRodape(tipoId) {
    return false; // t127/t128: sem data automática (o Softclyn põe a data)
    var t = tipoId && tipo(tipoId);
    if (t && t.semData) return false;
    return !!(tipoId && abaDoTipo(tipoId).id === 'exames');
  }
  // t127/t128: o Softclyn já põe a data e a assinatura, então nenhum modelo leva a data dd/mm/aaaa automática
  // (nem no corpo, nem no rodapé dos exames, nem no Word, na impressão ou no Copiar).
  function temData(tipoId) {
    return false;
  }
  function aposCadaLinha(tipoId) {
    if (!tipoId) return false;
    var a = abaDoTipo(tipoId).id;
    return a === 'receituarios' || a === 'prescricoes'; // prescrições padrão: espaçamento do receituário
  }
  var MAX_NOME_ARQUIVO = 120;
  function nomeDoPaciente(par) {
    var i, m, linhas = par || [];
    for (i = 0; i < linhas.length; i++) {
      m = /^NOME\s*:\s*(.*)$/.exec(String(linhas[i] || '').replace(/\s+$/, ''));
      if (m) return m[1].replace(/^\s+|\s+$/g, '');
    }
    return '';
  }
  function aplicarNome(par, nome) {
    var i, m, out = (par || []).slice();
    nome = up(nome || '').replace(/^\s+|\s+$/g, '');
    for (i = 0; i < out.length; i++) {
      m = /^NOME\s*:/.exec(String(out[i] || ''));
      if (m) {
        out[i] = nome ? 'NOME: ' + nome : 'NOME: ';
        return out;
      }
    }
    return out;
  }
  function sanitizarNomeArquivo(s) {
    s = String(s == null ? '' : s).toUpperCase().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
    s = s.replace(/[. ]+$/g, '');
    if (s.length > MAX_NOME_ARQUIVO) s = s.slice(0, MAX_NOME_ARQUIVO).replace(/\s+$/g, '').replace(/[. ]+$/g, '');
    return s;
  }
  function nomePadraoArquivo(tipoId, data) {
    return String(tipoId || 'receita') + '-' + String(data || dataHoje()).replace(/\//g, '-') + '.docx';
  }
  function nomeArquivo(par, tipoId, data) {
    var padrao = nomePadraoArquivo(tipoId, data), nome;
    if (tipoId && (abaDoTipo(tipoId).id === 'receituarios' || abaDoTipo(tipoId).id === 'prescricoes')) {
      nome = sanitizarNomeArquivo(nomeDoPaciente(par));
      if (nome) return nome + '.docx';
    }
    return padrao;
  }
  function optsRodape(opts) {
    opts = opts || {};
    return !!(opts.dataRodape || (opts.tipo && dataNoRodape(opts.tipo)));
  }
  function corpoSemData(par) {
    var p = par.slice(), data = '';
    if (p.length && ehData(p[p.length - 1])) {
      data = p.pop();
      while (p.length && p[p.length - 1] === '') p.pop();
    }
    return { corpo: p, data: data };
  }


  // Estrutura inicial da folha (sem a data, que fica fixa no fim).
  var ESPACO_APOS_TIMBRE = 0; // t124: sem cabeçalho/logo, sem os 18 pt extras após o timbre
  var ESPACO_ANTES_DATA = 1440; // 72 pt (~5 linhas) para assinar acima da data

  function estrutura(id) {
    var t = tipo(id), p = [];
    // t132: sem "NOME:" em nenhuma aba
    if (t.cab || t.fixo || t.hd) { // t132: cab vazio (SOLICITO retirado); o exame fixo e o HD continuam
      if (t.cab) p.push(t.cab);
      if (t.fixo) p.push(t.fixo);
      else if (!t.cab && !(t.corpo && t.corpo.length) && !t.hd) p.push('');
      if (t.hd) {
        p.push('');
        p.push(t.hdPadrao ? 'HD: ' + t.hdPadrao : 'HD: ');
      }
    }
    if (t.corpo && t.corpo.length) {
      t.corpo.forEach(function (l) { p.push(l.indexOf(MARCA_DATA_CORPO) >= 0 ? l.replace(MARCA_DATA_CORPO, '') : l); });
    }
    p = semRotulos(p); // t132
    while (p.length && infoLinha(p[0]).texto.trim() === '') p.shift(); // t132: folha começa direto no conteúdo
    return p;
  }

  // t132: retirar de todas as abas as linhas "NOME: ...", "SOLICITO:" e "USO ORAL CONTÍNUO:" / "USO ORAL:"
  // (inclusive quando vêm coladas de outra fonte ou geradas pela conversão de receita).
  // "SOLICITO: TEXTO" na mesma linha perde só o rótulo. USO ENDOVENOSO, USO INTRAMUSCULAR,
  // USO SUBCUTÂNEO CONTÍNUO e USO INALATÓRIO continuam. Tira as linhas em branco que sobram no topo.
  function semRotulos(par) {
    var out = [], mudou = false;
    (par || []).forEach(function (l) {
      l = String(l == null ? '' : l);
      var info = infoLinha(l), marcas = l.slice(0, l.length - info.texto.length);
      var s = info.texto.replace(/\u00a0/g, ' ').trim();
      if (/^NOME\s*:/i.test(s)) { mudou = true; return; }
      var ms = /^SOLICITO\s*:?\s*(.*)$/i.exec(s);
      if (ms && (/^SOLICITO\s*:/i.test(s) || /^SOLICITO$/i.test(s))) {
        mudou = true;
        if (ms[1].trim()) out.push(marcas + ms[1].trim());
        return;
      }
      if (/^USO\s+ORAL(\s+CONT[IÍ]NUO)?\s*:?\s*$/i.test(s)) { mudou = true; return; }
      out.push(l);
    });
    if (mudou) {
      while (out.length && infoLinha(out[0]).texto.trim() === '') out.shift();
      // no máximo uma linha em branco seguida (a que separava o rótulo retirado não fica duplicada)
      out = out.filter(function (l, i) { return !(i > 0 && infoLinha(l).texto.trim() === '' && infoLinha(out[i - 1]).texto.trim() === ''); });
    }
    return out;
  }
  function temRotulo(par) {
    var a = (par || []).map(String), b = semRotulos(a);
    return a.length !== b.length || a.some(function (l, i) { return l !== b[i]; });
  }


  // Monta a lista de parágrafos (texto já em maiúsculas; '' = parágrafo vazio)
  function montar(o) {
    var t = tipo(o.tipo), texto = String(o.texto || '').replace(/\r\n?/g, '\n');
    var nome = up(o.nome || '').trim();
    var linhas = texto.split('\n').map(function (l) { return up(l.replace(/\s+$/, '')); });
    // NOME: colado no texto vira o campo nome (se o campo estiver vazio)
    for (var i = 0; i < linhas.length; i++) {
      if (linhas[i].trim() === '') continue;
      var m = /^NOME\s*:\s*(.*)$/.exec(linhas[i].trim());
      if (m) { if (!nome) nome = m[1].trim(); linhas.splice(i, 1); }
      break;
    }
    // remove vazios no início e no fim; no máximo 1 vazio seguido
    var lim = [];
    linhas.forEach(function (l) {
      if (l.trim() === '') { if (lim.length && lim[lim.length - 1] !== '') lim.push(''); }
      else lim.push(l.trim());
    });
    while (lim.length && lim[lim.length - 1] === '') lim.pop();
    var hdTexto = up(Object.prototype.hasOwnProperty.call(o, 'hd') ? o.hd : (t.hdPadrao || '')).trim();
    var p = [];
    // t132: sem "NOME:" em nenhuma aba (o nome colado é descartado)
    // cabeçalho do tipo (não duplica se o texto colado já traz um)
    var primeira = lim.length ? lim[0] : '';
    var jaTem = (t.id === 'receita' && /^USO .*:$/.test(primeira)) || (t.cab === 'SOLICITO:' && /^SOLICITO\s*:/.test(primeira));
    if (t.cab) {
      if (!jaTem) p.push(t.cab);
    }
    if (t.fixo) p.push(t.fixo);
    if (lim.length) {
      if (t.cab && t.id === 'receita' && !jaTem) p.push('');
      lim.forEach(function (l) { p.push(l); });
    }
    if (hdTexto) { p.push(''); p.push(/^HD\s*:/.test(hdTexto) ? hdTexto : 'HD: ' + hdTexto); }
    if (temData(o.tipo)) {
      p.push('');
      p.push(o.data || dataHoje());
    }
    return semRotulos(p); // t132
  }

  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function ehData(l) { return /^\d{2}\/\d{2}\/\d{4}$/.test(l); }

  // Receita: 8 pt depois de cada linha. Exames e atendimentos: 0 dentro do bloco, 160 só no fim.
  // t93: exames — mais espaço entre NOME e SOLICITO, entre o(s) exame(s) e HD, e depois do HD.
  // 27 pt ≈ 2 linhas em branco (linha de 11 pt ≈ 13,5 pt), somados à linha em branco que já existe.
  var ESPACO_EXTRA_EXAME = 540;
  function ehAbaExames(id) { var a = id && abaDoTipo(id); return !!(a && a.id === 'exames'); }
  function extrasExame(par, opts) {
    var antes = par.map(function () { return 0; }), depois = par.map(function () { return 0; });
    if (!opts || !ehAbaExames(opts.tipo)) return { antes: antes, depois: depois };
    if (opts.tipo === 'controle-de-pa') return { antes: antes, depois: depois }; // t100: espaçamento do modelo (linhas em branco)
    var iNome = -1, iSol = -1, iHd = -1, i;
    for (i = 0; i < par.length; i++) {
      var s = String(par[i] == null ? '' : par[i]).trim();
      if (iNome < 0 && /^NOME\s*:/i.test(s)) iNome = i;
      else if (iSol < 0 && /^SOLICITO\s*:/i.test(s)) iSol = i;
      else if (iHd < 0 && /^HD\s*:/i.test(s)) iHd = i;
    }
    // t132: sem NOME nem SOLICITO; o espaço extra antes do HD continua (entre o(s) exame(s) e o HD)
    if (iHd > 0) {
      for (i = 0; i < iHd; i++) { if (String(par[i] || '').trim() !== '') { antes[iHd] += ESPACO_EXTRA_EXAME; break; } }
    }
    if (iHd >= 0) depois[iHd] += ESPACO_EXTRA_EXAME;
    return { antes: antes, depois: depois };
  }
  function margens(par, opts) {
    var dep = espacos(par, opts), ex = extrasExame(par, opts);
    return { antes: ex.antes, depois: dep.map(function (v, i) { return v + ex.depois[i]; }) };
  }

  function espacos(par, opts) {
    var cada = !!(opts && (opts.aposCadaLinha || (opts.tipo && aposCadaLinha(opts.tipo))));
    return par.map(function (l, i) {
      if (l === '') return 0;
      if (cada) return 160;
      var prox = i < par.length - 1 ? par[i + 1] : '';
      return prox !== '' ? 0 : 160;
    });
  }
  function parDoTipo(par, opts) {
    par = semRotulos(par); // t132: Copiar, Word e impressão nunca levam NOME:, SOLICITO: nem USO ORAL (CONTÍNUO):
    if (opts && opts.tipo && !temData(opts.tipo)) {
      return par.filter(function (l) { return !ehData(l); });
    }
    return par;
  }

  // ---- marcas de formatação no início da linha (não aparecem no texto) ----
  function infoLinha(l) {
    l = String(l == null ? '' : l);
    var f = { centro: false, sub: false, dest: false, quebra: false, linha: 0, risco: false, dataR: false, texto: l };
    while (/^[\u0001-\u0005\uE007\uE008]/.test(f.texto)) {
      var c = f.texto.charAt(0);
      if (c === FMT_TIT) { f.centro = true; f.sub = true; }
      else if (c === FMT_CENTRO) { f.centro = true; }
      else if (c === FMT_SUB) { f.sub = true; }
      else if (c === FMT_DEST) { f.dest = true; }
      else if (c === FMT_QDATA) { f.quebra = true; }
      else if (c === FMT_RISCO) { f.linha = 276; f.risco = true; }
      else if (c === FMT_DATAR) { f.dataR = true; }
      f.texto = f.texto.slice(1);
    }
    return f;
  }
  function semMarcas(l) { return infoLinha(l).texto; }

  // runs do docx: tabulações viram <w:tab/>, LPa minúsculo, sublinhado/destaque da linha
  function runsFmt(l, f) {
    if (!l) return '';
    var rpr = '';
    if (f && f.sub) rpr += '<w:u w:val="single"/>';
    if (f && f.dest) rpr += '<w:highlight w:val="yellow"/>';
    return String(l).split('\t').map(function (seg, k) {
      var out = k > 0 ? '<w:r><w:tab/></w:r>' : '';
      if (seg === '') return out;
      if (!rpr) return out + runsDeTexto(seg);
      // segmentos com/sem LPa (e "x" das pressões)
      return out + pedacosMinusculos(up(seg)).map(function (p) { return p.minus ? runLower(p.t, rpr) : '<w:r><w:rPr>' + rpr + '</w:rPr><w:t xml:space="preserve">' + esc(p.t) + '</w:t></w:r>'; }).join('');
    }).join('');
  }

  function ptTw(tw) { var v = tw / 20; return (Math.round(v * 100) / 100) + 'pt'; }
  function paraHtml(l, i, sp, rodape, antesEx) {
    var f = infoLinha(l); l = f.texto;
    var top = i === 0 ? ESPACO_APOS_TIMBRE / 20 : 0;
    if (!rodape && ehData(l)) top += 72;
    if (f.dataR) top += ESPACO_ANTES_DATA / 20;
    top += (antesEx || 0) / 20;
    var m;
    if (top && sp[i]) m = ptTw(top * 20) + ' 0 ' + ptTw(sp[i]) + ' 0';
    else if (top) m = ptTw(top * 20) + ' 0 0 0';
    else m = sp[i] ? '0 0 ' + ptTw(sp[i]) + ' 0' : '0';
    var extra = f.quebra ? 'break-before:page;page-break-before:always;' : '';
    if (f.centro) extra += 'text-align:center;';
    if (f.sub) extra += 'text-decoration:underline;';
    if (f.dest) extra += 'background:#ff0;';
    if (l.indexOf('\t') >= 0) extra += 'white-space:pre;tab-size:35.45pt;-moz-tab-size:35.45pt;';
    
    if (f.risco && !sp[i]) m = m === '0' ? '0 0 5pt 0' : m;
    var conteudo;
    if (l === '') conteudo = '&nbsp;';
    else if (f.sub) conteudo = up(l).split('\t').map(function (t) { return t === '' ? '' : '<u>' + htmlComLPa(t) + '</u>'; }).join('\t');
    else conteudo = htmlComLPa(up(l));
    return '<p style="margin:' + m + ';font-family:\'DejaVu Serif Condensed\',\'DejaVu Serif\',serif;font-size:11pt;line-height:14.6pt;text-align:left;text-transform:uppercase;' + extra + '">' + conteudo + '</p>';
  }
  function htmlRico(par, opts) {
    par = parDoTipo(par, opts);
    var rodape = optsRodape(opts), partes = rodape ? corpoSemData(par) : { corpo: par, data: '' };
    var use = partes.corpo, mg = margens(use, opts), sp = mg.depois;
    var h = '<div style="font-family:\'DejaVu Serif Condensed\',\'DejaVu Serif\',serif;font-size:11pt">';
    if (rodape) {
      h += '<table style="width:100%;height:220mm;border:none;border-collapse:collapse" width="100%"><tr><td style="vertical-align:top">';
      use.forEach(function (l, i) { h += paraHtml(l, i, sp, true, mg.antes[i]); });
      h += '</td></tr><tr><td style="vertical-align:bottom;height:18pt;font-family:\'DejaVu Serif Condensed\',\'DejaVu Serif\',serif;font-size:11pt;text-transform:uppercase;text-align:left">' + esc(partes.data) + '</td></tr></table>';
    } else {
      use.forEach(function (l, i) { h += paraHtml(l, i, sp, false, mg.antes[i]); });
    }
    return h + '</div>';
  }

  /* ---------- t123: cópia para o Softclyn ----------
     O Documentos original copiava text/html com font-family:Calibri e font-size:11pt em cada parágrafo (htmlRico).
     O editor do Softclyn (aparentemente CKEditor 4, com os botões Fonte e Tamanho) mantém esses estilos inline ao colar HTML
     e a fonte muda. Por isso, para o Softclyn:
       - textoPuro: só text/plain (padrão). Sem HTML: o texto assume a fonte onde o cursor está / a padrão do editor.
       - htmlSimples: text/html mínimo (só <p> e <br>, sem style, class, font-family nem font-size) + o mesmo text/plain. */
  function normalizadorTexto() {
    if (root.SoftclynTexto) return root.SoftclynTexto;
    if (typeof require === 'function') { try { return require('./normalizar.js'); } catch (e) {} }
    return null;
  }
  function linhasParaCopia(par, opts) {
    par = parDoTipo(par, opts);
    var N = normalizadorTexto();
    var t = par.map(function (l) { return up(semMarcas(l)); }).join('\n');
    return (N ? N.normalizar(t, { manterTabs: true }) : t).replace(/^\n+|\n+$/g, '').split('\n');
  }
  function textoPuro(par, opts) { return linhasParaCopia(par, opts).join('\n'); }
  function htmlSimples(par, opts) {
    var linhas = linhasParaCopia(par, opts), blocos = [], cur = [];
    linhas.forEach(function (l) { if (l === '') { if (cur.length) { blocos.push(cur); cur = []; } } else cur.push(l); });
    if (cur.length) blocos.push(cur);
    return blocos.map(function (b) {
      return '<p>' + b.map(function (l) { return esc(l).replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;'); }).join('<br>') + '</p>';
    }).join('');
  }

  /* ---------- OOXML ---------- */
  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  function footerXml(data) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pStyle w:val="RECEITA"/><w:spacing w:before="0" w:after="0"/></w:pPr>' +
      (data ? '<w:r><w:t xml:space="preserve">' + esc(data) + '</w:t></w:r>' : '') + '</w:p></w:ftr>';
  }
  function paragrafosXml(use, opts, rodape) {
    var mg = margens(use, opts), sp = mg.depois;
    return use.map(function (l, i) {
      var f = infoLinha(l); l = f.texto;
      var antes = (i === 0 ? ESPACO_APOS_TIMBRE : 0) + mg.antes[i];
      if (!rodape && ehData(l)) antes += ESPACO_ANTES_DATA;
      if (f.dataR) antes += ESPACO_ANTES_DATA;
      var jc = f.centro ? '<w:jc w:val="center"/>' : '';
      var pbq = f.quebra ? '<w:pageBreakBefore/>' : '';
      var ln = ' w:line="292" w:lineRule="exact"'; // t129: entrelinha 14,6 pt (igual ao PDF do Softclyn), inclusive no risco
      var depois = f.risco ? 100 : sp[i];
      var ppr = '<w:pPr><w:pStyle w:val="RECEITA"/>' + pbq + '<w:spacing w:before="' + antes + '" w:after="' + depois + '"' + ln + '/>' + jc + '</w:pPr>';
      return '<w:p>' + ppr + (l === '' ? '' : runsFmt(l, f)) + '</w:p>';
    }).join('');
  }
  function sectXml(rodape, rodapeTodas) {
    if (!rodape) {
      return '<w:pgSz w:w="11906" w:h="16838"/>' +
        '<w:pgMar w:top="1134" w:right="1134" w:bottom="1276" w:left="1134" w:header="283" w:footer="0" w:gutter="0"/>' +
        '<w:cols w:space="720"/><w:docGrid w:linePitch="360"/>';
    }
    var f = rodapeTodas
      ? '<w:footerReference w:type="default" r:id="rId7"/>'
      : '<w:footerReference w:type="first" r:id="rId7"/><w:titlePg/>';
    return '' + f +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1276" w:left="1134" w:header="283" w:footer="1276" w:gutter="0"/>' +
      '<w:cols w:space="720"/>' + (rodapeTodas ? '' : '') + '<w:docGrid w:linePitch="360"/>';
  }
  function envolverDoc(b, sect) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + b +
      '<w:sectPr>' + sect + '</w:sectPr></w:body></w:document>';
  }
  function documentXml(par, opts) {
    par = parDoTipo(par, opts);
    var rodape = optsRodape(opts), partes = rodape ? corpoSemData(par) : { corpo: par, data: '' };
    var use = rodape ? partes.corpo : par;
    return envolverDoc(paragrafosXml(use, opts, rodape), sectXml(rodape, false));
  }
  // t94: vários exames num único .docx, cada um em uma página (quebra de página entre eles).
  // docs = [{ par: [...linhas com data no fim...], tipo: 'eco' }, ...]
  // Quebra de página + parágrafo-espaçador de 18 pt (linha exata): o Word/LibreOffice suprime
  // "espaço antes" no topo da página, então o espaço após o timbre vira altura de linha.
  var QUEBRA_PAGINA = '<w:p><w:pPr><w:pStyle w:val="RECEITA"/><w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="exact"/><w:pageBreakBefore/></w:pPr></w:p>';
  function documentXmlVarios(docs) {
    var b = '', rodapeAlgum = false, data = '';
    docs.forEach(function (d, k) {
      var opts = { tipo: d.tipo }, par = parDoTipo(d.par, opts);
      var rodape = optsRodape(opts), partes = rodape ? corpoSemData(par) : { corpo: par, data: '' };
      if (rodape) { rodapeAlgum = true; if (!data) data = partes.data; }
      var px = paragrafosXml(rodape ? partes.corpo : par, opts, rodape);
      if (k > 0) { b += QUEBRA_PAGINA; px = px.replace('w:before="' + ESPACO_APOS_TIMBRE + '"', 'w:before="0"'); }
      b += px;
    });
    return { xml: envolverDoc(b, sectXml(rodapeAlgum, true)), rodape: rodapeAlgum, data: data };
  }
  /* ---------- ZIP (sem compressão) ---------- */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function utf8(s) { return typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, 'utf8')); }
  function zip(files) {
    var parts = [], cen = [], off = 0;
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var nm = utf8(f.name), d = f.data, crc = crc32(d);
      var lh = [0x50, 0x4b, 3, 4].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(d.length), u32(d.length), u16(nm.length), u16(0));
      parts.push(Uint8Array.from(lh), nm, d);
      cen.push(Uint8Array.from([0x50, 0x4b, 1, 2].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(d.length), u32(d.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off))), nm);
      off += lh.length + nm.length + d.length;
    });
    var csz = 0; cen.forEach(function (c) { csz += c.length; });
    var end = Uint8Array.from([0x50, 0x4b, 5, 6, 0, 0, 0, 0].concat(u16(files.length), u16(files.length), u32(csz), u32(off), u16(0)));
    var all = parts.concat(cen, [end]), tot = 0; all.forEach(function (a) { tot += a.length; });
    var out = new Uint8Array(tot), p = 0; all.forEach(function (a) { out.set(a, p); p += a.length; });
    return out;
  }
  function b64(s) {
    if (typeof atob !== 'undefined') { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
    return Uint8Array.from(Buffer.from(s, 'base64'));
  }
  var STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '>' +
    '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="DejaVu Serif Condensed" w:hAnsi="DejaVu Serif Condensed" w:eastAsia="DejaVu Serif Condensed" w:cs="Times New Roman"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="pt-BR" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="40"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    '<w:style w:type="paragraph" w:styleId="Cabealho"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:tabs><w:tab w:val="center" w:pos="4252"/><w:tab w:val="right" w:pos="8504"/></w:tabs></w:pPr></w:style>' +
    '<w:style w:type="paragraph" w:styleId="SemEspaamento"><w:name w:val="No Spacing"/><w:qFormat/><w:pPr><w:suppressAutoHyphens/></w:pPr><w:rPr><w:rFonts w:ascii="DejaVu Serif Condensed" w:hAnsi="DejaVu Serif Condensed" w:eastAsia="DejaVu Serif Condensed" w:cs="Times New Roman"/></w:rPr></w:style>' +
    '<w:style w:type="paragraph" w:customStyle="1" w:styleId="RECEITA"><w:name w:val="RECEITA"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="160"/></w:pPr><w:rPr><w:caps/></w:rPr></w:style>' +
    '</w:styles>';
  var SETTINGS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings ' + NS + '><w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="pt-BR"/><w:decimalSymbol w:val=","/><w:listSeparator w:val=";"/></w:settings>';
  var CT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/></Types>';
  var CT_RODAPE = CT.replace('</Types>', '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
  var RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  var DOCRELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/></Relationships>';
  var DOCRELS_RODAPE = DOCRELS.replace('</Relationships>', '<Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
  var HDRRELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image2.jpeg"/><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.png"/></Relationships>';

  function arquivosDocx(docXml, assets, rodape, data) {
    var files = [
      { name: '[Content_Types].xml', data: utf8(rodape ? CT_RODAPE : CT) },
      { name: '_rels/.rels', data: utf8(RELS) },
      { name: 'word/document.xml', data: utf8(docXml) },
      { name: 'word/_rels/document.xml.rels', data: utf8(rodape ? DOCRELS_RODAPE : DOCRELS) },
      { name: 'word/styles.xml', data: utf8(STYLES) },
      { name: 'word/settings.xml', data: utf8(SETTINGS) }
    ];
    // t123: sem logo nem imagem de endereço no cabeçalho (o header1.xml é só espaço em branco, com a mesma altura do timbre)
    if (assets.logo && assets.endereco) {
      files.push({ name: 'word/_rels/header1.xml.rels', data: utf8(HDRRELS) });
      files.push({ name: 'word/media/image1.png', data: b64(assets.logo) });
      files.push({ name: 'word/media/image2.jpeg', data: b64(assets.endereco) });
    }
    if (rodape) files.push({ name: 'word/footer1.xml', data: utf8(footerXml(data)) });
    return files;
  }
  function docxVarios(docs, assets) {
    var r = documentXmlVarios(docs);
    return zip(arquivosDocx(r.xml, assets, r.rodape, r.data));
  }
  function docx(par, assets, opts) {
    var rodape = optsRodape(opts), partes = rodape ? corpoSemData(par) : { data: '' };
    return zip(arquivosDocx(documentXml(par, opts), assets, rodape, partes.data));
  }

  var api = { TIPOS: TIPOS, ABAS: ABAS, tipo: tipo, aba: aba, tiposDaAba: tiposDaAba, abaDoTipo: abaDoTipo, dataNoRodape: dataNoRodape, temData: temData, aposCadaLinha: aposCadaLinha, nomeDoPaciente: nomeDoPaciente, aplicarNome: aplicarNome, sanitizarNomeArquivo: sanitizarNomeArquivo, nomeArquivo: nomeArquivo, semRotulos: semRotulos, temRotulo: temRotulo, formaLPa: formaLPa, up: up, pedacosMinusculos: pedacosMinusculos, estrutura: estrutura, montar: montar, espacos: espacos, margens: margens, extrasExame: extrasExame, ESPACO_EXTRA_EXAME: ESPACO_EXTRA_EXAME, htmlRico: htmlRico, textoPuro: textoPuro, htmlSimples: htmlSimples, docx: docx, docxVarios: docxVarios, documentXmlVarios: documentXmlVarios, documentXml: documentXml, footerXml: footerXml, dataHoje: dataHoje, crc32: crc32, ESPACO_ANTES_DATA: ESPACO_ANTES_DATA, ehData: ehData, dataExtenso: dataExtenso, semMarcas: semMarcas, infoLinha: infoLinha, MED_ORAL: MED_ORAL, FMT: { TIT: FMT_TIT, CENTRO: FMT_CENTRO, SUB: FMT_SUB, DEST: FMT_DEST, QUEBRA: FMT_QDATA } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Receituario = api;
})(typeof window !== 'undefined' ? window : globalThis);
