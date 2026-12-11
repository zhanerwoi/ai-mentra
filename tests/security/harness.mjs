// Server-side test harness: real _worker.js + SQLite-backed D1 shim
import { makeD1 } from './d1shim.mjs';
let n = 0;
export async function boot(workerPath, envExtra = {}, dbPath) {
  const { pathToFileURL } = await import('node:url');
  const mod = await import(pathToFileURL(workerPath).href + '?v=' + (++n));
  const env = { DB: makeD1(dbPath), ADMIN_EMAIL: 'admin@jenpu.kz', ADMIN_PASSWORD: 'AdminPass123!', ASSETS: { fetch: async () => new Response('<html>ok</html>', { headers: { 'content-type': 'text/html' } }) }, ...envExtra };
  const W = mod.default;
  const ORIGIN = 'https://ai-mentra.pages.dev';
  function client(ip = '10.0.0.1') {
    const jar = {};
    async function req(path, { method = 'GET', body, headers = {}, raw } = {}) {
      const h = new Headers({ 'cf-connecting-ip': ip, 'user-agent': 'Mozilla/5.0 Chrome/120 Windows', ...headers });
      if (method !== 'GET' && !h.has('origin') && !headers.__noOrigin) h.set('origin', ORIGIN);
      h.delete('__noOrigin');
      const ck = Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ');
      if (ck) h.set('cookie', ck);
      let b;
      if (raw !== undefined) b = raw; else if (body !== undefined) { b = JSON.stringify(body); if (!h.has('content-type')) h.set('content-type', 'application/json'); }
      const res = await W.fetch(new Request(ORIGIN + path, { method, headers: h, body: b }), env, { waitUntil() {} });
      const sc = res.headers.get('set-cookie');
      if (sc) { const m = /^([^=]+)=([^;]*)/.exec(sc); if (m) { if (m[2]) jar[m[1]] = m[2]; else delete jar[m[1]]; } }
      const ct = res.headers.get('content-type') || '';
      const data = ct.includes('json') ? await res.json() : await res.arrayBuffer();
      return { status: res.status, data, headers: res.headers };
    }
    return { req, jar, login: (email, password) => req('/api/auth/login', { method: 'POST', body: { email, password } }) };
  }
  return { env, W, client };
}
