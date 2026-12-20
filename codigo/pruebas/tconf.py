import asyncio
from playwright.async_api import async_playwright
P='/home/claude/carga/Datos iniciales MiTrastero.json'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page()
        errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        resp={'v':True}; msgs=[]
        async def dlg(d):
            msgs.append(d.message)
            if d.type=='confirm' and 'pagada' in d.message: await (d.accept() if resp['v'] else d.dismiss())
            else: await d.accept()
        pg.on('dialog',lambda d: asyncio.ensure_future(dlg(d)))
        await pg.goto('file:///home/claude/gestion/Gestion%20Trasteros.html'); await pg.evaluate("localStorage.clear(); 1"); await pg.reload(); await pg.wait_for_timeout(400)
        await pg.click('.centroBtn[data-c=MITRASTERO]'); await pg.click('#menu button[data-tab=ajustes]')
        await pg.set_input_files('#ficheroRestaurar',P); await pg.wait_for_timeout(1000)
        await pg.click('#menu button[data-tab=facturacion]'); await pg.wait_for_timeout(500)
        fid=await pg.evaluate("document.querySelector('[data-a=cobrar]').dataset.id")
        est=lambda: pg.evaluate(f"datos.facturas.find(f=>f.id==='{fid}').cobrada")
        # NO
        resp['v']=False
        await pg.click(f'[data-a=cobrar][data-id="{fid}"]'); await pg.click('[data-r=guardar]'); await pg.wait_for_timeout(400)
        print('tras NO:',await est()); await pg.click('[data-r=cancelar]')
        resp['v']=True
        await pg.click(f'[data-a=cobrar][data-id="{fid}"]'); await pg.click('[data-r=guardar]'); await pg.wait_for_timeout(400)
        print('tras SI:',await est())
        print([m for m in msgs if 'pagada' in m][:1], errs)
        await b.close()
asyncio.run(main())
