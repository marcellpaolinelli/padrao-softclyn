# vendor/ — bibliotecas da transcrição de exames (carregadas só no 1º anexo)

Tudo roda no navegador; nenhum arquivo de exame sai do aparelho.

| Pasta | Biblioteca | Versão | Licença |
|---|---|---|---|
| `pdfjs/` | pdf.js (build *legacy*, compatível com Safari/iOS mais antigos) + decodificadores wasm (JBIG2, OpenJPEG, QCMS) | pdfjs-dist 6.5.438 | Apache-2.0 (ver LICENSE*) |
| `tesseract/` | tesseract.js + worker + núcleo wasm (3 variantes: lstm, simd-lstm, relaxedsimd-lstm — o navegador baixa só a que suporta) | tesseract.js 7.0.0 / tesseract.js-core 7.0.0 | Apache-2.0 |
| `tesseract/por.traineddata.gz` | modelo de português `tessdata_fast` (gzip; descompactado pelo próprio tesseract.js) | tessdata_fast | Apache-2.0 |

Atualizar: `npm i pdfjs-dist tesseract.js tesseract.js-core` num diretório temporário e copiar os mesmos arquivos.
O service worker (`sw.js`) guarda `vendor/*` em cache na 1ª utilização, para funcionar offline depois.
