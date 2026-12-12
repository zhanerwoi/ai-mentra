// AI-Mentra: Backup/Restore v2 — encryption, HMAC, validation, atomic restore, rollback, audit.
// usage: node --no-warnings tests/security/backup_v2.mjs [path/to/_worker.js]
import { boot } from './harness.mjs';
import { fileURLToPath } from 'node:url'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
import { createHash, pbkdf2Sync, createDecipheriv } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const W = path.resolve(process.argv[2] || path.join(ROOT, '_worker.js'));
const PW = 'Password123!', BKP = 'Backup-Pass-2026!', HK = 'test-hmac-key-0123456789abcdef';
const res = []; const rec = (id, name, ok, d) => { res.push({ id, name, ok, detail: d }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name} — ${d}`); };
const sha = s => createHash('sha256').update(s).digest('hex');
const decrypt = (b, pass) => { const key = pbkdf2Sync(pass, Buffer.from(b.encryption.salt, 'base64'), b.encryption.iter, 32, 'sha256'); const ct = Buffer.from(b.ciphertext, 'base64'); const d = createDecipheriv('aes-256-gcm', key, Buffer.from(b.encryption.iv, 'base64')); d.setAuthTag(ct.subarray(ct.length - 16)); return JSON.parse(Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]).toString('utf8')); };
const v1 = tables => ({ format: 'ai-mentra-backup', version: 1, createdAt: new Date().toISOString(), tables, checksum: sha(JSON.stringify(tables)) });

async function world(env = {}) {
  const S = await boot(W, { BACKUP_HMAC_KEY: HK, ...env });
  const admin = S.client('10.0.0.1'); await admin.login('admin@jenpu.kz', 'AdminPass123!');
  const sync = (c, collection, upserts, deletes) => c.req('/api/sync', { method: 'POST', body: { collection, upserts, deletes } });
  return { ...S, admin, sync };
}
const count = async (env, t, where = '') => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${t} ${where}`).first()).n;

// source world with real data
const A = await world();
await A.sync(A.admin, 'admins', [{ id: 'a_2', email: 'a2@jenpu.kz', fullName: 'Admin 2', status: 'active', _password: PW }]);
await A.sync(A.admin, 'teachers', [{ id: 't_a', email: 'ta@jenpu.kz', fullName: 'Teacher A', status: 'active', disciplineIds: ['ma1'], _password: PW }]);
await A.sync(A.admin, 'groups', [{ id: 'g_a', name: 'MT-21', teacherId: 't_a', disciplineIds: ['ma1'] }]);
await A.sync(A.admin, 'students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'Айгерім', status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW }]);
const ta = A.client('10.0.0.2'); await ta.login('ta@jenpu.kz', PW);
const up = await ta.req('/api/files?ext=pdf', { method: 'POST', raw: new TextEncoder().encode('%PDF-1.4\nbackup test\n%%EOF'), headers: { 'content-type': 'application/pdf' } });
await A.sync(ta, 'materials', [{ id: 'm1', title: 'L1', disciplineId: 'ma1', fileKey: up.data.key }]);
const t = await ta.req('/api/sigma/tests/save', { method: 'POST', body: { test: { title: 'T', durationMin: 10, disciplineId: 'ma1' }, questions: [{ type: 'numeric', prompt: '2+2', key: { value: 4 }, points: 1 }] } });
await ta.req('/api/sigma/tests/status', { method: 'POST', body: { id: t.data.id, status: 'active', targets: { groups: ['g_a'], students: [] } } });
const s1 = A.client('10.0.0.3'); await s1.login('s1@jenpu.kz', PW);
const st = await s1.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: t.data.id, fullscreen: true } });
await s1.req('/api/sigma/attempts/submit', { method: 'POST', body: { attemptId: st.data.attempt.id, answers: { [st.data.questions[0].id]: '4' } } });

