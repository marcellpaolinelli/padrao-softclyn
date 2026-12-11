#!/usr/bin/env node
// Testes da transcrição de exames (src/exames-ocr.js). Todos os dados são FICTÍCIOS (P. EXEMPLO).
'use strict';
const E = require('../src/exames-ocr.js'), assert = require('assert'), fs = require('fs'), path = require('path');
let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const eq = (a, b, m) => { assert.strictEqual(a, b, (m || '') + '\n   obtido: ' + a + '\n esperado: ' + b); n++; };
const um = (txt) => { const r = E.transcrever(txt); return r; };
const L = (txt) => um(txt).linhas.join('\n');
const SEM_ID = (s) => !/EXEMPLO|FICT[IÍ]CI|SOUZA|MARIA|123\.456|99887766|\(35\)/i.test(s);

// ---------- 1. Labs normais, formato título + "Resultado:" (estilo Hermes Pardini) ----------
const LAB_NORMAL = `HERMES PARDINI (FICTÍCIO)
Paciente: P. EXEMPLO        Data de Nascimento: 03/04/1961
Sexo: Feminino   Idade: 65 anos
Convênio: UNIMED   Carteirinha: 123456789012345
Data da Coleta: 14/07/2026     Data de Liberação: 16/07/2026
HEMOGRAMA COMPLETO
Eritrograma
Hemácias ........: 4,52 milhões/mm³   3,90 a 5,03
Hemoglobina .....: 13,4 g/dL          12,0 a 15,5
Hematócrito .....: 40,1 %             35,0 a 45,0
VCM .............: 88,7 fL            81,6 a 98,3
HCM .............: 29,6 pg            27,0 a 34,0
CHCM ............: 33,4 g/dL          31,0 a 36,0
RDW .............: 12,9 %             11,8 a 15,6
Leucograma
Leucócitos ......: 5.850 /mm³         3.500 a 10.500
Neutrófilos .....: 58 %   3.393 /mm³
Linfócitos ......: 30 %   1.755 /mm³
Plaquetas .......: 282.000 /mm³       150.000 a 450.000
GLICOSE
Material: Soro
Resultado: 88 mg/dL
Valor de referência: 70 a 99 mg/dL
HEMOGLOBINA GLICADA - HbA1c
Resultado: 5,4 %
Valores de referência: Normal: inferior a 5,7% ; Pré-diabetes: 5,7 a 6,4% ; Diabetes: igual ou superior a 6,5%
Glicemia média estimada: 108 mg/dL
CREATININA
Resultado: 0,80 mg/dL
Valor de referência: Mulheres: 0,50 a 0,90 mg/dL  Homens: 0,70 a 1,20 mg/dL
UREIA
Resultado: 32 mg/dL
Valor de referência: 15 a 45 mg/dL
POTÁSSIO
Resultado: 4,4 mEq/L
Valor de referência: 3,5 a 5,1 mEq/L
TSH
Resultado: 1,57 µUI/mL
Valor de referência: 0,45 a 4,50 µUI/mL
Dr. Fictício Responsável - CRM 00000
Impresso em: 20/07/2026`;
let r = um(LAB_NORMAL);
eq(r.linhas[0], '-LABS (14/07/26): HMG OK / GLIC:88 / HBA1C:5,4 / CR:0,80 / UR:32 / K:4,4 / TSH:1,57', 'labs normais');
ok(r.linhas.length === 1, 'um exame só');
ok(SEM_ID(r.linhas.join('')), 'LGPD: sem nome/convênio/carteirinha na saída');
ok(r.exames[0].origemData === 'coleta', 'data da coleta (não nascimento, liberação ou impressão)');

