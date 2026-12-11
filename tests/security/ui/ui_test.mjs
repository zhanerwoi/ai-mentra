// Браузерные сценарии (5b, 5c, 9b, 4b). Нужен Playwright: npm i playwright
// 1) node tests/security/ui/server.mjs ./_worker.js <копия index.html с window.__re=re> 8787
// 2) node tests/security/ui/ui_test.mjs
import { chromium } from 'playwright';
const B = 'http://localhost:8787';
const ctl = d => fetch(B + '/__ctl?down=' + d).then(r => r.text());
const sql = q => fetch(B + '/__sql?q=' + encodeURIComponent(q)).then(r => r.json());
const out = [];
const rec = (id, name, ok, detail) => { out.push({ id, name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name} — ${detail}`); };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
await ctx.addInitScript(() => { try { localStorage.setItem('aimantra.lang', 'ru') } catch {} });
const errs = [];
let p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
// 5b. server down at start → explicit error screen, no local mode
await ctl(1);
await p.goto(B + '/'); await p.waitForTimeout(6500);
const txt = await p.evaluate(() => document.body.innerText);
const localBanner = await p.locator('#am-local').count();
const idb = await p.evaluate(async () => (await indexedDB.databases()).map(d => d.name));
await p.screenshot({ path: '/tmp/ui_down.png' });
rec('5b', 'Сервер недоступен при открытии сайта', txt.includes('Сервер временно недоступен') && !localBanner && !idb.includes('aimantra-local'), `экран ошибки: ${txt.includes('Сервер временно недоступен')}; локальный режим: ${localBanner ? 'включился' : 'нет'}; локальная БД в браузере: ${idb.includes('aimantra-local') ? 'создана' : 'нет'}`);
await ctl(0);
// login helper through the real UI
async function uiLogin(page, email, pw) {
  await page.goto(B + '/login'); await page.waitForTimeout(2500);
  await page.fill('input[type=email]', email); await page.fill('input[type=password]', pw);
  await page.getByRole('button', { name: /^(Кіру|Войти|Sign in)$/ }).last().click(); await page.waitForTimeout(2500);
}
await uiLogin(p, 'admin@jenpu.kz', 'AdminPass123!');
const created = await p.evaluate(async () => (await window.__re.api('/api/sync', { method: 'POST', body: { collection: 'students', upserts: [{ id: 's_ui', email: 'ui@jenpu.kz', fullName: 'UI Student', status: 'active', disciplineIds: ['ma1'], _password: 'Password123!' }] } })).ok);
// 9b. backup card + download
await p.evaluate(() => window.__re.go('/admin/admins')); await p.waitForTimeout(2000);
const card = await p.getByText('Резервное копирование').count();
const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }).catch(() => null), p.getByRole('button', { name: 'Скачать копию' }).click()]);
let dlOk = false, dlInfo = 'нет файла';
if (dl) { const path = await dl.path(); const j = JSON.parse((await import('node:fs')).readFileSync(path, 'utf8')); dlOk = j.format === 'ai-mentra-backup' && /^[0-9a-f]{64}$/.test(j.checksum) && j.tables.users.length >= 2; dlInfo = `${dl.suggestedFilename()}, пользователей ${j.tables.users.length}, checksum ${j.checksum.slice(0, 12)}…`; }
await p.screenshot({ path: '/tmp/ui_backup.png' });
rec('9b', 'Кнопка резервной копии у супер-админа', card > 0 && dlOk, `карточка: ${card > 0}; файл: ${dlInfo}`);
await p.evaluate(() => window.__re.logout()); await p.waitForTimeout(800);
// 5c. outage in the middle of work → indicator, persisted queue, resent after reconnect / reopen
await uiLogin(p, 'ui@jenpu.kz', 'Password123!');
const me = await p.evaluate(() => window.__re.me && window.__re.me.id);
await p.evaluate(() => window.__re.saveProgress(window.__re.me.id, 'ma1-online', { complete: true }));
await p.waitForTimeout(800);
await ctl(1);
await p.evaluate(() => { window.__re.saveProgress(window.__re.me.id, 'ma1-offline', { complete: true }); window.__re.track({ type: 'exercise', topicId: 'ma1-offline', exerciseId: 'e1', correct: true }); });
await p.waitForTimeout(3500);
const ind = await p.locator('#am-pending').innerText().catch(() => '');
const stored = await p.evaluate(k => localStorage.getItem(k), 'aimantra.pending.' + me);
await p.screenshot({ path: '/tmp/ui_pending.png' });
const before = (await sql("SELECT COUNT(*) n FROM progress WHERE topic_id='ma1-offline'"))[0].n;
// student closes the tab while offline, comes back when the server is up
await p.close({ runBeforeUnload: false });
await ctl(0);
p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
await p.goto(B + '/student'); await p.waitForTimeout(6000);
const after = (await sql("SELECT COUNT(*) n FROM progress WHERE topic_id='ma1-offline'"))[0].n;
const ev = (await sql("SELECT COUNT(*) n FROM events WHERE topic_id='ma1-offline'"))[0].n;
const stored2 = await p.evaluate(k => localStorage.getItem(k), 'aimantra.pending.' + me);
const ind2 = await p.locator('#am-pending').count();
rec('5c', 'Связь пропала во время работы, затем восстановилась', !!ind && !!stored && before === 0 && after === 1 && ev === 1 && !stored2 && !ind2,
  `индикатор: «${ind.slice(0, 70)}…»; очередь сохранена в браузере: ${!!stored}; на сервере до восстановления: ${before}; после повторного входа: прогресс ${after}, событие ${ev}; очередь очищена: ${!stored2}`);
// 4b. lockout message in UI
const ctx2 = await b.newContext(); await ctx2.addInitScript(() => { try { localStorage.setItem('aimantra.lang', 'ru') } catch {} });
const q = await ctx2.newPage();
await q.goto(B + '/login'); await q.waitForTimeout(2500);
let msg = '';
for (let k = 0; k < 6; k++) { await q.fill('input[type=email]', 'ui@jenpu.kz'); await q.fill('input[type=password]', 'wrong-' + k); await q.getByRole('button', { name: /^(Кіру|Войти|Sign in)$/ }).last().click(); await q.waitForTimeout(1200); }
msg = await q.evaluate(() => document.body.innerText);
await q.screenshot({ path: '/tmp/ui_lock.png' });
rec('4b', 'Сообщение о блокировке после серии неверных паролей', /Слишком много неудачных попыток/.test(msg), /Слишком много неудачных попыток/.test(msg) ? 'показано' : 'не показано');
console.log('page errors:', errs);
await b.close();
(await import('node:fs')).writeFileSync('/tmp/ui_results.json', JSON.stringify(out, null, 1));