// BK1 who may back up
{
  const a2 = A.client('10.0.0.4'); await a2.login('a2@jenpu.kz', PW);
  const r = { get: (await A.admin.req('/api/admin/backup')).status, weak: (await A.admin.req('/api/admin/backup', { method: 'POST', body: { passphrase: 'short' } })).status,
    adminLevel: (await a2.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } })).status, teacher: (await ta.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } })).status,
    student: (await s1.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } })).status, anon: (await A.client('10.0.0.9').req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } })).status,
    restoreAdminLevel: (await a2.req('/api/admin/restore', { method: 'POST', body: { backup: {}, dryRun: true } })).status, journalAdminLevel: (await a2.req('/api/admin/security')).status };
  rec('BK1', 'Көшірме тек super_admin-ге қолжетімді', r.get === 400 && r.weak === 400 && r.adminLevel === 403 && r.teacher === 403 && r.student === 403 && r.anon === 401 && r.restoreAdminLevel === 403 && r.journalAdminLevel === 403, JSON.stringify(r));
}
// BK2 encrypted envelope
const exp = await A.admin.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } });
const B = exp.data; const raw = JSON.stringify(B);
{
  const tables = decrypt(B, BKP);
  const ok = exp.status === 200 && B.version === 2 && B.encryption.alg === 'AES-256-GCM' && B.signature?.alg === 'HMAC-SHA256' && !raw.includes('s1@jenpu.kz') && !raw.includes('Айгерім') && !raw.includes('pbkdf2') && sha(JSON.stringify(tables)) === B.checksum && Object.entries(B.manifest).every(([k, m]) => tables[k].length === m.rows);
  rec('BK2', 'Файл шифрланған, HMAC қолтаңбасы бар, manifest сәйкес', ok, `v${B.version}, ${B.encryption.alg}, ${B.signature?.alg}; ашық email/аты-жөні/хэш файлда: ${raw.includes('s1@jenpu.kz') || raw.includes('Айгерім') || raw.includes('pbkdf2')}; кестелер ${Object.keys(B.manifest).length}`);
}
// BK3 verify script (decrypt + HMAC + test restore)
{
  const f = path.join(os.tmpdir(), `am-bk-${process.pid}.json`); fs.writeFileSync(f, raw);
  const run = env => { try { return { code: 0, out: execFileSync(process.execPath, ['--no-warnings', path.join(ROOT, 'scripts/verify-backup.mjs'), f], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }).toString() }; } catch (e) { return { code: e.status, out: String(e.stderr) }; } };
  const good = run({ BACKUP_PASSPHRASE: BKP, BACKUP_HMAC_KEY: HK }), badPass = run({ BACKUP_PASSPHRASE: 'wrong-wrong-wrong', BACKUP_HMAC_KEY: HK }), badKey = run({ BACKUP_PASSPHRASE: BKP, BACKUP_HMAC_KEY: 'other-key' });
  fs.unlinkSync(f);
  rec('BK3', 'verify-backup.mjs: шифрды ашу, HMAC, тестілік қалпына келтіру', good.code === 0 && badPass.code === 1 && badKey.code === 1, `дұрыс: ${good.code}; қате фраза: ${badPass.code}; басқа HMAC кілті: ${badKey.code}`);
}
// BK4 rejections + dry run does not change data
{
  const R = (body) => A.admin.req('/api/admin/restore', { method: 'POST', body });
  const usersBefore = await count(A.env, 'users');
  const wrongPass = await R({ backup: B, passphrase: 'not-the-pass!!', dryRun: true });
  const ct = JSON.parse(raw); const buf = Buffer.from(ct.ciphertext, 'base64'); buf[100] ^= 1; ct.ciphertext = buf.toString('base64');
  const flipped = await R({ backup: ct, passphrase: BKP, dryRun: true });
  const man = JSON.parse(raw); man.manifest.users.rows += 1; const manR = await R({ backup: man, passphrase: BKP, dryRun: true });
  const noSig = JSON.parse(raw); noSig.signature = null; const noSigR = await R({ backup: noSig, passphrase: BKP, dryRun: true });
  const ver = JSON.parse(raw); ver.version = 3; const verR = await R({ backup: ver, passphrase: BKP, dryRun: true });
  const noConfirm = await R({ backup: B, passphrase: BKP });
  const dry = await R({ backup: B, passphrase: BKP, dryRun: true });
  const ok = wrongPass.data.error === 'backup_decrypt_failed' && flipped.data.error === 'backup_signature_invalid' && manR.data.error === 'backup_signature_invalid' && noSigR.data.error === 'backup_signature_invalid' && verR.data.error === 'bad_backup' && noConfirm.data.error === 'confirm_required' && dry.status === 200 && dry.data.signed && dry.data.encrypted && dry.data.rows.users === usersBefore && await count(A.env, 'users') === usersBefore;
  rec('BK4', 'Қате файлдар қабылданбайды, тексеру (dry run) деректерді өзгертпейді', ok, `қате фраза: ${wrongPass.data.error}; ciphertext өзгертілген: ${flipped.data.error}; manifest өзгертілген: ${manR.data.error}; қолтаңбасыз: ${noSigR.data.error}; нұсқа 3: ${verR.data.error}; растаусыз: ${noConfirm.data.error}; dry run: ${dry.status}, users ${dry.data.rows?.users}`);
}
// BK5 structure / type validation (legacy v1 files with checksum, so only validation can stop them)
{
  const tables = decrypt(B, BKP);
  const R = tb => A.admin.req('/api/admin/restore', { method: 'POST', body: { backup: v1(tb), dryRun: true } });
  const cl = () => JSON.parse(JSON.stringify(tables));
  const t1 = cl(); t1.users[0].email = 42;
  const t2 = cl(); delete t2.users;
  const t3 = cl(); t3.entities.push({ ...t3.entities[0] });
  const t4 = cl(); t4.users = t4.users.map(u => ({ ...u, role: u.role === 'super_admin' ? 'teacher' : u.role }));
  const t5 = cl(); t5.users[1].role = 'hacker';
  const t6 = cl(); delete t6.users[1].created_at;
  const t7 = cl(); t7.users[1].data = '{bad json';
  const t8 = cl(); t8.users.push({ ...t8.users[1], id: 'dup' });
  const r = [];
  for (const tb of [t1, t2, t3, t4, t5, t6, t7, t8]) { const x = await R(tb); r.push(`${x.status}:${x.data.message || x.data.error}`); }
  const legacyOk = await R(cl());
  rec('BK5', 'Құрылым, міндетті өрістер, типтер, кілттер тексеріледі', r.every(x => x.startsWith('400')) && legacyOk.status === 200 && legacyOk.data.warnings.some(w => /legacy/.test(w)), r.map(x => x.slice(0, 60)).join(' | ') + ` | дұрыс v1: ${legacyOk.status}`);
}
// BK6 full restore into an empty environment
let Cw;
{
  Cw = await world();
  await Cw.sync(Cw.admin, 'students', [{ id: 's_old', email: 'old@jenpu.kz', fullName: 'Old', status: 'active', _password: PW }]);
  const before = await count(Cw.env, 'users');
  const r = await Cw.admin.req('/api/admin/restore', { method: 'POST', body: { backup: B, passphrase: BKP, confirm: 'RESTORE' } });
  const s = Cw.client('10.1.0.1'); const li = await s.login('s1@jenpu.kz', PW);
  const tests = (await s.req('/api/sigma/tests')).data.tests || [];
  const fileOk = (await s.req('/api/files/' + encodeURIComponent(up.data.key))).status === 200;
  const left = (await Cw.env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'amstg_%'").first()).n;
  const old = await count(Cw.env, 'users', "WHERE email='old@jenpu.kz'");
  const ok = r.status === 200 && r.data.rollbackAvailable && await count(Cw.env, 'users') === B.manifest.users.rows && li.status === 200 && tests.some(x => x.attempt?.percent === 100) && fileOk && left === 0 && old === 0;
  rec('BK6', 'Дұрыс файлдан толық қалпына келтіру', ok, `қалпына келтіру ${r.status}; users ${before}→${await count(Cw.env, 'users')}; студент кіруі ${li.status}; SigmaLock нәтижесі ${tests.some(x => x.attempt?.percent === 100)}; файл ${fileOk}; уақытша кестелер қалды: ${left}`);
}
// BK7 rollback after restore, then discard
{
  const st0 = (await Cw.admin.req('/api/admin/restore/status')).status; // admin session may be gone (different user ids) → log in again
  const adm = Cw.client('10.1.0.2'); await adm.login('admin@jenpu.kz', 'AdminPass123!');
  const status = (await adm.req('/api/admin/restore/status')).data;
  const rb = await adm.req('/api/admin/restore/rollback', { method: 'POST', body: { confirm: 'ROLLBACK' } });
  const old = await count(Cw.env, 'users', "WHERE email='old@jenpu.kz'"), s1n = await count(Cw.env, 'users', "WHERE email='s1@jenpu.kz'");
  const adm2 = Cw.client('10.1.0.3'); await adm2.login('admin@jenpu.kz', 'AdminPass123!');
  const again = await adm2.req('/api/admin/restore/rollback', { method: 'POST', body: { confirm: 'ROLLBACK' } });
  const rbTables = (await Cw.env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'amrb_%'").first()).n;
  // restore again, then discard the rollback copy
  await adm2.req('/api/admin/restore', { method: 'POST', body: { backup: B, passphrase: BKP, confirm: 'RESTORE' } });
  const adm3 = Cw.client('10.1.0.4'); await adm3.login('admin@jenpu.kz', 'AdminPass123!');
  const ds = await adm3.req('/api/admin/restore/rollback', { method: 'POST', body: { discard: true } });
  const rbAfter = (await Cw.env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'amrb_%'").first()).n;
  const ok = !!status.rollback && rb.status === 200 && old === 1 && s1n === 0 && again.status === 404 && rbTables === 0 && ds.status === 200 && rbAfter === 0 && (await adm3.req('/api/admin/restore/status')).data.rollback === null;
  rec('BK7', 'Кері қайтару (rollback) және алдыңғы деректерді өшіру', ok, `статус: ${status.rollback ? 'бар' : 'жоқ'} (${st0}); rollback ${rb.status}; ескі пайдаланушы қайтты: ${old === 1}; көшірмедегі студент кетті: ${s1n === 0}; қайта rollback ${again.status}; amrb кестелері ${rbTables}; discard ${ds.status} → ${rbAfter}`);
}
// BK8 failure in the middle of restore → nothing changes
{
  const D = await world();
  await D.sync(D.admin, 'students', [{ id: 's_keep', email: 'keep@jenpu.kz', fullName: 'Keep', status: 'active', _password: PW }]);
  const tables = decrypt(B, BKP);
  const at = tables.sl_attempts[0]; tables.sl_attempts.push({ ...at, id: 'dup-attempt' }); // violates UNIQUE(test_id, student_id) only inside the database
  const usersBefore = await count(D.env, 'users'), evBefore = await count(D.env, 'events');
  const r = await D.admin.req('/api/admin/restore', { method: 'POST', body: { backup: v1(tables), confirm: 'RESTORE' } });
  const keep = await count(D.env, 'users', "WHERE email='keep@jenpu.kz'"), usersAfter = await count(D.env, 'users');
  const left = (await D.env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'amstg_%' OR name LIKE 'amrb_%'").first()).n;
  const logged = await count(D.env, 'events', "WHERE type='admin_restore_failed'");
  const ok = r.status === 500 && r.data.error === 'restore_failed' && keep === 1 && usersAfter === usersBefore && left === 0 && logged === 1;
  rec('BK8', 'Қалпына келтіру ортасында қате → бұрынғы деректер сақталады', ok, `жауап ${r.status} ${r.data.error}: «${String(r.data.message).slice(0, 90)}»; users ${usersBefore}→${usersAfter}; бұрынғы студент сақталды: ${keep === 1}; уақытша кестелер: ${left}; журналда: ${logged}`);
}
// BK8b failure inside the final swap transaction (fault injected with a DB trigger) → everything rolled back
{
  const D = await world();
  await D.sync(D.admin, 'students', [{ id: 's_keep', email: 'keep@jenpu.kz', fullName: 'Keep', status: 'active', _password: PW }]);
  D.env.DB._db.exec("CREATE TRIGGER am_test_boom BEFORE INSERT ON users WHEN NEW.email = 's1@jenpu.kz' BEGIN SELECT RAISE(ABORT, 'boom'); END;");
  const snap = async () => JSON.stringify([await count(D.env, 'users'), await count(D.env, 'entities'), await count(D.env, 'events', "WHERE type <> 'admin_restore_failed'")]);
  const before = await snap();
  const r = await D.admin.req('/api/admin/restore', { method: 'POST', body: { backup: B, passphrase: BKP, confirm: 'RESTORE' } });
  const after = await snap();
  const left = (await D.env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'amstg_%' OR name LIKE 'amrb_%'").first()).n;
  const keep = await count(D.env, 'users', "WHERE email='keep@jenpu.kz'");
  const meta = (await D.admin.req('/api/admin/restore/status')).data.rollback;
  rec('BK8b', 'Соңғы транзакция ортасында қате → толық кері қайтарылады', r.status === 500 && before === after && keep === 1 && left === 0 && !meta, `жауап ${r.status}: «${String(r.data.message).slice(0, 80)}»; кестелер ${before} → ${after}; уақытша кестелер ${left}; rollback белгісі: ${meta ? 'бар' : 'жоқ'}`);
}
// BK9 audit trail
{
  const adm = Cw.client('10.1.0.9'); await adm.login('admin@jenpu.kz', 'AdminPass123!');
  const types = new Set(((await adm.req('/api/admin/security')).data.audit || []).map(a => a.type));
  const srcTypes = new Set(((await A.admin.req('/api/admin/security')).data.audit || []).map(a => a.type));
  const ok = srcTypes.has('admin_backup') && types.has('admin_restore') && types.has('admin_rollback_discard');
  rec('BK9', 'Көшірме, қалпына келтіру, rollback аудит журналында', ok, `көзде: ${[...srcTypes].join(',')}; қалпына келтірілген ортада: ${[...types].join(',')}`);
}
// BK10 without BACKUP_HMAC_KEY: still encrypted + checksum, signature reported as not verified
{
  const E2 = await world({ BACKUP_HMAC_KEY: '' });
  const b2 = (await E2.admin.req('/api/admin/backup', { method: 'POST', body: { passphrase: BKP } })).data;
  const dry = await E2.admin.req('/api/admin/restore', { method: 'POST', body: { backup: B, passphrase: BKP, dryRun: true } });
  rec('BK10', 'HMAC кілті бапталмаса: шифр бар, қолтаңба жоқ деп көрсетіледі', b2.version === 2 && b2.signature === null && dry.status === 200 && dry.data.signed === false && dry.data.warnings.some(w => /BACKUP_HMAC_KEY/.test(w)), `signature: ${JSON.stringify(b2.signature)}; басқа сервердің файлы: signed=${dry.data.signed}`);
}
const fails = res.filter(r => !r.ok);
console.log(`\nИТОГО: ${res.length - fails.length}/${res.length} PASS`);
if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(res, null, 1));
process.exit(fails.length ? 1 : 0);