// ---------- 2. Hemograma alterado + coagulograma (pré-op), tabela em linha (estilo Sabin) ----------
const LAB_PREOP = `LABORATÓRIO SABIN (FICTÍCIO)
Nome: P. EXEMPLO   CPF: 123.456.789-00
Sexo: Masculino
Data de coleta: 02/03/2026
Exame            Resultado     Unidade     Valores de referência
Hemoglobina      10,9 L        g/dL        13,5 a 17,5
Hematócrito      33,0          %           39,0 a 50,0
VCM              78,2          fL          80,0 a 100,0
HCM              25,1          pg          26,0 a 34,0
RDW              16,8          %           11,5 a 14,5
Leucócitos       7.180         /µL         4.000 a 11.000
Plaquetas        137 mil/mm³               150 a 450 mil/mm³
TTPA             42,0 segundos             25,0 a 35,0 segundos
TP - INR         1,1                       0,9 a 1,2
Creatinina       1,28 mg/dL  ALTO          0,70 a 1,20
Potássio         5,6 mEq/L                 3,5 a 5,1
Sódio            138 mEq/L                 136 a 145`;
r = um(LAB_PREOP);
eq(r.linhas[0], '-LABS (02/03/26): HB:10,9* / HT:33,0* / VCM:78,2* / HCM:25,1* / RDW:16,8* / LEU:7180 / PLQ:137.000* / CR:1,28* / K:5,6* / NA:138 / TTPA:42,0* / RNI:1,1', 'hemograma alterado + coagulograma');
ok(SEM_ID(r.linhas[0]), 'LGPD: sem CPF');

// hemograma normal, mas com coagulograma (pré-op) → abre o hemograma
const LAB_PREOP_NORMAL = `LABORATÓRIO LOCAL (FICTÍCIO)
Paciente: P. EXEMPLO
Coleta: 10/11/2026
Hemoglobina   14,8 g/dL   13,5 a 17,5
Hematócrito   44,0 %      39,0 a 50,0
Leucócitos    6.200 /mm³  4.000 a 11.000
Plaquetas     250.000 /mm³  150.000 a 450.000
TTPA          30,6 s      25,0 a 35,0
RNI           1,0         0,9 a 1,2`;
eq(L(LAB_PREOP_NORMAL), '-LABS (10/11/26): HB:14,8 / HT:44,0 / LEU:6200 / PLQ:250.000 / TTPA:30,6 / RNI:1,0', 'pré-op: hemograma aberto mesmo normal');

// ---------- 3. Perfil lipídico + LPa + APOB + VITD + TSH/T4L + IST + EAS/URC/PPF/SOF (estilo Fleury) ----------
const LAB_LIP = `FLEURY MEDICINA E SAÚDE (FICTÍCIO)
Cliente: P. EXEMPLO
Ficha: 9988776655   Data de nascimento: 10/10/1970
Coletado em: 19/08/2026
Impresso em: 25/08/2026
COLESTEROL TOTAL
Resultado: 185 mg/dL
Referência: Desejável: < 190 mg/dL
COLESTEROL HDL
Resultado: 48 mg/dL
Referência: > 40 mg/dL
COLESTEROL LDL
Resultado: 116 mg/dL
Referência: Ótimo: < 100 mg/dL; Desejável: 100 a 129 mg/dL; Limítrofe: 130 a 159 mg/dL - a meta depende do risco cardiovascular
COLESTEROL NÃO-HDL
Resultado: 137 mg/dL
TRIGLICÉRIDES
Resultado: 104 mg/dL
Referência: < 150 mg/dL (jejum)
LIPOPROTEÍNA (a)
Resultado: > 85 nmol/L
Referência: inferior a 75 nmol/L
APOLIPOPROTEÍNA B
Resultado: 92 mg/dL
Referência: < 100 mg/dL
25-HIDROXIVITAMINA D
Resultado: 21 ng/mL
Referência: População saudável até 60 anos: superior a 20 ng/mL; grupos de risco: 30 a 60 ng/mL
TSH ULTRASSENSÍVEL
Resultado: 14,5 µUI/mL
Referência: 0,45 a 4,50 µUI/mL
T4 LIVRE
Resultado: 0,7 ng/dL
Referência: 0,9 a 1,8 ng/dL
SATURAÇÃO DA TRANSFERRINA
Resultado: 7 %
Referência: 20 a 50 %
URINA TIPO I
Cor: Amarelo citrino
Aspecto: Límpido
Densidade: 1.020
pH: 6,0
Proteínas: Negativo
Glicose: Negativo
Nitrito: Negativo
Hemoglobina: Negativo
Leucócitos: 3 por campo
Hemácias: 1 por campo
UROCULTURA
Resultado: Não houve crescimento bacteriano
PARASITOLÓGICO DE FEZES
Resultado: Não foram encontrados ovos ou cistos de parasitas
PESQUISA DE SANGUE OCULTO NAS FEZES
Resultado: Negativo`;
r = um(LAB_LIP);
eq(r.linhas[0], '-LABS (19/08/26): CT:185 / HDL:48 / LDL:116 / NÃO HDL:137 / TRIGL:104 / TSH:14,5* / T4L:0,7* / VITD:21 / IST:7%* / APOB:92 / LPa:>85* / EAS NORMAL / URC NEG / PPF NORMAL / SOF:NEG', 'lipídico + LPa + APOB + VITD + TSH/T4L + EAS/URC/PPF/SOF');
ok(r.avisos.some(a => /LDL e NÃO HDL/.test(a) && /risco/.test(a)), 'aviso: LDL/não-HDL dependem do risco (sem * inventado)');
ok(r.avisos.some(a => /VITD/.test(a)), 'aviso: VITD com referência por grupo → sem *');
ok(/LPa:/.test(r.linhas[0]) && !/LPA:/.test(r.linhas[0]), 'LPa com a minúsculo');
ok(SEM_ID(r.linhas[0]), 'LGPD: sem ficha');

