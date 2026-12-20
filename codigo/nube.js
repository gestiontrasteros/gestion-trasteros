
/* =====================================================================
   NUBE (Supabase): usuarios, permisos por centro y datos compartidos
   ===================================================================== */
const NUBE = { activa: __NUBE_ON__, url: 'https://yshxagwjjnxcsfbhlpgv.supabase.co', key: 'sb_publishable_FJwNzkGpm6rgRlnQCLcKKg_C3anDGM3' };
const COLECCIONES = ['clientes', 'contratos', 'facturas', 'remesas', 'espera'];
const META_FUERA = ['ultimaCopia']; // propio de cada ordenador
let sb = null, yo = null, soyAdmin = false, misCentros = [], snap = null, metaVer = {}, canal = null;
let nGuardando = false, nPendiente = false, nError = null, nReintento = null;
const recien = new Map(); // registros guardados por este ordenador hace poco (para no reaplicar su propio aviso)

const nubeActiva = () => NUBE.activa && !!window.supabase;
function sbCliente() {
  if (!sb) sb = window.supabase.createClient(NUBE.url, NUBE.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'gestionTrasteros_sesion' } });
  return sb;
}

/* ---------- entrada con usuario y contraseña ---------- */
async function pantallaLogin() {
  const s = await sbCliente().auth.getSession();
  if (s.data && s.data.session) { yo = s.data.session.user; return; }
  await new Promise(res => {
    quitarCargando();
    const capa = document.createElement('div'); capa.className = 'capa'; capa.style.background = '#1f3a5f'; capa.id = 'capaLogin';
    capa.innerHTML = `<img src="__LOGO_GRANDE__" alt="" class="marcaAgua"><form class="modal" id="fLogin" style="width:min(400px,94vw);text-align:center;position:relative;z-index:1">
      <img src="__ICONO__" alt="" style="width:96px;height:96px;margin:4px auto 0;display:block"><h3 style="font-size:20px">Gestión Trasteros</h3>
      <p class="nota" style="margin-top:0">Entre con su usuario</p>
      <div style="text-align:left"><label>Email<input id="lgEmail" type="email" autocomplete="username" required style="width:100%"></label>
      <label>Contraseña<input id="lgPass" type="password" autocomplete="current-password" required style="width:100%"></label></div>
      <div id="lgMsg" class="msg"></div>
      <button class="btn" id="lgBtn" style="width:100%;margin-top:10px">Entrar</button>
      <p class="nota">Si ha olvidado la contraseña, pida a la administradora que se la cambie.</p></form>`;
    document.body.appendChild(capa); setTimeout(() => $('lgEmail').focus(), 50);
    $('fLogin').onsubmit = async e => {
      e.preventDefault(); $('lgBtn').disabled = true; $('lgBtn').textContent = 'Entrando…';
      const { data, error } = await sb.auth.signInWithPassword({ email: $('lgEmail').value.trim(), password: $('lgPass').value });
      if (error) { const m = $('lgMsg'); m.className = 'msg err'; m.textContent = /invalid/i.test(error.message) ? 'Email o contraseña incorrectos.' : 'No se pudo entrar: ' + error.message; $('lgBtn').disabled = false; $('lgBtn').textContent = 'Entrar'; return; }
      yo = data.user; capa.remove(); res();
    };
  });
}
async function cargarPermisos() {
  const [a, p] = await Promise.all([sb.from('admins').select('user_id').eq('user_id', yo.id), sb.from('permisos').select('centro').eq('user_id', yo.id)]);
  if (a.error || p.error) throw new Error((a.error || p.error).message);
  soyAdmin = !!(a.data && a.data.length);
  misCentros = soyAdmin ? centrosIniciales().map(c => c.id) : (p.data || []).map(x => x.centro);
}
async function cerrarSesion() {
  if (!(await esperarGuardado())) return;
  if (canal) { sb.removeChannel(canal); canal = null; }
  await sb.auth.signOut(); location.reload();
}

