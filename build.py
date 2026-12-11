import base64,json,os
d=os.path.dirname(os.path.abspath(__file__));A=os.path.join(d,'assets');A=os.path.abspath(A)
b=lambda p:base64.b64encode(open(os.path.join(A,p),'rb').read()).decode()
assets=json.dumps({'header':open(os.path.join(A,'header1.xml'),encoding='utf8').read()})  # t123: sem logo nem imagem de endereço
t=open(os.path.join(d,'src','tpl.html'),encoding='utf8').read()
t=t.replace('@@NORMALIZAR@@',open(os.path.join(d,'src','normalizar.js'),encoding='utf8').read())
t=t.replace('@@TRANSCRITOR@@',open(os.path.join(d,'src','transcritor-logica.js'),encoding='utf8').read()).replace('@@NUMERICA@@',open(os.path.join(d,'src','numerica.js'),encoding='utf8').read())
t=t.replace('@@EXAMESOCR@@',open(os.path.join(d,'src','exames-ocr.js'),encoding='utf8').read())
t=t.replace('@@CORE@@',open(os.path.join(d,'src','core.js'),encoding='utf8').read()).replace('@@ASSETS@@',assets)
open(os.path.join(d,'index.html'),'w',encoding='utf8').write(t)
print(len(t))
