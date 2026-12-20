import asyncio
from playwright.async_api import async_playwright
P='/home/claude/carga/Datos iniciales MiTrastero.json'
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page()
        await pg.add_init_script(path='fake_sb.js')
        errs=[]; msgs=[]; pg.on('pageerror',lambda e: errs.append(str(e)))
        pg.on('dialog',lambda d: (msgs.append(d.message[:90]), asyncio.ensure_future(d.accept())))
        await pg.goto('file:///home/claude/gestion/Gestion%20Trasteros%20Nube.html'); await pg.wait_for_timeout(500)
        await pg.fill('#lgEmail','olga@x.es'); await pg.fill('#lgPass','mal'); await pg.click('#lgBtn'); await pg.wait_for_timeout(200)
        print('login mal:', await pg.text_content('#lgMsg'))
        await pg.fill('#lgPass','ok'); await pg.click('#lgBtn'); await pg.wait_for_timeout(400)
        print('centros:', await pg.eval_on_selector_all('.centroBtn','e=>e.map(x=>x.dataset.c)'), 'botones', await pg.eval_on_selector_all('#selCentro button.sec','e=>e.map(x=>x.textContent)'))
        await pg.click('.centroBtn[data-c=MITRASTERO]'); await pg.wait_for_timeout(800)
        print('msgs', msgs)
        await pg.click('#menu button[data-tab=ajustes]')
        await pg.set_input_files('#ficheroRestaurar',P); await pg.wait_for_timeout(4000)
        print('estado:', await pg.text_content('#estadoNube'))
        print('DB:', await pg.evaluate("(()=>{const c={};__DB.registros.forEach(r=>c[r.tipo]=(c[r.tipo]||0)+1);return c})()"))
        await pg.evaluate("__OPS.length=0")
        # cobrar una factura
        await pg.click('#menu button[data-tab=facturacion]'); await pg.wait_for_timeout(300)
        fid=await pg.evaluate("document.querySelector('[data-a=cobrar]').dataset.id")
        await pg.click(f'[data-a=cobrar][data-id="{fid}"]'); await pg.click('[data-r=guardar]'); await pg.wait_for_timeout(800)
        print('ops cobro:', await pg.evaluate("__OPS"), 'en DB cobrada:', await pg.evaluate(f"__DB.registros.find(r=>r.id==='{fid}').datos.cobrada"))
        # recargar página: sesión persiste? (fake no persiste) -> comprobar carga desde DB en otra entrada
        await pg.evaluate("__OPS.length=0")
        await pg.click('#btnCambiarCentro'); await pg.wait_for_timeout(300)
        await pg.click('.centroBtn[data-c=MITRASTERO]'); await pg.wait_for_timeout(1500)
        print('recarga:', await pg.evaluate("[datos.clientes.length,datos.contratos.length,datos.facturas.length,datos.contadores,datos.empresa.nombre, datos.facturas.find(f=>f.id==='"+fid+"').cobrada]"), 'ops', await pg.evaluate("__OPS.map(o=>o[0]+':'+o[1])"))
        # conflicto: otro usuario cambia contadores
        await pg.evaluate("(()=>{const r=__DB.registros.find(r=>r.tipo==='meta'&&r.id==='contadores'); r.datos={...r.datos,'D-2026':99}; r.version++;})()")
        await pg.evaluate("datos.contadores['D-2026']=7; cambios()"); await pg.wait_for_timeout(1500)
        print('tras conflicto contadores:', await pg.evaluate("datos.contadores"), msgs[-1])
        # pantalla usuarios
        await pg.click('#btnCambiarCentro'); await pg.wait_for_timeout(300)
        await pg.click('#btnUsuarios'); await pg.wait_for_timeout(300)
        await pg.click('tr[data-u=u2] .uCen[value=MITRASTERO]'); await pg.fill('tr[data-u=u2] .uNom','Empleado'); await pg.click('.capa [data-r=guardar]'); await pg.wait_for_timeout(300)
        print('permisos:', await pg.evaluate("__DB.permisos"), await pg.evaluate("__DB.usuarios[1]"))
        print('errores', errs); print('dialogs', msgs)
        await b.close()
asyncio.run(main())
