// AI-Mentra stage 3: password policy, admin audit trail, student submissions query.
// usage: node --no-warnings tests/security/stage3.mjs [path/to/_worker.js]
import { boot } from './harness.mjs';
import { fileURLToPath } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = path.resolve(process.argv[2] || path.join(HERE, '../../_worker.js'));
const PW = 'Password123!';
const res = []; const rec = (id, name, ok, d) => { res.push({ id, name, ok, detail: d }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name} — ${d}`); };
const S = await boot(W);
const admin = S.client('10.0.0.1'); await admin.login('admin@jenpu.kz', 'AdminPass123!');
const sync = (c, collection, upserts, deletes) => c.req('/api/sync', { method: 'POST', body: { collection, upserts, deletes } });
await sync(admin, 'teachers', [{ id: 't_a', email: 'ta@jenpu.kz', fullName: 'Teacher A', status: 'active', disciplineIds: ['ma1'], _password: PW }]);
await sync(admin, 'groups', [{ id: 'g_a', name: 'MT-21', teacherId: 't_a', disciplineIds: ['ma1'] }]);
await sync(admin, 'students', [1, 2].map(k => ({ id: 's_' + k, email: `s${k}@jenpu.kz`, fullName: 'S' + k, status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW })));
const ta = S.client('10.0.0.2'); await ta.login('ta@jenpu.kz', PW);
const s1 = S.client('10.0.0.3'); await s1.login('s1@jenpu.kz', PW);

// PW1 password change policy
{
  const ch = p => s1.req('/api/auth/password', { method: 'POST', body: { current: PW, next: p } });
  const r = [await ch('abcdefgh'), await ch('12345678'), await ch('s1@jenpu.kz1'.slice(0, 0) + 'S1@jenpu.kz'), await ch('short1')].map(x => x.status);
  const okNew = (await ch('Сәлем2026')).status; // Kazakh letters count as letters
  rec('PW1', 'Политика паролей при смене пароля', r.every(c => c === 400) && okNew === 200, `только буквы ${r[0]}; только цифры ${r[1]}; пароль = email ${r[2]}; короткий ${r[3]}; «Сәлем2026» ${okNew}`);
}
// PW2 admin/teacher sets a temporary password
{
  const weak = await sync(admin, 'students', [{ id: 's_2', email: 's2@jenpu.kz', fullName: 'S2', teacherId: 't_a', groupId: 'g_a', _password: 'password' }]);
  const strong = await sync(ta, 'students', [{ id: 's_2', email: 's2@jenpu.kz', fullName: 'S2', teacherId: 't_a', groupId: 'g_a', _password: 'Am-x7Kp2Qz9' }]);
  rec('PW2', 'Политика паролей при сбросе админом/преподавателем', weak.status === 400 && strong.status === 200, `«password» ${weak.status}; «Am-x7Kp2Qz9» ${strong.status}`);
}
// PW3 Excel import
{
  const r = await ta.req('/api/users/import', { method: 'POST', body: { role: 'student', groupId: 'g_a', users: [{ email: 'i1@jenpu.kz', fullName: 'I1', password: 'onlyletters' }, { email: 'i2@jenpu.kz', fullName: 'I2', password: 'Letters123' }] } });
  const e = (r.data.results || []).map(x => x.ok ? 'ok' : x.error);
  rec('PW3', 'Политика паролей при импорте из Excel', e[0] === 'weak_password' && e[1] === 'ok', e.join(', '));
}
// PW4 group invite
{
  await sync(ta, 'groupInvites', [{ id: 'gi_1', groupId: 'g_a', expiresAt: new Date(Date.now() + 864e5).toISOString(), _invite: 'tok-ABCDEFGHIJKLMNOPQRSTUVWXYZ123456' }]);
  const c = S.client('10.0.0.9');
  const weak = await c.req('/api/auth/invite/accept', { method: 'POST', body: { token: 'tok-ABCDEFGHIJKLMNOPQRSTUVWXYZ123456', password: 'aaaaaaaa', fullName: 'New', email: 'new@jenpu.kz' } });
  const ok = await c.req('/api/auth/invite/accept', { method: 'POST', body: { token: 'tok-ABCDEFGHIJKLMNOPQRSTUVWXYZ123456', password: 'Strong2026', fullName: 'New', email: 'new@jenpu.kz' } });
  rec('PW4', 'Политика паролей при регистрации по приглашению', weak.status === 400 && ok.status === 200, `слабый ${weak.status}; надёжный ${ok.status}`);
}
// A1 audit trail
{
  await sync(admin, 'students', [{ id: 's_9', email: 's9@jenpu.kz', fullName: 'S9', teacherId: 't_a', groupId: 'g_a', _password: 'Temp12345' }]);
  await sync(admin, 'students', [{ id: 's_9', email: 's9@jenpu.kz', fullName: 'S9 renamed', teacherId: 't_a', groupId: 'g_a', status: 'inactive' }]);
  await sync(admin, 'students', undefined, ['s_9']);
  await sync(ta, 'materials', [{ id: 'm1', title: 'L1', disciplineId: 'ma1' }]);
  const j = await admin.req('/api/admin/security');
  const a = j.data.audit || [];
  const has = (f) => a.some(f);
  const c1 = has(x => x.data.action === 'create' && x.data.email === 's9@jenpu.kz' && x.data.password);
  const c2 = has(x => x.data.action === 'update' && x.data.target === 's_9' && x.data.status === 'inactive');
  const c3 = has(x => x.data.action === 'delete' && x.data.email === 's9@jenpu.kz');
  const c4 = has(x => x.data.action === 'sync' && x.data.collection === 'materials' && x.by === 'Teacher A');
  const tj = (await ta.req('/api/admin/security')).status;
  const sb = (await s1.req('/api/bootstrap')).data;
  const leak = (sb.events || []).some(e => String(e.type).startsWith('admin_'));
  rec('A1', 'Журнал действий администраторов', c1 && c2 && c3 && c4 && tj === 403 && !leak, `создание ${c1}; блокировка ${c2}; удаление ${c3}; материал преподавателя ${c4}; преподавателю журнал ${tj}; утечка в данные студента ${leak}`);
}
// B2 student receives only own submissions
{
  await sync(ta, 'assignments', [{ id: 'as1', title: { kk: 'A', ru: 'A' }, disciplineId: 'ma1', groupIds: ['g_a'], status: 'active' }]);
  await sync(ta, 'submissions', [{ id: 'sub1', assignmentId: 'as1', studentId: 's_1', score: 5 }, { id: 'sub2', assignmentId: 'as1', studentId: 's_2', score: 3 }]);
  const s1b = S.client('10.0.0.5'); await s1b.login('s1@jenpu.kz', 'Сәлем2026');
  const sb = (await s1b.req('/api/bootstrap')).data;
  const tb = (await ta.req('/api/bootstrap')).data;
  rec('B2', 'Студент получает только свои сдачи заданий', sb.submissions.length === 1 && sb.submissions[0].id === 'sub1' && tb.submissions.length === 2, `студент: ${sb.submissions.map(x => x.id).join(',')}; преподаватель: ${tb.submissions.length}`);
}
const fails = res.filter(r => !r.ok);
console.log(`\nИТОГО: ${res.length - fails.length}/${res.length} PASS`);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(res, null, 1));
process.exit(fails.length ? 1 : 0);