// EAS alterado e urocultura positiva
const LAB_URINA = `LAB EXEMPLO
Paciente: P. EXEMPLO
Data da coleta: 01/12/2026
EAS - ELEMENTOS ANORMAIS E SEDIMENTO
Proteínas: Traços
Glicose: Negativo
Nitrito: Positivo
Leucócitos: 25 por campo
Hemácias: 2 por campo
UROCULTURA
Resultado: Positiva - mais de 100.000 UFC/mL
Microrganismo isolado: Escherichia coli
GLICOSE
Resultado: 95 mg/dL
Valor de referência: 70 a 99`;
r = um(LAB_URINA);
eq(r.linhas[0], '-LABS (01/12/26): GLIC:95 / EAS:PROTEÍNAS TRAÇOS, NITRITO POSITIVO, LEUCÓCITOS 25 POR CAMPO / URC POSITIVA (ESCHERICHIA COLI)*', 'EAS alterado + URC positiva; glicose da urina não vira GLIC');
ok(r.avisos.some(a => /EAS com achados/.test(a)) && r.avisos.some(a => /Urocultura positiva/.test(a)), 'avisos de EAS/URC');

// asterisco duplo (valor crítico) e marca do laboratório
const LAB_CRIT = `LAB EXEMPLO
Data da coleta: 03/12/2026
Potássio   6,9 mEq/L   VALOR CRÍTICO   3,5 a 5,1
Glicose    145 mg/dL  *  70 a 99
Ferritina  7755 ng/mL   H`;
eq(L(LAB_CRIT), '-LABS (03/12/26): GLIC:145* / K:6,9** / FERRITINA:7755*', 'valor crítico ** e marcas do laboratório (*, H)');

// valor fora do plausível (OCR perdeu a vírgula) → "?" e aviso, nunca * inventado
const LAB_OCR = `LAB EXEMPLO
Data da coleta: 05/11/2026
POTÁSSIO
Resultado 47 mEq/L 35a5,1
HEMOGLOBINA
Resultado 14,2 g/dL 135a175`;
r = um(LAB_OCR);
eq(r.linhas[0], '-LABS (05/11/26): HB:14,2 / K:47?', 'OCR ruim: K marcado com ? e HB sem * inventado');
ok(r.avisos.some(a => /possível erro de leitura/.test(a) && /K:47/.test(a)), 'aviso de valor suspeito');
ok(r.avisos.some(a => /Hemograma aberto/.test(a)) || r.avisos.some(a => /HB/.test(a)), 'aviso de referência ilegível no HB');

// ---------- 4. Datas ----------
eq(E.extrairData('Data de Nascimento: 01/01/1960\nData da coleta: 05/11/2026\nLiberação: 06/11/2026').data, '05/11/26', 'coleta antes de liberação e nunca nascimento');
let d = E.extrairData('Data de Nascimento: 01/01/1960\nLiberado em: 10/02/2026');
eq(d.data, '10/02/26', 'liberação como último recurso'); ok(/liberação/.test(d.aviso), 'aviso de liberação');
d = E.extrairData('Nascimento: 01/01/1990\nImpresso em: 03/03/2026');
eq(d.data, '', 'só nascimento e impressão → sem data'); ok(/não encontrada/.test(d.aviso));
eq(E.extrairData('Exame realizado em 7 de março de 2026').data, '07/03/26', 'data por extenso');
eq(E.extrairData('Data: 11/2026').data, '11/26', 'só mês/ano');
eq(E.extrairData('Data do exame: 23.06.2026').data, '23/06/26', 'data com pontos');
r = um('ELETROCARDIOGRAMA\nRitmo sinusal. FC: 70 bpm');
ok(r.linhas[0].startsWith('-ECG (): '), 'sem data → "()" ' + r.linhas[0]); ok(r.avisos.some(a => /Data do exame não encontrada/.test(a)), 'aviso de data ausente');

