'use strict';
const T = require('../src/transcritor-logica.js');

let failed = 0;
let passed = 0;

function bloco(saida, nome) {
  const partes = String(saida).split(/\n\n+/);
  for (const p of partes) {
    if (p.indexOf('-' + nome) === 0 || p.indexOf('-' + nome + '\n') !== -1) {
      const lines = p.trim().split('\n');
      return { nome: lines[0], posologia: lines.slice(1).join('\n') };
    }
  }
  // fallback: first item after header
  const lines = String(saida).trim().split('\n').filter((l, i, a) => true);
  const idx = lines.findIndex((l) => l.charAt(0) === '-');
  if (idx === -1) return { nome: '', posologia: '' };
  return { nome: lines[idx], posologia: lines[idx + 1] || '' };
}

function posologiaDe(entrada, sentido) {
  const r = T.transcrever(entrada, { sentido: sentido || 'codigo' });
  const lines = r.saida.trim().split('\n');
  const idx = lines.findIndex((l) => l.charAt(0) === '-');
  return {
    saida: r.saida,
    sentido: r.sentido,
    nome: idx >= 0 ? lines[idx] : '',
    posologia: idx >= 0 ? (lines[idx + 1] || '') : '',
    item: r.itens[0] || null,
    codigoSaida: r.sentido === 'texto' ? r.saida.trim() : (r.itens[0] && r.itens[0].codigo)
  };
}

function eq(atual, esperado, titulo) {
  if (atual === esperado) {
    passed++;
    console.log('OK  ' + titulo);
  } else {
    failed++;
    console.log('FALHOU  ' + titulo);
    console.log('  esperado: ' + JSON.stringify(esperado));
    console.log('  atual:    ' + JSON.stringify(atual));
  }
}

function ok(cond, titulo, detalhe) {
  if (cond) {
    passed++;
    console.log('OK  ' + titulo);
  } else {
    failed++;
    console.log('FALHOU  ' + titulo);
    if (detalhe) console.log('  ' + detalhe);
  }
}

// ---- Novas regras: furosemida 1-1-0 ----
(function () {
  const r = posologiaDe('FUROSEMIDA 40MG 1-1-0');
  eq(r.nome, '-FUROSEMIDA 40MG', 'Furosemida 1-1-0 nome');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H', 'Furosemida 1-1-0 posologia');
})();

(function () {
  const r = posologiaDe('Furosemida 40 mg 1-1-0');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H', 'Furosemida minúsculas 1-1-0');
})();

(function () {
  const r = posologiaDe('LASIX 40MG 1-1-0');
  eq(r.nome, '-LASIX 40MG', 'Lasix 1-1-0 nome');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H', 'Lasix 1-1-0 posologia');
})();

(function () {
  const r = posologiaDe('FUROSEMIDA 40MG 110');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H', 'Furosemida compacto 110');
})();

(function () {
  const r = posologiaDe('FUROSEMIDA 40MG 1-0-0');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO PELA MANHÃ', 'Furosemida 1-0-0 regra geral');
})();

(function () {
  const r = posologiaDe('FUROSEMIDA 40MG 1-0-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO DE 12/12H', 'Furosemida 1-0-1 regra geral');
})();

(function () {
  const r = posologiaDe('FUROSEMIDA 40MG 1-1-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO 8/8H', 'Furosemida 1-1-1 regra geral');
})();

(function () {
  const r = posologiaDe('FUROSEMIDA 40MG 2-2-0');
  eq(r.posologia, 'TOMAR 02 COMPRIMIDOS PELA MANHÃ E 02 COMPRIMIDOS APÓS ALMOÇO', 'Furosemida 2-2-0 regra geral');
})();

// texto → código furosemida
(function () {
  const entrada = '-FUROSEMIDA 40MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H';
  const r = T.transcrever(entrada, { sentido: 'texto' });
  eq(r.saida.trim(), 'FUROSEMIDA 40MG 1-1-0', 'Texto→código furosemida 16h');
  eq(T.detectarSentido(entrada), 'texto', 'Detecta texto pela frase das 16h/TOMAR');
})();

// ---- Insulina NPH ----
(function () {
  const r = posologiaDe('INSULINA NPH 20-0-10');
  eq(r.nome, '-INSULINA NPH', 'Insulina NPH 20-0-10 nome (sem dose de apresentação)');
  eq(r.posologia, 'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE', 'Insulina NPH 20-0-10 posologia');
  ok(!/COMPRIMID/.test(r.posologia) && !/CÁPSULA/.test(r.posologia), 'Insulina não usa comprimido/cápsula');
})();

