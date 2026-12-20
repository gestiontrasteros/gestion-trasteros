import asyncio
from playwright.async_api import async_playwright
async def run(pg, url, uid='u1'):
    await pg.goto(url); await pg.wait_for_timeout(600)
    await pg.fill('#lgEmail','olga@x.es'); await pg.fill('#lgPass','ok'); await pg.click('#lgBtn'); await pg.wait_for_timeout(800)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg=await b.new_page(); await pg.add_init_script(path='fake_sb.js'); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        await run(pg,'file:///home/claude/gestion/Gestion%20Trasteros%20Nube.html')
        rec=await pg.evaluate("__DB.recursos"); print('subidos', [(r['clave'],len(r['valor'])) for r in rec])
        pg2=await b.new_page(); await pg2.add_init_script("window.__REC="+__import__('json').dumps(rec)); await pg2.add_init_script(path='fake_sb.js'); pg2.on('pageerror',lambda e: errs.append(str(e)))
        await pg2.goto('file:///home/claude/gestion/web/index.html'); await pg2.wait_for_timeout(500)
        print('antes', await pg2.evaluate("[FIRMA.length, tieneModelo('MITRASTERO')]"))
        await pg2.fill('#lgEmail','olga@x.es'); await pg2.fill('#lgPass','ok'); await pg2.click('#lgBtn'); await pg2.wait_for_timeout(800)
        print('despues', await pg2.evaluate("[FIRMA.length, FIRMA_SOLOMOTOS.length, tieneModelo('MITRASTERO'), tieneModeloFactura('HIPPOBOX')]"))
        print(errs); await b.close()
asyncio.run(main())
