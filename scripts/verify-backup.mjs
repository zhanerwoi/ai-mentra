#!/usr/bin/env node
// AI-Mentra: проверка резервной копии (тестовое восстановление в пустую SQLite-базу в памяти).
// Поддерживает:  1) SQL-дамп из `wrangler d1 export --remote`
//                2) JSON-копию из админки: v2 (зашифрована AES-256-GCM) и старую v1
// Использование: BACKUP_PASSPHRASE='…' [BACKUP_HMAC_KEY='…'] node scripts/verify-backup.mjs <файл.sql|файл.json>
// Код выхода 0 — копия цела и восстанавливается; 1 — проблема.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash, pbkdf2Sync, createDecipheriv, createHmac, timingSafeEqual } from 'node:crypto';

const file = process.argv[2];
if (!file) { console.error('usage: verify-backup.mjs <backup.sql|backup.json>'); process.exit(2); }
const raw = readFileSync(file);
const sha = createHash('sha256').update(raw).digest('hex');
const fail = m => { console.error('FAIL:', m); process.exit(1); };
const db = new DatabaseSync(':memory:');
const REQUIRED = ['users', 'entities', 'progress', 'events'];

if (file.endsWith('.json')) {
  let b; try { b = JSON.parse(raw.toString('utf8')); } catch { fail('файл не является JSON'); }
  if (b.format !== 'ai-mentra-backup' || ![1, 2].includes(b.version)) fail('неизвестный формат');
  let tables;
  if (b.version === 2) {
    const hk = process.env.BACKUP_HMAC_KEY;
    if (hk) {
      const hdr = JSON.stringify([b.format, b.version, b.createdAt, b.createdBy, b.checksum, b.manifest, b.encryption, b.ciphertext]);
      const exp = createHmac('sha256', hk).update(hdr).digest();
      const got = Buffer.from(b.signature?.value || '', 'base64');
      if (got.length !== exp.length || !timingSafeEqual(got, exp)) fail('подпись HMAC недействительна');
      console.error('HMAC: подпись подтверждена');
    } else console.error('HMAC: BACKUP_HMAC_KEY не задан — подпись не проверялась');
    const pass = process.env.BACKUP_PASSPHRASE; if (!pass) fail('нужна BACKUP_PASSPHRASE');
    const key = pbkdf2Sync(pass, Buffer.from(b.encryption.salt, 'base64'), b.encryption.iter, 32, 'sha256');
    const ct = Buffer.from(b.ciphertext, 'base64');
    let plain;
    try { const d = createDecipheriv('aes-256-gcm', key, Buffer.from(b.encryption.iv, 'base64')); d.setAuthTag(ct.subarray(ct.length - 16)); plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]).toString('utf8'); }
    catch { fail('не удалось расшифровать: неверная фраза или файл повреждён'); }
    if (createHash('sha256').update(plain).digest('hex') !== b.checksum) fail('контрольная сумма не совпадает');
    tables = JSON.parse(plain);
    for (const [t, m] of Object.entries(b.manifest || {})) if ((tables[t] || []).length !== m.rows) fail(`число строк ${t} не совпадает с manifest`);
  } else {
    const calc = createHash('sha256').update(JSON.stringify(b.tables)).digest('hex');
    if (calc !== b.checksum) fail(`контрольная сумма не совпадает (${calc} ≠ ${b.checksum})`);
    tables = b.tables;
  }
  b.tables = tables;
  for (const [t, rows] of Object.entries(b.tables)) {
    if (!/^[a-z_]+$/.test(t)) fail('недопустимое имя таблицы ' + t);
    const cols = [...new Set(rows.flatMap(r => Object.keys(r)))];
    if (!cols.length) { db.exec(`CREATE TABLE ${t} (_empty)`); continue; }
    db.exec(`CREATE TABLE ${t} (${cols.map(c => `"${c}"`).join(', ')})`);
    const st = db.prepare(`INSERT INTO ${t} (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
    for (const r of rows) st.run(...cols.map(c => { const v = r[c]; return v && typeof v === 'object' && v.$b64 ? Buffer.from(v.$b64, 'base64') : v ?? null; }));
  }
} else {
  try { db.exec(raw.toString('utf8')); } catch (e) { fail('SQL не выполняется: ' + e.message); }
}
const ic = db.prepare('PRAGMA integrity_check').get();
if (Object.values(ic)[0] !== 'ok') fail('integrity_check: ' + JSON.stringify(ic));
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r => r.name);
for (const t of REQUIRED) if (!tables.includes(t)) fail('нет таблицы ' + t);
const counts = Object.fromEntries(tables.map(t => [t, db.prepare(`SELECT COUNT(*) AS n FROM "${t}"`).get().n]));
const admins = db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='super_admin'").get().n;
if (!admins) fail('в копии нет ни одного супер-админа');
if (tables.includes('file_chunks') && tables.includes('files')) {
  const broken = db.prepare('SELECT f.key FROM files f LEFT JOIN (SELECT key, SUM(LENGTH(data)) s FROM file_chunks GROUP BY key) c ON c.key=f.key WHERE IFNULL(c.s,0) != f.size').all();
  if (broken.length) fail('повреждены файлы: ' + broken.map(b => b.key).join(', '));
}
console.log(JSON.stringify({ ok: true, file, sha256: sha, tables: counts, superAdmins: admins }, null, 1));