(function () {
  const r = posologiaDe('INSULINA NPH 10-10-0-8');
  eq(r.posologia, 'APLICAR 10 UI PELA MANHÃ, 10 UI APÓS ALMOÇO E 8 UI À NOITE', 'Insulina NPH 10-10-0-8 (omite tarde=0, UI sem zero à esquerda)');
})();

(function () {
  const r = posologiaDe('NPH 20-0-10');
  eq(r.nome, '-NPH', 'NPH sozinho nome');
  eq(r.posologia, 'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE', 'NPH sozinho posologia');
})();

(function () {
  const r = posologiaDe('INSULINA HUMANA NPH 10-0-10');
  eq(r.nome, '-INSULINA HUMANA NPH', 'Insulina humana NPH nome');
  eq(r.posologia, 'APLICAR 10 UI PELA MANHÃ E 10 UI À NOITE', 'Insulina humana NPH posologia');
})();

(function () {
  const r = posologiaDe('INSULINA NPH 10-0-0');
  eq(r.posologia, 'APLICAR 10 UI PELA MANHÃ', 'Insulina só de manhã');
})();

(function () {
  const r = posologiaDe('INSULINA NPH 10-10-10');
  eq(r.posologia, 'APLICAR 10 UI PELA MANHÃ, 10 UI APÓS ALMOÇO E 10 UI À NOITE', 'Insulina 10-10-10 lista horários (não 8/8H)');
})();

(function () {
  const r = posologiaDe('INSULINA NPH 8-0-12');
  eq(r.posologia, 'APLICAR 8 UI PELA MANHÃ E 12 UI À NOITE', 'UI 8 sem zero à esquerda');
})();

(function () {
  const r = posologiaDe('Insulina NPH caps 20-0-10');
  eq(r.posologia, 'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE', 'Insulina ignora caps/cápsula');
  ok(!/CÁPSULA/.test(r.posologia), 'Insulina com caps não vira cápsula');
})();

(function () {
  const r = posologiaDe('INSULINA NPH 20-0');
  eq(r.posologia, 'APLICAR 20 UI PELA MANHÃ', 'Insulina 2 posições 20-0');
})();

// texto → código insulina + detecção automática
(function () {
  const entrada = '-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE';
  const r = T.transcrever(entrada, { sentido: 'texto' });
  eq(r.saida.trim(), 'INSULINA NPH 20-0-10', 'Texto→código insulina 20-0-10');
  eq(T.detectarSentido(entrada), 'texto', 'Detecta texto por APLICAR');
  const auto = T.transcrever(entrada, { sentido: 'auto' });
  eq(auto.sentido, 'texto', 'Auto escolhe texto para frase de insulina');
  eq(auto.saida.trim(), 'INSULINA NPH 20-0-10', 'Auto texto→código insulina');
})();

(function () {
  // 10-10-0-8 e 10-10-8 geram a mesma frase (tarde=0 é omitida), então
  // o texto volta no código de 3 posições, equivalente: 10-10-8.
  const entrada = '-INSULINA NPH\nAPLICAR 10 UI PELA MANHÃ, 10 UI APÓS ALMOÇO E 8 UI À NOITE';
  const r = T.transcrever(entrada, { sentido: 'texto' });
  eq(r.saida.trim(), 'INSULINA NPH 10-10-8', 'Texto→código insulina sem “à tarde” usa 3 posições (10-10-8 ≡ 10-10-0-8)');
})();

(function () {
  const r = posologiaDe('INSULINA NPH 10-5-4-8');
  eq(r.posologia, 'APLICAR 10 UI PELA MANHÃ, 5 UI APÓS ALMOÇO, 4 UI À TARDE E 8 UI À NOITE', 'Insulina 4 posições com tarde');
  const volta = T.transcrever('-INSULINA NPH\n' + r.posologia, { sentido: 'texto' });
  eq(volta.saida.trim(), 'INSULINA NPH 10-5-4-8', 'Texto→código insulina 4 posições (almoço e tarde distintos)');
})();

// ---- Regras antigas (regressão) ----
(function () {
  const r = posologiaDe('D-PREV 7000UI/SEM');
  eq(r.nome, '-D-PREV 7000UI', 'Vit D tira /SEM do nome');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA', 'Vit D semanal');
})();

(function () {
  const r = posologiaDe('ADDERA D3 7000UI 1-0-0');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA', 'Adderá D3 fixa (ignora código)');
})();

(function () {
  const r = posologiaDe('B12 1000 mcg 1-0-0');
  eq(r.nome, '-B12 1000MCG', 'B12 nome');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO SUBLINGUAL CEDO EM JEJUM POR 3 MESES', 'B12 posologia fixa');
})();

(function () {
  const r = posologiaDe('Mecobalamina 1-0-0');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO SUBLINGUAL CEDO EM JEJUM POR 3 MESES', 'Mecobalamina fixa');
})();