// ---------- 5. ECG ----------
const ECG = `LAUDO DE ELETROCARDIOGRAMA
Paciente: P. EXEMPLO  Idade: 58 anos
Data do exame: 23/06/2026
Ritmo: sinusal   FC: 69 bpm   PR: 168 ms   QRS: 96 ms   QTc: 420 ms   ÂQRS: -10°
Conclusão: Ritmo sinusal. Bloqueio atrioventricular de 1º grau. Alteração difusa da repolarização ventricular.
Dr. Fictício - CRM 00000`;
eq(L(ECG), '-ECG (23/06/26): SINUSAL, SÂQRS:-10, BAV 1 GRAU, ADRV, FC:69 BPM', 'ECG com achados');
const ECG2 = `ELETROCARDIOGRAMA (FICTÍCIO)
Paciente: P. EXEMPLO Idade: 60 anos
Data: 12/11/2026
FC: 79 bpm PR: 160 ms QRS: 90 ms QT/QTc: 380/412 ms Eixo QRS: +60°
Ritmo sinusal. Eixo elétrico normal. Sem alterações da repolarização ventricular.`;
eq(L(ECG2), '-ECG (12/11/26): SINUSAL, SÂQRS:+60, FC:79 BPM', 'ECG normal (sem título de conclusão)');
eq(L('ELETROCARDIOGRAMA\nData do exame: 10/11/2026\nConclusão: Fibrilação atrial com resposta ventricular controlada. FC média: 68 bpm. Eixo: +30º'), '-ECG (10/11/26): FIBRILAÇÃO ATRIAL, SÂQRS:+30, FC:68 BPM', 'ECG em FA');

// ---------- 6. ECOTT ----------
const ECO = `ECODOPPLERCARDIOGRAMA TRANSTORÁCICO
Paciente: P. EXEMPLO
Data: 07/07/2026
Raiz da aorta: 3,8 cm (VR: 2,0 a 3,7)
Átrio esquerdo: 3,6 cm (VR: 2,7 a 3,8)
Diâmetro diastólico do VE: 5,2 cm (VR: 4,2 a 5,8)
Diâmetro sistólico do VE: 3,6 cm (VR: 2,5 a 4,0)
Septo interventricular: 1,0 cm (VR: 0,6 a 1,0)
Parede posterior do VE: 0,9 cm (VR: 0,6 a 1,0)
Fração de ejeção (Simpson): 58 %
Fração de ejeção (Teichholz): 61 %
CONCLUSÃO:
Ectasia da raiz da aorta e da aorta ascendente.
Valva aórtica com alterações degenerativas leves.
Função sistólica do ventrículo esquerdo preservada.
Disfunção diastólica do VE grau I.
Dra. Fictícia - CRM 00000`;
eq(L(ECO), '-ECOTT (07/07/26): AO:38* / AE:36 / DDVE:52 / DSVE:36 / S:10 / PP:9 / FE:58% - ECTASIA DA RAIZ DA AORTA E DA AORTA ASCENDENTE. VALVA AÓRTICA COM ALTERAÇÕES DEGENERATIVAS LEVES. DD GRAU I', 'ECOTT em cm, Simpson, conclusão resumida');
const ECO_MM = `ECOCARDIOGRAMA TRANSTORÁCICO (FICTÍCIO)
Paciente: P. EXEMPLO   Idade: 60 anos
Data do exame: 27/10/2026
MEDIDAS
Aorta (raiz)   32 mm   até 37
Átrio esquerdo   37 mm   até 40
DDVE   50 mm   42 a 58
DSVE   32 mm   25 a 40
Septo   11 mm   6 a 10
Parede posterior   9 mm   6 a 10
Fração de ejeção (Teichholz)   65 %   maior que 55
CONCLUSÃO
Câmaras cardíacas de dimensões normais. Função sistólica do ventrículo esquerdo preservada. Valvas sem alterações.`;
eq(L(ECO_MM), '-ECOTT (27/10/26): AO:32 / AE:37 / DDVE:50 / DSVE:32 / S:11* / PP:9 / FE(T):65% - DENTRO DA NORMALIDADE', 'ECOTT em mm, Teichholz, normal');