/* ---------- carga y guardado de un centro ---------- */
function clavesMeta() { return Object.keys(datos).filter(k => !COLECCIONES.includes(k) && !META_FUERA.includes(k)); }
function tomarFoto() {
  snap = { meta: new Map() };
  COLECCIONES.forEach(k => { const m = new Map(); (datos[k] || []).forEach(x => m.set(x.id, JSON.stringify(x))); snap[k] = m; });
  clavesMeta().forEach(k => snap.meta.set(k, JSON.stringify(datos[k] === undefined ? null : datos[k])));
}
const ordenColeccion = { clientes: x => x.codigo || x.id, contratos: x => x.codigo || x.id, facturas: x => (x.fecha || '') + (x.codigo || ''), remesas: x => x.creada || x.id, espera: x => x.alta || x.id };
async function cargarNube(cid) {
  const r = await leerCentroNube(cid);
  metaVer = r.metaVer; datos = r.d; tomarFoto();
  return r.n;
}
async function leerCentroNube(cid) {
  const filas = [];
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await sb.from('registros').select('tipo,id,datos,version').eq('centro', cid).order('tipo').order('id').range(desde, desde + 999);
    if (error) throw error; filas.push(...data); if (data.length < 1000) break;
  }
  const d = datosVacios(cid); COLECCIONES.forEach(k => d[k] = []); const mv = {};
  for (const f of filas) {
    if (f.tipo === 'meta') { d[f.id] = f.datos; mv[f.id] = f.version; }
    else if (COLECCIONES.includes(f.tipo)) d[f.tipo].push(f.datos);
  }
  COLECCIONES.forEach(k => { const o = ordenColeccion[k]; d[k].sort((a, b) => String(o(a)).localeCompare(String(o(b)))); });
  d.centroId = cid;
  return { d, metaVer: mv, n: filas.length };
}
function calcularCambios() {
  const up = [], del = [], meta = [];
  COLECCIONES.forEach(k => {
    const ant = snap[k] || new Map(), vistos = new Set();
    (datos[k] || []).forEach(x => { if (!x.id) x.id = nuevoId(k[0]); const j = JSON.stringify(x); vistos.add(x.id); if (ant.get(x.id) !== j) up.push({ k, id: x.id, j }); });
    ant.forEach((j, id) => { if (!vistos.has(id)) del.push({ k, id }); });
  });
  clavesMeta().forEach(k => { const j = JSON.stringify(datos[k] === undefined ? null : datos[k]); if (snap.meta.get(k) !== j) meta.push({ k, j }); });
  return { up, del, meta };
}
const conflicto = () => Object.assign(new Error('conflicto'), { conflicto: true });
async function guardarNube() {
  if (!sb || !CENTRO || !snap) return;
  if (nGuardando) { nPendiente = true; return; }
  nGuardando = true; clearTimeout(nReintento); const cid = CENTRO;
  try {
    const c = calcularCambios();
    if (!c.up.length && !c.del.length && !c.meta.length) { nError = null; estadoNube('ok'); return; }
    estadoNube('guardando', c.up.length > 200 ? `Subiendo ${c.up.length} registros…` : '');
    // 1. Datos generales (contadores de facturas, empresa, caja…) con control de versión: si otro usuario los cambió a la vez, no se pisan
    for (const m of c.meta) {
      const val = JSON.parse(m.j);
      if (metaVer[m.k]) {
        const { data, error } = await sb.from('registros').update({ datos: val }).eq('centro', cid).eq('tipo', 'meta').eq('id', m.k).eq('version', metaVer[m.k]).select('version');
        if (error) throw error; if (!data.length) throw conflicto(); metaVer[m.k] = data[0].version;
      } else {
        const { data, error } = await sb.from('registros').insert({ centro: cid, tipo: 'meta', id: m.k, datos: val }).select('version');
        if (error) { if (error.code === '23505') throw conflicto(); throw error; } metaVer[m.k] = data[0].version;
      }
      snap.meta.set(m.k, m.j);
    }
    // 2. Clientes, contratos, facturas… (solo los que han cambiado)
    for (let i = 0; i < c.up.length; i += 400) {
      const lote = c.up.slice(i, i + 400); const t = Date.now(); lote.forEach(x => recien.set(x.k + '|' + x.id, t));
      const { error } = await sb.from('registros').upsert(lote.map(x => ({ centro: cid, tipo: x.k, id: x.id, datos: JSON.parse(x.j) })));
      if (error) throw error; lote.forEach(x => snap[x.k].set(x.id, x.j));
      if (c.up.length > 400) estadoNube('guardando', `Subiendo ${Math.min(i + 400, c.up.length)} de ${c.up.length} registros…`);
    }
    for (const k of COLECCIONES) {
      const ids = c.del.filter(x => x.k === k).map(x => x.id);
      for (let i = 0; i < ids.length; i += 200) { const t = ids.slice(i, i + 200);
        const { error } = await sb.from('registros').delete().eq('centro', cid).eq('tipo', k).in('id', t); if (error) throw error; t.forEach(id => snap[k].delete(id)); }
    }
    nError = null; estadoNube('ok');
  } catch (e) {
    if (e && e.conflicto) { nGuardando = false; nPendiente = false; await recargarPorConflicto(); return; }
    nError = e; estadoNube('error', (e && e.message) || String(e));
    nReintento = setTimeout(guardarNube, 15000);
  } finally { nGuardando = false; }
  if (nPendiente) { nPendiente = false; guardarNube(); }
}
async function recargarPorConflicto() {
  estadoNube('guardando', 'Recargando…');
  alert('Otra persona ha cambiado estos mismos datos del centro a la vez que usted.\n\nSe van a cargar los datos actualizados. Compruebe su última operación y, si no aparece, repítala.');
  try { await cargarNube(CENTRO); estadoNube('ok'); } catch (e) { estadoNube('error', e.message); }
  refrescarTodo();
}
async function esperarGuardado() {
  for (let i = 0; i < 120 && (nGuardando || nPendiente); i++) await new Promise(r => setTimeout(r, 250));
  if (nError && snap) { const c = calcularCambios(); if (c.up.length || c.del.length || c.meta.length)
    return confirmar('Hay cambios que todavía no se han podido guardar en la nube (sin conexión).\n\n¿Salir igualmente? Se perderán.'); }
  return true;
}