(function () {
  const r = posologiaDe('Levotiroxina 75 mcg 101');
  eq(r.nome, '-LEVOTIROXINA 75MCG', 'Levo nome');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO CEDO EM JEJUM', 'Levo jejum ignora código');
})();

(function () {
  const r = posologiaDe('Puran T4 50 mcg 1-1-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO CEDO EM JEJUM', 'Puran jejum');
})();

(function () {
  const r = posologiaDe('Losartana 50 mg 1-0-1');
  eq(r.nome, '-LOSARTANA 50MG', 'Losartana nome');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO DE 12/12H', 'Losartana 12/12H');
})();

(function () {
  const r = posologiaDe('Losartana potássica 50 mg 1-0-1');
  eq(r.nome, '-LOSARTANA 50MG', 'Tira sufixo potássica');
})();

(function () {
  const r = posologiaDe('Besilato de anlodipino 5 mg 1-0-0');
  eq(r.nome, '-ANLODIPINO 5MG', 'Tira prefixo de sal');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO PELA MANHÃ', 'Anlodipino manhã');
})();

(function () {
  const r = posologiaDe('HCTZ 25 mg 1-0-0');
  eq(r.nome, '-HIDROCLOROTIAZIDA 25MG', 'Expande HCTZ');
})();

(function () {
  const r = posologiaDe('Citrato de potássio 10 ml 1-0-1');
  eq(r.nome, '-CITRATO DE POTÁSSIO 10ML', 'Não tira sal quando vem íon');
})();

(function () {
  const r = posologiaDe('Metformina 850 mg 1-0-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ E 01 COMPRIMIDO APÓS JANTAR', 'Metformina 1-0-1 refeições');
})();

(function () {
  const r = posologiaDe('Glifage 500 mg 1-1-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ, ALMOÇO E JANTAR', 'Glifage 1-1-1 refeições');
})();

(function () {
  const r = posologiaDe('Omeprazol 20 mg caps 1-0-0');
  eq(r.posologia, 'TOMAR 01 CÁPSULA PELA MANHÃ', 'Caps → cápsula');
})();

(function () {
  const r = posologiaDe('Sinvastatina 20 mg 1/2-0-1/2');
  eq(r.posologia, 'TOMAR 1/2 COMPRIMIDO DE 12/12H', 'Fração 1/2 e 12/12H');
})();

(function () {
  const r = posologiaDe('Atenolol 25 mg 1-1-1-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO 6/6H', '4 posições iguais = 6/6H');
})();

(function () {
  const r = posologiaDe('Algo 10 mg 1-1-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO 8/8H', '3 posições iguais = 8/8H');
})();

(function () {
  const r = posologiaDe('Algo 10 mg 1-1');
  eq(r.posologia, 'TOMAR 01 COMPRIMIDO 12/12H', '2 posições iguais = 12/12H');
})();

(function () {
  const r = posologiaDe('Sem código nenhum');
  eq(r.posologia, '(REVISAR POSOLOGIA)', 'Sem código → revisar');
})();

// texto → código regras antigas
(function () {
  const r = T.transcrever('-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H', { sentido: 'texto' });
  eq(r.saida.trim(), 'LOSARTANA 50MG 1-0-1', 'Texto→código 12/12H');
})();

(function () {
  const r = T.transcrever('-LEVOTIROXINA 75MCG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM', { sentido: 'texto' });
  eq(r.saida.trim(), 'LEVOTIROXINA 75MCG 1-0-0', 'Texto→código jejum');
})();

(function () {
  const r = T.transcrever('-D-PREV 7000UI\nTOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA', { sentido: 'texto' });
  eq(r.saida.trim(), 'D-PREV 7000UI 1 COMPRIMIDO 1X/SEMANA', 'Texto→código vit D semanal (t112: igual ao Documentos)');
})();

(function () {
  const r = T.transcrever('-B12 1000MCG\nTOMAR 01 COMPRIMIDO SUBLINGUAL CEDO EM JEJUM POR 3 MESES', { sentido: 'texto' });
  eq(r.saida.trim(), 'B12 1000MCG 1-0-0', 'Texto→código B12 fixa');
})();