eq(L('ECOCARDIOGRAMA TRANSTORÁCICO\nData do exame: 01/12/2026\nCONCLUSÃO\nCâmaras cardíacas de dimensões normais, hipertrofia discreta do septo interventricular, função sistólica do ventrículo esquerdo preservada. Valvas sem alterações.'), '-ECOTT (01/12/26): HIPERTROFIA DISCRETA DO SEPTO INTERVENTRICULAR', 'frase normal grudada com achado (vírgula): achado não se perde');
eq(L('ECOCARDIOGRAMA TRANSTORÁCICO\nData do exame: 01/12/2026\nCONCLUSÃO\nSepto   1 mm   6 a 10\nVE com função sistólica preservada.'), '-ECOTT (01/12/26): S:1? - DENTRO DA NORMALIDADE', 'medida implausível do eco marcada com ?');
// ---------- 7. Teste ergométrico ----------
const TE = `TESTE ERGOMÉTRICO
Paciente: P. EXEMPLO
Data do exame: 17/04/2026
Protocolo: Ellestad
Tempo de exercício: 10 min 16 s
FC máxima atingida: 165 bpm (98% da FC máxima prevista)
VO2 máx estimado: 53,6 ml/kg/min - 15,3 METs
Aptidão cardiorrespiratória: Excelente
CONCLUSÃO:
Teste eficaz, negativo para isquemia miocárdica.
Comportamento fisiológico da pressão arterial.
Ausência de arritmias.`;
eq(L(TE), '-TE (17/04/26): ELLESTAD; 10:16MIN; 98% DA FC MÁX; AP CR:EXCELENTE; 15,3 MET. NEG PARA ISQUEMIA', 'TE');

// ---------- 8. Holter ----------
const HOLTER = `HOLTER 24 HORAS
Paciente: P. EXEMPLO
Data do exame: 08/09/2026
Frequência cardíaca: mínima 52 bpm, média 63 bpm, máxima 89 bpm
Extrassístoles ventriculares: 0
Extrassístoles supraventriculares: 2 isoladas
Pausas > 2,0 s: nenhuma
CONCLUSÃO:
Ritmo sinusal durante todo o exame.
Raras extrassístoles supraventriculares isoladas.`;
eq(L(HOLTER), '-HOLTER (08/09/26): FC:52/63/89 -- ESV:0 -- ESSV:2 -- PAUSAS:0 -> SINUSAL, RARAS ESSV ISOLADAS', 'Holter');
const HOLTER2 = `ELETROCARDIOGRAFIA DINÂMICA - SISTEMA HOLTER
Data de realização: 27/07/2026
FC mínima: 53 bpm
FC média: 64 bpm
FC máxima: 119 bpm
Extrassístoles ventriculares: total 11.571 (13%)
Extrassístoles supraventriculares: total 2.183 (3%)
Pausas: não foram observadas
Conclusão: Ritmo sinusal. Extrassístoles ventriculares frequentes.`;
eq(L(HOLTER2), '-HOLTER (27/07/26): FC:53/64/119 -- ESV:11.571 (13%) -- ESSV:2.183 (3%) -- PAUSAS:0 -> SINUSAL, ESV FREQUENTES', 'Holter com totais e %');