/* ---------- avisos en tiempo real de lo que hacen los demás ---------- */
let tRefrescoNube = null;
function suscribir(cid) {
  if (canal) sb.removeChannel(canal);
  canal = sb.channel('registros-' + cid).on('postgres_changes', { event: '*', schema: 'public', table: 'registros', filter: 'centro=eq.' + cid }, aplicarRemoto).subscribe();
}
function aplicarRemoto(p) {
  if (!snap) return;
  const r = p.eventType === 'DELETE' ? p.old : p.new; if (!r || (r.centro && r.centro !== CENTRO)) return;
  const t = r.tipo, id = r.id, ahora = Date.now();
  for (const [k, v] of recien) if (ahora - v > 20000) recien.delete(k);
  if (p.eventType === 'DELETE') {
    if (!COLECCIONES.includes(t) || !datos[t].some(x => x.id === id)) return;
    datos[t] = datos[t].filter(x => x.id !== id); snap[t].delete(id);
  } else if (t === 'meta') {
    if (r.version <= (metaVer[id] || 0)) return;
    datos[id] = r.datos; metaVer[id] = r.version; snap.meta.set(id, JSON.stringify(r.datos));
  } else if (COLECCIONES.includes(t)) {
    if (recien.has(t + '|' + id)) return;
    const arr = datos[t], x = arr.find(y => y.id === id);
    if (x) { Object.keys(x).forEach(k => delete x[k]); Object.assign(x, r.datos); } else arr.push(r.datos);
    snap[t].set(id, JSON.stringify(x || r.datos));
  } else return;
  clearTimeout(tRefrescoNube);
  tRefrescoNube = setTimeout(() => { if (!document.querySelector('.capa')) refrescarTodo(); estadoNube('ok', 'Actualizado con cambios de otro usuario'); }, 700);
}

