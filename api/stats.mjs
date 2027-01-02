// Gives the private dashboard at /dashboard/ its visitor numbers, which Vercel Web Analytics collects. Vercel runs this file at /api/stats/.
// Set these in Vercel, under Settings, Environment Variables. Never write their values in this file, because the code is public.
//   DASHBOARD_PASSWORD  the password for the dashboard, at least 12 characters
//   ANALYTICS_TOKEN     an access token from Vercel, limited to this project
import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://api.vercel.com/v1/query/web-analytics/visits/aggregate';
const TEAM = 'horology-house', PROJECT = process.env.VERCEL_PROJECT_ID || 'horologyhouse';
const COOKIE = 'hh-dash', KEEP = 30 * 86400; // stay signed in for 30 days
const HOUR = 3600e3, DAY = 24 * HOUR;
const LISTS = { countries: ['country', 100], pages: ['requestPath', 100], sources: ['referrerHostname', 30], devices: ['deviceType', 10], browsers: ['browserName', 10], systems: ['osName', 10] };

// Changing the password or the token signs everybody out.
const sign = (text, env) => createHmac('sha256', `${env.password}\n${env.token}`).update(text).digest('hex');
const same = (a, b, env) => timingSafeEqual(Buffer.from(sign(a, env)), Buffer.from(sign(b, env)));
function signedIn(request, env) {
  const [until, mark] = ((request.headers.get('cookie') || '').match(/(?:^|;\s*)hh-dash=([^;]+)/)?.[1] || '').split('.');
  return /^\d+$/.test(until || '') && Number(until) > Date.now() && same(mark || '', sign(until, env), env);
}

async function ask(env, by, since, until, limit, filter) {
  const u = new URL(API);
  Object.entries({ projectId: PROJECT, slug: TEAM, by, since, until, limit, ...(filter && { filter }) }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { Authorization: `Bearer ${env.token}` }, signal: AbortSignal.timeout(9000) });
  if (!r.ok) { console.error('Vercel Analytics answered', r.status, 'for', by, (await r.text()).slice(0, 300)); throw Object.assign(new Error('refused'), { status: r.status }); }
  return (await r.json()).data || [];
}
const sum = (rows) => rows.reduce((t, r) => ({ visitors: t.visitors + (r.visitors || 0), views: t.views + (r.pageviews || 0) }), { visitors: 0, views: 0 });

async function numbers(env, days, country) {
  const now = Date.now(), hourly = days === 1, step = hourly ? HOUR : DAY, n = hourly ? 24 : days;
  const first = Math.floor(now / step) * step - (n - 1) * step, iso = (t) => new Date(t).toISOString();
  const filter = country ? `country eq '${country}'` : '';
  const [series, total, before, every, ...lists] = await Promise.all([
    ask(env, hourly ? 'hour' : 'day', iso(first), iso(now), 100, filter),
    ask(env, 'environment', iso(first), iso(now), 10, filter),
    // The free plan keeps one month, so there is nothing to compare a whole month with.
    days > 7 ? null : ask(env, 'environment', iso(first - n * step), iso(first - 1), 10, filter).then(sum, () => null),
    country ? ask(env, 'country', iso(first), iso(now), 100) : null,
    ...Object.values(LISTS).map(([by, limit]) => ask(env, by, iso(first), iso(now), limit, filter)),
  ]);
  const found = new Map(series.map((r) => [Math.floor(Date.parse(r.timestamp) / step) * step, r]));
  const tidy = (rows, key) => rows.map((r) => ({ name: String(r[key] ?? ''), visitors: r.visitors || 0, views: r.pageviews || 0 }));
  const out = { days, country, hourly, total: sum(total), before, updated: iso(now),
    series: Array.from({ length: n }, (_, i) => { const t = first + i * step, r = found.get(t); return { at: iso(t), visitors: r?.visitors || 0, views: r?.pageviews || 0 }; }) };
  Object.keys(LISTS).forEach((k, i) => { out[k] = tidy(lists[i], LISTS[k][0]); });
  out.everyCountry = every ? tidy(every, 'country') : out.countries;
  return out;
}

const kept = new Map(); // the last answers, for one minute, so that quick clicks do not ask Vercel again
async function handle(request) {
  const answer = (status, body, more) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...more } });
  const env = { password: (process.env.DASHBOARD_PASSWORD || '').trim(), token: (process.env.ANALYTICS_TOKEN || '').trim() };
  if (!env.token || env.password.length < 12) return answer(503, { error: 'setup' });
  const cookie = (value, age) => ({ 'Set-Cookie': `${COOKIE}=${value}; Path=/api/stats; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });

  if (request.method === 'POST') {
    let given = '';
    try { const body = await request.text(); if (body.length < 2000) given = String(JSON.parse(body)?.password ?? '').trim(); } catch {}
    if (!same(given, env.password, env)) { await new Promise((r) => setTimeout(r, 1000)); return answer(401, { error: 'password' }); } // the wait slows down guessing
    const until = String(Date.now() + KEEP * 1000);
    return answer(200, { ok: true }, cookie(`${until}.${sign(until, env)}`, KEEP));
  }
  if (request.method === 'DELETE') return answer(200, { ok: true }, cookie('', 0));
  if (request.method !== 'GET') return answer(405, { error: 'method' });
  if (!signedIn(request, env)) return answer(401, { error: 'sign-in' });

  const q = new URL(request.url, 'https://x').searchParams, days = [1, 7, 30].includes(Number(q.get('days'))) ? Number(q.get('days')) : 7;
  const country = /^[A-Z]{2}$/.test(q.get('country') || '') ? q.get('country') : '', key = `${days} ${country}`, old = kept.get(key);
  if (old && Date.now() - old.at < 60e3) return answer(200, old.data);
  try {
    const data = await numbers(env, days, country);
    if (kept.size > 50) kept.clear();
    kept.set(key, { at: Date.now(), data });
    return answer(200, data);
  } catch (e) {
    if (!e.status) console.error('Could not read Vercel Analytics:', e.name, e.message);
    return answer(502, { error: { 401: 'token', 402: 'plan', 403: 'token', 404: 'off', 429: 'busy' }[e.status] || 'failed' });
  }
}

export default { fetch: handle };