// ---------- 9. MAPA ----------
const MAPA = `MAPA - MONITORIZAÇÃO AMBULATORIAL DA PRESSÃO ARTERIAL 24H
Paciente: P. EXEMPLO
Data de realização: 25/08/2026
Médias de pressão arterial
24 horas: 138 x 92 mmHg (normal < 130 x 80)
Vigília: 146 x 104 mmHg (normal < 135 x 85)
Sono: 123 x 83 mmHg (normal < 120 x 70)
Descenso noturno: sistólico 16%, diastólico 20%
CONCLUSÃO:
Hipertensão arterial sistólica e diastólica na vigília e no sono.`;
eq(L(MAPA), '-MAPA (25/08/26): PAT:138x92* / VIG:146x104* / SONO:123x83* / DESCENSO:16/20 -> HIPERTENSÃO ARTERIAL SISTÓLICA E DIASTÓLICA NA VIGÍLIA E NO SONO', 'MAPA alterada');
const MAPA2 = `MAPA 24 HORAS
Data do exame: 08/10/2026
Vigília: 128 x 72 mmHg
Sono: 118 x 68 mmHg
Descenso noturno sistólico: 7% / diastólico: 5%`;
r = um(MAPA2);
eq(r.linhas[0], '-MAPA (08/10/26): VIG:128x72 / SONO:118x68 / DESCENSO:7/5', 'MAPA sem referência impressa');
ok(r.avisos.some(a => /MAPA: referência não lida/.test(a)), 'aviso MAPA sem referência');

// ---------- 10. Doppler de carótidas ----------
const CAR = `ULTRASSONOGRAFIA COM DOPPLER DAS ARTÉRIAS CARÓTIDAS E VERTEBRAIS
Paciente: P. EXEMPLO
Data do exame: 29/05/2026
Relatório:
Artérias carótidas comuns com espessamento médio-intimal dentro da normalidade.
Conclusão:
Placa de ateroma fibrolipídica regular em bulbo esquerdo, sem estenoses hemodinamicamente significativas.`;
eq(L(CAR), '-DOPPLER CARÓTIDAS (29/05/26): PLACA DE ATEROMA FIBROLIPÍDICA REGULAR EM BULBO ESQUERDO, SEM ESTENOSES HEMODINAMICAMENTE SIGNIFICATIVAS', 'Doppler de carótidas');

// ---------- 11. AngioTC de coronárias ----------
const ANGIO = `ANGIOTOMOGRAFIA COMPUTADORIZADA DAS ARTÉRIAS CORONÁRIAS
Paciente: P. EXEMPLO
Data do exame: 12/05/2026
Escore de cálcio coronário (Agatston): 160
Percentil: 67 (MESA)
Tronco da coronária esquerda: sem lesões.
Descendente anterior: placa parcialmente calcificada no terço proximal, sem redução luminal significativa.
Circunflexa: irregularidades parietais, sem redução luminal.
Coronária direita: isenta de placas.
Conclusão: Doença aterosclerótica coronariana discreta, sem estenoses significativas.`;
eq(L(ANGIO), '-ANGIOTC CORONÁRIAS (12/05/26): ESCORE DE CÁLCIO:160, PERCENTIL 67 / TRONCO:SEM LESÕES / DA:PLACA PARCIALMENTE CALCIFICADA NO TERÇO PROXIMAL, SEM REDUÇÃO LUMINAL SIGNIFICATIVA / CX:IRREGULARIDADES PARIETAIS, SEM REDUÇÃO LUMINAL / CD:ISENTA DE PLACAS', 'AngioTC');

// ---------- 12. Cintilografia ----------
const CINT = `CINTILOGRAFIA DE PERFUSÃO MIOCÁRDICA - REPOUSO E ESTRESSE FARMACOLÓGICO
Paciente: P. EXEMPLO
Data do exame: 03/02/2026
Fração de ejeção do VE (gated): 57%
CONCLUSÃO:
Ausência de isquemia miocárdica induzida pelo estresse farmacológico.
Função ventricular esquerda global normal.`;
eq(L(CINT), '-CINTILO (03/02/26): NEG PARA ISQUEMIA. FE:57%', 'Cintilografia');

// ---------- 13. RX de tórax ----------
const RX = `RADIOGRAFIA DE TÓRAX - PA E PERFIL
Paciente: P. EXEMPLO
Data: 06/07/2026
Laudo:
Coração com área cardíaca normal.
Ateromatose aórtica.
Seios costofrênicos livres.
Impressão: Coração normal. Ateromatose aórtica.`;
eq(L(RX), '-RX TÓRAX (06/07/26): CORAÇÃO NORMAL. ATEROMATOSE AÓRTICA', 'RX de tórax');

