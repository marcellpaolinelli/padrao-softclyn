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

  var BLOCOS = /^(address|article|aside|blockquote|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|tbody|tfoot|thead|tr|ul)$/i;

  // Converte HTML (quando a área de transferência só tem text/html) em texto puro.
  // Não executa nada: scripts, estilos e cabeçalhos são descartados; <br> e blocos viram quebra de linha;
  // células de tabela são separadas por tabulação (que a normalização troca por espaço).
  function htmlParaTexto(html, doc) {
    var d = doc || (typeof document !== 'undefined' ? document.implementation.createHTMLDocument('') : null);
    if (!d) throw new Error('sem documento');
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

  var api = { normalizar: normalizar, htmlParaTexto: htmlParaTexto };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.SoftclynTexto = api;
})(typeof self !== 'undefined' ? self : this);
