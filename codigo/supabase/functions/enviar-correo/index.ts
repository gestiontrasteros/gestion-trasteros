// Función de Supabase «enviar-correo»: envía un email con un PDF adjunto mediante Brevo.
// La clave de Brevo se guarda como secreto BREVO_API_KEY en Supabase (nunca en el programa).
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const res = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return res({ ok: false, error: 'Método no permitido' }, 405);
  try {
    const auth = req.headers.get('Authorization') || '';
    const clave = req.headers.get('apikey') || Deno.env.get('SUPABASE_ANON_KEY') || '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, clave, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
    if (!user) return res({ ok: false, error: 'Sesión no válida. Vuelva a entrar en el programa.' }, 401);

    const b = await req.json();
    const { data: permitido, error: ep } = await sb.rpc('puede', { c: b.centro });
    if (ep || !permitido) return res({ ok: false, error: 'No tiene permiso para enviar correos de este centro.' }, 403);
    if (!EMAIL.test(b.para || '')) return res({ ok: false, error: 'Dirección del destinatario no válida' });
    if (!EMAIL.test(b.remitente || '')) return res({ ok: false, error: 'Falta el correo remitente en Ajustes' });
    if (b.pdf && b.pdf.length > 8_000_000) return res({ ok: false, error: 'El PDF es demasiado grande' });

    const key = Deno.env.get('BREVO_API_KEY');
    if (!key) return res({ ok: false, error: 'Falta configurar la clave de Brevo en Supabase' });

    const correo: Record<string, unknown> = {
      sender: { email: b.remitente, name: b.nombre || b.remitente },
      to: [{ email: b.para }],
      subject: String(b.asunto || '').slice(0, 250) || '(sin asunto)',
      textContent: String(b.texto || ' '),
    };
    if (b.pdf) correo.attachment = [{ name: b.fichero || 'documento.pdf', content: b.pdf }];
    if (EMAIL.test(b.responder || '')) correo.replyTo = { email: b.responder };

    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(correo),
    });
    const j = await r.json().catch(() => ({}));
    const ok = r.ok;
    await sb.from('envios').insert({
      centro: b.centro, para: b.para, asunto: correo.subject, fichero: b.fichero || null,
      estado: ok ? 'enviado' : 'error', mensaje_id: j.messageId || null,
      error: ok ? null : (j.message || 'HTTP ' + r.status), usuario: user.email,
    });
    return res(ok ? { ok: true, id: j.messageId } : { ok: false, error: j.message || 'Error de Brevo ' + r.status });
  } catch (e) {
    return res({ ok: false, error: String((e as Error).message || e) }, 500);
  }
});
