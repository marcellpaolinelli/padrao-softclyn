# Padrão Softclyn

Variante do site **Documentos** feita para colar no **Softclyn** (prontuário). Site de arquivo único (`index.html`, sem backend); tudo roda no navegador e nada é enviado a servidor. Sem dados reais em testes/prévias (só "P. EXEMPLO").

Igual ao Documentos: abas Exames, Atendimentos, Receituários, Prescrições padrão; checklists; posologia numérica/escrita; Baixar Word (.docx); Imprimir; Escolher pasta; formatação numérica; mobile; PWA offline.

## Diferenças em relação ao Documentos
1. **Sem logo/timbre da prefeitura** na folha, no Word e na impressão. O espaço do cabeçalho foi mantido em branco (mesma altura) para não mexer nas posições do texto.
2. **Copiar** não gera mais HTML rico. Antes ele gravava `text/html` com `font-family:Calibri;font-size:11pt` em cada parágrafo — o editor do Softclyn aceitava essa fonte e por isso o texto colado mudava de fonte.
   - **Copiar** (padrão): grava **só `text/plain`**, com quebras de linha, tabs mantidas, e normalizado (NBSP→espaço, zero-width removido, CRLF→LF, sem espaços no fim da linha, sem linhas em branco extras, sem linha em branco no início). Sem HTML não há fonte para o Softclyn manter: o texto cai na fonte padrão do campo.
   - **Copiar HTML simples** (alternativa): `text/html` só com `<p>` e `<br>` (sem style, class, font, span, table) + o mesmo `text/plain`.
   - Se a API de área de transferência não existir/falhar: textarea oculta + `execCommand('copy')` (só texto puro).
3. Nome do PWA/cache próprio: `padrao-softclyn-v1` (não conflita com o Documentos).

`src/normalizar.js` é a normalização do limpador `softclyn-texto`, com a opção `manterTabs`. `src/transcritor-logica.js` é idêntico ao do Transcritor (SHA verificado em `test/test.js`).

## Pesquisa sobre o Softclyn (resumo; detalhes no relatório)
- Confirmado: Softclyn é sistema web/app de prontuário (manual em softclyn.com.br/manual).
- **Não confirmado**: tipo do editor (a barra de ferramentas do manual lembra CKEditor 4, só inferência), fonte e tamanho padrão, e como trata HTML colado. 

## Rodar e testar
```
python3 build.py          # gera index.html a partir de src/
node test/test.js         # lógica, docx sem logo, texto puro/HTML simples
node test/chrome-editor.js  # Chromium via CDP (editor, Word, impressão, mobile, cópia)
```

## Status
Prévia local. **Não publicado**; GitHub Pages desligado. Fluxo: prévia → aprovação do Marcell → publicar.

Repositório (vazio, sem Pages): `marcellpaolinelli/padrao-softclyn` → URL futura `marcellpaolinelli.github.io/padrao-softclyn/`. O banco IndexedDB (pasta escolhida) e o cache têm nomes próprios (`padrao-softclyn-config`, `padrao-softclyn-v1`) porque compartilham a origem github.io com o Documentos.

## Atualização t124–t128
- Sem o espaço do cabeçalho: margem superior de 20 mm na folha, na impressão e no Word (o Word não tem mais parte de cabeçalho).
- Prescrições padrão e risco cirúrgico sem a linha "CONGONHAL, data". Nenhum modelo cita Congonhal/prefeitura.
- Nenhum modelo tem data automática (dd/mm/aaaa) no corpo nem no rodapé: o Softclyn já põe data e assinatura. Uma linha digitada/colada que seja só uma data dd/mm/aaaa também é retirada ao gerar Word/cópia.
- Fonte das folhas, impressão e Word: "DejaVu Serif Condensed", fallback 'DejaVu Serif', serif; 11 pt (medido no PDF impresso pelo Softclyn: corpo 11 pt, entrelinha 14,6 pt, margens laterais 20 mm).
- Colagem de qualquer fonte (t127), `prepararColagem` em `src/normalizar.js`:
  - usa o texto puro da área de transferência (o HTML do Word com mso-*/spans é ignorado); se só houver HTML, converte em texto;
  - NBSP, zero-width, CRLF, aspas curvas;
  - WhatsApp: `*negrito*`, `_itálico_`, `~tachado~` perdem os marcadores só quando abrem após início/espaço/pontuação de abertura e fecham antes de fim/espaço/pontuação, sem espaço interno; `2*3`, `5 * 4`, `arquivo_nome_x` e `* item` de lista ficam;
  - PDF: hifenização de fim de linha desfeita (`hiper-` + `tensão`); linhas quebradas no meio da frase são juntadas só se a linha tiver 45+ caracteres e a seguinte começar com minúscula (linhas curtas de medicamento/posologia ficam separadas);
  - listas: `• · ▪ - – — *` e `o` (marcador do Word) viram `-ITEM`; `1.` / `1)` viram `1- `.
- Copiar padrão continua só `text/plain`.

## Atualização t129–t130
- Entrelinha 14,6 pt (folha, impressão e Word, `w:line="292" w:lineRule="exact"`), inclusive no risco cirúrgico.
- Margens laterais de 20 mm (folha, impressão e Word).
- Risco cirúrgico sem a linha de assinatura "______".
- Nova aba **Conversão**, à esquerda de Exames e tela inicial: folha em branco (sem NOME, modelo, checklist ou seletor de tipo), mesma formatação e normalização de colagem; Copiar, Limpar, Word e Imprimir funcionam. Cache `padrao-softclyn-v5`.
