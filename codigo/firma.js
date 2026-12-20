
/* ---------------- FIRMA DEL CLIENTE EN TABLET (contratos) ---------------- */
// Huecos de firma del cliente en los modelos PDF de cada centro (puntos PDF, origen arriba-izquierda)
const HUECOS_FIRMA = {
  MITRASTERO: [{ p: 0, x0: 142, top: 652, x1: 255, bottom: 737 }, { p: 1, x0: 198, top: 652, x1: 312, bottom: 737 }],
  HIPPOBOX: [{ p: 0, x0: 142, top: 652, x1: 255, bottom: 737 }, { p: 1, x0: 198, top: 652, x1: 312, bottom: 737 },
    { p: 3, x0: 383, top: 184, x1: 496, bottom: 269 }, { p: 7, x0: 340, top: 468, x1: 454, bottom: 553 }]
};
const encaje = (w, h, bw, bh) => { const f = Math.min(bw / w, bh / h); return { w: w * f, h: h * f }; };
// Dibuja la firma del cliente en un PDF de jsPDF, centrada en la caja (mm)
function firmaJsPDF(doc, k, x, y, bw, bh) {
  const fc = k && k.firmaCliente; if (!fc || !fc.img) return;
  const t = encaje(fc.w || 3, fc.h || 1, bw, bh);
  try { doc.addImage(fc.img, 'PNG', x + (bw - t.w) / 2, y + (bh - t.h) / 2, t.w, t.h); } catch (e) { }
}
// Añade la firma del cliente a un modelo PDF (pdf-lib) ya rellenado
async function firmaModelo(pdf, clave, k) {
  const fc = k && k.firmaCliente, huecos = HUECOS_FIRMA[clave]; if (!fc || !fc.img || !huecos) return;
  const png = await pdf.embedPng(b64aBytes(fc.img.split(',')[1])), pags = pdf.getPages();
  for (const h of huecos) {
    const pg = pags[h.p]; if (!pg) continue;
    const H = pg.getHeight(), bw = h.x1 - h.x0, bh = h.bottom - h.top, t = encaje(png.width, png.height, bw, bh);
    pg.drawImage(png, { x: h.x0 + (bw - t.w) / 2, y: H - h.bottom + (bh - t.h) / 2, width: t.w, height: t.h });
  }
}

