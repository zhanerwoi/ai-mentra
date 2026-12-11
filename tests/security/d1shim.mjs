import { DatabaseSync } from 'node:sqlite';
const norm = v => v === undefined ? null : (v instanceof ArrayBuffer ? new Uint8Array(v) : (typeof v === 'boolean' ? (v?1:0) : v));
export function makeD1(path=':memory:') {
  const db = new DatabaseSync(path);
  const mk = (sql, args=[]) => ({
    bind: (...a) => mk(sql, a.map(norm)),
    async first(col) { const r = db.prepare(sql).get(...args); if (!r) return null; const o={...r}; return col? o[col] : o; },
    async all() { return { results: db.prepare(sql).all(...args).map(r=>({...r})), success:true }; },
    async run() { const r = db.prepare(sql).run(...args); return { success:true, meta:{ changes:r.changes, last_row_id:Number(r.lastInsertRowid) } }; },
    _exec() { return db.prepare(sql).run(...args); },
  });
  return {
    _db: db,
    prepare: sql => mk(sql),
    async batch(stmts) { db.exec('BEGIN'); try { const out=[]; for (const s of stmts) { s._exec(); out.push({success:true}); } db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; } },
    async exec(sql) { db.exec(sql); return {}; },
  };
}
