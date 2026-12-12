// AI-Mentra stage-1 security scenarios against the real _worker.js (Node + SQLite D1 shim).
// usage: node --no-warnings tests/security/scenarios.mjs [path/to/_worker.js]
import { boot } from './harness.mjs';
import { makeD1 } from './d1shim.mjs';
import { fileURLToPath } from 'node:url'; import path from 'node:path';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = path.resolve(process.argv[2] || path.join(HERE, '../../_worker.js'));
const results = [];
const rec = (id, name, ok, detail = '') => { results.push({ id, name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name}${detail ? ' — ' + detail : ''}`); };
const PW = 'Password123!';

async function setup(extraEnv = {}, dbPath) {
  const S = await boot(W, extraEnv, dbPath);
  const admin = S.client('10.0.0.100');
  const r = await admin.login('admin@jenpu.kz', 'AdminPass123!');
  if (r.status !== 200) throw new Error('admin login failed ' + JSON.stringify(r.data));
  const sync = (c, collection, upserts, deletes) => c.req('/api/sync', { method: 'POST', body: { collection, upserts, deletes } });
  // two teachers, each with a group and a discipline
  let x = await sync(admin, 'teachers', [
    { id: 't_a', email: 'ta@jenpu.kz', fullName: 'Teacher A', status: 'active', disciplineIds: ['ma1'], _password: PW },
    { id: 't_b', email: 'tb@jenpu.kz', fullName: 'Teacher B', status: 'active', disciplineIds: ['linalg'], _password: PW }]);
  if (x.status !== 200) throw new Error('teachers ' + JSON.stringify(x.data));
  x = await sync(admin, 'groups', [{ id: 'g_a', name: 'MT-21', teacherId: 't_a', disciplineIds: ['ma1'] }, { id: 'g_b', name: 'MT-22', teacherId: 't_b', disciplineIds: ['linalg'] }]);
  if (x.status !== 200) throw new Error('groups ' + JSON.stringify(x.data));
  const studs = [];
  for (let k = 1; k <= 3; k++) studs.push({ id: 's_a' + k, email: `sa${k}@jenpu.kz`, fullName: 'Student A' + k, status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW });
  studs.push({ id: 's_b1', email: 'sb1@jenpu.kz', fullName: 'Student B1', status: 'active', teacherId: 't_b', groupId: 'g_b', disciplineIds: ['linalg'], _password: PW });
  x = await sync(admin, 'students', studs);
  if (x.status !== 200) throw new Error('students ' + JSON.stringify(x.data));
  return { ...S, admin, sync };
}
const pdfBytes = () => new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');
function zipWith(names) { // minimal "zip-like" bytes: local header signature + file names
  const parts = [new Uint8Array([0x50, 0x4b, 0x03, 0x04])];
  for (const n of names) parts.push(new TextEncoder().encode(n + '\0'));
  const len = parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}

const S = await setup();
const { client, admin, sync, env } = S;
const ta = client('10.0.1.1'), tb = client('10.0.1.2'), sa1 = client('10.0.2.1'), sb1 = client('10.0.2.2');
await ta.login('ta@jenpu.kz', PW); await tb.login('tb@jenpu.kz', PW);

// 1. Student logs in with own account
{
  const r = await sa1.login('sa1@jenpu.kz', PW);
  const b = await sa1.req('/api/bootstrap');
  const ok = r.status === 200 && b.data.me?.id === 's_a1' && b.data.students.length === 1 && b.data.students[0].id === 's_a1';
  rec(1, 'Студент входит в свой аккаунт', ok, `login ${r.status}, видит студентов: ${b.data.students?.length}`);
}
// 2. Student tries to access another student's profile/data
{
  const up = await sync(sa1, 'students', [{ id: 's_a2', email: 'sa2@jenpu.kz', fullName: 'HACKED' }]);
  const conv0 = await sa1.req('/api/conversations', { method: 'POST', body: { id: 'c_victim', messages: [] } });
  await (async () => { const v = client('10.0.2.9'); await v.login('sa2@jenpu.kz', PW); await v.req('/api/conversations', { method: 'POST', body: { id: 'c_v2', messages: [] } }); })();
  const conv = await sa1.req('/api/conversations', { method: 'POST', body: { id: 'c_v2', messages: [{ role: 'user', text: { kk: 'x' } }] } });
  const b = await sa1.req('/api/bootstrap');
  const leaks = JSON.stringify(b.data).includes('sa2@jenpu.kz');
  const grp = await sync(sa1, 'groups', [{ id: 'g_a', name: 'X', teacherId: 't_a' }]);
  const self = await sync(sa1, 'students', [{ id: 's_a1', email: 'sa1@jenpu.kz', fullName: 'Renamed By Student' }]);
  const me = (await sa1.req('/api/bootstrap')).data.me;
  const ok = up.status === 403 && conv.status === 403 && !leaks && grp.status === 403 && me.fullName !== 'Renamed By Student';
  rec(2, 'Студент пытается получить доступ к чужому профилю', ok, `изменить чужого: ${up.status}; чужой диалог: ${conv.status}; утечка email: ${leaks}; изменить группу: ${grp.status}; сменить своё ФИО через sync: ${me.fullName === 'Renamed By Student' ? 'удалось' : 'нет'}`);
}
// 3. Teacher tries to see/modify a student outside their group
{
  const b = await ta.req('/api/bootstrap');
  const sees = b.data.students.some(s => s.id === 's_b1');
  const up = await sync(ta, 'students', [{ id: 's_b1', email: 'sb1@jenpu.kz', fullName: 'X', teacherId: 't_a' }]);
  const steal = await sync(ta, 'students', [{ id: 's_b1', email: 'sb1@jenpu.kz', fullName: 'X', teacherId: 't_a', groupId: 'g_a' }]);
  const nt = await ta.req('/api/notify', { method: 'POST', body: { userIds: ['s_b1'], text: 'hi' } });
  const pw = await sync(ta, 'students', [{ id: 's_b1', email: 'sb1@jenpu.kz', _password: 'Takeover123!' }]);
  const ok = !sees && up.status === 403 && steal.status === 403 && nt.data.sent === 0 && pw.status === 403;
  rec(3, 'Преподаватель пытается получить данные студента чужой группы', ok, `видит: ${sees}; изменить: ${up.status}; переманить: ${steal.status}; уведомление: sent=${nt.data.sent}; сменить пароль: ${pw.status}`);
}
// 4. Wrong password many times
{
  const atk = client('10.9.9.9');
  const codes = [];
  for (let k = 0; k < 8; k++) codes.push((await atk.login('sa3@jenpu.kz', 'wrong-pass-' + k)).status);
  const right = await atk.login('sa3@jenpu.kz', PW);
  const other = await client('10.9.9.10').login('sa3@jenpu.kz', PW); // other IP, same account → still locked
  const unknown = []; const atk2 = client('10.9.9.11');
  for (let k = 0; k < 205; k++) unknown.push((await atk2.login(`nobody${k}@x.kz`, 'xxxxxxxx')).status);
  let logged = 0; try { logged = (await env.DB.prepare("SELECT COUNT(*) AS n FROM auth_failures").first()).n; } catch { logged = -1; }
  const ok = codes.slice(0, 5).every(c => c === 401) && codes.slice(5).every(c => c === 429) && right.status === 429 && other.status === 429 && unknown.includes(429) && logged > 0;
  rec(4, 'Многократный ввод неверного пароля', ok, `коды: ${codes.join(',')}; верный пароль после серии: ${right.status}; с другого IP: ${other.status}; перебор email с одного IP → ${unknown.slice(-3).join(',')}; журнал попыток: ${logged}`);
}
// 5. Server temporarily unavailable (server part: no DB → explicit 503 JSON, never silent)
{
  const S2 = await boot(W, { DB: undefined });
  const c = S2.client();
  const h = await c.req('/api/health'); const l = await c.login('a@b.kz', 'xxxxxxxx');
  const ok = h.status === 503 && l.status === 503 && h.data?.ok === false;
  rec('5a', 'Сервер недоступен: API отвечает явной ошибкой 503', ok, `health ${h.status}, login ${l.status}`);
}
// 6. Student passes a test, closes the browser and logs in from another device
{
  const save = await ta.req('/api/sigma/tests/save', { method: 'POST', body: { test: { title: 'Предел', durationMin: 10, disciplineId: 'ma1', grading: { showResult: true } }, questions: [{ type: 'numeric', prompt: '2+2', key: { value: 4 }, points: 1 }, { type: 'single', prompt: '1>0?', options: [{ id: 'a', text: 'да' }, { id: 'b', text: 'нет' }], key: { correct: ['a'] }, points: 1 }] } });
  const tid = save.data.id;
  const st = await ta.req('/api/sigma/tests/status', { method: 'POST', body: { id: tid, status: 'active', targets: { groups: ['g_a'], students: [] } } });
  const dev1 = client('10.0.3.1'); await dev1.login('sa2@jenpu.kz', PW);
  const start = await dev1.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: tid, fullscreen: true } });
  const qs = start.data.questions || [];
  const ans = {}; for (const q of qs) ans[q.id] = q.type === 'numeric' ? '4' : 'a';
  await dev1.req('/api/progress', { method: 'POST', body: { topicId: 'ma1-t1', data: { complete: true, read: 5 } } });
  const sub = await dev1.req('/api/sigma/attempts/submit', { method: 'POST', body: { attemptId: start.data.attempt?.id, answers: ans } });
  // "close browser": drop cookie jar; new device
  const dev2 = client('10.0.3.2'); await dev2.login('sa2@jenpu.kz', PW);
  const lst = await dev2.req('/api/sigma/tests'); const b = await dev2.req('/api/bootstrap');
  const t = (lst.data.tests || []).find(x => x.id === tid);
  const ok = sub.data.status === 'submitted' && t?.attempt?.percent === 100 && b.data.progress?.s_a2?.['ma1-t1']?.complete === true;
  rec(6, 'Студент сдал тест, закрыл браузер и вошёл с другого устройства', ok, `сдача: ${sub.data.status}; результат на 2-м устройстве: ${t?.attempt?.percent}%; прогресс темы сохранён: ${!!b.data.progress?.s_a2?.['ma1-t1']}`);
}
// 7. Teacher uploads a study material
{
  const up = (ext, bytes, c = ta) => c.req('/api/files?ext=' + ext, { method: 'POST', raw: bytes, headers: { 'content-type': 'application/octet-stream' } });
  const good = await up('pdf', pdfBytes());
  const fs = await import('node:fs'); const fx = n => new Uint8Array(fs.readFileSync(path.join(HERE, 'fixtures', n)));
  const docx = await up('docx', fx('ok.docx')); const xlsx = await up('xlsx', fx('ok.xlsx')); const pptx = await up('pptx', fx('ok.pptx'));
  const ole = await up('docx', fx('ole.docx')); const pz = await up('docx', fx('plainzip.docx'));
  const fake = await up('pdf', new TextEncoder().encode('<html><script>alert(1)</script></html>'));
  const macro = await up('docx', fx('macro.docx'));
  const wrongKind = await up('pptx', fx('ok.docx'));
  const exe = await up('exe', new Uint8Array([0x4d, 0x5a]));
  const stud = await up('pdf', pdfBytes(), sa1);
  const big = await ta.req('/api/files?ext=pdf', { method: 'POST', raw: pdfBytes(), headers: { 'content-type': 'application/pdf', 'content-length': String(200 * 1048576) } });
  globalThis.__fileKey = good.data.key;
  const ok = good.status === 200 && docx.status === 200 && xlsx.status === 200 && pptx.status === 200 && ole.status === 400 && pz.status === 400 && fake.status === 400 && macro.status === 400 && wrongKind.status === 400 && exe.status === 400 && stud.status === 403 && big.status === 413;
  rec(7, 'Преподаватель загружает учебный материал', ok, `PDF ${good.status}; DOCX ${docx.status}; XLSX ${xlsx.status}; PPTX ${pptx.status}; DOCX с OLE-объектом ${ole.status}; ZIP с .exe под видом DOCX ${pz.status}; HTML под видом PDF ${fake.status}; DOCX с макросом ${macro.status}; DOCX под видом PPTX ${wrongKind.status}; .exe ${exe.status}; студент загружает ${stud.status}; 200 МБ ${big.status}`);
}
// 8. Student tries to download a material without access
{
  const key = globalThis.__fileKey;
  const m = await sync(ta, 'materials', [{ id: 'mat1', title: 'Лекция 1', disciplineId: 'ma1', fileKey: key, access: 'students' }]);
  const mOther = await sync(ta, 'materials', [{ id: 'mat_x', title: 'Чужая', disciplineId: 'linalg', fileKey: key }]);
  const own = await sa1.req('/api/files/' + encodeURIComponent(key));
  const sbx = client('10.0.4.1'); await sbx.login('sb1@jenpu.kz', PW);
  const foreign = await sbx.req('/api/files/' + encodeURIComponent(key));
  const tbDl = await tb.req('/api/files/' + encodeURIComponent(key));
  const anon = await client('10.0.4.2').req('/api/files/' + encodeURIComponent(key));
  const tbBoot = await tb.req('/api/bootstrap');
  const tbSees = (tbBoot.data.materials || []).some(x => x.id === 'mat1');
  const nosniff = own.headers.get('x-content-type-options') === 'nosniff';
  const ok = m.status === 200 && mOther.status === 403 && own.status === 200 && foreign.status === 403 && tbDl.status === 403 && anon.status === 401 && !tbSees && nosniff;
  rec(8, 'Студент пытается скачать материал без доступа', ok, `свой студент: ${own.status}; студент другой дисциплины: ${foreign.status}; чужой преподаватель: ${tbDl.status}; без входа: ${anon.status}; преподаватель создаёт материал в чужой дисциплине: ${mOther.status}; чужой преподаватель видит материал: ${tbSees}; nosniff: ${nosniff}`);
}
// 9. Admin restores data from a backup
{
  const BKP = 'Backup-Pass-2026!';
  const exp = await admin.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } });
  let ok = false, detail = `экспорт: ${exp.status}`;
  if (exp.status === 200) {
    const snap = exp.data;
    const usersBefore = (await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n;
    const attemptsBefore = (await env.DB.prepare('SELECT COUNT(*) AS n FROM sl_attempts').first()).n;
    // fresh empty environment = "disaster"
    const S3 = await boot(W, { ADMIN_EMAIL: 'admin@jenpu.kz', ADMIN_PASSWORD: 'AdminPass123!' });
    const a3 = S3.client('10.0.5.1'); await a3.login('admin@jenpu.kz', 'AdminPass123!');
    const tampered = JSON.parse(JSON.stringify(snap)); tampered.checksum = '0'.repeat(64);
    const bad = await a3.req('/api/admin/restore', { method: 'POST', body: { backup: tampered, passphrase: BKP, confirm: 'RESTORE' } });
    const res = await a3.req('/api/admin/restore', { method: 'POST', body: { backup: snap, passphrase: BKP, confirm: 'RESTORE' } });
    const usersAfter = (await S3.env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n;
    const attemptsAfter = (await S3.env.DB.prepare('SELECT COUNT(*) AS n FROM sl_attempts').first()).n;
    const s = S3.client('10.0.5.2'); const li = await s.login('sa2@jenpu.kz', PW);
    const lst = await s.req('/api/sigma/tests');
    const fileOk = (await s.req('/api/files/' + encodeURIComponent(globalThis.__fileKey))).status === 200;
    const stud = await sync(a3, 'students', [{ id: 's_x' }]); // just to make sure API still works after restore
    const teacherBackup = await ta.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } });
    ok = bad.status === 400 && res.status === 200 && usersAfter === usersBefore && attemptsAfter === attemptsBefore && li.status === 200 && (lst.data.tests || []).some(t => t.attempt?.percent === 100) && fileOk && teacherBackup.status === 403;
    detail += `; подделанная копия: ${bad.status}; восстановление: ${res.status}; пользователей ${usersBefore}→${usersAfter}; попыток SigmaLock ${attemptsBefore}→${attemptsAfter}; вход студента после восстановления: ${li.status}; файл: ${fileOk}; копию запрашивает преподаватель: ${teacherBackup.status}`;
  }
  rec(9, 'Администратор восстанавливает данные из резервной копии', ok, detail);
}
// 10. Many users at the same time
{
  const N = 40, cs = [];
  const st = []; for (let k = 0; k < N; k++) st.push({ id: 's_c' + k, email: `c${k}@jenpu.kz`, fullName: 'C' + k, status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW });
  await sync(admin, 'students', st);
  for (let k = 0; k < N; k++) cs.push(client('10.1.' + Math.floor(k / 200) + '.' + (k % 200 + 1)));
  const logins = await Promise.all(cs.map((c, k) => c.login(`c${k}@jenpu.kz`, PW)));
  const writes = await Promise.all(cs.flatMap((c, k) => [
    c.req('/api/progress', { method: 'POST', body: { topicId: 'ma1-t2', data: { complete: true, k } } }),
    c.req('/api/track', { method: 'POST', body: { events: [{ type: 'exercise', topicId: 'ma1-t2', exerciseId: 'e1', correct: true }] } }),
    c.req('/api/bootstrap')]));
  const pr = (await env.DB.prepare("SELECT COUNT(*) AS n FROM progress WHERE topic_id='ma1-t2'").first()).n;
  const ev = (await env.DB.prepare("SELECT COUNT(*) AS n FROM events WHERE topic_id='ma1-t2'").first()).n;
  // two tabs start the same test simultaneously → only one attempt
  const lst = await cs[0].req('/api/sigma/tests'); const tid = (lst.data.tests || [])[0]?.id;
  const twin = await Promise.all([cs[1].req('/api/sigma/attempts/start', { method: 'POST', body: { testId: tid, fullscreen: true } }), cs[1].req('/api/sigma/attempts/start', { method: 'POST', body: { testId: tid, fullscreen: true } })]);
  const atts = (await env.DB.prepare("SELECT COUNT(*) AS n FROM sl_attempts WHERE student_id='s_c1'").first()).n;
  const ok = logins.every(r => r.status === 200) && writes.every(r => r.status === 200) && pr === N && ev === N && atts === 1;
  rec(10, 'Несколько пользователей одновременно', ok, `${N} входов: ${logins.filter(r => r.status === 200).length} ок; ${writes.length} параллельных запросов: ${writes.filter(r => r.status === 200).length} ок; прогресс ${pr}/${N}; события ${ev}/${N}; две вкладки стартуют тест → попыток ${atts}`);
}
// extra security checks
{
  // sessions revoked after password change
  const d1 = client('10.2.0.1'), d2 = client('10.2.0.2');
  await d1.login('sa3@jenpu.kz', PW).catch(() => {});
  // sa3 may be locked from scenario 4 → use sa1
  await d1.login('sa1@jenpu.kz', PW); await d2.login('sa1@jenpu.kz', PW);
  const ch = await d1.req('/api/auth/password', { method: 'POST', body: { current: PW, next: 'NewPass456!' } });
  const still1 = (await d1.req('/api/auth/me')).status, still2 = (await d2.req('/api/auth/me')).status;
  rec('E1', 'Смена пароля завершает другие сессии', ch.status === 200 && still1 === 200 && still2 === 401, `смена ${ch.status}; текущее устройство ${still1}; другое устройство ${still2}`);
  // admin reset password → user's sessions revoked
  const d3 = client('10.2.0.3'); await d3.login('sa1@jenpu.kz', 'NewPass456!');
  await sync(admin, 'students', [{ id: 's_a1', email: 'sa1@jenpu.kz', fullName: 'Student A1', teacherId: 't_a', groupId: 'g_a', _password: 'ResetByAdm1n' }]);
  const s3 = (await d3.req('/api/auth/me')).status;
  rec('E2', 'Сброс пароля админом завершает сессии пользователя', s3 === 401, `старая сессия после сброса: ${s3}`);
  // logout invalidates token (replay)
  const d4 = client('10.2.0.4'); await d4.login('sa1@jenpu.kz', 'ResetByAdm1n'); const tok = { ...d4.jar };
  await d4.req('/api/auth/logout', { method: 'POST', body: {} });
  const replay = client('10.2.0.5'); Object.assign(replay.jar, tok);
  const rr = (await replay.req('/api/auth/me')).status;
  rec('E3', 'Повторное использование токена после выхода', rr === 401, `старый токен: ${rr}`);
  // CSRF
  const cs1 = await sa1.req('/api/me', { method: 'POST', body: { phone: '1' }, headers: { origin: 'https://evil.example' } });
  const cs2 = await sa1.req('/api/me', { method: 'POST', raw: JSON.stringify({ phone: '2' }), headers: { 'content-type': 'text/plain', __noOrigin: '1', 'sec-fetch-site': 'cross-site' } });
  rec('E4', 'CSRF: запросы с чужого сайта отклоняются', cs1.status === 403 && cs2.status === 403, `чужой Origin: ${cs1.status}; без Origin, text/plain, cross-site: ${cs2.status}`);
  // forgot-password spam
  const sp = client('10.3.0.1'); const codes = []; for (let k = 0; k < 12; k++) codes.push((await sp.req('/api/auth/forgot', { method: 'POST', body: { email: 'sa2@jenpu.kz' } })).status);
  rec('E5', '«Забыли пароль» ограничено по частоте', codes.includes(429), codes.join(','));
  // security headers on html
  const html = await sa1.req('/');
  const hh = ['x-frame-options', 'x-content-type-options', 'referrer-policy'].map(h => `${h}=${html.headers.get(h)}`);
  rec('E6', 'Защитные заголовки у страниц', !!html.headers.get('x-frame-options') && html.headers.get('x-content-type-options') === 'nosniff', hh.join('; '));
  // admins list not exposed to students
  const sb = await client('10.3.0.2'); await sb.login('sa2@jenpu.kz', PW); const bb = await sb.req('/api/bootstrap');
  rec('E7', 'Студенту не передаётся список админов', !(bb.data.admins || []).length, `admins: ${(bb.data.admins || []).length}`);
}
const fails = results.filter(r => !r.ok);
console.log(`\nИТОГО: ${results.length - fails.length}/${results.length} PASS`);
if (process.env.OUT) (await import('node:fs')).writeFileSync(process.env.OUT, JSON.stringify(results, null, 1));
process.exit(fails.length ? 1 : 0);