/* ---------- indicador de estado ---------- */
function estadoNube(e, txt) {
  let el = $('estadoNube');
  if (!el) { el = document.createElement('div'); el.id = 'estadoNube'; el.style.cssText = 'font-size:12px;white-space:nowrap;margin-top:2px'; const ca = $('centroActual'); if (!ca) return; ca.after(el); }
  const est = { ok: ['#a8e6b8', '● Guardado en la nube'], guardando: ['#ffe08a', '● Guardando…'], error: ['#ffb4a8', '⚠ Sin conexión: se reintentará solo'] }[e] || ['#cfdcef', ''];
  el.style.color = est[0]; el.textContent = est[1] + (txt ? ' · ' + txt : '') + (yo ? '  ·  ' + yo.email : '');
  const vs = document.querySelector('#vistaRapida .vrSub'); if (vs) vs.textContent = el.textContent;
}
window.addEventListener('beforeunload', e => { if (nubeActiva() && (nGuardando || nPendiente || nError)) { e.preventDefault(); e.returnValue = ''; } });

/* ---------- entrar en un centro ---------- */
async function entrarCentro(cid) {
  if (!nubeActiva()) return arrancar(cid);
  const capa = document.createElement('div'); capa.className = 'capa'; capa.style.background = '#1f3a5f'; capa.id = 'capaCarga';
  capa.innerHTML = `<div class="modal" style="width:min(420px,94vw);text-align:center"><h3>${esc(centroNomCat(cid))}</h3><p class="nota" id="cargaTxt">Cargando datos de la nube…</p></div>`;
  document.body.appendChild(capa);
  try {
    CENTRO = cid; CLAVE = CLAVE_BASE + cid;
    const n = await cargarNube(cid); suscribir(cid); capa.remove(); arrancar(cid, true); estadoNube('ok');
    if (!n) setTimeout(() => alert(`El centro ${centroNomCat(cid)} todavía no tiene datos en la nube.\n\nPara subir los datos actuales: Ajustes → «Restaurar copia» y elija el archivo de copia (o «Datos iniciales») de este centro.`), 300);
  } catch (e) { capa.remove(); alert('No se pudieron cargar los datos: ' + (e.message || e)); pantallaCentros(); }
}

/* ---------- usuarios y permisos (solo administradores) ---------- */
async function pantallaUsuarios() {
  const [u, p, a] = await Promise.all([sb.from('usuarios').select('*').order('email'), sb.from('permisos').select('*'), sb.from('admins').select('*')]);
  if (u.error || p.error || a.error) return alert('No se pudieron leer los usuarios: ' + (u.error || p.error || a.error).message);
  const C = centrosIniciales(), tiene = (uid, c) => p.data.some(x => x.user_id === uid && x.centro === c), esAd = uid => a.data.some(x => x.user_id === uid);
  const capa = document.createElement('div'); capa.className = 'capa';
  capa.innerHTML = `<div class="modal" style="width:min(860px,96vw)"><h3>Usuarios y permisos</h3>
    <p class="nota" style="margin-top:0">Marque los centros a los que puede entrar cada usuario. Dentro de su centro puede hacerlo todo. El administrador entra en todos y gestiona esta pantalla.</p>
    <div style="overflow-x:auto"><table class="tabla"><tr><th>Usuario</th><th>Nombre</th>${C.map(c => `<th style="text-align:center">${esc(c.nombre)}</th>`).join('')}<th style="text-align:center">Administrador</th></tr>
    ${u.data.map(x => `<tr data-u="${x.user_id}"><td>${esc(x.email)}</td><td><input class="uNom" value="${esc(x.nombre || '')}" style="width:150px"></td>
      ${C.map(c => `<td style="text-align:center"><input type="checkbox" class="uCen" value="${c.id}" ${tiene(x.user_id, c.id) ? 'checked' : ''}></td>`).join('')}
      <td style="text-align:center"><input type="checkbox" class="uAdm" ${esAd(x.user_id) ? 'checked' : ''} ${x.user_id === yo.id ? 'disabled title="No puede quitarse a sí misma"' : ''}></td></tr>`).join('')}</table></div>
    <div class="nota"><b>Para dar de alta a una persona nueva:</b> en Supabase, <i>Authentication → Users → Add user → Create new user</i>, con su email y una contraseña, marcando <i>Auto Confirm User</i>. Después aparecerá en esta lista para darle centros. Ahí mismo se cambia una contraseña o se borra un usuario.</div>
    <div id="msgUsu" class="msg"></div>
    <div class="pie"><button class="btn sec" data-r="cerrar">Cerrar</button><button class="btn" data-r="guardar">Guardar permisos</button></div></div>`;
  document.body.appendChild(capa);
  capa.querySelector('[data-r=cerrar]').onclick = () => capa.remove();
  capa.querySelector('[data-r=guardar]').onclick = async () => {
    const ops = [];
    capa.querySelectorAll('tr[data-u]').forEach(tr => {
      const uid = tr.dataset.u, x = u.data.find(y => y.user_id === uid), nom = tr.querySelector('.uNom').value.trim();
      if (nom !== (x.nombre || '')) ops.push(sb.from('usuarios').update({ nombre: nom }).eq('user_id', uid));
      tr.querySelectorAll('.uCen').forEach(ch => { const t = tiene(uid, ch.value);
        if (ch.checked && !t) ops.push(sb.from('permisos').insert({ user_id: uid, centro: ch.value }));
        if (!ch.checked && t) ops.push(sb.from('permisos').delete().eq('user_id', uid).eq('centro', ch.value)); });
      const ad = tr.querySelector('.uAdm'); if (uid !== yo.id) {
        if (ad.checked && !esAd(uid)) ops.push(sb.from('admins').insert({ user_id: uid }));
        if (!ad.checked && esAd(uid)) ops.push(sb.from('admins').delete().eq('user_id', uid)); }
    });
    const res = await Promise.all(ops), err = res.find(r => r.error);
    if (err) return mensaje('msgUsu', 'Error al guardar: ' + err.error.message, false);
    capa.remove(); alert(ops.length ? 'Permisos guardados.' : 'No había cambios.');
  };
}

