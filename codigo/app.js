/* =====================================================================
   GESTIÓN TRASTEROS · aplicación local (datos en el navegador + copias)
   ===================================================================== */
'use strict';
// Cada centro es totalmente independiente: sus datos se guardan por separado
const CLAVE_BASE = 'gestionTrasteros_v3_';
let FIRMA = '__FIRMA__';
let CENTRO = '', CLAVE = '';
const MESES = ['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO','AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];
const mesNom = i => MESES[i][0] + MESES[i].slice(1).toLowerCase();
const FORMAS = {
  EF: { txt: 'Efectivo (descuento pago efectivo)', corto: 'Efectivo', serie: 'D', medio: 'Efectivo', proc: 'GEN' },
  SEPA: { txt: 'Domiciliación bancaria (SEPA)', corto: 'Domiciliación', serie: 'F', medio: 'Domiciliación', proc: 'SEPA' },
  TR: { txt: 'Transferencia bancaria', corto: 'Transferencia', serie: 'F', medio: 'Transferencia', proc: 'GEN' }
};
const SERIES_TXT = { D: 'Descuento pago efectivo', F: 'Pago bancario', R: 'Rectificativa' };
const PROC_TXT = { GEN: 'Facturación general', SEPA: 'Facturación SEPA' };

/* ---------------- utilidades ---------------- */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const r2 = x => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
const euros = n => Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true }) + ' €';
const pad = (n, l = 2) => String(n).padStart(l, '0');
const isoDe = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoyISO = () => isoDe(new Date());
const iso = (a, m, d) => `${a}-${pad(m + 1)}-${pad(d)}`;
const ultimoDia = (a, m) => new Date(a, m + 1, 0).getDate();
const fmtF = s => { if (!s) return ''; const [a, m, d] = s.split('-'); return `${d}/${m}/${a}`; };
const num = v => { if (v === '' || v == null) return NaN; return Number(String(v).replace(',', '.')); };
// Facturación por meses adelantados, el día 1: el mes que toca es el actual si hoy es día 1, si no el siguiente
function mesAFacturar() { const h = new Date(); const d = h.getDate() === 1 ? h : new Date(h.getFullYear(), h.getMonth() + 1, 1); return { mes: d.getMonth(), anio: d.getFullYear() }; }
const nuevoId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const may = s => String(s || '').trim().replace(/\s+/g, ' ').toUpperCase();
function mensaje(id, t, ok = true) { const m = $(id); if (!m) return alert(t); m.className = 'msg ' + (ok ? 'ok' : 'err'); m.innerHTML = t; clearTimeout(m._t); m._t = setTimeout(() => m.className = 'msg', 9000); }
function descargar(texto, nombre, tipo) { // texto puede ser cadena o bytes
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], { type: tipo }));
  a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
}
function csv(filas, nombre) {
  const t = '\ufeff' + filas.map(f => f.map(v => typeof v === 'number' ? String(v).replace('.', ',') : `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  descargar(t, nombre, 'text/csv');
}

/* ---------------- IBAN ---------------- */
const limpiaIban = s => String(s || '').replace(/\s+/g, '').toUpperCase();
function ibanValido(s) {
  const i = limpiaIban(s); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(i)) return false;
  const r = (i.slice(4) + i.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
  let m = 0; for (const ch of r) m = (m * 10 + Number(ch)) % 97; return m === 1;
}
const ibanBonito = s => limpiaIban(s).replace(/(.{4})/g, '$1 ').trim();
const ibanOculto = s => { const i = limpiaIban(s); return i ? i.slice(0, 4) + ' **** **** **** ' + i.slice(-4) : ''; };

/* ---------------- cantidad en letras ---------------- */
const UNI = ['', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const DEC = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CEN = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
function menorMil(n) { if (!n) return ''; if (n === 100) return 'CIEN'; const c = Math.floor(n / 100), r = n % 100; let t = CEN[c]; if (r) t = (t ? t + ' ' : '') + (r < 30 ? UNI[r] : DEC[Math.floor(r / 10)] + (r % 10 ? ' Y ' + UNI[r % 10] : '')); return t; }
const apocope = s => s.replace(/VEINTIUNO$/, 'VEINTIÚN').replace(/UNO$/, 'UN');
function enteroLetras(n) { if (!n) return 'CERO'; const mi = Math.floor(n / 1e6), ml = Math.floor(n % 1e6 / 1000), r = n % 1000, p = []; if (mi) p.push(mi === 1 ? 'UN MILLÓN' : apocope(enteroLetras(mi)) + ' MILLONES'); if (ml) p.push(ml === 1 ? 'MIL' : apocope(menorMil(ml)) + ' MIL'); if (r) p.push(menorMil(r)); return p.join(' '); }
function cantidadLetras(imp) { const c = Math.round(Math.abs(Number(imp)) * 100), e = Math.floor(c / 100), ce = c % 100; let t = e === 1 ? 'UN EURO' : apocope(enteroLetras(e)) + (e % 1e6 === 0 && e > 0 ? ' DE EUROS' : ' EUROS'); if (ce) t += ' CON ' + (ce === 1 ? 'UN CÉNTIMO' : apocope(enteroLetras(ce)) + ' CÉNTIMOS'); return t; }

/* ---------------- DATOS ---------------- */
function serieNums(p, a, b) { const r = []; for (let i = a; i <= b; i++) r.push(p + pad(i)); return r; }
function centrosIniciales() {
  const t = nums => nums.map(n => ({ num: n, m2: '', tarifa: '' }));
  return [
    { id: 'SOLOMOTOS', nombre: 'Solomotos', trasteros: t([...serieNums('P', 1, 34), ...serieNums('T', 1, 16)]) },
    { id: 'HIPPOBOX', nombre: 'Hippobox', trasteros: t(serieNums('', 1, 60)) },
    { id: 'MITRASTERO', nombre: 'MiTrastero', trasteros: t([...serieNums('A', 1, 62), ...serieNums('B', 1, 66)]) }
  ];
}
const catalogoCentro = cid => centrosIniciales().find(c => c.id === cid);
function datosVacios(cid = CENTRO) {
  return { version: 2, centroId: cid, empresa: { nombre: '', nif: '', dir: '', cp: '', pob: '', prov: '', tel: '', email: '', iban: '', bic: '', sepaId: '', pie: '' },
    iva: 21, centros: cid ? [catalogoCentro(cid)] : [], clientes: [], contratos: [], facturas: [], remesas: [], espera: [], contadores: {}, ultimaCopia: null };
}
let datos = datosVacios();
// Los datos se guardan comprimidos (LZ) para no llenar el espacio del navegador con el histórico de facturas
function leerGuardado(clave) { const t = localStorage.getItem(clave); if (!t) return null; return JSON.parse(t.startsWith('LZ1:') ? LZString.decompressFromUTF16(t.slice(4)) : t); }
function cargar() {
  try { const t = leerGuardado(CLAVE); datos = t ? Object.assign(datosVacios(), t) : datosVacios(); }
  catch (e) { alert('No se pudieron leer los datos guardados: ' + e.message); }
}
function guardarLocal() {
  if (nubeActiva()) return guardarNube();
  try { const j = JSON.stringify(datos); localStorage.setItem(CLAVE, j.length > 100000 ? 'LZ1:' + LZString.compressToUTF16(j) : j); }
  catch (e) { alert('ATENCIÓN: no se han podido guardar los datos (' + e.message + '). Descargue una copia de seguridad.'); }
}
// Guarda y lanza la copia automática. Llamar SIEMPRE desde la acción del usuario (clic).
function cambios() { limpiarTelefonos(); const p = pedirPermisoCarpeta(); guardarLocal(); copiaAutomatica(p); refrescarTodo(); }

const centro = id => datos.centros.find(c => c.id === id);
const centroNom = id => (centro(id) || {}).nombre || centroNomCat(id);
const centroNomCat = id => (centrosIniciales().find(c => c.id === id) || {}).nombre || id;
// Tipo de unidad: en Solomotos las que empiezan por «P» son plazas de aparcamiento
const unidad = (cid, n) => { const c = centro(cid); return c ? c.trasteros.find(t => t.num === n) : null; };
const tipoUnidad = (cid, n) => cid === 'SOLOMOTOS' && /^P/.test(n) ? 'plaza' : 'trastero';
const nomUnidad = (cid, n) => tipoUnidad(cid, n) === 'plaza' ? 'plaza de aparcamiento' : 'trastero';
const hayPlazas = () => datos.centros.some(c => c.trasteros.some(t => tipoUnidad(c.id, t.num) === 'plaza'));
const UL = () => hayPlazas() ? 'Trastero / plaza' : 'Trastero';
const etqU = (cid, n) => esc(n) + (tipoUnidad(cid, n) === 'plaza' ? ' <span class="etq D">Plaza</span>' : '');
const cliente = id => datos.clientes.find(c => c.id === id);
const contrato = id => datos.contratos.find(c => c.id === id);
const ordenTr = (cid, n) => { const c = centro(cid); return c ? c.trasteros.findIndex(t => t.num === n) : 0; };
const ordCentro = id => datos.centros.findIndex(c => c.id === id);
const cmpCT = (a, b) => ordCentro(a.centro) - ordCentro(b.centro) || ordenTr(a.centro, a.trastero) - ordenTr(b.centro, b.trastero);
const vigente = (c, f = hoyISO()) => c.inicio <= f && (!c.fin || c.fin >= f);
const vigenteOFuturo = (c, f = hoyISO()) => !c.fin || c.fin >= f;
const contratoDeTrastero = (cid, n, f = hoyISO()) => datos.contratos.find(c => c.centro === cid && c.trastero === n && vigenteOFuturo(c, f));
const sigCodigo = (pref, lista, campo) => { let m = 0; lista.forEach(x => { const n = parseInt(String(x[campo] || '').replace(/\D/g, ''), 10); if (n > m) m = n; }); return pref + pad(m + 1, 4); };

function importes(forma, tarifa, ivaPct = datos.iva) {
  const t = r2(tarifa), k = 1 + ivaPct / 100;
  if (FORMAS[forma].serie === 'D') { const total = t, base = r2(t / k), cuota = r2(total - base); return { tarifa: t, descuento: r2(t - base), base, cuota, total }; }
  const base = t, cuota = r2(base * ivaPct / 100); return { tarifa: t, descuento: 0, base, cuota, total: r2(base + cuota) };
}

/* ---------------- MODALES (formularios) ---------------- */
// campos: {k,l,tipo:'text|number|date|select|textarea|datalist|sep|check', ops:[[v,t]], req, col (1-6), ph, ayuda}
function formulario(titulo, campos, valores, alGuardar, opciones = {}) {
  const capa = document.createElement('div'); capa.className = 'capa';
  const f = document.createElement('div'); f.className = 'modal';
  let h = `<h3>${esc(titulo)}</h3><div class="rejilla">`;
  campos.forEach((c, i) => {
    if (c.tipo === 'sep') { h += `<div class="sep">${esc(c.l)}</div>`; return; }
    if (c.tipo === 'html') { h += `<div style="grid-column:span ${c.col || 6}">${c.html}</div>`; return; }
    const v = valores[c.k] == null ? '' : valores[c.k], idc = 'fm_' + c.k;
    h += `<div style="grid-column:span ${c.col || 3}"><label>${esc(c.l)}${c.req ? ' *' : ''}</label>`;
    if (c.tipo === 'select') h += `<select id="${idc}">${c.ops.map(([ov, ot]) => `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ot)}</option>`).join('')}</select>`;
    else if (c.tipo === 'textarea') h += `<textarea id="${idc}">${esc(v)}</textarea>`;
    else if (c.tipo === 'datalist') h += `<input id="${idc}" list="dl_${c.k}" value="${esc(v)}" placeholder="${esc(c.ph || '')}" autocomplete="off"><datalist id="dl_${c.k}">${c.ops.map(o => `<option value="${esc(o)}">`).join('')}</datalist>`;
    else h += `<input id="${idc}" type="${c.tipo || 'text'}" ${c.tipo === 'number' ? 'step="0.01"' : ''} value="${esc(v)}" placeholder="${esc(c.ph || '')}" ${c.ro ? 'readonly' : ''}>`;
    if (c.ayuda) h += `<div class="nota" style="margin-top:2px">${c.ayuda}</div>`;
    h += '</div>';
  });
  h += `</div><div id="fm_msg" class="msg"></div><div class="pie">${opciones.extraBotones || ''}<button class="btn sec" data-r="cancelar">Cancelar</button><button class="btn" data-r="guardar">${esc(opciones.textoGuardar || 'Guardar')}</button></div>`;
  f.innerHTML = h; capa.appendChild(f); document.body.appendChild(capa);
  const cerrar = () => capa.remove();
  const leer = () => { const o = {}; campos.forEach(c => { if (c.k && c.tipo !== 'sep' && c.tipo !== 'html') { const e = f.querySelector('#fm_' + c.k); o[c.k] = e ? e.value.trim() : ''; } }); return o; };
  const error = t => { const m = f.querySelector('#fm_msg'); m.className = 'msg err'; m.innerHTML = t; };
  f.querySelector('[data-r="cancelar"]').onclick = cerrar;
  f.querySelector('[data-r="guardar"]').onclick = () => {
    const o = leer();
    const falta = campos.find(c => c.req && !o[c.k]); if (falta) return error('Rellene el campo «' + falta.l + '».');
    const r = alGuardar(o, error); if (r !== false) cerrar();
  };
  capa.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  if (opciones.alAbrir) opciones.alAbrir(f, leer);
  const pri = f.querySelector('input:not([readonly]),select,textarea'); if (pri) pri.focus();
  return { capa, f, cerrar };
}
function confirmar(texto) { return window.confirm(texto); }

/* ---------------- CLIENTES ---------------- */
const etiquetaCliente = c => `${c.nombre}${c.nif ? ' · ' + c.nif : ''} · ${c.codigo}`;
const clientePorEtiqueta = s => { const m = String(s).match(/(CL-\d+)\s*$/); return m ? datos.clientes.find(c => c.codigo === m[1]) : datos.clientes.find(c => c.nombre === may(s)); };
const contratosDe = cid => datos.contratos.filter(c => c.clienteId === cid);
function formCliente(cli, alCrear, inicial) {
  const nuevo = !cli; cli = cli || Object.assign({}, inicial || {});
  formulario(nuevo ? 'Nuevo cliente' : 'Editar cliente ' + cli.codigo, [
    { tipo: 'sep', l: 'Datos personales / fiscales' },
    { k: 'nombre', l: 'Nombre y apellidos o razón social', req: true, col: 4 },
    { k: 'nif', l: 'NIF / NIE / CIF', col: 2 },
    { k: 'dir', l: 'Dirección', col: 6 },
    { k: 'cp', l: 'C.P.', col: 1 }, { k: 'pob', l: 'Población', col: 3 }, { k: 'prov', l: 'Provincia', col: 2 },
    { k: 'tel', l: 'Teléfono', col: 3 }, { k: 'tel2', l: 'Teléfono 2', col: 3 },
    { k: 'email', l: 'Email (para enviarle contrato y facturas)', col: 4 }, { k: 'clave', l: 'Clave de acceso al centro', col: 2 },
    { tipo: 'sep', l: 'Forma de pago y datos bancarios' },
    { k: 'formaPago', l: 'Forma de pago habitual', tipo: 'select', ops: Object.entries(FORMAS).map(([a, b]) => [a, b.txt]), col: 6, ayuda: 'Se propone al crear sus contratos. Efectivo → serie D (facturación general) · Transferencia → serie F (facturación general) · Domiciliación → serie F (facturación SEPA).' },
    { k: 'iban', l: 'IBAN', col: 3, ph: 'ES00 0000 0000 0000 0000 0000' }, { k: 'bic', l: 'BIC (opcional)', col: 1 },
    { k: 'mandato', l: 'Ref. mandato SEPA', col: 2, ayuda: 'Si se deja vacío se usa el código de cliente.' },
    { tipo: 'sep', l: 'Otros' },
    { k: 'publi', l: 'Acepta felicitaciones y promociones por WhatsApp', tipo: 'select', ops: [['si', 'Sí'], ['no', 'No (ha pedido la baja)']], col: 3 },
    { k: 'obs', l: 'Observaciones', tipo: 'textarea', col: 6 }
  ], cli, (o, err) => {
    o.nombre = may(o.nombre); o.nif = may(o.nif).replace(/[\s-]/g, ''); o.email = o.email.trim().toLowerCase();
    if (o.email && !emailValido(o.email)) return err('El email no parece correcto.'), false; o.iban = limpiaIban(o.iban); o.bic = may(o.bic);
    if (o.iban && !ibanValido(o.iban)) return err('El IBAN no es correcto (dígitos de control erróneos).'), false;
    const dup = o.nif && datos.clientes.find(x => x.nif === o.nif && x.id !== cli.id);
    if (dup && !confirmar(`Ya existe un cliente con el NIF ${o.nif} (${dup.nombre}). ¿Guardar igualmente?`)) return false;
    if (nuevo) { o.id = nuevoId('c'); o.codigo = sigCodigo('CL-', datos.clientes, 'codigo'); o.alta = hoyISO(); datos.clientes.push(o); }
    else Object.assign(cli, o);
    cambios(); if (alCrear) alCrear(nuevo ? o : cli);
  });
}
function fichaCliente(id) {
  const c = cliente(id); if (!c) return;
  const cons = contratosDe(id).sort((a, b) => (b.inicio || '').localeCompare(a.inicio || ''));
  const facs = datos.facturas.filter(f => f.clienteId === id).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.codigo.localeCompare(a.codigo));
  const pend = facs.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R');
  const html = `<div class="nota" style="margin-top:0">${esc(c.codigo)} · NIF: ${esc(c.nif || '—')} · Tel.: ${esc([c.tel, c.tel2].filter(Boolean).join(' / ') || '—')} · ${esc(c.email || '')}${c.clave ? ' · Clave de acceso: <b>' + esc(c.clave) + '</b>' : ''}<br>
    ${esc([c.dir, c.cp, c.pob, c.prov].filter(Boolean).join(', '))}${c.iban ? '<br>IBAN: ' + esc(ibanBonito(c.iban)) : ''}${c.obs ? '<br><i>' + esc(c.obs) + '</i>' : ''}</div>
    <div class="sep" style="margin-top:10px">Contratos</div>
    <table>${cons.map(k => `<tr class="${vigenteOFuturo(k) ? '' : 'gris'}"><td>${esc(k.codigo)}</td><td>${esc(centroNom(k.centro))} · <b>${etqU(k.centro, k.trastero)}</b></td><td>${FORMAS[k.forma].corto}</td><td class="num">${euros(importes(k.forma, k.tarifa).total)}/mes</td><td>${fmtF(k.inicio)}${k.fin ? ' → ' + fmtF(k.fin) : ''}</td></tr>`).join('') || '<tr><td>Sin contratos</td></tr>'}</table>
    <div class="sep" style="margin-top:10px">Facturas (pendiente: ${euros(pend.reduce((s, f) => s + f.total, 0))})</div>
    <div style="max-height:240px;overflow:auto"><table>${facs.slice(0, 60).map(f => `<tr class="${f.anulada ? 'gris' : ''}"><td>${esc(f.codigo)}</td><td>${fmtF(f.fecha)}</td><td>${esc(f.trastero)} · ${mesNom(f.mes)} ${f.anio}</td><td class="num">${euros(f.total)}</td><td>${estadoFac(f)}</td></tr>`).join('') || '<tr><td>Sin facturas</td></tr>'}</table></div>`;
  const m = formulario('Ficha de cliente: ' + c.nombre, [{ tipo: 'html', html }], {}, () => true, { textoGuardar: 'Cerrar', extraBotones: '<button class="btn sec" data-r="editar">Editar datos</button>' });
  m.f.querySelector('[data-r="cancelar"]').remove();
  m.f.querySelector('[data-r="editar"]').onclick = () => { m.cerrar(); formCliente(c); };
}
/* ---------------- CLIENTES DUPLICADOS (mismo DNI/NIF) ---------------- */
const nifNorm = x => String(x || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const numCod = c => parseInt(String(c.codigo || '').replace(/\D/g, ''), 10) || 0;
function gruposDuplicados() {
  const g = {}; datos.clientes.forEach(c => { const k = nifNorm(c.nif); if (k.length >= 5) (g[k] = g[k] || []).push(c); });
  return Object.values(g).filter(a => a.length > 1).map(a => a.sort((x, y) => numCod(x) - numCod(y)));
}
function unirClientes(keep, dup) {
  ['nombre', 'nif', 'dir', 'cp', 'pob', 'prov', 'tel', 'tel2', 'email', 'iban', 'bic', 'clave', 'alta'].forEach(f => { if (!keep[f] && dup[f]) keep[f] = dup[f]; });
  if (dup.obs && dup.obs !== keep.obs) keep.obs = (keep.obs ? keep.obs + '\n' : '') + dup.obs;
  datos.contratos.forEach(k => { if (k.clienteId === dup.id) k.clienteId = keep.id; });
  datos.facturas.forEach(f => { if (f.clienteId === dup.id) f.clienteId = keep.id; });
  (datos.espera || []).forEach(x => { if (x.clienteId === dup.id) x.clienteId = keep.id; });
  try { (waDatos().envios || []).forEach(x => { if (x.clienteId === dup.id) x.clienteId = keep.id; }); } catch (e) { }
  datos.clientes = datos.clientes.filter(c => c !== dup);
}
function revisarDuplicados() {
  const gs = gruposDuplicados();
  const fila = c => { const ks = datos.contratos.filter(k => k.clienteId === c.id); return `<tr><td>${esc(c.codigo)}</td><td><b>${esc(c.nombre)}</b></td><td>${esc(c.nif)}</td><td>${esc(c.tel || '')}</td><td>${ks.map(k => etqU(k.centro, k.trastero) + (k.fin ? ' (baja)' : '')).join(', ') || '—'}</td><td class="num">${datos.facturas.filter(f => f.clienteId === c.id).length}</td></tr>`; };
  const html = gs.length ? `<div class="nota" style="margin-top:0">Clientes con el <b>mismo DNI/NIF</b>. Al unirlos, se queda la ficha con el código más bajo; se le pasan los contratos, facturas y datos que le falten de la otra, y la otra se borra. Las facturas ya emitidas no cambian.</div>`
    + gs.map((a, i) => `<table class="tabla" style="margin:10px 0 4px"><tr><th>Código</th><th>Cliente</th><th>NIF</th><th>Teléfono</th><th>Trasteros</th><th class="num">Facturas</th></tr>${a.map(fila).join('')}</table><div style="text-align:right"><button class="btn peq" data-unir="${i}">Unir en ${esc(a[0].codigo)}</button></div>`).join('')
    + (gs.length > 1 ? `<div style="text-align:right;margin-top:12px"><button class="btn" data-unir="todos">Unir todos (${gs.length})</button></div>` : '')
    : '<div class="nota" style="margin-top:0">No hay clientes repetidos con el mismo DNI/NIF en este centro. 👍</div>';
  formulario('Clientes duplicados', [{ tipo: 'html', html: `<div id="dupLista">${html}</div>`, col: 6 }], {}, () => true, { textoGuardar: 'Cerrar' });
  const lista = document.getElementById('dupLista');
  lista.onclick = e => { const b = e.target.closest('[data-unir]'); if (!b) return;
    const sel = b.dataset.unir === 'todos' ? gs : [gs[Number(b.dataset.unir)]];
    const txt = sel.map(a => `${a[0].nombre}: ${a.map(c => c.codigo).join(' + ')} → ${a[0].codigo}`).join('\n');
    if (!confirmar(`¿Unir estos clientes?\n\n${txt}\n\nLa ficha que se borra pasa todos sus contratos y facturas a la que se queda.`)) return;
    sel.forEach(a => a.slice(1).forEach(d => unirClientes(a[0], d)));
    cambios(); const m = lista.closest('.capa'); if (m) m.remove(); if (typeof avisoFlotante === 'function') avisoFlotante(`Unidos ${sel.length} cliente(s) duplicado(s).`); revisarDuplicados(); };
}
function refrescarClientes() {
  const q = $('cliBuscar').value.trim().toLowerCase(), fil = $('cliFiltro').value;
  let l = datos.clientes.map(c => ({ c, act: contratosDe(c.id).filter(k => vigenteOFuturo(k)) }));
  if (fil === 'act') l = l.filter(x => x.act.length); if (fil === 'sin') l = l.filter(x => !x.act.length);
  if (q) l = l.filter(({ c }) => [c.nombre, c.nif, c.tel, c.tel2, c.codigo, c.email].join(' ').toLowerCase().includes(q));
  l.sort((a, b) => a.c.nombre.localeCompare(b.c.nombre));
  const nSup = l.length; l = filtrarOrdenarLista(LISTA_CLI, l);
  $('cliCuenta').innerHTML = `${l.length} clientes` + (l.length !== nSup ? ` · <i>filtrado por columnas (${nSup} sin esos filtros)</i>` : '');
  pintarLista(LISTA_CLI, l.map(({ c, act }) =>
    `<tr><td>${esc(c.codigo)}</td><td><b>${esc(c.nombre)}</b></td><td>${esc(c.nif)}</td><td>${esc(c.tel)}</td>
     <td>${esc(trasterosTxt(act))}</td><td>${pagosTxt(act)}</td>
     <td class="acc"><button class="btn sec peq" data-a="ficha" data-id="${c.id}">Ficha</button> <button class="btn sec peq" data-a="editar" data-id="${c.id}">Editar</button> <button class="btn sec peq" data-a="contrato" data-id="${c.id}">+ Contrato</button>${contratosDe(c.id).length ? '' : ` <button class="btn peligro peq" data-a="borrar" data-id="${c.id}">Borrar</button>`}</td></tr>`).join(''), 'Ningún cliente cumple los filtros.');
}

/* ---------------- TRASTEROS ---------------- */
function refrescarTrasteros() {
  const cid = $('traCentro').value, c = centro(cid), fil = $('traFiltro').value; if (!c) return;
  const filas = c.trasteros.map(t => ({ t, k: contratoDeTrastero(cid, t.num) }));
  const ocu = filas.filter(x => x.k).length;
  $('traResumen').innerHTML = `<div class="tarjeta"><span>Trasteros</span><b>${filas.length}</b></div><div class="tarjeta"><span>Alquilados</span><b>${ocu}</b> (${filas.length ? Math.round(ocu * 100 / filas.length) : 0} %)</div><div class="tarjeta"><span>Libres</span><b>${filas.length - ocu}</b></div>`;
  const conPlano = pintarPlano('planoTrasteros'); $('traMapa').classList.toggle('oculto', conPlano); $('traLeyendaTira').classList.toggle('oculto', conPlano);
  $('traMapa').innerHTML = filas.map(({ t, k }) => `<div class="${k ? 'ocu' : ''}" title="${k ? esc((cliente(k.clienteId) || {}).nombre) : 'Libre'}">${esc(t.num)}</div>`).join('');
  const vis = filas.filter(x => !fil || (fil === 'libre' ? !x.k : x.k));
  $('tablaTrasteros').innerHTML = '<tr><th>Nº</th><th>m²</th><th class="num">Tarifa (sin IVA)</th><th class="num">Con IVA (SEPA)</th><th>Estado</th><th>Cliente</th><th class="num">Contrato</th><th></th></tr>' + vis.map(({ t, k }) =>
    `<tr><td><b>${etqU(cid, t.num)}</b></td><td>${esc(t.m2)}</td><td class="num">${t.tarifa !== '' ? euros(t.tarifa) : '—'}</td><td class="num">${t.tarifa !== '' ? euros(r2(t.tarifa * (1 + datos.iva / 100))) : ''}</td>
     <td>${k ? '<span class="etq F">Alquilado</span>' : '<span class="etq D">Libre</span>'}</td><td>${k ? esc((cliente(k.clienteId) || {}).nombre) : ''}</td><td class="num">${k ? euros(importes(k.forma, k.tarifa).total) + ' · ' + FORMAS[k.forma].corto : ''}</td>
     <td class="acc"><button class="btn sec peq" data-a="editar" data-n="${esc(t.num)}">Editar</button>${k ? '' : ` <button class="btn sec peq" data-a="alquilar" data-n="${esc(t.num)}">Alquilar</button>`}${!k && !datos.contratos.some(x => x.centro === cid && x.trastero === t.num) ? ` <button class="btn peligro peq" data-a="borrar" data-n="${esc(t.num)}">Eliminar</button>` : ''}</td></tr>`).join('');
}
function formTrastero(cid, t) {
  const nuevo = !t;
  formulario(nuevo ? 'Nueva unidad en ' + centroNom(cid) : `${tipoUnidad(cid, t.num) === 'plaza' ? 'Plaza' : 'Trastero'} ${t.num} (${centroNom(cid)})`, [
    { k: 'num', l: 'Número', req: true, col: 2, ro: !nuevo }, { k: 'm2', l: 'Superficie (m²)', col: 2 }, { k: 'tarifa', l: 'Tarifa mensual sin IVA (€)', tipo: 'number', col: 2 },
    { k: 'obs', l: 'Observaciones', col: 6 }
  ], t || {}, (o, err) => {
    o.num = may(o.num); const tar = o.tarifa === '' ? '' : num(o.tarifa);
    if (tar !== '' && !(tar >= 0)) return err('Tarifa no válida.'), false;
    const c = centro(cid);
    if (nuevo) { if (c.trasteros.some(x => x.num === o.num)) return err('Ya existe ese número.'), false; c.trasteros.push({ num: o.num, m2: o.m2, tarifa: tar, obs: o.obs }); }
    else Object.assign(t, { m2: o.m2, tarifa: tar, obs: o.obs });
    cambios();
  });
}

/* ---------------- CONTRATOS ---------------- */
function formContrato(k, pre = {}) {
  const nuevo = !k; k = k || {};
  const tieneFact = !nuevo && datos.facturas.some(f => f.contratoId === k.id);
  const v = nuevo ? Object.assign({ forma: 'EF', inicio: hoyISO(), firma: hoyISO(), centro: datos.centros[0].id }, pre) : Object.assign({}, k, { cliente: etiquetaCliente(cliente(k.clienteId) || { nombre: '?', codigo: '' }) });
  if (nuevo && pre.clienteId) { v.cliente = etiquetaCliente(cliente(pre.clienteId)); v.forma = cliente(pre.clienteId).formaPago || 'EF'; }
  const campos = [
    { k: 'cliente', l: 'Cliente (escriba para buscar)', tipo: 'datalist', ops: datos.clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map(etiquetaCliente), req: true, col: 5, ro: tieneFact },
    { tipo: 'html', col: 1, html: '<label>&nbsp;</label><button class="btn sec" style="width:100%" data-r="nuevocli">+ Nuevo</button>' },
    { k: 'centro', l: 'Centro', tipo: 'select', ops: datos.centros.map(c => [c.id, c.nombre]), col: 2 },
    { k: 'trastero', l: UL(), tipo: 'select', ops: [], col: 2 },
    { k: 'firma', l: 'Fecha de firma del contrato', tipo: 'date', req: true, col: 2, ayuda: 'Se usa como fecha del mandato en las remesas SEPA.' },
    { k: 'inicio', l: 'Fecha de inicio', tipo: 'date', req: true, col: 2 },
    { k: 'forma', l: 'Forma de pago', tipo: 'select', ops: Object.entries(FORMAS).map(([a, b]) => [a, b.txt + ' → serie ' + b.serie]), col: 3, ayuda: 'Determina la serie y si va a facturación SEPA o general.' },
    { k: 'tarifa', l: 'Tarifa mensual sin IVA (€)', tipo: 'number', req: true, col: 3 },
    { tipo: 'html', col: 6, html: '<div id="fm_calc" class="nota" style="margin:0"></div>' },
    { k: 'obs', l: 'Observaciones', tipo: 'textarea', col: 6 }
  ];
  const m = formulario(nuevo ? 'Nuevo contrato' : 'Contrato ' + k.codigo, campos, v, (o, err) => {
    const cli = clientePorEtiqueta(o.cliente); if (!cli) return err('Seleccione un cliente de la lista o créelo con «+ Nuevo».'), false;
    const tar = num(o.tarifa); if (!(tar > 0)) return err('Indique una tarifa válida.'), false;
    if (!o.trastero) return err('No hay trasteros libres en ese centro.'), false;
    if (o.forma === 'SEPA' && !ibanValido(cli.iban)) { if (!confirmar('El cliente no tiene un IBAN válido y la forma de pago es domiciliación SEPA. No podrá incluirse en remesas hasta que se complete. ¿Continuar?')) return false; }
    const choca = datos.contratos.find(x => x.id !== k.id && x.centro === o.centro && x.trastero === o.trastero && (!x.fin || x.fin >= o.inicio) && (!k.fin || x.inicio <= k.fin));
    if (choca) return err(`El trastero ${o.trastero} está ocupado por el contrato ${choca.codigo} en esas fechas.`), false;
    if (o.firma > o.inicio && !confirmar('La fecha de firma es posterior a la de inicio. ¿Es correcto?')) return false;
    const reg = { clienteId: cli.id, centro: o.centro, trastero: o.trastero, firma: o.firma, inicio: o.inicio, forma: o.forma, tarifa: r2(tar), obs: o.obs };
    if (nuevo) { reg.id = nuevoId('k'); reg.codigo = sigCodigo('C-', datos.contratos, 'codigo'); reg.fin = ''; datos.contratos.push(reg); }
    else { if (tieneFact) { delete reg.clienteId; delete reg.centro; delete reg.trastero; } Object.assign(k, reg); }
    const tr = centro(o.centro).trasteros.find(t => t.num === o.trastero); if (tr && tr.tarifa === '') tr.tarifa = r2(tar);
    cambios();
    mensaje('msgCon', nuevo ? `Contrato ${reg.codigo} creado.` : 'Contrato modificado.');
    if (nuevo) { const mi = Number(reg.inicio.slice(5, 7)) - 1, ai = Number(reg.inicio.slice(0, 4)), p = prorrateo(reg, mi, ai);
      setTimeout(() => facturarContrato(reg, true), 50); }
  }, {
    alAbrir: (f) => {
      const selC = f.querySelector('#fm_centro'), selT = f.querySelector('#fm_trastero'), tar = f.querySelector('#fm_tarifa'), forma = f.querySelector('#fm_forma'), calc = f.querySelector('#fm_calc');
      const pintaT = (keep) => {
        const c = centro(selC.value);
        const libres = c.trasteros.filter(t => (!nuevo && k.centro === c.id && k.trastero === t.num) || !datos.contratos.some(x => x.id !== k.id && x.centro === c.id && x.trastero === t.num && vigenteOFuturo(x)));
        selT.innerHTML = libres.map(t => `<option value="${esc(t.num)}">${esc(t.num)}${t.m2 ? ' · ' + esc(t.m2) + ' m²' : ''}${t.tarifa !== '' ? ' · ' + euros(t.tarifa) : ''}</option>`).join('') || '<option value="">— Completo —</option>';
        if (keep) selT.value = keep;
      };
      const pintaCalc = () => { const t = num(tar.value); if (!(t > 0)) { calc.textContent = ''; return; } const i = importes(forma.value, t);
        calc.innerHTML = FORMAS[forma.value].serie === 'D' ? `Serie <b>D</b> · ${PROC_TXT[FORMAS[forma.value].proc]}: tarifa ${euros(i.tarifa)} − descuento pago efectivo ${euros(i.descuento)} = base ${euros(i.base)} + IVA ${euros(i.cuota)} → <b>paga ${euros(i.total)} al mes</b>.`
          : `Serie <b>F</b> · ${PROC_TXT[FORMAS[forma.value].proc]} (${FORMAS[forma.value].txt}): base ${euros(i.base)} + IVA ${datos.iva} % ${euros(i.cuota)} → <b>paga ${euros(i.total)} al mes</b>.`; };
      const tarifaDeTr = () => { const t = centro(selC.value).trasteros.find(x => x.num === selT.value); if (t && t.tarifa !== '' && (nuevo || !tar.value)) { tar.value = t.tarifa; pintaCalc(); } };
      const inCli = f.querySelector('#fm_cliente'); inCli.addEventListener('change', () => { const c = clientePorEtiqueta(inCli.value); if (c && c.formaPago && nuevo) { forma.value = c.formaPago; pintaCalc(); } });
      selC.onchange = () => { pintaT(); tarifaDeTr(); }; selT.onchange = tarifaDeTr; tar.oninput = pintaCalc; forma.onchange = pintaCalc;
      pintaT(v.trastero); if (nuevo && !v.tarifa) tarifaDeTr(); pintaCalc();
      if (tieneFact) { selC.disabled = selT.disabled = true; f.querySelector('#fm_cliente').readOnly = true; }
      f.querySelector('[data-r="nuevocli"]').onclick = () => formCliente(null, c => { const i = f.querySelector('#fm_cliente'); i.value = etiquetaCliente(c); if (c.formaPago) { forma.value = c.formaPago; pintaCalc(); } const dl = f.querySelector('#dl_cliente'); dl.insertAdjacentHTML('beforeend', `<option value="${esc(etiquetaCliente(c))}">`); });
    }
  });
}
function bajaContrato(k) {
  formulario(`Baja del contrato ${k.codigo} · ${centroNom(k.centro)} ${k.trastero}`, [
    { k: 'fin', l: 'Fecha de fin (último día de alquiler)', tipo: 'date', req: true, col: 3 },
    { k: 'motivo', l: 'Motivo / observaciones', col: 6 }
  ], { fin: hoyISO() }, (o, err) => {
    if (o.fin < k.inicio) return err('La fecha de fin es anterior al inicio.'), false;
    k.fin = o.fin; if (o.motivo) k.obs = (k.obs ? k.obs + '\n' : '') + 'Baja ' + fmtF(o.fin) + ': ' + o.motivo;
    cambios(); mensaje('msgCon', `Baja registrada. El trastero ${k.trastero} queda libre a partir del ${fmtF(o.fin)}.`);
  }, { textoGuardar: 'Dar de baja' });
}
function refrescarContratos() {
  const cid = $('conCentro').value, est = $('conEstado').value, tipo = $('conTipo').value, q = $('conBuscar').value.trim().toLowerCase();
  let l = datos.contratos.filter(k => (!cid || k.centro === cid) && (!tipo || k.forma === tipo) && (est === '' || (est === 'vig' ? vigenteOFuturo(k) : !vigenteOFuturo(k))));
  if (q) l = l.filter(k => [k.codigo, k.trastero, (cliente(k.clienteId) || {}).nombre].join(' ').toLowerCase().includes(q));
  const numK = k => parseInt(String(k.codigo || '').replace(/\D/g, ''), 10) || 0;
  l.sort((a, b) => (b.inicio || '').localeCompare(a.inicio || '') || numK(b) - numK(a));
  const nSup = l.length; l = filtrarOrdenarLista(LISTA_CON, l);
  const tot = l.filter(k => vigenteOFuturo(k)).reduce((s, k) => s + importes(k.forma, k.tarifa).total, 0);
  $('conCuenta').innerHTML = `${l.length} contratos · importe mensual de los vigentes: ${euros(tot)}` + (l.length !== nSup ? ` · <i>filtrado por columnas (${nSup} sin esos filtros)</i>` : '');
  pintarLista(LISTA_CON, l.map(k => {
    const c = cliente(k.clienteId) || {}, i = importes(k.forma, k.tarifa), vig = vigenteOFuturo(k);
    return `<tr class="${vig ? '' : 'gris'}"><td>${esc(k.codigo)}</td><td>${esc(centroNom(k.centro))}</td><td><b>${etqU(k.centro, k.trastero)}</b></td><td><a href="#" data-a="ficha" data-id="${c.id}">${esc(c.nombre)}</a></td>
      <td><span class="etq ${FORMAS[k.forma].serie}">${FORMAS[k.forma].serie}</span> ${FORMAS[k.forma].corto}</td><td class="num">${euros(i.tarifa)}</td><td class="num"><b>${euros(i.total)}</b></td><td>${fmtF(k.firma)}</td><td>${fmtF(k.inicio)}</td><td>${fmtF(k.fin)}</td>
      <td class="acc">${k.contratoEnviado ? `<span class="etq cob" title="Enviado a ${esc(k.contratoEnviado.email)}">Enviado ${fmtF(k.contratoEnviado.fecha).slice(0, 5)}</span> ` : ''}${k.firmaCliente ? `<span class="etq cob" title="Firmado por el cliente el ${fmtF(k.firmaCliente.fecha.slice(0, 10))}">Firmado</span> ` : ''}<button class="btn ${k.firmaCliente ? 'sec' : 'ok'} peq" data-a="firmar" data-id="${k.id}">${k.firmaCliente ? 'Volver a firmar' : 'Firmar contrato'}</button> <button class="btn sec peq" data-a="pdf" data-id="${k.id}">Contrato PDF</button> <button class="btn sec peq" data-a="email" data-id="${k.id}">Enviar por email</button> <button class="btn sec peq" data-a="editar" data-id="${k.id}">Editar</button>${vig ? ` <button class="btn ok peq" data-a="adelanto" data-id="${k.id}" title="El cliente paga ahora uno o varios meses siguientes">Facturar por adelantado</button> <button class="btn sec peq" data-a="facturar" data-id="${k.id}">${!datos.facturas.some(f => f.contratoId === k.id && f.serie !== 'R' && !f.anulada) && k.inicio >= iso(new Date().getFullYear(), new Date().getMonth() - 1, 1) ? 'Facturar alta' : 'Facturar mes'}</button> <button class="btn peligro peq" data-a="baja" data-id="${k.id}">Baja</button>` : ''}</td></tr>`;
  }).join(''), 'Ningún contrato cumple los filtros.');
}

/* ---------------- FACTURACIÓN ---------------- */
// Una factura cubre su mes/año y, si es un pago adelantado de varios meses importado del programa anterior, los de «periodos»
const cubreMes = (f, mes, anio) => (f.mes === mes && f.anio === anio) || (f.periodos && f.periodos.some(p => p.mes === mes && p.anio === anio));
const facturaVigenteDe = (kid, mes, anio) => datos.facturas.find(f => f.contratoId === kid && cubreMes(f, mes, anio) && f.serie !== 'R' && !f.anulada);
function facturablesMes(mes, anio, cid, tipo) {
  const ini = iso(anio, mes, 1), fin = iso(anio, mes, ultimoDia(anio, mes));
  return datos.contratos.filter(k => (!cid || k.centro === cid) && (!tipo || FORMAS[k.forma].proc === tipo) && k.inicio <= ini && (!k.fin || k.fin >= ini) && !facturaVigenteDe(k.id, mes, anio)).sort((a, b) => FORMAS[a.forma].serie.localeCompare(FORMAS[b.forma].serie) || cmpCT(a, b));
}
function ultimaFechaSerie(serie, anio) { return datos.facturas.filter(f => f.serie === serie && f.anioNum === anio).reduce((m, f) => f.fecha > m ? f.fecha : m, ''); }
function comprobarFecha(series, fecha) {
  const a = Number(fecha.slice(0, 4));
  for (const s of series) { const u = ultimaFechaSerie(s, a); if (u && fecha < u) return `La serie ${s} ya tiene facturas con fecha ${fmtF(u)}. Por correlatividad, la nueva fecha no puede ser anterior.`; }
  return '';
}
function siguienteNumero(serie, anio) { const key = serie + '-' + anio; datos.contadores[key] = (datos.contadores[key] || 0) + 1; return { n: datos.contadores[key], codigo: `${serie}-${anio}-${pad(datos.contadores[key], 4)}` }; }
// Prorrateo del primer mes: si el contrato empieza a mitad del mes, se factura solo desde el día de alta
function prorrateo(k, mes, anio) {
  const d1 = iso(anio, mes, 1), dl = ultimoDia(anio, mes), fin = iso(anio, mes, dl);
  if (!(k.inicio > d1 && k.inicio <= fin)) return null;
  const dias = dl - Number(k.inicio.slice(8, 10)) + 1;
  return { dias, diasMes: dl, desde: k.inicio, hasta: fin, tarifa: r2(k.tarifa * dias / dl) };
}
const tarifaMes = (k, mes, anio) => { const p = prorrateo(k, mes, anio); return p ? p.tarifa : k.tarifa; };
// Importe total del mes de un contrato: el de su factura si ya está emitida; si no, el calculado (con prorrateo)
function totalMes(k, mes, anio) { const f = facturaVigenteDe(k.id, mes, anio); return f ? f.total : importes(k.forma, k.tarifa).total; }
const txtProrr = p => ` (del ${fmtF(p.desde).slice(0, 5)} al ${fmtF(p.hasta).slice(0, 5)}: ${p.dias} de ${p.diasMes} días)`;
function crearFactura(k, mes, anio, fecha, tarifaOtra) {
  const c = cliente(k.clienteId), serie = FORMAS[k.forma].serie, a = Number(fecha.slice(0, 4));
  const p = prorrateo(k, mes, anio), tarUsada = tarifaOtra != null ? tarifaOtra : k.tarifa;
  const i = importes(k.forma, tarUsada), nn = siguienteNumero(serie, a);
  const f = { id: nuevoId('f'), serie, anioNum: a, numero: nn.n, codigo: nn.codigo, fecha, mes, anio, contratoId: k.id, clienteId: c.id, centro: k.centro, trastero: k.trastero, forma: k.forma,
    cli: { nombre: c.nombre, nif: c.nif, dir: c.dir, cp: c.cp, pob: c.pob, prov: c.prov, iban: c.iban, codigo: c.codigo },
    concepto: `Alquiler ${nomUnidad(k.centro, k.trastero)} nº ${k.trastero} (${centroNom(k.centro)}) · ${mesNom(mes)} ${anio}${p && Math.abs(tarUsada - p.tarifa) < 0.005 ? txtProrr(p) : ''}`,
    ivaPct: datos.iva, tarifa: i.tarifa, descuento: i.descuento, base: i.base, cuota: i.cuota, total: i.total, cobrada: false, fechaCobro: '', medio: '', remesa: '', anulada: false, emitida: new Date().toISOString() };
  datos.facturas.push(f); return f;
}
function refrescarGeneracion() {
  if ($('adCliDL')) refrescarAdelanto();
  const mes = Number($('genMes').value), anio = Number($('genAnio').value), l = facturablesMes(mes, anio, $('genCentro').value, $('genTipo').value);
  const tot = s => l.filter(k => (s === 'SEPA' || s === 'TR' ? false : true) && FORMAS[k.forma].serie === s).reduce((a, k) => { const i = importes(k.forma, k.tarifa); a.n++; a.base += i.base; a.cuota += i.cuota; a.total += i.total; return a; }, { n: 0, base: 0, cuota: 0, total: 0 });
  const grupo = fn => l.filter(fn).reduce((a, k) => { const i = importes(k.forma, k.tarifa); a.n++; a.base += i.base; a.cuota += i.cuota; a.total += i.total; return a; }, { n: 0, base: 0, cuota: 0, total: 0 });
  const tarj = (t, g) => `<div class="tarjeta"><span>${t}</span><b>${g.n}</b> facturas<span>Base ${euros(g.base)} · IVA ${euros(g.cuota)} · Total ${euros(g.total)}</span></div>`;
  $('genResumen').innerHTML = tarj('Facturación general · Serie D (efectivo)', grupo(k => k.forma === 'EF')) + tarj('Facturación general · Serie F (transferencia)', grupo(k => k.forma === 'TR')) + tarj('Facturación SEPA · Serie F (domiciliación)', grupo(k => k.forma === 'SEPA'));
  { const ad = datos.facturas.filter(f => f.adelantada && !f.anulada && cubreMes(f, mes, anio) && (!$('genCentro').value || f.centro === $('genCentro').value));
    if (ad.length) $('genResumen').innerHTML += `<div class="tarjeta" style="border-color:#9fd6b0;background:#eef9f1"><span>Ya pagados por adelantado (no se vuelven a facturar)</span><b>${ad.length}</b> ${ad.length === 1 ? 'contrato' : 'contratos'}<span>${ad.slice(0, 10).map(f => esc(f.trastero)).join(', ')}${ad.length > 10 ? '…' : ''} · ${euros(ad.reduce((a, f) => a + f.total, 0))}</span></div>`; }
  $('btnGenerar').disabled = !l.length;
  const ini = iso(anio, mes, 1), fin = iso(anio, mes, ultimoDia(anio, mes));
  const altasSin = datos.contratos.filter(k => k.inicio > ini && k.inicio <= fin && !facturaVigenteDe(k.id, mes, anio) && (!$('genCentro').value || k.centro === $('genCentro').value));
  $('genAvisoAltas').innerHTML = altasSin.length ? `Atención: ${altasSin.length} contrato(s) dados de alta a mitad de ${mesNom(mes)} sin factura de alta (${altasSin.map(k => esc(k.trastero)).join(', ')}). No entran en la facturación mensual de este mes: emítales la factura desde Contratos → «Facturar alta».` : '';
  $('genAvisoAltas').classList.toggle('oculto', !altasSin.length);
  $('tablaGenPrevia').innerHTML = '<tr><th>Serie</th><th>Centro</th><th>' + UL() + '</th><th>Cliente</th><th>Forma de pago</th><th class="num">Base</th><th class="num">IVA</th><th class="num">Total</th></tr>' + l.map(k => { const i = importes(k.forma, k.tarifa), p = null;
    return `<tr><td><span class="etq ${FORMAS[k.forma].serie}">${FORMAS[k.forma].serie}</span></td><td>${esc(centroNom(k.centro))}</td><td>${etqU(k.centro, k.trastero)}</td><td>${esc((cliente(k.clienteId) || {}).nombre)}${p ? ` <span class="etq pend">Prorrateo ${p.dias}/${p.diasMes} días</span>` : ''}</td><td>${FORMAS[k.forma].corto}</td><td class="num">${euros(i.base)}</td><td class="num">${euros(i.cuota)}</td><td class="num">${euros(i.total)}</td></tr>`; }).join('');
}
function facturarContrato(k, esAlta) {
  const h = new Date(); const fechaDef = (m, a) => { const d1 = iso(a, m, 1); return k.inicio > d1 && k.inicio <= iso(a, m, ultimoDia(a, m)) ? k.inicio : d1; };
  const mi = Number(k.inicio.slice(5, 7)) - 1, ai = Number(k.inicio.slice(0, 4));
  // Alta reciente (este mes o posterior) sin facturar → su mes de inicio; si no, el próximo mes a facturar
  const altaReciente = ai * 12 + mi >= h.getFullYear() * 12 + h.getMonth() && !facturaVigenteDe(k.id, mi, ai);
  const def = altaReciente ? { mes: mi, anio: ai } : mesAFacturar();
  formulario(`${esAlta ? 'Factura de alta' : 'Facturar'} · contrato ${k.codigo} · ${centroNom(k.centro)} ${k.trastero}`, [
    { k: 'mes', l: 'Mes', tipo: 'select', ops: MESES.map((m, i) => [i, mesNom(i)]), col: 2 }, { k: 'anio', l: 'Año', tipo: 'number', col: 1 },
    { k: 'fecha', l: 'Fecha de factura', tipo: 'date', col: 2 },
    { k: 'tarifa', l: 'Importe sin IVA (tarifa)', tipo: 'number', col: 1 },
    { tipo: 'html', col: 6, html: '<div id="fm_prorr" class="nota" style="margin:0"></div>' }
  ], { mes: def.mes, anio: def.anio, fecha: esAlta ? hoyISO() : fechaDef(def.mes, def.anio), tarifa: tarifaMes(k, def.mes, def.anio) }, (o, err) => {
    const mes = Number(o.mes), anio = Number(o.anio), t = num(o.tarifa);
    if (!(t > 0)) return err('Tarifa no válida.'), false;
    const ya = facturaVigenteDe(k.id, mes, anio); if (ya) return err(`Este contrato ya tiene la factura ${ya.codigo} de ${mesNom(mes)} ${anio}.`), false;
    const e = comprobarFecha([FORMAS[k.forma].serie], o.fecha); if (e) return err(e), false;
    const f = crearFactura(k, mes, anio, o.fecha, t); cambios();
    const cli = cliente(k.clienteId) || {};
    if (esAlta) setTimeout(async () => { const firmado = confirmar('¿Firmar ahora el contrato? (el cliente firma con el dedo en la pantalla)') && await firmarContrato(k);
      if (firmado) refrescarTodo();
      if (emailValido(cli.email) && confirmar(`${firmado ? 'Contrato firmado.\n\n' : ''}¿Enviar ahora el contrato por email a ${cli.email}?`)) enviarContrato(k, 'msgCon'); }, 400);
    if (k.forma === 'EF') { if (confirmar(`Factura ${f.codigo} emitida por ${euros(f.total)} (efectivo).\n\n¿Imprimir ahora el justificante de pago?`)) { imprimirHTML(htmlHojaRecibo(datosRecibo(k, f.total, mes, anio), mes, anio, o.fecha, { firma: true, corte: false })); anotarJustificante(k, mes, anio, o.fecha, f.total, 'factura'); cambios(); } }
    else { if (confirmar(`Factura ${f.codigo} emitida por ${euros(f.total)}. ¿Imprimirla ahora?`)) imprimirFacturas([f]);
      if (k.forma === 'SEPA' && confirmar(`¿Generar ahora el fichero SEPA de este recibo (${euros(f.total)}) para enviarlo al banco?\n\nSi no, podrá hacerlo después desde «Remesas SEPA» o con el botón «Fichero SEPA» de la factura.`)) setTimeout(() => sepaSuelto(f, 'msgCon'), 50); }
  }, { textoGuardar: esAlta ? 'Emitir factura de alta' : 'Emitir factura', alAbrir: (f) => { const sm = f.querySelector('#fm_mes'), sa = f.querySelector('#fm_anio'), sf = f.querySelector('#fm_fecha'), st = f.querySelector('#fm_tarifa'), sp = f.querySelector('#fm_prorr');
      const info = () => { const m = Number(sm.value), a = Number(sa.value), p = prorrateo(k, m, a), t = num(st.value), i = t > 0 ? importes(k.forma, t) : null;
        sp.innerHTML = (p ? `<b>Prorrateo del primer mes:</b> alta el ${fmtF(p.desde)} → ${p.dias} de ${p.diasMes} días · ${euros(k.tarifa)} × ${p.dias}/${p.diasMes} = <b>${euros(p.tarifa)}</b> sin IVA. ` : `Mes completo: tarifa del contrato ${euros(k.tarifa)} sin IVA. `)
          + (i ? `Serie <b>${FORMAS[k.forma].serie}</b> (${FORMAS[k.forma].txt}) · base ${euros(i.base)} + IVA ${euros(i.cuota)} = <b>total ${euros(i.total)}</b>.` : '') + ' Desde el mes siguiente entra en la facturación mensual (día 1).'; };
      const upd = () => { const m = Number(sm.value), a = Number(sa.value); if (!esAlta) sf.value = fechaDef(m, a); st.value = tarifaMes(k, m, a); info(); };
      sm.onchange = upd; sa.onchange = upd; st.oninput = info; info(); } });
}

/* ---------------- PAGO ADELANTADO DE VARIOS MESES ---------------- */
// Emite (y cobra) las facturas de los meses que el cliente paga por adelantado. Cada mes queda con su factura,
// así la facturación mensual del día 1 ya no lo vuelve a facturar.
const sumaMes = (m, a, n) => { const t = a * 12 + m + n; return { mes: ((t % 12) + 12) % 12, anio: Math.floor(t / 12) }; };
function primerMesSinCobrar(k) {
  const h = new Date(); let { mes, anio } = { mes: h.getMonth(), anio: h.getFullYear() };
  const mi = Number(k.inicio.slice(5, 7)) - 1, ai = Number(k.inicio.slice(0, 4));
  if (ai * 12 + mi > anio * 12 + mes) { mes = mi; anio = ai; }
  for (let i = 0; i < 36; i++) { if (!facturaVigenteDe(k.id, mes, anio)) break; ({ mes, anio } = sumaMes(mes, anio, 1)); }
  return { mes, anio };
}
function mesesAdelanto(k, mes, anio, n) {
  const out = [];
  for (let i = 0; i < n; i++) { const m = sumaMes(mes, anio, i), ini = iso(m.anio, m.mes, 1);
    if (k.fin && k.fin < ini) { out.push(Object.assign(m, { fuera: true })); continue; }
    const f = facturaVigenteDe(k.id, m.mes, m.anio);
    out.push(Object.assign(m, { f, importe: f ? f.total : importes(k.forma, tarifaMes(k, m.mes, m.anio)).total })); }
  return out;
}
const etqContratoAd = k => `${(cliente(k.clienteId) || {}).nombre || ''} · ${nomUnidad(k.centro, k.trastero)} ${k.trastero} · ${FORMAS[k.forma].corto} [${k.codigo}]`;
// Núcleo: emite las facturas que falten y (opcionalmente) las marca cobradas. Devuelve { todas, per, tot } o { err }
function emitirAdelanto(kk, mes, anio, n, fecha, cobrar, medio) {
  const l = mesesAdelanto(kk, mes, anio, n);
  if (l.some(x => x.fuera)) return { err: 'Alguno de los meses es posterior a la baja del contrato.' };
  const nuevos = l.filter(x => !x.f);
  if (!nuevos.length) return { err: 'Esos meses ya tienen su factura emitida. Si alguna está pendiente, cóbrela aparte con «Cobrar».' };
  if (nuevos.length) { const e = comprobarFecha([FORMAS[kk.forma].serie], fecha); if (e) return { err: e }; }
  const emitidas = nuevos.map(x => { const f = crearFactura(kk, x.mes, x.anio, fecha, tarifaMes(kk, x.mes, x.anio)); f.adelantada = true; return f; });
  const todas = [...emitidas].sort((a, b) => a.anio * 12 + a.mes - (b.anio * 12 + b.mes));
  if (cobrar) todas.forEach(f => { f.cobrada = true; f.fechaCobro = fecha; f.medio = medio || FORMAS[f.forma].medio; });
  cambios();
  const tot = todas.reduce((a, f) => a + f.total, 0), per = `${mesNom(todas[0].mes)} ${todas[0].anio}` + (todas.length > 1 ? ` a ${mesNom(todas[todas.length - 1].mes)} ${todas[todas.length - 1].anio}` : '');
  return { todas, tot, per };
}
function ofrecerImprimirAdelanto(kk, r, fecha, cobrado) {
  setTimeout(() => {
    if (kk.forma === 'EF') { if (confirmar(`${r.todas.length} mes(es) ${cobrado ? 'cobrados' : 'facturados'}: ${r.per} · ${euros(r.tot)}.\n\n¿Imprimir ahora los justificantes de pago?`))
      { imprimirHTML(r.todas.map(f => htmlHojaRecibo(datosRecibo(kk, f.total, f.mes, f.anio), f.mes, f.anio, fecha, { firma: true, corte: false })).join('')); r.todas.forEach(f => anotarJustificante(kk, f.mes, f.anio, fecha, f.total, 'adelanto')); cambios(); } }
    else if (confirmar(`${r.todas.length} factura(s) emitidas: ${r.per} · ${euros(r.tot)}.\n\n¿Imprimirlas ahora?`)) imprimirFacturas(r.todas);
  }, 300);
}
const tablaAdelanto = (kk, l) => { const tot = l.filter(x => !x.fuera && !x.f).reduce((a, x) => a + x.importe, 0);
  const pend = datos.facturas.filter(f => f.contratoId === kk.id && !f.cobrada && !f.anulada && f.serie !== 'R').sort((a, b) => a.anio * 12 + a.mes - (b.anio * 12 + b.mes));
  return `<table style="margin-top:4px">${l.map(x => `<tr class="${x.f || x.fuera ? 'gris' : ''}"><td>${mesNom(x.mes)} ${x.anio}</td><td>${x.fuera ? '<span class="etq R">después de la baja: no se incluye</span>' : x.f ? `<span class="etq anul">Ya emitida (${esc(x.f.codigo)}): no se incluye</span>` : '<span class="etq F">Factura nueva por adelantado</span>'}</td><td class="num">${x.f || x.fuera ? '' : euros(x.importe)}</td></tr>`).join('')}</table>
    <div style="margin-top:6px">Serie <b>${FORMAS[kk.forma].serie}</b> (${FORMAS[kk.forma].corto}) · Total adelantado: <b style="font-size:15px">${euros(tot)}</b></div>
    ${pend.length ? `<div class="aviso" style="margin-top:8px">Este cliente tiene ${pend.length === 1 ? 'una factura pendiente ya emitida' : pend.length + ' facturas pendientes ya emitidas'}: ${pend.map(f => `${mesNom(f.mes)} ${f.anio} (${esc(f.codigo)}, ${euros(f.total)})`).join(', ')}. No entra en el adelanto: cóbrela aparte. <button class="btn ok peq" data-cobrarpend="${kk.id}">Cobrar ${pend.length === 1 ? 'la pendiente' : 'las pendientes'}</button></div>` : ''}`; };
function pagoAdelantado(k) {
  const vig = datos.contratos.filter(x => vigenteOFuturo(x)).sort(cmpCT);
  const ini = k ? primerMesSinCobrar(k) : mesAFacturar();
  formulario('Pago adelantado de varios meses', [
    { tipo: 'html', col: 6, html: `<div class="nota" style="margin-top:0">Para clientes que pagan ahora uno o varios meses siguientes. Se emite una factura por cada mes (con fecha de hoy) y se marcan como cobradas. Cuando llegue el día 1, la facturación mensual <b>no volverá a facturar esos meses</b>.</div>` },
    k ? { tipo: 'html', col: 6, html: `<div><label>Contrato</label><b>${esc(etqContratoAd(k))}</b></div>` }
      : { k: 'con', l: 'Contrato (escriba trastero o cliente y elíjalo)', tipo: 'datalist', ops: vig.map(etqContratoAd), req: true, col: 6 },
    { k: 'mes', l: 'Desde el mes', tipo: 'select', ops: MESES.map((m, i) => [i, mesNom(i)]), col: 2 }, { k: 'anio', l: 'Año', tipo: 'number', col: 1 },
    { k: 'n', l: 'Nº de meses', tipo: 'select', ops: Array.from({ length: 12 }, (_, i) => [i + 1, String(i + 1)]), col: 1 },
    { k: 'cobrar', l: 'Cobro', tipo: 'select', ops: [['si', 'Cobrado ahora'], ['no', 'Solo emitir (pendiente)']], col: 2 },
    { k: 'fecha', l: 'Fecha de factura y cobro', tipo: 'date', col: 2 },
    { k: 'medio', l: 'Medio de cobro', tipo: 'select', ops: [['', 'Según la forma de pago del contrato'], ['Efectivo', 'Efectivo'], ['Domiciliación', 'Domiciliación'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta']], col: 2 },
    { tipo: 'html', col: 6, html: '<div id="fm_adel" class="nota" style="margin:0"></div>' }
  ], { mes: ini.mes, anio: ini.anio, n: 2, cobrar: 'si', fecha: hoyISO(), medio: k ? FORMAS[k.forma].medio : '' }, (o, err) => {
    const kk = k || vig.find(x => o.con && o.con.endsWith('[' + x.codigo + ']')); if (!kk) return err('Elija el contrato de la lista.'), false;
    const r = emitirAdelanto(kk, Number(o.mes), Number(o.anio), Number(o.n), o.fecha, o.cobrar === 'si', o.medio); if (r.err) return err(r.err), false;
    mensaje('msgFac', `Pago adelantado de ${kk.trastero}: ${r.todas.length} mes(es) (${r.per}) por ${euros(r.tot)}${o.cobrar === 'si' ? ', cobrado' : ''}.`);
    ofrecerImprimirAdelanto(kk, r, o.fecha, o.cobrar === 'si');
  }, { textoGuardar: 'Emitir y cobrar', alAbrir: f => {
    const g = id => f.querySelector('#fm_' + id), kSel = () => k || vig.find(x => g('con') && g('con').value.endsWith('[' + x.codigo + ']'));
    let ultimo = null;
    const info = () => { const kk = kSel(), out = g('adel'); if (!kk) { out.innerHTML = 'Elija primero el contrato.'; return; }
      if (kk !== ultimo && !k) { ultimo = kk; const p = primerMesSinCobrar(kk); g('mes').value = p.mes; g('anio').value = p.anio; }
      out.innerHTML = tablaAdelanto(kk, mesesAdelanto(kk, Number(g('mes').value), Number(g('anio').value), Number(g('n').value)));
      f.querySelector('[data-r=guardar]').textContent = g('cobrar').value === 'si' ? 'Emitir y cobrar' : 'Emitir facturas'; };
    ['mes', 'anio', 'n', 'cobrar'].forEach(i => { g(i).onchange = info; g(i).oninput = info; }); if (g('con')) g('con').oninput = info; info(); } });
}

// Recuadro «Facturar por adelantado» de la pestaña Facturación
const adContrato = () => { const v = $('adCli').value; return datos.contratos.find(x => vigenteOFuturo(x) && v.endsWith('[' + x.codigo + ']')); };
let adUltimo = null;
function refrescarAdelanto() {
  const dl = $('adCliDL'), vig = datos.contratos.filter(x => vigenteOFuturo(x)).sort((a, b) => ((cliente(a.clienteId) || {}).nombre || '').localeCompare((cliente(b.clienteId) || {}).nombre || ''));
  dl.innerHTML = vig.map(k => `<option value="${esc(etqContratoAd(k))}">`).join('');
  pintarAdelanto();
}
function pintarAdelanto() {
  const kk = adContrato(), out = $('adPrevia');
  $('btnAdelanto').disabled = !kk;
  if (!kk) { adUltimo = null; out.innerHTML = $('adCli').value ? 'Elija el cliente de la lista que aparece al escribir.' : 'Escriba el nombre del cliente o el número de trastero y elíjalo de la lista.'; return; }
  if (kk !== adUltimo) { adUltimo = kk; const p = primerMesSinCobrar(kk); $('adMes').value = p.mes; $('adAnio').value = p.anio; }
  out.innerHTML = tablaAdelanto(kk, mesesAdelanto(kk, Number($('adMes').value), Number($('adAnio').value), Number($('adN').value)));
  $('btnAdelanto').textContent = $('adCobrar').checked ? 'Facturar y marcar como cobradas' : 'Facturar (quedan pendientes)';
}
// Lleva al recuadro «Facturar por adelantado» (pestaña Facturación y cobros), con el contrato ya elegido si se indica
// Facturación: muestra solo el apartado elegido (Facturas y cobros / Facturar por adelantado / Generar facturas del mes)
function verSubFac(id) {
  document.querySelectorAll('#tab-facturacion .subfac').forEach(b => b.classList.toggle('oculto', b.id !== id));
  document.querySelectorAll('#tab-facturacion .pestFac [data-sub]').forEach(b => b.classList.toggle('activa', b.dataset.sub === id));
  window.scrollTo(0, 0);
}
// Ajustes: muestra solo el apartado elegido
function verSubAj(id) {
  document.querySelectorAll('#tab-ajustes .subaj').forEach(b => b.classList.toggle('oculto', b.id !== id));
  document.querySelectorAll('#tab-ajustes .pestAj [data-subaj]').forEach(b => b.classList.toggle('activa', b.dataset.subaj === id));
  window.scrollTo(0, 0);
}
// Justificantes de pago: del mes / individual
function verSubRec(id) {
  document.querySelectorAll('#tab-recibos .subrec').forEach(b => b.classList.toggle('oculto', b.id !== id));
  document.querySelectorAll('#tab-recibos .pestRec [data-subrec]').forEach(b => b.classList.toggle('activa', b.dataset.subrec === id));
  window.scrollTo(0, 0);
}
function irAdelanto(k) {
  document.querySelector('#menu button[data-tab="facturacion"]').click();
  setTimeout(() => { $('adCli').value = k ? etqContratoAd(k) : ''; adUltimo = null; pintarAdelanto(); verSubFac('bloqueAdelanto'); $(k ? 'adN' : 'adCli').focus(); }, 60);
}
function emitirAdelantoPanel() {
  const kk = adContrato(); if (!kk) return mensaje('msgAd', 'Elija el cliente de la lista.', false);
  const fecha = $('adFecha').value || hoyISO(), cobrar = $('adCobrar').checked;
  const r = emitirAdelanto(kk, Number($('adMes').value), Number($('adAnio').value), Number($('adN').value), fecha, cobrar, '');
  if (r.err) return mensaje('msgAd', r.err, false);
  mensaje('msgAd', `${(cliente(kk.clienteId) || {}).nombre} · ${kk.trastero}: ${r.todas.length} mes(es) (${r.per}) por ${euros(r.tot)}${cobrar ? ' — cobrado' + (kk.forma === 'EF' ? ' y anotado en la caja' : '') : ''}.`);
  ofrecerImprimirAdelanto(kk, r, fecha, cobrar);
  $('adCli').value = ''; adUltimo = null; pintarAdelanto();
}

/* ---------------- FACTURAS Y COBROS ---------------- */
function estadoFac(f) {
  if (f.serie === 'R') return '<span class="etq R">Rectificativa</span>';
  if (f.anulada) return `<span class="etq anul">Anulada (${esc(f.anuladaPor)})</span>`;
  if (f.cobrada) return `<span class="etq cob">Cobrada ${fmtF(f.fechaCobro)}</span>${f.adelantada ? ' <span class="etq F" title="Pagada por adelantado">Adelantada</span>' : ''}${f.historica ? ' <span class="etq anul" title="Factura del programa anterior (Trastertool)">Trastertool</span>' : ''}`;
  return `<span class="etq pend">Pendiente</span>${f.historica ? ' <span class="etq anul" title="Factura del programa anterior (Trastertool)">Trastertool</span>' : ''}${f.devuelta ? ` <span class="etq R" title="${esc(f.devuelta.motivo || '')}">Devuelto ${fmtF(f.devuelta.fecha)}</span>` : ''}${f.remesa ? ' <span class="etq F">En remesa (sin enviar)</span>' : ''}${f.enviada ? ' <span class="etq F" title="' + esc(f.enviada.email) + '">Enviada</span>' : ''}`;
}
function facturasFiltradas() { return filtrarOrdenarFac(facturasFiltroSuperior()); }
function facturasFiltroSuperior() {
  const mes = $('facMes').value, anio = Number($('facAnio').value), s = $('facSerie').value, cid = $('facCentro').value, cob = $('facCobro').value, q = $('facBuscar').value.trim().toLowerCase();
  return datos.facturas.filter(f => (mes === '' || f.mes === Number(mes)) && (!anio || f.anio === anio) && (!s || f.serie === s) && (!cid || f.centro === cid)
    && (!cob || (cob === 'pend' ? (!f.cobrada && !f.anulada && f.serie !== 'R') : f.cobrada))
    && (!q || [f.codigo, f.cli.nombre, f.trastero, f.cli.nif].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.emitida || '').localeCompare(a.emitida || '') || b.anioNum - a.anioNum || b.numero - a.numero || a.serie.localeCompare(b.serie));
}

/* Cabecera de la lista de facturas: ordenar por columna y filtrar escribiendo en cada columna */
const normTxt = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const sinEtiquetas = h => String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const COLS_FAC = [
  { k: 'cod', t: 'Factura', v: f => f.codigo, o: f => f.codigo },
  { k: 'fecha', t: 'Fecha', v: f => fmtF(f.fecha), o: f => f.fecha },
  { k: 'cli', t: 'Cliente', v: f => f.cli.nombre, o: f => normTxt(f.cli.nombre) },
  { k: 'nif', t: 'DNI/NIF', v: f => f.cli.nif, o: f => normTxt(f.cli.nif) },
  { k: 'tr', t: () => 'Centro · ' + UL(), v: f => centroNom(f.centro) + ' ' + f.trastero, o: f => f.centro + ' ' + f.trastero },
  { k: 'per', t: 'Periodo', v: f => mesNom(f.mes) + ' ' + f.anio, o: f => f.anio * 12 + f.mes },
  { k: 'pago', t: 'Pago', v: f => FORMAS[f.forma] ? FORMAS[f.forma].corto : '', o: f => FORMAS[f.forma] ? FORMAS[f.forma].corto : '' },
  { k: 'base', t: 'Base', n: 1, v: f => f.base, o: f => f.base },
  { k: 'iva', t: 'IVA', n: 1, v: f => f.cuota, o: f => f.cuota },
  { k: 'total', t: 'Total', n: 1, v: f => f.total, o: f => f.total },
  { k: 'est', t: 'Estado', v: f => sinEtiquetas(estadoFac(f)), o: f => sinEtiquetas(estadoFac(f)) }
];
let facOrden = { k: '', dir: 1 }; const facFiltros = {};
function cabeceraFacturas() {
  return `<thead data-ul="${esc(UL())}"><tr><th></th>${COLS_FAC.map(c => `<th class="ordenable${c.n ? ' num' : ''}" data-ord="${c.k}" title="Pulse para ordenar">${esc(typeof c.t === 'function' ? c.t() : c.t)} <span class="flecha"></span></th>`).join('')}<th></th></tr>
    <tr class="filtros"><th></th>${COLS_FAC.map(c => `<th><input data-fil="${c.k}" value="${esc(facFiltros[c.k] || '')}" title="${c.n ? 'Escriba un importe o use >, <, = (ej.: >50)' : 'Escriba para filtrar'}" autocomplete="off"></th>`).join('')}<th><button class="btn sec peq" id="facLimpiarFil" title="Quitar filtros y orden">✕</button></th></tr></thead>`;
}
function pintarOrdenFac() {
  $('tablaFacturas').querySelectorAll('th[data-ord]').forEach(th => { const on = th.dataset.ord === facOrden.k; th.classList.toggle('activo', on); th.querySelector('.flecha').textContent = on ? (facOrden.dir > 0 ? '▲' : '▼') : '⇅'; });
}
function cumpleNum(valor, q) {
  const m = q.replace(/\s/g, '').match(/^(>=|<=|>|<|=)?(-?[\d.,]+)$/); if (!m) return normTxt(euros(valor)).includes(q);
  const x = Number(m[2].replace(/\./g, '').replace(',', '.')); if (isNaN(x)) return true;
  return m[1] === '>' ? valor > x : m[1] === '<' ? valor < x : m[1] === '>=' ? valor >= x : m[1] === '<=' ? valor <= x : m[1] === '=' ? Math.abs(valor - x) < 0.005 : normTxt(euros(valor)).includes(normTxt(m[2]));
}
function filtrarOrdenarFac(l) {
  const act = COLS_FAC.filter(c => (facFiltros[c.k] || '').trim());
  let r = act.length ? l.filter(f => act.every(c => { const q = normTxt(facFiltros[c.k].trim()); return c.n ? cumpleNum(c.v(f), q) : normTxt(c.v(f)).includes(q); })) : l;
  const c = COLS_FAC.find(x => x.k === facOrden.k);
  if (c) r = r.slice().sort((a, b) => { const x = c.o(a), y = c.o(b); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true })) * facOrden.dir; });
  return r;
}

/* La misma cabecera para otras listas (clientes, contratos): ordenar y filtrar por cada columna */
const listaCol = (tabla, refrescar, cols) => ({ tabla, refrescar, cols, orden: { k: '', dir: 1 }, filtros: {} });
const LISTA_CLI = listaCol('tablaClientes', () => refrescarClientes(), [
  { k: 'cod', t: 'Código', v: x => x.c.codigo },
  { k: 'cli', t: 'Cliente', v: x => x.c.nombre, o: x => normTxt(x.c.nombre) },
  { k: 'nif', t: 'DNI/NIF', v: x => x.c.nif, o: x => normTxt(x.c.nif) },
  { k: 'tel', t: 'Teléfono', v: x => (x.c.tel || '') + ' ' + String(x.c.tel || '').replace(/\s/g, ''), o: x => String(x.c.tel || '').replace(/\s/g, '') },
  { k: 'tr', t: () => (hayPlazas() ? 'Trasteros / plazas' : 'Trasteros') + ' vigentes', v: x => trasterosTxt(x.act) },
  { k: 'pago', t: 'Pago', v: x => pagosTxt(x.act) }
]);
const LISTA_CON = listaCol('tablaContratos', () => refrescarContratos(), [
  { k: 'cod', t: 'Contrato', v: k => k.codigo },
  { k: 'centro', t: 'Centro', v: k => centroNom(k.centro) },
  { k: 'tr', t: () => UL(), v: k => sinEtiquetas(etqU(k.centro, k.trastero)), o: k => k.trastero },
  { k: 'cli', t: 'Cliente', v: k => (cliente(k.clienteId) || {}).nombre, o: k => normTxt((cliente(k.clienteId) || {}).nombre) },
  { k: 'pago', t: 'Forma de pago', v: k => FORMAS[k.forma].serie + ' ' + FORMAS[k.forma].corto },
  { k: 'tarifa', t: 'Tarifa', n: 1, v: k => importes(k.forma, k.tarifa).tarifa },
  { k: 'total', t: 'Paga/mes', n: 1, v: k => importes(k.forma, k.tarifa).total },
  { k: 'firma', t: 'Firma', v: k => fmtF(k.firma), o: k => k.firma },
  { k: 'inicio', t: 'Inicio', v: k => fmtF(k.inicio), o: k => k.inicio },
  { k: 'fin', t: 'Fin', v: k => fmtF(k.fin), o: k => k.fin }
]);
const trasterosTxt = act => act.map(k => centroNom(k.centro) + ' ' + k.trastero).join(', ');
const pagosTxt = act => [...new Set(act.map(k => FORMAS[k.forma].corto))].join(', ');
function filtrarOrdenarLista(L, l) {
  const act = L.cols.filter(c => (L.filtros[c.k] || '').trim());
  let r = act.length ? l.filter(x => act.every(c => { const q = normTxt(L.filtros[c.k].trim()); return c.n ? cumpleNum(c.v(x), q) : normTxt(c.v(x)).includes(q); })) : l;
  const c = L.cols.find(x => x.k === L.orden.k), val = c && (c.o || c.v), vacio = x => x == null || x === '';
  if (c) r = r.slice().sort((a, b) => { const x = val(a), y = val(b);
    if (vacio(x) || vacio(y)) return vacio(x) - vacio(y); // los vacíos, siempre al final
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true })) * L.orden.dir; });
  return r;
}
// Pinta las filas sin rehacer la cabecera, para no perder el cursor al escribir en un filtro
function pintarLista(L, filas, vacio) {
  const t = $(L.tabla), tit = L.cols.map(c => typeof c.t === 'function' ? c.t() : c.t), cab = t.querySelector('thead');
  if (!cab || cab.dataset.tit !== tit.join('|')) t.innerHTML = `<thead data-tit="${esc(tit.join('|'))}"><tr>${L.cols.map((c, i) => `<th class="ordenable${c.n ? ' num' : ''}" data-ord="${c.k}" title="Pulse para ordenar">${esc(tit[i])} <span class="flecha"></span></th>`).join('')}<th></th></tr>
    <tr class="filtros">${L.cols.map(c => `<th><input data-fil="${c.k}" value="${esc(L.filtros[c.k] || '')}" title="${c.n ? 'Escriba un importe o use &gt;, &lt;, = (ej.: &gt;50)' : 'Escriba para filtrar'}" autocomplete="off"></th>`).join('')}<th><button class="btn sec peq" data-limpiar title="Quitar filtros y orden">✕</button></th></tr></thead><tbody></tbody>`;
  t.querySelectorAll('th[data-ord]').forEach(th => { const on = th.dataset.ord === L.orden.k; th.classList.toggle('activo', on); th.querySelector('.flecha').textContent = on ? (L.orden.dir > 0 ? '▲' : '▼') : '⇅'; });
  t.querySelector('tbody').innerHTML = filas || `<tr><td colspan="${L.cols.length + 1}" style="text-align:center;color:#667;padding:18px">${vacio}</td></tr>`;
}
function limpiarLista(L) { L.filtros = {}; L.orden = { k: '', dir: 1 }; $(L.tabla).querySelectorAll('[data-fil]').forEach(i => i.value = ''); }
function activarLista(L) {
  const t = $(L.tabla); let espera;
  t.addEventListener('input', e => { const i = e.target.closest('[data-fil]'); if (!i) return; L.filtros[i.dataset.fil] = i.value; clearTimeout(espera); espera = setTimeout(L.refrescar, 180); });
  t.addEventListener('click', e => {
    if (e.target.closest('[data-limpiar]')) { limpiarLista(L); return L.refrescar(); }
    const th = e.target.closest('th[data-ord]'); if (!th) return; const k = th.dataset.ord;
    if (L.orden.k !== k) L.orden = { k, dir: 1 }; else if (L.orden.dir > 0) L.orden = { k, dir: -1 }; else L.orden = { k: '', dir: 1 };
    L.refrescar(); });
}
function refrescarFacturas() {
  const l = facturasFiltradas();
  const sum = (arr) => arr.reduce((a, f) => (a.base += f.base, a.cuota += f.cuota, a.total += f.total, a), { base: 0, cuota: 0, total: 0 });
  const t = sum(l.filter(f => !f.anulada || f.serie === 'R')), p = sum(l.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R'));
  $('facTotales').innerHTML = `${l.length} facturas · Base ${euros(t.base)} · IVA ${euros(t.cuota)} · <b>Total ${euros(t.total)}</b> · Pendiente de cobro: <b>${euros(p.total)}</b>`;
  $('facTodas').checked = false;
  const cab = $('tablaFacturas').querySelector('thead');
  if (!cab || cab.dataset.ul !== UL()) $('tablaFacturas').innerHTML = cabeceraFacturas() + '<tbody></tbody>';
  pintarOrdenFac();
  const lv = l, nSup = facturasFiltroSuperior().length;
  if (lv.length !== nSup) $('facTotales').innerHTML += ` · <i>filtrado por columnas (${nSup} sin esos filtros)</i>`;
  $('tablaFacturas').querySelector('tbody').innerHTML = (lv.length ? lv.map(f =>
    `<tr class="${f.anulada ? 'gris' : ''}"><td><input type="checkbox" class="selFac" value="${f.id}"></td><td style="white-space:nowrap"><b>${esc(f.codigo)}</b></td><td>${fmtF(f.fecha)}</td><td>${esc(f.cli.nombre)}</td><td style="white-space:nowrap">${esc(f.cli.nif || '')}</td><td>${esc(centroNom(f.centro))} · ${etqU(f.centro, f.trastero)}</td><td>${mesNom(f.mes)} ${f.anio}</td><td>${FORMAS[f.forma] ? FORMAS[f.forma].corto : ''}</td>
     <td class="num">${euros(f.base)}</td><td class="num">${euros(f.cuota)}</td><td class="num"><b>${euros(f.total)}</b></td><td>${estadoFac(f)}</td>
     <td class="acc"><button class="btn sec peq" data-a="imprimir" data-id="${f.id}">Imprimir</button>${pendienteSepa(f) ? ` <button class="btn sec peq" data-a="sepa" data-id="${f.id}">Fichero SEPA</button>` : ''}${f.serie !== 'R' && !f.anulada ? (f.cobrada ? ` <button class="btn sec peq" data-a="descobrar" data-id="${f.id}">Deshacer cobro</button>` : ` <button class="btn ok peq" data-a="cobrar" data-id="${f.id}">Cobrar</button>`) + ` <button class="btn peligro peq" data-a="rectificar" data-id="${f.id}">Anular</button>` : ''}${puedeCorregirImporte(f) ? ` <button class="btn sec peq" data-a="corregir" data-id="${f.id}" title="Factura importada de Trastertool con el importe mal">Corregir importe</button>` : ''}${puedeDeshacerRect(f) ? ` <button class="btn sec peq" data-a="deshacerRect" data-id="${f.id}" title="Borra esta rectificativa (la última de la serie) y vuelve a activar la factura anulada">Deshacer anulación</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="13" style="text-align:center;color:#667;padding:18px">Ninguna factura cumple los filtros.</td></tr>');
}
const seleccionadas = () => [...document.querySelectorAll('.selFac:checked')].map(x => datos.facturas.find(f => f.id === x.value)).filter(Boolean);
function cobrar(lista) {
  lista = lista.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R');
  if (!lista.length) return mensaje('msgFac', 'No hay facturas pendientes seleccionadas.', false);
  const total = lista.reduce((s, f) => s + f.total, 0);
  const formas = [...new Set(lista.map(f => FORMAS[f.forma].medio))];
  formulario(`Registrar cobro de ${lista.length} factura(s) · ${euros(total)}`, [
    { k: 'fecha', l: 'Fecha de cobro', tipo: 'date', req: true, col: 2 },
    { k: 'medio', l: 'Medio de cobro (así quedará registrado; solo el efectivo entra en la caja)', tipo: 'select', ops: [...(formas.length === 1 ? [] : [['', 'Según la forma de pago de cada factura (' + formas.join(' / ') + ')']]), ['Efectivo', 'Efectivo'], ['Domiciliación', 'Domiciliación'], ['Transferencia', 'Transferencia'], ['Tarjeta', 'Tarjeta']], col: 6 }
  ], { fecha: hoyISO(), medio: formas.length === 1 ? formas[0] : '' }, (o) => {
    const det = lista.length === 1 ? `la factura ${lista[0].codigo} de ${lista[0].cli.nombre} (${euros(lista[0].total)})` : `estas ${lista.length} facturas (${euros(total)})`;
    const medTxt = o.medio ? `en ${o.medio.toUpperCase()}` : 'según la forma de pago de cada factura (' + formas.join(' / ') + ')';
    if (!confirmar(`¿Se marca como pagada ${det}, cobrada ${medTxt}${o.medio === 'Efectivo' ? ' (entra en la caja)' : o.medio ? ' (no entra en la caja)' : ''}?\n\nPulse «Aceptar» para marcarla como pagada o «Cancelar» para no hacer nada.`)) return false;
    const efec = lista.filter(f => (o.medio || FORMAS[f.forma].medio) === 'Efectivo');
    lista.forEach(f => { f.cobrada = true; f.fechaCobro = o.fecha; f.medio = o.medio || FORMAS[f.forma].medio; });
    cambios(); mensaje('msgFac', `${lista.length} factura(s) marcadas como cobradas.`);
  }, { textoGuardar: 'Registrar cobro' });
}
// Correcciones de administrador (facturas importadas de Trastertool y rectificativas recién emitidas por error)
const esAdminApp = () => typeof soyAdmin === 'undefined' || !nubeActiva() || soyAdmin;
function puedeCorregirImporte(f) { return esAdminApp() && f.historica && f.serie !== 'R' && !f.anulada; }
function puedeDeshacerRect(f) { return esAdminApp() && f.serie === 'R' && f.rectificaA && (datos.contadores[f.serie + '-' + f.anioNum] || 0) === f.numero; }
function corregirImporte(f) {
  const k = contrato(f.contratoId), prop = k ? tarifaMes(k, f.mes, f.anio) : f.total;
  formulario(`Corregir el importe de ${f.codigo}`, [
    { tipo: 'html', html: `<div class="nota" style="margin-top:0">Factura importada de Trastertool: ${esc(f.cli.nombre)} · ${esc(etqU(f.centro, f.trastero))} · ${mesNom(f.mes)} ${f.anio}.<br>Importe actual: <b>${euros(f.total)}</b> (base ${euros(f.base)} + IVA ${euros(f.cuota)}). Escriba el <b>total</b> correcto; la base, el IVA${FORMAS[f.forma].serie === 'D' ? ' y el descuento por pago en efectivo' : ''} se recalculan solos.</div>` },
    { k: 'total', l: 'Total correcto (€)', tipo: 'number', req: true, col: 2 }
  ], { total: prop }, (o, err) => {
    const t = Number(String(o.total).replace(',', '.')); if (!(t > 0)) return err('Escriba un importe mayor que cero.'), false;
    const im = importes(f.forma, t, f.ivaPct);
    if (!confirmar(`¿Cambiar el importe de ${f.codigo} de ${euros(f.total)} a ${euros(im.total)}?`)) return false;
    Object.assign(f, im); f.corregida = (f.corregida ? f.corregida + ' · ' : '') + `Importe corregido el ${fmtF(hoyISO())}`;
    cambios(); mensaje('msgFac', `Factura ${f.codigo} corregida: ${euros(im.total)}.`);
  }, { textoGuardar: 'Corregir importe' });
}
function deshacerRectificativa(r) {
  const f = datos.facturas.find(x => x.codigo === r.rectificaA);
  if (!confirmar(`Se va a BORRAR la rectificativa ${r.codigo} y la factura ${r.rectificaA} volverá a quedar activa.\n\nHágalo solo si la rectificativa se emitió por error y no se ha entregado al cliente ni se ha declarado.\n\n¿Continuar?`)) return;
  datos.facturas = datos.facturas.filter(x => x.id !== r.id);
  datos.contadores[r.serie + '-' + r.anioNum] = r.numero - 1;
  if (f) { f.anulada = false; delete f.anuladaPor; }
  cambios(); mensaje('msgFac', `Rectificativa ${r.codigo} borrada. ${r.rectificaA} vuelve a estar activa.`);
}
function rectificar(f) {
  formulario(`Anular la factura ${f.codigo} mediante factura rectificativa`, [
    { tipo: 'html', html: `<div class="nota" style="margin-top:0">Se emitirá una factura rectificativa de la serie <b>R</b> por <b>−${euros(f.total)}</b> que anula la ${esc(f.codigo)} (${esc(f.cli.nombre)}, ${mesNom(f.mes)} ${f.anio}). Después podrá volver a facturar ese mes al contrato con los datos correctos.</div>` },
    { k: 'fecha', l: 'Fecha de la rectificativa', tipo: 'date', req: true, col: 2 },
    { k: 'motivo', l: 'Motivo', req: true, col: 4, ph: 'Ej.: error en el importe / baja anterior al periodo' }
  ], { fecha: hoyISO() }, (o, err) => {
    if (o.fecha < f.fecha) return err('La rectificativa no puede tener fecha anterior a la factura que rectifica.'), false;
    const e = comprobarFecha(['R'], o.fecha); if (e) return err(e), false;
    const a = Number(o.fecha.slice(0, 4)), nn = siguienteNumero('R', a);
    const r = Object.assign({}, f, { id: nuevoId('f'), serie: 'R', anioNum: a, numero: nn.n, codigo: nn.codigo, fecha: o.fecha, rectificaA: f.codigo, motivo: o.motivo,
      tarifa: -f.tarifa, descuento: -f.descuento, base: -f.base, cuota: -f.cuota, total: -f.total, cobrada: false, fechaCobro: '', medio: '', remesa: '', anulada: false, emitida: new Date().toISOString() });
    datos.facturas.push(r); f.anulada = true; f.anuladaPor = r.codigo;
    cambios(); mensaje('msgFac', `Emitida la rectificativa ${r.codigo}. La factura ${f.codigo} queda anulada.`);
    if (confirmar('¿Imprimir la factura rectificativa?')) imprimirFacturas([r]);
  }, { textoGuardar: 'Emitir rectificativa' });
}

/* ---------------- IMPRESIÓN ---------------- */
function imprimirHTML(html) {
  $('zonaImpresion').innerHTML = html;
  const imgs = [...$('zonaImpresion').querySelectorAll('img')];
  Promise.all(imgs.map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; }))).then(() => setTimeout(() => window.print(), 60));
}
function htmlFactura(f) {
  const e = datos.empresa, rect = f.serie === 'R', B = FORMAS[f.forma] && FORMAS[f.forma].serie === 'D';
  let fp = '';
  if (!rect) {
    if (FORMAS[f.forma] && FORMAS[f.forma].medio === 'Efectivo') fp = 'Forma de pago: <b>contado (efectivo)</b>.';
    else if (f.forma === 'SEPA') fp = `Forma de pago: <b>recibo domiciliado (adeudo SEPA)</b> en la cuenta ${esc(ibanOculto(f.cli.iban) || '—')}.`;
    else fp = `Forma de pago: <b>transferencia bancaria</b> a la cuenta ${esc(ibanBonito(e.iban) || '—')}, indicando el nº de factura.`;
  }
  const lineas = B || (rect && f.descuento)
    ? `<tr><td>${esc(f.concepto)}</td><td class="num">${euros(f.tarifa)}</td></tr><tr><td>Descuento pago efectivo</td><td class="num">${euros(-f.descuento)}</td></tr>`
    : `<tr><td>${esc(f.concepto)}</td><td class="num">${euros(f.base)}</td></tr>`;
  return `<div class="hoja"><div class="fac">
    <div class="cab"><div class="emisor"><b>${esc(e.nombre)}</b><div>NIF: ${esc(e.nif)}<br>${esc(e.dir)}<br>${esc([e.cp, e.pob].filter(Boolean).join(' '))}${e.prov ? ' (' + esc(e.prov) + ')' : ''}${e.tel ? '<br>Tel. ' + esc(e.tel) : ''}${e.email ? '<br>' + esc(e.email) : ''}</div></div>
      <div class="titf"><h1>${rect ? 'FACTURA RECTIFICATIVA' : 'FACTURA'}</h1><table><tr><td>Nº factura:</td><td><b>${esc(f.codigo)}</b></td></tr><tr><td>Fecha:</td><td><b>${fmtF(f.fecha)}</b></td></tr><tr><td>Serie:</td><td>${f.serie}</td></tr>${rect ? `<tr><td>Rectifica a:</td><td><b>${esc(f.rectificaA)}</b></td></tr>` : ''}<tr><td>Cliente:</td><td>${esc(f.cli.codigo)}</td></tr></table></div></div>
    <div class="cliente"><div class="et">CLIENTE</div><b>${esc(f.cli.nombre)}</b><br>${f.cli.nif ? 'NIF: ' + esc(f.cli.nif) + '<br>' : ''}${esc(f.cli.dir || '')}${f.cli.dir ? '<br>' : ''}${esc([f.cli.cp, f.cli.pob].filter(Boolean).join(' '))}${f.cli.prov ? ' (' + esc(f.cli.prov) + ')' : ''}</div>
    ${rect ? `<p style="margin-top:8mm">Motivo de la rectificación: ${esc(f.motivo)}. Se anula íntegramente la factura ${esc(f.rectificaA)}.</p>` : ''}
    <table class="lin"><tr><th>Concepto</th><th class="num">Importe</th></tr>${lineas}</table>
    <table class="tot"><tr><td>Base imponible</td><td class="num">${euros(f.base)}</td></tr><tr><td>IVA ${String(f.ivaPct).replace('.', ',')} %</td><td class="num">${euros(f.cuota)}</td></tr><tr class="final"><td>TOTAL FACTURA</td><td class="num">${euros(f.total)}</td></tr></table>
    <div class="fpago">${fp}${f.cobrada ? `<br>Pagado el ${fmtF(f.fechaCobro)}.` : ''}</div>
    ${e.pie ? `<div class="pie">${esc(e.pie).replace(/\n/g, '<br>')}</div>` : ''}
  </div></div>`;
}
function imprimirFacturas(l) {
  if (!l.length) return alert('No hay facturas seleccionadas.');
  if (tieneModeloFactura(CENTRO)) { abrirFacturasPDF(l).catch(er => alert('No se pudo generar el PDF: ' + er.message)); return; }
  if (!datos.empresa.nombre || !datos.empresa.nif) { if (!confirmar('Faltan los datos de la empresa (Ajustes). La factura saldrá sin razón social o NIF del emisor. ¿Imprimir igualmente?')) return; }
  imprimirHTML(l.map(htmlFactura).join(''));
}
function imprimirListado(titulo, sub, cab, filas) {
  imprimirHTML(`<div class="listado-imp"><h1>${esc(titulo)}</h1><p>${sub}</p><table><tr>${cab.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${filas.map(f => `<tr>${f.map(v => `<td>${typeof v === 'number' ? euros(v) : esc(v)}</td>`).join('')}</tr>`).join('')}</table></div>`);
}

/* ---------------- JUSTIFICANTES DE PAGO (antes «recibos»; mismo formato que el programa «Recibos Trasteros») ---------------- */
function htmlRecibo(cli, mesIdx, anio, fechaISO, opciones, esCopia) {
  const [y, m, d] = fechaISO.split('-').map(Number);
  const fecha = d + '/' + m + '/' + String(y).slice(-2);
  const anioTxt = String(anio).replace(/^(\d)(\d{3})$/, '$1.$2');
  const L = 3.9 + 0.8, V = 3.9 + 40.9;
  const f1 = 15.5 + 1.2, f2 = 15.5 + 15.2, f3 = 15.5 + 29.2;
  return `<div class="recibo">
    <div class="t titulo">JUSTIFICANTE DE PAGO</div>
    <div class="caja"></div>
    <div class="t" style="left:${L}mm;top:${f1}mm">RECIBIDO DE:</div>
    <div class="t" style="left:${V}mm;top:${f1}mm">${esc(cli.nombre.toUpperCase())}</div>
    <div class="t" style="left:${3.9 + 99.9}mm;top:${f1}mm">LA CANTIDAD DE:</div>
    <div class="t" style="left:${3.9 + 139.4}mm;top:${f1}mm">${euros(cli.importe)}</div>
    <div class="t" style="left:${L}mm;top:${f2}mm">CANTIDAD EN LETRAS:</div>
    <div class="t" style="left:${V}mm;top:${f2}mm">${cantidadLetras(cli.importe)}</div>
    <div class="t" style="left:${L}mm;top:${f3}mm">POR CONCEPTO DE:</div>
    <div class="t" style="left:${V}mm;top:${f3}mm">ALQUILER ${cli.plaza ? 'PLAZA DE APARCAMIENTO' : 'TRASTERO'} Nº ${esc(cli.trastero)}</div>
    <div class="t rojo" style="left:${3.9 + 115.4}mm;top:${f3}mm">MES DE&nbsp;&nbsp;${MESES[mesIdx]} ${anioTxt}</div>
    <div class="t" style="left:31.3mm;top:61mm">FECHA:</div>
    <div class="t" style="left:68.3mm;top:61mm">${fecha}</div>
    ${opciones.firma ? `<img class="firma" src="${FIRMA}">` : ''}
    <div class="t" style="left:58.4mm;top:93mm">RECIBI CONFORME</div>
    ${esCopia ? '<div class="t copia">COPIA</div>' : ''}
  </div>`;
}
function htmlHojaRecibo(cli, mesIdx, anio, fecha, op) {
  return `<div class="hoja">
    <div class="mitad sup">${htmlRecibo(cli, mesIdx, anio, fecha, op, false)}</div>
    <div class="mitad inf">${htmlRecibo(cli, mesIdx, anio, fecha, op, true)}</div>
    ${op.corte ? '<div class="corte"></div>' : ''}
  </div>`;
}
// Datos del recibo a partir del contrato (siempre actualizados: cliente e importe del contrato)
function datosRecibo(k, importe, mes, anio) {
  const c = cliente(k.clienteId) || {};
  return { nombre: c.nombre || '', importe: importe != null ? importe : totalMes(k, mes, anio), trastero: k.trastero, plaza: tipoUnidad(k.centro, k.trastero) === 'plaza' };
}
// Registro de justificantes ya entregados (por contrato y mes), para no repetirlos en la impresión del mes
const claveJ = (mes, anio) => anio + '-' + mes;
function anotarJustificante(k, mes, anio, fecha, importe, origen) {
  if (!k) return; if (!k.justif) k.justif = {};
  const ant = k.justif[claveJ(mes, anio)];
  if (origen === 'mes' && ant && ant.origen !== 'mes') return; // no tapar un individual/adelanto con la impresión del mes
  k.justif[claveJ(mes, anio)] = { fecha, importe: r2(importe), origen, en: new Date().toISOString() };
}
// ¿Ese mes ya se entregó aparte (individual, adelanto o al facturar)? Devuelve el motivo o null
function justificanteAparte(k, mes, anio) {
  const j = (k.justif || {})[claveJ(mes, anio)];
  if (j && j.origen !== 'mes') return { fecha: j.fecha, txt: { individual: 'justificante individual', adelanto: 'pago por adelantado', factura: 'al emitir la factura' }[j.origen] || 'aparte' };
  const ad = datos.facturas.find(f => f.contratoId === k.id && f.adelantada && !f.anulada && cubreMes(f, mes, anio));
  if (ad) return { fecha: ad.fechaCobro || ad.fecha, txt: 'pago por adelantado (' + ad.codigo + ')' };
  return null;
}
// Contratos en efectivo vigentes en el mes (los que llevan recibo)
function contratosRecibo(mes, anio) {
  const ini = iso(anio, mes, 1), fin = iso(anio, mes, ultimoDia(anio, mes));
  return datos.contratos.filter(k => k.forma === 'EF' && k.inicio <= fin && (!k.fin || k.fin >= ini)).sort(cmpCT);
}
const recibosAImprimir = (mes, anio) => contratosRecibo(mes, anio).filter(k => $('recYaEmitidos').checked || !justificanteAparte(k, mes, anio));
function refrescarRecibos() {
  const mes = Number($('recMes').value), anio = Number($('recAnio').value), todos = contratosRecibo(mes, anio), l = recibosAImprimir(mes, anio);
  const aparte = todos.filter(k => justificanteAparte(k, mes, anio));
  const total = l.reduce((s, k) => s + totalMes(k, mes, anio), 0);
  $('infoRecibos').innerHTML = `Se imprimirán <b>${l.length}</b> justificantes de pago (${l.length} folios) · Total: <b>${euros(total)}</b>`
    + (aparte.length ? ` · <b>${aparte.length}</b> ya entregado${aparte.length > 1 ? 's' : ''} aparte ${$('recYaEmitidos').checked ? '(se imprimen también)' : '(no se imprimen)'}` : '');
  $('btnImprimirRec').disabled = !l.length;
  $('tablaRecibos').innerHTML = `<tr><th>${UL()}</th><th>Cliente</th><th>Contrato</th><th class="num">Importe</th><th>Observación</th></tr>` + todos.map(k => { const ap = justificanteAparte(k, mes, anio), fuera = ap && !$('recYaEmitidos').checked;
    const ini = iso(anio, mes, 1), fin = iso(anio, mes, ultimoDia(anio, mes));
    const obs = k.fin && k.fin <= fin ? 'Baja el ' + fmtF(k.fin) : (k.inicio >= ini ? 'Alta el ' + fmtF(k.inicio) : '');
    return `<tr class="${fuera ? 'gris' : ''}"><td><b>${etqU(k.centro, k.trastero)}</b></td><td>${esc((cliente(k.clienteId) || {}).nombre)}</td><td>${esc(k.codigo)}</td><td class="num">${euros(totalMes(k, mes, anio))}</td><td>${ap ? `<span class="etq F" title="No sale en la impresión del mes">Ya entregado ${fmtF(ap.fecha)} · ${esc(ap.txt)}</span> ` : ''}${obs}${(facturaVigenteDe(k.id, mes, anio) || {}).concepto && / días\)$/.test(facturaVigenteDe(k.id, mes, anio).concepto) ? ' · prorrateado' : ''}</td></tr>`; }).join('');
  // justificante individual: contratos en efectivo vigentes o con baja reciente
  const sel = $('indContrato'), prev = sel.value;
  const lk = datos.contratos.filter(k => k.forma === 'EF').sort((a, b) => (vigenteOFuturo(b) - vigenteOFuturo(a)) || cmpCT(a, b));
  sel.innerHTML = lk.map(k => `<option value="${k.id}">${esc(k.trastero)} — ${esc((cliente(k.clienteId) || {}).nombre)}${vigenteOFuturo(k) ? '' : ' (baja ' + fmtF(k.fin) + ')'}</option>`).join('') || '<option value="">— No hay contratos en efectivo —</option>';
  if (prev && lk.some(k => k.id === prev)) sel.value = prev; else importeInd();
}
function importeInd() { const k = contrato($('indContrato').value); $('indImporte').value = k ? totalMes(k, Number($('indMes').value), Number($('indAnio').value)) : ''; avisoInd(); }
function avisoInd() {
  const k = contrato($('indContrato').value), mes = Number($('indMes').value), anio = Number($('indAnio').value), j = k && (k.justif || {})[claveJ(mes, anio)], ap = k && justificanteAparte(k, mes, anio);
  const t = ap ? `Este mes ya se entregó el ${fmtF(ap.fecha)} (${ap.txt}). Si lo imprime de nuevo, será un duplicado.` : j ? `Este mes ya salió en la impresión de justificantes del mes (${fmtF(j.fecha)}).` : '';
  $('indAviso').innerHTML = t; $('indAviso').classList.toggle('oculto', !t);
}


/* ---------------- CAJA (cobros en efectivo, pagos, retiradas y arqueo diario) ---------------- */
const MOV_TIPOS = { pago: 'Pago en efectivo', retirada: 'Retirado de caja', turno: 'Retirado por cambio de turno', ingreso: 'Introducido en caja' };
const cajaD = () => { if (!datos.caja) datos.caja = { inicial: null, movs: [], cierres: {} }; return datos.caja; };
const sumaDiaMov = (f, t) => cajaD().movs.filter(m => m.fecha === f && m.tipo === t).reduce((s, m) => s + m.importe, 0);
const cobrosEfectivoDia = f => datos.facturas.filter(x => x.cobrada && x.medio === 'Efectivo' && x.fechaCobro === f && x.serie !== 'R');
const sumaDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return isoDe(d); };
// Arqueo de un día; la apertura de cada día es el saldo final del anterior (desde la apertura inicial)
function arqueo(f) {
  const c = cajaD(); if (!c.inicial || f < c.inicial.fecha) return null;
  let saldo = c.inicial.importe, dia = c.inicial.fecha, r = null;
  while (true) {
    const cob = cobrosEfectivoDia(dia).reduce((s, x) => s + x.total, 0);
    // Caja simplificada: apertura + cobros en efectivo − pagos en efectivo − retiradas = total esperado (apertura del día siguiente)
    const a = { fecha: dia, apertura: r2(saldo), cobros: r2(cob), pagos: r2(sumaDiaMov(dia, 'pago')), retirado: r2(sumaDiaMov(dia, 'retirada')) };
    a.esperado = r2(a.apertura + a.cobros - a.pagos - a.retirado);
    if (dia === f) return a;
    saldo = a.esperado; dia = sumaDias(dia, 1); r = a;
    if (dia > '2100-01-01') return null;
  }
}
let cajaFecha = '', cajaDiaAbierto = '';
function refrescarCaja() {
  const c = cajaD(); if (!cajaFecha || cajaDiaAbierto !== hoyISO()) { cajaFecha = hoyISO(); cajaDiaAbierto = cajaFecha; } $('cajaFecha').value = cajaFecha; // al cambiar de día, la caja vuelve a hoy
  $('cajaSinApertura').classList.toggle('oculto', !!c.inicial); $('cajaContenido').classList.toggle('oculto', !c.inicial);
  if (!c.inicial) return;
  const a = arqueo(cajaFecha), [y, m, d] = cajaFecha.split('-').map(Number), dt = new Date(y, m - 1, d);
  $('cajaDiaTxt').textContent = dt.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^./, s => s.toUpperCase());
  $('cajaInicialTxt').innerHTML = `Apertura inicial: <b>${euros(c.inicial.importe)}</b> el ${fmtF(c.inicial.fecha)}`;
  if (!a) { $('cajaEstado').textContent = 'Estado: sin datos (anterior a la apertura inicial)'; $('tablaArqueo').innerHTML = ''; $('tablaCobrosCaja').innerHTML = ''; $('tablaMovsCaja').innerHTML = ''; return; }
  const esHoy = cajaFecha === hoyISO();
  $('cajaEstado').innerHTML = cajaFecha > hoyISO() ? 'Estado: día futuro' : esHoy ? 'Estado: <span style="color:#1c7c3c">Abierta</span> <small style="font-size:13px;color:#667;font-weight:normal">(se cierra automáticamente a las 23:59)</small>' : 'Estado: <span style="color:#667">Cerrada automáticamente a las 23:59</span>';
  const fila = (t, v, rojo, neg) => `<tr><td>${t}</td><td class="num" style="${rojo ? 'color:#c00' : ''}">${v == null ? '—' : euros(neg ? -v : v)}</td></tr>`;
  $('tablaArqueo').innerHTML = `<tr><th>Arqueo de caja</th><th class="num">Cantidad</th></tr>` + fila('Apertura', a.apertura) + fila('Total cobros en efectivo', a.cobros)
    + fila('Total pagos en efectivo', a.pagos, a.pagos > 0, true) + fila('Retirada de caja', a.retirado, a.retirado > 0, true)
    + `<tr style="font-weight:bold;font-size:17px"><td>Total esperado${cajaFecha < hoyISO() ? ' <small style="font-weight:normal;color:#667">(apertura del día siguiente)</small>' : ''}</td><td class="num">${euros(a.esperado)}</td></tr>`;
  const cob = cobrosEfectivoDia(cajaFecha);
  $('tablaCobrosCaja').innerHTML = '<tr><th>Factura</th><th>Cliente</th><th>' + UL() + '</th><th>Periodo</th><th class="num">Importe</th></tr>' + (cob.map(f => `<tr><td>${esc(f.codigo)}</td><td>${esc(f.cli.nombre)}</td><td>${etqU(f.centro, f.trastero)}</td><td>${mesNom(f.mes)} ${f.anio}</td><td class="num">${euros(f.total)}</td></tr>`).join('') || '<tr><td colspan="5" class="nota">Sin cobros en efectivo este día.</td></tr>');
  const mv = c.movs.filter(x => x.fecha === cajaFecha && (x.tipo === 'pago' || x.tipo === 'retirada'));
  $('tablaMovsCaja').innerHTML = '<tr><th>Hora</th><th>Tipo</th><th>Concepto</th><th class="num">Importe</th><th></th></tr>' + (mv.map(x => `<tr><td>${esc(x.hora)}</td><td>${MOV_TIPOS[x.tipo]}</td><td>${esc(x.concepto)}</td><td class="num" style="color:${x.tipo === 'ingreso' ? '#1c7c3c' : '#c00'}">${euros(x.tipo === 'ingreso' ? x.importe : -x.importe)}</td><td class="acc"><button class="btn peligro peq" data-a="borrarMov" data-id="${x.id}">Borrar</button></td></tr>`).join('') || '<tr><td colspan="5" class="nota">Sin movimientos este día.</td></tr>');
  ['btnCajaPago', 'btnCajaRetirada'].forEach(i => $(i).disabled = cajaFecha > hoyISO());
}
function movCaja(tipo) {
  formulario(MOV_TIPOS[tipo] + ' · ' + fmtF(cajaFecha), [
    { k: 'importe', l: 'Importe (€)', tipo: 'number', req: true, col: 2 },
    tipo === 'pago' ? { k: 'concepto', l: 'Concepto del pago (elija o escriba)', tipo: 'datalist', req: true, col: 4, ph: 'Ej.: material de oficina',
        ops: [...new Set(['Material de oficina', 'Limpieza', 'Pago a proveedor', 'Reparaciones y mantenimiento', 'Suministros (luz, agua, teléfono)', 'Gastos varios', ...cajaD().movs.filter(x => x.tipo === 'pago' && x.concepto).map(x => x.concepto)])] }
      : { k: 'concepto', l: 'Concepto / observaciones', col: 4, ph: tipo === 'retirada' ? 'Ej.: ingreso en el banco' : '' }
  ], {}, (o, err) => {
    const imp = r2(num(o.importe)); if (!(imp > 0)) return err('Indique un importe válido.'), false;
    if (tipo !== 'ingreso') { const a = arqueo(cajaFecha); if (a && imp > a.esperado + 0.001 && !confirmar(`En caja hay ${euros(a.esperado)} y va a sacar ${euros(imp)}. ¿Continuar?`)) return false; }
    const h = new Date(); cajaD().movs.push({ id: nuevoId('m'), fecha: cajaFecha, hora: `${pad(h.getHours())}:${pad(h.getMinutes())}`, tipo, importe: imp, concepto: o.concepto || '' });
    cambios();
  });
}
function cobrarDesdeCaja() {
  const pend = datos.facturas.filter(f => f.serie === 'D' && !f.cobrada && !f.anulada).sort((a, b) => a.cli.nombre.localeCompare(b.cli.nombre) || a.fecha.localeCompare(b.fecha));
  if (!pend.length) return alert('No hay facturas de pago en efectivo pendientes de cobro.');
  const html = `<input id="fm_busca" placeholder="Buscar cliente, trastero o factura" style="margin-bottom:8px"><div style="max-height:340px;overflow:auto"><table id="fm_lista">${pend.map(f => `<tr data-t="${esc((f.cli.nombre + ' ' + f.trastero + ' ' + f.codigo).toLowerCase())}"><td><input type="checkbox" class="fm_sel" value="${f.id}"></td><td>${esc(f.cli.nombre)}</td><td>${etqU(f.centro, f.trastero)}</td><td>${mesNom(f.mes)} ${f.anio}</td><td>${esc(f.codigo)}</td><td class="num">${euros(f.total)}</td></tr>`).join('')}</table></div><div id="fm_tot" class="nota"></div>`;
  formulario('Cobrar en efectivo · ' + fmtF(cajaFecha), [{ tipo: 'html', html }], {}, (o, err) => {
    const ids = [...document.querySelectorAll('.fm_sel:checked')].map(x => x.value); if (!ids.length) return err('Marque al menos una factura.'), false;
    datos.facturas.filter(f => ids.includes(f.id)).forEach(f => { f.cobrada = true; f.fechaCobro = cajaFecha; f.medio = 'Efectivo'; });
    cambios();
  }, { textoGuardar: 'Cobrar en efectivo', alAbrir: f => {
    const tot = () => { const s = datos.facturas.filter(x => [...f.querySelectorAll('.fm_sel:checked')].some(c => c.value === x.id)); f.querySelector('#fm_tot').innerHTML = `${s.length} factura(s) · <b>${euros(s.reduce((a, x) => a + x.total, 0))}</b>`; };
    f.querySelector('#fm_lista').onchange = tot; tot();
    f.querySelector('#fm_busca').oninput = e => { const q = e.target.value.toLowerCase(); f.querySelectorAll('#fm_lista tr').forEach(tr => tr.style.display = tr.dataset.t.includes(q) ? '' : 'none'); }; } });
}
function cierreCaja() {
  const c = cajaD(), a = arqueo(cajaFecha); if (!a) return;
  formulario('Dinero contado en caja · ' + fmtF(cajaFecha), [
    { tipo: 'html', html: `<div class="nota" style="margin-top:0">Total esperado en caja: <b>${euros(a.esperado)}</b>. Cuente el dinero e indique el total real. No bloquea la caja: se pueden seguir anotando cobros y movimientos. Deje el importe vacío para borrar el recuento.</div>` },
    { k: 'real', l: 'Total real en caja (€)', tipo: 'number', col: 2 }, { k: 'obs', l: 'Observaciones', col: 4 }
  ], { real: a.cerrado ? a.real : a.esperado, obs: a.cerrado ? (c.cierres[cajaFecha].obs || '') : '' }, (o, err) => {
    if (o.real === '') { delete c.cierres[cajaFecha]; cambios(); return; }
    const real = r2(num(o.real)); if (!(real >= 0)) return err('Importe no válido.'), false;
    const h = new Date(); c.cierres[cajaFecha] = { real, hora: `${fmtF(hoyISO())} ${pad(h.getHours())}:${pad(h.getMinutes())}`, obs: o.obs || '' }; cambios();
  }, { textoGuardar: 'Guardar recuento' });
}
function imprimirCaja() {
  const a = arqueo(cajaFecha); if (!a) return;
  const cob = cobrosEfectivoDia(cajaFecha), mv = cajaD().movs.filter(x => x.fecha === cajaFecha && (x.tipo === 'pago' || x.tipo === 'retirada'));
  const filas = [['Apertura', a.apertura], ['Total cobros en efectivo', a.cobros], ['Total pagos en efectivo', -a.pagos], ['Retirada de caja', -a.retirado], ['TOTAL ESPERADO', a.esperado]];
  imprimirHTML(`<div class="listado-imp"><h1>Informe de caja · ${esc(centroNom(CENTRO))}</h1><p>${esc(datos.empresa.nombre || '')} · ${esc($('cajaDiaTxt').textContent)} · ${cajaFecha === hoyISO() ? 'Caja abierta' : 'Cerrada automáticamente a las 23:59'}</p>
    <table style="width:110mm"><tr><th>Arqueo de caja</th><th style="text-align:right">Cantidad</th></tr>${filas.map(([t, v]) => `<tr><td>${t}</td><td style="text-align:right">${typeof v === 'number' ? euros(v) : v}</td></tr>`).join('')}</table>
    <h1 style="margin-top:8mm;font-size:11pt">Cobros en efectivo (${cob.length})</h1><table><tr><th>Factura</th><th>Cliente</th><th>Trastero</th><th>Periodo</th><th style="text-align:right">Importe</th></tr>${cob.map(f => `<tr><td>${esc(f.codigo)}</td><td>${esc(f.cli.nombre)}</td><td>${esc(f.trastero)}</td><td>${mesNom(f.mes)} ${f.anio}</td><td style="text-align:right">${euros(f.total)}</td></tr>`).join('')}</table>
    <h1 style="margin-top:8mm;font-size:11pt">Movimientos de caja (${mv.length})</h1><table><tr><th>Hora</th><th>Tipo</th><th>Concepto</th><th style="text-align:right">Importe</th></tr>${mv.map(x => `<tr><td>${esc(x.hora)}</td><td>${MOV_TIPOS[x.tipo]}</td><td>${esc(x.concepto)}</td><td style="text-align:right">${euros(x.tipo === 'ingreso' ? x.importe : -x.importe)}</td></tr>`).join('')}</table></div>`);
}
function formAperturaInicial() {
  const c = cajaD();
  formulario('Apertura inicial de caja', [
    { tipo: 'html', html: '<div class="nota" style="margin-top:0">Se indica <b>una sola vez</b>: el dinero que hay en la caja el día en que empieza a usarla. A partir de ahí, la apertura de cada día es lo que quedó en caja el día anterior.</div>' },
    { k: 'importe', l: 'Importe inicial (€)', tipo: 'number', req: true, col: 2 }, { k: 'fecha', l: 'Fecha', tipo: 'date', req: true, col: 2 }
  ], c.inicial || { fecha: hoyISO() }, (o, err) => {
    const imp = r2(num(o.importe)); if (!(imp >= 0)) return err('Importe no válido.'), false;
    if (c.inicial && !confirmar('Cambiar la apertura inicial modifica el saldo de todos los días. ¿Continuar?')) return false;
    c.inicial = { importe: imp, fecha: o.fecha }; cambios();
  });
}


/* ---------------- PLANO DEL CENTRO (verde libre / rojo ocupado) ---------------- */
const PLANOS = __PLANOS__;
const unidadDePlano = (cid, etq) => { const c = centro(cid); return c ? c.trasteros.find(t => t.num.replace(/^0+(?=\d)/, '') === String(etq).replace(/^0+(?=\d)/, '')) : null; };
function htmlPlano(cid) {
  const P = PLANOS[cid]; if (!P) return '';
  let libres = 0, ocup = 0, nr = 0;
  const pol = Object.entries(P.u).map(([etq, pts]) => {
    const t = unidadDePlano(cid, etq), k = t ? contratoDeTrastero(cid, t.num) : null, cli = k ? cliente(k.clienteId) || {} : null;
    const est = !t ? 'nr' : k ? 'ocu' : 'lib'; if (est === 'nr') nr++; else if (k) ocup++; else libres++;
    const tit = !t ? `Nº ${etq}: no registrado en la aplicación` : k ? `${t.num} · OCUPADO\n${cli.nombre}\n${FORMAS[k.forma].corto} · ${euros(importes(k.forma, k.tarifa).total)}/mes` : `${t.num} · LIBRE${t.m2 ? ' · ' + t.m2 + ' m²' : ''}${t.tarifa !== '' ? '\nTarifa ' + euros(t.tarifa) + ' sin IVA' : ''}\nClic para alquilar`;
    return `<polygon class="pl-${est}" points="${pts.map(p => p.join(',')).join(' ')}" data-n="${t ? esc(t.num) : ''}" data-cli="${cli ? cli.id || '' : ''}"><title>${esc(tit)}</title></polygon>`; }).join('');
  const lab = P.lab ? Object.entries(P.lab).map(([etq, [x, y, t]]) => `<text class="pl-num" x="${x}" y="${y}" font-size="${t}">${esc(etq)}</text>`).join('') : '';
  return `<div class="plano-ley"><span><i class="pl-lib"></i> Libre (${libres})</span><span><i class="pl-ocu"></i> Ocupado (${ocup})</span>${nr ? `<span><i class="pl-nr"></i> No registrado (${nr})</span>` : ''}${(() => { const c = centro(cid), fuera = c ? c.trasteros.filter(t => !Object.keys(P.u).some(e => unidadDePlano(cid, e) === t)).map(t => t.num + (contratoDeTrastero(cid, t.num) ? ' (ocupada)' : ' (libre)')) : []; return fuera.length ? `<span style="color:#8a5a00">No dibujadas en el plano: ${esc(fuera.join(', '))}</span>` : ''; })()}</div>
    <svg class="plano" viewBox="${P.vb.join(' ')}" xmlns="http://www.w3.org/2000/svg"${P.anchoInicio ? ` style="--ancho-inicio:${P.anchoInicio}px"` : ''}><image href="data:image/svg+xml;base64,${P.base}" x="0" y="0" width="${P.w}" height="${P.h}"/>${pol}${lab}</svg>`;
}
function pintarPlano(idCont) {
  const el = $(idCont); if (!el) return false; const h = htmlPlano(CENTRO); el.innerHTML = h; el.classList.toggle('oculto', !h);
  el.onclick = e => { const p = e.target.closest('polygon'); if (!p || !p.dataset.n) return;
    if (p.dataset.cli) fichaCliente(p.dataset.cli); else formContrato(null, { centro: CENTRO, trastero: p.dataset.n }); };
  return !!h;
}

/* ---------------- LISTA DE ESPERA ---------------- */
const ESTADOS_ESPERA = { espera: 'En espera', avisado: 'Avisado', alquilado: 'Ya ha alquilado', baja: 'Ya no le interesa' };
const esperaActiva = x => x.estado === 'espera' || x.estado === 'avisado';
const listaEspera = () => (datos.espera = datos.espera || []);
function tiposEspera() {
  const base = hayPlazas() ? ['Plaza de aparcamiento', 'Trastero'] : ['Pequeño', 'Mediano', 'Grande'];
  return [...new Set([...base, ...listaEspera().map(x => x.tipo).filter(Boolean)])];
}
function formEspera(x) {
  const nuevo = !x;
  formulario(nuevo ? 'Apuntar en la lista de espera' : 'Lista de espera: ' + x.nombre, [
    { k: 'nombre', l: 'Nombre del cliente', req: true, col: 4 }, { k: 'tel', l: 'Teléfono de contacto', req: true, col: 2 },
    { k: 'fecha', l: 'Fecha en que se apunta', tipo: 'date', req: true, col: 2 },
    { k: 'tipo', l: hayPlazas() ? 'Qué necesita (trastero, plaza, tamaño…)' : 'Tipo de trastero que necesita', tipo: 'datalist', ops: tiposEspera(), req: true, col: 2, ph: 'Elija o escriba' },
    { k: 'cuando', l: 'Para cuándo lo necesita', tipo: 'date', col: 2, ayuda: 'Vacío = lo antes posible.' },
    { k: 'email', l: 'Email (opcional)', col: 3 }, { k: 'estado', l: 'Estado', tipo: 'select', ops: Object.entries(ESTADOS_ESPERA), col: 3 },
    { k: 'obs', l: 'Observaciones', tipo: 'textarea', col: 6 }
  ], x || { fecha: hoyISO(), estado: 'espera' }, (o, err) => {
    o.nombre = may(o.nombre); o.email = o.email.toLowerCase();
    if (o.email && !emailValido(o.email)) return err('El email no parece correcto.'), false;
    if (o.cuando && o.cuando < o.fecha) return err('«Para cuándo» no puede ser anterior a la fecha en que se apunta.'), false;
    if (nuevo) { o.id = nuevoId('e'); listaEspera().push(o); }
    else { if (o.estado === 'avisado' && x.estado !== 'avisado') o.avisado = hoyISO(); Object.assign(x, o); }
    cambios();
  });
}
// Pasa de la lista de espera a cliente + contrato
function esperaAContrato(x) {
  formCliente(null, c => { x.estado = 'alquilado'; x.clienteId = c.id; x.fechaAlquiler = hoyISO(); cambios(); formContrato(null, { clienteId: c.id, centro: CENTRO }); },
    { nombre: x.nombre, tel: x.tel, email: x.email || '', obs: x.obs || '' });
}
function filasEspera() {
  const fil = $('espFiltro').value, q = $('espBuscar').value.trim().toLowerCase();
  let l = listaEspera().filter(x => fil === 'todos' ? true : fil === 'activos' ? esperaActiva(x) : x.estado === fil);
  if (q) l = l.filter(x => [x.nombre, x.tel, x.tipo, x.obs, x.email].join(' ').toLowerCase().includes(q));
  return l.sort((a, b) => (esperaActiva(b) - esperaActiva(a)) || a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
}
const diasEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
function cuandoTxt(x) {
  if (!x.cuando) return 'Lo antes posible';
  if (!esperaActiva(x)) return fmtF(x.cuando);
  const d = diasEntre(hoyISO(), x.cuando);
  return fmtF(x.cuando) + (d < 0 ? ' <span class="etq R">ya pasó</span>' : d <= 15 ? ` <span class="etq pend">en ${d} días</span>` : '');
}
function refrescarEspera() {
  const act = listaEspera().filter(esperaActiva), c = centro(CENTRO);
  const libres = c ? c.trasteros.filter(t => !contratoDeTrastero(CENTRO, t.num)) : [];
  const urg = act.filter(x => !x.cuando || diasEntre(hoyISO(), x.cuando) <= 15).length;
  $('espResumen').innerHTML = `<div class="tarjeta"><span>Personas esperando</span><b>${act.length}</b></div>
    <div class="tarjeta"><span>Lo necesitan ya o en 15 días</span><b>${urg}</b></div>
    <div class="tarjeta"><span>${hayPlazas() ? 'Unidades' : 'Trasteros'} libres ahora</span><b>${libres.length}</b><span>${libres.slice(0, 12).map(t => esc(t.num)).join(', ')}${libres.length > 12 ? '…' : ''}</span></div>`;
  const l = filasEspera(); let pos = 0;
  $('espCuenta').textContent = `${l.length} ${l.length === 1 ? 'persona' : 'personas'}`;
  $('tablaEspera').innerHTML = '<tr><th>Nº</th><th>Cliente</th><th>Teléfono</th><th>Se apuntó</th><th>Necesita</th><th>Para cuándo</th><th>Estado</th><th>Observaciones</th><th></th></tr>' + (l.map(x => {
    const a = esperaActiva(x), n = a ? ++pos : '';
    return `<tr class="${a ? '' : 'gris'}"><td>${n}</td><td><b>${esc(x.nombre)}</b>${x.email ? '<br><small>' + esc(x.email) + '</small>' : ''}</td><td>${esc(x.tel)}</td>
      <td>${fmtF(x.fecha)}<br><small>${a ? ((d => d === 0 ? 'hoy' : d === 1 ? 'hace 1 día' : 'hace ' + d + ' días')(diasEntre(x.fecha, hoyISO()))) : ''}</small></td><td>${esc(x.tipo)}</td><td>${cuandoTxt(x)}</td>
      <td>${ESTADOS_ESPERA[x.estado]}${x.estado === 'avisado' && x.avisado ? '<br><small>' + fmtF(x.avisado) + '</small>' : ''}${x.estado === 'alquilado' && x.fechaAlquiler ? '<br><small>' + fmtF(x.fechaAlquiler) + '</small>' : ''}</td>
      <td><small>${esc(x.obs || '')}</small></td>
      <td class="acc"><button class="btn sec peq" data-a="editar" data-id="${x.id}">Editar</button>${a ? ` <button class="btn sec peq" data-a="avisado" data-id="${x.id}" ${x.estado === 'avisado' ? 'disabled' : ''}>Avisado</button> <button class="btn peq" data-a="alquilar" data-id="${x.id}">Alquilar</button>` : ''} <button class="btn peligro peq" data-a="borrar" data-id="${x.id}">Borrar</button></td></tr>`; }).join('') || '<tr><td colspan="9">No hay nadie en la lista.</td></tr>');
}

/* ---------------- COMUNICACIÓN POR WHATSAPP ---------------- */
// Abre cada conversación en WhatsApp (aplicación del ordenador) con el texto ya escrito; el usuario pulsa Intro para enviarlo.
const WA_PLANTILLAS_DEF = [
  { id: 'libre1', nombre: 'Mensaje libre a un cliente', para: 'uno', texto: 'Hola {NOMBRE}, le escribimos de {CENTRO}. ' },
  { id: 'puerta', nombre: 'Aviso: puerta abierta', para: 'uno', texto: 'Hola {NOMBRE}, le escribimos de {CENTRO}. Hemos visto que la puerta de {UNIDADES} se ha quedado abierta. Por favor, pase a cerrarla cuando pueda o avísenos si necesita ayuda.\n\nMuchas gracias.' },
  { id: 'recordatorio', nombre: 'Recordatorio de pago', para: 'pend', texto: 'Hola {NOMBRE}, le escribimos de {CENTRO}. Le recordamos que, salvo error por nuestra parte, tiene pendiente el pago de {UNIDADES} correspondiente a {MESES}, por importe de {IMPORTE}.\n\nSi ya lo ha abonado, por favor no tenga en cuenta este mensaje. Muchas gracias.' },
  { id: 'fiestas', nombre: 'Felicitación de fiestas', para: 'promo', texto: 'Hola {NOMBRE}, desde {CENTRO} le deseamos unas felices fiestas y un próspero año nuevo. ¡Gracias por confiar en nosotros!\n\nSi no desea recibir estos mensajes, responda BAJA.' },
  { id: 'promocion', nombre: 'Promoción', para: 'promo', texto: 'Hola {NOMBRE}, en {CENTRO} tenemos una promoción para nuestros clientes: [escriba aquí la promoción].\n\nPara más información responda a este mensaje.\nSi no desea recibir promociones, responda BAJA.' },
  { id: 'aviso', nombre: 'Aviso general a clientes', para: 'vig', texto: 'Hola {NOMBRE}, le escribimos de {CENTRO} para informarle de que [escriba aquí el aviso].\n\nMuchas gracias.' },
  { id: 'libre', nombre: 'Lista de espera: hay hueco libre', para: 'espera', texto: 'Hola {NOMBRE}, le escribimos de {CENTRO}. Estaba usted en nuestra lista de espera ({TIPO}) y tenemos una unidad disponible. Si sigue interesado, responda a este mensaje o llámenos.' }
];
const WA_DESTINOS = { uno: 'Un cliente concreto', pend: 'Clientes con pagos pendientes', vig: 'Todos los clientes con contrato vigente (avisos)', promo: 'Clientes vigentes que aceptan promociones (felicitaciones y ofertas)', espera: 'Personas en la lista de espera' };
const waDatos = () => (datos.whatsapp = datos.whatsapp || { plantillas: [], envios: [] });
const waPlantillas = () => [...WA_PLANTILLAS_DEF.filter(d => !waDatos().plantillas.some(p => p.id === d.id)), ...waDatos().plantillas];
let waEnviados = {}; // envíos de esta sesión: clave → hora
// Teléfono → formato internacional para WhatsApp. Devuelve '' si no es un móvil válido.
// Teléfonos españoles: se guardan sin el prefijo +34 / 0034 (solo los 9 dígitos)
function telSinPrefijo(t) {
  const s = String(t == null ? '' : t).trim(); if (!s) return s;
  const m = s.match(/^(?:\+|00)\s*34[\s.\-]*(.+)$/) || s.match(/^34[\s.\-]*([6789][\d\s.\-]{8,})$/);
  if (!m) return s;
  const d = m[1].replace(/[\s.\-]/g, '');
  return /^[6789]\d{8}$/.test(d) ? d : s;
}
function limpiarTelefonos() {
  let n = 0; const fix = (o, k) => { if (o && o[k]) { const v = telSinPrefijo(o[k]); if (v !== o[k]) { o[k] = v; n++; } } };
  (datos.clientes || []).forEach(c => { fix(c, 'tel'); fix(c, 'tel2'); });
  (datos.espera || []).forEach(x => fix(x, 'tel'));
  return n;
}
function telWA(t) {
  // si el campo tiene varios números («686… / 924…»), se usa el primer móvil válido
  const partes = String(t || '').split(/[\/,;|]|\s{2,}| y | o /).map(x => x.trim()).filter(Boolean);
  if (partes.length > 1) { for (const p of partes) { const r = telWA(p); if (r) return r; } return ''; }
  let d = String(t || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2);
  if (/^[67]\d{8}$/.test(d)) return '34' + d;
  if (/^34[67]\d{8}$/.test(d)) return d;
  if (d.length >= 10 && !d.startsWith('34') && !/^[89]/.test(d)) return d; // extranjero con prefijo
  return '';
}
const movilDe = c => telWA(c.tel) || telWA(c.tel2);
// «APELLIDOS, NOMBRE» → «Nombre Apellidos», en minúsculas con mayúscula inicial
function nombreAmable(n) {
  n = String(n || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim(); const m = n.match(/^(.+?),\s*(.+)$/);
  if (m && !/^(S\.?\s?L\.?U?|S\.?\s?A\.?|C\.?\s?B\.?|S\.?\s?COOP\.?)\.?$/i.test(m[2].trim())) n = m[2] + ' ' + m[1];
  if (/\b(S\.?L\.?U?|S\.?A\.?|C\.?B\.?)\.?$/i.test(n) || /,\s*S/i.test(n)) return n; // empresa: tal cual
  const peq = ['de', 'del', 'la', 'las', 'los', 'y', 'e', 'da'];
  return n.toLowerCase().split(/\s+/).map((w, i) => i && peq.includes(w) ? w : w.replace(/(^|[-(])(\p{L})/gu, (a, b, c) => b + c.toUpperCase())).join(' ');
}
const listaY = l => l.length <= 1 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
function unidadesTxt(nums) {
  const pl = nums.filter(n => tipoUnidad(CENTRO, n) === 'plaza'), tr = nums.filter(n => tipoUnidad(CENTRO, n) !== 'plaza'), p = [];
  if (tr.length) p.push((tr.length > 1 ? 'los trasteros ' : 'el trastero ') + listaY(tr));
  if (pl.length) p.push((pl.length > 1 ? 'las plazas ' : 'la plaza ') + listaY(pl));
  return listaY(p);
}
function mesesTxt(lista) { // [{mes,anio}]
  const porAnio = {}; lista.sort((a, b) => a.anio - b.anio || a.mes - b.mes).forEach(x => { (porAnio[x.anio] = porAnio[x.anio] || []); if (!porAnio[x.anio].includes(x.mes)) porAnio[x.anio].push(x.mes); });
  return listaY(Object.entries(porAnio).map(([a, ms]) => listaY(ms.map(m => mesNom(m).toLowerCase())) + ' de ' + a));
}
const etqClienteWA = c => { const u = datos.contratos.filter(k => k.clienteId === c.id && vigenteOFuturo(k)).map(k => k.trastero); return `${c.nombre}${u.length ? ' · ' + u.join(', ') : ''}${c.tel || c.tel2 ? ' · ' + (c.tel || c.tel2) : ''} [${c.codigo}]`; };
function waRellenarClientes() { $('waClienteDL').innerHTML = datos.clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => `<option value="${esc(etqClienteWA(c))}">`).join(''); }
const waClienteElegido = () => { const v = $('waCliente').value.trim(), m = v.match(/\[([^\]]+)\]\s*$/); return m ? datos.clientes.find(c => c.codigo === m[1]) : datos.clientes.find(c => c.nombre === v.toUpperCase()); };
// Agrupa por móvil (un cliente con varias fichas recibe un solo mensaje)
function waDestinatarios() {
  const tipo = $('waDestino').value, grupos = new Map();
  const add = (clave, base) => { if (!grupos.has(clave)) grupos.set(clave, Object.assign({ unidades: [], meses: [], importe: 0, facturas: 0 }, base)); return grupos.get(clave); };
  if (tipo === 'uno') {
    const c = waClienteElegido(); if (c) { const tel = movilDe(c); add(tel || 'c' + c.id, { nombre: c.nombre, tel, telOrig: c.tel || c.tel2 || '', clienteId: c.id, unidades: datos.contratos.filter(k => k.clienteId === c.id && vigenteOFuturo(k)).map(k => k.trastero) }); }
  } else if (tipo === 'pend') {
    const mes = $('waMes').value, formas = ['EF', 'TR', 'SEPA'].filter(f => $('waF_' + f).checked);
    datos.facturas.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R' && formas.includes(f.forma) && (mes === '' || (f.mes === Number(mes) && f.anio === Number($('waAnio').value))))
      .forEach(f => { const c = cliente(f.clienteId); if (!c) return; const tel = movilDe(c); const g = add(tel || 'c' + c.id, { nombre: c.nombre, tel, telOrig: c.tel || c.tel2 || '', clienteId: c.id });
        if (f.trastero && !g.unidades.includes(f.trastero)) g.unidades.push(f.trastero); g.meses.push({ mes: f.mes, anio: f.anio }); g.importe = r2(g.importe + f.total); g.facturas++; });
  } else if (tipo === 'vig' || tipo === 'promo') {
    datos.contratos.filter(k => vigenteOFuturo(k)).forEach(k => { const c = cliente(k.clienteId); if (!c || (tipo === 'promo' && c.publi === 'no')) return; const tel = movilDe(c);
      const g = add(tel || 'c' + c.id, { nombre: c.nombre, tel, telOrig: c.tel || c.tel2 || '', clienteId: c.id }); if (!g.unidades.includes(k.trastero)) g.unidades.push(k.trastero); });
  } else {
    listaEspera().filter(esperaActiva).forEach(x => { const tel = telWA(x.tel); add(tel || 'e' + x.id, { nombre: x.nombre, tel, telOrig: x.tel, tipo: x.tipo, esperaId: x.id }); });
  }
  return [...grupos.entries()].map(([clave, g]) => Object.assign(g, { clave })).sort((a, b) => a.nombre.localeCompare(b.nombre));
}
const waTextoFinal = (t, g) => rellenar(t, waVars(g)).replace(/\bde el\b/g, 'del').replace(/\bDe el\b/g, 'Del').replace(/\ba el\b/g, 'al');
function waVars(g) {
  const n = nombreAmable(g.nombre);
  return { NOMBRE: n, NOMBRE_PILA: n.split(' ')[0], CENTRO: centroNom(CENTRO), EMPRESA: datos.empresa.nombre || '', UNIDADES: unidadesTxt(g.unidades.slice().sort()),
    TRASTERO: g.unidades.slice().sort().join(', '), MESES: mesesTxt(g.meses.slice()), IMPORTE: euros(g.importe), TIPO: (g.tipo || '').toLowerCase() };
}
let waLista = [];
function refrescarWA() {
  const tipo = $('waDestino').value;
  $('waFiltrosPend').classList.toggle('oculto', tipo !== 'pend');
  $('waFiltroUno').classList.toggle('oculto', tipo !== 'uno'); if (tipo === 'uno' && !$('waClienteDL').children.length) waRellenarClientes();
  const sel = $('waPlantilla'), prev = sel.value;
  sel.innerHTML = waPlantillas().map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}${p.propia ? ' (propia)' : ''}</option>`).join('');
  if (prev && waPlantillas().some(p => p.id === prev)) sel.value = prev;
  if (!$('waTexto').value) { const p = waPlantillas().find(x => x.id === sel.value); if (p) $('waTexto').value = p.texto; }
  $('waBorrarPl').disabled = !(waPlantillas().find(p => p.id === sel.value) || {}).propia;
  const marcados = new Set(waLista.filter(g => g.sel).map(g => g.clave)), habia = waLista.length && waLista.tipo === tipo;
  waLista = waDestinatarios(); waLista.tipo = tipo;
  waLista.forEach(g => g.sel = !!g.tel && (habia ? marcados.has(g.clave) : true));
  pintarWA();
}
function pintarWA() {
  const txt = $('waTexto').value, conTel = waLista.filter(g => g.tel), selec = waLista.filter(g => g.sel && g.tel), env = selec.filter(g => waEnviados[g.clave]);
  $('waResumen').innerHTML = `<b>${waLista.length}</b> destinatarios · <b>${selec.length}</b> seleccionados · <b>${env.length}</b> enviados hoy en esta sesión${waLista.length - conTel.length ? ` · <span class="etq R">${waLista.length - conTel.length} sin móvil</span>` : ''}`;
  const pend = $('waDestino').value === 'pend';
  $('tablaWA').innerHTML = `<tr><th><input type="checkbox" id="waTodos" ${selec.length && selec.length === conTel.length ? 'checked' : ''}></th><th>Cliente</th><th>Móvil</th><th>${pend ? 'Pendiente' : $('waDestino').value === 'espera' ? 'Necesita' : 'Unidades'}</th><th>Mensaje que recibirá</th><th>Estado</th><th></th></tr>` + (waLista.map((g, i) => {
    const m = waTextoFinal(txt, g);
    return `<tr class="${g.tel ? '' : 'gris'}"><td><input type="checkbox" data-i="${i}" ${g.sel ? 'checked' : ''} ${g.tel ? '' : 'disabled'}></td><td><b>${esc(g.nombre)}</b></td>
      <td>${g.tel ? '+' + esc(g.tel.startsWith('34') ? '34 ' + g.tel.slice(2) : g.tel) : `<span class="etq R">${g.telOrig ? 'No es móvil: ' + esc(g.telOrig) : 'Sin teléfono'}</span>`}</td>
      <td>${pend ? `${euros(g.importe)}<br><small>${esc(g.unidades.join(', '))} · ${esc(mesesTxt(g.meses.slice()))}</small>` : esc(g.tipo || g.unidades.join(', '))}</td>
      <td><div class="wa-previa" title="${esc(m)}">${esc(m)}</div></td>
      <td>${waEnviados[g.clave] ? `<span class="etq cob">Abierto ${waEnviados[g.clave]}</span>` : ''}</td>
      <td class="acc">${g.tel ? `<button class="btn sec peq" data-env="${i}">Abrir en WhatsApp</button>` : ''}</td></tr>`; }).join('') || ($('waDestino').value === 'uno' ? '<tr><td colspan="7">Escriba arriba el nombre, el teléfono o el trastero del cliente y elíjalo de la lista.</td></tr>' : '<tr><td colspan="7">No hay destinatarios con estos filtros.</td></tr>'));
  const sig = waSiguiente();
  $('waBarra').classList.toggle('oculto', !waEnCurso);
  if (waEnCurso) $('waBarraTxt').innerHTML = sig ? `Pulse Intro en WhatsApp para enviar y vuelva aquí. Siguiente: <b>${esc(sig.nombre)}</b> (${selec.filter(g => waEnviados[g.clave]).length + 1} de ${selec.length})` : '<b>¡Terminado!</b> Se han abierto todos los mensajes seleccionados.';
  $('waSiguiente').disabled = !sig;
  const h = waDatos().envios.slice(-40).reverse();
  $('waHistorial').innerHTML = '<tr><th>Fecha y hora</th><th>Mensaje</th><th>Cliente</th><th>Móvil</th></tr>' + (h.map(e => `<tr><td>${esc(e.cuando)}</td><td>${esc(e.plantilla)}</td><td>${esc(e.nombre)}</td><td>+${esc(e.tel)}</td></tr>`).join('') || '<tr><td colspan="4">Todavía no se ha enviado nada.</td></tr>');
}
let waEnCurso = false;
const waSiguiente = () => waLista.find(g => g.sel && g.tel && !waEnviados[g.clave]);
const waUrl = g => `whatsapp://send?phone=${g.tel}&text=${encodeURIComponent(waTextoFinal($('waTexto').value, g))}`;
function waRegistrar(g, hora) {
  waEnviados[g.clave] = hora;
  const pl = waPlantillas().find(p => p.id === $('waPlantilla').value);
  waDatos().envios.push({ cuando: fmtF(hoyISO()) + ' ' + hora, plantilla: pl ? pl.nombre : 'Mensaje libre', nombre: g.nombre, tel: g.tel, clienteId: g.clienteId || '', esperaId: g.esperaId || '' });
  if (waDatos().envios.length > 1000) waDatos().envios.splice(0, waDatos().envios.length - 1000);
  if (g.esperaId) { const x = listaEspera().find(y => y.id === g.esperaId); if (x && x.estado === 'espera') { x.estado = 'avisado'; x.avisado = hoyISO(); } }
}
// Envío colectivo automático: el «Asistente de correo» abre cada chat en WhatsApp y pulsa Intro él solo
async function waEnviarTodos() {
  if (!$('waTexto').value.trim()) return mensaje('msgWA', 'Escriba el texto del mensaje.', false);
  const sel = waLista.filter(g => g.sel && g.tel && !waEnviados[g.clave]);
  if (!sel.length) return mensaje('msgWA', 'No hay destinatarios seleccionados pendientes de enviar.', false);
  if (/\[escriba aquí/i.test($('waTexto').value) && !confirmar('El mensaje todavía tiene el texto «[escriba aquí…]». ¿Enviarlo así?')) return;
  if (!confirmar(`Se van a ENVIAR AUTOMÁTICAMENTE ${sel.length} mensajes de WhatsApp (unos ${Math.max(1, Math.ceil(sel.length * 10 / 60))} minutos).\n\nMientras tanto no use el teclado ni el ratón del ordenador.\n\n¿Enviar ahora?`)) return;
  // La lista va dentro del enlace (ya no depende de la carpeta Descargas); si es muy larga, se usa el fichero como antes
  const lista = JSON.stringify(sel.map(g => ({ nombre: g.nombre, url: waUrl(g), texto: waTextoFinal($('waTexto').value, g) }))), dentro = 'gestiontrasteros://whatsapp?datos=' + encodeURIComponent(lista);
  let enlace = dentro;
  if (dentro.length > 60000) {
    const marca = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14), man = `Envio whatsapp ${marca}.json`;
    descargar(lista, man, 'application/json'); await espera(1500);
    enlace = 'gestiontrasteros://whatsapp?manifiesto=' + encodeURIComponent(man);
  }
  const a = document.createElement('a'); a.href = enlace; document.body.appendChild(a); a.click(); a.remove();
  const hora = new Date().toTimeString().slice(0, 5); sel.forEach(g => waRegistrar(g, hora)); waEnCurso = false; guardarLocal(); pintarWA();
  mensaje('msgWA', `Enviando ${sel.length} mensaje(s) por WhatsApp… El Mac avisará al terminar. Si no ocurre nada, vuelva a instalar el «Asistente de correo» (carpeta «Asistente de correo»).`);
}
function waAbrir(g) {
  const a = document.createElement('a'); a.href = waUrl(g); document.body.appendChild(a); a.click(); a.remove();
  waRegistrar(g, new Date().toTimeString().slice(0, 5)); guardarLocal(); pintarWA();
}

/* ---------------- SEPA ---------------- */
const sepaTxt = (s, max) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ñÑ]/g, m => m === 'ñ' ? 'n' : 'N').replace(/[^A-Za-z0-9 /\-?:().,'+]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// mes === '' → todos los recibos domiciliados pendientes de enviar al banco
const pendienteSepa = f => f.serie === 'F' && f.forma === 'SEPA' && !f.cobrada && !f.anulada && !f.remesa;
function candidatasSepa(mes, anio) { return datos.facturas.filter(f => pendienteSepa(f) && (mes === '' || (f.mes === Number(mes) && f.anio === anio))).sort((a, b) => a.anioNum - b.anioNum || a.numero - b.numero); }
const fechaCargoDef = () => isoDe(new Date(Date.now() + 2 * 86400000));
// Genera la remesa (fichero XML) con las facturas indicadas; devuelve null si falta configuración
function generarRemesa(lista, fc, idMsg) {
  const e = datos.empresa; if (!ibanValido(e.iban) || !e.sepaId || !e.nombre) { mensaje(idMsg, 'Complete en «Ajustes» la razón social, el IBAN y el identificador de acreedor SEPA de la empresa.', false); return null; }
  if (!fc || fc < hoyISO()) { mensaje(idMsg, 'La fecha de cargo debe ser hoy o posterior (los bancos suelen pedir al menos 1 o 2 días hábiles).', false); return null; }
  const l = lista.filter(f => pendienteSepa(f) && ibanValido(datosMandato(f).iban));
  if (!l.length) { mensaje(idMsg, 'No hay recibos domiciliados válidos (revise el IBAN del cliente).', false); return null; }
  const id = `REM-${hoyISO().replace(/-/g, '')}-${pad(datos.remesas.length + 1, 3)}`;
  const xml = xmlRemesa(id, l, fc), total = r2(l.reduce((s, f) => s + f.total, 0));
  datos.remesas.push({ id, creada: new Date().toISOString(), fechaCargo: fc, n: l.length, total, xml });
  l.forEach(f => f.remesa = id); cambios(); descargar(xml, `${id}.xml`, 'application/xml');
  mensaje(idMsg, `Fichero SEPA ${id} generado: ${l.length} recibo(s) por ${euros(total)}. Se ha descargado en la carpeta Descargas; súbalo a la banca online y, cuando el banco lo acepte, pulse «Enviada al banco» en «Remesas generadas»: los recibos quedarán cobrados.`);
  return { id, total, n: l.length };
}
// Pide la fecha de cargo y genera el fichero SEPA de un solo recibo
function sepaSuelto(f, idMsg) {
  const d = datosMandato(f);
  if (!ibanValido(d.iban)) return alert(`El cliente ${d.nombre} no tiene un IBAN válido. Complételo en su ficha.`);
  formulario(`Fichero SEPA del recibo ${f.codigo}`, [
    { tipo: 'html', html: `<div class="nota" style="margin-top:0">${esc(d.nombre)} · ${esc(ibanBonito(d.iban))} · <b>${euros(f.total)}</b><br>Se generará un fichero SEPA solo con este recibo para enviarlo al banco.</div>` },
    { k: 'fc', l: 'Fecha de cargo en cuenta', tipo: 'date', req: true, col: 3 }
  ], { fc: fechaCargoDef() }, (o, err) => { const r = generarRemesa([f], o.fc, idMsg); if (!r) return err($(idMsg) ? $(idMsg).textContent : 'No se pudo generar.'), false; }, { textoGuardar: 'Generar fichero SEPA' });
}
function datosMandato(f) {
  const c = cliente(f.clienteId) || {}, iban = limpiaIban(c.iban || f.cli.iban);
  const k = contrato(f.contratoId) || {};
  return { iban, bic: c.bic || '', mandato: sepaTxt(c.mandato || c.codigo || f.cli.codigo, 35), fmandato: k.firma || k.inicio || f.fecha, nombre: c.nombre || f.cli.nombre };
}
function refrescarSepa() {
  const mes = $('sepMes').value, anio = Number($('sepAnio').value), l = candidatasSepa(mes, anio);
  const ok = l.filter(f => ibanValido(datosMandato(f).iban)), mal = l.filter(f => !ibanValido(datosMandato(f).iban));
  $('sepResumen').innerHTML = `${ok.length} recibos válidos por <b>${euros(ok.reduce((s, f) => s + f.total, 0))}</b>${mal.length ? ` · <span style="color:#b42318">${mal.length} sin IBAN válido (no se incluirán; complete el IBAN en la ficha del cliente)</span>` : ''}`;
  $('btnSepa').disabled = !ok.length;
  $('tablaSepa').innerHTML = '<tr><th><input type="checkbox" id="sepTodos" checked title="Marcar / desmarcar todos"></th><th>Factura</th><th>Fecha</th><th>Cliente</th><th>IBAN</th><th>Mandato</th><th class="num">Importe</th></tr>' + l.map(f => { const d = datosMandato(f), v = ibanValido(d.iban);
    return `<tr class="${v ? '' : 'gris'}"><td>${v ? `<input type="checkbox" class="selSepa" value="${f.id}" checked>` : ''}</td><td>${esc(f.codigo)}</td><td>${fmtF(f.fecha)}</td><td>${esc(d.nombre)}</td><td>${v ? esc(ibanBonito(d.iban)) : '<span style="color:#b42318">Falta o no válido</span>'}</td><td>${esc(d.mandato)} · firma ${fmtF(d.fmandato)}</td><td class="num">${euros(f.total)}</td></tr>`; }).join('');
  $('tablaRemesas').innerHTML = '<tr><th>Remesa</th><th>Generada</th><th>Fecha cargo</th><th class="num">Recibos</th><th class="num">Importe</th><th>Estado</th><th></th></tr>' + datos.remesas.slice().reverse().map(r => {
    const fs = datos.facturas.filter(f => f.remesa === r.id || (f.devuelta && f.devuelta.remesa === r.id)), dev = fs.filter(f => f.devuelta && f.devuelta.remesa === r.id);
    const est = r.enviada ? `<span class="etq cob">Enviada al banco ${fmtF(r.enviada)} · cobrada</span>${dev.length ? ` <span class="etq R">${dev.length} devuelto(s)</span>` : ''}` : '<span class="etq pend">Pendiente de enviar al banco</span>';
    return `<tr><td>${esc(r.id)}</td><td>${fmtF(r.creada.slice(0, 10))}</td><td>${fmtF(r.fechaCargo)}</td><td class="num">${fs.length}</td><td class="num">${euros(r.total)}</td><td>${est}</td>
      <td class="acc"><button class="btn sec peq" data-a="descargar" data-id="${r.id}">Descargar fichero</button>${r.enviada
        ? ` <button class="btn sec peq" data-a="devueltos" data-id="${r.id}">Recibos devueltos</button> <button class="btn sec peq" data-a="deshacer" data-id="${r.id}">Deshacer envío</button>`
        : ` <button class="btn ok peq" data-a="enviada" data-id="${r.id}">Enviada al banco</button>`}</td></tr>`; }).join('') || '<tr><td colspan="7">Todavía no se ha generado ninguna remesa.</td></tr>';
}
// La remesa se ha subido al banco correctamente → todos sus recibos quedan cobrados (fecha de cobro = fecha de cargo)
function remesaEnviada(r) {
  const fs = datos.facturas.filter(f => f.remesa === r.id && !f.anulada);
  formulario(`Remesa ${r.id} enviada al banco`, [
    { tipo: 'html', html: `<div class="nota" style="margin-top:0">Se marcarán como <b>cobrados</b> los ${fs.length} recibos de la remesa (${euros(fs.reduce((a, f) => a + f.total, 0))}), con fecha de cobro la fecha de cargo. Si después el banco devuelve alguno, use «Recibos devueltos» y volverá a quedar pendiente.</div>` },
    { k: 'env', l: 'Fecha de envío al banco', tipo: 'date', req: true, col: 2 }, { k: 'fc', l: 'Fecha de cobro (cargo)', tipo: 'date', req: true, col: 2 }
  ], { env: hoyISO(), fc: r.fechaCargo }, o => {
    r.enviada = o.env; r.fechaCobro = o.fc;
    fs.forEach(f => { if (!f.cobrada) { f.cobrada = true; f.fechaCobro = o.fc; f.medio = 'Domiciliación'; f.cobroRemesa = r.id; } });
    cambios(); mensaje('msgSepa', `Remesa ${r.id} marcada como enviada: ${fs.length} recibo(s) cobrados.`);
  }, { textoGuardar: 'Confirmar: enviada y cobrada' });
}
function remesaDeshacer(r) {
  const fs = datos.facturas.filter(f => f.cobroRemesa === r.id && f.remesa === r.id);
  if (!confirmar(`¿Deshacer el envío de la remesa ${r.id}?\n\nSus ${fs.length} recibos volverán a quedar pendientes de cobro.`)) return;
  fs.forEach(f => { f.cobrada = false; f.fechaCobro = ''; f.medio = ''; delete f.cobroRemesa; }); delete r.enviada; delete r.fechaCobro;
  cambios(); mensaje('msgSepa', `Envío de la remesa ${r.id} deshecho.`);
}
// El banco devuelve uno o varios recibos → vuelven a pendientes y pueden ir en otra remesa o cobrarse de otra forma
function remesaDevueltos(r) {
  const fs = datos.facturas.filter(f => f.remesa === r.id && !f.anulada);
  if (!fs.length) return alert('No quedan recibos cobrados en esta remesa.');
  const html = `<div class="nota" style="margin-top:0">Marque los recibos que el banco ha devuelto. Volverán a quedar <b>pendientes de cobro</b> y podrá incluirlos en una nueva remesa o cobrarlos de otra forma.</div><div style="max-height:320px;overflow:auto"><table>${fs.map(f => `<tr><td><input type="checkbox" class="fm_dev" value="${f.id}"></td><td>${esc(f.codigo)}</td><td>${esc(f.cli.nombre)}</td><td>${esc(f.trastero)}</td><td class="num">${euros(f.total)}</td></tr>`).join('')}</table></div>`;
  formulario(`Recibos devueltos · remesa ${r.id}`, [{ tipo: 'html', html }, { k: 'fecha', l: 'Fecha de la devolución', tipo: 'date', req: true, col: 2 }, { k: 'motivo', l: 'Motivo (opcional)', col: 4, ph: 'Ej.: fondos insuficientes' }], { fecha: hoyISO() }, (o, err) => {
    const ids = [...document.querySelectorAll('.fm_dev:checked')].map(x => x.value); if (!ids.length) return err('Marque al menos un recibo.'), false;
    datos.facturas.filter(f => ids.includes(f.id)).forEach(f => { f.cobrada = false; f.fechaCobro = ''; f.medio = ''; delete f.cobroRemesa; f.devuelta = { remesa: r.id, fecha: o.fecha, motivo: o.motivo || '' }; f.remesa = ''; });
    cambios(); mensaje('msgSepa', `${ids.length} recibo(s) marcados como devueltos: vuelven a estar pendientes de cobro.`);
  }, { textoGuardar: 'Marcar como devueltos' });
}
function xmlRemesa(id, lista, fechaCargo) {
  const e = datos.empresa, total = r2(lista.reduce((s, f) => s + f.total, 0)), ahora = new Date().toISOString().slice(0, 19);
  const tx = lista.map(f => { const d = datosMandato(f);
    return `<DrctDbtTxInf><PmtId><EndToEndId>${xmlEsc(sepaTxt(f.codigo, 35))}</EndToEndId></PmtId><InstdAmt Ccy="EUR">${f.total.toFixed(2)}</InstdAmt>
<DrctDbtTx><MndtRltdInf><MndtId>${xmlEsc(d.mandato)}</MndtId><DtOfSgntr>${d.fmandato}</DtOfSgntr></MndtRltdInf></DrctDbtTx>
<DbtrAgt><FinInstnId>${d.bic ? `<BIC>${xmlEsc(d.bic)}</BIC>` : '<Othr><Id>NOTPROVIDED</Id></Othr>'}</FinInstnId></DbtrAgt>
<Dbtr><Nm>${xmlEsc(sepaTxt(d.nombre, 70))}</Nm></Dbtr><DbtrAcct><Id><IBAN>${d.iban}</IBAN></Id></DbtrAcct>
<RmtInf><Ustrd>${xmlEsc(sepaTxt(`Factura ${f.codigo} ${f.concepto}`, 140))}</Ustrd></RmtInf></DrctDbtTxInf>`; }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.02" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<CstmrDrctDbtInitn>
<GrpHdr><MsgId>${xmlEsc(id)}</MsgId><CreDtTm>${ahora}</CreDtTm><NbOfTxs>${lista.length}</NbOfTxs><CtrlSum>${total.toFixed(2)}</CtrlSum><InitgPty><Nm>${xmlEsc(sepaTxt(e.nombre, 70))}</Nm><Id><OrgId><Othr><Id>${xmlEsc(e.sepaId)}</Id></Othr></OrgId></Id></InitgPty></GrpHdr>
<PmtInf><PmtInfId>${xmlEsc(id)}-1</PmtInfId><PmtMtd>DD</PmtMtd><BtchBookg>true</BtchBookg><NbOfTxs>${lista.length}</NbOfTxs><CtrlSum>${total.toFixed(2)}</CtrlSum>
<PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl><LclInstrm><Cd>CORE</Cd></LclInstrm><SeqTp>RCUR</SeqTp></PmtTpInf>
<ReqdColltnDt>${fechaCargo}</ReqdColltnDt>
<Cdtr><Nm>${xmlEsc(sepaTxt(e.nombre, 70))}</Nm></Cdtr><CdtrAcct><Id><IBAN>${limpiaIban(e.iban)}</IBAN></Id></CdtrAcct>
<CdtrAgt><FinInstnId>${e.bic ? `<BIC>${xmlEsc(may(e.bic))}</BIC>` : '<Othr><Id>NOTPROVIDED</Id></Othr>'}</FinInstnId></CdtrAgt><ChrgBr>SLEV</ChrgBr>
<CdtrSchmeId><Id><PrvtId><Othr><Id>${xmlEsc(may(e.sepaId))}</Id><SchmeNm><Prtry>SEPA</Prtry></SchmeNm></Othr></PrvtId></Id></CdtrSchmeId>
${tx}
</PmtInf>
</CstmrDrctDbtInitn>
</Document>
`;
}

/* ---------------- INICIO ---------------- */
function refrescarInicio() {
  $('panelPlanoInicio').classList.toggle('oculto', !pintarPlano('planoInicio'));
  const ah = arqueo(hoyISO());
  $('kpiCaja').innerHTML = !cajaD().inicial ? '<div class="tarjeta clic" data-ir="caja"><span>Caja</span><b style="font-size:15px">Sin configurar</b><span>Indique la apertura inicial en «Caja»</span></div>'
    : `<div class="tarjeta clic" data-ir="caja" title="Ir a la caja"><span>En caja ahora (esperado)</span><b>${euros(ah ? ah.esperado : 0)}</b><span>Apertura ${euros(ah ? ah.apertura : 0)} · cobros en efectivo hoy ${euros(ah ? ah.cobros : 0)}</span></div>
       <div class="tarjeta clic" data-ir="caja" title="Ir a la caja"><span>Salidas de hoy</span><b>${euros(ah ? ah.pagos + ah.retirado : 0)}</b><span>Caja abierta · se cierra sola a las 23:59</span></div>`;
  const h = new Date(), mes = h.getMonth(), anio = h.getFullYear();
  $('kpiOcupacion').innerHTML = datos.centros.map(c => { const o = c.trasteros.filter(t => contratoDeTrastero(c.id, t.num)).length, n = c.trasteros.length;
    const imp = datos.contratos.filter(k => k.centro === c.id && vigente(k)).reduce((s, k) => s + importes(k.forma, k.tarifa).total, 0);
    return `<div class="tarjeta clic" data-ir="trasteros" title="Ver trasteros"><span>${esc(c.nombre)}</span><b>${o}</b> / ${n} alquilados (${n ? Math.round(o * 100 / n) : 0} %)<span>${n - o} libres · ${euros(imp)} al mes</span></div>`; }).join('');
  { const act = listaEspera().filter(esperaActiva); $('kpiOcupacion').innerHTML += `<div class="tarjeta clic" data-ir="espera" title="Ver la lista de espera"><span>Lista de espera</span><b>${act.length}</b> ${act.length === 1 ? 'persona esperando' : 'personas esperando'}<span>${act.length ? 'La más antigua desde el ' + fmtF(act.map(x => x.fecha).sort()[0]) : 'Nadie en espera'}</span></div>`; }
  $('kpiMesTxt').textContent = `(${mesNom(mes)} ${anio})`;
  const fm = datos.facturas.filter(f => f.mes === mes && f.anio === anio);
  const porS = s => fm.filter(f => f.serie === s && !f.anulada); const mf = mesAFacturar(), pendFact = facturablesMes(mf.mes, mf.anio).length;
  $('kpiFacturacion').innerHTML = ['D', 'F'].map(s => { const l = porS(s); return `<div class="tarjeta clic" data-ir="facMes" data-serie="${s}" data-mes="${mes}" data-anio="${anio}" title="Ver las facturas de la serie ${s} de ${mesNom(mes)}"><span>Serie ${s} · ${SERIES_TXT[s]}</span><b>${l.length}</b> facturas<span>Total ${euros(l.reduce((a, f) => a + f.total, 0))} · cobradas ${l.filter(f => f.cobrada).length}</span></div>`; }).join('')
    + `<div class="tarjeta clic" data-ir="facturacion" title="Ir a Facturación"><span>Próxima facturación: ${mesNom(mf.mes)} ${mf.anio} (día 1)</span><b>${pendFact}</b> contratos por facturar<span>${pendFact ? 'Vaya a «Facturación» para generarlas' : 'Todo facturado'}</span></div>`;
  const pend = datos.facturas.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R');
  $('kpiPendiente').innerHTML = ['D', 'F'].map(s => { const l = pend.filter(f => f.serie === s); return `<div class="tarjeta clic" data-ir="facPend" data-serie="${s}" title="Ver las facturas pendientes de cobro de la serie ${s}"><span>Serie ${s}</span><b>${euros(l.reduce((a, f) => a + f.total, 0))}</b><span>${l.length} facturas pendientes</span></div>`; }).join('');
  const e = datos.empresa;
  $('avisoEmpresa').classList.toggle('oculto', !!(e.nombre && e.nif && e.dir));
  $('avisoEmpresa').innerHTML = 'Antes de emitir facturas, complete los <b>datos de la empresa</b> en «Ajustes».';
}

/* ---------------- COPIA AUTOMÁTICA ---------------- */
const soportaCarpeta = 'showDirectoryPicker' in window;
let carpeta = null;
function idb(modo, fn) {
  return new Promise((ok, ko) => { const r = indexedDB.open('gestionTrasterosCfg', 1); r.onupgradeneeded = () => r.result.createObjectStore('cfg'); r.onerror = () => ko(r.error);
    r.onsuccess = () => { try { const tx = r.result.transaction('cfg', modo); const q = fn(tx.objectStore('cfg')); tx.oncomplete = () => ok(q && q.result); tx.onerror = () => ko(tx.error); } catch (e) { ko(e); } }; });
}
async function cargarCarpeta() { if (!soportaCarpeta) return; try { carpeta = await idb('readonly', st => st.get('carpeta')) || null; } catch (e) { carpeta = null; } }
function estadoCarpeta() {
  const ult = datos.ultimaCopia ? ` · Última copia: ${new Date(datos.ultimaCopia).toLocaleString('es-ES')}` : '';
  $('estadoCarpeta').innerHTML = !soportaCarpeta ? 'Este navegador no permite elegir carpeta: las copias se descargarán en <b>Descargas</b>. Use Google Chrome o Microsoft Edge.' + ult
    : carpeta ? `Carpeta de copias: <b>${esc(carpeta.name)}</b>${ult}${nubeActiva() ? textoCopiaSemanal() : ''}` : '<span style="color:#b42318"><b>No hay carpeta elegida.</b> Elija una para activar la copia automática.</span>';
  const av = $('avisoCopia'); av.classList.toggle('oculto', nubeActiva() || !(soportaCarpeta && !carpeta));
  av.innerHTML = 'Copia automática desactivada: elija la carpeta de copias en «Ajustes».';
}
function pedirPermisoCarpeta() {
  if (!carpeta || !carpeta.requestPermission) return Promise.resolve(false);
  return carpeta.queryPermission({ mode: 'readwrite' }).then(p => p === 'granted' ? true : carpeta.requestPermission({ mode: 'readwrite' }).then(r => r === 'granted')).catch(() => false);
}
async function escribirFichero(n, t, dir = carpeta) { const fh = await dir.getFileHandle(n, { create: true }); const w = await fh.createWritable(); await w.write(t); await w.close(); }
let ultimaDescargaFallback = 0;
const nomCentroArch = () => 'gestion trasteros ' + centroNom(CENTRO);
async function copiaAutomatica(permiso) {
  try {
    if (nubeActiva() && !carpeta) return false; // en la nube los datos ya están guardados: la copia en carpeta es opcional
    if (!soportaCarpeta) { if (Date.now() - ultimaDescargaFallback > 600000) { ultimaDescargaFallback = Date.now(); datos.ultimaCopia = new Date().toISOString(); guardarLocal(); descargar(JSON.stringify(datos), `Copia ${nomCentroArch()} ${hoyISO()}.json`, 'application/json'); } return true; }
    if (!carpeta) { estadoCarpeta(); return false; }
    if (!(await permiso)) throw new Error('el navegador no ha dado permiso para escribir en la carpeta (pulse «Permitir» cuando se lo pida)');
    datos.ultimaCopia = new Date().toISOString(); guardarLocal();
    const t = JSON.stringify(datos);
    await escribirFichero(`Copia ${nomCentroArch()} ULTIMA.json`, t); await escribirFichero(`Copia ${nomCentroArch()} ${hoyISO()}.json`, t);
    estadoCarpeta(); return true;
  } catch (e) { const av = $('avisoCopia'); av.classList.remove('oculto'); av.innerHTML = 'ATENCIÓN: no se ha podido hacer la copia automática: ' + esc(e.message) + '. Los datos sí están guardados en el programa.'; return false; }
}


/* ---------------- REFRESCO GENERAL ---------------- */
let pestana = 'inicio';
function refrescarTodo() {
  if (typeof vistaRapidaAbierta === 'function' && vistaRapidaAbierta()) pintarVistaRapida();
  ({ inicio: refrescarInicio, caja: refrescarCaja, recibos: refrescarRecibos, clientes: refrescarClientes, trasteros: refrescarTrasteros, espera: refrescarEspera, whatsapp: refrescarWA, contratos: refrescarContratos, facturacion: () => { refrescarGeneracion(); refrescarFacturas(); }, sepa: refrescarSepa, informes: () => {}, ajustes: pintarAjustes }[pestana] || (() => {}))();
}
function pintarTextos() { const m = tieneModelo(CENTRO) || CENTRO === 'SOLOMOTOS'; $('bloqueTextoContrato').classList.toggle('oculto', m); $('notaModelo').classList.toggle('oculto', !m); [['txtContrato', 'contrato'], ['txtAsuntoC', 'asuntoContrato'], ['txtTextoC', 'textoContrato'], ['txtAsuntoF', 'asuntoFactura'], ['txtTextoF', 'textoFactura']].forEach(([i, k]) => $(i).value = texto(k)); }
function pintarAjustes() { pintarTextos(); if (typeof pintarCorreo === 'function') pintarCorreo();
  const e = datos.empresa;
  [['empNombre', 'nombre'], ['empNif', 'nif'], ['empDir', 'dir'], ['empCp', 'cp'], ['empPob', 'pob'], ['empProv', 'prov'], ['empTel', 'tel'], ['empEmail', 'email'], ['empIban', 'iban'], ['empBic', 'bic'], ['empSepaId', 'sepaId'], ['empPie', 'pie'], ['empRep', 'rep'], ['empRepDni', 'repDni'], ['empRepCargo', 'repCargo']].forEach(([i, k]) => $(i).value = e[k] || '');
  $('empIva').value = datos.iva; estadoCarpeta();
}

/* ---------------- DOCUMENTOS PDF Y ENVÍO POR CORREO ---------------- */
// El envío lo hace el asistente «Gestion Trasteros Correo» (Mac), que recibe un fichero
// de instrucciones (manifiesto) descargado en Descargas y envía cada correo por Mail.
const TEXTOS_DEF = {
  contrato: `CONTRATO DE ALQUILER DE {UNIDAD_MAY} Nº {NUMERO}

En {EMPRESA_POBLACION}, a {FECHA_FIRMA}.

REUNIDOS

De una parte, {EMPRESA}, con NIF {EMPRESA_NIF} y domicilio en {EMPRESA_DIRECCION}, en adelante «el arrendador».

De otra parte, {CLIENTE}, con NIF/NIE {CLIENTE_NIF} y domicilio en {CLIENTE_DIRECCION}, teléfono {CLIENTE_TELEFONO} y correo electrónico {CLIENTE_EMAIL}, en adelante «el arrendatario».

Ambas partes se reconocen capacidad para contratar y acuerdan las siguientes

CLÁUSULAS

PRIMERA. Objeto. El arrendador cede al arrendatario el uso del {UNIDAD} nº {NUMERO} situado en el centro {CENTRO}{SUPERFICIE}, que el arrendatario declara conocer y aceptar en su estado actual.

SEGUNDA. Duración. El contrato comienza el {FECHA_INICIO} y tiene duración mensual, prorrogándose tácitamente por meses salvo que cualquiera de las partes comunique a la otra su voluntad de darlo por terminado.

TERCERA. Precio y forma de pago. El precio es de {TOTAL_MES} euros al mes, IVA incluido, que se abonará por meses anticipados el día 1 de cada mes mediante {FORMA_PAGO}. El primer mes se abonará la parte proporcional desde la fecha de inicio.

CUARTA. Uso. El arrendatario destinará el espacio únicamente al almacenamiento de bienes de lícito comercio. Queda prohibido almacenar materiales peligrosos, inflamables, explosivos, tóxicos o perecederos, así como seres vivos, y destinarlo a vivienda o actividad comercial.

QUINTA. Protección de datos. Los datos personales del arrendatario serán tratados por el arrendador con la finalidad de gestionar el presente contrato y durante el tiempo necesario para cumplir las obligaciones legales. El arrendatario puede ejercer sus derechos dirigiéndose al domicilio del arrendador.

Y en prueba de conformidad, ambas partes firman el presente contrato en el lugar y fecha indicados.`,
  asuntoContrato: 'Contrato de alquiler {UNIDAD} nº {NUMERO} - {CENTRO}',
  textoContrato: 'Estimado/a {CLIENTE}:\n\nLe adjuntamos el contrato de alquiler del {UNIDAD} nº {NUMERO} del centro {CENTRO}.\n\nUn saludo,\n{EMPRESA}',
  asuntoFactura: 'Factura {FACTURA} - {EMPRESA}',
  textoFactura: 'Estimado/a {CLIENTE}:\n\nLe adjuntamos la factura {FACTURA} correspondiente a {PERIODO}, por importe de {TOTAL} €.\n\nUn saludo,\n{EMPRESA}'
};
const texto = k => (datos.textos && datos.textos[k]) || TEXTOS_DEF[k];
const rellenar = (t, v) => t.replace(/\{([A-Z0-9_]+)\}/g, (m, c) => v[c] != null ? v[c] : m);
const emailValido = s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim());
const num2 = n => Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true });
const fechaLarga = s => { if (!s) return ''; const [a, m, d] = s.split('-').map(Number); return `${d} de ${mesNom(m - 1).toLowerCase()} de ${a}`; };
function varsContrato(k) {
  const c = cliente(k.clienteId) || {}, e = datos.empresa, t = unidad(k.centro, k.trastero) || {}, u = nomUnidad(k.centro, k.trastero);
  return { EMPRESA: e.nombre, EMPRESA_NIF: e.nif, EMPRESA_DIRECCION: [e.dir, [e.cp, e.pob].filter(Boolean).join(' '), e.prov].filter(Boolean).join(', '), EMPRESA_POBLACION: e.pob || '________',
    CLIENTE: c.nombre || '', CLIENTE_NIF: c.nif || '________', CLIENTE_DIRECCION: [c.dir, [c.cp, c.pob].filter(Boolean).join(' '), c.prov].filter(Boolean).join(', ') || '________',
    CLIENTE_TELEFONO: c.tel || '________', CLIENTE_EMAIL: c.email || '________', CLAVE_ACCESO: c.clave || '________', UNIDAD: u, UNIDAD_MAY: u.toUpperCase(), NUMERO: k.trastero, CENTRO: centroNom(k.centro),
    SUPERFICIE: t.m2 ? `, de ${t.m2} m²` : '', M2: t.m2 || '', FECHA_INICIO: fechaLarga(k.inicio), FECHA_FIRMA: fechaLarga(k.firma || k.inicio), CONTRATO: k.codigo,
    TARIFA: num2(k.tarifa), TOTAL_MES: num2(importes(k.forma, k.tarifa).total),
    FORMA_PAGO: k.forma === 'EF' ? 'pago en efectivo en las oficinas del arrendador' : k.forma === 'SEPA' ? `domiciliación bancaria en la cuenta ${ibanOculto(c.iban) || '________'}` : `transferencia bancaria a la cuenta ${ibanBonito(e.iban) || '________'}` };
}
function varsFactura(f) {
  const e = datos.empresa;
  return { EMPRESA: e.nombre, CLIENTE: f.cli.nombre, FACTURA: f.codigo, PERIODO: `${mesNom(f.mes).toLowerCase()} de ${f.anio}`, TOTAL: num2(f.total), FECHA: fmtF(f.fecha), NUMERO: f.trastero, CENTRO: centroNom(f.centro), UNIDAD: nomUnidad(f.centro, f.trastero) };
}
function nuevoPDF() { if (!window.jspdf) throw new Error('falta el generador de PDF'); return new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }); }
function pdfContrato(k) {
  const doc = nuevoPDF(), e = datos.empresa, X = 20, W = 170, PIE = 280; let y = 18;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(e.nombre || '', X, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(`NIF ${e.nif || ''} · ${[e.dir, e.cp, e.pob].filter(Boolean).join(' ')}`, X, y + 4.5);
  doc.text(`Contrato ${k.codigo}`, X + W, y, { align: 'right' }); y += 14;
  const parrafos = rellenar(texto('contrato'), varsContrato(k)).split(/\n\s*\n/);
  parrafos.forEach((p, i) => {
    p = p.replace(/\s*\n\s*/g, ' ').trim(); if (!p) return;
    const titulo = i === 0, cab = p === p.toUpperCase() && p.length < 60;
    doc.setFont('helvetica', titulo || cab ? 'bold' : 'normal'); doc.setFontSize(titulo ? 12.5 : cab ? 10.5 : 10);
    const lineas = doc.splitTextToSize(p, W), alto = lineas.length * (titulo ? 6 : 4.6);
    if (y + alto > PIE) { doc.addPage(); y = 20; }
    if (titulo || cab) doc.text(lineas, X + W / 2, y, { align: 'center' }); else doc.text(lineas, X, y, { align: 'justify', maxWidth: W });
    y += alto + (titulo ? 6 : 3.5);
  });
  if (y + 40 > PIE) { doc.addPage(); y = 30; }
  y += 14; doc.setFont('helvetica', 'bold'); doc.setFontSize(10);
  doc.text('EL ARRENDADOR', X + 30, y, { align: 'center' }); doc.text('EL ARRENDATARIO', X + W - 30, y, { align: 'center' });
  firmaJsPDF(doc, k, X + W - 55, y + 2, 50, 22);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); y += 26;
  doc.line(X + 5, y, X + 55, y); doc.line(X + W - 55, y, X + W - 5, y);
  doc.text(e.nombre || '', X + 30, y + 5, { align: 'center' }); doc.text((cliente(k.clienteId) || {}).nombre || '', X + W - 30, y + 5, { align: 'center' });
  return doc;
}
function pdfFactura(f) {
  const doc = nuevoPDF(), e = f.emp || datos.empresa, X = 17, D = 193, rect = f.serie === 'R', B = FORMAS[f.forma] && FORMAS[f.forma].serie === 'D';
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); doc.text(e.nombre || '', X, 22);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  doc.text([`NIF: ${e.nif || ''}`, e.dir || '', [e.cp, e.pob].filter(Boolean).join(' ') + (e.prov ? ` (${e.prov})` : ''), e.tel ? 'Tel. ' + e.tel : '', e.email || ''].filter(Boolean), X, 27.5);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text(rect ? 'FACTURA RECTIFICATIVA' : 'FACTURA', D, 23, { align: 'right' });
  doc.setFontSize(9.5); const filas = [['Nº factura:', f.codigo], ['Fecha:', fmtF(f.fecha)], ['Serie:', f.serie]].concat(rect ? [['Rectifica a:', f.rectificaA]] : []).concat([['Cliente:', f.cli.codigo || '']]);
  filas.forEach(([a, b], i) => { doc.setFont('helvetica', 'normal'); doc.text(a, D - 32, 31 + i * 5, { align: 'right' }); doc.setFont('helvetica', 'bold'); doc.text(String(b), D, 31 + i * 5, { align: 'right' }); });
  let y = 62; const cl = [f.cli.nombre, f.cli.nif ? 'NIF: ' + f.cli.nif : '', f.cli.dir || '', [f.cli.cp, f.cli.pob].filter(Boolean).join(' ') + (f.cli.prov ? ` (${f.cli.prov})` : '')].filter(Boolean);
  doc.setLineWidth(0.3); doc.rect(X, y, 95, 9 + cl.length * 4.8);
  doc.setFontSize(8); doc.setFont('helvetica', 'bold'); doc.text('CLIENTE', X + 4, y + 5);
  doc.setFontSize(9.5); cl.forEach((l, i) => { doc.setFont('helvetica', i ? 'normal' : 'bold'); doc.text(l, X + 4, y + 10 + i * 4.8); });
  y += 9 + cl.length * 4.8 + 10;
  if (rect) { doc.setFont('helvetica', 'normal'); doc.text(doc.splitTextToSize(`Motivo de la rectificación: ${f.motivo}. Se anula íntegramente la factura ${f.rectificaA}.`, 176), X, y); y += 10; }
  doc.setFillColor(238, 238, 238); doc.rect(X, y, D - X, 7, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5);
  doc.text('CONCEPTO', X + 2, y + 4.8); doc.text('IMPORTE', D - 2, y + 4.8, { align: 'right' }); y += 7; doc.line(X, y, D, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  const lineas = B || (rect && f.descuento) ? [[f.concepto, f.tarifa], ['Descuento pago efectivo', -f.descuento]] : [[f.concepto, f.base]];
  lineas.forEach(([c, v]) => { const t = doc.splitTextToSize(c, 140); doc.text(t, X + 2, y + 6); doc.text(num2(v) + ' €', D - 2, y + 6, { align: 'right' }); y += 4 + t.length * 4.6; doc.setDrawColor(190); doc.line(X, y, D, y); doc.setDrawColor(0); });
  y += 8; const tx = D - 80;
  [['Base imponible', f.base], [`IVA ${String(f.ivaPct).replace('.', ',')} %`, f.cuota]].forEach(([a, v]) => { doc.text(a, tx + 2, y); doc.text(num2(v) + ' €', D - 2, y, { align: 'right' }); y += 6.5; });
  doc.setLineWidth(0.4); doc.line(tx, y - 4, D, y - 4); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.text('TOTAL FACTURA', tx + 2, y + 1.5); doc.text(num2(f.total) + ' €', D - 2, y + 1.5, { align: 'right' });
  y += 16; doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5);
  let fp = '';
  if (!rect) fp = FORMAS[f.forma].medio === 'Efectivo' ? 'Forma de pago: contado (efectivo).' : f.forma === 'SEPA' ? `Forma de pago: recibo domiciliado (adeudo SEPA) en la cuenta ${ibanOculto(f.cli.iban) || '-'}.` : `Forma de pago: transferencia bancaria a la cuenta ${ibanBonito(e.iban) || '-'}, indicando el nº de factura.`;
  if (fp) doc.text(doc.splitTextToSize(fp, 176), X, y);
  if (e.pie) { doc.setFontSize(7.5); doc.setTextColor(70); doc.line(X, 282, D, 282); doc.text(doc.splitTextToSize(e.pie, 176), X, 286); doc.setTextColor(0); }
  return doc;
}
const nombreArchivo = s => s.replace(/[^\wÁÉÍÓÚÜÑáéíóúüñ .-]/g, '').replace(/\s+/g, ' ').trim();
const espera = ms => new Promise(r => setTimeout(r, ms));
// items: [{para, asunto, texto, doc, nombre}]
async function enviarLote(items, idMsg) {
  if (!items.length) return false;
  if (typeof correoNube === 'function' && correoNube()) return enviarLoteNube(items, idMsg);
  const marca = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14), lote = [];
  for (const [i, it] of items.entries()) {
    const nombre = nombreArchivo(`${it.nombre} ${marca}${items.length > 1 ? '-' + (i + 1) : ''}.pdf`);
    if (it.bytes) guardarBytes(it.bytes, nombre); else it.doc.save(nombre); lote.push({ para: it.para.trim(), asunto: it.asunto, texto: it.texto, fichero: nombre });
    await espera(items.length > 1 ? 350 : 50);
  }
  const man = `Envio correo ${marca}.json`;
  descargar(JSON.stringify(lote), man, 'application/json');
  await espera(1500);
  const a = document.createElement('a'); a.href = 'gestiontrasteros://enviar?manifiesto=' + encodeURIComponent(man); document.body.appendChild(a); a.click(); a.remove();
  mensaje(idMsg, `Enviando ${items.length} correo(s) con Mail… Al terminar, el Mac mostrará un aviso. (Si no ocurre nada, instale el «Asistente de correo»: Ajustes → Correo electrónico).`);
  return true;
}
function enviarContrato(k, idMsg) {
  const c = cliente(k.clienteId) || {};
  if (!emailValido(c.email)) { alert(`El cliente ${c.nombre} no tiene un email válido en su ficha. Complételo para poder enviarle el contrato.`); return; }
  if (!datos.empresa.nombre) { alert('Complete primero los datos de la empresa en «Ajustes».'); return; }
  if (!k.firmaCliente && !confirmar('Este contrato todavía no lo ha firmado el cliente. ¿Enviarlo igualmente sin firma?\n\n(Para firmarlo, pulse «Cancelar» y después «Firmar contrato».)')) return;
  if (k.contratoEnviado && !confirmar(`Este contrato ya se envió el ${fmtF(k.contratoEnviado.fecha)} a ${k.contratoEnviado.email}. ¿Enviarlo otra vez?`)) return;
  const p = pedirPermisoCarpeta(), v = varsContrato(k);
  contratoPDF(k).then(bytes => enviarLote([{ para: c.email, asunto: rellenar(texto('asuntoContrato'), v), texto: rellenar(texto('textoContrato'), v), bytes, nombre: `Contrato ${k.codigo} ${k.trastero}` }], idMsg)).then(r => { if (!r || (Array.isArray(r) && !r.length)) return;
    k.contratoEnviado = { fecha: hoyISO(), email: c.email }; guardarLocal(); copiaAutomatica(p); refrescarTodo(); }).catch(er => alert('No se pudo generar el contrato: ' + er.message));
}
function enviarFacturas(lista, idMsg) {
  lista = lista.filter(f => f.serie === 'F' && !f.anulada);
  const conEmail = lista.filter(f => emailValido((cliente(f.clienteId) || {}).email)), sin = lista.filter(f => !emailValido((cliente(f.clienteId) || {}).email));
  const ya = conEmail.filter(f => f.enviada);
  if (!lista.length) return mensaje(idMsg, 'No hay facturas de domiciliación o transferencia (serie F) que enviar.', false);
  let pend = conEmail.filter(f => !f.enviada);
  if (ya.length && confirmar(`${ya.length} de estas facturas ya se enviaron. ¿Volver a enviarlas también?`)) pend = conEmail;
  if (!pend.length) return mensaje(idMsg, sin.length ? `Ninguna factura con email pendiente de enviar. ${sin.length} cliente(s) sin email: ${sin.map(f => f.cli.nombre).join(', ')}.` : 'Todas las facturas ya estaban enviadas.', false);
  if (!confirmar(`Se van a enviar por email ${pend.length} factura(s) por ${euros(pend.reduce((s, f) => s + f.total, 0))}.${sin.length ? `\n\n${sin.length} cliente(s) no tienen email y no se les enviará: ${sin.slice(0, 8).map(f => f.cli.nombre).join(', ')}${sin.length > 8 ? '…' : ''}` : ''}\n\n¿Continuar?`)) return;
  const p = pedirPermisoCarpeta();
  Promise.all(pend.map(async f => { const v = varsFactura(f); return { para: (cliente(f.clienteId) || {}).email, asunto: rellenar(texto('asuntoFactura'), v), texto: rellenar(texto('textoFactura'), v), bytes: await facturaPDF(f), nombre: `Factura ${f.codigo}` }; }))
  .then(items => enviarLote(items, idMsg)).then(r => { if (!r) return; (Array.isArray(r) ? r.map(i => pend[i]) : pend).forEach(f => f.enviada = { fecha: hoyISO(), email: (cliente(f.clienteId) || {}).email }); guardarLocal(); copiaAutomatica(p); refrescarTodo();
    if (sin.length) setTimeout(() => alert(`Sin email (no enviadas): ${sin.map(f => f.cli.nombre + ' (' + f.codigo + ')').join(', ')}`), 300); }).catch(er => alert('No se pudieron preparar las facturas: ' + er.message));
}


/* ---------------- CONTRATO A PARTIR DEL MODELO PDF DE CADA CENTRO ---------------- */
const MODELOS_PDF = { MITRASTERO: '__PDF_MITRASTERO__', HIPPOBOX: '__PDF_HIPPOBOX__', FAC_MITRASTERO: '__PDF_FAC_MITRASTERO__', FAC_HIPPOBOX: '__PDF_FAC_HIPPOBOX__' };
const CAMPOS_PDF = __CAMPOS_PDF__;
const MESES_TIT = MESES.map(m => m[0] + m.slice(1).toLowerCase());
const b64aBytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
// Solo caracteres que admiten las fuentes estándar del PDF (WinAnsi)
const WIN = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const limpiaPdf = s => String(s == null ? '' : s).normalize('NFC').split('').map(ch => (ch.charCodeAt(0) < 256 || WIN.includes(ch)) ? ch : ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\xff]/g, '?')).join('');
function varsModelo(k) {
  const c = cliente(k.clienteId) || {}, e = datos.empresa, t = unidad(k.centro, k.trastero) || {}, f = (k.firma || k.inicio || hoyISO()).split('-');
  const lista = r2(k.tarifa * (1 + datos.iva / 100)), ini = (k.inicio || '').split('-');
  const forma = { EF: 'Efectivo', SEPA: 'Domiciliación bancaria', TR: 'Transferencia bancaria' }[k.forma];
  return { CONTRATO: k.codigo, NUMERO: k.trastero, CLIENTE: c.nombre || '', CLIENTE_NIF: c.nif || '', CLIENTE_DIR: c.dir || '', CLIENTE_POB: c.pob || '', CLIENTE_CP: c.cp || '', CLIENTE_PROV: c.prov || '',
    CLIENTE_TEL: c.tel || '', CLIENTE_TEL2: c.tel2 || '', CLIENTE_EMAIL: c.email || '', CLAVE: c.clave || '',
    CLIENTE_DIR_COMPLETA: [c.dir, [c.cp, c.pob].filter(Boolean).join(' ') + (c.prov ? `(${c.prov})` : '')].filter(Boolean).join(' ') || '________',
    CLIENTE_BIC: k.forma === 'SEPA' ? (c.bic || '') : '', CLIENTE_IBAN: k.forma === 'SEPA' ? ibanBonito(c.iban) : '',
    FECHA_INICIO_CORTA: ini.length === 3 ? `${ini[2]}-${ini[1]}-${ini[0]}` : '', M2: String(t.m2 || '').replace(',', '.'),
    PRECIO_LISTA: lista.toFixed(2), PROMOCION: k.forma === 'EF' ? 'PAGO EFECTIVO' : 'Sin Oferta', PRECIO_DTO: k.forma === 'EF' ? r2(k.tarifa).toFixed(2) + '€' : '',
    TARIFA_COMA: num2(k.tarifa), FORMA_PAGO_TXT: forma,
    FORMA_PAGO_FRASE: k.forma === 'EF' ? 'Efectivo' : k.forma === 'SEPA' ? `domiciliación bancaria en la cuenta ${ibanBonito(c.iban) || '________'}` : `transferencia bancaria a la cuenta ${ibanBonito(e.iban) || '________'}`,
    DIA: String(Number(f[2])), DIA2: f[2], MES_NOMBRE: MESES_TIT[Number(f[1]) - 1], ANIO: f[0] };
}
async function pdfContratoModelo(k) { const pdf = await rellenarModelo(k.centro, varsModelo(k), true); await firmaModelo(pdf, k.centro, k); return await pdf.save(); }
// Rellena la plantilla «clave» con las variables v; devuelve el PDFDocument (sin guardar si docSolo)
async function rellenarModelo(clave, v, docSolo) {
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const pdf = await PDFDocument.load(b64aBytes(MODELOS_PDF[clave]));
  const fuentes = { 'Helvetica': await pdf.embedFont(StandardFonts.Helvetica), 'Helvetica-Bold': await pdf.embedFont(StandardFonts.HelveticaBold), 'Helvetica-Oblique': await pdf.embedFont(StandardFonts.HelveticaOblique) };
  const paginas = pdf.getPages(), negro = rgb(0, 0, 0);
  for (const c of CAMPOS_PDF[clave]) {
    const pg = paginas[c.p], font = fuentes[c.f]; let size = c.s;
    const txt = limpiaPdf(rellenar(c.t, v)); if (!txt.trim()) continue;
    if (c.parrafo) {   // texto que continúa en varias líneas
      const dcha = c.parrafo.x1 + c.parrafo.ancho, palabras = txt.split(/\s+/); let linea = '', x = c.x, y = c.y, n = 0;
      const pinta = () => { pg.drawText(linea, { x, y, size, font, color: negro }); n++; y -= c.parrafo.alto; x = c.parrafo.x1; linea = ''; };
      for (const p of palabras) { const prueba = linea ? linea + ' ' + p : p; if (font.widthOfTextAtSize(prueba, size) > dcha - x && linea) { pinta(); if (n >= c.parrafo.lineas) break; linea = p; } else linea = prueba; }
      if (linea && n < c.parrafo.lineas) pinta();
      continue;
    }
    if (c.max) while (font.widthOfTextAtSize(txt, size) > c.max && size > 6.5) size -= 0.25;
    const w = font.widthOfTextAtSize(txt, size), x = c.der != null ? c.der - w : c.cen != null ? c.cen - w / 2 : c.x;
    pg.drawText(txt, { x, y: c.y, size, font, color: c.col ? rgb(...c.col) : negro });
  }
  return docSolo ? pdf : await pdf.save();
}
// ---- Facturas con el modelo del centro
const p2 = n => (Number(n) || 0).toFixed(2);
function varsFacturaModelo(f) {
  const c = cliente(f.clienteId) || {}, k = contrato(f.contratoId) || {}, rect = f.serie === 'R', [a, m, d] = f.fecha.split('-');
  const pct = f.descuento && f.tarifa ? Math.abs(f.descuento / f.tarifa * 100) : 0;
  return { FECHA_CORTA: `${d}-${m}-${a}`, FACTURA: f.codigo, TITULO: rect ? 'Factura rectificativa' : 'Factura',
    CLIENTE: f.cli.nombre, CLIENTE_NIF: f.cli.nif || '', CLIENTE_DIR: f.cli.dir || '', CLIENTE_POB: f.cli.pob || '', CLIENTE_CP: f.cli.cp || '', CLIENTE_PROV: f.cli.prov || '',
    CLIENTE_TEL: c.tel || '', CLIENTE_EMAIL: c.email || '', CLAVE: c.clave || '', CONTRATO: k.codigo || '',
    PAGO: rect ? 'Rectificativa' : ({ EF: 'Efectivo', SEPA: 'Domiciliación bancaria', TR: 'Transferencia bancaria' }[f.forma] || ''),
    CONCEPTO: rect ? `Rectifica la factura ${f.rectificaA} (${f.motivo}) - ${f.concepto}` : f.concepto,
    IMPORTE_P: p2(f.descuento ? f.tarifa : f.base), PCT_FIN: pct ? num2(pct) : '', IMP_FIN: f.descuento ? p2(f.descuento) + ' €' : '',
    BASE_P: p2(f.base), IVA_PCT: num2(f.ivaPct), CUOTA_P: p2(f.cuota), TOTAL_P: p2(f.total) };
}
const tieneModeloFactura = cid => tieneModelo('FAC_' + cid);
async function facturaPDF(f) { return tieneModeloFactura(f.centro) ? await rellenarModelo('FAC_' + f.centro, varsFacturaModelo(f)) : new Uint8Array(pdfFactura(f).output('arraybuffer')); }
// Une varias facturas en un solo PDF y lo abre para imprimir
async function abrirFacturasPDF(lista) {
  const { PDFDocument } = window.PDFLib, final = await PDFDocument.create();
  for (const f of lista) { const d = await PDFDocument.load(await facturaPDF(f)); (await final.copyPages(d, d.getPageIndices())).forEach(p => final.addPage(p)); }
  const url = URL.createObjectURL(new Blob([await final.save()], { type: 'application/pdf' }));
  const w = window.open(url, '_blank'); if (!w) guardarBytes(await final.save(), `Facturas ${hoyISO()}.pdf`);
}
const tieneModelo = cid => !!(MODELOS_PDF[cid] && MODELOS_PDF[cid].length > 100);
// Devuelve los bytes del PDF del contrato (modelo del centro o, si no hay, texto editable)
/* ---------------- CONTRATOS DE SOLOMOTOS (plaza de garaje / almacén) ---------------- */
let FIRMA_SOLOMOTOS = '__FIRMA_SOLOMOTOS__';
function textoContratoSolomotos(k) {
  const c = cliente(k.clienteId) || {}, e = datos.empresa, plaza = tipoUnidad(k.centro, k.trastero) === 'plaza';
  const n = String(k.trastero).replace(/^[A-Z]+0*/i, '') || k.trastero, hueco = '________________________';
  const dirCli = [c.dir, [c.cp, c.pob].filter(Boolean).join(' '), c.prov && c.prov !== c.pob ? c.prov : ''].filter(Boolean).join(', ');
  const dirEmp = [e.dir, [e.cp, e.pob].filter(Boolean).join(' '), e.prov && e.prov !== e.pob ? e.prov : ''].filter(Boolean).join(', ');
  const imp = importes(k.forma, k.tarifa).total, impTxt = euros(imp).replace(/\s*€$/, '');
  const obj = plaza ? `la plaza de garaje nº ${n}` : `el almacén nº ${n}`, OBJ = plaza ? `PLAZA DE GARAJE Nº ${n}` : `ALMACÉN Nº ${n}`;
  const local = plaza ? 'local nº 4' : 'local nº 5', llaves = plaza ? 'el mando de acceso al garaje' : 'las llaves del almacén';
  const ibanCli = c.iban ? ibanBonito(c.iban) : '', ibanEmp = e.iban ? ibanBonito(e.iban) : '';
  const pago = k.forma === 'SEPA' ? `El pago se efectuará mediante domiciliación bancaria en la cuenta ${ibanCli || hueco} de la que es titular el arrendatario, quien autoriza a la parte arrendadora a cargar en ella los recibos correspondientes.`
    : k.forma === 'TR' ? `El pago se efectuará mediante transferencia bancaria a la cuenta ${ibanEmp || hueco} de la parte arrendadora, indicando el número de ${plaza ? 'plaza' : 'almacén'}.`
    : 'El pago se efectuará en efectivo en la oficina del centro, que entregará el correspondiente justificante.';
  const rep = e.rep ? `, representada en este acto por ${e.rep}${e.repDni ? ', con D.N.I. ' + e.repDni : ''}${e.repCargo ? ', en su condición de ' + e.repCargo : ''}` : '';
  const P = [];
  const t = (x, o = {}) => P.push(Object.assign({ t: x }, o));
  t(`CONTRATO DE ARRENDAMIENTO DE ${OBJ}`, { tit: true });
  t(`En Badajoz, a ${fechaLarga(k.firma || k.inicio)}.`, { der: true });
  t('REUNIDOS', { cab: true });
  t(`De una parte, ${c.nombre || hueco}, mayor de edad, con domicilio en ${dirCli || hueco} y D.N.I./N.I.F. ${c.nif || hueco}${c.tel ? ', teléfono ' + c.tel : ''}${c.email ? ' y correo electrónico ' + c.email : ''}, en calidad de ARRENDATARIO.`);
  t(`Y de otra, ${e.nombre || hueco}, con N.I.F. ${e.nif || hueco} y domicilio social en ${dirEmp || hueco}${rep}, en calidad de ARRENDADOR.`);
  t('Ambas partes se reconocen capacidad legal suficiente para otorgar el presente contrato y');
  t('DECLARAN', { cab: true });
  t(`PRIMERO.- Que ${e.nombre || 'la parte arrendadora'} es titular de ${obj}, sito en la Avenida de Colón nº 20, ${local}, de Badajoz, objeto del presente contrato de arrendamiento.`);
  t(`SEGUNDO.- Que ${c.nombre || 'el arrendatario'}, en lo sucesivo el arrendatario, está interesado en alquilar ${plaza ? 'dicha plaza de garaje, que afirma conocer y encuentra adecuada' : 'dicho almacén, que afirma conocer y encuentra adecuado'} para el fin del contrato.`);
  t(`TERCERO.- Que ambas partes acuerdan suscribir el presente CONTRATO DE ARRENDAMIENTO DE ${OBJ}, con arreglo a las siguientes`);
  t('CLÁUSULAS', { cab: true });
  const cl = []; const C = (tit, ...ps) => cl.push([tit, ps]);
  C('LEGISLACIÓN APLICABLE', 'El presente contrato se regirá por la voluntad de las partes y, supletoriamente, por las reglas del Código Civil.');
  if (plaza) C('OBJETO DEL ARRENDAMIENTO Y DESTINO', `El objeto del contrato es el arrendamiento de la plaza de garaje nº ${n}. El destino principal del arrendamiento es el estacionamiento de vehículos y la plaza sólo podrá dedicarse al destino pactado.`,
    'La parte arrendataria se obliga a aparcar su vehículo dentro de los límites señalados por la plaza descrita, sin perturbar los espacios colindantes ni ocupar las vías de acceso, de tránsito o de maniobra, y deberá respetar las normas de la Comunidad de Propietarios relativas a la utilización de las plazas de garaje.');
  else C('OBJETO DEL ARRENDAMIENTO Y DESTINO', `El objeto del contrato es el arrendamiento del almacén nº ${n}, que se destinará exclusivamente al almacenamiento de bienes muebles no degradables. Queda totalmente prohibido utilizar el inmueble como vivienda, aunque sea temporalmente.`,
    'El arrendatario declara conocer desde este momento su uso, extensión, características y servicios comunes, y deberá cumplir las obligaciones que los Estatutos de la Comunidad de Propietarios y las Ordenanzas Municipales establezcan en la materia.');
  C('DURACIÓN Y RESCISIÓN', `Este contrato tiene una duración de un año a contar desde el ${fechaLarga(k.inicio)}. Finalizado ese plazo, se prorrogará tácitamente por periodos anuales.`,
    'El presente contrato podrá ser rescindido por cualquiera de las partes comunicándolo a la otra con un mes de antelación, sin que se genere indemnización alguna.',
    `Llegado ese momento, el arrendatario deberá dejar libre ${plaza ? 'la plaza' : 'el almacén'} y entregar ${llaves} a la parte arrendadora.`);
  C('RENTA', `El precio del presente arrendamiento es de ${impTxt} euros mensuales, IVA incluido, a pagar por adelantado durante la primera semana de cada mes. ${pago}`,
    'Dentro de este importe se incluyen los gastos de comunidad y los tributos municipales.',
    'La renta será revisada cada año de acuerdo con el Índice de Precios al Consumo que publique el Instituto Nacional de Estadística u organismo que lo sustituya.');
  C('CESIÓN Y SUBARRIENDO', `Se prohíbe la cesión o el subarriendo ${plaza ? 'de la plaza de garaje descrita' : 'del almacén descrito'}, salvo autorización expresa y por escrito de la parte arrendadora.`);
  if (plaza) C('MANTENIMIENTO Y OBRAS', 'La parte arrendadora está obligada a realizar todas las reparaciones necesarias a fin de conservar la plaza de garaje en estado de servir al uso a que se destina.',
    'El arrendatario mantendrá la plaza limpia de manchas de aceite o residuos que puedan dañarla. Queda terminantemente prohibido lavar el vehículo en el garaje.',
    'Se prohíbe expresamente al arrendatario realizar cualquier tipo de obra o modificación en la plaza de garaje, así como instalar mecanismos de cierre o soportes para bicicletas, sin el consentimiento de la propiedad.');
  else C('MANTENIMIENTO Y OBRAS', 'La parte arrendadora está obligada a realizar todas las reparaciones necesarias a fin de conservar el almacén en estado de servir al uso a que se destina.',
    'El arrendatario mantendrá el almacén limpio de manchas o residuos que puedan dañar el recinto y las zonas comunes. Queda terminantemente prohibido almacenar materiales combustibles o inflamables.',
    'Se prohíbe expresamente al arrendatario realizar cualquier tipo de obra o modificación en el almacén o en sus instalaciones, especialmente en la instalación eléctrica, no pudiendo conectar aparatos eléctricos.');
  C('ADQUISICIÓN PREFERENTE', `El arrendatario no tendrá derecho de adquisición preferente en caso de venta ${plaza ? 'de la plaza de garaje' : 'del inmueble'}.`,
    `La parte arrendadora notificará al arrendatario la venta con un mes de antelación a su formalización, para que pueda dejar libre ${plaza ? 'la plaza' : 'el almacén'} o firmar con el comprador un nuevo contrato de alquiler.`);
  C('RESOLUCIÓN DEL CONTRATO', `La falta de pago de una mensualidad, así como el incumplimiento por parte del arrendatario de las normas de la Comunidad de Propietarios relativas a la utilización ${plaza ? 'del garaje' : 'del almacén'} y de los demás elementos comunes de la finca, dará lugar a la resolución de este contrato. Si el arrendatario no deja libre ${plaza ? 'la plaza' : 'el almacén'}, la parte arrendadora podrá retirar ${plaza ? 'el vehículo' : 'las pertenencias'} a costa del arrendatario, quien se hará cargo de los gastos y perjuicios que de ello se deriven.`);
  C('RESPONSABILIDAD', plaza ? 'En caso de robo, incendio o vandalismo, la parte arrendadora no se hace responsable del vehículo ni de los objetos depositados en su interior.' : 'En caso de robo, incendio, inundación o vandalismo, la parte arrendadora no se hace responsable de los objetos depositados en el almacén.');
  C('JURISDICCIÓN', 'Las partes se someten a los Juzgados y Tribunales del lugar donde radica el inmueble.');
  C('PROTECCIÓN DE DATOS', 'El arrendatario autoriza expresamente a la parte arrendadora al tratamiento de las imágenes grabadas por los sistemas de videovigilancia instalados en el interior del local y en sus zonas de acceso, por motivos de seguridad.',
    `Los datos personales del arrendatario serán tratados por ${e.nombre || 'la parte arrendadora'} con la única finalidad de gestionar el presente contrato, de acuerdo con el Reglamento (UE) 2016/679 y la Ley Orgánica 3/2018. El arrendatario podrá ejercer sus derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad dirigiéndose al domicilio de la parte arrendadora.`);
  cl.forEach(([tit, ps], i) => { t(`${i + 1}.- ${tit}`, { cl: true }); ps.forEach(x => t(x)); });
  t('Y en prueba de conformidad, ambas partes firman el presente contrato por duplicado y rubrican todas sus páginas en el lugar y fecha indicados en el encabezamiento.', { esp: true });
  return { P, c, e, OBJ };
}
function pdfContratoSolomotos(k) {
  const { P, c, e } = textoContratoSolomotos(k), doc = nuevoPDF(), X = 25, W = 160, PIE = 262;
  let y = 28;
  const firmaPie = () => { try { doc.addImage(FIRMA_SOLOMOTOS, 'JPEG', X, 268, 30, 20); } catch (er) {} firmaJsPDF(doc, k, X + W - 30, 268, 30, 20); };
  P.forEach((p, ip) => {
    const sig = P[ip + 1], extra = p.cl && sig ? doc.setFont('helvetica', 'normal').setFontSize(10.5).splitTextToSize(sig.t, W).length * 4.94 + 1.2 : 0;
    const tam = p.tit ? 13 : p.cab ? 11.5 : p.cl ? 10.5 : 10.5;
    doc.setFont('helvetica', p.tit || p.cab || p.cl ? 'bold' : 'normal'); doc.setFontSize(tam);
    const lin = doc.splitTextToSize(p.t, W), alto = lin.length * (tam * 0.47), antes = p.cab ? 5 : p.cl ? 3 : p.esp ? 6 : 0;
    if (y + antes + alto + extra > PIE) { firmaPie(); doc.addPage(); y = 25; } else y += antes;
    if (p.tit) { doc.text(lin, X + W / 2, y, { align: 'center' }); const w = doc.getTextWidth(p.t); doc.setLineWidth(0.3); doc.line(X + W / 2 - w / 2, y + 1.3, X + W / 2 + w / 2, y + 1.3); y += alto + 8; return; }
    if (p.cab) { doc.text(lin, X + W / 2, y, { align: 'center' }); y += alto + 3; return; }
    if (p.der) { doc.text(lin, X + W, y, { align: 'right' }); y += alto + 5; return; }
    doc.text(lin, X, y, { align: p.cl ? 'left' : 'justify', maxWidth: W }); y += alto + (p.cl ? 1.2 : 2.8);
  });
  if (y + 55 > 285) { firmaPie(); doc.addPage(); y = 30; } else y += 12;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5);
  doc.text('EL ARRENDADOR', X + 35, y, { align: 'center' }); doc.text('EL ARRENDATARIO', X + W - 35, y, { align: 'center' });
  try { doc.addImage(FIRMA_SOLOMOTOS, 'JPEG', X + 15, y + 3, 40, 27); } catch (er) {}
  firmaJsPDF(doc, k, X + W - 60, y + 3, 50, 28);
  y += 34; doc.setLineWidth(0.2); doc.line(X + 5, y, X + 65, y); doc.line(X + W - 65, y, X + W - 5, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  doc.text(doc.splitTextToSize((e.nombre || '') + (e.rep ? '\np.p. ' + e.rep : ''), 62), X + 35, y + 4.5, { align: 'center' });
  doc.text(doc.splitTextToSize(c.nombre || '', 62), X + W - 35, y + 4.5, { align: 'center' });
  const np = doc.getNumberOfPages();
  for (let i = 1; i <= np; i++) { doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(120); doc.text(`Contrato ${k.codigo} · ${k.trastero} · Página ${i} de ${np}`, X + W, 290, { align: 'right' }); doc.setTextColor(0); }
  return doc;
}
async function contratoPDF(k) { if (k.centro === 'SOLOMOTOS') return new Uint8Array(pdfContratoSolomotos(k).output('arraybuffer')); return tieneModelo(k.centro) ? await pdfContratoModelo(k) : new Uint8Array(pdfContrato(k).output('arraybuffer')); }
const guardarBytes = (bytes, nombre) => descargar(bytes, nombre, 'application/pdf');

/* ================== EVENTOS ================== */
const quitarCargando = () => { const c = document.getElementById('cargando'); if (c) c.remove(); };
function pantallaCentros() {
  quitarCargando();
  const capa = document.createElement('div'); capa.className = 'capa'; capa.style.background = '#1f3a5f'; capa.id = 'selCentro';
  if (nubeActiva()) return pantallaCentrosNube(capa);
  const tarj = centrosIniciales().map(c => { let d = null; try { d = leerGuardado(CLAVE_BASE + c.id); } catch (e) {}
    const emp = d && d.empresa && d.empresa.nombre, n = d ? d.contratos.filter(k => !k.fin || k.fin >= hoyISO()).length : 0;
    return `<button class="centroBtn" data-c="${c.id}"><b>${esc(c.nombre)}</b><span>${emp ? esc(emp) : 'Empresa sin configurar'}</span><span>${d ? n + ' contratos vigentes' : 'Sin datos todavía'}</span></button>`; }).join('');
  capa.innerHTML = `<img src="__LOGO_GRANDE__" alt="" class="marcaAgua"><div class="modal" style="width:min(720px,94vw);text-align:center;position:relative;z-index:1"><img src="__ICONO__" alt="" style="width:110px;height:110px;margin:4px auto 0;display:block"><h3 style="font-size:20px">Gestión Trasteros</h3><p class="nota" style="margin-top:0">Elija el centro con el que va a trabajar</p><div class="centros">${tarj}</div></div>`;
  document.body.appendChild(capa);
  capa.onclick = e => { const b = e.target.closest('.centroBtn'); if (!b) return; capa.remove(); arrancar(b.dataset.c); };
}
function pantallaCentrosNube(capa) {
  const lista = centrosIniciales().filter(c => misCentros.includes(c.id));
  const tarj = lista.map(c => `<button class="centroBtn" data-c="${c.id}"><b>${esc(c.nombre)}</b><span>Entrar</span></button>`).join('');
  capa.innerHTML = `<img src="__LOGO_GRANDE__" alt="" class="marcaAgua"><div class="modal" style="width:min(720px,94vw);text-align:center;position:relative;z-index:1"><img src="__ICONO__" alt="" style="width:110px;height:110px;margin:4px auto 0;display:block"><h3 style="font-size:20px">Gestión Trasteros</h3>
    <p class="nota" style="margin-top:0">${lista.length ? 'Elija el centro con el que va a trabajar' : 'Su usuario todavía no tiene ningún centro asignado. Pida acceso a la administradora.'}</p><div class="centros">${tarj}</div>
    <p class="nota" style="margin-top:14px">Usuario: <b>${esc(yo.email)}</b>${soyAdmin ? ' (administrador)' : ''}</p>
    <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${soyAdmin ? '<button class="btn sec" id="btnUsuarios">Usuarios y permisos</button>' : ''}<button class="btn sec" id="btnSalir">Cerrar sesión</button></div></div>`;
  document.body.appendChild(capa);
  capa.onclick = e => { const b = e.target.closest('.centroBtn'); if (b) { if (tocaCopiaSemanal()) copiaSemanal(pedirPermisoCarpeta()); capa.remove(); entrarCentro(b.dataset.c); return; }
    if (e.target.id === 'btnUsuarios') pantallaUsuarios(); if (e.target.id === 'btnSalir') cerrarSesion(); };
}
// Al abrir, ocupar toda la pantalla en la que está la ventana (sin pasar a pantalla completa)
function maximizarVentana() {
  try { const sc = window.screen, x = sc.availLeft || 0, y = sc.availTop || 0, w = sc.availWidth, h = sc.availHeight;
    if (window.outerWidth < w - 20 || window.outerHeight < h - 20) { window.moveTo(x, y); window.resizeTo(w, h); } } catch (e) {}
}
async function iniciar() {
  maximizarVentana();
  if (nubeActiva()) {
    try { await pantallaLogin(); await cargarPermisos(); try { await sincronizarRecursos(); } catch (e) { console.warn('recursos', e); } await cargarCarpeta(); }
    catch (e) { quitarCargando(); alert('No se pudo conectar con la nube: ' + (e.message || e) + '\n\nCompruebe la conexión a internet y vuelva a abrir el programa.'); return; }
  }
  pantallaCentros();
}
let arrancado = false;
async function cambiarCentro() {
  cerrarVistaRapida();
  if (nubeActiva()) { if (!(await esperarGuardado())) return; if (canal) { sb.removeChannel(canal); canal = null; } snap = null; nError = null; }
  waEnviados = {}; waEnCurso = false; waLista = []; if ($('waClienteDL')) { $('waClienteDL').innerHTML = ''; $('waCliente').value = ''; }
  document.querySelectorAll('.capa').forEach(c => c.remove()); // cierra cualquier ficha o formulario abierto
  if (!nubeActiva()) try { guardarLocal(); } catch (e) {}
  pantallaCentros();
}
function arrancar(cid, yaCargado) {
  quitarCargando();
  CENTRO = cid; CLAVE = CLAVE_BASE + cid;
  if (!yaCargado) cargar();
  $('centroActual').textContent = centroNom(cid) + (datos.empresa.nombre ? ' · ' + datos.empresa.nombre : '');
  // Cambiar de centro SIN recargar la página (recargar fallaba en el Mac al abrir el programa desde la carpeta Descargas)
  $('btnCambiarCentro').onclick = cambiarCentro;
  $('btnVistaRapida').onclick = () => abrirVistaRapida();
  document.title = 'Gestión Trasteros · ' + centroNom(cid);
  const pl = hayPlazas();
  document.querySelector('#menu button[data-tab="trasteros"]').textContent = pl ? 'Trasteros y plazas' : 'Trasteros';
  $('tituloTrasteros').textContent = pl ? 'Trasteros y plazas de aparcamiento' : 'Trasteros';
  $('btnNuevoTrastero').textContent = pl ? '+ Nueva unidad' : '+ Nuevo trastero';
  const selCentros = (id, todos) => $(id).innerHTML = (todos ? '<option value="">Todos los centros</option>' : '') + datos.centros.map(c => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('');
  ['conCentro', 'genCentro', 'facCentro', 'infCentro'].forEach(i => selCentros(i, true)); selCentros('traCentro');
  ['conCentro', 'genCentro', 'facCentro', 'infCentro', 'traCentro'].forEach(i => { $(i).value = i === 'traCentro' ? cid : ''; $(i).closest('div').classList.add('oculto'); });
  const ops = MESES.map((m, i) => `<option value="${i}">${mesNom(i)}</option>`).join('');
  $('genMes').innerHTML = ops; $('sepMes').innerHTML = ops; $('facMes').innerHTML = '<option value="">Todos</option>' + ops;
  const h = new Date();
  const mf = mesAFacturar();
  $('genMes').value = mf.mes; $('genAnio').value = mf.anio; $('genFecha').value = iso(mf.anio, mf.mes, 1);
  const pendSepa = datos.facturas.filter(f => f.forma === 'SEPA' && !f.remesa && !f.cobrada && !f.anulada && f.serie === 'F').sort((a, b) => (b.anio * 12 + b.mes) - (a.anio * 12 + a.mes))[0];
  $('sepMes').value = pendSepa ? pendSepa.mes : mf.mes; $('sepAnio').value = pendSepa ? pendSepa.anio : mf.anio; $('sepFecha').value = fechaCargoDef();
  $('facMes').value = h.getMonth(); $('facAnio').value = h.getFullYear();
  $('infDesde').value = iso(h.getFullYear(), 0, 1); $('infHasta').value = hoyISO();

  const irA = tab => document.querySelector(`#menu button[data-tab="${tab}"]`).click();
  if (!arrancado) $('tab-inicio').addEventListener('click', e => { const t = e.target.closest('.tarjeta.clic'); if (!t) return; const d = t.dataset;
    if (d.ir === 'facMes' || d.ir === 'facPend') {
      $('facSerie').value = d.serie; $('facCentro').value = ''; $('facBuscar').value = '';
      if (d.ir === 'facMes') { $('facMes').value = d.mes; $('facAnio').value = d.anio; $('facCobro').value = ''; }
      else { $('facMes').value = ''; $('facAnio').value = ''; $('facCobro').value = 'pend'; }
      irA('facturacion'); verSubFac('tab-facturas');
    } else { irA(d.ir); if (d.ir === 'facturacion') verSubFac('bloqueGenerar'); }
  });
  $('menu').onclick = e => { const b = e.target.closest('button'); if (!b) return; pestana = b.dataset.tab;
    document.querySelectorAll('#menu button').forEach(x => x.classList.toggle('activo', x === b));
    document.querySelectorAll('main > section').forEach(s => s.classList.toggle('oculto', s.id !== 'tab-' + pestana)); refrescarTodo(); window.scrollTo(0, 0); };

  // Clientes
  if (!arrancado) activarLista(LISTA_CLI); // una sola vez, aunque se cambie de centro
  $('cliBuscar').oninput = refrescarClientes; $('cliFiltro').onchange = refrescarClientes;
  $('btnNuevoCliente').onclick = () => formCliente();
  $('tablaClientes').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const c = cliente(b.dataset.id);
    if (b.dataset.a === 'ficha') fichaCliente(c.id); else if (b.dataset.a === 'editar') formCliente(c); else if (b.dataset.a === 'contrato') formContrato(null, { clienteId: c.id });
    else if (b.dataset.a === 'borrar' && confirmar(`¿Borrar el cliente ${c.nombre}? (no tiene contratos)`)) { datos.clientes = datos.clientes.filter(x => x !== c); cambios(); } };
  $('btnDupClientes').onclick = revisarDuplicados;
  $('btnCsvClientes').onclick = () => csv([['Código', 'Nombre', 'NIF', 'Dirección', 'CP', 'Población', 'Provincia', 'Teléfono', 'Teléfono 2', 'Email', 'IBAN', 'Observaciones'], ...datos.clientes.map(c => [c.codigo, c.nombre, c.nif, c.dir, c.cp, c.pob, c.prov, c.tel, c.tel2, c.email, c.iban, c.obs])], `Clientes ${hoyISO()}.csv`);

  // Trasteros
  $('traCentro').onchange = refrescarTrasteros; $('traFiltro').onchange = refrescarTrasteros;
  $('btnNuevoTrastero').onclick = () => formTrastero($('traCentro').value);
  $('tablaTrasteros').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const cid = $('traCentro').value, c = centro(cid), t = c.trasteros.find(x => x.num === b.dataset.n);
    if (b.dataset.a === 'editar') formTrastero(cid, t); else if (b.dataset.a === 'alquilar') formContrato(null, { centro: cid, trastero: t.num });
    else if (b.dataset.a === 'borrar' && confirmar(`¿Eliminar el trastero ${t.num} de ${c.nombre}?`)) { c.trasteros = c.trasteros.filter(x => x !== t); cambios(); } };
  $('btnTarifaLote').onclick = () => { const cid = $('traCentro').value;
    formulario('Asignar tarifa a varios trasteros de ' + centroNom(cid), [{ k: 'lista', l: 'Números (separados por comas o rangos con guion, ej.: A01-A12, B05)', req: true, col: 6 }, { k: 'tarifa', l: 'Tarifa mensual sin IVA (€)', tipo: 'number', req: true, col: 2 }, { k: 'm2', l: 'm² (opcional)', col: 2 }], {}, (o, err) => {
      const c = centro(cid), t = num(o.tarifa); if (!(t >= 0)) return err('Tarifa no válida.'), false; let n = 0;
      o.lista.toUpperCase().split(/[,;\s]+/).filter(Boolean).forEach(p => { const m = p.match(/^([A-Z]*)(\d+)-([A-Z]*)(\d+)$/);
        const nums = m ? (() => { const r = [], w = m[2].length; for (let i = +m[2]; i <= +m[4]; i++) r.push(m[1] + String(i).padStart(w, '0')); return r; })() : [p];
        nums.forEach(x => { const tr = c.trasteros.find(y => y.num === x); if (tr) { tr.tarifa = r2(t); if (o.m2) tr.m2 = o.m2; n++; } }); });
      if (!n) return err('No se ha encontrado ningún trastero con esos números.'), false; cambios(); alert(`Tarifa asignada a ${n} trasteros. (No cambia la tarifa de los contratos ya firmados.)`); }); };

  // Contratos
  if (!arrancado) activarLista(LISTA_CON);
  ['conCentro', 'conEstado', 'conTipo'].forEach(i => $(i).onchange = refrescarContratos); $('conBuscar').oninput = refrescarContratos;
  $('btnNuevoContrato').onclick = () => formContrato();
  $('tablaContratos').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault();
    if (b.dataset.a === 'ficha') return fichaCliente(b.dataset.id); const k = contrato(b.dataset.id);
    if (b.dataset.a === 'pdf') { contratoPDF(k).then(bytes => guardarBytes(bytes, nombreArchivo(`Contrato ${k.codigo} ${k.trastero}.pdf`))).catch(er => alert('No se pudo generar el PDF: ' + er.message)); return; }
    if (b.dataset.a === 'email') return enviarContrato(k, 'msgCon');
    if (b.dataset.a === 'firmar') { if (k.firmaCliente && !confirmar(`Este contrato ya lo firmó el cliente el ${fmtF(k.firmaCliente.fecha.slice(0, 10))}. ¿Sustituir la firma por una nueva?`)) return;
      return firmarContrato(k).then(ok => { if (ok) { refrescarTodo(); const cli = cliente(k.clienteId) || {}; if (emailValido(cli.email) && confirmar(`Contrato firmado.\n\n¿Enviarlo ahora por email a ${cli.email}?`)) enviarContrato(k, 'msgCon'); } }); }
    if (b.dataset.a === 'editar') formContrato(k); else if (b.dataset.a === 'baja') bajaContrato(k); else if (b.dataset.a === 'facturar') facturarContrato(k); else if (b.dataset.a === 'adelanto') irAdelanto(k); };
  $('tab-contratos').insertAdjacentHTML('afterbegin', '<div id="msgCon" class="msg"></div>');

  // Facturación
  ['genMes', 'genCentro', 'genTipo'].forEach(i => $(i).onchange = () => { if (i === 'genMes') $('genFecha').value = iso(Number($('genAnio').value), Number($('genMes').value), 1); refrescarGeneracion(); });
  $('genAnio').onchange = () => { $('genFecha').value = iso(Number($('genAnio').value), Number($('genMes').value), 1); refrescarGeneracion(); };
  $('btnGenerar').onclick = () => {
    const mes = Number($('genMes').value), anio = Number($('genAnio').value), fecha = $('genFecha').value, l = facturablesMes(mes, anio, $('genCentro').value, $('genTipo').value);
    if (!fecha) return mensaje('msgGen', 'Indique la fecha de las facturas.', false);
    if (!datos.empresa.nombre || !datos.empresa.nif) return mensaje('msgGen', 'Complete primero los datos de la empresa en «Ajustes» (razón social, NIF y dirección).', false);
    const e = comprobarFecha([...new Set(l.map(k => FORMAS[k.forma].serie))], fecha); if (e) return mensaje('msgGen', e, false);
    const sinNif = l.filter(k => FORMAS[k.forma].serie === 'F' && !(cliente(k.clienteId) || {}).nif).length;
    if (!confirmar(`Se van a emitir ${l.length} facturas de ${mesNom(mes)} ${anio} con fecha ${fmtF(fecha)}.${sinNif ? `\n\nAtención: ${sinNif} clientes de la serie F no tienen NIF.` : ''}\n\nUna vez emitidas no se pueden borrar (solo anular con rectificativa). ¿Continuar?`)) return;
    const nuevas = l.map(k => crearFactura(k, mes, anio, fecha)); cambios();
    const nb = nuevas.filter(f => f.serie === 'D'), nf = nuevas.filter(f => f.serie === 'F');
    mensaje('msgGen', `Emitidas ${nuevas.length} facturas: ${nb.length} de la serie D${nb.length ? ` (${nb[0].codigo} a ${nb[nb.length - 1].codigo})` : ''} y ${nf.length} de la serie F${nf.length ? ` (${nf[0].codigo} a ${nf[nf.length - 1].codigo})` : ''}. Puede imprimirlas en «Facturas y cobros».`);
  };

  // Facturas
  ['facMes', 'facSerie', 'facCentro', 'facCobro'].forEach(i => $(i).onchange = refrescarFacturas); $('facAnio').onchange = refrescarFacturas; $('facBuscar').oninput = refrescarFacturas;
  $('facTodas').onchange = () => document.querySelectorAll('.selFac').forEach(x => x.checked = $('facTodas').checked);
  if (!arrancado) $('tablaFacturas').addEventListener('input', e => { const i = e.target.closest('[data-fil]'); if (!i) return; facFiltros[i.dataset.fil] = i.value; clearTimeout(window._tFil); window._tFil = setTimeout(refrescarFacturas, 180); });
  if (!arrancado) $('tablaFacturas').addEventListener('click', e => {
    if (e.target.closest('#facLimpiarFil')) { Object.keys(facFiltros).forEach(k => delete facFiltros[k]); facOrden = { k: '', dir: 1 }; $('tablaFacturas').querySelectorAll('[data-fil]').forEach(i => i.value = ''); return refrescarFacturas(); }
    const th = e.target.closest('th[data-ord]'); if (!th) return;
    const k = th.dataset.ord; facOrden = facOrden.k !== k ? { k, dir: 1 } : facOrden.dir > 0 ? { k, dir: -1 } : { k: '', dir: 1 }; refrescarFacturas(); });
  $('tablaFacturas').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const f = datos.facturas.find(x => x.id === b.dataset.id);
    ({ imprimir: () => imprimirFacturas([f]), sepa: () => sepaSuelto(f, 'msgFac'), cobrar: () => cobrar([f]), rectificar: () => rectificar(f), corregir: () => corregirImporte(f), deshacerRect: () => deshacerRectificativa(f),
       descobrar: () => { if (confirmar(`¿Quitar la marca de cobrada a ${f.codigo}?`)) { f.cobrada = false; f.fechaCobro = ''; f.medio = ''; cambios(); } } })[b.dataset.a](); };
  $('btnCobrarSel').onclick = () => cobrar(seleccionadas());
  $('btnImpFacSel').onclick = () => imprimirFacturas(seleccionadas());
  $('btnEmailFacSel').onclick = () => enviarFacturas(seleccionadas(), 'msgFac');
  $('btnEmailMes').onclick = () => { const mes = Number($('genMes').value), anio = Number($('genAnio').value);
    enviarFacturas(datos.facturas.filter(f => f.serie === 'F' && f.mes === mes && f.anio === anio), 'msgGen'); };
  $('btnCsvFac').onclick = () => { const l = facturasFiltradas(); csv([['Factura', 'Serie', 'Fecha', 'Cliente', 'NIF', 'Centro', UL(), 'Periodo', 'Forma de pago', 'Base', 'IVA %', 'Cuota IVA', 'Total', 'Estado', 'Fecha cobro', 'Medio cobro', 'Rectifica a'],
    ...l.map(f => [f.codigo, f.serie, fmtF(f.fecha), f.cli.nombre, f.cli.nif, centroNom(f.centro), f.trastero, `${mesNom(f.mes)} ${f.anio}`, FORMAS[f.forma] ? FORMAS[f.forma].corto : '', f.base, f.ivaPct, f.cuota, f.total, f.anulada ? 'Anulada' : f.cobrada ? 'Cobrada' : f.serie === 'R' ? '' : 'Pendiente', fmtF(f.fechaCobro), f.medio, f.rectificaA || ''])], `Facturas ${hoyISO()}.csv`); };

  // Caja
  const irDia = n => { cajaFecha = sumaDias(cajaFecha || hoyISO(), n); refrescarCaja(); };
  $('cajaAnt').onclick = () => irDia(-1); $('cajaSig').onclick = () => irDia(1); $('cajaHoy').onclick = () => { cajaFecha = hoyISO(); refrescarCaja(); };
  $('cajaFecha').onchange = () => { cajaFecha = $('cajaFecha').value || hoyISO(); refrescarCaja(); };
  $('btnCajaPago').onclick = () => movCaja('pago'); $('btnCajaRetirada').onclick = () => movCaja('retirada');
  $('adMes').innerHTML = MESES.map((m, i) => `<option value="${i}">${mesNom(i)}</option>`).join(''); $('adFecha').value = hoyISO();
  $('adCli').oninput = pintarAdelanto; ['adMes', 'adAnio', 'adN', 'adCobrar'].forEach(i => { $(i).onchange = pintarAdelanto; $(i).oninput = pintarAdelanto; });
  $('btnAdelanto').onclick = emitirAdelantoPanel;
  $('facQuitarFiltros').onclick = () => { ['facMes', 'facAnio', 'facSerie', 'facCentro', 'facCobro'].forEach(i => $(i).value = ''); refrescarFacturas(); };
  $('adPrevia').onclick = e => { const b = e.target.closest('[data-cobrarpend]'); if (!b) return;
    cobrar(datos.facturas.filter(f => f.contratoId === b.dataset.cobrarpend && !f.cobrada && !f.anulada && f.serie !== 'R')); };
  document.querySelector('#tab-recibos .pestRec').onclick = e => { const b = e.target.closest('[data-subrec]'); if (b) verSubRec(b.dataset.subrec); };
  document.querySelector('#tab-ajustes .pestAj').onclick = e => { const b = e.target.closest('[data-subaj]'); if (b) verSubAj(b.dataset.subaj); };
  document.querySelector('#tab-facturacion .pestFac').onclick = e => { const b = e.target.closest('[data-sub]'); if (b) verSubFac(b.dataset.sub); };
  $('btnCajaImprimir').onclick = imprimirCaja;
  $('btnCajaApertura').onclick = formAperturaInicial; $('btnCajaApertura2').onclick = formAperturaInicial;
  $('tablaMovsCaja').onclick = e => { const b = e.target.closest('[data-a=borrarMov]'); if (!b) return; const m = cajaD().movs.find(x => x.id === b.dataset.id);
    if (m && confirmar(`¿Borrar el movimiento «${MOV_TIPOS[m.tipo]}» de ${euros(m.importe)}?`)) { cajaD().movs = cajaD().movs.filter(x => x !== m); cambios(); } };

  // Recibos
  $('recMes').innerHTML = ops; $('indMes').innerHTML = ops;
  $('recMes').value = mf.mes; $('recAnio').value = mf.anio; $('recFecha').value = iso(mf.anio, mf.mes, 1);
  $('indMes').value = mf.mes; $('indAnio').value = mf.anio; $('indFecha').value = hoyISO();
  const fechaRec = () => { $('recFecha').value = iso(Number($('recAnio').value), Number($('recMes').value), 1); refrescarRecibos(); };
  $('recMes').onchange = fechaRec; $('recAnio').onchange = fechaRec;
  $('indContrato').onchange = importeInd; $('indMes').onchange = importeInd; $('indAnio').onchange = importeInd;
  $('btnImprimirRec').onclick = () => {
    const mes = Number($('recMes').value), anio = Number($('recAnio').value), fecha = $('recFecha').value, l = recibosAImprimir(mes, anio);
    if (!l.length) return alert('No hay justificantes que imprimir en ese mes (o ya se entregaron aparte).'); if (!fecha) return alert('Indique la fecha del justificante.');
    const op = { firma: $('recFirma').checked, corte: $('recCorte').checked };
    imprimirHTML(l.map(k => htmlHojaRecibo(datosRecibo(k, null, mes, anio), mes, anio, fecha, op)).join(''));
    l.forEach(k => anotarJustificante(k, mes, anio, fecha, totalMes(k, mes, anio), 'mes')); cambios();
  };
  $('btnImprimirInd').onclick = () => {
    const k = contrato($('indContrato').value); if (!k) return alert('Seleccione un contrato.');
    const imp = num($('indImporte').value), anio = Number($('indAnio').value), fecha = $('indFecha').value;
    if (!(imp > 0)) return alert('Indique un importe válido.'); if (!fecha || !(anio > 2000)) return alert('Revise el año y la fecha del justificante.');
    imprimirHTML(htmlHojaRecibo(datosRecibo(k, r2(imp)), Number($('indMes').value), anio, fecha, { firma: $('indFirma').checked, corte: $('recCorte').checked }));
    anotarJustificante(k, Number($('indMes').value), anio, fecha, imp, 'individual'); cambios(); avisoInd(); refrescarRecibos();
  };
  $('recYaEmitidos').onchange = refrescarRecibos;

  // SEPA
  $('sepMes').insertAdjacentHTML('afterbegin', '<option value="">Todos los pendientes</option>');
  ['sepMes'].forEach(i => $(i).onchange = () => { refrescarSepa(); $('tablaSepa').dispatchEvent(new Event('change')); }); $('sepAnio').onchange = refrescarSepa;
  $('btnSepa').onclick = () => {
    const ids = [...document.querySelectorAll('.selSepa:checked')].map(x => x.value);
    if (!ids.length) return mensaje('msgSepa', 'Marque al menos un recibo.', false);
    generarRemesa(datos.facturas.filter(f => ids.includes(f.id)), $('sepFecha').value, 'msgSepa');
  };
  $('tablaSepa').onchange = e => { if (e.target.id === 'sepTodos') document.querySelectorAll('.selSepa').forEach(x => x.checked = e.target.checked);
    const sel = datos.facturas.filter(f => [...document.querySelectorAll('.selSepa:checked')].some(x => x.value === f.id));
    $('btnSepa').textContent = `Generar fichero con ${sel.length} recibo(s) · ${euros(sel.reduce((s, f) => s + f.total, 0))}`; $('btnSepa').disabled = !sel.length; };
  $('tablaRemesas').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const r = datos.remesas.find(x => x.id === b.dataset.id);
    if (b.dataset.a === 'descargar') descargar(r.xml, `${r.id}.xml`, 'application/xml');
    else if (b.dataset.a === 'enviada') remesaEnviada(r); else if (b.dataset.a === 'devueltos') remesaDevueltos(r); else if (b.dataset.a === 'deshacer') remesaDeshacer(r); };

  // Informes
  const libro = () => { const d = $('infDesde').value, h = $('infHasta').value, s = $('infSerie').value;
    return datos.facturas.filter(f => (!d || f.fecha >= d) && (!h || f.fecha <= h) && (!s || f.serie === s)).sort((a, b) => a.serie.localeCompare(b.serie) || a.anioNum - b.anioNum || a.numero - b.numero); };
  $('btnInfLibroVer').onclick = () => { const l = libro(), t = l.reduce((a, f) => (a.b += f.base, a.c += f.cuota, a.t += f.total, a), { b: 0, c: 0, t: 0 });
    imprimirListado('Libro registro de facturas emitidas', `${esc(datos.empresa.nombre)} · ${fmtF($('infDesde').value)} a ${fmtF($('infHasta').value)} · ${l.length} facturas · Base ${euros(t.b)} · IVA ${euros(t.c)} · Total ${euros(t.t)}`,
      ['Factura', 'Fecha', 'Cliente', 'NIF', 'Base', 'IVA', 'Total'], l.map(f => [f.codigo + (f.anulada ? ' (anulada)' : ''), fmtF(f.fecha), f.cli.nombre, f.cli.nif || '', f.base, f.cuota, f.total])); };
  $('btnInfLibroCsv').onclick = () => csv([['Serie', 'Número', 'Fecha', 'Cliente', 'NIF', 'Base imponible', 'Tipo IVA', 'Cuota IVA', 'Total', 'Rectifica a', 'Observación'], ...libro().map(f => [f.serie, f.codigo, fmtF(f.fecha), f.cli.nombre, f.cli.nif, f.base, f.ivaPct, f.cuota, f.total, f.rectificaA || '', f.anulada ? 'Anulada por ' + f.anuladaPor : ''])], `Libro facturas emitidas ${hoyISO()}.csv`);
  $('btnInfPend').onclick = () => { const cid = $('infCentro').value, l = datos.facturas.filter(f => !f.cobrada && !f.anulada && f.serie !== 'R' && (!cid || f.centro === cid)).sort((a, b) => a.cli.nombre.localeCompare(b.cli.nombre) || a.fecha.localeCompare(b.fecha));
    imprimirListado('Facturas pendientes de cobro', `${cid ? centroNom(cid) : 'Todos los centros'} · ${fmtF(hoyISO())} · ${l.length} facturas · ${euros(l.reduce((s, f) => s + f.total, 0))}`, ['Cliente', 'Teléfono', 'Factura', 'Periodo', UL(), 'Pago', 'Total'],
      l.map(f => [f.cli.nombre, (cliente(f.clienteId) || {}).tel || '', f.codigo, `${mesNom(f.mes)} ${f.anio}`, `${centroNom(f.centro)} ${f.trastero}`, FORMAS[f.forma].corto, f.total])); };
  $('btnInfOcup').onclick = () => { const cid = $('infCentro').value, filas = [];
    datos.centros.filter(c => !cid || c.id === cid).forEach(c => c.trasteros.forEach(t => { const k = contratoDeTrastero(c.id, t.num); filas.push([c.nombre, t.num + (tipoUnidad(c.id, t.num) === 'plaza' ? ' (plaza)' : ''), t.m2 || '', k ? (cliente(k.clienteId) || {}).nombre : 'LIBRE', k ? FORMAS[k.forma].corto : '', k ? importes(k.forma, k.tarifa).total : '']); }));
    imprimirListado(hayPlazas() ? 'Ocupación de trasteros y plazas' : 'Ocupación de trasteros', `${fmtF(hoyISO())}`, ['Centro', UL(), 'm²', 'Cliente', 'Pago', 'Importe/mes'], filas); };
  $('btnInfContratos').onclick = () => { const cid = $('infCentro').value, l = datos.contratos.filter(k => vigenteOFuturo(k) && (!cid || k.centro === cid)).sort(cmpCT);
    imprimirListado('Contratos vigentes', `${cid ? centroNom(cid) : 'Todos los centros'} · ${l.length} contratos · ${euros(l.reduce((s, k) => s + importes(k.forma, k.tarifa).total, 0))} al mes`, ['Contrato', 'Centro', UL(), 'Cliente', 'Forma de pago', 'Inicio', 'Paga/mes'],
      l.map(k => [k.codigo, centroNom(k.centro), k.trastero, (cliente(k.clienteId) || {}).nombre, FORMAS[k.forma].corto, fmtF(k.inicio), importes(k.forma, k.tarifa).total])); };

  // WhatsApp
  $('waMes').innerHTML = '<option value="">Todos los meses pendientes</option>' + MESES.map((m, i) => `<option value="${i}">${mesNom(i)}</option>`).join('');
  $('waMes').value = new Date().getMonth(); $('waAnio').value = new Date().getFullYear();
  ['waDestino', 'waMes', 'waAnio', 'waF_EF', 'waF_TR', 'waF_SEPA'].forEach(i => $(i).onchange = () => { if (i === 'waDestino') { const p = waPlantillas().find(x => x.para === $('waDestino').value); if (p) { $('waPlantilla').value = p.id; $('waTexto').value = p.texto; } } waEnCurso = false; if (i === 'waDestino') waLista = []; refrescarWA(); });
  $('waCliente').oninput = () => { if (waClienteElegido() || !$('waCliente').value) { waLista = []; refrescarWA(); } };
  $('waCliente').onfocus = waRellenarClientes;
  $('waPlantilla').onchange = () => { const p = waPlantillas().find(x => x.id === $('waPlantilla').value); if (p) $('waTexto').value = p.texto; refrescarWA(); };
  $('waTexto').oninput = pintarWA;
  $('waVars').onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; const t = $('waTexto'), p = t.selectionStart; t.value = t.value.slice(0, p) + b.dataset.v + t.value.slice(t.selectionEnd); t.focus(); t.selectionStart = t.selectionEnd = p + b.dataset.v.length; pintarWA(); };
  $('waGuardarPl').onclick = () => { const act = waPlantillas().find(p => p.id === $('waPlantilla').value);
    const nom = prompt('Nombre de la plantilla (si pone el mismo nombre que una existente, se sustituye):', act ? act.nombre : ''); if (!nom || !nom.trim()) return;
    const lista = waDatos().plantillas, ex = waPlantillas().find(p => p.nombre.toLowerCase() === nom.trim().toLowerCase());
    const id = ex ? ex.id : nuevoId('w'); const nueva = { id, nombre: nom.trim(), para: $('waDestino').value, texto: $('waTexto').value, propia: true };
    const i = lista.findIndex(p => p.id === id); if (i >= 0) lista[i] = nueva; else lista.push(nueva);
    cambios(); $('waPlantilla').value = id; mensaje('msgWA', `Plantilla «${nueva.nombre}» guardada.`); };
  $('waBorrarPl').onclick = () => { const p = waPlantillas().find(x => x.id === $('waPlantilla').value); if (!p || !p.propia || !confirmar(`¿Borrar la plantilla «${p.nombre}»?`)) return;
    waDatos().plantillas = waDatos().plantillas.filter(x => x.id !== p.id); $('waTexto').value = ''; cambios(); };
  $('tablaWA').onclick = e => { const b = e.target.closest('[data-env]'); if (b) { waAbrir(waLista[+b.dataset.env]); return; }
    const c = e.target.closest('input[data-i]'); if (c) { waLista[+c.dataset.i].sel = c.checked; pintarWA(); return; }
    if (e.target.id === 'waTodos') { waLista.forEach(g => g.sel = !!g.tel && e.target.checked); pintarWA(); } };
  $('waEmpezar').onclick = () => { if (!$('waTexto').value.trim()) return mensaje('msgWA', 'Escriba el texto del mensaje.', false);
    const sel = waLista.filter(g => g.sel && g.tel); if (!sel.length) return mensaje('msgWA', 'No hay ningún destinatario seleccionado con móvil.', false);
    if (/\[escriba aquí/i.test($('waTexto').value) && !confirmar('El mensaje todavía tiene el texto «[escriba aquí…]». ¿Enviarlo así?')) return;
    if (!confirmar(`Se van a preparar ${sel.filter(g => !waEnviados[g.clave]).length} mensajes de WhatsApp, uno a uno.\n\nCada vez se abrirá WhatsApp con el mensaje escrito: pulse Intro para enviarlo y vuelva al programa para pasar al siguiente.\n\n¿Empezar?`)) return;
    waEnCurso = true; const g = waSiguiente(); if (g) waAbrir(g); else pintarWA(); };
  $('waTodosAuto').onclick = waEnviarTodos;
  $('waSiguiente').onclick = () => { const g = waSiguiente(); if (g) waAbrir(g); };
  $('waParar').onclick = () => { waEnCurso = false; pintarWA(); };
  $('waReiniciar').onclick = () => { if (confirmar('¿Marcar todos como no enviados para volver a empezar? (El historial se conserva.)')) { waEnviados = {}; waEnCurso = false; pintarWA(); } };

  // Lista de espera
  $('btnNuevaEspera').onclick = () => formEspera();
  $('espFiltro').onchange = refrescarEspera; $('espBuscar').oninput = refrescarEspera;
  $('tablaEspera').onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; const x = listaEspera().find(y => y.id === b.dataset.id); if (!x) return;
    if (b.dataset.a === 'editar') formEspera(x);
    if (b.dataset.a === 'avisado') { x.estado = 'avisado'; x.avisado = hoyISO(); cambios(); }
    if (b.dataset.a === 'alquilar') esperaAContrato(x);
    if (b.dataset.a === 'borrar' && confirmar(`¿Borrar a ${x.nombre} de la lista de espera?\n\n(Si ya no le interesa, puede marcarlo como «Ya no le interesa» en Editar y queda el historial.)`)) { datos.espera = listaEspera().filter(y => y !== x); cambios(); } };
  $('btnImprimirEspera').onclick = () => { const l = filasEspera(); let n = 0;
    imprimirListado('Lista de espera · ' + centroNom(CENTRO), `${l.filter(esperaActiva).length} personas esperando · ${fmtF(hoyISO())}`, ['Nº', 'Cliente', 'Teléfono', 'Se apuntó', 'Necesita', 'Para cuándo', 'Estado', 'Observaciones'],
      l.map(x => [esperaActiva(x) ? String(++n) : '', x.nombre, x.tel, fmtF(x.fecha), x.tipo, x.cuando ? fmtF(x.cuando) : 'Lo antes posible', ESTADOS_ESPERA[x.estado], x.obs || ''])); };
  $('btnCsvEspera').onclick = () => csv([['Cliente', 'Teléfono', 'Email', 'Se apuntó', 'Necesita', 'Para cuándo', 'Estado', 'Observaciones'], ...filasEspera().map(x => [x.nombre, x.tel, x.email || '', fmtF(x.fecha), x.tipo, x.cuando ? fmtF(x.cuando) : 'Lo antes posible', ESTADOS_ESPERA[x.estado], x.obs || ''])], `Lista de espera ${nomCentroArch()} ${hoyISO()}.csv`);

  // Ajustes
  $('btnGuardarEmpresa').onclick = () => {
    const e = datos.empresa; [['empNombre', 'nombre'], ['empNif', 'nif'], ['empDir', 'dir'], ['empCp', 'cp'], ['empPob', 'pob'], ['empProv', 'prov'], ['empTel', 'tel'], ['empEmail', 'email'], ['empIban', 'iban'], ['empBic', 'bic'], ['empSepaId', 'sepaId'], ['empPie', 'pie'], ['empRep', 'rep'], ['empRepDni', 'repDni'], ['empRepCargo', 'repCargo']].forEach(([i, k]) => e[k] = $(i).value.trim());
    e.nombre = may(e.nombre); e.nif = may(e.nif); e.iban = limpiaIban(e.iban); e.sepaId = may(e.sepaId).replace(/\s/g, '');
    if (e.iban && !ibanValido(e.iban)) return mensaje('msgEmpresa', 'El IBAN de la empresa no es correcto.', false);
    const iva = num($('empIva').value); if (iva >= 0) datos.iva = iva;
    cambios(); $('centroActual').textContent = centroNom(CENTRO) + ' · ' + e.nombre; mensaje('msgEmpresa', 'Datos de la empresa guardados.');
  };
  $('btnGuardarTextos').onclick = () => { datos.textos = datos.textos || {};
    [['txtContrato', 'contrato'], ['txtAsuntoC', 'asuntoContrato'], ['txtTextoC', 'textoContrato'], ['txtAsuntoF', 'asuntoFactura'], ['txtTextoF', 'textoFactura']].forEach(([i, k]) => datos.textos[k] = $(i).value);
    cambios(); mensaje('msgTextos', 'Textos guardados.'); };
  $('btnTextosDef').onclick = () => { if (confirmar('¿Volver a los textos por defecto?')) { datos.textos = {}; cambios(); pintarTextos(); } };
  $('btnPruebaContrato').onclick = () => { const k = datos.contratos.find(x => vigenteOFuturo(x)); if (!k) return alert('No hay contratos.');
    if (tieneModelo(CENTRO) || CENTRO === 'SOLOMOTOS') { contratoPDF(k).then(b => guardarBytes(b, 'Prueba contrato.pdf')).catch(er => alert(er.message)); return; } datos.textos = datos.textos || {}; const prev = Object.assign({}, datos.textos); datos.textos.contrato = $('txtContrato').value; try { pdfContrato(k).save('Prueba contrato.pdf'); } finally { datos.textos = prev; } };
  $('btnCarpeta').onclick = async () => {
    if (!soportaCarpeta) return mensaje('msgCarpeta', 'Este navegador no permite elegir carpeta. Use Chrome o Edge.', false);
    try { const h = await window.showDirectoryPicker({ id: 'copiasGestionTrasteros', mode: 'readwrite', startIn: 'documents' }); carpeta = h;
      try { await idb('readwrite', st => st.put(h, 'carpeta')); } catch (e) { mensaje('msgCarpeta', 'Aviso: la carpeta no quedará recordada (' + e.message + ').', false); }
      if (nubeActiva()) await copiaSemanal(Promise.resolve(true), true); const ok = await copiaAutomatica(Promise.resolve(true)); mensaje('msgCarpeta', ok ? `Carpeta «${h.name}» guardada. Primera copia realizada.` : 'Carpeta guardada, pero no se pudo escribir la copia.', ok);
    } catch (e) { if (e.name !== 'AbortError') mensaje('msgCarpeta', 'No se pudo usar la carpeta: ' + e.message, false); }
  };
  $('btnBackup').onclick = () => { descargar(JSON.stringify(datos, null, 1), `Copia ${nomCentroArch()} ${hoyISO()}.json`, 'application/json'); mensaje('msgBackup', 'Copia descargada en la carpeta Descargas.'); };
  $('btnRestaurar').onclick = () => $('ficheroRestaurar').click();
  $('ficheroRestaurar').onchange = e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader();
    r.onload = () => { try { const d = JSON.parse(r.result); if (d.version !== 2 || !Array.isArray(d.contratos)) throw new Error('no es una copia de «Gestión Trasteros»');
      if (d.centroId && d.centroId !== CENTRO) throw new Error(`esa copia es del centro ${centroNomCat(d.centroId)} y está trabajando en ${centroNom(CENTRO)}. Cambie de centro para restaurarla`);
      if (!d.centroId) throw new Error('la copia no indica a qué centro pertenece');
      if (!confirmar(`La copia contiene ${d.clientes.length} clientes, ${d.contratos.length} contratos y ${d.facturas.length} facturas.\n\n¿Sustituir TODOS los datos actuales?`)) return;
      const empPrevia = datos.empresa; datos = Object.assign(datosVacios(), d);
      if (!(datos.empresa && datos.empresa.nombre) && empPrevia && empPrevia.nombre) datos.empresa = empPrevia; // conserva los datos de empresa ya rellenados
      cambios(); pintarAjustes(); $('centroActual').textContent = centroNom(CENTRO) + (datos.empresa.nombre ? ' · ' + datos.empresa.nombre : ''); mensaje('msgBackup', 'Datos restaurados.'); } catch (err) { mensaje('msgBackup', 'No se pudo restaurar: ' + err.message, false); } e.target.value = ''; };
    r.readAsText(f); };

  if (limpiarTelefonos()) cambios(); // quita el +34 de los teléfonos guardados
  arrancado = true;
  ['cliBuscar', 'facBuscar'].forEach(i => { if ($(i)) $(i).value = ''; });
  limpiarLista(LISTA_CLI); limpiarLista(LISTA_CON);
  document.querySelector('#menu button[data-tab="inicio"]').click(); // empieza siempre en Inicio (también hace refrescarTodo)
  cargarCarpeta().then(estadoCarpeta);
  if (esMovil()) abrirVistaRapida('libres'); // en el móvil se abre la consulta rápida
}
document.addEventListener('DOMContentLoaded', iniciar);
