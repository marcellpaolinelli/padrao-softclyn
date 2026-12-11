css = """<style>@page{size:A4;margin:14mm}body{font-family:Arial,Helvetica,sans-serif;font-size:10pt}
h1{font-size:13pt;text-align:center;margin:0}.cab{border-bottom:1px solid #000;padding-bottom:4px;margin-bottom:8px;font-size:9pt}
h2{font-size:11pt;margin:10px 0 2px;border-bottom:1px solid #999}table{border-collapse:collapse;width:100%}
td{padding:1px 4px;vertical-align:top}.r{text-align:right}.ref{font-size:8.5pt;color:#222}p{margin:3px 0;text-align:justify}</style>"""
cab = '<h1>LABORATÓRIO EXEMPLO (FICTÍCIO)</h1><div class="cab">Paciente: P. EXEMPLO &nbsp; Idade: 60 anos &nbsp; Sexo: M<br>Data da coleta: 05/11/2026 &nbsp; Data de liberação: 06/11/2026 &nbsp; Solicitante: DR. EXEMPLO</div>'
def tab(rows): return "<table>"+"".join(f'<tr><td>{a}</td><td class="r">{b}</td><td class="ref">{c}</td></tr>' for a,b,c in rows)+"</table>"
lab = cab
lab += "<h2>HEMOGRAMA COMPLETO</h2>" + tab([("Hemácias","4,85 milhões/mm³","4,5 a 5,9"),("Hemoglobina","14,2 g/dL","13,5 a 17,5"),("Hematócrito","42,6 %","41,0 a 53,0"),("VCM","87,8 fL","80,0 a 98,0"),("Leucócitos","7.180 /mm³","3.500 a 10.500"),("Plaquetas","230.000 /mm³","150.000 a 450.000")])
for n,v,r in [("GLICOSE","112 mg/dL","70 a 99"),("HEMOGLOBINA GLICADA (HbA1c)","6,1 %","menor que 5,7"),("UREIA","38 mg/dL","19 a 49"),("CREATININA","1,21 mg/dL","0,70 a 1,30"),("SÓDIO","140 mEq/L","136 a 145"),("POTÁSSIO","4,7 mEq/L","3,5 a 5,1"),("ÁCIDO ÚRICO","5,0 mg/dL","3,4 a 7,0")]:
    lab += f"<h2>{n}</h2>" + tab([("Resultado",v,r)])
lab += "<h2>COLESTEROL TOTAL E FRAÇÕES</h2>" + tab([("Colesterol total","211 mg/dL","desejável menor que 190"),("HDL","49 mg/dL","maior que 40"),("LDL","135 mg/dL","conforme risco cardiovascular"),("Não-HDL","162 mg/dL","conforme risco"),("Triglicérides","130 mg/dL","menor que 150")])
for n,v,r in [("TSH","2,50 µUI/mL","0,40 a 4,30"),("T4 LIVRE","1,10 ng/dL","0,70 a 1,80"),("VITAMINA D, 25 HIDROXI","24,0 ng/mL","20 a 60"),("VITAMINA B12","471 pg/mL","197 a 771"),("FERRITINA","140 ng/mL","30 a 400"),("APOLIPOPROTEÍNA B","110 mg/dL","menor que 100"),("LIPOPROTEÍNA (a)","85 nmol/L","menor que 75")]:
    lab += f"<h2>{n}</h2>" + tab([("Resultado",v,r)])
eco = '<h1>ECOCARDIOGRAMA TRANSTORÁCICO (FICTÍCIO)</h1><div class="cab">Paciente: P. EXEMPLO &nbsp; Idade: 60 anos<br>Data do exame: 27/10/2026</div><h2>MEDIDAS</h2>' + tab([("Aorta (raiz)","32 mm","até 37"),("Átrio esquerdo","37 mm","até 40"),("DDVE","50 mm","42 a 58"),("DSVE","32 mm","25 a 40"),("Septo","11 mm","6 a 10"),("Parede posterior","9 mm","6 a 10"),("Fração de ejeção (Teichholz)","65 %","maior que 55")])
eco += "<h2>CONCLUSÃO</h2><p>Câmaras cardíacas de dimensões normais. Hipertrofia discreta do septo interventricular. Função sistólica do ventrículo esquerdo preservada. Insuficiência mitral discreta.</p>"
ecg = '<h1>ELETROCARDIOGRAMA (FICTÍCIO)</h1><div class="cab">Paciente: P. EXEMPLO &nbsp; Idade: 60 anos<br>Data: 12/11/2026</div><p>FC: 79 bpm &nbsp; PR: 160 ms &nbsp; QRS: 90 ms &nbsp; QT/QTc: 380/412 ms &nbsp; Eixo QRS: 0°</p><p>Ritmo sinusal. Eixo elétrico normal. Sem alterações da repolarização ventricular.</p>'
for nome, corpo in [("lab",lab),("eco",eco),("ecg",ecg)]:
    open(nome+".html","w",encoding="utf8").write("<!doctype html><html><head><meta charset='utf-8'>"+css+"</head><body>"+corpo+"</body></html>")