/* ---------- firma y modelos de contrato: guardados en la zona privada de Supabase ---------- */
// La versión web pública no lleva estos archivos dentro: los descarga tras entrar con usuario y contraseña.
// La versión instalada en el Mac de la administradora sí los lleva y los sube la primera vez.
const recursosLocales = () => ({ firma: FIRMA, firma_solomotos: FIRMA_SOLOMOTOS, pdf_MITRASTERO: MODELOS_PDF.MITRASTERO, pdf_HIPPOBOX: MODELOS_PDF.HIPPOBOX, pdf_FAC_MITRASTERO: MODELOS_PDF.FAC_MITRASTERO, pdf_FAC_HIPPOBOX: MODELOS_PDF.FAC_HIPPOBOX });
async function sincronizarRecursos() {
  if (FIRMA.length > 100) {
    if (!soyAdmin) return;
    const { data, error } = await sb.from('recursos').select('clave'); if (error) throw error;
    const hay = new Set(data.map(x => x.clave)), r = recursosLocales();
    for (const k of Object.keys(r)) if (!hay.has(k) && r[k] && r[k].length > 100) { const { error: e } = await sb.from('recursos').upsert({ clave: k, valor: r[k] }); if (e) throw e; }
    return;
  }
  const { data, error } = await sb.from('recursos').select('clave,valor'); if (error) throw error;
  for (const x of data) {
    if (x.clave === 'firma') FIRMA = x.valor;
    else if (x.clave === 'firma_solomotos') FIRMA_SOLOMOTOS = x.valor;
    else if (x.clave.startsWith('pdf_')) MODELOS_PDF[x.clave.slice(4)] = x.valor;
  }
}