// ---------- 14. RNM do coração ----------
const RNM = `RESSONÂNCIA MAGNÉTICA CARDÍACA
Paciente: P. EXEMPLO
Data do exame: 15/03/2026
Conclusão:
Ventrículo esquerdo com dimensões normais e função sistólica preservada (FE: 62%).
Ausência de realce tardio miocárdico.`;
eq(L(RNM), '-RNM DO CORAÇÃO (15/03/26): VE COM DIMENSÕES NORMAIS E FUNÇÃO SISTÓLICA PRESERVADA (FE:62%). AUSÊNCIA DE REALCE TARDIO MIOCÁRDICO', 'RNM do coração');

// ---------- 15. Genérico (USG abdome) ----------
const USG = `ULTRASSONOGRAFIA DE ABDOME TOTAL
Paciente: P. EXEMPLO
Data do exame: 05/08/2026
Fígado de dimensões normais, contornos regulares e ecogenicidade aumentada.
IMPRESSÃO DIAGNÓSTICA:
Esteatose hepática grau I.
Discretas placas ateromatosas na aorta abdominal.`;
eq(L(USG), '-USG ABDOME TOTAL (05/08/26): ESTEATOSE HEPÁTICA GRAU I. DISCRETAS PLACAS ATEROMATOSAS NA AORTA ABDOMINAL', 'genérico: USG de abdome');

// ---------- 16. LGPD ----------
const COM_NOME = `ELETROCARDIOGRAMA
Paciente: MARIA FICTÍCIA DE SOUZA    Idade: 70 anos
CPF: 123.456.789-09   Telefone: (35) 99999-0000
Mãe: NOME FICTÍCIO DA MÃE
Data do exame: 01/12/2026
Conclusão: Maria Fictícia de Souza com ritmo sinusal. Sobrecarga ventricular esquerda. FC: 72 bpm.`;
r = um(COM_NOME);
eq(r.linhas[0], '-ECG (01/12/26): SINUSAL, SVE, FC:72 BPM', 'LGPD: nome no corpo do laudo é retirado');
ok(SEM_ID(r.linhas.join('\n')) && SEM_ID(JSON.stringify(r.exames)) && SEM_ID(r.avisos.join('\n')), 'LGPD: nada de nome/CPF/telefone na saída, nos exames e nos avisos');
const bruto = E.textoBrutoSeguro(COM_NOME);
ok(!/MARIA|SOUZA|123\.456|99999|M[ÃA]E:/i.test(bruto), 'LGPD: texto bruto do painel sem nome, CPF, telefone e filiação: ' + bruto);
eq(E.textoBrutoSeguro('Data da coleta: 05/11/2026  Solicitante: DR. FICTÍCIO  Convênio: UNIMED\nGlicose 90'), 'Data da coleta: 05/11/2026  Solicitante: •••  Convênio: •••\nGlicose 90', 'LGPD: campos de identificação no meio da linha mascarados');
ok(/Data do exame: 01\/12\/2026/.test(bruto) && /Sobrecarga/.test(bruto), 'texto bruto mantém o conteúdo clínico e a data');
eq(E.nomesDoPaciente('Paciente: 301 - JOSÉ FICTÍCIO - Convênio: UNIMED')[0], 'JOSÉ FICTÍCIO', 'nome detectado em cabeçalho de sistema');
ok(!/JOS[EÉ]|FICT/.test(E.apagarIdentificacao('JOSÉ FICTÍCIO EM RITMO SINUSAL', E.tokensDeNomes(['JOSÉ FICTÍCIO']))), 'apaga nome com acento');

// ---------- 17. várias páginas / vários exames ----------
r = E.transcrever([ECG, ECO_MM]);
ok(r.linhas.length === 2 && r.linhas[0].startsWith('-ECG (23/06/26)') && r.linhas[1].startsWith('-ECOTT (27/10/26)'), 'PDF com ECG e ECO em páginas diferentes → duas linhas');
r = E.transcrever([LAB_NORMAL.split('CREATININA')[0], 'CREATININA\nResultado: 0,80 mg/dL\nValor de referência: 0,50 a 0,90 mg/dL\nTSH\nResultado: 1,57 µUI/mL\nValor de referência: 0,45 a 4,50']);
eq(r.linhas.length, 1, 'laboratório em duas páginas vira uma linha só');
ok(/HBA1C:5,4 \/ CR:0,80/.test(r.linhas[0]) && /TSH:1,57$/.test(r.linhas[0]), 'continuação da página 2: ' + r.linhas[0]);
r = E.transcrever('texto qualquer sem exame');
ok(!r.linhas.length && r.avisos.some(a => /Nenhum exame reconhecido/.test(a)), 'sem exame → nada inventado');
r = E.transcrever('');
ok(!r.linhas.length, 'vazio → nada');

