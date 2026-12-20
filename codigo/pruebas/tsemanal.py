import asyncio
from playwright.async_api import async_playwright
FAKE="""window.__escritos=[]; window.__carpetaFalsa={name:'COPIAS SEGURIDAD GESTION TRASTEROS',queryPermission:async()=>'granted',requestPermission:async()=>'granted',
 getFileHandle:async(n)=>({createWritable:async()=>({write:async(t)=>window.__escritos.push([n,t.length]),close:async()=>{}})})};"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page()
        await pg.add_init_script(path='fake_sb.js'); await pg.add_init_script(FAKE)
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e))); pg.on('dialog',lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto('file:///home/claude/gestion/Gestion%20Trasteros%20Nube.html'); await pg.wait_for_timeout(500)
        await pg.fill('#lgEmail','olga@x.es'); await pg.fill('#lgPass','ok'); await pg.click('#lgBtn'); await pg.wait_for_timeout(500)
        # sin carpeta: no hace copia
        await pg.click('.centroBtn[data-c=MITRASTERO]'); await pg.wait_for_timeout(800)
        await pg.click('#menu button[data-tab=ajustes]'); await pg.set_input_files('#ficheroRestaurar','/home/claude/carga/Datos iniciales MiTrastero.json'); await pg.wait_for_timeout(3000)
        print('sin carpeta escritos:', await pg.evaluate("__escritos.length"), 'boton visible:', await pg.is_visible('#btnCopiaSemanal'))
        await pg.evaluate("carpeta=__carpetaFalsa; cargarCarpeta=async()=>{}")
        await pg.click('#btnCambiarCentro'); await pg.wait_for_timeout(300)
        await pg.click('.centroBtn[data-c=HIPPOBOX]'); await pg.wait_for_timeout(1500)
        print('1a entrada:', await pg.evaluate("__escritos.map(e=>e[0])"), await pg.evaluate("localStorage.getItem('gestionTrasteros_copiaSemanal')"))
        await pg.evaluate("__escritos.length=0"); await pg.click('#btnCambiarCentro'); await pg.wait_for_timeout(300)
        await pg.click('.centroBtn[data-c=HIPPOBOX]'); await pg.wait_for_timeout(1200)
        print('2a entrada misma semana:', await pg.evaluate("__escritos.filter(e=>e[0].startsWith('Copia semanal')).length"))
        await pg.evaluate("localStorage.setItem('gestionTrasteros_copiaSemanal','2026-12-10'); __escritos.length=0"); await pg.click('#btnCambiarCentro'); await pg.wait_for_timeout(300)
        await pg.click('.centroBtn[data-c=SOLOMOTOS]'); await pg.wait_for_timeout(1200)
        print('semana nueva:', await pg.evaluate("__escritos.filter(e=>e[0].startsWith('Copia semanal'))"))
        await pg.click('#menu button[data-tab=ajustes]'); await pg.wait_for_timeout(300)
        print('estado:', (await pg.text_content('#estadoCarpeta'))[:220])
        await pg.evaluate("__escritos.length=0"); await pg.click('#btnCopiaSemanal'); await pg.wait_for_timeout(1200)
        print('boton ahora:', await pg.evaluate("__escritos.length"))
        print(errs); await b.close()
asyncio.run(main())