// dicionários / restaurar padrão
(function () {
  const padrao = T.dicionariosPadrao();
  ok(padrao.insulina.indexOf('NPH') !== -1 && padrao.insulina.indexOf('INSULINA NPH') !== -1, 'Padrão inclui NPH e INSULINA NPH');
  ok(padrao.tarde16h.indexOf('FUROSEMIDA') !== -1 && padrao.tarde16h.indexOf('LASIX') !== -1, 'Padrão inclui FUROSEMIDA e LASIX');
  const textos = T.textosDeDicionarios(padrao);
  const deVolta = T.dicionariosDeTexto(textos);
  ok(deVolta.insulina.join('|') === padrao.insulina.join('|'), 'ida e volta dicionário insulina');
  ok(deVolta.tarde16h.join('|') === padrao.tarde16h.join('|'), 'ida e volta dicionário tarde16h');
  const migrado = T.migrarDicionariosSalvos({ fixa: 'B12 = X', jejum: 'PURAN' });
  ok(typeof migrado.insulina === 'string' && migrado.insulina.indexOf('NPH') !== -1, 'Migração preenche insulina ausente');
  ok(typeof migrado.tarde16h === 'string' && migrado.tarde16h.indexOf('FUROSEMIDA') !== -1, 'Migração preenche tarde16h ausente');
  // custom list is respected (not overwritten)
  const custom = T.migrarDicionariosSalvos({ insulina: 'NPH', tarde16h: 'FUROSEMIDA' });
  eq(custom.insulina, 'NPH', 'Migração não sobrescreve insulina já salva');
})();

(function () {
  const dict = T.dicionariosPadrao();
  dict.insulina = [];
  dict.tarde16h = [];
  const r1 = T.transcrever('INSULINA NPH 20-0-10', { sentido: 'codigo', dicionarios: dict });
  ok(/COMPRIMIDO/.test(r1.saida), 'Sem lista de insulina, cai na regra geral (comprimido)');
  const r2 = T.transcrever('FUROSEMIDA 40MG 1-1-0', { sentido: 'codigo', dicionarios: dict });
  ok(/APÓS ALMOÇO/.test(r2.saida) && !/16H/.test(r2.saida), 'Sem lista 16h, furosemida 1-1-0 cai na regra geral');
})();


// ---- Cabeçalhos: oral / subcutâneo / receita mista ----
(function () {
  const r = T.transcrever('INSULINA NPH 20-0-10', { sentido: 'codigo' });
  const esperado = [
    'USO SUBCUTÂNEO CONTÍNUO:',
    '',
    '-INSULINA NPH',
    'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE',
    ''
  ].join('\n');
  eq(r.saida, esperado, 'Só insulina: apenas cabeçalho subcutâneo, sem VIA SUBCUTÂNEA');
  ok(!/USO ORAL/.test(r.saida), 'Só insulina não traz cabeçalho oral');
  ok(!/VIA SUBCUTÂNEA/.test(r.saida), 'Posologia da insulina não termina com VIA SUBCUTÂNEA');
})();

(function () {
  const r = T.transcrever('LOSARTANA 50MG 1-0-1', { sentido: 'codigo' });
  ok(r.saida.indexOf('USO ORAL CONTÍNUO:') === 0, 'Só oral começa com cabeçalho oral');
  ok(!/USO SUBCUTÂNEO/.test(r.saida), 'Só oral não traz cabeçalho subcutâneo');
})();

(function () {
  const entrada = 'FUROSEMIDA 40MG 1-1-0\nINSULINA NPH 20-0-10';
  const r = T.transcrever(entrada, { sentido: 'codigo' });
  const esperado = [
    'USO ORAL CONTÍNUO:',
    '',
    '-FUROSEMIDA 40MG',
    'TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H',
    '',
    'USO SUBCUTÂNEO CONTÍNUO:',
    '',
    '-INSULINA NPH',
    'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE',
    ''
  ].join('\n');
  eq(r.saida, esperado, 'Mista: furosemida + NPH, dois cabeçalhos, hífen no nome');
})();

(function () {
  const entrada = 'LOSARTANA 50MG 1-0-1\nINSULINA NPH 20-0-10';
  const r = T.transcrever(entrada, { sentido: 'codigo' });
  const esperado = [
    'USO ORAL CONTÍNUO:',
    '',
    '-LOSARTANA 50MG',
    'TOMAR 01 COMPRIMIDO DE 12/12H',
    '',
    'USO SUBCUTÂNEO CONTÍNUO:',
    '',
    '-INSULINA NPH',
    'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE',
    ''
  ].join('\n');
  eq(r.saida, esperado, 'Mista confirmada por Marcell: losartana + NPH, com hífen -NOME');
})();

(function () {
  // insulina antes na entrada, mas orais saem primeiro; ordem relativa em cada bloco
  const entrada = 'INSULINA NPH 20-0-10\nLOSARTANA 50MG 1-0-1\nNPH 10-0-0\nHCTZ 25MG 1-0-0';
  const r = T.transcrever(entrada, { sentido: 'codigo' });
  const esperado = [
    'USO ORAL CONTÍNUO:',
    '',
    '-LOSARTANA 50MG',
    'TOMAR 01 COMPRIMIDO DE 12/12H',
    '',
    '-HIDROCLOROTIAZIDA 25MG',
    'TOMAR 01 COMPRIMIDO PELA MANHÃ',
    '',
    'USO SUBCUTÂNEO CONTÍNUO:',
    '',
    '-INSULINA NPH',
    'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE',
    '',
    '-NPH',
    'APLICAR 10 UI PELA MANHÃ',
    ''
  ].join('\n');
  eq(r.saida, esperado, 'Ordem: orais juntos (ordem relativa), depois insulinas (ordem relativa)');
})();

