// Receives an enquiry from the website and emails it through Resend. Vercel runs this file at /api/enquiry/.
// Set these in Vercel, under Settings, Environment Variables. Never write their values in this file, because the code is public.
//   RESEND_API_KEY  the key from Resend
//   ENQUIRY_TO      the inbox that receives enquiries
//   ENQUIRY_FROM    optional, once your own domain is verified in Resend, for example: Horology House <enquiries@yourdomain.com>
const ALSO_ALLOWED = ['https://horologyhouse07.github.io']; // the copy of the site on GitHub
const LINES = [['name', 'Name', 200], ['company', 'Company', 200], ['country', 'Country', 120], ['email', 'Email', 200], ['buying_for', 'Buying for', 80], ['widths', 'Widths', 300], ['quantity', 'Quantity', 120]];
const EMAIL = /^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$/;
const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max);
const esc = (v) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function compose(d) {
  const rows = LINES.map(([key, label, max]) => [label, line(d[key], max)]).filter(([, v]) => v);
  const message = String(d.message ?? '').replace(/\r\n?/g, '\n').trim().slice(0, 6000);
  const straps = (Array.isArray(d.straps) ? d.straps : []).slice(0, 80).map((s) => [line(s?.name, 160), line(s?.ref, 40)]).filter(([n]) => n);
  const text = [...rows.map(([l, v]) => `${l}: ${v}`), '', straps.length ? `Straps (${straps.length}):` : 'No straps were added to the list.', ...straps.map(([n, r]) => `- ${n}${r ? ` (${r})` : ''}`), ...(message ? ['', 'Message:', message] : []), '', 'Reply to this email to answer the buyer.'].join('\n');
  const html = `<div style="font:16px/1.5 Helvetica,Arial,sans-serif;color:#1b1613;max-width:600px"><h1 style="font-size:22px;font-weight:normal;margin:0 0 16px">New enquiry</h1><table cellpadding="0" cellspacing="0">${rows.map(([l, v]) => `<tr><td style="padding:4px 20px 4px 0;color:#6b625c;vertical-align:top">${l}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join('')}</table>`
    + (straps.length ? `<h2 style="font-size:17px;margin:24px 0 8px">Straps (${straps.length})</h2><ul style="margin:0;padding-left:20px">${straps.map(([n, r]) => `<li>${esc(n)}${r ? ` <span style="color:#6b625c">${esc(r)}</span>` : ''}</li>`).join('')}</ul>` : '<p style="margin:24px 0 0">No straps were added to the list.</p>')
    + (message ? `<h2 style="font-size:17px;margin:24px 0 8px">Message</h2><p style="margin:0;white-space:pre-wrap">${esc(message)}</p>` : '')
    + '<p style="margin:28px 0 0;color:#6b625c">Reply to this email to answer the buyer.</p></div>';
  return { text, html };
}

async function handle(request) {
  const origin = request.headers.get('origin') || '';
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host;
  const allowed = origin === `https://${host}` || ALSO_ALLOWED.includes(origin);
  const headers = { 'Cache-Control': 'no-store', Vary: 'Origin', ...(allowed && { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type' }) };
  const answer = (status, body) => Response.json(body, { status, headers });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return answer(405, { ok: false });
  if (!allowed) return answer(403, { ok: false });

  let d;
  try {
    const body = await request.text();
    if (body.length > 60000) return answer(413, { ok: false });
    d = JSON.parse(body);
  } catch { return answer(400, { ok: false }); }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return answer(400, { ok: false });
  if (line(d.website, 200)) return answer(200, { ok: true }); // a hidden field that only spam robots fill in
  const missing = ['name', 'company', 'country', 'email'].filter((k) => !line(d[k], 200));
  if (!missing.includes('email') && !EMAIL.test(line(d.email, 200))) missing.push('email');
  if (missing.length) return answer(422, { ok: false, missing });

  const { RESEND_API_KEY: key, ENQUIRY_TO: to, ENQUIRY_FROM: from } = process.env;
  if (!key || !to) { console.error('Enquiry not sent: RESEND_API_KEY or ENQUIRY_TO is missing in Vercel'); return answer(503, { ok: false }); }
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(9000),
      headers: { Authorization: `Bearer ${key.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: from || 'Horology House website <onboarding@resend.dev>', to: [to.trim()], reply_to: line(d.email, 200), subject: `Enquiry from ${line(d.company, 100)}, ${line(d.country, 60)}`, ...compose(d) }),
    });
    if (r.ok) return answer(200, { ok: true });
    console.error('Enquiry not sent. Resend answered', r.status, (await r.text()).slice(0, 400));
  } catch (e) { console.error('Enquiry not sent. Could not reach Resend:', e?.name); }
  return answer(502, { ok: false });
}

export default { fetch: handle };
