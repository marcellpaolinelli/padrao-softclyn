(function () {
  'use strict';

  var FRASE_B12 = 'TOMAR 01 COMPRIMIDO SUBLINGUAL CEDO EM JEJUM POR 3 MESES';
  var FRASE_VITD = 'TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA';
  var FRASE_VITD_ANTIGA = 'TOMAR 01 COMPRIMIDO POR SEMANA DURANTE UMA REFEIÇÃO';
  var FRASE_JEJUM = 'TOMAR 01 COMPRIMIDO CEDO EM JEJUM';
  var AVISO = {
    ignorado: 'código ignorado (posologia fixa / regra do jejum)',
    semDose: 'sem dose no nome',
    zeros: 'todas as doses são zero'
  };
  var UNIDADES = ['MG', 'MCG', 'G', 'UI', 'ML', '%'];
  var IONS = ['POTÁSSIO', 'SÓDIO', 'MAGNÉSIO', 'CÁLCIO', 'FERRO', 'ZINCO', 'LÍTIO', 'COBRE', 'IODO', 'SELÊNIO', 'MANGANÊS'];
  var FORMAS_CAP = ['CAPS', 'CAP', 'CAPSULA', 'CÁPSULA', 'CAPSULAS', 'CÁPSULAS'];
  var FORMAS_IGNORADAS = ['CP', 'COMP'];

  var PADRAO = {
    cabecalho: 'USO ORAL CONTÍNUO:',
    cabecalhoSubcutaneo: 'USO SUBCUTÂNEO CONTÍNUO:',
    abreviacoes: [{ de: 'HCTZ', para: 'HIDROCLOROTIAZIDA' }],
    fixa: [
      { nome: 'VITAMINA B12', texto: FRASE_B12 },
      { nome: 'MECOBALAMINA', texto: FRASE_B12 },
      { nome: 'MECOBÊ', texto: FRASE_B12 },
      { nome: 'B12', texto: FRASE_B12 },
      { nome: 'VITAMINA D', texto: FRASE_VITD },
      { nome: 'VITD', texto: FRASE_VITD },
      { nome: 'D-PREV', texto: FRASE_VITD },
      { nome: 'ADDERA D3', texto: FRASE_VITD },
      { nome: 'ADDERA', texto: FRASE_VITD },
      { nome: 'DOSS', texto: FRASE_VITD },
      { nome: 'ALTA D', texto: FRASE_VITD }
    ],
    jejum: ['LEVOTIROXINA', 'PURAN', 'LEVOID', 'SYNTHROID', 'EUTHYROX'],
    refeicoes: ['METFORMINA', 'GLIFAGE'],
    insulina: ['INSULINA NPH', 'INSULINA HUMANA NPH', 'NPH'],
    tarde16h: ['FUROSEMIDA', 'LASIX'],
    sais: ['BESILATO', 'CLORIDRATO', 'DICLORIDRATO', 'MALEATO', 'SUCCINATO', 'TARTARATO', 'HEMITARTARATO', 'MESILATO', 'FUMARATO', 'HEMIFUMARATO', 'BROMIDRATO', 'HICLATO', 'ACETATO', 'VALERATO', 'SULFATO', 'CITRATO', 'FOSFATO', 'NITRATO', 'OXALATO'],
    sufixos: ['POTÁSSICA', 'POTÁSSICO', 'SÓDICA', 'SÓDICO', 'CÁLCICA', 'CÁLCICO', 'MAGNÉSICA', 'MAGNÉSICO', 'MONOSSÓDICO', 'DISSÓDICO', 'MONOIDRATADO', 'MONOIDRATADA', 'DI-HIDRATADO', 'DI-HIDRATADA', 'DIHIDRATADO', 'HIDRATADO', 'HIDRATADA']
  };

  var EXEMPLO_CODIGO = [
    'Losartana potássica 50 mg 1-0-1',
    'Besilato de anlodipino 5 mg 1-0-0',
    'HCTZ 25 mg 1-0-0',
    'Atorvastatina 40 mg 0-0-1',
    'Metformina 850 mg 1-0-1',
    'Levotiroxina 75 mcg 101',
    'Omeprazol 20 mg caps 1-0-0',
    'Citrato de potássio 10 ml 1-0-1',
    'B12 1000 mcg 1-0-0',
    'D-PREV 7000UI/SEM',
    'Furosemida 40 mg 1-1-0',
    'Insulina NPH 20-0-10',
    'Sinvastatina 20 mg 1/2-0-1/2'
  ].join('\n');

  var EXEMPLO_TEXTO = [
    'USO ORAL CONTÍNUO:',
    '',
    '-LOSARTANA 50MG',
    'TOMAR 01 COMPRIMIDO DE 12/12H',
    '',
    '-HIDROCLOROTIAZIDA 25MG',
    'TOMAR 01 COMPRIMIDO PELA MANHÃ',
    '',
    '-METFORMINA 850MG',
    'TOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ E 01 COMPRIMIDO APÓS JANTAR',
    '',
    '-LEVOTIROXINA 75MCG',
    'TOMAR 01 COMPRIMIDO CEDO EM JEJUM'
  ].join('\n');

  var EXEMPLO_SISTEMA = [
    'Rosuvastatina Cálcica 40 mg',
    'Uso contínuo',
    '1 comprimido, pela noite | Oral | Comprimido',
    'Período: 02/12/2026 - Indeterminado',
    'Recomendações',
    'Não há recomendações para o medicamento',
    'Pantoprazol 40 mg',
    'Uso contínuo',
    '1 comprimido, pela manhã | Oral | Comprimido',
    'Período: 02/12/2026 - Indeterminado',
    'Recomendações',
    'EM JEJUM'
  ].join('\n');

  var EXEMPLO_SISTEMA_REAL = [
    'Rosuvastatina Cálcica 40 mg',
    '1 comprimido, pela noiteOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Pantoprazol 40 mg',
    '1 comprimido, pela manhãOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Recomendações:EM JEJUM',
    '',
    'Metoprolol, Succinato 100 mg',
    '1 comprimido, a cada 12 horasOralComprimido de liberação prolongadaPeríodo:02/12/2026 - IndeterminadoQuantidade:120',
    'Losartana Potássica 25 mg',
    '1 comprimido, pela noiteOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Ezetimiba 10 mg',
    '1 comprimido, pela noiteOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Espironolactona 25 mg',
    '1 comprimido, pela manhãOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Domperidona 10 mg',
    '1 comprimido, 3 vezes ao diaOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:180',
    'Recomendações:30 MIN ANTES DAS PRINCIPAIS REFEIÇÕES',
    '',
    'Digoxina 0,25 mg',
    '0,5 comprimido, pela manhãOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:30',
    'Dapagliflozina 10 mg',
    '1 comprimido, pela manhãOralComprimido de liberação controladaPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Colecalciferol (Vitamina D3) 7.000 ui',
    '2 cápsulas, 1 vez a cada 1 semanaOralCápsulaPeríodo:02/12/2026 - IndeterminadoQuantidade:16',
    'Ácido Acetilsalicílico 100 mg',
    '1 comprimido, 1 vez ao diaOralComprimidoPeríodo:02/12/2026 - IndeterminadoQuantidade:60',
    'Recomendações:APÓS ALMOÇO'
  ].join('\n');

  function fold(s) {
    return String(s || '')
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function foldIdx(s) {
    var mapa = { á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a', é: 'e', è: 'e', ê: 'e', ë: 'e', í: 'i', ì: 'i', î: 'i', ï: 'i', ó: 'o', ò: 'o', ô: 'o', õ: 'o', ö: 'o', ú: 'u', ù: 'u', û: 'u', ü: 'u', ç: 'c', ñ: 'n' };
    var baixo = String(s || '').toLocaleLowerCase('pt-BR');
    var out = '';
    for (var i = 0; i < baixo.length; i++) out += mapa[baixo.charAt(i)] || baixo.charAt(i);
    return out;
  }

  function upper(s) {
    return String(s || '').toLocaleUpperCase('pt-BR');
  }

  function temLetra(s) {
    return /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(String(s || ''));
  }

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function dicionariosPadrao() {
    return clonar(PADRAO);
  }

  function linhasDe(texto) {
    return String(texto || '').split(/\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.charAt(0) !== '#'; });
  }

  function pares(texto) {
    return linhasDe(texto).map(function (l) {
      var i = l.indexOf('=');
      if (i === -1) return null;
      var de = l.slice(0, i).trim();
      var para = l.slice(i + 1).trim();
      if (!de || !para) return null;
      return { de: de, para: para };
    }).filter(Boolean);
  }

  function dicionariosDeTexto(campos) {
    var c = campos || {};
    return {
      cabecalho: String(c.cabecalho || 'USO ORAL CONTÍNUO:').trim() || 'USO ORAL CONTÍNUO:',
      cabecalhoSubcutaneo: String(c.cabecalhoSubcutaneo || 'USO SUBCUTÂNEO CONTÍNUO:').trim() || 'USO SUBCUTÂNEO CONTÍNUO:',
      abreviacoes: pares(c.abreviacoes).map(function (p) { return { de: p.de, para: p.para }; }),
      fixa: pares(c.fixa).map(function (p) { return { nome: p.de, texto: p.para }; }),
      jejum: linhasDe(c.jejum),
      refeicoes: linhasDe(c.refeicoes),
      insulina: linhasDe(c.insulina),
      tarde16h: linhasDe(c.tarde16h),
      sais: linhasDe(c.sais),
      sufixos: linhasDe(c.sufixos)
    };
  }

  function textosDeDicionarios(dict) {
    var d = dict || dicionariosPadrao();
    return {
      cabecalho: d.cabecalho || 'USO ORAL CONTÍNUO:',
      cabecalhoSubcutaneo: d.cabecalhoSubcutaneo || 'USO SUBCUTÂNEO CONTÍNUO:',
      abreviacoes: (d.abreviacoes || []).map(function (a) { return a.de + ' = ' + a.para; }).join('\n'),
      fixa: (d.fixa || []).map(function (f) { return f.nome + ' = ' + f.texto; }).join('\n'),
      jejum: (d.jejum || []).join('\n'),
      refeicoes: (d.refeicoes || []).join('\n'),
      insulina: (d.insulina || []).join('\n'),
      tarde16h: (d.tarde16h || []).join('\n'),
      sais: (d.sais || []).join('\n'),
      sufixos: (d.sufixos || []).join('\n')
    };
  }

  function completarDict(dict) {
    var base = dicionariosPadrao();
    var src = dict || {};
    Object.keys(base).forEach(function (k) {
      if (src[k] != null) base[k] = src[k];
    });
    return base;
  }

  function setFold(lista) {
    var s = {};
    (lista || []).forEach(function (item) { s[fold(item)] = true; });
    return s;
  }

  function ehUnidade(t) {
    return UNIDADES.indexOf(upper(String(t || '')).replace(/\.$/, '')) !== -1;
  }

  function ehDoseColada(t) {
    return /^\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)*(?:MG|MCG|G|UI|ML|%)$/i.test(String(t || ''));
  }

  function ehNumero(t) {
    return /^\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)*$/.test(String(t || ''));
  }

  function quartosDeToken(token) {
    if (token == null) return null;
    var t = String(token).trim().toLowerCase().replace(/\s+/g, '');
    if (!t) return null;
    if (t === 'x') return 4;
    if (t === '½' || t === '1/2' || t === '0,5' || t === '0.5') return 2;
    if (t === '¼' || t === '1/4') return 1;
    if (t === '¾' || t === '3/4') return 3;
    var frac = t.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (frac) {
      var den = parseInt(frac[2], 10);
      if (!den) return null;
      return Math.round((parseInt(frac[1], 10) / den) * 4);
    }
    var dec = t.match(/^(\d{1,2})[.,](\d+)$/);
    if (dec) return Math.round(parseFloat(dec[1] + '.' + dec[2]) * 4);
    if (/^\d{1,2}$/.test(t)) return parseInt(t, 10) * 4;
    return null;
  }

  function partirHifen(token) {
    var t = String(token || '').trim();
    if (t.indexOf('-') === -1) return null;
    var partes = t.split('-');
    if (partes.length < 2 || partes.length > 4) return null;
    var pos = partes.map(quartosDeToken);
    if (pos.some(function (p) { return p == null; })) return null;
    return pos;
  }

  function normalizarTracos(s) {
    return String(s || '')
      .replace(/[–—]/g, '-')
      .replace(/(\d)\s*\/\s*(\d)/g, '$1/$2')
      .replace(/(?<=[\dxX½¼¾])\s*-\s*(?=[\dxX½¼¾])/g, '-');
  }

  function tokenizar(s) {
    return normalizarTracos(s)
      .replace(/[.;]+$/g, '')
      .split(/\s+/)
      .map(function (t) { return t.replace(/^[,;:.]+|[,;:.]+$/g, ''); })
      .filter(Boolean);
  }

  function ehDoseAntes(t) {
    if (!t) return false;
    return ehUnidade(t) || ehDoseColada(t);
  }

  function acharCodigo(tokens) {
    var i;
    for (i = 0; i < tokens.length; i++) {
      var h = partirHifen(tokens[i]);
      if (h) return { inicio: i, fim: i + 1, posicoes: h };
    }
    for (i = 0; i < tokens.length; i++) {
      if (!/^[0-9]{2,4}$/.test(tokens[i])) continue;
      if (tokens[i + 1] && ehUnidade(tokens[i + 1])) continue;
      // t111: código compacto sem hífen só vale como último termo e logo depois de uma dose
      // (LEVOTIROXINA 75 MCG 101). Número colado ao nome ou à dose (SANY D 7000) nunca é código.
      if (i !== tokens.length - 1 || !ehDoseAntes(tokens[i - 1])) continue;
      return {
        inicio: i,
        fim: i + 1,
        posicoes: tokens[i].split('').map(function (d) { return quartosDeToken(d); })
      };
    }
    return null;
  }

  function expandirAbreviacoes(tokens, dict) {
    var regras = (dict.abreviacoes || []).map(function (a) {
      return {
        de: String(a.de || '').trim().split(/\s+/).filter(Boolean).map(fold),
        para: String(a.para || '').trim().split(/\s+/).filter(Boolean)
      };
    }).filter(function (r) { return r.de.length && r.para.length; });
    regras.sort(function (a, b) { return b.de.length - a.de.length; });
    var out = [];
    for (var i = 0; i < tokens.length;) {
      var achou = false;
      for (var r = 0; r < regras.length; r++) {
        var regra = regras[r];
        if (i + regra.de.length > tokens.length) continue;
        var ok = true;
        for (var k = 0; k < regra.de.length; k++) {
          if (fold(tokens[i + k]) !== regra.de[k]) { ok = false; break; }
        }
        if (!ok) continue;
        var prev = out.length ? fold(out[out.length - 1]) : '';
        if (prev && prev === fold(regra.para[0])) out.push.apply(out, regra.para.slice(1));
        else out.push.apply(out, regra.para);
        i += regra.de.length;
        achou = true;
        break;
      }
      if (!achou) { out.push(tokens[i]); i++; }
    }
    return out;
  }

  function temIon(tokens) {
    var ions = setFold(IONS);
    return tokens.some(function (t) { return ions[fold(t)]; });
  }

  function tirarForma(tokens) {
    var cap = setFold(FORMAS_CAP);
    var ign = setFold(FORMAS_IGNORADAS);
    var forma = null;
    var out = [];
    tokens.forEach(function (t) {
      var f = fold(t);
      if (cap[f]) { forma = 'capsula'; return; }
      if (ign[f]) return;
      out.push(t);
    });
    return { tokens: out, forma: forma };
  }

  function tirarSalPrefixo(tokens, dict) {
    var sais = setFold(dict.sais);
    var guard = 0;
    while (guard < 3 && tokens.length >= 3 && sais[fold(tokens[0])] && fold(tokens[1]) === 'de') {
      var resto = tokens.slice(2);
      if (temIon(resto)) break;
      tokens = resto;
      guard++;
    }
    return tokens;
  }

  function tirarSufixo(tokens, dict) {
    var suf = setFold(dict.sufixos);
    return tokens.filter(function (t, i) { return i === 0 || !suf[fold(t)]; });
  }

  function juntarNumeroUnidade(tokens) {
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      var num = String(tokens[i]).replace(/\s+/g, '');
      if (ehNumero(num) && tokens[i + 1] && ehUnidade(tokens[i + 1])) {
        out.push(num + upper(String(tokens[i + 1]).replace(/\.$/, '')));
        i++;
        continue;
      }
      var colado = num.match(/^(\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)*)([A-Za-z%]+)$/);
      if (colado && ehUnidade(colado[2])) {
        out.push(colado[1] + upper(colado[2]));
        continue;
      }
      out.push(tokens[i]);
    }
    return out;
  }

  function tirarFrequenciaDose(s) {
    return String(s || '')
      .replace(/(\d(?:[\d.,]*\d)?)\s*(mg|mcg|g|ui|ml|%)\s*\/\s*sem(?:ana)?\.?/gi, '$1$2')
      .replace(/\s*\/\s*sem(?:ana)?\.?(?=\s|$|[,;])/gi, ' ')
      .replace(/[ \t]{2,}/g, ' ');
  }

  function tirarSalSolto(tokens, dict) {
    var sais = setFold(dict.sais);
    return tokens.filter(function (tok, i) {
      if (i === 0) return true;
      return !sais[fold(String(tok || '').replace(/,/g, ''))];
    });
  }

  function limparNome(texto, dict) {
    dict = completarDict(dict);
    var separado = tirarForma(expandirAbreviacoes(tokenizar(tirarFrequenciaDose(texto)), dict));
    var tokens = tirarSufixo(tirarSalSolto(tirarSalPrefixo(separado.tokens, dict), dict), dict);
    tokens = juntarNumeroUnidade(tokens);
    return {
      nome: upper(tokens.join(' ').replace(/\s+/g, ' ').trim()),
      forma: separado.forma
    };
  }

  function nomeBase(nome) {
    var tokens = String(nome || '').split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < tokens.length; i++) {
      if (ehDoseColada(tokens[i])) continue;
      if (ehNumero(tokens[i]) && tokens[i + 1] && ehUnidade(tokens[i + 1])) { i++; continue; }
      out.push(tokens[i]);
    }
    return out.join(' ');
  }

  function temDose(nome) {
    var tokens = String(nome || '').split(/\s+/).filter(Boolean);
    for (var i = 0; i < tokens.length; i++) {
      if (ehDoseColada(tokens[i])) return true;
      if (ehNumero(tokens[i]) && tokens[i + 1] && ehUnidade(tokens[i + 1])) return true;
    }
    return false;
  }

  function casaNome(nome, entrada) {
    var base = fold(nomeBase(nome));
    var alvo = fold(entrada);
    if (!base || !alvo) return false;
    if (base === alvo) return true;
    var esc = alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('(?:^| )' + esc + '(?:$| )').test(base);
  }

  function casaLista(nome, lista) {
    return (lista || []).some(function (item) { return casaNome(nome, item); });
  }

  function textoFixo(nome, dict) {
    var hits = (dict.fixa || []).filter(function (f) { return casaNome(nome, f.nome); });
    hits.sort(function (a, b) { return fold(b.nome).length - fold(a.nome).length; });
    return hits.length ? hits[0].texto : '';
  }

  function escolherRegra(nome, dict) {
    if (textoFixo(nome, dict)) return 'fixa';
    if (casaLista(nome, dict.jejum)) return 'jejum';
    if (casaLista(nome, dict.refeicoes)) return 'refeicoes';
    if (casaLista(nome, dict.insulina)) return 'insulina';
    if (casaLista(nome, dict.tarde16h)) return 'tarde16h';
    return 'geral';
  }

  function ehCabecalho(linha, dict) {
    var f = fold(String(linha || '').replace(/^[-–—•*]\s*/, ''));
    if (!f) return false;
    if (dict && dict.cabecalho && fold(dict.cabecalho) === f) return true;
    if (dict && dict.cabecalhoSubcutaneo && fold(dict.cabecalhoSubcutaneo) === f) return true;
    return f === 'uso oral continuo' || f === 'uso oral' || f === 'uso interno' || f === 'uso externo' || f === 'uso subcutaneo continuo' || f === 'uso subcutaneo' || f === 'uso inalatorio';
  }

  function fmtCanon(quartos) {
    if (quartos % 4 === 0) return String(quartos / 4);
    if (quartos === 1) return '1/4';
    if (quartos === 2) return '1/2';
    if (quartos === 3) return '3/4';
    if (quartos % 4 === 2) return Math.floor(quartos / 4) + ',5';
    return (quartos / 4).toString().replace('.', ',');
  }

  function fmtTexto(quartos, forma) {
    var sing = forma === 'capsula' ? 'CÁPSULA' : 'COMPRIMIDO';
    var plur = forma === 'capsula' ? 'CÁPSULAS' : 'COMPRIMIDOS';
    if (quartos === 1) return '1/4 ' + sing;
    if (quartos === 2) return '1/2 ' + sing;
    if (quartos === 3) return '3/4 ' + sing;
    if (quartos % 4 === 2 && quartos >= 6) {
      return Math.floor(quartos / 4) + ' E 1/2 ' + plur;
    }
    if (quartos % 4 === 0) {
      var n = quartos / 4;
      return String(n).padStart(2, '0') + ' ' + (n > 1 ? plur : sing);
    }
    var valor = quartos / 4;
    return valor.toString().replace('.', ',') + ' ' + (valor > 1 ? plur : sing);
  }

  function iguaisNaoZero(pos) {
    return pos.length > 0 && pos.every(function (q) { return q === pos[0] && q > 0; });
  }

  function ehX0X(pos) {
    return pos.length === 3 && pos[1] === 0 && pos[0] > 0 && pos[0] === pos[2];
  }

  function rotulosGeral(n) {
    if (n === 2) return ['PELA MANHÃ', 'À NOITE'];
    if (n === 4) return ['PELA MANHÃ', 'APÓS ALMOÇO', 'À TARDE', 'À NOITE'];
    return ['PELA MANHÃ', 'APÓS ALMOÇO', 'À NOITE'];
  }

  function rotulosRefeicao(n) {
    if (n === 2) return ['APÓS CAFÉ DA MANHÃ', 'APÓS JANTAR'];
    if (n === 4) return ['APÓS CAFÉ DA MANHÃ', 'APÓS ALMOÇO', 'À TARDE', 'APÓS JANTAR'];
    return ['APÓS CAFÉ DA MANHÃ', 'APÓS ALMOÇO', 'APÓS JANTAR'];
  }

  function listar(pos, rotulos, forma) {
    var partes = [];
    pos.forEach(function (q, i) {
      if (!q) return;
      partes.push(fmtTexto(q, forma) + ' ' + rotulos[i]);
    });
    if (!partes.length) return '(REVISAR POSOLOGIA)';
    if (partes.length === 1) return 'TOMAR ' + partes[0];
    if (partes.length === 2) return 'TOMAR ' + partes[0] + ' E ' + partes[1];
    return 'TOMAR ' + partes.slice(0, -1).join(', ') + ' E ' + partes[partes.length - 1];
  }

  function fraseGeral(pos, forma) {
    if (pos.every(function (q) { return q === 0; })) return null;
    if (iguaisNaoZero(pos)) {
      var intervalo = { 2: '12/12H', 3: '8/8H', 4: '6/6H' }[pos.length];
      return 'TOMAR ' + fmtTexto(pos[0], forma) + ' ' + intervalo;
    }
    if (ehX0X(pos)) return 'TOMAR ' + fmtTexto(pos[0], forma) + ' DE 12/12H';
    return listar(pos, rotulosGeral(pos.length), forma);
  }

  function fraseRefeicao(pos, forma) {
    if (pos.every(function (q) { return q === 0; })) return null;
    if (pos.length === 3 && iguaisNaoZero(pos)) {
      return 'TOMAR ' + fmtTexto(pos[0], forma) + ' APÓS CAFÉ DA MANHÃ, ALMOÇO E JANTAR';
    }
    if (ehX0X(pos)) {
      var q = fmtTexto(pos[0], forma);
      return 'TOMAR ' + q + ' APÓS CAFÉ DA MANHÃ E ' + q + ' APÓS JANTAR';
    }
    return listar(pos, rotulosRefeicao(pos.length), forma);
  }

  function fmtUI(quartos) {
    if (quartos % 4 === 0) return String(quartos / 4);
    if (quartos === 1) return '1/4';
    if (quartos === 2) return '1/2';
    if (quartos === 3) return '3/4';
    if (quartos % 4 === 2 && quartos >= 6) return Math.floor(quartos / 4) + ' E 1/2';
    return (quartos / 4).toString().replace('.', ',');
  }

  function ehFuro110(pos) {
    return pos.length === 3 && pos[0] === 4 && pos[1] === 4 && pos[2] === 0;
  }

  function fraseTarde16h(pos, forma) {
    return 'TOMAR ' + fmtTexto(pos[0], forma) + ' PELA MANHÃ E ' + fmtTexto(pos[1], forma) + ' ÀS 16H';
  }

  function fraseInsulina(pos) {
    if (pos.every(function (q) { return q === 0; })) return null;
    var rotulos = rotulosGeral(pos.length);
    var partes = [];
    pos.forEach(function (q, i) {
      if (!q) return;
      partes.push(fmtUI(q) + ' UI ' + rotulos[i]);
    });
    if (!partes.length) return '(REVISAR POSOLOGIA)';
    var meio = partes.length === 1 ? partes[0] : partes.length === 2 ? partes[0] + ' E ' + partes[1] : partes.slice(0, -1).join(', ') + ' E ' + partes[partes.length - 1];
    return 'APLICAR ' + meio;
  }

  function aplicarCaps(frase, forma) {
    if (forma !== 'capsula') return frase;
    return frase.replace(/COMPRIMIDOS/g, 'CÁPSULAS').replace(/COMPRIMIDO/g, 'CÁPSULA');
  }

  function limparExtra(tokens) {
    var texto = tokens.join(' ').replace(/\s+/g, ' ').trim().replace(/^[,;:.]+/, '').trim();
    if (!texto || !/[A-Za-zÀ-ÖØ-öø-ÿ0-9]/.test(texto)) return '';
    return upper(texto);
  }

  function ordenarAvisos(lista) {
    return [AVISO.ignorado, AVISO.semDose, AVISO.zeros].filter(function (a) { return lista.indexOf(a) !== -1; });
  }

  function item(original, nome, status, warnings, extra) {
    return {
      original: original,
      nome: nome,
      status: status,
      warnings: ordenarAvisos(warnings),
      posologia: extra.posologia || '',
      codigo: extra.codigo == null ? null : extra.codigo,
      regra: extra.regra || null,
      forma: extra.forma || 'comprimido'
    };
  }

  // ---------- texto livre abreviado, inalatórios e horário de 1x/dia (t108/t109/t111) ----------
  // Mesmas regras do Documentos (src/numerica.js): 1CP/DIA, 1X/DIA, /NOITE, /MANHÃ, 12/12H, 8/8H, 2X, 3X/DIA,
  // 1CP/SEM, 1CP/MÊS, 1/2 CP. Inalatórios saem "INALAR ..." sob USO INALATÓRIO. 1x/dia sem horário = PELA MANHÃ,
  // exceto estatinas e benzodiazepínicos (À NOITE); horário explícito prevalece.
  var RE_UN_L = '(?:COMPRIMIDOS?|COMPR?|CPS?|C[ÁA]PSULAS?|CAPS?)';
  var RE_PER_L = '(DIA|NOITE|MANH[ÃA]|SEM(?:ANA)?|M[ÊE]S)';
  var RE_CAB_LIVRE = /^\s*[-–—•*]?\s*MEDICAMENTOS(?:\s+EM\s+USO)?\s*:?\s*$/i;
  var NAO_CONVERTER_L = /\bSUPLEMENTO\b/;
  var RE_SO_NOME_L = /^[A-ZÀ-Ú][^:]*\b\d+(?:[.,]\d+)?\s*(?:MG|MCG|G|UI|ML)$/;
  function palavrasL(lista) {
    return new RegExp('\\b(?:' + lista.map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s*'); }).join('|') + ')\\b');
  }
  var INALATORIOS = ['TIOTRÓPIO','TIOTROPIO','UMECLIDÍNIO','UMECLIDINIO','GLICOPIRRÔNIO','GLICOPIRRONIO','IPRATRÓPIO','IPRATROPIO',
    'FORMOTEROL','SALMETEROL','VILANTEROL','INDACATEROL','OLODATEROL','SALBUTAMOL','FENOTEROL',
    'BUDESONIDA','BECLOMETASONA','FLUTICASONA','CICLESONIDA',
    'SPIRIVA','SPIOLTO','STIOLTO','ANORO','TRELEGY','BREZTRI','ULTIBRO','SERETIDE','SYMBICORT','ALENIA','FORASEQ','VANNAIR','FOSTAIR','RELVAR','INCRUSE',
    'ONBREZ','SEEBRI','ATROVENT','BEROTEC','BERODUAL','AEROLIN','CLENIL','MIFLASONA','MIFLONIDE','PULMICORT','BUSONID','FLIXOTIDE','ALVESCO','OXIS','FORADIL','SEREVENT','DUOVENT','COMBIVENT'];
  var RE_INAL_NOME = palavrasL(INALATORIOS);
  var RE_INAL_TEXTO = /BOMBINHA|SPRAY\s+ORAL|INALAT|AEROSSOL|AEROSOL|\bPUFFS?\b|\bJATOS?\b|NEBULIZ/;
  var ESTATINAS = ['ROSUVASTATINA','SINVASTATINA','ATORVASTATINA','PRAVASTATINA','PITAVASTATINA','LOVASTATINA','FLUVASTATINA',
    'ROSUVA','SINVA','ATORVA','CRESTOR','LIPITOR','VIVACOR','ZOCOR','LIVALO'];
  var BENZOS = ['CLONAZEPAM','ALPRAZOLAM','DIAZEPAM','LORAZEPAM','BROMAZEPAM','MIDAZOLAM','FLUNITRAZEPAM','CLOXAZOLAM','CLOBAZAM','NITRAZEPAM',
    'RIVOTRIL','FRONTAL','LEXOTAN','VALIUM','LORAX','OLCADIL','URBANIL'];
  var RE_NOITE_NOME = palavrasL(ESTATINAS.concat(BENZOS));
  function ehInalatorioL(t) {
    var u = String(t || '').toUpperCase();
    return RE_INAL_NOME.test(u) || RE_INAL_TEXTO.test(u);
  }
  function prefereNoiteL(nome) { return RE_NOITE_NOME.test(String(nome || '').toUpperCase()); }
  function tirarL(t, m) { return (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
  function pad2L(q) { return q < 10 ? '0' + q : String(q); }
  function qtdL(t) {
    t = String(t).replace(/\s+/g, '');
    if (t === '½') return '1/2'; if (t === '¼') return '1/4'; if (t === '¾') return '3/4';
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    if (/^(1\/2|1\/4|3\/4)$/.test(t)) return t;
    return null;
  }
  function posDeVezesL(n, q) {
    if (n === 1) return [q, 0, 0];
    if (n === 2) return [q, 0, q];
    if (n === 3) return [q, q, q];
    if (n === 4) return [q, q, q, q];
    return null;
  }
  function temCodigoHifenL(t) { return /\d(?:[.,]\d+)?\s*-\s*[\dX½¼¾]/i.test(t); }

  function lerAbreviadaL(t) {
    var m, q = null, forma = null, resto;
    var QTD = '(\\d+\\s*\\/\\s*\\d+|\\d+|[½¼¾])';
    var reQ = new RegExp(QTD + '\\s*(' + RE_UN_L + ')\\b', 'i');
    m = new RegExp(QTD + '\\s*(' + RE_UN_L + ')\\s*(?:1\\s*X\\s*)?\\/\\s*' + RE_PER_L + '(?![A-ZÀ-Úa-zà-ú0-9])', 'i').exec(t);
    if (m) {
      q = qtdL(m[1]); if (q == null) return null; forma = /^(?:C[ÁA]PSULAS?|CAPS?)$/i.test(m[2]) ? 'capsula' : null;
      return fim(tirarL(t, m), m[3], q, 1, forma);
    }
    m = new RegExp('\\b(\\d+)\\s*(JATOS?|PUFFS?)(?:\\s*(\\d+)\\s*X)?\\s*(?:\\/\\s*' + RE_PER_L + ')?(?![A-ZÀ-Úa-zà-ú0-9])', 'i').exec(t);
    if (m && (m[3] || m[4])) {
      var qj = parseInt(m[1], 10), vz = m[3] ? parseInt(m[3], 10) : 1;
      return { resto: tirarL(t, m), jatos: qj, vezes: vz, periodo: m[4] ? m[4].toUpperCase() : 'DIA', pos: null, q: qj, forma: null };
    }
    m = /\b(\d+)\s*(JATOS?|PUFFS?)\b/i.exec(t);
    var mi = /\b(\d{1,2})\s*\/\s*(\d{1,2})\s*H\b/i.exec(t);
    if (m && mi && mi[1] === mi[2]) {
      var nj = { 24: 1, 12: 2, 8: 3, 6: 4 }[parseInt(mi[1], 10)];
      if (nj) { var r0 = tirarL(tirarL(t, mi), m); return { resto: r0, jatos: parseInt(m[1], 10), vezes: nj, periodo: 'DIA', pos: null, q: parseInt(m[1], 10), forma: null }; }
    }
    m = /\b(\d{1,2})\s*\/\s*(\d{1,2})\s*H\b/i.exec(t);
    if (m && m[1] === m[2]) {
      var n = { 24: 1, 12: 2, 8: 3, 6: 4 }[parseInt(m[1], 10)];
      if (n) {
        resto = tirarL(t, m);
        var mq = reQ.exec(resto);
        if (mq) { q = qtdL(mq[1]); resto = tirarL(resto, mq); if (q == null) return null; }
        return { resto: resto, pos: posDeVezesL(n, q || 1), periodo: 'DIA', q: q || 1, forma: null };
      }
    }
    m = new RegExp('\\b(\\d+)\\s*X\\s*\\/\\s*' + RE_PER_L + '(?![A-ZÀ-Úa-zà-ú0-9])', 'i').exec(t);
    if (m) return fim(tirarL(t, m), m[2], 1, parseInt(m[1], 10), null);
    m = /\s*\/\s*(NOITE|MANH[ÃA]|DIA)(?![A-ZÀ-Úa-zà-ú0-9])/i.exec(t);
    if (m) return fim(tirarL(t, m), m[1], 1, 1, null);
    m = /\s(\d+)\s*X$/i.exec(t);
    if (m && parseInt(m[1], 10) >= 1 && parseInt(m[1], 10) <= 4) {
      resto = tirarL(t, m);
      var mq2 = reQ.exec(resto);
      var q2 = 1;
      if (mq2) { q2 = qtdL(mq2[1]); resto = tirarL(resto, mq2); if (q2 == null) return null; }
      return { resto: resto, pos: posDeVezesL(parseInt(m[1], 10), q2), periodo: 'DIA', q: q2, forma: null };
    }
    // 6) t112: horário solto no fim, sem barra e sem "cp" (CLONAZEPAM 2MG NOITE, X 10MG MANHÃ, À NOITE, PELA MANHÃ, AO DEITAR, ALMOÇO)
    m = /\s(?:(?:ÀS|AS|À|A|PELA|PELO|AO|NO|NA|DE|APÓS|APOS)\s+(?:O\s+|A\s+)?)?(NOITE|MANH[ÃA]|DEITAR|DORMIR|ALMO[ÇC]O|JANTAR|TARDE)\s*$/i.exec(t);
    if (m) {
      var pre = m[1].toUpperCase();
      var hora = /^(NOITE|DEITAR|DORMIR|JANTAR)$/.test(pre) ? 'NOITE' : /^MANH/.test(pre) ? 'MANHÃ' : 'ALMOÇO';
      resto = t.slice(0, m.index).replace(/\s+/g, ' ').trim();
      var qq = 1;
      var mq3 = reQ.exec(resto);
      if (mq3) { qq = qtdL(mq3[1]); resto = tirarL(resto, mq3); if (qq == null) return null; }
      if (/[A-ZÀ-Ú]/i.test(resto)) {
        return { resto: resto, pos: hora === 'NOITE' ? [0, 0, qq] : hora === 'MANHÃ' ? [qq, 0, 0] : [0, qq, 0], periodo: hora, q: qq, forma: null };
      }
    }
    return null;
    function fim(resto0, per, qtd, vezes, forma0) {
      per = per.toUpperCase();
      var p = /^SEM/.test(per) ? 'SEMANA' : /^M[ÊE]S/.test(per) ? 'MÊS' : per.replace('MANHA', 'MANHÃ');
      if ((p === 'SEMANA' || p === 'MÊS') && (vezes !== 1 || typeof qtd !== 'number')) return null;
      var pos = p === 'DIA' ? posDeVezesL(vezes, qtd) : p === 'NOITE' ? [0, 0, qtd] : p === 'MANHÃ' ? [qtd, 0, 0] : null;
      if ((p === 'DIA') && !pos) return null;
      return { resto: resto0, pos: pos, periodo: p, q: qtd, forma: forma0 };
    }
  }

  function vezesPalavraL(n) { return n === 1 ? '1 VEZ' : n + ' VEZES'; }
  function posoInalatoriaL(a) {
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
    if (a.periodo === 'NOITE') return { frase: vezesPalavraL(1) + ' À NOITE', freq: '1X/NOITE' };
    if (a.periodo === 'MANHÃ') return { frase: vezesPalavraL(1) + ' PELA MANHÃ', freq: '1X/MANHÃ' };
    if (nz.length === 1) return { frase: '1 VEZ AO DIA', freq: '1X/DIA' };
    if (iguaisN(nz)) {
      if (nz.length === 2 && pos.length === 3) return { frase: '2 VEZES AO DIA (DE 12/12H)', freq: '2X' };
      if (iguaisN(pos)) return { frase: nz.length + ' VEZES AO DIA (DE ' + intervalo[nz.length] + ')', freq: nz.length + 'X' };
    }
    return null;
    function iguaisN(arr) { return arr.length > 0 && arr.every(function (x) { return x === arr[0]; }); }
  }

  // Nome limpo pelo Transcritor (sais, sufixos, número+unidade juntos) a partir de um resto sem posologia.
  function nomeLimpoL(nome0, dict) {
    var limpo = limparNome(String(nome0 || '').replace(/\s+/g, ' ').trim(), dict);
    return limpo && temLetra(limpo.nome) ? limpo.nome : null;
  }

  function itemFielL(original, texto) {
    var it = item(original, String(texto).replace(/\s+/g, ' ').trim(), 'ok', [], { posologia: '' }); // mantém a grafia original
    it.fiel = true;
    return it;
  }

  // Interpreta uma linha de texto livre abreviado. Devolve item ou null (segue o caminho normal).
  function interpretarLivreL(original, dict) {
    var t = original.replace(/^[-–—•*]\s*/, '').replace(/\s+/g, ' ').trim();
    var up = t.toUpperCase();
    if (NAO_CONVERTER_L.test(up)) return itemFielL(original, t);
    if (temCodigoHifenL(up)) return null;
    var a = lerAbreviadaL(up);
    if (!a) {
      return null;
    }
    if (!/[A-ZÀ-Ú]/.test(a.resto)) return null;
    var nome0 = a.resto.replace(/\s+/g, ' ').trim();
    if (ehInalatorioL(up)) {
      var pi = posoInalatoriaL(a);
      if (!pi) return itemFielL(original, t);
      var nomeI = nomeLimpoL(nome0, dict);
      if (!nomeI) return null;
      var itI = item(original, nomeI, 'ok', [], { posologia: 'INALAR ' + pi.frase, regra: 'inalatorio', forma: 'inalatorio' });
      itI.inalatorio = true;
      itI.numerica = upper(t);
      return itI;
    }
    if (a.jatos != null) return null;
    if (a.periodo === 'SEMANA' || a.periodo === 'MÊS') {
      var nomeS = nomeLimpoL(nome0, dict);
      if (!nomeS) return null;
      var cps = a.forma === 'capsula' ? 'CÁPSULA' : 'COMPRIMIDO', un = a.q > 1 ? cps + 'S' : cps;
      var itS = item(original, nomeS, 'ok', [], {
        posologia: 'TOMAR ' + pad2L(a.q) + ' ' + un + ' UMA VEZ POR ' + (a.periodo === 'SEMANA' ? 'SEMANA' : 'MÊS'),
        regra: 'geral', forma: a.forma === 'capsula' ? 'capsula' : 'comprimido'
      });
      itS.numerica = nomeS + ' ' + a.q + ' ' + un + ' ' + (a.periodo === 'SEMANA' ? '1X/SEMANA' : '1X/MÊS');
      return itS;
    }
    var pos = a.pos.slice();
    if (a.periodo === 'DIA' && pos.length === 3 && pos[0] && !pos[1] && !pos[2] && prefereNoiteL(nome0)) pos = [0, 0, pos[0]];
    var cod = pos.join('-');
    var it = interpretarLinhaCodigo(nome0 + (a.forma === 'capsula' ? ' caps ' : ' ') + cod, dict);
    if (!it || it.status === 'nao-interpretado' || it.codigo == null) return null;
    it.original = original;
    return it;
  }

  function interpretarLinhaCodigo(linha, dict) {
    var original = String(linha || '').trim();
    if (!original || ehCabecalho(original, dict)) return null;
    if (RE_CAB_LIVRE.test(original)) return null; // "MEDICAMENTOS EM USO :" não sai
    var livre = interpretarLivreL(original, dict);
    if (livre) return livre;
    var tokens = tokenizar(tirarFrequenciaDose(original));
    var formaInfo = tirarForma(tokens);
    tokens = formaInfo.tokens;
    var encontrado = acharCodigo(tokens);
    var nomeTokens = encontrado ? tokens.slice(0, encontrado.inicio) : tokens;
    var extraTokens = encontrado ? tokens.slice(encontrado.fim) : [];
    var limpo = limparNome(nomeTokens.join(' '), dict);
    var forma = formaInfo.forma || limpo.forma || 'comprimido';
    if (!temLetra(limpo.nome)) {
      return item(original, upper(original), 'nao-interpretado', [], { posologia: '(REVISAR POSOLOGIA)' });
    }
    var regra = escolherRegra(limpo.nome, dict);
    var warnings = [];
    if (!temDose(limpo.nome)) warnings.push(AVISO.semDose);
    var extra = limparExtra(extraTokens);
    var posicoes = encontrado ? encontrado.posicoes : null;
    var codigo = posicoes ? posicoes.map(fmtCanon).join('-') : null;

    if (regra === 'fixa' || regra === 'jejum') {
      if (posicoes) warnings.unshift(AVISO.ignorado);
      var fraseFixa = regra === 'fixa' ? upper(textoFixo(limpo.nome, dict)) : FRASE_JEJUM;
      fraseFixa = aplicarCaps(fraseFixa, forma);
      if (extra) fraseFixa += ' ' + extra;
      return item(original, limpo.nome, warnings.length ? 'conferir' : 'ok', warnings, {
        posologia: fraseFixa, codigo: codigo, regra: regra, forma: forma
      });
    }

    if (!posicoes) {
      var semP = item(original, limpo.nome, 'conferir', warnings, {
        posologia: '(REVISAR POSOLOGIA)', regra: regra, forma: forma
      });
      // t111: item sem posologia, só nome e dose (AAS 100MG): sai só com nome e dose, sem observação
      var baseDose = original.replace(/^[-–—•*]\s*/, '').replace(/\s+/g, ' ').trim().toUpperCase();
      if (RE_SO_NOME_L.test(limpo.nome) && (RE_SO_NOME_L.test(baseDose) || upper(baseDose) === limpo.nome)) {
        semP.semPoso = true;
        semP.posologia = '';
        semP.status = 'ok';
        semP.warnings = [];
      }
      return semP;
    }

    if (posicoes.every(function (q) { return q === 0; })) {
      warnings.push(AVISO.zeros);
      return item(original, limpo.nome, 'conferir', warnings, {
        posologia: '(REVISAR POSOLOGIA)', codigo: codigo, regra: regra, forma: forma
      });
    }

    var frase;
    if (regra === 'refeicoes') frase = fraseRefeicao(posicoes, forma);
    else if (regra === 'insulina') frase = fraseInsulina(posicoes);
    else if (regra === 'tarde16h' && ehFuro110(posicoes)) frase = fraseTarde16h(posicoes, forma);
    else frase = fraseGeral(posicoes, forma);
    if (extra) frase += ' ' + extra;
    return item(original, limpo.nome, warnings.length ? 'conferir' : 'ok', warnings, {
      posologia: frase, codigo: codigo, regra: regra, forma: forma
    });
  }

  function interpretarCodigo(entrada, dict) {
    return String(entrada || '').replace(/\r\n/g, '\n').split('\n').map(function (l) {
      return interpretarLinhaCodigo(l, dict);
    }).filter(Boolean);
  }

  function extrairQ(trecho) {
    var f = foldIdx(trecho).replace(/\d+(?:[.,]\d+)?(?:\/\d+(?:[.,]\d+)?)?\s*(?:mg|mcg|g|ml|%)\b/g, ' ');
    var m = f.match(/(\d+)\s+e\s+1\s*\/\s*2/);
    if (m) return parseInt(m[1], 10) * 4 + 2;
    m = f.match(/½|¼|¾/);
    if (m) return quartosDeToken(m[0]);
    m = f.match(/(\d+)\s*\/\s*(\d+)/);
    if (m) return quartosDeToken(m[1] + '/' + m[2]);
    m = f.match(/(\d+)[.,](\d+)/);
    if (m) return quartosDeToken(m[1] + ',' + m[2]);
    m = f.match(/(\d+)/);
    if (m) return parseInt(m[1], 10) * 4;
    return null;
  }

  function qAntes(f, re) {
    var m = re.exec(f);
    var trecho = m ? f.slice(0, m.index) : f;
    var q = extrairQ(trecho);
    return q == null ? 4 : q;
  }

  function somarHorarios(f) {
    var re = /\b(cafe da manha|cafe|manha|almoco|tarde|jantar|noite|deitar|ceia|16\s*h(?:s|oras)?)\b/g;
    var achados = [];
    var m;
    while ((m = re.exec(f))) {
      achados.push({ tipo: m[1], inicio: m.index, fim: m.index + m[0].length });
    }
    if (!achados.length) return null;
    var temAlmoco = achados.some(function (a) { return a.tipo === 'almoco'; });
    var temTarde = achados.some(function (a) { return a.tipo === 'tarde'; });
    var quatro = temAlmoco && temTarde;
    var slots = quatro ? [0, 0, 0, 0] : [0, 0, 0];
    var prev = 0;
    var atual = null;
    achados.forEach(function (a) {
      var tipo = a.tipo;
      var slot;
      if (tipo === 'cafe da manha' || tipo === 'cafe' || tipo === 'manha') slot = 0;
      else if (quatro) slot = (tipo === 'almoco') ? 1 : (tipo === 'tarde' || tipo.indexOf('16') === 0) ? 2 : 3;
      else slot = (tipo === 'almoco' || tipo === 'tarde' || tipo.indexOf('16') === 0) ? 1 : 2;
      var q = extrairQ(f.slice(prev, a.inicio));
      if (q != null) atual = q;
      if (atual == null) atual = 4;
      slots[slot] += atual;
      prev = a.fim;
    });
    return slots;
  }

  function codigoDaPosologia(texto) {
    var f = foldIdx(texto);
    if (/6\s*\/\s*6\s*h/.test(f)) {
      var q6 = qAntes(f, /6\s*\/\s*6\s*h/);
      return [q6, q6, q6, q6];
    }
    if (/8\s*\/\s*8\s*h/.test(f)) {
      var q8 = qAntes(f, /8\s*\/\s*8\s*h/);
      return [q8, q8, q8];
    }
    if (/12\s*\/\s*12\s*h/.test(f)) {
      var q12 = qAntes(f, /12\s*\/\s*12\s*h/);
      return [q12, 0, q12];
    }
    if (/24\s*\/\s*24\s*h/.test(f)) return [qAntes(f, /24\s*\/\s*24\s*h/), 0, 0];
    if (/\d+\s*x\s+ao\s+dia/.test(f)) return [qAntes(f, /\d+\s*x\s+ao\s+dia/), 0, 0];
    if (/\buma\s+vez\s+por\s+semana\b/.test(f) || /\d+\s+vez(?:es)?\s+por\s+semana\b/.test(f)) {
      return [qAntes(f, /\buma\s+vez\s+por\s+semana\b|\d+\s+vez(?:es)?\s+por\s+semana\b/), 0, 0];
    }
    if (/\bem jejum\b/.test(f)) {
      var qj = qAntes(f, /\bem jejum\b/);
      return [qj, 0, 0];
    }
    return somarHorarios(f);
  }

  function blocosDeTexto(entrada, dict) {
    var linhas = String(entrada || '').replace(/\r\n/g, '\n').split('\n');
    var blocos = [];
    var atual = [];
    function flush() {
      if (atual.length) blocos.push(atual.slice());
      atual = [];
    }
    linhas.forEach(function (linha, idx) {
      var t = linha.trim();
      if (!t) {
        // t112: linha em branco entre o nome e a posologia escrita ("-D-PREV 7000" ⏎⏎ "TOMAR ...") não separa o bloco
        var prox = '';
        for (var k = idx + 1; k < linhas.length; k++) if (linhas[k].trim()) { prox = linhas[k].trim(); break; }
        if (atual.length && /^[-–—•*]/.test(atual[0]) && /^(?:TOMAR|APLICAR|INALAR)\b/i.test(prox) && !atual.some(function (x) { return /\b(?:TOMAR|APLICAR|INALAR)\b/i.test(x); })) return;
        flush(); return;
      }
      if (ehCabecalho(t, dict)) return;
      if (RE_CAB_LIVRE.test(t)) return;
      if (/^[-–—•*]/.test(t) && atual.length) flush();
      // t111: linha fiel (ex.: "trophic suplemento 1x/dia", sem travessão) é um item próprio
      if (atual.length && ehLinhaFielL(atual[0], dict)) flush();
      atual.push(t);
      if (ehLinhaFielL(t, dict)) flush();
    });
    flush();
    return blocos;
  }

  function dividirBloco(linhas) {
    var uteis = linhas.filter(Boolean);
    if (!uteis.length) return null;
    if (uteis.length === 1) {
      var l = uteis[0].replace(/^[-–—•*]\s*/, '');
      var f = foldIdx(l);
      var idx = f.search(/\b(?:tomar|aplicar)\b/);
      if (idx > 0) return { nome: l.slice(0, idx).trim(), posologia: l.slice(idx).trim(), original: uteis[0] };
      return { nome: l.trim(), posologia: '', original: uteis[0] };
    }
    return {
      nome: uteis[0].replace(/^[-–—•*]\s*/, '').trim(),
      posologia: uteis.slice(1).join(' ').trim(),
      original: uteis.join('\n')
    };
  }

  // Linha de texto livre sem travessão e sem "TOMAR": suplemento (fiel) ou nome + dose/abreviação.
  function ehLinhaFielL(t, dict) {
    t = String(t || '').trim();
    if (!t || /^[-–—•*]/.test(t) || ehCabecalho(t, dict)) return false;
    if (/\b(?:TOMAR|APLICAR|INALAR)\b/i.test(t)) return false;
    if (NAO_CONVERTER_L.test(t.toUpperCase())) return true;
    return false;
  }

  function reversoLivreL(bloco, dict) {
    var uteis = bloco.filter(Boolean);
    if (!uteis.length) return null;
    var nomeL = uteis[0].replace(/^[-–—•*]\s*/, '').trim();
    var poso = uteis.slice(1).join(' ').trim();
    if (uteis.length === 1) {
      var f = foldIdx(nomeL);
      var idx = f.search(/\b(?:tomar|aplicar|inalar)\b/);
      if (idx > 0) { poso = nomeL.slice(idx).trim(); nomeL = nomeL.slice(0, idx).trim(); }
    }
    if (ehLinhaFielL(nomeL, dict) && !poso) {
      var itF = itemFielL(uteis.join('\n'), nomeL);
      itF.numerica = nomeL;
      return itF;
    }
    var mi = /^INALAR\s+(.+?)\s*$/i.exec(poso);
    if (mi) {
      var fr = mi[1].toUpperCase(), freq = null, mj;
      if ((mj = /^(\d+)\s+(JATOS?)\s+DE\s+(\d+\/\d+H)$/.exec(fr))) freq = mj[1] + ' JATOS ' + mj[3];
      else if ((mj = /^(\d+)\s+(JATOS?)\s+(\d+)\s+VEZ(?:ES)?\s+AO\s+DIA$/.exec(fr))) freq = mj[1] + ' JATOS ' + mj[3] + 'X/DIA';
      else if (/^1\s+VEZ\s+AO\s+DIA$/.test(fr)) freq = '1X/DIA';
      else if ((mj = /^(\d+)\s+VEZES\s+AO\s+DIA\s+\(DE\s+(\d+\/\d+H)\)$/.exec(fr))) freq = mj[1] + 'X';
      else if ((mj = /^1\s+VEZ\s+(À NOITE|PELA MANHÃ)$/.exec(fr))) freq = mj[1] === 'À NOITE' ? '1X/NOITE' : '1X/MANHÃ';
      else if ((mj = /^(\d+)\s+(JATOS?)\s+(À NOITE|PELA MANHÃ|UMA VEZ POR SEMANA)$/.exec(fr))) freq = mj[1] + ' JATOS' + (mj[3] === 'À NOITE' ? '/NOITE' : mj[3] === 'PELA MANHÃ' ? '/MANHÃ' : ' 1X/SEMANA');
      var nomeI = nomeLimpoL(nomeL, dict) || upper(nomeL);
      var itI = item(uteis.join('\n'), nomeI, 'ok', [], { posologia: poso, regra: 'inalatorio', forma: 'inalatorio' });
      itI.inalatorio = true;
      itI.numerica = nomeI + (freq ? ' ' + freq : '');
      return itI;
    }
    var mp = /^TOMAR\s+(\d+)\s+(COMPRIMIDOS?|C[ÁA]PSULAS?)\s+UMA\s+VEZ\s+POR\s+(SEMANA|M[ÊE]S)\s*$/i.exec(poso);
    if (mp) {
      var qn = parseInt(mp[1], 10);
      var unp = /^C[ÁA]/i.test(mp[2]) ? (qn > 1 ? 'CÁPSULAS' : 'CÁPSULA') : (qn > 1 ? 'COMPRIMIDOS' : 'COMPRIMIDO');
      var nomeM = nomeLimpoL(nomeL, dict) || upper(nomeL);
      var itM = item(uteis.join('\n'), nomeM, 'ok', [], { posologia: poso });
      itM.numerica = nomeM + ' ' + qn + ' ' + unp + ' ' + (/^SEM/i.test(mp[3]) ? '1X/SEMANA' : '1X/MÊS');
      return itM;
    }
    // bloco já escrito só com nome e dose ("-AAS 100MG")
    if (!poso && /^[-–—•*]/.test(uteis[0])) {
      var nomeS = nomeLimpoL(nomeL, dict);
      if (nomeS && RE_SO_NOME_L.test(nomeS)) {
        var itS = item(uteis.join('\n'), nomeS, 'ok', [], { posologia: '' });
        itS.semPoso = true;
        return itS;
      }
    }
    return null;
  }

  function interpretarBlocoTexto(bloco, dict) {
    var rev = reversoLivreL(bloco, dict);
    if (rev) return rev;
    // t112: linha livre com posologia abreviada ou horário solto (CLONAZEPAM 2MG NOITE) no meio de um texto escrito
    var uteisL = bloco.filter(Boolean);
    if (uteisL.length === 1 && !/\b(?:TOMAR|APLICAR|INALAR)\b/i.test(uteisL[0])) {
      var livreL = interpretarLivreL(uteisL[0].trim(), dict);
      if (livreL && (livreL.codigo != null || livreL.numerica || livreL.inalatorio)) {
        if (!livreL.numerica && livreL.codigo) livreL.numerica = livreL.nome + ' ' + livreL.codigo;
        return livreL;
      }
    }
    var partes = dividirBloco(bloco);
    if (!partes) return null;
    var limpo = limparNome(partes.nome, dict);
    if (!temLetra(limpo.nome) && !temLetra(partes.posologia)) {
      return item(partes.original, upper(partes.original), 'nao-interpretado', [], { posologia: '(REVISAR POSOLOGIA)' });
    }
    if (!temLetra(limpo.nome)) {
      return item(partes.original, upper(partes.original), 'nao-interpretado', [], { posologia: '(REVISAR POSOLOGIA)' });
    }
    var warnings = [];
    if (!temDose(limpo.nome)) warnings.push(AVISO.semDose);
    var regra = escolherRegra(limpo.nome, dict);
    if (regra === 'fixa') {
      return item(partes.original, limpo.nome, warnings.length ? 'conferir' : 'ok', warnings, {
        codigo: '1-0-0', regra: 'fixa', forma: limpo.forma || 'comprimido'
      });
    }
    if (!partes.posologia || fold(partes.posologia) === 'revisar posologia') {
      return item(partes.original, limpo.nome, 'conferir', warnings, { regra: regra, forma: limpo.forma || 'comprimido' });
    }
    var pos = codigoDaPosologia(partes.posologia);
    if (!pos) {
      return item(partes.original, limpo.nome, 'nao-interpretado', warnings, { regra: regra, forma: limpo.forma || 'comprimido' });
    }
    return item(partes.original, limpo.nome, warnings.length ? 'conferir' : 'ok', warnings, {
      codigo: pos.map(fmtCanon).join('-'),
      regra: regra,
      forma: limpo.forma || 'comprimido'
    });
  }

  function interpretarTexto(entrada, dict) {
    return blocosDeTexto(entrada, dict).map(function (b) { return interpretarBlocoTexto(b, dict); }).filter(Boolean);
  }

  function formatarTexto(itens, cabecalho, cabecalhoSub) {
    if (!itens.length) return '';
    var headOral = upper(String(cabecalho || 'USO ORAL CONTÍNUO:').trim()) || 'USO ORAL CONTÍNUO:';
    var headSub = upper(String(cabecalhoSub || 'USO SUBCUTÂNEO CONTÍNUO:').trim()) || 'USO SUBCUTÂNEO CONTÍNUO:';
    var headInal = 'USO INALATÓRIO:';
    function blocoItem(it) {
      if (it.fiel) return it.nome || upper(it.original); // fiel ao texto, sem travessão
      var nome = '-' + (it.nome || upper(it.original));
      if (it.semPoso) return nome; // sem posologia no texto: só nome e dose, sem inventar
      return nome + '\n' + (it.posologia || '(REVISAR POSOLOGIA)');
    }
    // t111: ordem original preservada; o cabeçalho muda quando a seção muda (oral ↔ inalatório).
    // Insulinas continuam no bloco subcutâneo do fim, como antes.
    var blocos = []; // { sec: 'oral'|'inal'|'sub', itens: [] }
    var insulinas = [];
    itens.forEach(function (it) {
      if (it.regra === 'insulina') { insulinas.push(it); return; }
      var sec = it.inalatorio ? 'inal' : 'oral';
      var ult = blocos.length ? blocos[blocos.length - 1] : null;
      if (!ult || ult.sec !== sec) blocos.push({ sec: sec, itens: [it] });
      else ult.itens.push(it);
    });
    if (insulinas.length) blocos.push({ sec: 'sub', itens: insulinas });
    return blocos.map(function (b) {
      var head = b.sec === 'inal' ? headInal : b.sec === 'sub' ? headSub : headOral;
      return head + '\n\n' + b.itens.map(blocoItem).join('\n\n');
    }).join('\n\n') + '\n';
  }

  function formatarCodigo(itens) {
    if (!itens.length) return '';
    return itens.map(function (it) {
      if (it.numerica && !it.codigo) return it.numerica;
      var nome = it.nome || upper(it.original);
      return it.codigo ? nome + ' ' + it.codigo : nome;
    }).join('\n') + '\n';
  }

  function migrarDicionariosSalvos(textos) {
    var src = textos || {};
    var out = {};
    Object.keys(src).forEach(function (k) { out[k] = src[k]; });
    var linhas = String(out.fixa || '').split('\n');
    var temAddera = false;
    var temGrupo = false;
    var grupo = { 'vitamina d': 1, vitd: 1, 'd prev': 1, 'addera d3': 1, doss: 1, 'alta d': 1, addera: 1 };
    var migradas = linhas.map(function (l) {
      if (!String(l).trim() || l.indexOf('=') === -1) return l;
      var i = l.indexOf('=');
      var nome = l.slice(0, i).trim();
      var frase = l.slice(i + 1).trim();
      var fn = fold(nome);
      if (grupo[fn]) temGrupo = true;
      if (fn === 'addera') temAddera = true;
      if (fold(frase) === fold(FRASE_VITD_ANTIGA)) return nome + ' = ' + FRASE_VITD;
      return l;
    });
    if (temGrupo && !temAddera) migradas.push('ADDERA = ' + FRASE_VITD);
    out.fixa = migradas.join('\n').replace(/\n{2,}/g, '\n').replace(/^\n|\n$/g, '');
    var padraoTxt = textosDeDicionarios(dicionariosPadrao());
    if (out.insulina == null) out.insulina = padraoTxt.insulina;
    if (out.tarde16h == null) out.tarde16h = padraoTxt.tarde16h;
    if (out.cabecalhoSubcutaneo == null) out.cabecalhoSubcutaneo = padraoTxt.cabecalhoSubcutaneo;
    return out;
  }

  /* ---------- Texto copiado do sistema de prescrição ---------- */
  /* Entrada com termos extras (Uso contínuo, "| Oral | Comprimido", Período, Recomendações,
     sal como Cálcica/Sódica...). Tudo isso é ignorado: sobra só nome, dose, posologia e
     recomendação de tomada útil (EM JEJUM). Saída padrão numérica; forma escrita opcional. */
  var RE_SIS_PERIODO = /^periodo\s*:/;
  var RE_SIS_REC = /^recomendacoes\s*:?/;
  var RE_SIS_QTD = /^quantidade\s*:/;
  var RE_SIS_SEM_REC = /^nao\s+ha\s+recomendac/;
  var RE_SIS_USO = /^uso\b/;
  var SIS_Q = '(\\d+(?:\\s+e\\s+|\\s+|\\s*\\+\\s*)\\d+\\/\\d+|\\d+\\/\\d+|\\d+[.,]\\d+|\\d+|um e meio|uma e meia|meio|meia|uma|um|duas|dois|tres)';
  var SIS_UN = '(comprimidos?|comp|cp|capsulas?|caps?|cap|ui|unidades?|gotas?|ml|ampolas?|saches?)';

  function desgrudarLinhaSistema(l) {
    var s = String(l || '');
    s = s.replace(/Recomenda[cç][oõ]es\s*:/gi, '\nRecomendações:');
    s = s.replace(/Per[ií]odo\s*:/gi, '\nPeríodo:');
    s = s.replace(/Quantidade\s*:/gi, '\nQuantidade:');
    s = s.replace(/([A-Za-zÀ-ÿ0-9])(Oral|Subcut[âa]nea|T[oó]pica|Nasal|Retal|Inalat\w*|Oft[aá]lmica|Venosa)(?=[A-ZÁÉÍÓÚÀÂÃÕÇ]|$|\s|\|)/gi, '$1 | $2 | ');
    return s;
  }

  function linhasSistema(entrada) {
    return String(entrada || '').replace(/\r\n?/g, '\n').split('\n').map(desgrudarLinhaSistema).join('\n').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
  }

  function ehPosoSistema(l) {
    if (String(l).indexOf('|') !== -1) return true;
    var f = foldIdx(l);
    return /^(?:\d|meio|meia|um\b|uma\b|duas?\b|dois\b|[½¼¾])/.test(f) && /(comprimid|capsul|\bui\b|gota|\bml\b|unidade|ampola|sache)/.test(f);
  }

  function ehSistema(entrada) {
    var raw = String(entrada || '');
    if (/per[ií]odo\s*:/i.test(raw) || /quantidade\s*:/i.test(raw)) return true;
    if (/oral(?:\s*\|\s*)?(?:comprimido|c[áa]psula)/i.test(raw) && /(comprimid|c[áa]psul|\bui\b)/i.test(raw)) return true;
    var lin = linhasSistema(entrada);
    return lin.some(function (l) {
      var f = foldIdx(l);
      if (RE_SIS_PERIODO.test(f) || RE_SIS_REC.test(f) || RE_SIS_QTD.test(f)) return true;
      return (String(l).match(/\|/g) || []).length >= 2 && ehPosoSistema(l);
    });
  }

  function lerSistema(entrada) {
    var lin = linhasSistema(entrada), meds = [], cur = null, rec = false;
    function ehMeta(f) {
      return RE_SIS_PERIODO.test(f) || RE_SIS_REC.test(f) || RE_SIS_SEM_REC.test(f) || RE_SIS_USO.test(f) || RE_SIS_QTD.test(f);
    }
    function ehCab(i) {
      var l = lin[i], f = foldIdx(l);
      if (ehMeta(f) || ehPosoSistema(l)) return false;
      var prox = i + 1 < lin.length ? lin[i + 1] : '';
      var n = foldIdx(prox);
      return !!prox && (RE_SIS_USO.test(n) || RE_SIS_PERIODO.test(n) || RE_SIS_QTD.test(n) || ehPosoSistema(prox));
    }
    lin.forEach(function (l, i) {
      var f = foldIdx(l);
      if (!cur) { cur = { nome: l, posos: [], recs: [], bruto: [l] }; meds.push(cur); return; }
      if (ehCab(i)) { cur = { nome: l, posos: [], recs: [], bruto: [l] }; meds.push(cur); rec = false; return; }
      cur.bruto.push(l);
      if (RE_SIS_PERIODO.test(f) || RE_SIS_QTD.test(f)) return;
      if (RE_SIS_REC.test(f)) {
        rec = true;
        var extra = l.replace(/^recomenda[cç][oõ]es\s*:/i, '').trim();
        if (extra && !RE_SIS_SEM_REC.test(foldIdx(extra))) cur.recs.push(extra);
        return;
      }
      if (RE_SIS_SEM_REC.test(f)) return;
      if (rec) { cur.recs.push(l); return; }
      if (RE_SIS_USO.test(f)) return;
      if (ehPosoSistema(l)) cur.posos.push(l);
    });
    return meds;
  }

  function quartosDeQtd(s) {
    s = String(s || '').trim().replace(/\s+/g, ' ');
    var m = /^(\d+)(?:\s+e\s+|\s+|\s*\+\s*)(\d+)\/(\d+)$/.exec(s);
    if (m) {
      var d = parseInt(m[3], 10);
      if (!d) return null;
      return parseInt(m[1], 10) * 4 + Math.round(parseInt(m[2], 10) / d * 4);
    }
    var pal = { um: 4, uma: 4, dois: 8, duas: 8, tres: 12, meio: 2, meia: 2, 'um e meio': 6, 'uma e meia': 6 };
    if (pal[s] != null) return pal[s];
    return quartosDeToken(s);
  }

  function horarioSistema(t) {
    var h = { slots: {}, intervalo: null, vezes: null, jejum: false, semanal: false };
    var m;
    if (/em jejum/.test(t)) h.jejum = true;
    if (/por semana|semanal|na semana|a cada\s+\d+\s+semanas?|vez(?:es)?\s+a cada\s+\d+\s+semanas?|1\s*x\s*\/\s*semana/.test(t)) h.semanal = true;
    if ((m = /a cada\s*(\d+)\s*h/.exec(t)) || (m = /(\d+)\s*\/\s*\d+\s*h/.exec(t)) || (m = /de\s*(\d+)\s*em\s*\d+\s*h/.exec(t)) || (m = /(\d+)\s*em\s*\d+\s*h/.exec(t))) {
      h.intervalo = parseInt(m[1], 10);
    }
    if ((m = /\b(\d+|uma|duas|tres|quatro)\s*(?:x|vez|vezes)\s*(?:ao|por|no|\/)\s*dia/.exec(t))) {
      var mapaV = { uma: 1, duas: 2, tres: 3, quatro: 4 };
      h.vezes = mapaV[m[1]] || parseInt(m[1], 10);
    } else if (/diariamente|\bcada dia\b/.test(t)) h.vezes = 1;
    if (/\bmanha\b|cafe da manha|\bcafe\b/.test(t)) h.slots.manha = true;
    if (/almoco|meio[- ]dia/.test(t)) h.slots.almoco = true;
    if (/\btarde\b/.test(t)) h.slots.tarde = true;
    if (/\bnoite\b|jantar|deitar|dormir|ceia/.test(t)) h.slots.noite = true;
    return h;
  }

  // Lê "1 comprimido, pela noite | Oral | Comprimido" e devolve as posições (em quartos).
  function posologiaSistema(posos) {
    var grupos = [], forma = null, invalido = false, jejumGeral = false;
    (posos || []).forEach(function (p) {
      var partes = String(p).split('|');
      var resto = foldIdx(partes.slice(1).join(' '));
      if (/capsul/.test(resto)) forma = 'capsula';
      if (/topic|oftalm|nasal|retal|vaginal|inalat|otolog/.test(resto)) invalido = true;
      var s = foldIdx(partes[0]).replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4').replace(/\s+/g, ' ');
      var re = new RegExp('\\b' + SIS_Q + '\\s*' + SIS_UN + '\\b', 'g'), m, achados = [];
      while ((m = re.exec(s))) achados.push({ q: quartosDeQtd(m[1]), un: m[2], ini: m.index, fim: re.lastIndex });
      if (!achados.length) { invalido = true; return; }
      achados.forEach(function (a, i) {
        var proxIni = i + 1 < achados.length ? achados[i + 1].ini : s.length;
        var sobra = s.slice(a.fim, proxIni);
        if (achados.length === 1) sobra = s.slice(0, a.ini) + ' ' + sobra;
        var un = /^caps?|^capsula/.test(a.un) ? 'caps' : /^(?:comp|cp)/.test(a.un) ? 'comp' : /^(?:ui|unidade)/.test(a.un) ? 'ui' : null;
        if (!un || a.q == null || a.q <= 0) invalido = true;
        if (un === 'caps') forma = 'capsula';
        grupos.push({ q: a.q, h: horarioSistema(sobra) });
      });
    });
    if (invalido || !grupos.length) return { posicoes: null, forma: forma };
    grupos.forEach(function (g) { if (g.h.jejum) jejumGeral = true; });
    var semanal = grupos.some(function (g) { return g.h.semanal; });
    var pos = null;
    var tardeSemAlmoco;
    var comPeriodo = grupos.filter(function (g) { return g.h.intervalo != null || g.h.vezes != null; });
    if (comPeriodo.length) {
      if (grupos.length !== 1) return { posicoes: null, forma: forma };
      var g0 = grupos[0], q = g0.q, n = g0.h.intervalo != null ? ({ 24: 1, 12: 2, 8: 3, 6: 4 }[g0.h.intervalo] || null) : g0.h.vezes;
      if (!n || n > 4) return { posicoes: null, forma: forma };
      pos = n === 1 ? [q, 0, 0] : n === 2 ? [q, 0, q] : n === 3 ? [q, q, q] : [q, q, q, q];
    } else {
      var temAlm = false, temTarde = false;
      grupos.forEach(function (g) { if (g.h.slots.almoco) temAlm = true; if (g.h.slots.tarde) temTarde = true; });
      tardeSemAlmoco = temTarde && !temAlm;
      var n4 = temAlm && temTarde, idx = n4 ? { manha: 0, almoco: 1, tarde: 2, noite: 3 } : { manha: 0, almoco: 1, tarde: 1, noite: 2 };
      pos = []; for (var i = 0; i < (n4 ? 4 : 3); i++) pos.push(0);
      var algum = false;
      grupos.forEach(function (g) {
        var ks = Object.keys(g.h.slots);
        if (!ks.length && (g.h.jejum || g.h.semanal)) ks = ['manha'];
        ks.forEach(function (k) { pos[idx[k]] = g.q; algum = true; });
      });
      if (!algum) return { posicoes: null, forma: forma };
    }
    var soFrequencia = !grupos.some(function (g) { return Object.keys(g.h.slots).length; });
    return { posicoes: pos, forma: forma, jejum: jejumGeral, semanal: semanal, tardeSemAlmoco: !!tardeSemAlmoco, soFrequencia: soFrequencia };
  }

  // Recomendações: só as de tomada entram (EM JEJUM e similares). O resto é ignorado.
  function recomendacoesSistema(recs) {
    var out = { jejum: false, extras: [], horario: null, refeicoes: false, fraseRefeicoes: '' };
    (recs || []).forEach(function (r) {
      var f = foldIdx(r);
      if (!f || RE_SIS_SEM_REC.test(f) || /^nao\s/.test(f)) return;
      if (/em jejum/.test(f)) { out.jejum = true; return; }
      var ref = f.match(/(\d+)\s*min(?:utos)?\s+antes(?:\s+das\s+principais)?\s+refeic/);
      if (ref || /antes(?:\s+das\s+principais)?\s+refeic/.test(f)) {
        out.refeicoes = true;
        out.fraseRefeicoes = (ref ? ref[1] + ' MIN ANTES' : 'ANTES') + ' DO CAFÉ, ALMOÇO E JANTAR';
        return;
      }
      if (/apos\s+(o\s+)?almoco/.test(f)) { out.horario = out.horario || 'almoco'; return; }
      if (/pela manha|\bcedo\b/.test(f) && !/antes/.test(f)) { out.horario = out.horario || 'manha'; return; }
      if (/\btarde\b/.test(f)) { out.horario = out.horario || 'tarde'; return; }
      if (/\bnoite\b|ao\s+deitar|ceia/.test(f)) { out.horario = out.horario || 'noite'; return; }
      if (/\b(antes|apos|depois|durante|junto)\b|com\s+(agua|alimento|leite|as refeicoes|refeicao)|ao\s+(deitar|dormir|acordar)/.test(f)) {
        out.extras.push(upper(String(r).replace(/[.\s]+$/, '')));
      }
    });
    return out;
  }

  function itemSistema(m, dict) {
    var original = m.bruto.join('\n');
    var limpo = limparNome(m.nome, dict);
    if (!temLetra(limpo.nome)) {
      return item(original, upper(m.nome), 'nao-interpretado', [], { posologia: '(REVISAR POSOLOGIA)' });
    }
    var nome = limpo.nome.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    var regra = escolherRegra(nome, dict);
    var comDose = temDose(nome);
    if (regra === 'insulina') nome = nome.replace(/\s*\b\d+\s*UI\s*\/\s*ML\b/i, '').replace(/\s+/g, ' ').trim();
    var po = posologiaSistema(m.posos);
    var recs = recomendacoesSistema(m.recs);
    var forma = po.forma || limpo.forma || 'comprimido';
    var warnings = [];
    if (!comDose && regra !== 'insulina') warnings.push(AVISO.semDose);
    if (po.soFrequencia && recs.horario && !po.semanal && po.posicoes) {
      var qShift = 0, k;
      for (k = 0; k < po.posicoes.length; k++) if (po.posicoes[k]) qShift = po.posicoes[k];
      var nPre = po.posicoes.filter(function (x) { return x; }).length;
      if (qShift && nPre === 1) {
        var idxH = { manha: 0, almoco: 1, tarde: 1, noite: 2 };
        po.posicoes = [0, 0, 0];
        po.posicoes[idxH[recs.horario] != null ? idxH[recs.horario] : 0] = qShift;
        po.tardeSemAlmoco = recs.horario === 'tarde';
      }
    }
    if (!po.posicoes && (regra === 'fixa' || regra === 'jejum')) po = { posicoes: [4, 0, 0], forma: po.forma };
    var it;
    if (!po.posicoes) {
      it = item(original, nome, 'conferir', warnings, { posologia: '(REVISAR POSOLOGIA)', regra: regra, forma: forma });
    } else {
      var codigo = po.posicoes.map(fmtCanon).join('-');
      var linha = nome + (forma === 'capsula' && regra !== 'insulina' && !po.semanal ? ' caps' : '') + ' ' + codigo;
      it = interpretarLinhaCodigo(linha, dict);
      it.original = original;
      it.nome = nome;
      it.warnings = it.warnings.filter(function (w) { return w !== AVISO.ignorado && !(regra === 'insulina' && w === AVISO.semDose && !comDose); });
      if (it.status !== 'nao-interpretado') it.status = it.warnings.length ? 'conferir' : 'ok';
      var q = 0, iPos;
      for (iPos = 0; iPos < po.posicoes.length; iPos++) if (po.posicoes[iPos]) q = po.posicoes[iPos];
      var soManha = po.posicoes[0] > 0 && po.posicoes.slice(1).every(function (x) { return x === 0; });
      var jejum = recs.jejum || po.jejum;
      if (it.posologia && it.posologia !== '(REVISAR POSOLOGIA)' && it.regra !== 'insulina') {
        if (recs.refeicoes && iguaisNaoZero(po.posicoes) && po.posicoes.length === 3) {
          it.posologia = 'TOMAR ' + fmtTexto(po.posicoes[0], it.forma) + ' ' + recs.fraseRefeicoes;
        } else if (recs.horario === 'almoco' && po.soFrequencia) {
          it.posologia = 'TOMAR ' + fmtTexto(q, it.forma) + ' APÓS O ALMOÇO';
        } else if (po.semanal) {
          it.forma = forma;
          it.posologia = 'TOMAR ' + fmtTexto(q, forma) + ' UMA VEZ POR SEMANA' + (jejum ? ' EM JEJUM' : '');
          it.numerica = nome + ' ' + (q % 4 === 0 ? String(q / 4) : fmtCanon(q)) + ' ' + (forma === 'capsula' ? (q > 4 ? 'CÁPSULAS' : 'CÁPSULA') : (q > 4 ? 'COMPRIMIDOS' : 'COMPRIMIDO')) + ' 1X/SEMANA';
          it.codigo = null;
        } else if (it.regra !== 'fixa' && it.regra !== 'jejum') {
          if (jejum) {
            it.posologia = soManha ? 'TOMAR ' + fmtTexto(q, it.forma) + ' CEDO EM JEJUM' : it.posologia + ' EM JEJUM';
          }
        }
      }
      if (po.tardeSemAlmoco && it.regra === 'geral' && it.posologia) it.posologia = it.posologia.replace(/APÓS ALMOÇO/g, 'À TARDE');
      if (!recs.refeicoes && recs.horario !== 'almoco' && recs.extras.length && it.regra !== 'refeicoes' && it.posologia && it.posologia !== '(REVISAR POSOLOGIA)') {
        it.posologia += ' ' + recs.extras.map(function (x) { return x.replace(/^TOMAR\s+/, ''); }).join(' ');
      }
    }
    it.jejum = !!(recs.jejum || po.jejum);
    it.recomendacoes = recs.extras.slice();
    return it;
  }

  function foldSimplesL(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  // t109/t111 no texto do sistema: "1 vez ao dia" sem horário = PELA MANHÃ, exceto estatinas e benzodiazepínicos (À NOITE);
  // horário explícito prevalece. Inalatórios: forma numérica fiel ao texto, escrita "INALAR ...".
  function ajustarSistemaL(itens) {
    (itens || []).forEach(function (it) {
      if (!it || /^USO\s+CONT/i.test(String(it.nome || ''))) return;
      var bruto = String(it.original || '');
      var f = foldSimplesL(bruto);
      var viaInal = /\|\s*inalat/.test(f) || /\binalatoria\b/.test(f);
      var inal = viaInal || RE_INAL_NOME.test(bruto.toUpperCase()) || /\bBOMBINHA\b|SPRAY\s+ORAL|AEROSSOL|\bPUFFS?\b|NEBULIZ/.test(bruto.toUpperCase());
      var posos = bruto.split('\n').slice(1).filter(function (l) { return l.indexOf('|') !== -1; });
      var fp = foldSimplesL(posos.join(' '));
      if (inal) {
        var nomeI = String(it.nome || '').trim();
        var qtd = null, mj = /(\d+)\s*(?:jatos?|puffs?)/.exec(fp);
        if (mj) qtd = parseInt(mj[1], 10);
        var vezes = null, mv = /\b(\d+|uma|duas|tres)\s*(?:x|vez|vezes)\s*(?:ao|por|\/)\s*dia/.exec(fp);
        if (mv) vezes = { uma: 1, duas: 2, tres: 3 }[mv[1]] || parseInt(mv[1], 10);
        var interv = null;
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
      if (it.codigo !== '1-0-0' || !prefereNoiteL(it.nome)) return;
      var umaVez = /\b(?:1|uma)\s*(?:x|vez)\s*(?:ao|por|\/)\s*dia\b|\bdiariamente\b/.test(fp);
      var explicito = /manha|almoco|tarde|noite|jantar|deitar|jejum|cafe|refeic|cedo|dormir/.test(fp) || /manha|almoco|tarde|noite|jantar|deitar|jejum|refeic/.test(foldSimplesL((it.recomendacoes || []).join(' ')));
      if (umaVez && !explicito) {
        it.codigo = '0-0-1';
        if (it.numerica) it.numerica = it.numerica.replace(/1-0-0$/, '0-0-1');
        it.posologia = String(it.posologia || '').replace(/PELA MANHÃ/g, 'À NOITE');
        it.noitePreferida = true;
      }
    });
  }

  function interpretarSistema(entrada, dict) {
    var itens = lerSistema(entrada).map(function (m) { return itemSistema(m, dict); });
    ajustarSistemaL(itens);
    return itens;
  }

  function formatarNumericoSistema(itens) {
    if (!itens.length) return '';
    return itens.map(function (it) {
      if (it.numerica) return it.numerica;
      var nome = it.nome || upper(it.original);
      return it.codigo ? nome + ' ' + it.codigo : nome + ' (REVISAR POSOLOGIA)';
    }).join('\n') + '\n';
  }

  function detectarSentido(entrada) {
    if (ehSistema(entrada)) return 'sistema';
    return /\b(?:tomar|aplicar)\b/i.test(String(entrada || '')) ? 'texto' : 'codigo';
  }

  function transcrever(entrada, opcoes) {
    var opt = opcoes || {};
    var dict = completarDict(opt.dicionarios);
    var sentido = opt.sentido || 'auto';
    if (sentido !== 'codigo' && sentido !== 'texto' && sentido !== 'sistema') sentido = detectarSentido(entrada);
    if (sentido === 'sistema') {
      var forma = opt.forma === 'escrita' ? 'escrita' : 'numerica';
      var itensS = interpretarSistema(entrada, dict);
      var saidaS = forma === 'escrita' ? formatarTexto(itensS, dict.cabecalho, dict.cabecalhoSubcutaneo) : formatarNumericoSistema(itensS);
      return { sentido: 'sistema', forma: forma, saida: saidaS, itens: itensS };
    }
    var itens = sentido === 'texto' ? interpretarTexto(entrada, dict) : interpretarCodigo(entrada, dict);
    var saida = sentido === 'texto' ? formatarCodigo(itens) : formatarTexto(itens, dict.cabecalho, dict.cabecalhoSubcutaneo);
    return { sentido: sentido, saida: saida, itens: itens };
  }

  var api = {
    versao: 2,
    transcrever: transcrever,
    limparNome: limparNome,
    fold: fold,
    detectarSentido: detectarSentido,
    ehSistema: ehSistema,
    dicionariosPadrao: dicionariosPadrao,
    dicionariosDeTexto: dicionariosDeTexto,
    textosDeDicionarios: textosDeDicionarios,
    migrarDicionariosSalvos: migrarDicionariosSalvos,
    exemplos: { codigo: EXEMPLO_CODIGO, texto: EXEMPLO_TEXTO, sistema: EXEMPLO_SISTEMA, sistemaReal: EXEMPLO_SISTEMA_REAL }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Transcritor = api;
})();