// texto → código com cabeçalho subcutâneo e frase nova (sem VIA)
(function () {
  const entrada = [
    'USO ORAL CONTÍNUO:',
    '',
    '-LOSARTANA 50MG',
    'TOMAR 01 COMPRIMIDO DE 12/12H',
    '',
    'USO SUBCUTÂNEO CONTÍNUO:',
    '',
    '-INSULINA NPH',
    'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE'
  ].join('\n');
  const r = T.transcrever(entrada, { sentido: 'texto' });
  eq(r.saida.trim(), 'LOSARTANA 50MG 1-0-1\nINSULINA NPH 20-0-10', 'Texto→código ignora os dois cabeçalhos e lê a frase nova');
  eq(T.detectarSentido(entrada), 'texto', 'Detecta texto na receita mista com APLICAR');
})();

// compatibilidade: frase antiga com VIA SUBCUTÂNEA ainda volta ao código
(function () {
  const entrada = '-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE, VIA SUBCUTÂNEA';
  const r = T.transcrever(entrada, { sentido: 'texto' });
  eq(r.saida.trim(), 'INSULINA NPH 20-0-10', 'Texto→código ainda aceita a frase antiga com VIA SUBCUTÂNEA');
})();

(function () {
  const padrao = T.dicionariosPadrao();
  eq(padrao.cabecalhoSubcutaneo, 'USO SUBCUTÂNEO CONTÍNUO:', 'Padrão do cabeçalho subcutâneo');
  const migrado = T.migrarDicionariosSalvos({ fixa: 'B12 = X' });
  eq(migrado.cabecalhoSubcutaneo, 'USO SUBCUTÂNEO CONTÍNUO:', 'Migração preenche cabeçalho subcutâneo ausente');
})();