/* ---------- copia semanal completa de todos los centros (cada lunes, en el ordenador que tenga carpeta de copias) ---------- */
const CLAVE_SEMANAL = 'gestionTrasteros_copiaSemanal';
function lunesDe(f) { const x = new Date(f); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return isoDe(x); }
function ultimaSemanal() { try { return localStorage.getItem(CLAVE_SEMANAL) || ''; } catch (e) { return ''; } }
function tocaCopiaSemanal() { return nubeActiva() && !!carpeta && ultimaSemanal() < lunesDe(new Date()); }
function textoCopiaSemanal() { const u = ultimaSemanal(); return '<br>Copia semanal de todos los centros: ' + (u ? 'última el <b>' + fmtF(u) + '</b>' : '<b>todavía no hecha</b>') + ' (se hace sola cada lunes, o el primer día de la semana que se abra el programa en este ordenador).'; }
function avisoFlotante(t, ok = true) {
  const a = document.createElement('div'); a.textContent = t;
  a.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:300;max-width:420px;padding:12px 16px;border-radius:8px;font-size:14px;box-shadow:0 6px 24px rgba(0,0,0,.25);color:#fff;background:' + (ok ? '#15803d' : '#b42318');
  document.body.appendChild(a); setTimeout(() => a.remove(), ok ? 7000 : 15000);
}
let copiaSemanalEnCurso = false;
async function copiaSemanal(permiso, forzar) {
  if (copiaSemanalEnCurso || !nubeActiva() || !carpeta || (!forzar && !tocaCopiaSemanal())) return false;
  copiaSemanalEnCurso = true; const dir = carpeta;
  try {
    if (!(await permiso)) throw new Error('el navegador no ha dado permiso para escribir en la carpeta (pulse «Permitir» cuando se lo pida)');
    const hoy = hoyISO(), hechos = [];
    for (const cid of misCentros) {
      const { d } = await leerCentroNube(cid);
      await escribirFichero(`Copia semanal ${centroNomCat(cid)} ${hoy}.json`, JSON.stringify(d), dir);
      hechos.push(`${centroNomCat(cid)} (${d.clientes.length} clientes, ${d.facturas.length} facturas)`);
    }
    try { localStorage.setItem(CLAVE_SEMANAL, hoy); } catch (e) {}
    avisoFlotante(`Copia semanal guardada en «${dir.name}»: ${hechos.join(' · ')}.`);
    if ($('estadoCarpeta')) estadoCarpeta();
    return true;
  } catch (e) { avisoFlotante('No se pudo hacer la copia semanal: ' + (e.message || e) + '. Se intentará la próxima vez que abra el programa.', false); return false; }
  finally { copiaSemanalEnCurso = false; }
}
document.addEventListener('DOMContentLoaded', () => {
  const b = $('btnCopiaSemanal'); if (!b || !nubeActiva()) return;
  b.classList.remove('oculto');
  b.onclick = () => { if (!carpeta) return mensaje('msgCarpeta', 'Primero elija la carpeta de copias.', false); copiaSemanal(pedirPermisoCarpeta(), true); };
});


