"""Construye el programa a partir de las fuentes.

  python3 build.py          -> genera ../index.html (versión web publicada en GitHub Pages)
                               y, si existe la carpeta privado/, también salida/ con las versiones instalables.

La carpeta privado/ (NO se sube nunca a GitHub) contiene la firma y los modelos PDF:
  firma.b64 (PNG en base64), firma_solomotos.jpg, plantilla_mitrastero.pdf, plantilla_hippobox.pdf,
  plantilla_factura_mitrastero.pdf, plantilla_factura_hippobox.pdf
La versión web no los lleva: los descarga de la tabla privada «recursos» de Supabase tras entrar.
"""
import base64, io, os, json as _j
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__))
R = lambda *p: os.path.join(AQUI, *p)
b64 = lambda p: base64.b64encode(open(p, 'rb').read()).decode()

b = io.BytesIO(); Image.open(R('recursos', 'icono.png')).resize((256, 256), Image.LANCZOS).save(b, 'PNG')
icono = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
s = open(R('plantilla.html')).read()
base = open(R('app.js')).read() + open(R('nube.js')).read() + open(R('movil.js')).read() + open(R('firma.js')).read()
base = base.replace('__LOGO_GRANDE__', 'data:image/png;base64,' + b64(R('recursos', 'logo_800.png')))
base = base.replace('__PLANOS__', open(R('recursos', 'planos.json')).read())
base = base.replace('__CAMPOS_PDF__', _j.dumps(_j.load(open(R('recursos', 'campos.json'))), ensure_ascii=False))

PRIV_DIR = R('privado')
hay_privados = os.path.isdir(PRIV_DIR)
def priv():
    P = lambda n: os.path.join(PRIV_DIR, n)
    return {'__FIRMA__': 'data:image/png;base64,' + open(P('firma.b64')).read().strip(),
            '__PDF_MITRASTERO__': b64(P('plantilla_mitrastero.pdf')),
            '__PDF_HIPPOBOX__': b64(P('plantilla_hippobox.pdf')),
            '__PDF_FAC_MITRASTERO__': b64(P('plantilla_factura_mitrastero.pdf')),
            '__PDF_FAC_HIPPOBOX__': b64(P('plantilla_factura_hippobox.pdf')),
            '__FIRMA_SOLOMOTOS__': 'data:image/jpeg;base64,' + b64(P('firma_solomotos.jpg'))}
CLAVES = ['__FIRMA__', '__PDF_MITRASTERO__', '__PDF_HIPPOBOX__', '__PDF_FAC_MITRASTERO__', '__PDF_FAC_HIPPOBOX__', '__FIRMA_SOLOMOTOS__']
def js_con(privados):
    j = base; v = priv() if privados else {}
    for k in CLAVES: j = j.replace(k, v.get(k, ''))
    return j
sbjs = '/* supabase-js 2.119.2 · licencia MIT */\n' + open(R('lib', 'supabase-2.119.2.js')).read()
PWA = '''<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icono-180.png">
<meta name="theme-color" content="#1f3a5f">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Trasteros">
<meta name="robots" content="noindex, nofollow">'''
def generar(nombre, nube, privados, web=False):
    h = s.replace('__SUPABASE__', sbjs if nube else '').replace('__SCRIPT__', js_con(privados).replace('__NUBE_ON__', 'true' if nube else 'false')).replace('__ICONO__', icono)
    if web: h = h.replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n' + PWA, 1)
    open(nombre, 'w').write(h)

RAIZ = os.path.dirname(AQUI)
generar(os.path.join(RAIZ, 'index.html'), True, False, web=True)
for t in (180, 192, 512):
    Image.open(R('recursos', 'icono.png')).resize((t, t), Image.LANCZOS).save(os.path.join(RAIZ, f'icono-{t}.png'), 'PNG')
open(os.path.join(RAIZ, 'manifest.webmanifest'), 'w').write(_j.dumps({"name": "Gestión Trasteros", "short_name": "Trasteros", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#1f3a5f", "theme_color": "#1f3a5f", "lang": "es",
  "icons": [{"src": "icono-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icono-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}]}, ensure_ascii=False, indent=1))
if hay_privados:
    os.makedirs(R('salida'), exist_ok=True)
    generar(R('salida', 'Gestion Trasteros.html'), False, True)
    generar(R('salida', 'Gestion Trasteros Nube.html'), True, True)
print('Web generada' + (' + versiones instalables en codigo/salida/' if hay_privados else ' (sin carpeta privado/: no se generan las instalables)'))
