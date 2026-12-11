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
node test/transcritor.test.js
node test/exames-ocr.test.js  # transcrição de exames (laudos fictícios)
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

## Atualização t140 — transcrever exame anexado (PDF ou imagem)

Aba **Conversão**: botão **Anexar exame** (PDF ou imagem, vários de uma vez), arrastar e soltar sobre a folha ou **Ctrl+V** de print. O texto sai já no padrão das anotações (`-LABS (DD/MM/AA): HMG OK / GLIC:112* / … / LPa:85*`, `-ECG (D): SINUSAL, SÂQRS:0, FC:79 BPM`, `-ECOTT`, `-TE`, `-HOLTER`, `-MAPA`, `-DOPPLER CARÓTIDAS`, `-ANGIOTC CORONÁRIAS`, `-CINTILO`, `-RX TÓRAX`, `-RNM DO CORAÇÃO`, genérico para USG/TC…) e vai direto para a folha (substitui se estiver em branco; senão acrescenta abaixo).

- **100% local.** PDF com texto: pdf.js lê o texto com as coordenadas (linhas refeitas por x/y). PDF escaneado: a página é renderizada a ~200 dpi e passa no OCR. Imagem: cinza + normalização do fundo + contraste + ampliação ~2x, depois OCR (tesseract.js, português). HEIC só abre no Safari; nos outros navegadores aparece um aviso.
- **Bibliotecas em `vendor/`** (ver `vendor/LEIA-ME.md`), baixadas só no 1º anexo; o service worker (`padrao-softclyn-v7`) guarda `vendor/*` num cache próprio na 1ª utilização → funciona offline depois.
- **Regras** (em `src/exames-ocr.js`, testável no Node): tudo em maiúsculas exceto `LPa` (e o `x` das pressões, `146x104`); vírgula decimal; sem espaço após `:`; data da coleta/realização (nunca nascimento ou impressão; liberação só como último recurso, com aviso; `()` + aviso quando não há data); `*` só quando o laboratório marca ou a referência foi lida com segurança; `**` para crítico; LDL/não-HDL sem `*` (dependem do risco) e com aviso; valor implausível (erro de OCR) sai com `?` e aviso; nunca inventa conteúdo.
- **Painel de conferência** (fora da folha; não imprime, não copia, não vai para o Word): avisos por arquivo ("Arquivo 1", sem nome do arquivo) e o texto extraído (com nome, CPF, convênio, telefone etc. mascarados). Limpar zera.
- **LGPD:** nada é gravado no navegador (o tesseract roda com `cacheMethod:'none'`; o único item no IndexedDB continua sendo o handle da pasta); nome, CPF, RG, convênio, prontuário saem da transcrição.
- **Testes:** `node test/exames-ocr.test.js` (laudos fictícios) e a parte t140 de `node test/chrome-editor.js` (PDF digital, PNG por arrastar, Ctrl+V, PDF escaneado, HEIC, Copiar, impressão, celular 390/360, offline). Laudos fictícios em `test/fixtures-exames/` (`gerar.py` refaz os HTML). Prévias: `previas/conversao-exame-desktop.png` e `previas/conversao-exame-mobile.png`.
