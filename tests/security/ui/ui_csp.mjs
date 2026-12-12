// Crawl the app as every role with the production CSP; collect CSP violations, page errors; check report endpoint and backup UI.
import { chromium } from 'playwright';
const B = 'http://localhost:8787';
const sql = q => fetch(B + '/__sql?q=' + encodeURIComponent(q)).then(r => r.json());
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const viol = [], errs = [];
async function ctxLogin(email, pw) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('aimantra.lang', 'ru') } catch {} document.addEventListener('securitypolicyviolation', e => console.log('CSPV ' + e.effectiveDirective + ' ' + e.blockedURI + ' ' + e.sourceFile + ':' + e.lineNumber)); });
  const p = await ctx.newPage();
  p.on('console', m => { const t = m.text(); if (t.startsWith('CSPV') || /Content Security Policy/.test(t)) viol.push(email + ' ' + p.url().replace(B, '') + ' :: ' + t.slice(0, 220)); });
  p.on('pageerror', e => errs.push(email + ' ' + p.url().replace(B, '') + ' :: ' + String(e).slice(0, 200)));
  if (email) {
    await p.goto(B + '/login'); await p.waitForTimeout(2500);
    await p.fill('input[type=email]', email); await p.fill('input[type=password]', pw);
    await p.getByRole('button', { name: /^(Кіру|Войти|Sign in)$/ }).last().click(); await p.waitForTimeout(2500);
  }
  return { ctx, p };
}
const visit = async (p, paths) => { for (const x of paths) { await p.goto(B + x); await p.waitForTimeout(1800); } };
// anonymous pages
const anon = await ctxLogin(null); await visit(anon.p, ['/', '/login', '/register']);
// admin seeds data
const A = await ctxLogin('admin@jenpu.kz', 'AdminPass123!');
await A.p.evaluate(async () => { const s = (c, u) => window.__re.api('/api/sync', { method: 'POST', body: { collection: c, upserts: u } });
  await s('teachers', [{ id: 't_a', email: 'ta@jenpu.kz', fullName: 'Teacher A', status: 'active', disciplineIds: ['ma1', 'linalg'], _password: 'Password123!' }]);
  await s('groups', [{ id: 'g_a', name: 'MT-21', teacherId: 't_a', disciplineIds: ['ma1', 'linalg'] }]);
  await s('students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1', status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1', 'linalg'], _password: 'Password123!' }]); });
await visit(A.p, ['/admin', '/admin/teachers', '/admin/students', '/admin/students/s_1', '/admin/students/s_1/report', '/admin/disciplines', '/admin/courses', '/admin/groups', '/admin/groups/g_a', '/admin/materials', '/admin/sigma', '/admin/analytics', '/admin/tokens', '/admin/settings', '/admin/admins']);
// backup UI: encrypted download, check, restore warning
await A.p.goto(B + '/admin/admins'); await A.p.waitForTimeout(2500);
const pw = A.p.locator('input[type=password]');
await pw.nth(0).fill('Backup-Pass-2026!'); await pw.nth(1).fill('Backup-Pass-2026!');
const [dl] = await Promise.all([A.p.waitForEvent('download', { timeout: 20000 }).catch(() => null), A.p.getByRole('button', { name: 'Скачать копию' }).click()]);
const fs = await import('node:fs'); let bk = null; if (dl) bk = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
const fpath = '/tmp/ui_backup_v2.json'; if (bk) fs.writeFileSync(fpath, JSON.stringify(bk));
await A.p.locator('input[type=file][accept*="json"]').setInputFiles(fpath); await A.p.waitForTimeout(500);
await A.p.locator('input[type=password]').nth(2).fill('Backup-Pass-2026!');
await A.p.getByRole('button', { name: 'Проверить файл' }).click(); await A.p.waitForTimeout(2000);
const warn = await A.p.getByText(/ВСЕ текущие данные будут заменены/).count();
const restoreBtnDisabled = await A.p.getByRole('button', { name: 'Восстановить', exact: true }).isDisabled();
await A.p.screenshot({ path: '/tmp/ui_backup_v2.png', fullPage: true });
await A.p.getByText('Понимаю, текущие данные нужно заменить').click();
await A.p.getByRole('button', { name: 'Восстановить', exact: true }).click(); await A.p.waitForTimeout(4500);
const A2 = await ctxLogin('admin@jenpu.kz', 'AdminPass123!'); await A2.p.goto(B + '/admin/admins'); await A2.p.waitForTimeout(2500);
const rbPanel = await A2.p.getByRole('button', { name: 'Откатить' }).count();
await A2.p.screenshot({ path: '/tmp/ui_backup_v2_after.png', fullPage: true });
// teacher + student pages
const T = await ctxLogin('ta@jenpu.kz', 'Password123!');
await visit(T.p, ['/teacher', '/teacher/students', '/teacher/students/s_1', '/teacher/groups', '/teacher/groups/g_a', '/teacher/disciplines', '/teacher/courses', '/teacher/assignments', '/teacher/compare', '/teacher/materials', '/teacher/sigma', '/teacher/analytics', '/teacher/settings']);
const S = await ctxLogin('s1@jenpu.kz', 'Password123!');
await S.p.evaluate(async () => { try { await window.__re.changePassword('Password123!', 'Password456!') } catch {} });
await visit(S.p, ['/student', '/student/disciplines', '/student/path', '/student/diagnostics', '/student/report', '/student/theory', '/student/practice', '/student/exam', '/student/mentor', '/student/results', '/student/profile', '/student/sigma']);
// open a lecture with formulas & widgets
await S.p.goto(B + '/student/disciplines'); await S.p.waitForTimeout(2000);
const firstTopic = S.p.locator('a[href*="/student/theory"], a[href*="topic"]').first(); if (await firstTopic.count()) { await firstTopic.click(); await S.p.waitForTimeout(3000); }
await S.p.screenshot({ path: '/tmp/ui_csp_student.png' });
// report endpoint works (forged report from the browser)
await S.p.evaluate(() => fetch('/api/csp-report', { method: 'POST', headers: { 'content-type': 'application/csp-report' }, body: JSON.stringify({ 'csp-report': { 'document-uri': location.href, 'violated-directive': 'script-src-elem', 'effective-directive': 'script-src-elem', 'blocked-uri': 'https://evil.example/x.js' } }) }));
await A2.p.waitForTimeout(500);
const rep = await sql("SELECT COUNT(*) n FROM events WHERE type='csp_violation'");
const hdr = await fetch(B + '/'); const csp = hdr.headers.get('content-security-policy');
console.log(JSON.stringify({ cspHeader: csp.slice(0, 160) + '…', violations: viol, pageErrors: errs, reportsStored: rep[0].n, backup: { downloaded: !!bk, version: bk?.version, warnShown: warn > 0, restoreDisabledBeforeAck: restoreBtnDisabled, rollbackPanelAfterRestore: rbPanel > 0 } }, null, 1));
await b.close();
