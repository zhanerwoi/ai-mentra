// Local "production-like" server: real _worker.js on Node, SQLite D1 shim, serves index.html via ASSETS.
import http from 'node:http'; import fs from 'node:fs';
import { makeD1 } from '../d1shim.mjs';
const [workerPath, htmlPath, port = 8787] = process.argv.slice(2);
const mod = await import((await import('node:url')).pathToFileURL(workerPath).href);
const html = fs.readFileSync(htmlPath);
const state = { down: false };
const env = { DB: makeD1(), ADMIN_EMAIL: 'admin@jenpu.kz', ADMIN_PASSWORD: 'AdminPass123!',
  ASSETS: { fetch: async () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }) } };
globalThis.__env = env;
http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (url.pathname === '/__ctl') { state.down = url.searchParams.get('down') === '1'; res.end('down=' + state.down); return; }
  if (url.pathname === '/__sql') { const q = url.searchParams.get('q'); try { res.end(JSON.stringify(env.DB._db.prepare(q).all())); } catch (e) { res.end('ERR ' + e.message); } return; }
  if (state.down && url.pathname.startsWith('/api/')) { req.socket.destroy(); return; }   // simulate outage: connection drops
  const chunks = []; for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const r = await mod.default.fetch(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body }), env, { waitUntil() {} });
  const h = {}; r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
}).listen(+port, () => console.log('listening', port));
