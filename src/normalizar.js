/* Padrão Softclyn: normalização (reaproveitada do limpador de texto, t122) de texto (sem dependências).
   Usado pela página (window.SoftclynTexto) e pelos testes em node (require). */
(function (raiz) {
  'use strict';

  // Espaços "estranhos" que viram espaço normal: tabulação, NBSP e espaços Unicode de largura fixa.
  var RE_ESPACOS = /[\t\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
  var RE_ESPACOS_SEM_TAB = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
  // Invisíveis (largura zero): removidos, e não trocados por espaço, para não separar palavras.
  var RE_INVISIVEIS = /[\u200B\u2060\uFEFF\u00AD]/g;
  // Aspas "inteligentes" → aspas simples retas.
  var RE_ASPAS_DUPLAS = /[\u201C\u201D\u201E\u201F\u2033]/g;
  var RE_ASPAS_SIMPLES = /[\u2018\u2019\u201A\u201B\u2032]/g;
  // Marcadores de lista no começo da linha → hífen (se a linha já começa com hífen, só troca o marcador, sem duplicar).
  var RE_BULLET_INICIO = /^([ ]*)(?!-[ ]|-$)[\u2022\u2023\u25E6\u2043\u2219\u25AA\u25CF\u25CB\u25A0\u00B7\u25D8\uF0B7][ ]*/;

  // opcoes.manterTabs: não troca a tabulação por espaço (colunas do Controle de PA).
  function normalizar(texto, opcoes) {
    var manterTabs = !!(opcoes && opcoes.manterTabs);
    var t = String(texto == null ? '' : texto);
    t = t.replace(/\r\n?/g, '\n');
    t = t.replace(RE_INVISIVEIS, '');
    t = t.replace(manterTabs ? RE_ESPACOS_SEM_TAB : RE_ESPACOS, ' ');
    t = t.replace(RE_ASPAS_DUPLAS, '"').replace(RE_ASPAS_SIMPLES, "'");
    var linhas = t.split('\n').map(function (l) {
      l = l.replace(RE_BULLET_INICIO, '$1- ');
      return manterTabs ? l.replace(/[ \t]+$/, '') : l.replace(/ +$/, '');
    });
    t = linhas.join('\n');
    // 3 ou mais linhas em branco seguidas = 4 ou mais \n seguidos → no máximo 1 linha em branco (\n\n)
    t = t.replace(/\n{4,}/g, '\n\n');
    return t;
  }


  // ---- t127: colagem de qualquer fonte (Word, PDF, WhatsApp, outros sistemas) → padrão Softclyn ----
  var RE_ITEM = /^\s*(?:[-–—*•·▪◦]|\d{1,2}[.)]|[a-zA-Z][.)])\s+/;          // linha que começa item de lista
  var RE_ROTULO = /^\s*(?:NOME|HD|SOLICITO|USO\b|HISTÓRIA|ANTECEDENTES|CONDUTA|EXAME|SINAIS|HIPÓTESE|CONTROLE|DATA\b)/i;
  var RE_FIM_FRASE = /[.:;!?]$/;

  // WhatsApp: *negrito*, _itálico_, ~tachado~. Só tira os marcadores quando é seguro:
  // abre depois de início/espaço/pontuação de abertura, fecha antes de fim/espaço/pontuação,
  // o conteúdo não começa nem termina com espaço e não contém o próprio marcador. Assim "2*3", "5 * 4",
  // "a_b", nomes de arquivo e o "*" de lista no começo da linha ("* item") ficam como estão.
  function tirarMarcadoresWhatsApp(t) {
    var antes = /(^|[\s(\[{"'“‘,;:])/;
    t = t.replace(/(^|[\s(\[{"'“‘,;:])\*(?!\s)([^*\n]*?[^\s*])\*(?=$|[\s)\]}"'”’.,;:!?])/gm, '$1$2');
    t = t.replace(/(^|[\s(\[{"'“‘,;:])_(?!\s)([^_\n]*?[^\s_])_(?=$|[\s)\]}"'”’.,;:!?])/gm, '$1$2');
    t = t.replace(/(^|[\s(\[{"'“‘,;:])~(?!\s)([^~\n]*?[^\s~])~(?=$|[\s)\]}"'”’.,;:!?])/gm, '$1$2');
    return t;
  }

  // PDF: junta linhas quebradas no meio da frase e desfaz a hifenização de fim de linha.
  // - "hiper-\ntensão" (letra, hífen, quebra, letra minúscula) → "hipertensão".
  // - linha que não termina em pontuação de fim (. : ; ! ?) e seguinte que começa com letra minúscula → junta com espaço.
  // Não junta quando a linha seguinte começa item de lista, rótulo (NOME:, HD:, SOLICITO:, USO...), nem através de linha em branco.
  function juntarQuebrasPdf(t) {
    var L = t.split('\n'), out = [];
    for (var i = 0; i < L.length; i++) {
      var atual = L[i];
      while (i + 1 < L.length) {
        var prox = L[i + 1];
        if (!atual.trim() || !prox.trim()) break;
        if (RE_ITEM.test(prox) || RE_ROTULO.test(prox)) break;
        var hifen = /[A-Za-zÀ-ÿ]-$/.test(atual.replace(/\s+$/, '')) && /^[a-zà-ÿ]/.test(prox.replace(/^\s+/, ''));
        // junta só se a linha atual é longa (quebra de largura de página do PDF, >= 45 caracteres); linhas curtas
        // (medicamento / posologia, uma por linha) ficam separadas mesmo que a seguinte comece com minúscula.
        var meio = atual.replace(/\s+$/, '').length >= 45 && !RE_ITEM.test(atual) && !RE_FIM_FRASE.test(atual.replace(/\s+$/, '')) && /[A-Za-zÀ-ÿ,]$/.test(atual.replace(/\s+$/, '')) && /^[a-zà-ÿ]/.test(prox.replace(/^\s+/, ''));
        if (hifen) { atual = atual.replace(/\s+$/, '').replace(/-$/, '') + prox.replace(/^\s+/, ''); i++; }
        else if (meio) { atual = atual.replace(/\s+$/, '') + ' ' + prox.replace(/^\s+/, ''); i++; }
        else break;
      }
      out.push(atual);
    }
    return out.join('\n');
  }

  // Listas: marcadores (•, ·, ▪, *, –, —, "o") viram "-ITEM" (padrão do site: hífen colado ao texto);
  // numeração "1." / "1)" / "a)" vira "1- " …; tabs/NBSP já normalizados antes.
  function normalizarListas(t) {
    var temLista = t.split('\n').filter(function (l) { return /^\s*(?:[-–—*•·▪◦‣⁃]\s*\S|\d{1,2}[.)]\s+\S)/.test(l); }).length > 0;
    return t.split('\n').map(function (l) {
      var m;
      // "o" só é marcador (lista do Word em fonte Symbol) se o resto começa com maiúscula/dígito, ou se veio seguido de
      // tabulação, ou se o texto colado tem outras linhas de lista (contexto de lista). Senão é a palavra "o".
      if ((m = l.match(/^(\s*)o(?:\t+[ ]*|[ ]+)(\S.*)$/)) && (/\t/.test(l.slice(0, l.indexOf(m[2]))) || !/^[a-zà-ÿ]/.test(m[2]) || temLista)) return m[1] + '-' + m[2];
      if ((m = l.match(/^(\s*)[-–—*•·▪◦‣⁃]\s+(\S.*)$/)) ) {
        // "o " só é marcador se o resto começa com maiúscula/dígito (senão é a palavra "o")
        return m[1] + '-' + m[2];
      }
      if ((m = l.match(/^(\s*)[-–—•·▪◦‣⁃](\S.*)$/)) && !/^\s*-\s*$/.test(l)) return m[1] + '-' + m[2];
      if ((m = l.match(/^(\s*)(\d{1,2})[.)]\s+(\S.*)$/))) return m[1] + m[2] + '- ' + m[3];
      return l;
    }).join('\n');
  }

  // Texto colado → texto pronto para inserir. opts: { html, manterTabs }.
  // Se não houver texto puro mas houver HTML (Word às vezes), converte o HTML em texto.
  function prepararColagem(texto, opts) {
    opts = opts || {};
    var t = String(texto == null ? '' : texto);
    if (!t.trim() && opts.html) t = htmlParaTexto(opts.html);
    t = t.replace(/\r\n?/g, '\n');
    if (!opts.manterTabs) t = t.replace(/^([ ]*)o\t+[ ]*/gm, '$1-'); // marcador "o" + tabulação (lista do Word) antes de a tabulação virar espaço
    t = normalizar(t, { manterTabs: !!opts.manterTabs });
    t = tirarMarcadoresWhatsApp(t);
    t = normalizarListas(t); // antes de juntar: "o TGO" (marcador do Word) vira "-TGO" e não é confundido com continuação
    t = juntarQuebrasPdf(t);
    t = t.replace(/[ ]{2,}/g, function (m, off, str) { return opts.manterTabs ? m : ' '; });
    return t;
  }

  // Sem DOM (node): conversão simples de HTML em texto.
  function htmlParaTextoSimples(html) {
    var t = String(html || '').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head|noscript)[\s\S]*?<\/\1>/gi, '');
    t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '\n- ').replace(/<\/(p|div|li|tr|h[1-6]|ul|ol|table|blockquote)>/gi, '\n').replace(/<\/t[dh]>/gi, '\t');
    t = t.replace(/<[^>]+>/g, '');
    t = t.replace(/&nbsp;/g, '\u00A0').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); });
    return t.replace(/[ \t]+\n/g, '\n').replace(/\n{2,}/g, '\n').replace(/^\n+|\n+$/g, '');
  }
  var BLOCOS = /^(address|article|aside|blockquote|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tbody|tfoot|thead|tr|ul)$/i;

  // Converte HTML (quando a área de transferência só tem text/html) em texto puro.
  // Não executa nada: scripts, estilos e cabeçalhos são descartados; <br> e blocos viram quebra de linha;
  // células de tabela são separadas por tabulação (que a normalização troca por espaço).
  function htmlParaTexto(html, doc) {
    var d = doc || (typeof document !== 'undefined' ? document.implementation.createHTMLDocument('') : null);
    if (!d) return htmlParaTextoSimples(html);
    var corpo = d.createElement('div');
    corpo.innerHTML = String(html || '').replace(/<!--[\s\S]*?-->/g, '');
    [].forEach.call(corpo.querySelectorAll('script,style,noscript,template,head,meta,link,title'), function (e) { e.parentNode.removeChild(e); });
    var saida = '';
    function quebra() { if (saida && !/\n$/.test(saida)) saida += '\n'; }
    function visita(no) {
      if (no.nodeType === 3) { saida += no.nodeValue.replace(/[\r\n]+/g, ' '); return; }
      if (no.nodeType !== 1) return;
      var tag = no.tagName.toLowerCase();
      if (tag === 'br') { saida += '\n'; return; }
      var bloco = BLOCOS.test(tag);
      if (bloco) quebra();
      if (tag === 'li') {
        // evita "- - item" quando o próprio texto do item já começa com marcador
        var t0 = (no.textContent || '').replace(/^[\s\u00A0]+/, '');
        if (!/^([-\u2022\u2023\u25E6\u2043\u2219\u25AA\u25CF\u25CB\u25A0\u00B7])/.test(t0)) saida += '- ';
      }
      var filhos = no.childNodes, celulas = 0;
      for (var i = 0; i < filhos.length; i++) {
        var f = filhos[i];
        if ((tag === 'tr') && f.nodeType === 1 && /^(td|th)$/i.test(f.tagName)) {
          if (celulas++) saida += '\t';
        }
        visita(f);
      }
      if (bloco) quebra();
    }
    visita(corpo);
    return saida.replace(/^\n+|\n+$/g, '');
  }

  var api = { normalizar: normalizar, htmlParaTexto: htmlParaTexto, prepararColagem: prepararColagem, tirarMarcadoresWhatsApp: tirarMarcadoresWhatsApp, juntarQuebrasPdf: juntarQuebrasPdf, normalizarListas: normalizarListas };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.SoftclynTexto = api;
})(typeof self !== 'undefined' ? self : this);
