/* Padrão Softclyn: transcrição de exames (texto de PDF/OCR → padrão de anotação do Marcell).
   Sem DOM e sem rede; roda no navegador (window.ExamesOCR) e no Node (require, testes).
   Nada é guardado: recebe texto, devolve linhas. Nunca inclui identificação do paciente na saída. */
(function (raiz) {
  'use strict';

  /* ---------------- utilidades de texto ---------------- */
  var ACENTOS = { 'Á':'A','À':'A','Â':'A','Ã':'A','Ä':'A','É':'E','È':'E','Ê':'E','Ë':'E','Í':'I','Ì':'I','Î':'I','Ï':'I','Ó':'O','Ò':'O','Ô':'O','Õ':'O','Ö':'O','Ú':'U','Ù':'U','Û':'U','Ü':'U','Ç':'C','Ñ':'N' };
  // chave de comparação: maiúsculas e sem acento, com o MESMO comprimento do original (índices batem)
  function chave(s) {
    var u = String(s == null ? '' : s).toUpperCase(), out = '', i, c;
    if (u.length !== String(s == null ? '' : s).length) u = String(s).replace(/[^\u0000-\uFFFF]/g, '?').split('').map(function (ch) { var x = ch.toUpperCase(); return x.length === 1 ? x : ch; }).join('');
    for (i = 0; i < u.length; i++) { c = u.charAt(i); out += ACENTOS[c] || c; }
    return out;
  }
  function normalizarTexto(t) {
    return String(t == null ? '' : t)
      .replace(/\r\n?/g, '\n')
      .replace(/[\u00a0\u2007\u202f\u2009\u200a\u2002\u2003]/g, ' ')
      .replace(/[\u200b-\u200d\ufeff\u00ad]/g, '')
      .replace(/\ufb01/g, 'fi').replace(/\ufb02/g, 'fl')
      .replace(/[\u2013\u2014\u2212]/g, '-')
      .replace(/[\u2018\u2019\u00b4`]/g, "'").replace(/[\u201c\u201d]/g, '"')
      .replace(/\t/g, '   ');
  }
  function up(s) { return String(s == null ? '' : s).toUpperCase().replace(/\bLPA\b/g, 'LPa').replace(/(\d)X(?=\d)/g, '$1x'); }
  function limpaEspacos(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  function semPontoFinal(s) { return String(s).replace(/[\s.;,:]+$/, ''); }

  /* ---------------- números ---------------- */
  // "4,85" "7.180" "230.000" "1.21" "112" → {v: número, s: texto com vírgula decimal}
  function lerNum(raw) {
    var s = String(raw == null ? '' : raw).replace(/\s/g, ''), v;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) { v = parseFloat(s.replace(/\./g, '').replace(',', '.')); return { v: v, s: s.replace(/\./g, ''), milhar: true }; }
    if (/^\d+,\d+$/.test(s)) return { v: parseFloat(s.replace(',', '.')), s: s };
    if (/^\d+\.\d+$/.test(s)) return { v: parseFloat(s), s: s.replace('.', ',') };
    if (/^\d+$/.test(s)) return { v: parseInt(s, 10), s: s };
    return null;
  }
  function fmtNum(v, casas) {
    if (casas == null) casas = Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1;
    return v.toFixed(casas).replace('.', ',');
  }
  function milharPonto(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  var RE_NUM = /(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/g;

  /* ---------------- identificação do paciente (LGPD) ---------------- */
  var RE_ID_LINHA = /^\s*[|*\-•]*\s*(PACIENTE|PAC\.|NOME|CLIENTE|CPF|R\.?G\.?\b|CNS|CARTAO|CONVENIO|PLANO\b|CARTEIRINHA|MATRICULA|PRONTUARIO|REGISTRO|ATENDIMENTO|N[O°º]\.? ?(DO )?(PEDIDO|ATENDIMENTO|EXAME|PROTOCOLO)|PEDIDO|PROTOCOLO|REQUISICAO|ORDEM DE SERVICO|O\.S\.|MAE\b|PAI\b|NOME DA MAE|FILIACAO|TELEFONE|CELULAR|FONE|ENDERECO|E-?MAIL|DATA DE NASC|NASCIMENTO|NASC\b|D\.?N\.?\b|SOLICITANTE|MEDICO SOLICITANTE|REQUISITANTE|DR\(A\)|CRM|ESTADO CIVIL|PROFISSAO|OBS\. GERAIS|CIDADE)/;
  var RE_ID_GRAVE = /^\s*[|*\-•]*\s*(CPF|R\.?G\.?\b|CNS|CARTAO|CARTEIRINHA|MATRICULA|PRONTUARIO|MAE\b|PAI\b|NOME DA MAE|FILIACAO|TELEFONE|CELULAR|FONE|ENDERECO|E-?MAIL|CONVENIO|PLANO\b|ESTADO CIVIL|PROFISSAO|OBS\. GERAIS)/;
  var PALAVRAS_COMUNS = /^(DE|DA|DO|DOS|DAS|E|DR|DRA|SR|SRA|PACIENTE|NOME|IDADE|SEXO|ANOS|DATA|EXEMPLO)$/;
  function nomesDoPaciente(texto) {
    var nomes = [], re = /(PACIENTE|NOME(?: DO PACIENTE| COMPLETO)?|CLIENTE|SR\(A\)|SRA?\.)\s*[:\-]\s*(?:\d+\s*-\s*)?([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.' ]{2,80}?)(?=\s{2,}|\s+-\s+|\s+(?:IDADE|SEXO|DATA|DN\b|D\.N|NASC|CONV|CPF|RG\b|PRONT|ATEND|PEDIDO|REGISTRO|CODIGO|C[OÓ]D)|\s*$|\s*[|,;])/gi, m, k = chave(texto);
    var linhas = String(texto).split('\n'), i;
    for (i = 0; i < linhas.length; i++) {
      var L = linhas[i]; re.lastIndex = 0;
      while ((m = re.exec(chave(L)))) {
        var nome = L.substr(m.index + m[0].length - m[2].length, m[2].length).trim();
        if (nome.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 3) nomes.push(nome);
      }
    }
    return nomes;
  }
  function tokensDeNomes(nomes) {
    var t = [];
    nomes.forEach(function (n) {
      t.push(chave(n).trim());
      chave(n).split(/[\s.']+/).forEach(function (p) { if (p.length >= 3 && !PALAVRAS_COMUNS.test(p)) t.push(p); });
    });
    return t.filter(function (x, i) { return x && t.indexOf(x) === i; }).sort(function (a, b) { return b.length - a.length; });
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  // tira nome/CPF/telefones/números de registro de um texto (saída e texto bruto do painel)
  function apagarIdentificacao(s, tokens, marca, soNomes) {
    var out = String(s), k = chave(out), i;
    marca = marca == null ? '' : marca;
    (tokens || []).forEach(function (tk) {
      var re = new RegExp('(^|[^A-Z0-9])(' + escRe(tk) + ')(?![A-Z0-9])', 'g'), m, partes = [], last = 0;
      k = chave(out);
      while ((m = re.exec(k))) {
        var ini = m.index + m[1].length;
        partes.push(out.slice(last, ini)); partes.push(marca); last = ini + m[2].length;
      }
      partes.push(out.slice(last)); out = partes.join('');
    });
    if (soNomes) return out;
    out = out.replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, marca || '')        // CPF
      .replace(/\(?\b\d{2}\)?\s?9?\d{4}-\d{4}\b/g, marca || '')               // telefone
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, marca || '')                        // e-mail
      .replace(/\b\d{9,}\b/g, marca || '');                                    // carteirinha/registro
    return out;
  }
  // campo de identificação no meio da linha ("Solicitante: DR. X   Convênio: Y"): valor vira •••
  var RE_CAMPO_ID = /(^|\s)(PACIENTE|NOME|CLIENTE|CPF|R\.?G\.?|CNS|CONVENIO|PLANO|CARTEIRINHA|MATRICULA|PRONTUARIO|REGISTRO|ATENDIMENTO|PEDIDO|PROTOCOLO|REQUISICAO|SOLICITANTE|MEDICO SOLICITANTE|REQUISITANTE|MEDICO|DR\(A\)|CRM|MAE|PAI|TELEFONE|CELULAR|FONE|ENDERECO|E-?MAIL|FICHA|OS)(\s*(N[O°º]\.?|NUMERO))?\s*[:#]\s*/g;
  function apagarCamposId(l) {
    var k = chave(l), out = '', last = 0, m;
    RE_CAMPO_ID.lastIndex = 0;
    while ((m = RE_CAMPO_ID.exec(k))) {
      var ini = m.index + m[0].length, fim = k.slice(ini).search(/\s{2,}|\t|$/);
      fim = fim < 0 ? k.length : ini + fim;
      out += l.slice(last, ini) + (k.slice(ini, fim).trim() ? '•••' : '');
      last = fim; RE_CAMPO_ID.lastIndex = fim;
    }
    return out + l.slice(last);
  }
  function textoBrutoSeguro(texto) {
    var t = normalizarTexto(texto), tokens = tokensDeNomes(nomesDoPaciente(t));
    return t.split('\n').filter(function (l) { return !RE_ID_GRAVE.test(chave(l)); })
      .map(function (l) { return apagarCamposId(apagarIdentificacao(l, tokens, '•••')); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /* ---------------- datas ---------------- */
  var MESES = { JANEIRO: 1, FEVEREIRO: 2, MARCO: 3, ABRIL: 4, MAIO: 5, JUNHO: 6, JULHO: 7, AGOSTO: 8, SETEMBRO: 9, OUTUBRO: 10, NOVEMBRO: 11, DEZEMBRO: 12,
    JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
  function dois(n) { return (n < 10 ? '0' : '') + n; }
  function classeData(rotulo) {
    var r = chave(rotulo);
    if (/NASC|\bD\.?N\.?\s*[:\-]?\s*$|\bDN\b|IDADE/.test(r)) return { p: 99, o: 'nascimento' };
    if (/IMPRESS|IMPRESSO|EMISS|EMITID|GERAD|ASSINAD|ASSINATURA|VALIDADE|IMPRIMIR|ACESSO|IMPRESSAO/.test(r)) return { p: 99, o: 'impressão' };
    if (/COLET|REALIZ|DATA DO EXAME|DATA DE EXAME|EXAME EM|DATA DA REALIZ|DATA DO ESTUDO|DATA DO PROCEDIMENTO|DATA DE ATENDIMENTO|DATA DO ATENDIMENTO|DT\.? ?COL/.test(r)) return { p: 1, o: 'coleta' };
    if (/ENTRADA|RECEBIMENTO|RECEBID|CADASTRO|ATENDIMENTO/.test(r)) return { p: 2, o: 'entrada' };
    if (/LIBER|LAUDAD|RESULTADO EM|DATA DO LAUDO|DATA DO RESULTADO|CONCLUID/.test(r)) return { p: 3, o: 'liberação' };
    if (/\bDATA\s*[:\-]?\s*$|\bDATA\b[^0-9]{0,6}$|\bEM\s*[:\-]?\s*$|\bDIA\s*[:\-]?\s*$/.test(r)) return { p: 2, o: 'data' };
    return { p: 4, o: 'sem rótulo' };
  }
  // procura datas com o rótulo que as precede; prioriza coleta/realização; nunca nascimento nem impressão
  function extrairData(texto) {
    var linhas = normalizarTexto(texto).split('\n'), cands = [], i;
    for (i = 0; i < linhas.length; i++) {
      var L = linhas[i], K = chave(L), m, re;
      re = /(^|[^0-9])(\d{1,2})\s?[\/.\-]\s?(\d{1,2})\s?[\/.\-]\s?(\d{4}|\d{2})(?![0-9])/g;
      while ((m = re.exec(K))) {
        var d = +m[2], mo = +m[3], a = +m[4], ini = m.index + m[1].length;
        if (a < 100) a += a > 60 ? 1900 : 2000;
        if (d < 1 || d > 31 || mo < 1 || mo > 12) continue;
        var rot = K.slice(Math.max(0, ini - 48), ini);
        if (!/[A-Z]/.test(rot.replace(/\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/g, '')) && i > 0) rot = chave(linhas[i - 1]).slice(-48) + ' ' + rot;
        // só o trecho depois da última data/valor do rótulo
        rot = rot.replace(/^.*\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/, '');
        var c = classeData(rot);
        if (a < 1990 && c.p < 99) c = { p: 99, o: 'nascimento' };
        cands.push({ p: c.p, o: c.o, d: d, m: mo, a: a, s: dois(d) + '/' + dois(mo) + '/' + String(a).slice(2), ord: i * 1000 + ini });
      }
      re = /(^|[^0-9])(\d{1,2})\s+DE\s+(JANEIRO|FEVEREIRO|MARCO|ABRIL|MAIO|JUNHO|JULHO|AGOSTO|SETEMBRO|OUTUBRO|NOVEMBRO|DEZEMBRO)\s+DE\s+(\d{4})/g;
      while ((m = re.exec(K))) {
        var ini2 = m.index + m[1].length, c2 = classeData(K.slice(Math.max(0, ini2 - 48), ini2));
        if (+m[4] < 1990 && c2.p < 99) c2 = { p: 99, o: 'nascimento' };
        cands.push({ p: c2.p, o: c2.o, d: +m[2], m: MESES[m[3]], a: +m[4], s: dois(+m[2]) + '/' + dois(MESES[m[3]]) + '/' + m[4].slice(2), ord: i * 1000 + ini2 });
      }
      // só mês/ano rotulado ("Data: 11/2026")
      re = /(DATA|REALIZADO EM|COLETA|EXAME)[^0-9]{0,12}(?:^|[^0-9\/])(\d{1,2})\/(\d{4})(?![\/0-9])/g;
      while ((m = re.exec(K))) {
        if (+m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1990) cands.push({ p: 5, o: 'mês/ano', s: dois(+m[2]) + '/' + m[3].slice(2), ord: i * 1000 + m.index });
      }
    }
    var validos = cands.filter(function (c) { return c.p < 99; });
    if (!validos.length) return { data: '', origem: '', aviso: 'Data do exame não encontrada — preencha entre os parênteses.' };
    validos.sort(function (a, b) { return a.p - b.p || a.ord - b.ord; });
    var best = validos[0];
    if (best.p === 4) {
      var distintas = validos.filter(function (c) { return c.p === 4; }).map(function (c) { return c.s; }).filter(function (s, i, arr) { return arr.indexOf(s) === i; });
      if (distintas.length > 1) return { data: best.s, origem: 'inferida', aviso: 'Data inferida (primeira data do laudo, sem rótulo de coleta/realização) — conferir.' };
      return { data: best.s, origem: 'inferida', aviso: 'Data sem rótulo de coleta/realização — conferir.' };
    }
    if (best.p === 5) return { data: best.s, origem: best.o, aviso: 'Só mês/ano encontrado na data do exame.' };
    if (best.p === 3) return { data: best.s, origem: best.o, aviso: 'Usada a data de liberação (data da coleta não encontrada) — conferir.' };
    return { data: best.s, origem: best.o, aviso: '' };
  }

  /* ---------------- abreviações (laudos narrativos) ---------------- */
  var ABREV = [
    [/INSUFICI[ÊE]NCIA MITRAL/g, 'IM'], [/INSUFICI[ÊE]NCIA A[ÓO]RTICA/g, 'IAO'], [/INSUFICI[ÊE]NCIA (TRIC[ÚU]SPIDE|TRICUSP[ÍI]DEA|TRICÚSPIDE)/g, 'IT'],
    [/INSUFICI[ÊE]NCIA PULMONAR/g, 'IP'], [/REFLUXO MITRAL/g, 'IM'],
    [/DISFUN[ÇC][ÃA]O DIAST[ÓO]LICA (DO VE |DO VENTR[ÍI]CULO ESQUERDO )?(DE |DO )?GRAU (I{1,3}|[123])\b/g, function (m) { var g = /GRAU\s+(\S+)/.exec(m)[1]; return 'DD GRAU ' + ({ '1': 'I', '2': 'II', '3': 'III' }[g] || g); }],
    [/HIPERTROFIA VENTRICULAR ESQUERDA/g, 'HVE'], [/SOBRECARGA (VENTRICULAR ESQUERDA|DE VENTR[ÍI]CULO ESQUERDO|DO VENTR[ÍI]CULO ESQUERDO)/g, 'SVE'],
    [/BLOQUEIO (COMPLETO |INCOMPLETO )?DE RAMO DIREITO|BLOQUEIO (COMPLETO |INCOMPLETO )?DO RAMO DIREITO/g, function (m) { return /INCOMPLETO/.test(m) ? 'BRD INCOMPLETO' : 'BRD'; }],
    [/BLOQUEIO (COMPLETO |INCOMPLETO )?DE RAMO ESQUERDO|BLOQUEIO (COMPLETO |INCOMPLETO )?DO RAMO ESQUERDO/g, function (m) { return /INCOMPLETO/.test(m) ? 'BRE INCOMPLETO' : 'BRE'; }],
    [/BLOQUEIO ATRIOVENTRICULAR (DE )?(1[ºO°]?|PRIMEIRO) GRAU/g, 'BAV 1 GRAU'], [/BLOQUEIO ATRIOVENTRICULAR (DE )?(2[ºO°]?|SEGUNDO) GRAU/g, 'BAV 2 GRAU'],
    [/BLOQUEIO ATRIOVENTRICULAR TOTAL/g, 'BAVT'],
    [/BLOQUEIO DIVISIONAL ANTERO-?SUPERIOR( ESQUERDO)?|HEMIBLOQUEIO ANTERIOR ESQUERDO/g, 'BDAS'],
    [/ALTERA[ÇC](ÃO|ÕES) (DIFUSAS? )?(INESPEC[ÍI]FICAS? )?DA REPOLARIZA[ÇC][ÃA]O VENTRICULAR/g, 'ADRV'],
    [/[ÁA]REA ELETRICAMENTE INATIVA/g, 'AEI'],
    [/EXTRASS[ÍI]STOLES? SUPRAVENTRICULAR(ES)?/g, 'ESSV'], [/EXTRASS[ÍI]STOLES? VENTRICULAR(ES)?/g, 'ESV'],
    [/TAQUICARDIA ATRIAL N[ÃA]O SUSTENTADA/g, 'TANS'], [/TAQUICARDIA PAROX[ÍI]STICA SUPRAVENTRICULAR/g, 'TPSV'],
    [/TAQUICARDIA VENTRICULAR N[ÃA]O SUSTENTADA/g, 'TVNS'],
    [/PRESS[ÃA]O SIST[ÓO]LICA (DA |DE )?ART[ÉE]RIA PULMONAR/g, 'PSAP'],
    [/FRA[ÇC][ÃA]O DE EJE[ÇC][ÃA]O/g, 'FE'],
    [/VENTR[ÍI]CULO ESQUERDO/g, 'VE'], [/VENTR[ÍI]CULO DIREITO/g, 'VD'], [/[ÁA]TRIO ESQUERDO/g, 'AE'], [/[ÁA]TRIO DIREITO/g, 'AD'],
    [/MILIMETROS DE MERC[ÚU]RIO|MMHG/g, 'MMHG']
  ];
  function abreviar(s) { var t = up(s); ABREV.forEach(function (a) { t = t.replace(a[0], a[1]); }); return t; }
  function frases(texto) {
    var t = limpaEspacos(String(texto).replace(/-\s*\n\s*(?=[a-zà-ÿ])/g, '').replace(/\n/g, ' '));
    if (!t) return [];
    return t.split(/(?:\.\s+|;\s+|\.$)/).map(function (f) { return f.replace(/^[\s\-•*·:]+/, '').trim(); }).filter(function (f) { return f.replace(/[^A-Za-zÀ-ÿ0-9]/g, '').length > 1; });
  }

  /* ---------------- seções do laudo ---------------- */
  var RE_PARADA = /^\s*[|]*\s*(DR\.?\s|DRA\.?\s|DR\(A\)|CRM|RQE|MEDIC[OA] RESPONSAVEL|MEDIC[OA] EXECUTANTE|RESPONSAVEL( TECNICO)?\s*:|ASSINAD|ASSINATURA|LAUDO (ASSINADO|LIBERADO|EMITIDO)|EXAME LIBERADO|LIBERADO (POR|EM)|CONFERIDO|PAGINA\s*\d|PAG\.?\s*\d|NOTA\s*:|OBSERVAC|OBS\s*:|REFERENCIAS?\b|METODO|ESTE LAUDO|ESTE EXAME|DOCUMENTO ASSINADO|VALIDE|CODIGO DE VERIFICA|HTTPS?:|WWW\.|DATA DA (IMPRESS|LIBERA)|IMPRESSO EM)/;
  var RE_TITULO_SECAO = /^\s*(CONCLUSAO|CONCLUSOES|IMPRESSAO( DIAGNOSTICA)?|OPINIAO|DIAGNOSTICO|COMENTARIOS?( FINAIS)?|LAUDO CONCLUSIVO|RESUMO)\b\s*[:\-]?\s*/;
  var RE_TITULO_ACHADOS = /^\s*(ACHADOS|RELATORIO|ANALISE|DESCRICAO|LAUDO|RESULTADO|ESTUDO)\b\s*[:\-]?\s*/;
  function secao(linhas, reTitulo, max) {
    var i, j, out = [];
    for (i = 0; i < linhas.length; i++) {
      var K = chave(linhas[i]), m = reTitulo.exec(K);
      if (!m) continue;
      var resto = linhas[i].slice(m[0].length).trim();
      if (resto && /[A-Z]{3,}|\d/.test(chave(resto))) out.push(resto); // ignora lixo de OCR ao lado do título
      for (j = i + 1; j < linhas.length && out.length < (max || 14); j++) {
        var Kj = chave(linhas[j]);
        if (RE_PARADA.test(Kj) || RE_ID_LINHA.test(Kj)) break;
        if (j > i + 1 && (RE_TITULO_SECAO.test(Kj) || RE_TITULO_ACHADOS.test(Kj)) && Kj.trim().length < 30) break;
        if (linhas[j].trim()) out.push(linhas[j].trim());
      }
      if (out.length) return out.join('\n');
    }
    return '';
  }
  function ehLinhaMedida(K) { return (K.match(/:/g) || []).length >= 2 || /\b\d+\s*(MS|MM|CM|BPM|MMHG|%)\b.*\b\d+\s*(MS|MM|CM|BPM|MMHG|%)\b/.test(K); }
  // texto narrativo sem cabeçalho de conclusão: linhas depois da identificação, sem medidas
  function corpoNarrativo(linhas, ignorar) {
    var out = [], i;
    for (i = 0; i < linhas.length; i++) {
      var L = linhas[i].trim(), K = chave(L);
      if (!L) continue;
      if (RE_PARADA.test(K)) { if (out.length) break; else continue; }
      if (RE_ID_LINHA.test(K) || /\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}/.test(K) && K.length < 60) continue;
      if (ignorar && ignorar.test(K) && K.length < 80) continue;
      if (ehLinhaMedida(K)) continue;
      if (/^[A-Z ()\/\-]+$/.test(K) && K.length < 60 && !/[.]/.test(K)) continue; // títulos
      out.push(L);
      if (out.length >= 10) break;
    }
    return out.join('\n');
  }
  function conclusaoDe(linhas, ignorar) {
    return secao(linhas, RE_TITULO_SECAO) || secao(linhas, RE_TITULO_ACHADOS) || corpoNarrativo(linhas, ignorar);
  }
  var RE_NORMAL_FRASE = /^(RITMO SINUSAL|SINUSAL|EIXO (ELETRICO )?(DO QRS )?(NORMAL|DENTRO)|SEM ALTERAC|AUSENCIA DE ALTERAC|DENTRO DOS LIMITES|DENTRO DA NORMALIDADE|ECG NORMAL|ELETROCARDIOGRAMA (DENTRO|NORMAL)|TRACADO NORMAL|EXAME NORMAL|NORMAL$|CAMARAS CARDIACAS (COM |DE )?DIMENSOES NORMAIS|CAVIDADES (CARDIACAS )?(COM |DE )?DIMENSOES NORMAIS|DIMENSOES CAVITARIAS NORMAIS|FUNCAO SISTOLICA (GLOBAL )?(DO VE |DO VENTRICULO ESQUERDO |BIVENTRICULAR |DOS VENTRICULOS )?(PRESERVADA|NORMAL)|FUNCAO (SISTOLICA )?BIVENTRICULAR PRESERVADA|VALVAS (CARDIACAS )?(SEM ALTERACOES|NORMAIS|DE ASPECTO NORMAL)|PERICARDIO (SEM ALTERACOES|NORMAL|LIVRE)|AUSENCIA DE DERRAME|SEM DERRAME|FREQUENCIA CARDIACA|FC\b|PR\b|QRS\b|QT\b|ONDA P\b)/;
  var RE_NORMAL_LIVRE = /(CAMARAS CARDIACAS (COM |DE )?DIMENSOES NORMAIS|CAVIDADES (CARDIACAS )?(COM |DE )?DIMENSOES NORMAIS|DIMENSOES CAVITARIAS NORMAIS|FUNCAO SISTOLICA (GLOBAL )?(DO VE |DO VENTRICULO ESQUERDO |BIVENTRICULAR )?(PRESERVADA|NORMAL)|EIXO ELETRICO NORMAL|SEM ALTERACOES DA REPOLARIZACAO)/;
  function resumirConclusao(texto, opts) {
    opts = opts || {};
    var fs = [], manter = [], tirouNormal = false;
    // frase "normal" grudada com achado (OCR trocou ponto por vírgula): avalia cada trecho separado
    var RE_ACHADO = /HIPERTROF|DILAT|INSUFIC|ESTENOS|REDUZ|DEPRIM|DISCRET|LEVE\b|MODERAD|IMPORTANT|ALTERA|ESPESS|CALCIF|PLACA|DISFUN|ECTASIA|ANEURISM|SOBRECARGA|BLOQUEIO|ESTEATOSE|NODUL|CISTO|DERRAME|ACINESIA|HIPOCINESIA|DISCINESIA|REALCE|FIBRILA|EXTRASSIST/;
    frases(texto).forEach(function (f) {
      var K = chave(f);
      if (opts.tirarNormais && (RE_NORMAL_FRASE.test(K.replace(/^[\s\-•*]+/, '')) || RE_NORMAL_LIVRE.test(K)) && RE_ACHADO.test(K) && /,|\s(?=[A-ZÀ-Ü][a-zà-ü])/.test(f)) {
        f.split(/,\s*|\s+(?=(?:Hipertrof|Dilata|Insufici|Estenose|Fun[çc][ãa]o|Disfun|Ectasia|Placa|Calcifica|Espessamento|Sobrecarga|Bloqueio|Valva|Ventr[ií]culo|[ÁA]trio|Aorta)\b)/).forEach(function (p) { if (p && p.trim()) fs.push(p.trim()); });
      } else fs.push(f);
    });
    fs.forEach(function (f) {
      var K = chave(f).replace(/^[\s\-•*]+/, '');
      if (opts.tirarNormais && ((RE_NORMAL_FRASE.test(K) && !RE_ACHADO.test(K.replace(RE_NORMAL_FRASE, ''))) || (RE_NORMAL_LIVRE.test(K) && K.length < 75 && !/NAO |DISCRET|LEVE|MODERAD|IMPORTANT|HIPERTROF|DILAT|INSUFIC|ESTENOS|REDUZ|DEPRIM/.test(K.replace(RE_NORMAL_LIVRE, ''))))) { tirouNormal = true; return; }
      if (opts.excluir && opts.excluir.test(K)) return;
      // lixo de OCR (sem nenhuma palavra de 4+ letras e sem abreviatura conhecida) não entra
      var ab = chave(abreviar(f));
      if (!/[A-Z]{4,}/.test(K) && !/\b(IM|IAO|IT|IP|HVE|SVE|SAE|BRD|BRE|BAV|BDAS|ADRV|AEI|ESV|ESSV|TANS|TPSV|PSAP|FA|FE|VE|VD|AE|AD|DD)\b/.test(ab)) return;
      manter.push(semPontoFinal(abreviar(f)));
    });
    if (!manter.length && tirouNormal && opts.normalSeVazio) return opts.normalSeVazio;
    return manter.join('. ');
  }

  /* ---------------- laboratoriais ---------------- */
  // ordem típica do Marcell; ver = só para decidir HMG OK (não sai na linha)
  var ANALITOS = [
    { s: 'NÃO HDL', re: /^(COLESTEROL )?(NAO|NON)[ \-]?HDL( COLESTEROL)?(?![A-Z])/, risco: true, pl: [20, 600] },
    { s: 'HBA1C', re: /^(HEMOGLOBINA GLICADA|HEMOGLOBINA GLICOSILADA|HEMOGLOBINA A1C|HB ?A1C|HB GLICADA|HB GLICOSILADA|A1C|GLICO-?HEMOGLOBINA)(?![A-Z])/, pl: [3, 20] },
    { s: 'NTPROBNP', re: /^(NT[ \-]?PRO[ \-]?BNP|PRO[ \-]?BNP|PEPTIDEO NATRIURETICO.{0,20}N[ \-]?TERMINAL|N[ \-]TERMINAL PRO)(?![A-Z])/, pl: [1, 100000] },
    { s: 'BNP', re: /^(BNP|PEPTIDEO NATRIURETICO (TIPO )?B|PEPTIDEO NATRIURETICO CEREBRAL)(?![A-Z])/, pl: [1, 10000] },
    { s: 'GLIC', re: /^(GLICOSE|GLICEMIA)(?![A-Z])/, excl: /MEDIA ESTIMADA|POS[ \-]?PRANDIAL|CURVA|TOLERANCIA|APOS|\d\s*H(ORA)?S?\b.*(APOS|SOBRECARGA)|SOBRECARGA|URIN/, pl: [20, 1000] },
    { s: 'CR', re: /^(CREATININA)(?![A-Z])/, excl: /CLEARANCE|DEPURACAO|URINA|URINARIA|RELACAO|ALBUMINA|ESTIMAD|FILTRACAO|TFG/, pl: [0.1, 20] },
    { s: 'UR', re: /^(UREIA|URÉIA|UREIA SERICA)(?![A-Z])/, excl: /URINA|URINARIA|CLEARANCE|NITROGENIO/, pl: [3, 400] },
    { s: 'CT', re: /^(COLESTEROL TOTAL|COLESTEROL(?=\s*[:.]?\s*\d))(?![A-Z])/, pl: [40, 700] },
    { s: 'HDL', re: /^(COLESTEROL )?HDL([ \-]COLESTEROL)?(?![A-Z])|^COLESTEROL (DE )?ALTA DENSIDADE/, pl: [5, 200] },
    { s: 'LDL', re: /^(COLESTEROL )?LDL([ \-]COLESTEROL)?(?![A-Z])|^COLESTEROL (DE )?BAIXA DENSIDADE/, risco: true, pl: [5, 600] },
    { s: 'TRIGL', re: /^(TRIGLICER\w*|TRIGLICERIDIOS|TG)(?![A-Z])/, pl: [15, 6000] },
    { s: 'AU', re: /^(ACIDO URICO|URATO)(?![A-Z])/, excl: /URINA/, pl: [0.5, 20] },
    { s: 'K', re: /^(POTASSIO|K\+?(?=\s*[:=]\s*\d))(?![A-Z])/, excl: /URINA/, pl: [1.5, 9] },
    { s: 'NA', re: /^(SODIO|NA\+?(?=\s*[:=]\s*\d))(?![A-Z])/, excl: /URINA/, pl: [100, 185] },
    { s: 'MG', re: /^(MAGNESIO)(?![A-Z])/, pl: [0.5, 6] },
    { s: 'CA', re: /^(CALCIO( TOTAL| SERICO)?)(?![A-Z])/, excl: /IONIC|IONIZ|ESCORE|URINA/, pl: [4, 16] },
    { s: 'TGP', re: /^(TGP|ALT(?=[\s:(\-])|ALANINA AMINOTRANSFERASE|AMINOTRANSFERASE DE ALANINA|TRANSAMINASE (GLUTAMICO[ \-])?PIRUVICA)/, pl: [1, 5000] },
    { s: 'TGO', re: /^(TGO|AST(?=[\s:(\-])|ASPARTATO AMINOTRANSFERASE|AMINOTRANSFERASE DE ASPARTATO|TRANSAMINASE (GLUTAMICO[ \-])?OXALACETICA)/, pl: [1, 5000] },
    { s: 'GGT', re: /^(GAMA[ \-]?GT|GAMA[ \-]?GLUTAMIL ?(TRANSFERASE|TRANSPEPTIDASE)|GGT)(?![A-Z])/, pl: [1, 5000] },
    { s: 'FAL', re: /^(FOSFATASE ALCALINA)(?![A-Z])/, pl: [5, 3000] },
    { s: 'CK', re: /^(CPK|CK(?![\s\-]*MB)|CREATINO-?FOSFOQUINASE|CREATINO-?QUINASE|CREATINA ?(FOSFO)?QUINASE|CREATINOFOSFOCINASE)(?![A-Z])/, excl: /\bMB\b/, pl: [5, 50000] },
    { s: 'TSH', re: /^(TSH|HORMONIO TIREOESTIMULANTE|HORMONIO TIREO-?ESTIMULANTE|TIREOTROFINA)(?![A-Z])/, excl: /RECEPTOR|TRAB|ANTI/, pl: [0.001, 200] },
    { s: 'T4L', re: /^(T4 LIVRE|T4L|TIROXINA LIVRE|FT4)(?![A-Z])/, pl: [0.1, 10] },
    { s: 'B12', re: /^(VITAMINA B ?12|VIT\.? B ?12|COBALAMINA|CIANOCOBALAMINA)(?![A-Z0-9])/, pl: [50, 5000] },
    { s: 'VITD', re: /^(25[\s\-]*(\(?OH\)?|HIDROXI)[\s\-]*(VITAMINA|VIT\.?)\s*D\d?|VITAMINA\s*D\d?(\s*[,\-(]?\s*25[\s\-]*(\(?OH\)?|HIDROXI(VITAMINA)?)\)?)?(\s*TOTAL)?|25\s*\(?OH\)?\s*D\d?)(?![A-Z])/, excl: /1[,.]25/, pl: [2, 200] },
    { s: 'FERRITINA', re: /^(FERRITINA)(?![A-Z])/, pl: [1, 20000] },
    { s: 'FERRO', re: /^(FERRO( SERICO)?)(?![A-Z])/, excl: /CAPACIDADE|SATURACAO|LIGACAO|FERRITINA/, pl: [5, 500] },
    { s: 'IST', re: /^(INDICE DE SATURACAO (DA |DE )?TRANSFERRINA|SATURACAO (DA |DE )?TRANSFERRINA|IST|SAT\.? (DA )?TRANSF\w*)(?![A-Z])/, pct: true, pl: [1, 100] },
    { s: 'PCR', re: /^(PCR( ULTRA[ \-]?SENSIVEL| US| -US| T)?|PROTEINA C REATIVA( ULTRA[ \-]?SENSIVEL| QUANTITATIVA)?)(?![A-Z])/, excl: /RT-PCR|PCR PARA|COVID|SARS|DNA|RNA|HPV/, pl: [0.01, 500] },
    { s: 'APOB', re: /^(APOLIPOPROTEINA B|APO ?B|APO-B)(?![A-Z0-9])/, pl: [10, 400] },
    { s: 'LPa', re: /^(LIPOPROTEINA\s*\(?A\)?|LP\s*\(A\)|LPA)(?![A-Z])/, pl: [0.1, 1000] },
    { s: 'PSAT', re: /^(PSA TOTAL|PSA|ANTIGENO PROSTATICO ESPECIFICO( TOTAL)?)(?![A-Z])/, excl: /LIVRE|RELACAO/, pl: [0.001, 5000] },
    { s: 'MICROALB', re: /^(MICROALBUMINURIA|MICROALBUMINA|ALBUMINA (NA )?URINA\w*|ALBUMINURIA|RELACAO ALBUMINA ?\/ ?CREATININA|RAC)(?![A-Z])/, pl: [0.1, 10000] },
    { s: 'TTPA', re: /^(TTPA?|TEMPO DE TROMBOPLASTINA PARCIAL( ATIVADA)?|KPTT|APTT)(?![A-Z])/, coag: true, pl: [10, 200] },
    { s: 'RNI', re: /^(RNI|INR|R\.N\.I\.?)(?![A-Z])/, coag: true, pl: [0.5, 15] },
    // hemograma
    { s: 'HB', re: /^(HEMOGLOBINA|HB|HGB)(?![A-Z0-9])/, excl: /GLIC|A1C|FETAL|URINA/, hmg: true, pl: [3, 25] },
    { s: 'HT', re: /^(HEMATOCRITO|HT|HCT|HTC)(?![A-Z])/, hmg: true, pl: [8, 75] },
    { s: 'VCM', re: /^(VCM|VOLUME CORPUSCULAR MEDIO|V\.C\.M\.?)(?![A-Z])/, hmg: true, pl: [40, 150] },
    { s: 'HCM', re: /^(HCM|HEMOGLOBINA CORPUSCULAR MEDIA|H\.C\.M\.?)(?![A-Z])/, hmg: true, pl: [10, 50] },
    { s: 'RDW', re: /^(RDW(-CV)?)(?![A-Z])/, hmg: true, pl: [5, 40] },
    { s: 'LEU', re: /^(LEUCOCITOS( TOTAIS)?|GLOBULOS BRANCOS|WBC)(?![A-Z])/, hmg: true, leu: true, pl: [300, 300000] },
    { s: 'PLQ', re: /^(PLAQUETAS|CONTAGEM DE PLAQUETAS|PLT)(?![A-Z])/, hmg: true, plq: true, pl: [2000, 3000000] },
    { s: 'HEMACIAS', re: /^(HEMACIAS|ERITROCITOS|GLOBULOS VERMELHOS|RBC)(?![A-Z])/, hmg: true, ver: true, pl: [1, 9] },
    { s: 'CHCM', re: /^(CHCM|C\.H\.C\.M\.?|CONCENTRACAO DE HEMOGLOBINA CORPUSCULAR MEDIA)(?![A-Z])/, hmg: true, ver: true, pl: [20, 45] }
  ];
  var ORDEM = ['HMG', 'HB', 'HT', 'VCM', 'HCM', 'RDW', 'LEU', 'PLQ', 'GLIC', 'HBA1C', 'CR', 'UR', 'CT', 'HDL', 'LDL', 'NÃO HDL', 'TRIGL', 'AU', 'K', 'NA', 'MG', 'CA', 'TGP', 'TGO', 'GGT', 'FAL', 'CK', 'TSH', 'T4L', 'B12', 'VITD', 'FERRITINA', 'FERRO', 'IST', 'PCR', 'APOB', 'LPa', 'PSAT', 'NTPROBNP', 'BNP', 'MICROALB', 'TTPA', 'RNI', 'EAS', 'URC', 'PPF', 'SOF'];
  var HMG_SAIDA = ['HB', 'HT', 'VCM', 'HCM', 'RDW', 'LEU', 'PLQ'];
  var RE_SECAO_EAS = /^(URINA (TIPO )?(I|1|ROTINA)\b|URINA I\b|EAS\b|URINALISE|SUMARIO DE URINA|ELEMENTOS ANORMAIS|EXAME (QUALITATIVO )?DE URINA|ANALISE (FISICA|QUIMICA|FISICO-QUIMICA) DA URINA|SEDIMENTOSCOPIA|SEDIMENTO URINARIO|URINA TIPO)/;
  var RE_SECAO_URC = /^(UROCULTURA|CULTURA DE URINA|URINOCULTURA)/;
  var RE_SECAO_PPF = /^(PARASITOLOGICO|EXAME PARASITOLOGICO|PROTOPARASITOLOGICO|PPF\b|PARASITOLOGIA)/;
  var RE_SECAO_SOF = /^(SANGUE OCULTO|PESQUISA DE SANGUE OCULTO|SOF\b)/;
  var RE_SECAO_HMG = /^(HEMOGRAMA|ERITROGRAMA|LEUCOGRAMA|PLAQUETOGRAMA|SERIE (VERMELHA|BRANCA))/;
  var RE_SECAO_OUTRA = /^(COAGULOGRAMA|TEMPO DE PROTROMBINA|BIOQUIMICA|HORMONIOS|LIPIDOGRAMA|PERFIL LIPIDICO|IMUNOLOGIA)/;

  var RE_UNIDADE = /^\s*(MG|G\/|G\b|U\/|UI|U\b|NG|PG|MEQ|MMOL|NMOL|UMOL|MCG|FL\b|%|MIL|\/MM|\/UL|\/ΜL|\/µL|X\s*10|SEG|S\b|MUI|ΜUI|µUI|UUI|PMOL|MMHG|MM\b)/;
  function acharAnalito(K) {
    var k = K.replace(/^[\s|*•·\-–.>]+/, ''), off = K.length - k.length, i, a, m;
    for (i = 0; i < ANALITOS.length; i++) {
      a = ANALITOS[i]; m = a.re.exec(k);
      if (m && !(a.excl && a.excl.test(k))) return { a: a, fim: off + m[0].length };
    }
    return null;
  }
  // primeiro valor numérico do trecho (ignora números colados a letras: HbA1c, T4, B12; datas)
  function acharValor(texto) {
    var K = chave(texto), re = /(<=|>=|<|>|≤|≥|INFERIOR A|SUPERIOR A|MENOR QUE|MAIOR QUE|ATE)?\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/g, m;
    while ((m = re.exec(K))) {
      var ini = m.index + m[0].length - m[2].length, antes = K.charAt(ini - 1), depois = K.slice(ini + m[2].length, ini + m[2].length + 6);
      if (/[A-Z0-9]/.test(antes) && !m[1]) continue;
      if (/^[\/.\-]\d{1,2}[\/.\-]?\d{0,4}/.test(depois) && /^[\/\-]/.test(depois)) continue; // data
      if (/^\s*ANOS/.test(depois)) continue;
      if (/^[A-Z]/.test(depois.charAt(0)) && !/^(MG|G\/|U|UI|NG|PG|MEQ|MMOL|NMOL|FL|%|MIL|MM|X|S\b|SEG|MIU|ΜU|µ)/.test(depois)) continue; // "1A", "4B"
      var n = lerNum(m[2]); if (!n) continue;
      var comp = '';
      if (m[1]) comp = /<|INFERIOR|MENOR|≤|ATE/.test(m[1]) ? '<' : '>';
      return { n: n, comp: comp, fim: ini + m[2].length, ini: ini - (m[1] ? m[0].length - m[2].length : 0) };
    }
    return null;
  }
  // referência: {min,max,incMin,incMax} ou {inseguro:motivo}
  function analisarRef(txt, sexo) {
    var K = chave(txt).replace(/X\s*10\s*\^?\s*[0-9³⁶]+/g, ' ');
    if (!K.trim()) return null;
    // escolhe o segmento do sexo, se houver
    var segSexo = /(HOMENS?|MASCULINO|MULHERES?|FEMININO)\s*[:\-]?/g, m;
    if (segSexo.test(K)) {
      if (!sexo) return { inseguro: 'referência depende do sexo' };
      var alvo = sexo === 'M' ? /(HOMENS?|MASCULINO)\s*[:\-]?\s*([^A-Z]*)/ : /(MULHERES?|FEMININO)\s*[:\-]?\s*([^A-Z]*?(?:ATE|A|DE)?[^A-Z]*)/;
      var ms = alvo.exec(K.replace(/\bA\b|\bATE\b|\bDE\b/g, function (x) { return x.toLowerCase(); }));
      if (!ms) return { inseguro: 'referência depende do sexo' };
      K = ms[2].toUpperCase();
    }
    var cat = /(NORMAL|DESEJAVEL|OTIMO|ADEQUADO|SATISFATORIO|NAO REAGENTE)\s*[:\-]?\s*/.exec(K);
    if (cat) {
      K = K.slice(cat.index + cat[0].length);
      var corte = /(LIMITROFE|ELEVADO|ALTO|MUITO ALTO|PRE-?DIABET|DIABET|INSUFICIEN|DEFICIEN|ATENCAO|RISCO|BAIXO|;|\|)/.exec(K);
      if (corte) K = K.slice(0, corte.index);
    } else if (/RISCO|CATEGORIA|ALVO|META|LIMITROFE|CRIANC|ADOLESC|GESTANT|FASE|PRE-?DIABET|DIABETES|INSUFICIEN|DEFICIEN|SUFICIEN|TOLERANCIA|IDADE|\d+\s*A\s*\d+\s*ANOS/.test(K)) {
      return { inseguro: 'referência por categoria/risco' };
    }
    var faixas = [], re;
    re = /(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(?:A|À|-|ATE)\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(?![\/0-9])/g;
    while ((m = re.exec(K))) { var a = lerNum(m[1]), b = lerNum(m[2]); if (a && b && a.v < b.v) faixas.push({ min: a.v, max: b.v, incMin: true, incMax: true }); }
    if (!faixas.length) {
      re = /(<=|≤|<|MENOR QUE|INFERIOR A|ATE|ABAIXO DE|MENOR OU IGUAL A)\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/g;
      while ((m = re.exec(K))) { var c = lerNum(m[2]); if (c) faixas.push({ max: c.v, incMax: /=|≤|ATE|IGUAL/.test(m[1]) }); }
      re = /(>=|≥|>|MAIOR QUE|SUPERIOR A|ACIMA DE|MAIOR OU IGUAL A)\s*(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/g;
      while ((m = re.exec(K))) { var d = lerNum(m[2]); if (d) faixas.push({ min: d.v, incMin: /=|≥|IGUAL/.test(m[1]) }); }
    }
    if (!faixas.length) return null;
    var f0 = JSON.stringify(faixas[0]);
    if (faixas.some(function (f) { return JSON.stringify(f) !== f0; })) return { inseguro: 'mais de uma faixa de referência' };
    return faixas[0];
  }
  function foraDaRef(v, r) {
    if (!r || r.inseguro) return null;
    if (r.min != null && (r.incMin ? v < r.min : v <= r.min)) return 'baixo';
    if (r.max != null && (r.incMax ? v > r.max : v >= r.max)) return 'alto';
    return 'normal';
  }
  // referência com escala incompatível com o valor (OCR perdeu a vírgula: "13,5 a 17,5" → "135a175")
  function refPlausivel(v, r) {
    if (!r || r.inseguro) return true;
    if (r.min != null && r.min > 0 && v < r.min / 5) return false;
    if (r.max != null && r.max > 0 && v > r.max * 100) return false;
    if (r.min == null && r.max != null && r.max > 0 && v < r.max / 1000) return false;
    return true;
  }
  var RE_FLAG = /(^|[\s(\[])(ALTO|ALTA|ELEVADO|ELEVADA|AUMENTADO|AUMENTADA|BAIXO|BAIXA|DIMINUIDO|DIMINUIDA|REDUZIDO|ALTERADO|ANORMAL|H|L|↑|↓)(?=$|[\s)\]])|[*↑↓!]/;
  var RE_CRIT = /CRITICO|PANICO|VALOR CRITICO|ALERTA/;
  function sexoDoLaudo(texto) {
    var m = /SEXO\s*[:\-]?\s*(MASCULINO|FEMININO|M|F)\b/.exec(chave(texto));
    return m ? m[1].charAt(0) : '';
  }

  function lerLaboratorio(linhas, ctxTexto) {
    var sexo = sexoDoLaudo(ctxTexto || linhas.join('\n'));
    var res = {}, ordemLida = [], ctx = '', blocos = { EAS: [], URC: [], PPF: [], SOF: [] }, pend = null, i;
    function guardar(a, val, refTxt, flagTxt, linhaOrig) {
      if (res[a.s]) return;
      var n = val.n, v = n.v, s = n.s;
      if (a.leu && v < 300) { v = Math.round(v * 1000); s = String(v); } else if (a.leu) { v = Math.round(v); s = String(v); }
      if (a.plq && v < 3000) { v = v * 1000; }
      if (a.plq) s = milharPonto(v);
      var item = { a: a, v: v, s: s, comp: val.comp, ref: null, flag: '', linha: linhaOrig };
      var fk = chave(flagTxt || '');
      if (RE_CRIT.test(fk)) item.flag = '**';
      else if (RE_FLAG.test(fk)) item.flag = '*';
      item.ref = refTxt ? analisarRef(refTxt, sexo) : null;
      // plaquetas/leucócitos com referência em "mil/mm³" ou "x10³"
      if (item.ref && !item.ref.inseguro && (a.plq || a.leu)) ['min', 'max'].forEach(function (k) { if (item.ref[k] != null && item.ref[k] < (a.plq ? 3000 : 300)) item.ref[k] = item.ref[k] * 1000; });
      item.refTxt = refTxt || '';
      res[a.s] = item; ordemLida.push(a.s);
    }
    function refAdiante(j0) {
      var partes = [], j;
      for (j = j0; j < linhas.length && j < j0 + 6; j++) {
        var K = chave(linhas[j]).trim();
        if (!K) continue;
        if (acharAnalito(K) || RE_SECAO_EAS.test(K) || RE_SECAO_HMG.test(K) || RE_SECAO_OUTRA.test(K)) break;
        if (/REFER|V\.?\s?R\.?\b|INTERVALO|NORMAL|DESEJAVEL|OTIMO|ADULTOS?|HOMENS?|MULHERES?/.test(K) || /^[<>≤≥]?\s*(ATE\s*)?\d[\d.,]*\s*(A|-|ATE)?\s*\d*[\d.,]*\s*[A-Z\/%µ³]*\s*$/.test(K)) partes.push(linhas[j]);
      }
      return partes.join('; ');
    }
    for (i = 0; i < linhas.length; i++) {
      var L = linhas[i], K = chave(L), Kt = K.replace(/^[\s|*•·\-–.>]+/, '').trim();
      if (!Kt) continue;
      if (RE_SECAO_EAS.test(Kt)) { ctx = 'EAS'; pend = null; continue; }
      if (RE_SECAO_URC.test(Kt)) { ctx = 'URC'; pend = null; blocos.URC.push(L); continue; }
      if (RE_SECAO_PPF.test(Kt)) { ctx = 'PPF'; pend = null; blocos.PPF.push(L); continue; }
      if (RE_SECAO_SOF.test(Kt)) { ctx = 'SOF'; pend = null; blocos.SOF.push(L); continue; }
      if (RE_SECAO_HMG.test(Kt) || RE_SECAO_OUTRA.test(Kt)) { ctx = RE_SECAO_HMG.test(Kt) ? 'HMG' : ''; pend = null; if (!/\d/.test(Kt)) continue; }
      // INR/RNI no meio da linha do tempo de protrombina
      var mi = /\b(INR|RNI)\b\s*[:=]?\s*(\d+[.,]\d+)/.exec(K);
      if (mi && !res.RNI && ctx !== 'EAS') {
        var aR = ANALITOS.filter(function (x) { return x.s === 'RNI'; })[0], posR = L.slice(mi.index + mi[0].length), mrR = /(\d[\d.,]*\s*(A|À|-|ATE)\s*\d)|<|>|MENOR|MAIOR|INFERIOR|SUPERIOR|\bATE\b/.exec(chave(posR));
        guardar(aR, { n: lerNum(mi[2]), comp: '' }, mrR ? posR.slice(mrR.index) : refAdiante(i + 1), mrR ? posR.slice(0, mrR.index) : posR.slice(0, 12), L);
      }
      var ach = acharAnalito(K);
      if (ctx === 'EAS' || ctx === 'URC' || ctx === 'PPF' || ctx === 'SOF') {
        // sai do bloco quando aparece um analito de sangue (não de urina)
        var deUrina = /^(COR|ASPECTO|DENSIDADE|PH|PROTEINA|GLICOSE|CETON|CORPOS|HEMOGLOBINA|SANGUE|BILIRRUBINA|UROBILINO|NITRITO|LEUCOCITO|HEMACIA|ERITROCITO|CELULAS|CILINDRO|CRISTA|BACTERIA|FLORA|MUCO|FILAMENTO|LEVEDURA|ESTERASE|MATERIAL|METODO|RESULTADO|MICRO|CONTAGEM|ANTIBIO|AMOSTRA|NAO|AUSENCIA|NEGATIV|POSITIV|OBS|PESQUISA|EXAME|AMOSTRA|CISTOS|OVOS|LARVAS|PROTOZ|HELMIN)/;
        var proxR = '';
        for (var jr = i + 1; jr < linhas.length && jr <= i + 2; jr++) { if (linhas[jr].trim()) { proxR = chave(linhas[jr]).replace(/^[\s|*•·\-–.>]+/, ''); break; } }
        var tituloSangue = ach && !acharValor(L.slice(ach.fim)) && /^(RESULTADO|VALOR)\b/.test(proxR);
        if (ach && (tituloSangue || (ctx !== 'EAS' && !ach.a.hmg) || (!deUrina.test(Kt) && !ach.a.hmg))) ctx = '';
        else { blocos[ctx].push(L); continue; }
      }
      if (ach) {
        var a = ach.a, resto = L.slice(ach.fim), Kr = chave(resto);
        var val = acharValor(resto), prox = '', jj;
        for (jj = i + 1; jj < linhas.length && jj <= i + 2; jj++) { if (linhas[jj].trim()) { prox = chave(linhas[jj]).replace(/^[\s|*•·\-–.>]+/, ''); break; } }
        if (val && /^(RESULTADO|VALOR)\b/.test(prox) && !RE_UNIDADE.test(chave(resto.slice(val.fim, val.fim + 10)))) val = null;
        if (!val) {
          // título do exame; o valor vem nas linhas seguintes (formato "GLICOSE" / "Resultado: 112 mg/dL")
          if (/^\s*E\s+FRAC|^\s*COMPLETO|^\s*E\s+/.test(Kr)) { pend = null; continue; }
          pend = { a: a, i: i };
          continue;
        }
        var pos = resto.slice(val.fim), refIni = -1, mref = /(\d[\d.,]*\s*(A|À|-|ATE)\s*\d)|<|>|≤|≥|MENOR|MAIOR|INFERIOR|SUPERIOR|\bATE\b|REFER|DESEJAVEL|NORMAL|OTIMO|CONFORME|HOMENS?|MULHERES?/.exec(chave(pos));
        if (mref) refIni = mref.index;
        var flagTxt = refIni >= 0 ? pos.slice(0, refIni) : pos.slice(0, 18);
        var refTxt = refIni >= 0 ? pos.slice(refIni) : refAdiante(i + 1);
        guardar(a, val, refTxt, flagTxt + ' ' + resto.slice(0, val.ini), L);
        pend = null;
        continue;
      }
      if (pend && i - pend.i <= 4) {
        var Kv = Kt.replace(/^(RESULTADO|RESULT|VALOR( ENCONTRADO)?|DOSAGEM|SORO|PLASMA)\b\s*[:\-]?\s*/, '');
        if (/^[<>≤≥]?\s*(INFERIOR A|SUPERIOR A|ATE)?\s*\d/.test(Kv) || /^(RESULTADO|VALOR)/.test(Kt)) {
          var val2 = acharValor(L);
          if (val2) {
            var pos2 = L.slice(val2.fim), mref2 = /(\d[\d.,]*\s*(A|À|-|ATE)\s*\d)|<|>|≤|≥|MENOR|MAIOR|INFERIOR|SUPERIOR|\bATE\b|REFER|DESEJAVEL|NORMAL|OTIMO|CONFORME|HOMENS?|MULHERES?/.exec(chave(pos2));
            var refIni2 = mref2 ? mref2.index : -1;
            guardar(pend.a, val2, refIni2 >= 0 ? pos2.slice(refIni2) : refAdiante(i + 1), refIni2 >= 0 ? pos2.slice(0, refIni2) : pos2.slice(0, 18), L);
            pend = null;
          }
        }
      }
    }
    return { res: res, ordemLida: ordemLida, blocos: blocos, sexo: sexo };
  }
  function lerEAS(linhas) {
    if (!linhas.length) return null;
    var campos = 0, achados = [], i;
    for (i = 0; i < linhas.length; i++) {
      var K = chave(linhas[i]).replace(/^[\s|*•·\-]+/, '');
      var m = /^(PROTEINAS?|GLICOSE|CETONAS?|CORPOS CETONICOS|HEMOGLOBINA|SANGUE|BILIRRUBINAS?|NITRITOS?|ESTERASE LEUCOCITARIA|LEUCOCITOS|HEMACIAS|ERITROCITOS|CILINDROS|BACTERIAS|FLORA BACTERIANA|CRISTAIS|UROBILINOGENIO|LEVEDURAS|CELULAS EPITELIAIS|MUCO|DENSIDADE|PH|COR|ASPECTO)\b\s*[:.\-]*\s*(.*)$/.exec(K);
      if (!m) continue;
      campos++;
      var nome = m[1], val = m[2].trim(), orig = linhas[i].replace(/^[\s|*•·\-]+/, '');
      if (/^(DENSIDADE|PH|COR|ASPECTO|CELULAS EPITELIAIS|MUCO|UROBILINOGENIO|CRISTAIS)$/.test(nome)) continue;
      if (/POSITIV|PRESENTE|\+|TRACOS|NUMEROS|AUMENTAD|ABUNDANTE|INUMERAS|ALTERAD|INCONTAVE/.test(val)) { achados.push(up(limpaEspacos(orig.replace(/\s*[:.\-]+\s*/, ' ')))); continue; }
      var num = /(\d+(?:[.,]\d+)?)\s*(A\s*(\d+))?\s*(\/?\s*CAMPO|P\/C|POR CAMPO|\/ML|\/ΜL|\/µL|\/UL|\/HPF)?/.exec(val);
      if (num && /LEUCOCITOS|HEMACIAS|ERITROCITOS/.test(nome)) {
        var x = parseFloat((num[3] || num[1]).replace(',', '.')), porMl = /ML|ΜL|µL|UL/.test(num[4] || val);
        var lim = porMl ? (nome === 'LEUCOCITOS' ? 10000 : 10000) : (nome === 'LEUCOCITOS' ? 5 : 3);
        if (x > lim) achados.push(up(limpaEspacos(orig.replace(/\s*[:.\-]+\s*/, ' '))));
      }
    }
    if (achados.length) return { texto: 'EAS: ' + achados.join(', '), aviso: 'EAS com achados — conferir no laudo.' };
    if (campos >= 3) return { texto: 'EAS NORMAL', aviso: '' };
    return { texto: '', aviso: 'EAS encontrado, mas não foi possível ler os campos — conferir.' };
  }
  function lerQualitativo(linhas, tipo) {
    if (!linhas.length) return null;
    var K = chave(linhas.join(' '));
    if (tipo === 'URC') {
      if (/NEGATIV|NAO HOUVE CRESCIMENTO|AUSENCIA DE CRESCIMENTO|SEM CRESCIMENTO|INFERIOR A 10|<\s*10\.?000|NAO FOI ISOLADO/.test(K)) return { texto: 'URC NEG', aviso: '' };
      var org = /(MICRO-?ORGANISMO|AGENTE|ISOLADO|IDENTIFICACAO)\s*(ISOLADO)?\s*[:\-]?[ \t]*([A-Z][A-Z .]{3,40})/.exec(chave(linhas.join('\n')));
      if (/POSITIV|UFC|ISOLAD/.test(K)) return { texto: 'URC POSITIVA' + (org ? ' (' + limpaEspacos(org[3]) + ')' : '') + '*', aviso: 'Urocultura positiva — conferir microrganismo e antibiograma no laudo.' };
      return { texto: '', aviso: 'Urocultura encontrada, sem resultado legível — conferir.' };
    }
    if (tipo === 'PPF') {
      if (/NAO FORAM (ENCONTRADOS|OBSERVADOS|VISUALIZADOS)|NEGATIV|AUSENCIA DE (OVOS|PARASITAS|CISTOS)/.test(K)) return { texto: 'PPF NORMAL', aviso: '' };
      var ach = /(CISTOS? DE|OVOS? DE|LARVAS? DE|TROFOZOITOS? DE)\s*([A-Z .]{3,40})/.exec(K);
      if (ach) return { texto: 'PPF: ' + limpaEspacos(ach[0]) + '*', aviso: 'Parasitológico positivo — conferir.' };
      return { texto: '', aviso: 'Parasitológico encontrado, sem resultado legível — conferir.' };
    }
    if (tipo === 'SOF') {
      if (/NEGATIV|NAO REAGENTE/.test(K)) return { texto: 'SOF:NEG', aviso: '' };
      if (/POSITIV|REAGENTE/.test(K)) return { texto: 'SOF:POSITIVO*', aviso: '' };
      return { texto: '', aviso: 'Sangue oculto encontrado, sem resultado legível — conferir.' };
    }
    return null;
  }
  function montarLabs(lab) {
    var res = lab.res, partes = {}, avisos = [], semRef = [], suspeitos = [], risco = [];
    function txtItem(it) {
      var est = foraDaRef(it.v, it.ref), flag = it.flag;
      if (!flag && (est === 'alto' || est === 'baixo')) flag = '*';
      var s = it.s;
      if (it.a.pct && !/%$/.test(s)) s += '%';
      return it.a.s + ':' + (it.comp || '') + s + (it.suspeito ? '?' : flag);
    }
    Object.keys(res).forEach(function (sig) {
      var it = res[sig], a = it.a;
      if (it.v < a.pl[0] || it.v > a.pl[1]) { suspeitos.push(a.s + ':' + it.s); it.ref = { inseguro: 'valor suspeito' }; it.suspeito = true; }
      else if (!refPlausivel(it.v, it.ref)) { it.ref = { inseguro: 'referência ilegível' }; if (!it.flag && !a.ver) semRef.push(a.s); }
      else if (a.risco && !it.flag) risco.push(a.s);
      else if (!it.flag && !a.ver && (!it.ref || it.ref.inseguro)) semRef.push(a.s);
      if (a.risco && !it.flag) it.ref = { inseguro: 'depende do risco' };
    });
    // hemograma
    var hmg = Object.keys(res).filter(function (s) { return res[s].a.hmg; });
    var coag = !!(res.TTPA || res.RNI);
    if (hmg.length) {
      var todosNormais = hmg.every(function (s) { var it = res[s]; return !it.flag && !it.suspeito && foraDaRef(it.v, it.ref) === 'normal'; });
      if (todosNormais && !coag) partes.HMG = 'HMG OK';
      else {
        HMG_SAIDA.forEach(function (s) { if (res[s]) partes[s] = txtItem(res[s]); });
        if (!todosNormais && hmg.some(function (s) { var it = res[s]; return !it.flag && foraDaRef(it.v, it.ref) === null; })) avisos.push('Hemograma aberto porque não deu para confirmar todos os valores pela referência — conferir.');
      }
    }
    Object.keys(res).forEach(function (s) { if (!res[s].a.hmg) partes[s] = txtItem(res[s]); });
    var eas = lerEAS(lab.blocos.EAS), urc = lerQualitativo(lab.blocos.URC, 'URC'), ppf = lerQualitativo(lab.blocos.PPF, 'PPF'), sof = lerQualitativo(lab.blocos.SOF, 'SOF');
    [['EAS', eas], ['URC', urc], ['PPF', ppf], ['SOF', sof]].forEach(function (p) { if (p[1]) { if (p[1].texto) partes[p[0]] = p[1].texto; if (p[1].aviso) avisos.push(p[1].aviso); } });
    var semRefSemHmg = semRef.filter(function (s) { return !(res[s] && res[s].a.hmg && partes.HMG); });
    if (risco.length) avisos.push(risco.join(' e ') + ': referência depende do risco cardiovascular — * não marcado, conferir.');
    if (semRefSemHmg.length) avisos.push('Referência não lida com segurança (* não marcado): ' + semRefSemHmg.join(', ') + '.');
    if (suspeitos.length) avisos.push('Valor fora do esperado, possível erro de leitura (marcado com ?): ' + suspeitos.join(', ') + ' — conferir no laudo.');
    var itens = ORDEM.filter(function (s) { return partes[s]; }).map(function (s) { return partes[s]; });
    return { texto: itens.join(' / '), avisos: avisos, n: itens.length };
  }

  /* ---------------- cardiológicos ---------------- */
  function sinal(n) { n = String(n).replace(/[\s−–]/g, '').replace(/^-/, '-'); if (/^[+\-]/.test(n)) return n.replace(/^\+0$|^-0$/, '0'); return +n === 0 ? '0' : '+' + n; }
  function ritmoDe(K) {
    var L = [[/FIBRILACAO ATRIAL/, 'FIBRILAÇÃO ATRIAL'], [/FLUTTER ATRIAL/, 'FLUTTER ATRIAL'], [/RITMO DE MARCA-?PASSO|MARCA-?PASSO (ARTIFICIAL|CARDIACO)|RITMO DE MP\b/, 'RITMO DE MARCAPASSO'], [/RITMO JUNCIONAL/, 'RITMO JUNCIONAL'],
      [/BRADICARDIA SINUSAL/, 'BRADICARDIA SINUSAL'], [/TAQUICARDIA SINUSAL/, 'TAQUICARDIA SINUSAL'], [/RITMO SINUSAL|\bSINUSAL\b/, 'SINUSAL']], i;
    for (i = 0; i < L.length; i++) if (L[i][0].test(K)) return L[i][1];
    return '';
  }
  var RE_RITMO_FRASE = /FIBRILACAO ATRIAL|FLUTTER ATRIAL|MARCA-?PASSO|RITMO JUNCIONAL|BRADICARDIA SINUSAL|TAQUICARDIA SINUSAL|^((COM|EM|APRESENTA(NDO)?|MOSTRA(NDO)?)\s+)?(RITMO )?SINUSAL\b(\s+(REGULAR|NORMAL))?$/;
  function lerECG(linhas) {
    var T = linhas.join('\n'), K = chave(T), avisos = [], m;
    var ritmo = ritmoDe(K);
    var eixo = '';
    m = /(S?[AÂ]QRS|EIXO( ELETRICO)?( DO)?( QRS)?( MEDIO)?( NO PLANO FRONTAL)?)\s*[:=]?\s*\(?\s*([+\-]?\s*\d{1,3})\s*[°º0O]?\)?/.exec(K.replace(/Â/g, 'A'));
    if (m && Math.abs(parseInt(m[7].replace(/\s/g, ''), 10)) <= 180) eixo = sinal(m[7].replace(/\s/g, ''));
    var fc = '';
    m = /(FC|FREQ(UENCIA)?( CARDIACA)?( MEDIA)?|FREQ\.)\s*[:=]?\s*(\d{2,3})\s*(BPM)?/.exec(K) || /(\d{2,3})\s*BPM/.exec(K);
    if (m) fc = m[5] || m[1];
    var concl = conclusaoDe(linhas, /ELETROCARDIOGRAMA|^ECG/);
    var achados = resumirConclusao(concl, { tirarNormais: true, excluir: RE_RITMO_FRASE });
    // medidas já lidas (FC, eixo, intervalos) não se repetem como achado
    // ritmo já dito no início: fragmento curto terminado em SINUSAL (eco do ritmo, às vezes com erro de OCR) não repete
    if (achados && ritmo === 'SINUSAL') achados = achados.split(/\.\s+|,\s+/).filter(function (f) { return !(/SINUSAL\s*$/.test(f.trim()) && f.trim().split(/\s+/).length <= 3); }).join('. ');
    if (achados) achados = achados.split(/\.\s+|,\s+/).filter(function (f) { return !/^(S?[AÂ]QRS|EIXO( ELETRICO)?|FC|FREQ[A-Z.]*( CARDIACA| CARDÍACA)?( MEDIA| MÉDIA)?|PR|QRS|QTC?|QT\/QTC)\s*[:=]?\s*[+\-]?\d/.test(f.trim()); }).join('. ');
    if (/EIXO (DESVIADO|DESVIO)/.test(K) && !eixo && !/EIXO/.test(achados)) achados = (achados ? achados + ', ' : '') + 'DESVIO DE EIXO';
    var partes = [];
    if (ritmo) partes.push(ritmo); else avisos.push('ECG: ritmo não identificado — conferir.');
    if (eixo) partes.push('SÂQRS:' + eixo);
    if (achados) partes.push(achados.replace(/\.\s+/g, ', '));
    if (fc) partes.push('FC:' + fc + ' BPM'); else avisos.push('ECG: FC não encontrada.');
    return { texto: partes.join(', '), avisos: avisos };
  }
  function valorMedida(linha, reRotulo) {
    var K = chave(linha), m = reRotulo.exec(K.replace(/^[\s|*•·\-]+/, ''));
    if (!m) return null;
    var resto = linha.replace(/^[\s|*•·\-]+/, '').slice(m[0].length), v = acharValor(resto);
    if (!v) return null;
    var dep = chave(resto.slice(v.fim, v.fim + 6)), num = v.n.v, s = v.n.s;
    if (/^\s*CM\b/.test(dep)) { num = Math.round(num * 100) / 10; s = fmtNum(num); }
    var pos = resto.slice(v.fim), mref = /(\d[\d.,]*\s*(A|À|-|ATE)\s*\d)|<|>|≤|≥|MENOR|MAIOR|INFERIOR|SUPERIOR|\bATE\b|REFER|NORMAL/.exec(chave(pos));
    var ref = mref ? analisarRef(pos.slice(mref.index)) : null;
    if (ref && /^\s*CM\b/.test(dep) && !ref.inseguro) { ['min', 'max'].forEach(function (k) { if (ref[k] != null && ref[k] < 10) ref[k] = ref[k] * 10; }); }
    var flag = RE_FLAG.test(chave(mref ? pos.slice(0, mref.index) : pos.slice(0, 10))) ? '*' : '';
    var est = foraDaRef(num, ref);
    if (!flag && (est === 'alto' || est === 'baixo')) flag = '*';
    return { s: s, v: num, flag: flag, temRef: !!(ref && !ref.inseguro) };
  }
  function lerECO(linhas) {
    var med = [
      ['AO', /^(RAIZ (DA )?AORTA|RAIZ AORTICA|DIAMETRO DA RAIZ (DA )?AORTA|AORTA( \(RAIZ\))?( NA RAIZ)?(?! ASCENDENTE)|AO(?![A-Z]))/],
      ['AE', /^((DIAMETRO (ANTERO-?POSTERIOR )?D[OE] )?ATRIO ESQUERDO( \(DIAMETRO\))?|AE(?![A-Z]))(?!.*(VOLUME|INDEX|INDICE))/],
      ['DDVE', /^(DDVE|DIAMETRO DIASTOLICO( FINAL)?( DO VE| DO VENTRICULO ESQUERDO)?|VE DIASTOLE|DIAMETRO DO VE NA DIASTOLE)(?![A-Z])/],
      ['DSVE', /^(DSVE|DIAMETRO SISTOLICO( FINAL)?( DO VE| DO VENTRICULO ESQUERDO)?|VE SISTOLE|DIAMETRO DO VE NA SISTOLE)(?![A-Z])/],
      ['S', /^((ESPESSURA (DIASTOLICA )?D[OA] )?SEPTO( INTERVENTRICULAR)?|SIV|SEPTO IV)(?![A-Z])/],
      ['PP', /^((ESPESSURA (DIASTOLICA )?DA )?PAREDE POSTERIOR( DO VE| DO VENTRICULO ESQUERDO)?|PPVE|PP)(?![A-Z])/]
    ], out = {}, avisos = [], i, j;
    for (i = 0; i < linhas.length; i++) for (j = 0; j < med.length; j++) {
      if (out[med[j][0]]) continue;
      var r = valorMedida(linhas[i], med[j][1]);
      if (r && r.v > 0 && r.v < 120) out[med[j][0]] = r;
    }
    // FE: Simpson > não especificada > Teichholz
    var fe = null, feT = null, K;
    for (i = 0; i < linhas.length; i++) {
      K = chave(linhas[i]);
      var m = /FRACAO DE EJECAO[^0-9]{0,40}?(\d{2}(?:[.,]\d)?)\s*%/.exec(K.replace(/\s+/g, " "));
      if (!m) continue;
      if (/TEICH/.test(K)) { if (!feT) feT = m[1]; } else if (!fe || /SIMPSON/.test(K)) fe = m[1];
    }
    var partes = [];
    // faixa plausível (mm): fora dela é quase sempre erro de leitura (OCR) -> "?" e aviso
    var PL_ECO = { AO: [15, 70], AE: [15, 90], DDVE: [25, 95], DSVE: [12, 85], S: [4, 35], PP: [4, 35] }, susp = [];
    ['AO', 'AE', 'DDVE', 'DSVE', 'S', 'PP'].forEach(function (k) {
      if (!out[k]) return;
      var ruim = out[k].v < PL_ECO[k][0] || out[k].v > PL_ECO[k][1];
      if (ruim) susp.push(k + ':' + out[k].s);
      partes.push(k + ':' + out[k].s + (ruim ? '?' : out[k].flag));
    });
    if (susp.length) avisos.push('Valor fora do esperado, possível erro de leitura (marcado com ?): ' + susp.join(', ') + ' — conferir no laudo.');
    if (fe) partes.push('FE:' + fe.replace('.', ',') + '%'); else if (feT) partes.push('FE(T):' + feT.replace('.', ',') + '%');
    var concl = secao(linhas, RE_TITULO_SECAO) || '';
    var resumo = concl ? resumirConclusao(concl, { tirarNormais: true, normalSeVazio: 'DENTRO DA NORMALIDADE' }) : '';
    if (!partes.length) avisos.push('ECOTT: medidas não encontradas — conferir.');
    if (!concl) avisos.push('ECOTT: conclusão não encontrada no laudo.');
    var semRef = ['AO', 'AE', 'DDVE', 'DSVE', 'S', 'PP'].filter(function (k) { return out[k] && !out[k].temRef && !out[k].flag; });
    if (semRef.length) avisos.push('ECOTT: sem referência no laudo para ' + semRef.join(', ') + ' — * não marcado.');
    return { texto: partes.join(' / ') + (resumo ? (partes.length ? ' - ' : '') + resumo : ''), avisos: avisos };
  }
  function lerTE(linhas) {
    var T = linhas.join('\n'), K = chave(T), partes = [], avisos = [], m;
    m = /\b(BRUCE MODIFICADO|BRUCE|ELLESTAD|RAMPA|NAUGHTON|BALKE|SHEFFIELD)\b/.exec(K);
    if (m) partes.push(m[1]);
    m = /(TEMPO (TOTAL )?(DE )?(EXERCICIO|ESFORCO)|DURACAO( DO EXERCICIO| DO ESFORCO)?|TEMPO TOTAL)\s*[:=]?\s*(\d{1,2})\s*(:|MIN(UTOS)?\s*E?\s*|'\s*)(\d{1,2})?\s*(S|SEG|SEGUNDOS|"|'')?/.exec(K);
    if (m) partes.push(m[6] + ':' + dois(+(m[9] || 0)) + 'MIN');
    m = /(\d{2,3})\s*%\s*(DA )?(FC|FREQUENCIA CARDIACA)\s*(MAXIMA|MAX)/.exec(K) || /(FC|FREQUENCIA CARDIACA)\s*(MAXIMA|MAX)\.?\s*(PREVISTA|ATINGIDA)?[^%\n]{0,25}?\(?(\d{2,3})\s*%/.exec(K);
    if (m) partes.push((m[4] && !/^\d/.test(m[1]) ? m[4] : m[1]) + '% DA FC MÁX');
    m = /APTIDAO( CARDIO-?R?RESPIRATORIA| FISICA| AEROBICA| FUNCIONAL)?\s*[:=\-]?\s*(MUITO FRACA|FRACA|REGULAR|BOA|EXCELENTE|MUITO BOA|ACIMA DA MEDIA|MEDIA)/.exec(K);
    if (m) partes.push('AP CR:' + m[2]);
    m = /(\d{1,2}(?:[.,]\d{1,2})?)\s*METS?\b/.exec(K) || /METS?\s*[:=]?\s*(\d{1,2}(?:[.,]\d{1,2})?)/.exec(K);
    var met = m ? m[1].replace('.', ',') + ' MET' : '';
    var concl = '', CK = chave(secao(linhas, RE_TITULO_SECAO) || T);
    if (/NEGATIV[OA] PARA (ISQUEMIA|ISQUEMICO|ICO)|AUSENCIA DE (SINAIS DE )?ISQUEMIA|SEM (SINAIS|EVIDENCIAS?) DE ISQUEMIA|NAO (HOUVE|HA) (SINAIS DE )?ISQUEMIA/.test(CK)) concl = 'NEG PARA ISQUEMIA';
    else if (/POSITIV[OA] PARA (ISQUEMIA|ICO)|ISQUEMIA (MIOCARDICA|SILENCIOSA)? ?(INDUZIDA|PRESENTE)|SUGESTIVO DE ISQUEMIA/.test(CK)) concl = 'POSITIVO PARA ISQUEMIA*';
    else if (/INEFICAZ|NAO ATINGIU|SUBMAXIMO/.test(CK)) concl = 'INEFICAZ';
    else if (/INCONCLUSIV/.test(CK)) concl = 'INCONCLUSIVO';
    else { concl = resumirConclusao(secao(linhas, RE_TITULO_SECAO), { tirarNormais: false }); if (!concl) avisos.push('TE: conclusão não encontrada — conferir.'); }
    var extra = resumirConclusao(secao(linhas, RE_TITULO_SECAO), { excluir: /ISQUEMIA|ISQUEMICO|EFICAZ|APTIDAO|METS?\b|PROTOCOLO|TEMPO|FC MAX|FREQUENCIA CARDIACA (MAXIMA|SUBMAXIMA)|PRESSAO ARTERIAL (COM )?(COMPORTAMENTO|RESPOSTA) (FISIOLOGIC|NORMAL|ADEQUAD)|COMPORTAMENTO (FISIOLOGICO|NORMAL|ADEQUADO)|RESPOSTA (PRESSORICA|CRONOTROPICA) (FISIOLOGICA|NORMAL|ADEQUADA)|ATINGIU|ASSINTOMATIC|SEM ARRITMIAS|AUSENCIA DE ARRITMIAS|BOA TOLERANCIA/ });
    var s = partes.join('; ') + (met ? (partes.length ? '; ' : '') + met : '');
    return { texto: s + (concl ? (s ? '. ' : '') + concl : '') + (extra ? '. ' + extra : ''), avisos: avisos };
  }
  function lerHolter(linhas) {
    var avisos = [], fc = { min: '', med: '', max: '' }, esv = '', essv = '', pausas = '', i;
    for (i = 0; i < linhas.length; i++) {
      var K = chave(linhas[i]), m;
      if (/FC|FREQUENCIA/.test(K)) {
        m = /MINIMA?\b\.?[^0-9\n]{0,25}?(\d{2,3})/.exec(K); if (m && !fc.min) fc.min = m[1];
        m = /MEDIA\b\.?[^0-9\n]{0,25}?(\d{2,3})/.exec(K); if (m && !fc.med) fc.med = m[1];
        m = /MAXIMA?\b\.?[^0-9\n]{0,25}?(\d{2,3})/.exec(K); if (m && !fc.max) fc.max = m[1];
      }
      var supra = /SUPRAVENTRICULAR|\bESSV\b|\bESV ?SUPRA|ATRIAIS/.test(K), vent = !supra && /EXTRASS?ISTOLES? VENTRICULAR|ECTOPIAS? VENTRICULAR|\bESV\b|BATIMENTOS VENTRICULARES|VENTRICULARES?\s*[:(]/.test(K);
      if (supra || vent) {
        var n = '', pct = '';
        if (/AUSENTE|NENHUMA|NAO (FORAM|HOUVE)|ZERO/.test(K)) n = '0';
        m = /TOTAL\s*(DE\s*)?[:=]?\s*(\d{1,3}(?:\.\d{3})+|\d+)/.exec(K) || /[:=]\s*(\d{1,3}(?:\.\d{3})+|\d+)(?!\s*%)/.exec(K) || /(?:^|\s)(\d{1,3}(?:\.\d{3})+|\d+)(?!\s*[%,.\d])/.exec(K.replace(/^[^:]*?(VENTRICULARES?|ESSV|ESV)\b/, ''));
        if (m && !n) n = (m[2] || m[1]);
        var mp = /\(?\s*(\d+(?:[.,]\d+)?)\s*%\s*\)?/.exec(K); if (mp && n !== '0') pct = mp[1].replace('.', ',');
        var txt = n ? n + (pct ? ' (' + pct + '%)' : '') : '';
        if (supra && !essv && txt) essv = txt; else if (vent && !esv && txt) esv = txt;
      }
      if (/PAUSA/.test(K) && !pausas) {
        if (/NENHUMA|AUSENTE|NAO (FORAM|HOUVE)|SEM PAUSAS/.test(K)) pausas = '0';
        else { m = /PAUSAS?[^0-9\n]{0,30}?(\d+)(?!\s*[,.]\d*\s*(S|SEG))/.exec(K); if (m) pausas = m[1]; }
      }
    }
    var partes = [];
    if (fc.min || fc.med || fc.max) partes.push('FC:' + [fc.min, fc.med, fc.max].join('/')); else avisos.push('HOLTER: FC mínima/média/máxima não encontradas.');
    partes.push('ESV:' + (esv || '?')); partes.push('ESSV:' + (essv || '?')); partes.push('PAUSAS:' + (pausas || '?'));
    if (!esv || !essv || !pausas) avisos.push('HOLTER: campo não encontrado (marcado com ?) — conferir.');
    var concl = secao(linhas, RE_TITULO_SECAO) || '', K2 = chave(concl || linhas.join(' '));
    var ritmo = ritmoDe(K2) || ritmoDe(chave(linhas.join(' ')));
    var resto = resumirConclusao(concl, { tirarNormais: true, excluir: /^RITMO SINUSAL|^SINUSAL|^RITMO DE BASE|^FREQUENCIA|^FC\b/ });
    var fim = [ritmo, resto].filter(Boolean).join(', ');
    return { texto: partes.join(' -- ') + (fim ? ' -> ' + fim : ''), avisos: avisos };
  }
  function lerMAPA(linhas) {
    var per = { PAT: null, VIG: null, SONO: null }, desc = '', avisos = [], refEncontrada = false, i;
    for (i = 0; i < linhas.length; i++) {
      var K = chave(linhas[i]), k = null;
      if (/VIGILIA|ACORDADO|DIURNO|PERIODO DE ATIVIDADE/.test(K)) k = 'VIG';
      else if (/\bSONO\b|NOTURNO|DORMINDO/.test(K) && !/DESCENSO|QUEDA/.test(K)) k = 'SONO';
      else if (/24\s*H(ORAS)?|TOTAL|GERAL|PERIODO COMPLETO/.test(K) && !/DESCENSO/.test(K)) k = 'PAT';
      if (k && !per[k]) {
        var m = /(\d{2,3})\s*[X\/×]\s*(\d{2,3})/.exec(K), s = 0, d = 0;
        if (m) { s = +m[1]; d = +m[2]; }
        else { var nums = (K.match(/\b\d{2,3}\b/g) || []).map(Number).filter(function (n) { return n >= 30 && n <= 260; }); if (nums.length >= 2 && nums[0] > nums[1]) { s = nums[0]; d = nums[1]; } }
        if (s >= 70 && s <= 260 && d >= 30 && d <= 160 && s > d) {
          var flag = '';
          var mr = /(<|≤|INFERIOR A|MENOR QUE|ATE|NORMAL)[^0-9]{0,8}(\d{2,3})\s*[X\/×]\s*(\d{2,3})/.exec(K.slice(m ? m.index + m[0].length : 0));
          if (mr) { refEncontrada = true; if (s >= +mr[2] || d >= +mr[3]) flag = '*'; }
          if (RE_FLAG.test(K.replace(/NORMAL|ADEQUAD/g, '')) && /ELEVAD|ALTERAD|AUMENTAD|\*/.test(K)) flag = '*';
          per[k] = s + 'x' + d + flag;
        }
      }
      if (/DESCENSO|QUEDA NOTURNA|DIPPING/.test(K) && !desc) {
        var ps = (K.match(/-?\d+(?:[.,]\d+)?\s*%/g) || []).map(function (p) { return fmtNum(Math.round(parseFloat(p.replace(',', '.')))); });
        if (ps.length >= 2) desc = ps[0] + '/' + ps[1]; else if (ps.length === 1) desc = ps[0];
      }
    }
    var partes = [];
    ['PAT', 'VIG', 'SONO'].forEach(function (k) { if (per[k]) partes.push(k + ':' + per[k]); });
    if (desc) partes.push('DESCENSO:' + desc);
    if (!per.VIG && !per.SONO) avisos.push('MAPA: médias de vigília/sono não encontradas — conferir.');
    if (!refEncontrada && (per.VIG || per.SONO)) avisos.push('MAPA: referência não lida junto às médias — * não marcado, conferir.');
    var concl = secao(linhas, RE_TITULO_SECAO);
    var resumo = concl ? resumirConclusao(concl, { excluir: /^MEDIAS? |^PRESSAO ARTERIAL MEDIA|^\d/ }) : '';
    return { texto: partes.join(' / ') + (resumo ? ' -> ' + resumo : ''), avisos: avisos };
  }
  function lerCINTILO(linhas) {
    var concl = secao(linhas, RE_TITULO_SECAO) || corpoNarrativo(linhas, /CINTILOGRAFIA/), K = chave(concl), partes = [], avisos = [];
    if (/AUSENCIA DE ISQUEMIA|SEM (SINAIS|EVIDENCIAS?) DE ISQUEMIA|NEGATIV[OA] PARA ISQUEMIA|NAO (HA|FORAM) (EVIDENCIADOS |OBSERVADOS )?(SINAIS DE |DEFEITOS? )?ISQUEMI|PERFUSAO MIOCARDICA NORMAL|DENTRO DOS LIMITES DA NORMALIDADE/.test(K)) partes.push('NEG PARA ISQUEMIA');
    else if (/ISQUEMIA|ISQUEMICO|HIPOCAPTACAO TRANSITORIA|DEFEITO (PERFUSIONAL )?REVERSIVEL/.test(K)) partes.push('POSITIVO PARA ISQUEMIA*');
    var resto = resumirConclusao(concl, { tirarNormais: true, excluir: /ISQUEMI|PERFUSAO MIOCARDICA NORMAL|DENTRO DOS LIMITES|FRACAO DE EJECAO|^FE\b|FUNCAO VENTRICULAR (ESQUERDA )?(GLOBAL )?NORMAL|MOTILIDADE (PARIETAL )?NORMAL/ });
    if (resto) partes.push(resto);
    var m = /FRACAO DE EJECAO[^0-9%]{0,40}?(\d{2})\s*%/.exec(chave(linhas.join(" ")).replace(/\s+/g, " "));
    if (m) partes.push('FE:' + m[1] + '%');
    if (!partes.length) avisos.push('CINTILO: conclusão não encontrada — conferir.');
    return { texto: partes.join('. '), avisos: avisos };
  }
  function lerANGIOTC(linhas) {
    var T = linhas.join('\n'), K = chave(T), partes = [], avisos = [], m;
    m = /(ESCORE|ESCORE DE CALCIO|AGATSTON)[^0-9\n]{0,30}?(\d+(?:[.,]\d+)?)/.exec(K.replace(/ESCORE DE CALCIO CORONARIO|CALCIO CORONARIO \(AGATSTON\)|ESCORE DE CALCIO \(AGATSTON\)/g, 'ESCORE DE CALCIO'));
    var esc = m ? m[2].replace('.', ',') : '';
    var pc = /PERCENTIL\s*[:=]?\s*(\d{1,3})/.exec(K);
    if (esc) partes.push('ESCORE DE CÁLCIO:' + esc + (pc ? ', PERCENTIL ' + pc[1] : ''));
    var vasos = [['TRONCO', /^(TRONCO( DA CORONARIA ESQUERDA| CORONARIO ESQUERDO)?|TCE)\b/], ['DA', /^(DESCENDENTE ANTERIOR|ARTERIA DESCENDENTE ANTERIOR|DA)\b/], ['CX', /^(CIRCUNFLEXA|ARTERIA CIRCUNFLEXA|CX)\b/], ['CD', /^(CORONARIA DIREITA|ARTERIA CORONARIA DIREITA|CD)\b/]];
    vasos.forEach(function (v) {
      for (var i = 0; i < linhas.length; i++) {
        var Ki = chave(linhas[i]).replace(/^[\s|*•·\-]+/, ''), mv = v[1].exec(Ki);
        if (!mv) continue;
        var desc = linhas[i].replace(/^[\s|*•·\-]+/, '').slice(mv[0].length).replace(/^[\s:(\-)A-Za-z]{0,4}?[:\-]\s*/, '').replace(/^\s*\([A-Z]+\)\s*[:\-]?\s*/, '').trim();
        if (desc.replace(/[^A-Za-zÀ-ÿ]/g, '').length < 3) continue;
        partes.push(v[0] + ':' + semPontoFinal(abreviar(desc))); break;
      }
    });
    if (!esc) avisos.push('ANGIOTC: escore de cálcio não encontrado — conferir.');
    if (partes.length <= 1) { var c = resumirConclusao(secao(linhas, RE_TITULO_SECAO), { excluir: /ESCORE|AGATSTON|PERCENTIL/ }); if (c) partes.push(c); }
    return { texto: partes.join(' / '), avisos: avisos };
  }
  function lerNarrativo(linhas, rotulo, ignorar) {
    var concl = conclusaoDe(linhas, ignorar), r = resumirConclusao(concl, {});
    return { texto: r, avisos: r ? [] : [rotulo + ': conclusão não encontrada — conferir.'] };
  }
  function nomeGenerico(linhas) {
    var i;
    for (i = 0; i < Math.min(linhas.length, 18); i++) {
      var K = chave(linhas[i]).trim();
      if (RE_ID_LINHA.test(K)) continue;
      var m = /(ULTRA-?SSONOGRAFIA|ULTRA-?SOM|ECOGRAFIA|USG|ULTRASSOM|TOMOGRAFIA( COMPUTADORIZADA)?|ANGIOTOMOGRAFIA|RESSONANCIA( MAGNETICA)?|RADIOGRAFIA|RAIO-?X|RX|DENSITOMETRIA( OSSEA)?|POLISSONOGRAFIA|ENDOSCOPIA DIGESTIVA ALTA|ENDOSCOPIA|COLONOSCOPIA|ELETROENCEFALOGRAMA|ESPIROMETRIA|MAMOGRAFIA|DOPPLER|ECODOPPLER|CATETERISMO( CARDIACO)?|CINEANGIOCORONARIOGRAFIA|CINTILOGRAFIA)\b.*/.exec(K);
      if (!m) continue;
      var orig = linhas[i].trim().slice(K.indexOf(m[0]) >= 0 ? K.trim().indexOf(m[0]) : 0);
      var n = up(orig).replace(/\(.*?\)/g, ' ');
      n = n.replace(/ULTRA-?SSONOGRAFIA|ULTRA-?SOM|ULTRASSOM|ECOGRAFIA/g, 'USG').replace(/TOMOGRAFIA COMPUTADORIZADA|TOMOGRAFIA/g, 'TC').replace(/RESSON[ÂA]NCIA MAGN[ÉE]TICA|RESSON[ÂA]NCIA/g, 'RNM')
        .replace(/RADIOGRAFIA|RAIO-?X/g, 'RX').replace(/ENDOSCOPIA DIGESTIVA ALTA/g, 'EDA').replace(/CATETERISMO CARD[ÍI]ACO|CINEANGIOCORONARIOGRAFIA/g, 'CATETERISMO CARDÍACO')
        .replace(/\b(DE|DO|DA|DOS|DAS)\b/g, ' ').replace(/[:\-–]+\s*$/, '');
      n = limpaEspacos(n.replace(/\s*[:\-]\s*$/, ''));
      if (n.length > 60) n = n.slice(0, 60).replace(/\s+\S*$/, '');
      return n;
    }
    return '';
  }

  /* ---------------- classificação e montagem ---------------- */
  var TIPOS = [
    { id: 'HOLTER', rot: 'HOLTER', re: /\bHOLTER\b|ELETROCARDIOGRAFIA DINAMICA/, ler: lerHolter },
    { id: 'MAPA', rot: 'MAPA', re: /\bMAPA\b|MONITORIZACAO AMBULATORIAL DA PRESSAO|MONITORAMENTO AMBULATORIAL DA PRESSAO/, ler: lerMAPA },
    { id: 'TE', rot: 'TE', re: /TESTE ERGOMETRICO|TESTE DE ESFORCO|ERGOMETRIA|ERGOESPIROMETRIA|TESTE CARDIOPULMONAR/, ler: lerTE },
    { id: 'CINTILO', rot: 'CINTILO', re: /CINTILOGRAFIA (DE PERFUSAO )?MIOCARDICA|CINTILOGRAFIA DE PERFUSAO|PERFUSAO MIOCARDICA|CINTILOGRAFIA MIOCARDICA|CINTILOGRAFIA CARDIACA/, ler: lerCINTILO },
    { id: 'ANGIOTC', rot: 'ANGIOTC CORONÁRIAS', re: /ANGIO-?TOMOGRAFIA (COMPUTADORIZADA )?(DAS |DE )?(ARTERIAS )?CORONARI|ANGIOTC|ESCORE DE CALCIO|CALCIO CORONARIO|AGATSTON/, ler: lerANGIOTC },
    { id: 'RNM', rot: 'RNM DO CORAÇÃO', re: /RESSONANCIA MAGNETICA (DO CORACAO|CARDIACA|CARDIOVASCULAR)|RESSONANCIA (DO CORACAO|CARDIACA)|RM CARDIACA|RNM CARDIACA|RNM DO CORACAO/, ler: function (l) { return lerNarrativo(l, 'RNM', /RESSONANCIA|CORACAO/); } },
    { id: 'ECOTT', rot: 'ECOTT', re: /ECOCARDIOGRA|ECODOPPLERCARDIOGRA|ECO TRANSTORACICO|ECOCARDIOGRAMA/, ler: lerECO },
    { id: 'CAROTIDAS', rot: 'DOPPLER CARÓTIDAS', re: /(DOPPLER|DUPLEX|ULTRA-?SSONOGRAFIA|ULTRA-?SOM|USG|ECOGRAFIA|ECODOPPLER).{0,40}CAROTID|CAROTID.{0,30}(DOPPLER|VERTEBRAIS)/, ler: function (l) { return lerNarrativo(l, 'DOPPLER CARÓTIDAS', /CAROTID|DOPPLER/); } },
    { id: 'RX', rot: 'RX TÓRAX', re: /(RADIOGRAFIA|RAIO-?S? ?X|RX|TELERRADIOGRAFIA)\s*(SIMPLES\s*)?(DE |DO |DA )?TORAX/, ler: function (l) { return lerNarrativo(l, 'RX TÓRAX', /TORAX|RADIOGRAFIA/); } },
    { id: 'ECG', rot: 'ECG', re: /ELETROCARDIOGRAMA|\bECG\b/, ler: lerECG }
  ];
  function contarAnalitos(linhas) {
    var n = 0; linhas.forEach(function (l) { if (acharAnalito(chave(l))) n++; }); return n;
  }
  function classificar(linhas) {
    var topo = chave(linhas.slice(0, 14).join('\n')), tudo = chave(linhas.join('\n')), i;
    for (i = 0; i < TIPOS.length; i++) if (TIPOS[i].re.test(topo)) return TIPOS[i];
    var nl = contarAnalitos(linhas);
    if (nl >= 2) return 'LABS';
    for (i = 0; i < TIPOS.length; i++) if (TIPOS[i].re.test(tudo)) return TIPOS[i];
    if (nl >= 1) return 'LABS';
    if (nomeGenerico(linhas)) return 'GENERICO';
    return null;
  }
  // texto(s) de um arquivo (uma string por página) → linhas no padrão do Marcell
  function transcrever(paginas, opts) {
    opts = opts || {};
    if (typeof paginas === 'string') paginas = [paginas];
    var textos = paginas.map(normalizarTexto), tudo = textos.join('\n');
    var tokens = tokensDeNomes(nomesDoPaciente(tudo));
    // o nome do paciente sai do texto antes da leitura (não vira achado nem conclusão)
    if (tokens.length) { textos = textos.map(function (t) { return apagarIdentificacao(t, tokens, '', true); }); tudo = textos.join('\n'); }
    // agrupa páginas consecutivas do mesmo tipo (página sem tipo continua a anterior)
    var grupos = [];
    textos.forEach(function (t) {
      var linhas = t.split('\n'), tipo = classificar(linhas), g = grupos[grupos.length - 1];
      var mesmo = g && (tipo === null || (tipo === g.tipo) || (tipo && g.tipo && tipo.id && g.tipo.id && tipo.id === g.tipo.id));
      if (mesmo) g.linhas = g.linhas.concat(linhas); else grupos.push({ tipo: tipo, linhas: linhas });
    });
    var exames = [], avisosGerais = [], dataDoc = extrairData(tudo);
    grupos.forEach(function (g) {
      if (!g.tipo) return;
      var dt = extrairData(g.linhas.join('\n'));
      if (!dt.data && dataDoc.data) dt = dataDoc;
      var r, rot;
      if (g.tipo === 'LABS') { r = montarLabs(lerLaboratorio(g.linhas, tudo)); rot = 'LABS'; if (!r.n) return; }
      else if (g.tipo === 'GENERICO') { rot = nomeGenerico(g.linhas) || 'EXAME'; r = lerNarrativo(g.linhas, rot, new RegExp(escRe(chave(rot)).split(' ')[0])); }
      else { rot = g.tipo.rot; r = g.tipo.ler(g.linhas); }
      var corpo = apagarIdentificacao(up(r.texto), tokens, '');
      corpo = limpaEspacos(corpo).replace(/\s+([,.;])(?=\s|$)/g, '$1').replace(/\s*:\s+(?=\S)/g, ':');
      var avisos = [];
      if (dt.aviso) avisos.push(rot + ': ' + dt.aviso);
      (r.avisos || []).forEach(function (a) { avisos.push(a); });
      if (!corpo) avisos.push(rot + ': nada foi lido com segurança — conferir o laudo.');
      exames.push({ tipo: g.tipo === 'LABS' || g.tipo === 'GENERICO' ? g.tipo : g.tipo.id, rotulo: rot, data: dt.data, origemData: dt.origem, linha: '-' + rot + ' (' + dt.data + '): ' + corpo, avisos: avisos });
    });
    if (!exames.length) avisosGerais.push('Nenhum exame reconhecido neste arquivo — confira o texto extraído.');
    var linhas = exames.map(function (e) { return semPontoFinal(e.linha.replace(/\s+$/, '')) + (/\.$/.test(e.linha.trim()) ? '' : ''); });
    return { exames: exames, linhas: linhas, avisos: avisosGerais.concat([].concat.apply([], exames.map(function (e) { return e.avisos; }))) };
  }

  /* ---------------- PDF: reconstrução de linhas por coordenadas ---------------- */
  // itens: [{s|str, x, y, w, h}] (y cresce para cima, como no pdf.js)
  function linhasDeItens(itens) {
    var its = (itens || []).map(function (i) { return { s: i.s != null ? i.s : i.str, x: +i.x, y: +i.y, w: +i.w || 0, h: Math.abs(+i.h) || 10 }; }).filter(function (i) { return i.s && i.s.trim(); });
    its.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
    var linhas = [];
    its.forEach(function (it) {
      var tol = Math.max(2, it.h * 0.45), l = null, k;
      for (k = linhas.length - 1; k >= 0 && k >= linhas.length - 3; k--) if (Math.abs(linhas[k].y - it.y) <= tol) { l = linhas[k]; break; }
      if (l) l.its.push(it); else linhas.push({ y: it.y, its: [it] });
    });
    linhas.sort(function (a, b) { return b.y - a.y; });
    return linhas.map(function (l) {
      l.its.sort(function (a, b) { return a.x - b.x; });
      var s = '', fimAnt = null, hAnt = 10;
      l.its.forEach(function (it) {
        if (fimAnt != null) {
          var gap = it.x - fimAnt, h = Math.max(hAnt, it.h);
          if (gap > h * 1.1) s += '   ';
          else if (gap > h * 0.12 && !/\s$/.test(s) && !/^\s/.test(it.s)) s += ' ';
        }
        s += it.s; fimAnt = it.x + it.w; hAnt = it.h;
      });
      return s.replace(/\s+$/, '');
    });
  }

  var api = { transcrever: transcrever, linhasDeItens: linhasDeItens, extrairData: extrairData, textoBrutoSeguro: textoBrutoSeguro, nomesDoPaciente: nomesDoPaciente,
    apagarIdentificacao: apagarIdentificacao, tokensDeNomes: tokensDeNomes, analisarRef: analisarRef, lerNum: lerNum, chave: chave, classificar: classificar, up: up,
    _lerLaboratorio: lerLaboratorio, _montarLabs: montarLabs, ORDEM: ORDEM };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.ExamesOCR = api;
})(typeof self !== 'undefined' ? self : this);