// ---- Texto copiado do sistema de prescrição (termos extras ignorados) ----
const SISTEMA_EXATO = [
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

(function () {
  eq(T.exemplos.sistema, SISTEMA_EXATO, 'Exemplo do sistema é o texto exato do pedido');
  eq(T.detectarSentido(SISTEMA_EXATO), 'sistema', 'Detecta o formato do sistema de prescrição');
  const r = T.transcrever(SISTEMA_EXATO, {});
  eq(r.sentido, 'sistema', 'Auto escolhe sistema');
  eq(r.forma, 'numerica', 'Saída padrão é numérica');
  eq(r.saida, 'ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0\n', 'Sistema → numérica (exemplo exato)');
  const w = T.transcrever(SISTEMA_EXATO, { forma: 'escrita' });
  eq(w.forma, 'escrita', 'Forma escrita escolhida');
  eq(w.saida, 'USO ORAL CONTÍNUO:\n\n-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM\n', 'Sistema → escrita (exemplo exato, com o padrão de cabeçalho e hífen)');
  eq(w.itens.map(function (i) { return i.nome + '|' + i.posologia; }).join('\n'), 'ROSUVASTATINA 40MG|TOMAR 01 COMPRIMIDO À NOITE\nPANTOPRAZOL 40MG|TOMAR 01 COMPRIMIDO CEDO EM JEJUM', 'Itens do exemplo: nome e posologia escrita');
  eq(r.itens.map(function (i) { return i.status; }).join(), 'ok,ok', 'Exemplo sem avisos');
  eq(T.transcrever(SISTEMA_EXATO, { sentido: 'sistema', forma: 'escrita' }).saida, w.saida, 'Sentido manual sistema');
  ok(!/CÁLCICA|CONTÍNUO.*ORAL|PERÍODO|INDETERMINADO|RECOMENDA/.test(r.saida), 'Nenhum termo extra na saída numérica');
  ok(!/PERÍODO|INDETERMINADO|RECOMENDA|\|/.test(w.saida), 'Nenhum termo extra na saída escrita');
})();

function sis(nome, poso, rec) {
  return nome + '\nUso contínuo\n' + poso + '\nPeríodo: 02/12/2026 - Indeterminado\nRecomendações\n' + (rec || 'Não há recomendações para o medicamento');
}
function par(nome, poso, rec) {
  const n = T.transcrever(sis(nome, poso, rec), {});
  const w = T.transcrever(sis(nome, poso, rec), { forma: 'escrita' });
  const l = w.saida.trim().split('\n');
  return { num: n.saida.trim(), poso: l[l.length - 1], nome: l[l.length - 2], status: n.itens[0].status };
}
(function () {
  let r = par('Losartana Potássica 50 mg', '1 comprimido, pela manhã e pela noite | Oral | Comprimido');
  eq(r.num, 'LOSARTANA 50MG 1-0-1', 'Sistema: manhã e noite → 1-0-1');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO DE 12/12H', 'Sistema: 1-0-1 escrito de 12/12H');
  r = par('Atorvastatina Cálcica 40 mg', '1 comprimido, pela noite | Oral | Comprimido');
  eq(r.num, 'ATORVASTATINA 40MG 0-0-1', 'Sistema: noite');
  r = par('Anlodipino 5 mg', '1 comprimido, pela manhã | Oral | Comprimido');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO PELA MANHÃ', 'Sistema: manhã sem jejum continua PELA MANHÃ');
  r = par('Metformina 850 mg', '1 comprimido, a cada 12 horas | Oral | Comprimido');
  eq(r.num, 'METFORMINA 850MG 1-0-1', 'Sistema: a cada 12 horas');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ E 01 COMPRIMIDO APÓS JANTAR', 'Sistema: regra da metformina preservada');
  r = par('Metformina 850 mg', '1 comprimido, 8/8h | Oral | Comprimido');
  eq(r.num, 'METFORMINA 850MG 1-1-1', 'Sistema: 8/8h');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO APÓS CAFÉ DA MANHÃ, ALMOÇO E JANTAR', 'Sistema: metformina 1-1-1');
  r = par('Amoxicilina 500 mg', '1 cápsula, a cada 8 horas | Oral | Cápsula');
  eq(r.poso, 'TOMAR 01 CÁPSULA 8/8H', 'Sistema: cápsula 8/8h');
  r = par('Amoxicilina 500 mg', '1 comprimido, a cada 6 horas | Oral | Comprimido');
  eq(r.num, 'AMOXICILINA 500MG 1-1-1-1', 'Sistema: 6/6h → 4 posições');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO 6/6H');
  r = par('Carvedilol 6,25 mg', '1/2 comprimido, pela manhã e pela noite | Oral | Comprimido');
  eq(r.num, 'CARVEDILOL 6,25MG 1/2-0-1/2', 'Sistema: meio comprimido 1/2-0-1/2');
  eq(r.poso, 'TOMAR 1/2 COMPRIMIDO DE 12/12H');
  r = par('Atenolol Sódica 25 mg', 'Meio comprimido, pela manhã | Oral | Comprimido');
  eq(r.num, 'ATENOLOL 25MG 1/2-0-0', 'Sistema: "meio comprimido"');
  r = par('Espironolactona 25 mg', '1 e 1/2 comprimido, pela manhã | Oral | Comprimido');
  eq(r.poso, 'TOMAR 1 E 1/2 COMPRIMIDOS PELA MANHÃ', 'Sistema: 1 e 1/2 comprimido');
  r = par('Anlodipino 5 mg', '2 comprimidos, 3 vezes ao dia | Oral | Comprimido');
  eq(r.num, 'ANLODIPINO 5MG 2-2-2', 'Sistema: 3 vezes ao dia');
  eq(r.poso, 'TOMAR 02 COMPRIMIDOS 8/8H');
  r = par('Anlodipino 5 mg', '1 comprimido, 1 vez ao dia | Oral | Comprimido');
  eq(r.num, 'ANLODIPINO 5MG 1-0-0', 'Sistema: 1 vez ao dia');
  r = par('Sinvastatina 20 mg', '1 comprimido, pela tarde | Oral | Comprimido');
  eq(r.num, 'SINVASTATINA 20MG 0-1-0', 'Sistema: tarde → posição do meio');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO À TARDE', 'Sistema: tarde escrito À TARDE');
  r = par('Losartana 50 mg', '1 comprimido, pela manhã, pela tarde e pela noite | Oral | Comprimido');
  eq(r.num, 'LOSARTANA 50MG 1-1-1');
  r = par('Losartana 50 mg', '1 comprimido, pela manhã e 2 comprimidos, pela noite | Oral | Comprimido');
  eq(r.num, 'LOSARTANA 50MG 1-0-2', 'Sistema: doses diferentes por horário');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO PELA MANHÃ E 02 COMPRIMIDOS À NOITE');
  // regras existentes continuam valendo
  r = par('Furosemida 40 mg', '1 comprimido, pela manhã e pela tarde | Oral | Comprimido');
  eq(r.num, 'FUROSEMIDA 40MG 1-1-0', 'Sistema: furosemida 1-1-0');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO PELA MANHÃ E 01 COMPRIMIDO ÀS 16H', 'Sistema: regra da furosemida 16h preservada');
  r = par('Insulina Humana NPH 100 UI/mL', '20 UI, pela manhã | Subcutânea | Frasco\n10 UI, pela noite | Subcutânea | Frasco');
  eq(r.num, 'INSULINA HUMANA NPH 20-0-10', 'Sistema: insulina NPH 20-0-10');
  eq(r.poso, 'APLICAR 20 UI PELA MANHÃ E 10 UI À NOITE', 'Sistema: insulina NPH em UI');
  eq(r.status, 'ok', 'Insulina do sistema sem aviso de dose');
  const insEscrita = T.transcrever(sis('Insulina NPH', '20 UI, pela manhã e 10 UI, pela noite | Subcutânea | Frasco'), { forma: 'escrita' }).saida;
  ok(/USO SUBCUTÂNEO CONTÍNUO:\n\n-INSULINA NPH\nAPLICAR 20 UI PELA MANHÃ E 10 UI À NOITE/.test(insEscrita) && !/USO ORAL/.test(insEscrita), 'Insulina escrita sob USO SUBCUTÂNEO CONTÍNUO');
  r = par('Levotiroxina Sódica 75 mcg', '1 comprimido, pela manhã | Oral | Comprimido', 'EM JEJUM');
  eq(r.num, 'LEVOTIROXINA 75MCG 1-0-0', 'Sistema: levotiroxina');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO CEDO EM JEJUM');
  r = par('Vitamina D 7000 UI', '1 comprimido, 1 vez por semana | Oral | Comprimido');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA', 'Sistema: vitamina D semanal (regra fixa)');
  r = par('Alendronato 70 mg', '1 comprimido, 1 vez por semana | Oral | Comprimido', 'EM JEJUM');
  eq(r.num, 'ALENDRONATO 70MG 1 COMPRIMIDO 1X/SEMANA', 'Sistema: semanal');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO UMA VEZ POR SEMANA EM JEJUM');
  r = par('Pantoprazol 40 mg', '1 comprimido, pela manhã | Oral | Comprimido', 'EM JEJUM');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO CEDO EM JEJUM', 'Recomendação EM JEJUM entra só na forma escrita');
  eq(r.num, 'PANTOPRAZOL 40MG 1-0-0', 'EM JEJUM não aparece na numérica');
  r = par('Omeprazol 20 mg', '1 comprimido, pela manhã | Oral | Comprimido', 'Tomar 30 minutos antes do café da manhã');
  eq(r.poso, 'TOMAR 01 COMPRIMIDO PELA MANHÃ 30 MINUTOS ANTES DO CAFÉ DA MANHÃ', 'Outra recomendação de tomada entra na escrita');
  eq(r.num, 'OMEPRAZOL 20MG 1-0-0');
  r = par('Dipirona 500 mg/mL', '20 gotas, a cada 6 horas | Oral | Gotas');
  eq(r.status, 'conferir', 'Unidade não suportada vira REVISAR');
  ok(/\(REVISAR POSOLOGIA\)/.test(r.num));
  // lista com vários medicamentos e ordem preservada
  const lista = [sis('Losartana Potássica 50 mg', '1 comprimido, pela manhã e pela noite | Oral | Comprimido'), sis('Insulina NPH', '10 UI, pela noite | Subcutânea | Caneta'), sis('Atorvastatina Cálcica 40 mg', '1 comprimido, pela noite | Oral | Comprimido', 'EM JEJUM')].join('\n');
  eq(T.transcrever(lista, {}).saida, 'LOSARTANA 50MG 1-0-1\nINSULINA NPH 0-0-10\nATORVASTATINA 40MG 0-0-1\n', 'Vários medicamentos, ordem preservada');
  const escLista = T.transcrever(lista, { forma: 'escrita' }).saida;
  ok(escLista.indexOf('-LOSARTANA 50MG') < escLista.indexOf('-ATORVASTATINA 40MG') && escLista.indexOf('USO SUBCUTÂNEO') > escLista.indexOf('-ATORVASTATINA 40MG'), 'Escrita agrupa a insulina no fim');
  // sem quebrar as outras entradas
  eq(T.detectarSentido('Losartana 50 mg 1-0-1'), 'codigo', 'Código continua código');
  eq(T.detectarSentido('-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H'), 'texto', 'Texto continua texto');
  eq(T.transcrever('Losartana 50 mg 1-0-1', {}).saida, 'USO ORAL CONTÍNUO:\n\n-LOSARTANA 50MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n', 'Código → texto inalterado');
  eq(T.transcrever('Rosuvastatina Cálcica 40 mg\nUso contínuo\n1 comprimido, pela noite | Oral | Comprimido', {}).sentido, 'sistema', 'Linha com | Oral | já é detectada');
  // texto real colado do sistema (rota/forma/Período grudados; Recomendações depois do item)
  eq(T.detectarSentido(T.exemplos.sistemaReal), 'sistema', 'Detecta o formato real grudado do sistema');
  ok(T.ehSistema(T.exemplos.sistemaReal), 'ehSistema no texto real grudado');
  const realN = T.transcrever(T.exemplos.sistemaReal, {});
  const realE = T.transcrever(T.exemplos.sistemaReal, { forma: 'escrita' });
  eq(realN.sentido, 'sistema');
  eq(realN.saida, "ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0\nMETOPROLOL 100MG 1-0-1\nLOSARTANA 25MG 0-0-1\nEZETIMIBA 10MG 0-0-1\nESPIRONOLACTONA 25MG 1-0-0\nDOMPERIDONA 10MG 1-1-1\nDIGOXINA 0,25MG 1/2-0-0\nDAPAGLIFLOZINA 10MG 1-0-0\nCOLECALCIFEROL 7.000UI 2 CÁPSULAS 1X/SEMANA\nÁCIDO ACETILSALICÍLICO 100MG 0-1-0\n", 'Sistema real → numérica');
  eq(realE.saida, "USO ORAL CONTÍNUO:\n\n-ROSUVASTATINA 40MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-PANTOPRAZOL 40MG\nTOMAR 01 COMPRIMIDO CEDO EM JEJUM\n\n-METOPROLOL 100MG\nTOMAR 01 COMPRIMIDO DE 12/12H\n\n-LOSARTANA 25MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-EZETIMIBA 10MG\nTOMAR 01 COMPRIMIDO À NOITE\n\n-ESPIRONOLACTONA 25MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ\n\n-DOMPERIDONA 10MG\nTOMAR 01 COMPRIMIDO 30 MIN ANTES DO CAFÉ, ALMOÇO E JANTAR\n\n-DIGOXINA 0,25MG\nTOMAR 1/2 COMPRIMIDO PELA MANHÃ\n\n-DAPAGLIFLOZINA 10MG\nTOMAR 01 COMPRIMIDO PELA MANHÃ\n\n-COLECALCIFEROL 7.000UI\nTOMAR 02 CÁPSULAS UMA VEZ POR SEMANA\n\n-ÁCIDO ACETILSALICÍLICO 100MG\nTOMAR 01 COMPRIMIDO APÓS O ALMOÇO\n", 'Sistema real → escrita');
  ok(realN.itens.every(function (it) { return it.status === 'ok'; }), 'Sistema real: nenhum item para revisar');
  eq(realN.itens.map(function (it) { return it.numerica || (it.nome + ' ' + it.codigo); }).join('\n'), "ROSUVASTATINA 40MG 0-0-1\nPANTOPRAZOL 40MG 1-0-0\nMETOPROLOL 100MG 1-0-1\nLOSARTANA 25MG 0-0-1\nEZETIMIBA 10MG 0-0-1\nESPIRONOLACTONA 25MG 1-0-0\nDOMPERIDONA 10MG 1-1-1\nDIGOXINA 0,25MG 1/2-0-0\nDAPAGLIFLOZINA 10MG 1-0-0\nCOLECALCIFEROL 7.000UI 2 CÁPSULAS 1X/SEMANA\nÁCIDO ACETILSALICÍLICO 100MG 0-1-0", 'nomes e códigos do sistema real');
  eq(realE.itens.find(function (it) { return /METOPROLOL/.test(it.nome); }).nome, 'METOPROLOL 100MG', 'sal Succinato ignorado');
  eq(realE.itens.find(function (it) { return /PANTOPRAZOL/.test(it.nome); }).posologia, 'TOMAR 01 COMPRIMIDO CEDO EM JEJUM');
  eq(realE.itens.find(function (it) { return /DOMPERIDONA/.test(it.nome); }).posologia, 'TOMAR 01 COMPRIMIDO 30 MIN ANTES DO CAFÉ, ALMOÇO E JANTAR');
  eq(realE.itens.find(function (it) { return /COLECALCIFEROL/.test(it.nome); }).posologia, 'TOMAR 02 CÁPSULAS UMA VEZ POR SEMANA');
  eq(realE.itens.find(function (it) { return /ACETILSALIC/.test(it.nome); }).posologia, 'TOMAR 01 COMPRIMIDO APÓS O ALMOÇO');
  eq(realN.itens.find(function (it) { return /DIGOXINA/.test(it.nome); }).codigo, '1/2-0-0');
})();

console.log('\n' + passed + ' ok, ' + failed + ' falhou');
process.exit(failed ? 1 : 0);
