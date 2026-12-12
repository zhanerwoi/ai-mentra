// AI-Mentra stage 2: edit conflicts, idle sessions, logout everywhere, security journal, bootstrap scalability.
// usage: node --no-warnings tests/security/stage2.mjs [path/to/_worker.js] [path/to/previous_worker.js for equivalence/perf]
import { boot } from './harness.mjs';
import { fileURLToPath } from 'node:url'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = path.resolve(process.argv[2] || path.join(HERE, '../../_worker.js'));
const OLD = process.argv[3] ? path.resolve(process.argv[3]) : null;
const PW = 'Password123!';
const res = []; const rec = (id, name, ok, d) => { res.push({ id, name, ok, detail: d }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name} — ${d}`); };
const dbFile = path.join(os.tmpdir(), `am-s2-${process.pid}.db`); try { fs.unlinkSync(dbFile); } catch {}
const S = await boot(W, {}, dbFile);
const { client, env } = S;
const admin = client('10.0.0.1'); await admin.login('admin@jenpu.kz', 'AdminPass123!');
const sync = (c, collection, upserts, deletes, since) => c.req('/api/sync', { method: 'POST', body: { collection, upserts, deletes, ...(since ? { since } : {}) } });
const since = async c => (await c.req('/api/bootstrap')).data.serverTime;
const wait = ms => new Promise(r => setTimeout(r, ms));
await sync(admin, 'admins', [{ id: 'a_2', email: 'a2@jenpu.kz', fullName: 'Admin 2', status: 'active', _password: PW }]);
await sync(admin, 'teachers', [{ id: 't_a', email: 'ta@jenpu.kz', fullName: 'Teacher A', status: 'active', disciplineIds: ['ma1'], _password: PW }]);
await sync(admin, 'groups', [{ id: 'g_a', name: 'MT-21', teacherId: 't_a', disciplineIds: ['ma1'] }, { id: 'g_b', name: 'MT-22', teacherId: 't_a', disciplineIds: ['ma1'] }]);
await sync(admin, 'students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1', status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW }]);
const a2 = client('10.0.0.2'); await a2.login('a2@jenpu.kz', PW);
const ta = client('10.0.0.3'); await ta.login('ta@jenpu.kz', PW);

// C1 two admins edit the same group
{
  const t1 = await since(admin), t2 = await since(a2); await wait(5);
  const e1 = await sync(admin, 'groups', [{ id: 'g_a', name: 'MT-21 (A)', teacherId: 't_a' }], undefined, t1);
  const e2 = await sync(a2, 'groups', [{ id: 'g_a', name: 'MT-21 (B)', teacherId: 't_a' }], undefined, t2);
  const again = await sync(admin, 'groups', [{ id: 'g_a', name: 'MT-21 (A2)', teacherId: 't_a' }], undefined, t1);
  const other = await sync(a2, 'groups', [{ id: 'g_b', name: 'MT-22 (B)', teacherId: 't_a' }], undefined, t2);
  const t2b = await since(a2); await wait(5);
  const e3 = await sync(a2, 'groups', [{ id: 'g_a', name: 'MT-21 (B, after reload)', teacherId: 't_a' }], undefined, t2b);
  const stale = await sync(admin, 'groups', [{ id: 'g_a', name: 'stale', teacherId: 't_a' }], undefined, t1);
  const del = await sync(admin, 'groups', undefined, ['g_a'], t1);
  const name = JSON.parse((await env.DB.prepare("SELECT data FROM entities WHERE collection='groups' AND id='g_a'").first()).data).name;
  const legacy = await sync(admin, 'groups', [{ id: 'g_b', name: 'no since', teacherId: 't_a' }]);
  const ok = e1.status === 200 && e2.status === 409 && again.status === 200 && other.status === 200 && e3.status === 200 && stale.status === 409 && del.status === 409 && name === 'MT-21 (B, after reload)' && legacy.status === 200;
  rec('C1', 'Два админа редактируют одну группу', ok, `первый ${e1.status}; второй со старыми данными ${e2.status}; первый снова (свои правки) ${again.status}; другая группа ${other.status}; второй после обновления ${e3.status}; первый со старыми данными ${stale.status}; удаление со старыми данными ${del.status}; итог «${name}»; запрос без since ${legacy.status}`);
}
// C2 teacher vs admin edit the same student
{
  const tt = await since(ta), ts = await since(admin); await wait(5);
  const a = await sync(admin, 'students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1 admin', teacherId: 't_a', groupId: 'g_a' }], undefined, ts);
  const t = await sync(ta, 'students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1 teacher', teacherId: 't_a', groupId: 'g_a' }], undefined, tt);
  const t2 = await sync(ta, 'students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1 teacher 2', teacherId: 't_a', groupId: 'g_a' }], undefined, await since(ta));
  rec('C2', 'Преподаватель и админ редактируют одного студента', a.status === 200 && t.status === 409 && t2.status === 200, `админ ${a.status}; преподаватель со старыми данными ${t.status}; после обновления ${t2.status}`);
}
// S1 idle timeout
{
  const d1 = client('10.1.0.1'), d2 = client('10.1.0.2');
  await d1.login('s1@jenpu.kz', PW); await d2.login('s1@jenpu.kz', PW);
  await d1.req('/api/auth/me'); await d2.req('/api/auth/me');
  const seen = (await env.DB.prepare("SELECT COUNT(*) n FROM auth_sessions WHERE user_id='s_1' AND last_seen IS NOT NULL").first()).n;
  const tok = Object.values(d1.jar)[0];
  const { createHash } = await import('node:crypto');
  const h = createHash('sha256').update(tok).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  await env.DB.prepare('UPDATE auth_sessions SET last_seen = ? WHERE token_hash = ?').bind(Date.now() - 8 * 864e5, h).run();
  const r1 = (await d1.req('/api/auth/me')).status, r2 = (await d2.req('/api/auth/me')).status;
  rec('S1', 'Сессия завершается после 7 дней бездействия', seen >= 2 && r1 === 401 && r2 === 200, `last_seen записан: ${seen}; простой 8 дней → ${r1}; активное устройство → ${r2}`);
}
// S2 logout everywhere
{
  const d1 = client('10.1.1.1'), d2 = client('10.1.1.2'), d3 = client('10.1.1.3');
  await d1.login('s1@jenpu.kz', PW); await d2.login('s1@jenpu.kz', PW); await d3.login('ta@jenpu.kz', PW);
  const lo = await d1.req('/api/auth/logout-all', { method: 'POST', body: {} });
  const r1 = (await d1.req('/api/auth/me')).status, r2 = (await d2.req('/api/auth/me')).status, r3 = (await d3.req('/api/auth/me')).status;
  rec('S2', '«Выйти на всех устройствах»', lo.status === 200 && r1 === 401 && r2 === 401 && r3 === 200, `запрос ${lo.status}; это устройство ${r1}; другое устройство ${r2}; другой пользователь ${r3}`);
}
// J1 security journal + unlock
{
  const atk = client('10.9.0.1');
  for (let k = 0; k < 6; k++) await atk.login('s1@jenpu.kz', 'bad-' + k);
  const j = await admin.req('/api/admin/security');
  const row = (j.data.failures || []).find(r => r.email === 's1@jenpu.kz' && r.kind === 'login');
  const tj = await ta.req('/api/admin/security');
  const locked = (await client('10.9.0.2').login('s1@jenpu.kz', PW)).status;
  const un = await admin.req('/api/admin/unlock', { method: 'POST', body: { email: 's1@jenpu.kz' } });
  const after = (await client('10.9.0.3').login('s1@jenpu.kz', PW)).status;
  rec('J1', 'Журнал безопасности и разблокировка', j.status === 200 && row?.locked && row.count >= 5 && tj.status === 403 && locked === 429 && un.status === 200 && after === 200,
    `журнал ${j.status}: ${row ? `${row.count} попыток, заблокирован=${row.locked}, IP ${row.ips.join(',')}` : 'нет записи'}; преподавателю ${tj.status}; вход до разблокировки ${locked}; разблокировка ${un.status}; вход после ${after}`);
}
// B1/P1 bootstrap equivalence with the previous version + speed with many users
if (OLD) {
  const ins = env.DB._db.prepare("INSERT OR IGNORE INTO users (id,email,role,status,password_hash,data,created_at) VALUES (?,?,?,?,?,?,?)");
  const ph = (await env.DB.prepare("SELECT password_hash FROM users WHERE id='s_1'").first()).password_hash;
  env.DB._db.exec('BEGIN');
  for (let t = 0; t < 30; t++) ins.run('t_x' + t, `tx${t}@jenpu.kz`, 'teacher', 'active', ph, JSON.stringify({ fullName: 'T' + t, disciplineIds: ['ma1'] }), new Date().toISOString());
  for (let k = 0; k < 3000; k++) ins.run('s_x' + k, `sx${k}@jenpu.kz`, 'student', 'active', ph, JSON.stringify({ fullName: 'S' + k, teacherId: k < 100 ? 't_a' : 't_x' + (k % 30), groupId: 'g_a', disciplineIds: ['ma1'] }), new Date().toISOString());
  env.DB._db.exec('COMMIT');
  const O = await boot(OLD, {}, dbFile);
  const norm = b => JSON.stringify({ me: b.me?.id, teachers: (b.teachers || []).map(x => x.id + (x.email || '')).sort(), students: (b.students || []).map(x => x.id + JSON.stringify(x)).sort(), groups: (b.groups || []).map(x => x.id).sort(), admins: (b.admins || []).map(x => x.id).sort(), materials: (b.materials || []).map(x => x.id).sort() });
  const out = [];
  for (const [em, pw] of [['admin@jenpu.kz', 'AdminPass123!'], ['ta@jenpu.kz', PW], ['sx5@jenpu.kz', PW]]) {
    const cn = S.client('10.3.0.' + out.length), co = O.client('10.4.0.' + out.length);
    await cn.login(em, pw); await co.login(em, pw);
    const bn = (await cn.req('/api/bootstrap')).data, bo = (await co.req('/api/bootstrap')).data;
    const time = async c => { const t0 = performance.now(); for (let k = 0; k < 15; k++) await c.req('/api/bootstrap'); return (performance.now() - t0) / 15; };
    out.push({ em, same: norm(bn) === norm(bo), students: bn.students.length, tNew: await time(cn), tOld: await time(co) });
  }
  rec('B1', 'bootstrap отдаёт те же данные, что и прежняя версия', out.every(o => o.same), out.map(o => `${o.em}: ${o.same ? 'совпадает' : 'РАЗЛИЧАЕТСЯ'} (${o.students} студ.)`).join('; '));
  rec('P1', 'Скорость bootstrap при 3000+ студентах (эмулятор)', out[2].tNew < out[2].tOld, out.map(o => `${o.em}: было ${o.tOld.toFixed(1)} мс → стало ${o.tNew.toFixed(1)} мс`).join('; '));
}
try { fs.unlinkSync(dbFile); } catch {}
const fails = res.filter(r => !r.ok);
console.log(`\nИТОГО: ${res.length - fails.length}/${res.length} PASS`);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(res, null, 1));
process.exit(fails.length ? 1 : 0);