// ---------- 18. reconstrução de linhas do PDF (coordenadas) ----------
const itens = [
  { str: 'Glicose', x: 50, y: 700, w: 40, h: 10 }, { str: '112 mg/dL', x: 300, y: 700.6, w: 50, h: 10 }, { str: '70 a 99', x: 450, y: 699.8, w: 35, h: 10 },
  { str: 'Creati', x: 50, y: 680, w: 30, h: 10 }, { str: 'nina', x: 80.2, y: 680, w: 20, h: 10 }, { str: '1,21 mg/dL', x: 300, y: 680, w: 50, h: 10 },
  { str: 'LABORATÓRIO', x: 200, y: 760, w: 80, h: 12 }
];
const ls = E.linhasDeItens(itens);
eq(ls.length, 3, 'três linhas'); eq(ls[0], 'LABORATÓRIO', 'ordem de cima para baixo');
ok(/^Glicose\s{2,}112 mg\/dL\s{2,}70 a 99$/.test(ls[1]), 'colunas separadas: ' + JSON.stringify(ls[1]));
ok(/^Creatinina\s+1,21/.test(ls[2]), 'pedaços da mesma palavra juntados: ' + JSON.stringify(ls[2]));

// ---------- 19. números, referências ----------
eq(E.lerNum('7.180').v, 7180); eq(E.lerNum('4,85').s, '4,85'); eq(E.lerNum('1.21').s, '1,21'); eq(E.lerNum('230.000').v, 230000);
let rf = E.analisarRef('70 a 99 mg/dL'); ok(rf.min === 70 && rf.max === 99, 'faixa');
rf = E.analisarRef('inferior a 5,7%'); ok(rf.max === 5.7 && !rf.incMax, 'limite superior estrito');
rf = E.analisarRef('Homens: 0,70 a 1,20  Mulheres: 0,50 a 0,90', 'F'); ok(rf.min === 0.5 && rf.max === 0.9, 'faixa por sexo (F): ' + JSON.stringify(rf));
rf = E.analisarRef('Homens: 0,70 a 1,20  Mulheres: 0,50 a 0,90', 'M'); ok(rf.min === 0.7 && rf.max === 1.2, 'faixa por sexo (M): ' + JSON.stringify(rf));
ok(E.analisarRef('Homens: 0,70 a 1,20  Mulheres: 0,50 a 0,90').inseguro, 'faixa por sexo sem sexo → insegura');
ok(E.analisarRef('Alto risco: < 70; Muito alto risco: < 50').inseguro, 'referência por risco → insegura');

// ---------- 20. saída sempre em maiúsculas, vírgula decimal, sem espaço após ":" ----------
[LAB_NORMAL, LAB_PREOP, LAB_LIP, ECG, ECO, TE, HOLTER, MAPA, CAR, ANGIO, CINT, RX, RNM, USG].forEach((t, i) => {
  const s = E.transcrever(t).linhas.join('\n');
  ok(s === E.up(s), 'maiúsculas (exceto LPa/x) #' + i);
  ok(!/\d\.\d{1,2}(?!\d)/.test(s.replace(/\d{1,3}(\.\d{3})+/g, '')), 'vírgula decimal #' + i + ': ' + s);
  ok(!/[A-Z)]: \S/.test(s.replace(/^-[^:]*\): /, '')), 'sem espaço após ":" #' + i + ': ' + s);
  ok(/^-[A-ZÀ-Ü][A-ZÀ-Ü ]* \((\d{2}\/\d{2}\/\d{2})?\): /.test(s), 'prefixo -EXAME (DD/MM/AA): #' + i);
  ok(SEM_ID(s), 'LGPD #' + i);
});

// ---------- 21. módulo sem armazenamento nem rede ----------
const src = fs.readFileSync(path.join(__dirname, '../src/exames-ocr.js'), 'utf8');
ok(!/localStorage|sessionStorage|document\.cookie|indexedDB|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(src), 'exames-ocr.js sem armazenamento e sem rede');

console.log(n + ' testes de exames OK');
