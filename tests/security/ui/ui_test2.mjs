import { chromium } from 'playwright';
const B = 'http://localhost:8787', out = [];
const rec = (id, name, ok, d) => { out.push({ id, name, ok, detail: d }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name} — ${d}`); };
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const errs = [];
async function ctxLogin(email, pw) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('aimantra.lang', 'ru') } catch {} });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(B + '/login'); await p.waitForTimeout(2500);
  await p.fill('input[type=email]', email); await p.fill('input[type=password]', pw);
  await p.getByRole('button', { name: /^(Кіру|Войти|Sign in)$/ }).last().click(); await p.waitForTimeout(2500);
  return { ctx, p };
}
const A = await ctxLogin('admin@jenpu.kz', 'AdminPass123!');
await A.p.evaluate(async () => { const s = (c, u) => window.__re.api('/api/sync', { method: 'POST', body: { collection: c, upserts: u } });
  await s('admins', [{ id: 'a_2', email: 'a2@jenpu.kz', fullName: 'Admin 2', status: 'active', _password: 'Password123!' }]);
  await s('teachers', [{ id: 't_a', email: 'ta@jenpu.kz', fullName: 'Teacher A', status: 'active', disciplineIds: ['ma1'], _password: 'Password123!' }]);
  await s('groups', [{ id: 'g_a', name: 'MT-21', teacherId: 't_a', disciplineIds: ['ma1'] }]);
  await s('students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1', status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: 'Password123!' }]); });
await A.p.reload(); await A.p.waitForTimeout(3000);
const A2 = await ctxLogin('a2@jenpu.kz', 'Password123!');
// both have the group loaded; A edits first through the normal client sync, then A2 with stale data
const edit = (p, name) => p.evaluate(n => { const g = window.__re.data.groups.map(x => x.id === 'g_a' ? { ...x, name: n } : x); window.__re.sync('groups', g); }, name);
await edit(A.p, 'MT-21 изменил админ 1'); await A.p.waitForTimeout(1500);
let reloaded = false; A2.p.on('framenavigated', f => { if (f === A2.p.mainFrame()) reloaded = true; });
await edit(A2.p, 'MT-21 изменил админ 2'); await A2.p.waitForTimeout(900);
const banner = await A2.p.evaluate(() => document.getElementById('am-banner')?.innerText || '');
await A2.p.screenshot({ path: '/tmp/ui2_conflict.png' });
await A2.p.waitForTimeout(3500);
const name = await (await fetch(B + '/__sql?q=' + encodeURIComponent("SELECT data FROM entities WHERE id='g_a'"))).json();
const after = await A2.p.evaluate(() => window.__re.data.groups.find(x => x.id === 'g_a')?.name);
rec('C3', 'Конфликт правок в интерфейсе', /изменил другой пользователь/.test(banner) && reloaded && JSON.parse(name[0].data).name === 'MT-21 изменил админ 1' && after === 'MT-21 изменил админ 1',
  `сообщение: «${banner.slice(0, 80)}»; страница обновлена: ${reloaded}; в базе: «${JSON.parse(name[0].data).name}»; после обновления видно: «${after}»`);
// security card
await A.p.evaluate(() => window.__re.go('/admin/admins')); await A.p.waitForTimeout(2500);
const card = await A.p.getByText('Журнал безопасности').count();
await A.p.screenshot({ path: '/tmp/ui2_security.png', fullPage: true });
rec('J2', 'Карточка «Журнал безопасности» у супер-админа', card > 0, `карточка: ${card > 0}`);
// logout everywhere
const S1 = await ctxLogin('s1@jenpu.kz', 'Password123!'); const S2 = await ctxLogin('s1@jenpu.kz', 'Password123!');
await S1.p.evaluate(async () => { await window.__re.changePassword('Password123!', 'Password456!'); });
await S2.p.close(); const S2b = await ctxLogin('s1@jenpu.kz', 'Password456!'); S2.p = S2b.p;
await S1.p.goto(B + '/student/profile?tab=security'); await S1.p.waitForTimeout(2500);
// one-time password dialog may be shown → close it via the API flag
const btn = S1.p.getByRole('button', { name: 'Выйти на всех устройствах' });
const has = await btn.count();
S1.p.once('dialog', d => d.accept());
if (has) await btn.click({ force: true });
await S1.p.waitForTimeout(2500);
const url = S1.p.url();
const other = await S2.p.evaluate(async () => (await fetch('/api/auth/me')).status);
rec('S3', 'Кнопка «Выйти на всех устройствах»', has > 0 && /\/login/.test(url) && other === 401, `кнопка: ${has > 0}; после нажатия: ${url.replace(B, '')}; второе устройство: ${other}`);
console.log('page errors:', errs);
(await import('node:fs')).writeFileSync('/tmp/ui2.json', JSON.stringify(out, null, 1));
await b.close();
