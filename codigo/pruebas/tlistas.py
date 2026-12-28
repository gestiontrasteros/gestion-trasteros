"""Cabeceras interactivas de Clientes, Contratos y Facturas (datos ficticios)."""
import asyncio, os
from playwright.async_api import async_playwright
AQUI=os.path.dirname(os.path.abspath(__file__)); WEB='file://'+os.path.abspath(os.path.join(AQUI,'..','..','index.html'))
SAL=os.environ.get('CAPTURAS','')
DATOS="""()=>{ const N=['Álvarez Prueba, Ana','Benítez Ejemplo, Luis','Ñúñez Demo, Eva','Zamora Test, Pío','Castro Ficticio, Sol'];
 datos.clientes=N.map((n,i)=>({id:'c'+i,codigo:'C-000'+(i+1),nombre:n,nif:'0000000'+i+'X',tel:'600 00 00 0'+i,email:'',dir:'',cp:'',pob:'',prov:'',tel2:'',iban:'',obs:''}));
 const F=['EF','SEPA','TR','EF']; const T=[50,120,80,9.5];
 datos.contratos=F.map((f,i)=>({id:'k'+i,codigo:'K-'+[2,10,1,9][i],clienteId:'c'+i,centro:CENTRO,trastero:datos.centros[0].trasteros[[1,9,0,4][i]].num,forma:f,tarifa:T[i],firma:'2026-0'+(i+1)+'-15',inicio:'2026-0'+(i+1)+'-01',fin:i===2?'2027-06-30':'',obs:''}));
 datos.facturas=N.slice(0,3).map((n,i)=>({id:'f'+i,codigo:'D-2026-000'+(i+1),serie:'D',numero:i+1,anioNum:2026,fecha:'2026-12-01',mes:11,anio:2026,centro:CENTRO,trastero:'1',contratoId:'k'+i,clienteId:'c'+i,forma:'EF',base:50+i,cuota:0,total:50+i,cli:{nombre:n,nif:''},cobrada:false}));
 $('facMes').value='';$('facAnio').value=''; refrescarTodo(); }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=await b.new_page(viewport={'width':1500,'height':800})
        await pg.add_init_script(path=os.path.join(AQUI,'fake_sb.js')); errs=[]; pg.on('pageerror',lambda e: errs.append(str(e)+(e.stack or '')[:600])); pg.on('dialog',lambda d: asyncio.ensure_future(d.accept()))
        await pg.goto(WEB); await pg.wait_for_timeout(500); await pg.fill('#lgEmail','olga@x.es'); await pg.fill('#lgPass','ok'); await pg.click('#lgBtn'); await pg.wait_for_timeout(600)
        async def centro(c): await pg.click(f'.centroBtn[data-c={c}]'); await pg.wait_for_timeout(800); await pg.evaluate(DATOS)
        tab=lambda t: pg.click(f'#menu button[data-tab={t}]')
        col=lambda t,n: pg.evaluate(f"[...document.querySelectorAll('#{t} tbody tr')].map(r=>r.cells[{n}]?r.cells[{n}].innerText.trim():'VACIO')")
        orden=lambda t,k: pg.click(f'#{t} th[data-ord={k}]')
        async def fil(t,k,v): await pg.locator(f'#{t} [data-fil={k}]').press_sequentially(v,delay=60); await pg.wait_for_timeout(260)
        limpia=lambda t: pg.click(f'#{t} [data-limpiar]')
        def eq(n,a,e): print(errs or '','OK ' if a==e else 'MAL',n,'' if a==e else (a,e)); assert a==e,n
        await centro('HIPPOBOX'); await tab('clientes')
        ini=await col('tablaClientes',0)
        await orden('tablaClientes','cli'); eq('cli asc',[x[0] for x in await col('tablaClientes',1)],list('ÁBCÑZ'))
        await orden('tablaClientes','cli'); eq('cli desc',[x[0] for x in await col('tablaClientes',1)],list('ZÑCBÁ'))
        await orden('tablaClientes','cli'); eq('cli normal',await col('tablaClientes',0),ini)
        await orden('tablaClientes','tr'); a=await col('tablaClientes',4); eq('vacío al final',a[-1],''); await orden('tablaClientes','tr'); eq('vacío al final desc',(await col('tablaClientes',4))[-1],'')
        await limpia('tablaClientes'); await fil('tablaClientes','cli','nunez'); eq('sin tildes',await col('tablaClientes',0),['C-0003'])
        eq('no pierde el foco',await pg.evaluate("document.activeElement.dataset.fil"),'cli'); print(await pg.inner_text('#cliCuenta'))
        await limpia('tablaClientes'); await fil('tablaClientes','tel','600000003'); eq('tel sin espacios',await col('tablaClientes',0),['C-0004'])
        await fil('tablaClientes','cod','zzz'); eq('sin resultados',len(await col('tablaClientes',0)),1); await limpia('tablaClientes'); eq('limpiar',len(await col('tablaClientes',0)),5)
        await fil('tablaClientes','pago','e'); 
        if SAL: await limpia('tablaClientes'); await orden('tablaClientes','cli'); await pg.screenshot(path=SAL+'/clientes.png')
        await limpia('tablaClientes'); await pg.click('#tablaClientes [data-a=ficha]'); eq('botón Ficha',await pg.locator('.capa').count()>0,True); await pg.evaluate("document.querySelectorAll('.capa').forEach(x=>x.remove())")
        await tab('contratos'); eq('contratos',len(await col('tablaContratos',0)),4)
        await orden('tablaContratos','cod'); eq('nº natural',await col('tablaContratos',0),['K-1','K-2','K-9','K-10'])
        await orden('tablaContratos','inicio'); await orden('tablaContratos','inicio'); eq('inicio desc',[x[3:5] for x in await col('tablaContratos',8)],['04','03','02','01'])
        await orden('tablaContratos','tarifa'); eq('tarifa asc',await col('tablaContratos',0),['K-9','K-2','K-1','K-10'])
        await limpia('tablaContratos'); await fil('tablaContratos','tarifa','>60'); eq('tarifa>60',sorted(await col('tablaContratos',0)),['K-1','K-10']); await fil('tablaContratos','pago','dom'); eq('dos filtros',await col('tablaContratos',0),['K-10']); print(await pg.inner_text('#conCuenta'))
        await limpia('tablaContratos'); await fil('tablaContratos','fin','2027'); eq('fin',await col('tablaContratos',0),['K-1']); await limpia('tablaContratos')
        if SAL: await orden('tablaContratos','cli'); await pg.screenshot(path=SAL+'/contratos.png')
        await fil('tablaContratos','cli','ana'); await pg.click('#btnCambiarCentro'); await pg.wait_for_timeout(300); await centro('SOLOMOTOS')
        await tab('contratos'); eq('filtros limpios al cambiar de centro',(len(await col('tablaContratos',0)),await pg.input_value('#tablaContratos [data-fil=cli]')),(4,''))
        for t,m in(('tablaContratos','contratos'),('tablaClientes','clientes'),('tablaFacturas','facturacion')):
            await tab(m); await pg.wait_for_timeout(200)
            await orden(t,'cli'); eq('1 clic = ▲ tras cambiar de centro '+m,await pg.inner_text(f'#{t} th[data-ord=cli] .flecha'),'▲')
        if SAL: await pg.screenshot(path=SAL+'/facturas.png')
        print('errores:',errs); assert not errs; await b.close()
asyncio.run(main())