/* ---------------- CORREO DESDE LA NUBE (función «enviar-correo» + Brevo) ---------------- */
const correoCfg = () => Object.assign({ modo: 'mail', remitente: '', nombre: '', responder: '' }, datos.correo || {});
const correoNube = () => nubeActiva() && correoCfg().modo === 'nube';
function aB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
async function enviarUnoNube(it, fichero) {
  const c = correoCfg(), body = { centro: CENTRO, para: String(it.para || '').trim(), asunto: it.asunto, texto: it.texto,
    remitente: c.remitente.trim(), nombre: c.nombre || datos.empresa.nombre || centroNom(CENTRO), responder: (c.responder || '').trim(), fichero };
  if (it.bytes || it.doc) body.pdf = aB64(it.bytes ? new Uint8Array(it.bytes) : new Uint8Array(it.doc.output('arraybuffer')));
  const { data, error } = await sb.functions.invoke('enviar-correo', { body });
  if (error) { let m = error.message; try { const j = await error.context.json(); m = j.error || m; } catch (e) { } throw new Error(m); }
  if (!data || !data.ok) throw new Error((data && data.error) || 'sin respuesta del servidor');
  return data;
}
// Devuelve la lista de posiciones de los correos enviados bien (o null si no se pudo empezar)
async function enviarLoteNube(items, idMsg) {
  const c = correoCfg();
  if (!emailValido(c.remitente)) { alert('Falta el correo remitente de este centro en Ajustes → Envío de correos.'); return null; }
  const ok = [], fallos = []; let hechos = 0, sig = 0;
  mensaje(idMsg, `Enviando ${items.length} correo(s)…`);
  const trabajador = async () => { while (sig < items.length) { const i = sig++, it = items[i];
    try { await enviarUnoNube(it, nombreArchivo(it.nombre + '.pdf')); ok.push(i); } catch (e) { fallos.push(`${it.para}: ${e.message}`); }
    hechos++; mensaje(idMsg, `Enviando correos… ${hechos} de ${items.length}`); } };
  await Promise.all([trabajador(), trabajador(), trabajador()]);
  ok.sort((a, b) => a - b);
  mensaje(idMsg, `${ok.length} correo(s) enviado(s)${fallos.length ? ` · ${fallos.length} con error` : ''}.`, !fallos.length);
  if (fallos.length) setTimeout(() => alert('No se pudieron enviar estos correos:\n\n' + fallos.join('\n')), 100);
  return ok;
}
function pintarCorreo() {
  const pn = $('panelEnvioCorreo'); if (!pn) return;
  pn.classList.toggle('oculto', !nubeActiva());
  if ($('pestAjCorreo')) { $('pestAjCorreo').classList.toggle('oculto', !nubeActiva()); if (!nubeActiva() && !$('ajCorreo').classList.contains('oculto')) verSubAj('ajEmpresa'); }
  const c = correoCfg();
  $('corModo').value = c.modo; $('corRemitente').value = c.remitente; $('corNombre').value = c.nombre; $('corResponder').value = c.responder;
  if ($('notaAsistente')) $('notaAsistente').classList.toggle('oculto', nubeActiva() && c.modo === 'nube');
  if (nubeActiva()) historialCorreo();
}
async function historialCorreo() {
  const h = $('corHistorial'); if (!h || !sb) return;
  let data, error; try { ({ data, error } = await sb.from('envios').select('fecha,para,asunto,estado,error,usuario').eq('centro', CENTRO).order('fecha', { ascending: false }).limit(30)); } catch (e) { error = e; }
  if (error) { h.textContent = 'No se pudo leer el registro de envíos.'; return; }
  h.innerHTML = data.length ? '<table class="tabla"><tr><th>Fecha</th><th>Para</th><th>Asunto</th><th>Estado</th></tr>' + data.map(e =>
    `<tr><td>${new Date(e.fecha).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${esc(e.para)}</td><td>${esc(e.asunto || '')}</td><td>${e.estado === 'enviado' ? 'Enviado' : '<b style="color:#b42318">Error</b>: ' + esc(e.error || '')}</td></tr>`).join('') + '</table>' : 'Todavía no se ha enviado ningún correo desde la nube.';
}
document.addEventListener('DOMContentLoaded', () => {
  if (!$('btnCorGuardar')) return;
  const leer = () => ({ modo: $('corModo').value, remitente: $('corRemitente').value.trim(), nombre: $('corNombre').value.trim(), responder: $('corResponder').value.trim() });
  $('btnCorGuardar').onclick = () => { const c = leer();
    if (c.modo === 'nube' && !emailValido(c.remitente)) return mensaje('msgCorreo', 'Escriba un correo remitente válido.', false);
    if (c.responder && !emailValido(c.responder)) return mensaje('msgCorreo', 'El correo para las respuestas no es válido.', false);
    datos.correo = c; guardarLocal(); pintarCorreo(); mensaje('msgCorreo', 'Guardado.'); };
  $('btnCorPrueba').onclick = async () => {
    const c = leer(); if (!emailValido(c.remitente)) return mensaje('msgCorreo', 'Escriba primero el correo remitente.', false);
    const para = prompt('¿A qué dirección envío el correo de prueba?', yo && yo.email || ''); if (!para) return;
    if (!emailValido(para)) return mensaje('msgCorreo', 'Esa dirección no es válida.', false);
    const ant = datos.correo; datos.correo = c; mensaje('msgCorreo', 'Enviando correo de prueba…');
    try { await enviarUnoNube({ para, asunto: 'Prueba de envío - ' + centroNom(CENTRO), texto: 'Este es un correo de prueba enviado desde Gestión Trasteros.\n\nSi lo recibe, el envío desde la nube funciona correctamente.' }, null);
      mensaje('msgCorreo', 'Correo de prueba enviado a ' + esc(para) + '. Compruebe que ha llegado (mire también en spam).'); }
    catch (e) { mensaje('msgCorreo', 'No se pudo enviar: ' + esc(e.message), false); }
    finally { datos.correo = ant; historialCorreo(); }
  };
});
