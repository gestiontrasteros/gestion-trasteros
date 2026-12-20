
/* =====================================================================
   CONSULTA RÁPIDA (pensada para el móvil): solo lectura
   Trasteros libres · Pendientes de pago · Buscar cliente
   ===================================================================== */
let vrPestana = 'libres', vrTexto = '';
const VR_CSS = `
#vistaRapida{position:fixed;inset:0;z-index:150;background:#eef2f7;display:flex;flex-direction:column;font-size:15px}
#vistaRapida .vrCab{background:#1f3a5f;color:#fff;padding:10px 12px 8px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
#vistaRapida .vrCab h2{color:#fff;font-size:17px;margin:0;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#vistaRapida .vrCab button{background:rgba(255,255,255,.14);color:#fff;border:0;border-radius:8px;padding:8px 10px;font-size:13px}
#vistaRapida .vrSub{color:#cfdcef;font-size:12px;width:100%}
#vistaRapida .vrTabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:#fff;border-bottom:1px solid #d5dde8}
#vistaRapida .vrTabs button{border:0;background:none;padding:10px 2px 8px;font-size:12px;color:#4a5568;border-bottom:3px solid transparent;line-height:1.2}
#vistaRapida .vrTabs button b{display:block;font-size:19px;color:#1f3a5f}
#vistaRapida .vrTabs button.act{color:#1f3a5f;border-bottom-color:#e8a33d;font-weight:bold}
#vistaRapida .vrCuerpo{flex:1;overflow-y:auto;padding:10px 10px 30px;-webkit-overflow-scrolling:touch}
#vistaRapida .vrTar{background:#fff;border-radius:10px;padding:10px 12px;margin-bottom:8px;box-shadow:0 1px 2px rgba(0,0,0,.06)}
#vistaRapida .vrTar .l1{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
#vistaRapida .vrTar .l1 b{font-size:16px;color:#1d2430}
#vistaRapida .vrTar .imp{font-weight:bold;white-space:nowrap}
#vistaRapida .vrTar .l2{color:#4a5568;font-size:13px;margin-top:2px}
#vistaRapida .vrAcc{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}
#vistaRapida .vrAcc a{flex:1;text-align:center;text-decoration:none;border-radius:8px;padding:9px 6px;font-size:14px;font-weight:bold;min-width:110px}
#vistaRapida .vrAcc a.tel{background:#1f3a5f;color:#fff}#vistaRapida .vrAcc a.wa{background:#15803d;color:#fff}
#vistaRapida .vrAcc button.cob{flex:1;border:0;border-radius:8px;padding:9px 6px;font-size:14px;font-weight:bold;min-width:110px;background:#e8a33d;color:#fff;font-family:inherit}
#vistaRapida button.debe{border:0;border-radius:10px;background:#b42318;color:#fff;font-weight:bold;font-size:17px;padding:8px 14px;line-height:1.15;text-align:center;font-family:inherit;flex:none;box-shadow:0 2px 6px rgba(180,35,24,.35)}
#vistaRapida button.debe small{display:block;font-size:11px;font-weight:normal;opacity:.9}
#vistaRapida .l1{align-items:center}
#vrCobro{position:fixed;inset:0;z-index:160;background:rgba(15,25,40,.5);display:flex;align-items:flex-end;justify-content:center}
#vrCobro .caja{background:#fff;width:100%;max-width:560px;border-radius:16px 16px 0 0;padding:16px 16px 22px;max-height:88vh;overflow:auto}
#vrCobro h3{margin:0 0 4px;color:#1f3a5f;font-size:18px}#vrCobro .sub{color:#4a5568;font-size:13px;margin-bottom:10px}
#vrCobro label.fa{display:flex;gap:10px;align-items:center;padding:10px 4px;border-bottom:1px solid #e5e9ef;font-size:15px}
#vrCobro label.fa input{width:22px;height:22px}#vrCobro label.fa .i{margin-left:auto;font-weight:bold}
#vrCobro .campos{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}
#vrCobro .campos label{font-size:12px;color:#4a5568;display:flex;flex-direction:column;gap:4px}
#vrCobro .campos input,#vrCobro .campos select{font-size:16px;padding:8px;border:1px solid #c9d2df;border-radius:8px;font-family:inherit}
#vrCobro .tot{font-size:17px;margin:6px 0 12px}#vrCobro .bts{display:flex;gap:10px}
#vrCobro .bts button{flex:1;font-size:16px;padding:12px;border-radius:10px;border:0;font-weight:bold;font-family:inherit}
#vrCobro .bts .no{background:#e3e8ef;color:#1f3a5f}#vrCobro .bts .si{background:#15803d;color:#fff}
#vistaRapida .vrGrupo{font-size:12px;font-weight:bold;color:#4a5568;text-transform:none;margin:14px 2px 6px}
#vistaRapida .vrRes{display:flex;gap:8px;margin-bottom:10px}
#vistaRapida .vrRes div{flex:1;background:#fff;border-radius:10px;padding:8px 10px;font-size:12px;color:#4a5568}
#vistaRapida .vrRes b{display:block;font-size:20px;color:#1f3a5f}
#vistaRapida .vrVacio{text-align:center;color:#4a5568;padding:30px 10px}
#vistaRapida input.vrBus{width:100%;font-size:16px;padding:12px;border:1px solid #c9d2df;border-radius:10px;margin-bottom:10px}
#vistaRapida .etqv{display:inline-block;border-radius:6px;padding:1px 6px;font-size:12px;font-weight:bold}
#vistaRapida .etqv.ok{background:#dcfce7;color:#166534}#vistaRapida .etqv.no{background:#fee2e2;color:#991b1b}#vistaRapida .etqv.av{background:#fef3c7;color:#92400e}
#btnVistaRapida{margin-left:6px}
#vistaRapida .vrPlano{padding:8px}
#vistaRapida .vrPlano svg.plano{width:100%!important;max-width:none!important;height:auto;display:block}
#vistaRapida .vrPlano .plano-ley{font-size:12px;display:flex;gap:10px;flex-wrap:wrap;margin:0 2px 6px}
#vistaRapida .vrPlano polygon{cursor:pointer}
#vistaRapida .vrPlano polygon.vrSel{stroke:#e8a33d;stroke-width:6}
#vistaRapida .vrNota{font-size:12px;color:#4a5568;margin:-2px 2px 8px}
html.vrAbierta header, html.vrAbierta main, html.vrAbierta #avisoCopia{display:none!important}
html.vrAbierta, html.vrAbierta body{overflow:hidden;height:100%}
@media (min-width:761px){#vistaRapida .vrCuerpo{max-width:720px;margin:0 auto;width:100%}}
`;
const vrTelLimpio = t => String(t || '').replace(/[^\d+]/g, '');
function vrEnlaces(c, cobId) {
  const t = vrTelLimpio(c && c.tel), cob = cobId ? `<button class="cob" data-cob="${esc(cobId)}">Cobrar</button>` : '';
  if (!t) return cob ? `<div class="vrAcc">${cob}</div>` : '';
  const wa = t.startsWith('+') ? t.slice(1) : (t.startsWith('00') ? t.slice(2) : (t.length === 9 ? '34' + t : t));
  return `<div class="vrAcc"><a class="tel" href="tel:${esc(t)}">Llamar ${esc(c.tel)}</a><a class="wa" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>${cob}</div>`;
}
// Facturas pendientes de un cliente (id real o «?nombre» si la factura no tiene cliente enlazado)
const vrPendDe = id => vrPendientes().filter(f => id.startsWith('?') ? !f.clienteId && ('?' + (f.cli && f.cli.nombre)) === id : f.clienteId === id).sort((a, b) => a.fecha.localeCompare(b.fecha));
function vrCobrar(id) {
  const fs = vrPendDe(id); if (!fs.length) return;
  const nombre = (cliente(fs[0].clienteId) || fs[0].cli || {}).nombre || '—', medios = [...new Set(fs.map(f => FORMAS[f.forma] ? FORMAS[f.forma].medio : ''))];
  const capa = document.createElement('div'); capa.id = 'vrCobro';
  capa.innerHTML = `<div class="caja"><h3>Cobrar a ${esc(nombre)}</h3><div class="sub">Marque las facturas que paga ahora.</div>
    ${fs.map(f => `<label class="fa"><input type="checkbox" value="${f.id}" checked><span>${esc(f.codigo)} · ${vrUnidad(f.trastero)}<br><small>${mesNom(f.mes)} ${f.anio}</small></span><span class="i">${euros(f.total)}</span></label>`).join('')}
    <div class="campos"><label>Fecha de cobro<input type="date" id="vcFecha" value="${hoyISO()}"></label>
      <label>Medio de cobro<select id="vcMedio"><option value="">${medios.length === 1 ? 'Según forma de pago (' + esc(medios[0]) + ')' : 'Según la forma de pago'}</option><option>Efectivo</option><option>Transferencia</option><option>Domiciliación</option><option>Tarjeta</option></select></label></div>
    <div class="tot" id="vcTot"></div>
    <div class="bts"><button class="no" id="vcNo">Cancelar</button><button class="si" id="vcSi">Registrar cobro</button></div></div>`;
  document.body.appendChild(capa);
  const sel = () => [...capa.querySelectorAll('label.fa input:checked')].map(x => fs.find(f => f.id === x.value));
  const tot = () => { const l = sel(); $('vcTot').innerHTML = `${l.length} ${l.length === 1 ? 'factura' : 'facturas'} · <b>${euros(l.reduce((s, f) => s + f.total, 0))}</b>`; $('vcSi').disabled = !l.length; };
  capa.addEventListener('change', tot); tot();
  $('vcNo').onclick = () => capa.remove();
  capa.onclick = e => { if (e.target === capa) capa.remove(); };
  $('vcSi').onclick = () => {
    const l = sel(), fecha = $('vcFecha').value || hoyISO(), medio = $('vcMedio').value; if (!l.length) return;
    const total = l.reduce((s, f) => s + f.total, 0);
    const det = l.length === 1 ? `la factura ${l[0].codigo} de ${nombre} (${euros(total)})` : `estas ${l.length} facturas de ${nombre} (${euros(total)})`;
    if (!confirmar(l.length === 1 ? `¿Se marca como pagada ${det}?\n\nPulse «Aceptar» para marcarla como pagada o «Cancelar» para no hacer nada.` : `¿Se marcan como pagadas ${det}?\n\nPulse «Aceptar» para marcarlas como pagadas o «Cancelar» para no hacer nada.`)) return;
    l.forEach(f => { f.cobrada = true; f.fechaCobro = fecha; f.medio = medio || FORMAS[f.forma].medio; });
    capa.remove(); cambios(); pintarVistaRapida();
    if (typeof avisoFlotante === 'function') avisoFlotante(`Cobro registrado: ${euros(total)} de ${nombre}.`);
  };
}
const vrUnidad = (n) => (tipoUnidad(CENTRO, n) === 'plaza' ? 'Plaza ' : 'Trastero ') + esc(n);
const vrPendientes = () => datos.facturas.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R');
function vrDatos() {
  const c = centro(CENTRO) || { trasteros: [] }, hoy = hoyISO();
  const filas = c.trasteros.map(t => ({ t, k: contratoDeTrastero(CENTRO, t.num) }));
  const libres = filas.filter(x => !x.k);
  const en = d => { const x = new Date(); x.setDate(x.getDate() + d); return isoDe(x); };
  const terminan = datos.contratos.filter(k => k.centro === CENTRO && k.fin && k.fin >= hoy).sort((a, b) => a.fin.localeCompare(b.fin));
  const terminados = datos.contratos.filter(k => k.centro === CENTRO && k.fin && k.fin < hoy && k.fin >= en(-30)).sort((a, b) => b.fin.localeCompare(a.fin));
  const pg = {}; vrPendientes().forEach(f => { const id = f.clienteId || ('?' + (f.cli && f.cli.nombre)); (pg[id] = pg[id] || { id, nombre: (cliente(f.clienteId) || f.cli || {}).nombre || '—', fs: [] }).fs.push(f); });
  const pend = Object.values(pg).map(g => ({ ...g, total: g.fs.reduce((s, f) => s + f.total, 0), primera: g.fs.map(f => f.fecha).sort()[0] })).sort((a, b) => b.total - a.total);
  return { filas, libres, terminan, terminados, pend, en };
}
function vrPeriodo(f) { const p = (f.periodos && f.periodos.length) ? f.periodos : [{ mes: f.mes, anio: f.anio }]; return p.map(x => mesNom(x.mes).slice(0, 3) + ' ' + String(x.anio).slice(2)).join(', '); }
function vrTarjetaContrato(k, extra) {
  const cl = cliente(k.clienteId) || {};
  return `<div class="vrTar"><div class="l1"><b>${vrUnidad(k.trastero)}</b>${extra || ''}</div>
    <div class="l2">${esc(cl.nombre || '—')}</div><div class="l2">${FORMAS[k.forma] ? FORMAS[k.forma].corto : ''} · ${euros(importes(k.forma, k.tarifa).total)} /mes · desde ${fmtF(k.inicio)}</div>${vrEnlaces(cl)}</div>`;
}
function pintarVistaRapida() {
  const v = $('vistaRapida'); if (!v) return;
  const D = vrDatos(), total = D.filas.length, deuda = D.pend.reduce((s, g) => s + g.total, 0);
  v.querySelector('.vrCab h2').textContent = centroNom(CENTRO);
  const est = $('estadoNube'); v.querySelector('.vrSub').textContent = (est ? est.textContent : '') || ('Consulta · ' + fmtF(hoyISO()));
  const cuenta = { libres: D.libres.length, pendientes: D.pend.length, buscar: '🔍' };
  v.querySelectorAll('.vrTabs button').forEach(b => { b.classList.toggle('act', b.dataset.t === vrPestana); b.querySelector('b').textContent = cuenta[b.dataset.t]; });
  let h = '';
  if (vrPestana === 'libres') {
    const proximos = D.terminan;
    h = `<div class="vrRes"><div><b>${D.libres.length}</b>libres de ${total}</div><div><b>${total - D.libres.length}</b>alquilados (${total ? Math.round((total - D.libres.length) * 100 / total) : 0} %)</div></div>`;
    const pl = typeof htmlPlano === 'function' ? htmlPlano(CENTRO) : '';
    if (pl) h += `<div class="vrTar vrPlano" id="vrPlano">${pl}</div><div class="vrNota">Toque un trastero del plano para ver sus datos.</div><div id="vrPlanoInfo"></div>`;
    h += '<div class="vrGrupo">Trasteros libres</div>';
    h += D.libres.length ? D.libres.map(({ t }) => `<div class="vrTar"><div class="l1"><b>${vrUnidad(t.num)}</b><span class="imp">${t.tarifa !== '' ? euros(r2(t.tarifa * (1 + datos.iva / 100))) : '—'}</span></div>
      <div class="l2">${t.m2 ? esc(t.m2) + ' m²' : ''}${t.tarifa !== '' ? ' · ' + euros(t.tarifa) + ' sin IVA' : ''}${t.obs ? ' · ' + esc(t.obs) : ''}</div></div>`).join('') : '<div class="vrVacio">No hay ningún trastero libre ahora mismo.</div>';
    if (proximos.length) h += '<div class="vrGrupo">Con baja comunicada: se liberan pronto</div>' + proximos.map(k => vrTarjetaContrato(k, `<span class="etqv av">libre el ${fmtF(sumarDia(k.fin))}</span>`)).join('');
  } else if (vrPestana === 'pendientes') {
    h = `<div class="vrRes"><div><b>${D.pend.length}</b>clientes con deuda</div><div><b>${euros(deuda)}</b>pendiente en total</div></div>`;
    h += D.pend.length ? D.pend.map(g => { const cl = cliente(g.id) || {}; const tr = [...new Set(g.fs.map(f => f.trastero).filter(Boolean))];
      return `<div class="vrTar"><div class="l1"><b>${esc(g.nombre)}</b><button class="debe" data-cob="${esc(g.id)}">Debe ${euros(g.total)}<small>Pulse para cobrar</small></button></div>
        <div class="l2">${tr.map(vrUnidad).join(', ')} · ${g.fs.length} ${g.fs.length === 1 ? 'factura' : 'facturas'}: ${g.fs.sort((a, b) => a.fecha.localeCompare(b.fecha)).map(vrPeriodo).join(' · ')}</div>
        <div class="l2">Pendiente desde ${fmtF(g.primera)}${g.fs.some(f => f.devuelta) ? ' · <span class="etqv no">recibo devuelto</span>' : ''}</div>${vrEnlaces(cl, g.id)}</div>`; }).join('')
      : '<div class="vrVacio">Nadie debe nada. 👍</div>';
  } else {
    const q = vrTexto.trim().toLowerCase();
    h = `<input class="vrBus" id="vrBus" type="search" placeholder="Nombre, teléfono, DNI o nº de trastero" value="${esc(vrTexto)}" autocomplete="off">`;
    if (q.length < 2) h += '<div class="vrVacio">Escriba al menos dos letras o números.</div>';
    else {
      const qn = q.replace(/\s/g, ''), sinCeros = x => String(x).toLowerCase().replace(/^([a-z]*)0+(?=\d)/, '$1');
      const esTr = c => datos.contratos.some(k => k.clienteId === c.id && k.centro === CENTRO && sinCeros(k.trastero) === sinCeros(qn));
      const porTexto = c => [c.nombre, c.nif, c.email].some(x => String(x || '').toLowerCase().includes(q)) || String(c.codigo || '').toLowerCase() === q || (qn.replace(/\D/g, '').length >= 4 && [c.tel, c.tel2].some(x => vrTelLimpio(x).includes(qn)));
      const res = [...datos.clientes.filter(esTr).sort((a, b) => datos.contratos.some(k => k.clienteId === b.id && sinCeros(k.trastero) === sinCeros(qn) && vigenteOFuturo(k)) - datos.contratos.some(k => k.clienteId === a.id && sinCeros(k.trastero) === sinCeros(qn) && vigenteOFuturo(k))),
        ...datos.clientes.filter(c => !esTr(c) && porTexto(c))].slice(0, 30);
      const pend = vrPendientes();
      h += res.length ? res.map(c => {
        const ks = datos.contratos.filter(k => k.clienteId === c.id && k.centro === CENTRO).sort((a, b) => (vigenteOFuturo(b) - vigenteOFuturo(a)) || b.inicio.localeCompare(a.inicio));
        const deu = pend.filter(f => f.clienteId === c.id).reduce((s, f) => s + f.total, 0);
        return `<div class="vrTar"><div class="l1"><b>${esc(c.nombre)}</b>${deu ? `<button class="debe" data-cob="${esc(c.id)}">Debe ${euros(deu)}<small>Pulse para cobrar</small></button>` : '<span class="etqv ok">al corriente</span>'}</div>
          ${ks.map(k => `<div class="l2">${vrUnidad(k.trastero)} · ${vigenteOFuturo(k) ? (k.fin ? 'baja el ' + fmtF(k.fin) : 'vigente') : 'dado de baja ' + fmtF(k.fin)} · ${euros(importes(k.forma, k.tarifa).total)} /mes · ${FORMAS[k.forma] ? FORMAS[k.forma].corto : ''}</div>`).join('') || '<div class="l2">Sin contratos en este centro</div>'}
          ${c.clave ? `<div class="l2">Clave de acceso: <b>${esc(c.clave)}</b></div>` : ''}
          <div class="l2">${[c.nif, c.email].filter(Boolean).map(esc).join(' · ')}</div>${vrEnlaces(c, deu ? c.id : '')}</div>`; }).join('') : '<div class="vrVacio">No se ha encontrado ningún cliente.</div>';
    }
  }
  const cu = v.querySelector('.vrCuerpo'), pos = cu.scrollTop; cu.innerHTML = h; cu.scrollTop = pos;
  cu.onclick = e => { const b = e.target.closest('[data-cob]'); if (b) vrCobrar(b.dataset.cob); };
  const pv = $('vrPlano'); if (pv) pv.onclick = e => { const p = e.target.closest('polygon'); if (!p || !p.dataset.n) return;
    pv.querySelectorAll('.vrSel').forEach(x => x.classList.remove('vrSel')); p.classList.add('vrSel'); vrInfoTrastero(p.dataset.n); };
  const bus = $('vrBus'); if (bus) { bus.oninput = () => { vrTexto = bus.value; const p = bus.selectionStart; pintarVistaRapida(); const b2 = $('vrBus'); b2.focus(); try { b2.setSelectionRange(p, p); } catch (e) {} }; }
}
function vrInfoTrastero(n) {
  const box = $('vrPlanoInfo'); if (!box) return;
  const t = unidad(CENTRO, n) || { num: n }, k = contratoDeTrastero(CENTRO, n);
  if (!k) { box.innerHTML = `<div class="vrTar"><div class="l1"><b>${vrUnidad(n)}</b><span class="etqv ok">libre</span></div>
      <div class="l2">${t.m2 ? esc(t.m2) + ' m² · ' : ''}${t.tarifa !== '' && t.tarifa != null ? euros(r2(t.tarifa * (1 + datos.iva / 100))) + '/mes con IVA (' + euros(t.tarifa) + ' sin IVA)' : 'sin tarifa'}${t.obs ? ' · ' + esc(t.obs) : ''}</div></div>`; }
  else { const cl = cliente(k.clienteId) || {}, deu = vrPendientes().filter(f => f.clienteId === k.clienteId).reduce((s, f) => s + f.total, 0);
    box.innerHTML = `<div class="vrTar"><div class="l1"><b>${vrUnidad(n)}</b>${deu ? `<button class="debe" data-cob="${esc(k.clienteId)}">Debe ${euros(deu)}<small>Pulse para cobrar</small></button>` : '<span class="etqv ok">al corriente</span>'}</div>
      <div class="l2"><b>${esc(cl.nombre || '—')}</b></div><div class="l2">${FORMAS[k.forma] ? FORMAS[k.forma].corto : ''} · ${euros(importes(k.forma, k.tarifa).total)}/mes · desde ${fmtF(k.inicio)}${k.fin ? ' · <span class="etqv av">baja el ' + fmtF(k.fin) + '</span>' : ''}</div>
      ${cl.clave ? `<div class="l2">Clave de acceso: <b>${esc(cl.clave)}</b></div>` : ''}${vrEnlaces(cl, deu ? k.clienteId : "")}</div>`; }
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
const sumarDia = s => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 1); return isoDe(d); };
function abrirVistaRapida(pest) {
  if (!$('vrEstilo')) { const st = document.createElement('style'); st.id = 'vrEstilo'; st.textContent = VR_CSS; document.head.appendChild(st); }
  let v = $('vistaRapida');
  if (!v) {
    v = document.createElement('div'); v.id = 'vistaRapida';
    v.innerHTML = `<div class="vrCab"><h2></h2><button id="vrCompleto">Programa</button><button id="vrCentro">Centros</button><div class="vrSub"></div></div>
      <div class="vrTabs">${[['libres', 'Libres'], ['pendientes', 'Por cobrar'], ['buscar', 'Buscar']].map(([t, n]) => `<button data-t="${t}"><b></b>${n}</button>`).join('')}</div><div class="vrCuerpo"></div>`;
    document.body.appendChild(v);
    v.querySelector('.vrTabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; vrPestana = b.dataset.t; v.querySelector('.vrCuerpo').scrollTop = 0; pintarVistaRapida(); if (vrPestana === 'buscar') setTimeout(() => $('vrBus') && $('vrBus').focus(), 50); };
    $('vrCompleto').onclick = cerrarVistaRapida;
    $('vrCentro').onclick = () => { cerrarVistaRapida(); cambiarCentro(); };
  }
  if (pest) vrPestana = pest;
  document.documentElement.classList.add('vrAbierta');
  pintarVistaRapida();
}
function cerrarVistaRapida() { const v = $('vistaRapida'); if (v) v.remove(); document.documentElement.classList.remove('vrAbierta'); }
const vistaRapidaAbierta = () => !!$('vistaRapida');
const esMovil = () => window.matchMedia('(max-width: 760px)').matches;
