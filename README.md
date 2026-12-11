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
- **Não confirmado**: tipo do editor (a barra de ferramentas do manual lembra CKEditor 4, só inferência), fonte e tamanho padrão, e como trata HTML colado. Por isso as folhas ainda usam Calibri 11 (igual ao Documentos). Para trocar pela fonte do Softclyn é preciso um print do editor ou a fonte/tamanho informados.

## Rodar e testar
```
python3 build.py          # gera index.html a partir de src/
node test/test.js         # lógica, docx sem logo, texto puro/HTML simples
node test/chrome-editor.js  # Chromium via CDP (editor, Word, impressão, mobile, cópia)
```

## Status
Prévia local. **Não publicado**; GitHub Pages desligado. Fluxo: prévia → aprovação do Marcell → publicar.

Repositório (vazio, sem Pages): `marcellpaolinelli/padrao-softclyn` → URL futura `marcellpaolinelli.github.io/padrao-softclyn/`. O banco IndexedDB (pasta escolhida) e o cache têm nomes próprios (`padrao-softclyn-config`, `padrao-softclyn-v1`) porque compartilham a origem github.io com o Documentos.