// Pantalla de firma: devuelve una promesa que se resuelve true si el cliente ha firmado
function firmarContrato(k) {
  return new Promise(resolve => {
    const c = cliente(k.clienteId) || {}, i = importes(k.forma, k.tarifa);
    const capa = document.createElement('div'); capa.id = 'capaFirma';
    capa.innerHTML = `<div class="fiCaja">
      <div class="fiCab"><div><b>Firma del contrato ${esc(k.codigo)}</b> · ${etqU(k.centro, k.trastero)} · ${esc(centroNom(k.centro))}<br>
        <span>${esc(c.nombre || '')}${c.nif ? ' · ' + esc(c.nif) : ''} · ${euros(i.total)}/mes · inicio ${fmtF(k.inicio)}</span></div>
        <button class="btn sec" id="fiVer">Ver contrato</button></div>
      <p class="fiTxt">Firme con el dedo dentro del recuadro. Con su firma, el cliente acepta las condiciones particulares y generales del contrato.</p>
      <div class="fiZona"><canvas id="fiLienzo"></canvas><div class="fiLinea">Firma del cliente</div></div>
      <div class="fiBot"><button class="btn sec" id="fiTP" style="margin-right:auto;display:none">Firmar con el trackpad</button><span id="fiTPinfo" class="fiTP"></span><button class="btn sec" id="fiCancelar">Cancelar</button><button class="btn sec" id="fiBorrar">Borrar</button><button class="btn" id="fiAceptar" disabled>Aceptar firma</button></div>
    </div>`;
    document.body.appendChild(capa); document.documentElement.classList.add('fiAbierta');
    const cv = $('fiLienzo'), ctx = cv.getContext('2d'); let trazos = 0, dibujando = false, ult = null;
    const ajustar = () => { const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b1f4d'; ctx.lineWidth = 3.4; trazos = 0; $('fiAceptar').disabled = true; };
    requestAnimationFrame(() => ajustar());
    const alRedim = () => { if (!trazos) return ajustar(); const copia = document.createElement('canvas'); copia.width = cv.width; copia.height = cv.height; copia.getContext('2d').drawImage(cv, 0, 0);
      const n = trazos; ajustar(); const r = cv.getBoundingClientRect(); ctx.drawImage(copia, 0, 0, r.width, r.height); trazos = n; $('fiAceptar').disabled = false; }; window.addEventListener('resize', alRedim);
    // Trazo suavizado: filtra el temblor y dibuja curvas entre puntos medios (sirve para dedo, ratón y tableta digitalizadora)
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let suave = null, medio = null;
    const punto = p => {
      suave = suave ? { x: suave.x * 0.45 + p.x * 0.55, y: suave.y * 0.45 + p.y * 0.55 } : p;
      const m = { x: (ult.x + suave.x) / 2, y: (ult.y + suave.y) / 2 };
      ctx.beginPath(); ctx.moveTo(medio.x, medio.y); ctx.quadraticCurveTo(ult.x, ult.y, m.x, m.y); ctx.stroke();
      ult = suave; medio = m;
    };
    const empezar = e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { }
      dibujando = true; ult = medio = pos(e); suave = null; ctx.beginPath(); ctx.arc(ult.x, ult.y, ctx.lineWidth / 2, 0, 7); ctx.fillStyle = '#0b1f4d'; ctx.fill(); };
    // Modo trackpad: un toque empieza a trazar siguiendo el dedo (sin apretar) y otro toque lo para
    let modoTP = false;
    const infoTP = () => { $('fiTPinfo').textContent = !modoTP ? '' : dibujando ? '● Trazando: toque otra vez para levantar el lápiz' : 'Toque el trackpad para empezar a trazar'; capa.classList.toggle('fiTraz', modoTP && dibujando); };
    cv.addEventListener('pointerdown', e => {
      if (!modoTP) return empezar(e);
      e.preventDefault(); if (dibujando) fin(); else { dibujando = true; ult = medio = pos(e); suave = null; } infoTP();
    });
    cv.addEventListener('pointermove', e => {
      if (modoTP) { if (dibujando) punto(pos(e)); return; }
      if (!dibujando) { if (e.pointerType !== 'touch' && (e.buttons & 1)) empezar(e); return; }
      // Si el lápiz se levantó sin avisar (o se mueve el trackpad sin pulsar), el trazo termina
      if (e.pointerType !== 'touch' && !(e.buttons & 1)) return fin();
      e.preventDefault(); const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (evs.length ? evs : [e]).forEach(x => punto(pos(x)));
    });
    const fin = () => { if (dibujando) { dibujando = false; if (ult && medio) { ctx.beginPath(); ctx.moveTo(medio.x, medio.y); ctx.lineTo(ult.x, ult.y); ctx.stroke(); } trazos++; $('fiAceptar').disabled = false; } };
    const finN = () => { if (!modoTP) fin(); };
    cv.addEventListener('pointerup', finN); cv.addEventListener('pointercancel', finN); cv.addEventListener('lostpointercapture', finN);
    cv.addEventListener('pointerleave', () => { if (modoTP && dibujando) { fin(); infoTP(); } });
    // En ordenador (ratón o tableta digitalizadora) la firma se abre a pantalla completa: así toda la tableta corresponde al recuadro
    const conPuntero = window.matchMedia && window.matchMedia('(pointer: fine)').matches && !('ontouchstart' in window);
    if (conPuntero && capa.requestFullscreen) capa.requestFullscreen().catch(() => { });
    if (conPuntero) { const b = $('fiTP'); b.style.display = ''; b.onclick = () => { if (dibujando) fin(); modoTP = !modoTP; b.textContent = modoTP ? 'Volver al modo normal' : 'Firmar con el trackpad'; b.classList.toggle('ok', modoTP); infoTP(); }; }
    const cerrar = ok => { window.removeEventListener('resize', alRedim); document.removeEventListener('keydown', teclas); if (document.fullscreenElement === capa && document.exitFullscreen) document.exitFullscreen().catch(() => { });
      capa.remove(); document.documentElement.classList.remove('fiAbierta'); resolve(ok); };
    const teclas = e => { if (e.key === 'Enter' && !$('fiAceptar').disabled) { e.preventDefault(); $('fiAceptar').click(); } else if (e.key === 'Escape' && !document.fullscreenElement) $('fiCancelar').click(); };
    document.addEventListener('keydown', teclas);
    $('fiBorrar').onclick = () => { dibujando = false; ajustar(); if (typeof infoTP === 'function') infoTP(); };
    $('fiCancelar').onclick = () => { if (!trazos || confirmar('¿Salir sin guardar la firma?')) cerrar(false); };
    $('fiVer').onclick = () => (document.fullscreenElement && document.exitFullscreen ? document.exitFullscreen().catch(() => { }) : Promise.resolve()).then(() => contratoPDF(k)).then(b => { const u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); if (!window.open(u, '_blank')) guardarBytes(b, `Contrato ${k.codigo}.pdf`); });
    $('fiAceptar').onclick = () => {
      const rec = recortarFirma(cv); if (!rec) return alert('La firma está vacía.');
      k.firmaCliente = { img: rec.img, w: rec.w, h: rec.h, fecha: new Date().toISOString(), por: (typeof yo !== 'undefined' && yo && yo.email) || '' };
      cambios(); cerrar(true);
    };
  });
}
// Recorta el lienzo a la zona firmada y lo reduce (PNG transparente, máx. 600 px de ancho)
function recortarFirma(cv) {
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const m = 6; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(cv.width - 1, x1 + m); y1 = Math.min(cv.height - 1, y1 + m);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, f = Math.min(1, 600 / w, 260 / h), o = document.createElement('canvas');
  o.width = Math.max(1, Math.round(w * f)); o.height = Math.max(1, Math.round(h * f));
  const oc = o.getContext('2d'); oc.imageSmoothingQuality = 'high'; oc.drawImage(cv, x0, y0, w, h, 0, 0, o.width, o.height);
  return { img: o.toDataURL('image/png'), w: o.width, h: o.height };
}
const FI_CSS = `#capaFirma{position:fixed;inset:0;background:#e9edf3;z-index:9000;display:flex;align-items:stretch;justify-content:center;padding:14px}
#capaFirma .fiCaja{background:#fff;border-radius:14px;box-shadow:0 6px 30px rgba(0,0,0,.18);width:100%;max-width:1200px;display:flex;flex-direction:column;padding:16px 18px;gap:10px}
#capaFirma .fiCab{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;font-size:17px;color:#1e3a5f}
#capaFirma .fiCab span{font-size:14px;color:#4a5568}
#capaFirma .fiTxt{margin:0;font-size:14px;color:#4a5568}
#capaFirma .fiZona{position:relative;flex:1;min-height:220px;border:2px dashed #9fb3c8;border-radius:12px;background:#fbfcfe}
#capaFirma canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair}
#capaFirma .fiLinea{position:absolute;left:8%;right:8%;bottom:22%;border-top:1px solid #9fb3c8;text-align:center;font-size:12px;color:#7b8794;padding-top:4px;pointer-events:none}
#capaFirma .fiBot{display:flex;justify-content:flex-end;align-items:center;gap:10px}
#capaFirma .fiTP{font-size:14px;color:#b45309;font-weight:bold;margin-right:auto}
#capaFirma.fiTraz .fiZona{border-color:#e8a33d;border-style:solid}
#capaFirma .fiBot .btn{font-size:16px;padding:12px 22px}
html.fiAbierta,html.fiAbierta body{overflow:hidden;overscroll-behavior:none}
#capaFirma:fullscreen{padding:10px;background:#e9edf3}#capaFirma:fullscreen .fiCaja{max-width:none}`;
document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = FI_CSS; document.head.appendChild(s); });
