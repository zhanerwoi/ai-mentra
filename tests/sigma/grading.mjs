// SigmaLock: expression grading with domain rules, teacher review of unsure answers, manual grade permissions.
import { boot } from '../security/harness.mjs';
import { fileURLToPath } from 'node:url'; import path from 'node:path';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const W = path.resolve(process.argv[2] || path.join(HERE, '../../_worker.js'));
const PW = 'Password123!', res = [];
const rec = (id, name, ok, d) => { res.push({ id, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  [${id}] ${name} — ${d}`); };
const S = await boot(W); const admin = S.client('10.0.0.1'); await admin.login('admin@jenpu.kz', 'AdminPass123!');
const sync = (c, collection, upserts) => c.req('/api/sync', { method: 'POST', body: { collection, upserts } });
await sync(admin, 'teachers', [{ id: 't_a', email: 'ta@jenpu.kz', fullName: 'A', status: 'active', disciplineIds: ['ma1'], _password: PW }, { id: 't_b', email: 'tb@jenpu.kz', fullName: 'B', status: 'active', disciplineIds: ['ma1'], _password: PW }]);
await sync(admin, 'groups', [{ id: 'g_a', name: 'G', teacherId: 't_a', disciplineIds: ['ma1'] }]);
await sync(admin, 'students', [{ id: 's_1', email: 's1@jenpu.kz', fullName: 'S1', status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW }]);
const ta = S.client('10.0.0.2'); await ta.login('ta@jenpu.kz', PW);
const tb = S.client('10.0.0.3'); await tb.login('tb@jenpu.kz', PW);
const s1 = S.client('10.0.0.4'); await s1.login('s1@jenpu.kz', PW);
const qs = [
  { type: 'expression', prompt: 'strict', key: { expr: 'x+1' }, points: 2 },
  { type: 'expression', prompt: 'removable ok', key: { expr: 'x+1', allowRemovable: true }, points: 2 },
  { type: 'expression', prompt: 'unsure', key: { expr: '\\ln(2x-100)' }, points: 3 },
  { type: 'expression', prompt: 'trig', key: { expr: '2\\sin x\\cos x' }, points: 1 }];
const sv = await ta.req('/api/sigma/tests/save', { method: 'POST', body: { test: { title: 'Expr', durationMin: 10, disciplineId: 'ma1' }, questions: qs } });
await ta.req('/api/sigma/tests/status', { method: 'POST', body: { id: sv.data.id, status: 'active', targets: { groups: ['g_a'], students: [] } } });
const j0 = await ta.req('/api/sigma/journal?testId=' + sv.data.id);
const keptOpt = j0.data.test.questions[1].key.allowRemovable === true && !j0.data.test.questions[0].key.allowRemovable;
const st = await s1.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: sv.data.id, fullscreen: true } });
const byPrompt = Object.fromEntries(st.data.questions.map(q => [q.prompt, q.id]));
const early = await ta.req('/api/sigma/attempts/grade', { method: 'POST', body: { attemptId: st.data.attempt.id, qid: byPrompt.unsure, got: 3 } });
const ans = { [byPrompt.strict]: '\\frac{x^2-1}{x-1}', [byPrompt['removable ok']]: '\\frac{x^2-1}{x-1}', [byPrompt.unsure]: '\\ln(x-50)+\\ln 2', [byPrompt.trig]: '\\sin 2x' };
const sub = await s1.req('/api/sigma/attempts/submit', { method: 'POST', body: { attemptId: st.data.attempt.id, answers: ans } });
const j = await ta.req('/api/sigma/journal?testId=' + sv.data.id);
const row = j.data.rows.find(r => r.studentId === 's_1'); const det = Object.fromEntries(row.details.map(d => [d.qid, d]));
const d1 = det[byPrompt.strict], d2 = det[byPrompt['removable ok']], d3 = det[byPrompt.unsure], d4 = det[byPrompt.trig];
const notif = (await ta.req('/api/bootstrap')).data.notifications.some(n => /тексеру керек|проверка/.test(JSON.stringify(n.title)));
rec('G1', 'Анықталу облысы және «жойылатын нүкте» опциясы бағалауда', keptOpt && d1.got === 0 && /Анықталу/.test(d1.reason) && d2.got === 2 && d4.got === 1, `опция сақталды: ${keptOpt}; қатаң: ${d1.got}/2 («${d1.reason}»); опциямен: ${d2.got}/2; sin2x: ${d4.got}/1`);
rec('G2', 'Сенімсіз жауап автоматты дұрыс саналмайды → оқытушыға', d3.review === true && d3.got === 0 && row.events.some(e => e.type === 'needs_review') && notif && row.attempt.score === 3, `review=${d3.review}, ${d3.got}/3; журналда needs_review; хабарлама: ${notif}; жалпы балл ${row.attempt.score}`);
const other = await tb.req('/api/sigma/attempts/grade', { method: 'POST', body: { attemptId: row.attempt.id, qid: byPrompt.unsure, got: 3 } });
const stud = await s1.req('/api/sigma/attempts/grade', { method: 'POST', body: { attemptId: row.attempt.id, qid: byPrompt.unsure, got: 3 } });
const tooMuch = await ta.req('/api/sigma/attempts/grade', { method: 'POST', body: { attemptId: row.attempt.id, qid: byPrompt.unsure, got: 4 } });
const okG = await ta.req('/api/sigma/attempts/grade', { method: 'POST', body: { attemptId: row.attempt.id, qid: byPrompt.unsure, got: 3 } });
const j2 = await ta.req('/api/sigma/journal?testId=' + sv.data.id); const row2 = j2.data.rows.find(r => r.studentId === 's_1'); const d3b = row2.details.find(d => d.qid === byPrompt.unsure);
const studView = (await s1.req('/api/sigma/tests')).data.tests[0].attempt;
rec('G3', 'Оқытушы бағалайды: рұқсаттар, шектер, қайта есептеу', early.status === 409 && other.status === 403 && stud.status === 403 && tooMuch.status === 400 && okG.status === 200 && row2.attempt.score === 6 && d3b.manual && !d3b.review && row2.events.some(e => e.type === 'manual_grade') && studView.score === 6,
  `тапсырмай тұрып ${early.status}; басқа оқытушы ${other.status}; студент ${stud.status}; max-тан көп ${tooMuch.status}; бағалау ${okG.status}; балл 3→${row2.attempt.score} (${row2.attempt.percent}%); студент көреді: ${studView.score}`);
const fails = res.filter(r => !r.ok); console.log(`\nИТОГО: ${res.length - fails.length}/${res.length} PASS`); process.exit(fails.length ? 1 : 0);
