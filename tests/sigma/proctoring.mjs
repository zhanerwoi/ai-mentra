// SigmaLock exam mode: events are logged with timestamps, no auto-zero for a single event, teacher review.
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
await sync(admin, 'students', [1, 2, 3, 4, 5].map(k => ({ id: 's_' + k, email: `s${k}@jenpu.kz`, fullName: 'S' + k, status: 'active', teacherId: 't_a', groupId: 'g_a', disciplineIds: ['ma1'], _password: PW })));
const ta = S.client('10.0.0.2'); await ta.login('ta@jenpu.kz', PW); const tb = S.client('10.0.0.3'); await tb.login('tb@jenpu.kz', PW);
const mkTest = async grading => { const r = await ta.req('/api/sigma/tests/save', { method: 'POST', body: { test: { title: 'T', durationMin: 20, disciplineId: 'ma1', grading }, questions: [{ type: 'numeric', prompt: '2+2', key: { value: 4 }, points: 2 }, { type: 'single', prompt: '1>0', options: [{ id: 'a', text: 'yes' }, { id: 'b', text: 'no' }], key: { correct: ['a'] }, points: 2 }] } }); await ta.req('/api/sigma/tests/status', { method: 'POST', body: { id: r.data.id, status: 'active', targets: { groups: ['g_a'], students: [] } } }); return r.data.id; };
const student = async k => { const c = S.client('10.1.0.' + k); await c.login(`s${k}@jenpu.kz`, PW); return c; };
const answers = st => Object.fromEntries(st.data.questions.map(q => [q.id, q.type === 'numeric' ? '4' : 'a']));
const journalRow = async (tid, sid) => (await ta.req('/api/sigma/journal?testId=' + tid)).data.rows.find(r => r.studentId === sid);
const V = (c, aid, type, extra = {}) => c.req('/api/sigma/attempts/violation', { method: 'POST', body: { attemptId: aid, type, ...extra } });

const T1 = await mkTest({});
// P1 one tab switch → test continues, result kept, teacher review
{
  const c = await student(1); const st = await c.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T1, fullscreen: true } });
  const v1 = await V(c, st.data.attempt.id, 'tab', { detail: 'visibilitychange' });
  const back = await V(c, st.data.attempt.id, 'return', { of: 'tab', awayMs: 4200 });
  const sub = await c.req('/api/sigma/attempts/submit', { method: 'POST', body: { attemptId: st.data.attempt.id, answers: answers(st) } });
  const row = await journalRow(T1, 's_1'), ev = row.events;
  const inc = ev.find(e => e.type === 'incident'), ret = ev.find(e => e.type === 'return');
  const notif = (await ta.req('/api/bootstrap')).data.notifications.some(n => /тексеру керек|нужна проверка/.test(JSON.stringify(n.title)));
  rec('P1', 'Бір оқиға (вкладка) → 0 қойылмайды, тест жалғасады, оқытушыға тексеруге', v1.data.status === 'in_progress' && v1.data.incidents === 1 && sub.data.status === 'submitted' && row.attempt.score === 4 && row.attempt.review === 'pending' && row.attempt.incidents === 1 && !!inc?.at && inc.detail.kind === 'tab' && ret?.detail.awayMs === 4200 && notif,
    `оқиғадан кейін: ${v1.data.status}; нәтиже ${row.attempt.score}/4; review=${row.attempt.review}; оқиға уақыты ${inc?.at}; оралу ${ret?.detail.awayMs} мс; хабарлама ${notif}`);
}
// P2 page reload → resume with saved answers
{
  const c = await student(2); const st = await c.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T1, fullscreen: true } });
  const q0 = st.data.questions[0].id; await c.req('/api/sigma/attempts/save', { method: 'POST', body: { attemptId: st.data.attempt.id, answers: { [q0]: '4' } } });
  const lst = await c.req('/api/sigma/tests'); const stLst = (lst.data.tests || []).find(x => x.id === T1)?.attempt?.status;
  const c2 = await student(2); const again = await c2.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T1, fullscreen: true } });
  const row = await journalRow(T1, 's_2');
  rec('P2', 'Бетті жаңарту → жұмыс жалғасады, жауаптар сақталған', stLst === 'in_progress' && again.data.resumed === true && again.data.attempt.id === st.data.attempt.id && again.data.answers[q0] === '4' && row.attempt.status === 'in_progress' && row.events.some(e => e.type === 'incident' && e.detail.kind === 'reload') && row.events.some(e => e.type === 'resume'),
    `тізімді ашқанда күйі: ${stLst}; resumed=${again.data.resumed}; сол әрекет: ${again.data.attempt.id === st.data.attempt.id}; жауап сақталды: ${again.data.answers[q0]}; күйі ${row.attempt.status}`);
}
// P3 connection loss → logged, not annulled; heartbeat dedupe; blur dedupe
{
  const c = await student(3); const st = await c.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T1, fullscreen: true } }); const aid = st.data.attempt.id;
  const hb = body => c.req('/api/sigma/attempts/heartbeat', { method: 'POST', body: { attemptId: aid, fs: true, vis: 'visible', focus: true, ...body } });
  await hb({ vis: 'hidden' }); await hb({ vis: 'hidden' }); await hb({ vis: 'hidden' });
  await V(c, aid, 'blur'); await V(c, aid, 'blur');
  await S.env.DB.prepare('UPDATE sl_attempts SET heartbeat_ms = ? WHERE id = ?').bind(Date.now() - 125000, aid).run();
  const j = await journalRow(T1, 's_3'); // sweep runs here
  const h2 = await hb({});
  const row = await journalRow(T1, 's_3'), ev = row.events;
  const incs = ev.filter(e => e.type === 'incident').length;
  rec('P3', 'Байланыс үзілуі тіркеледі, бірақ 0 қойылмайды; қайталанатын сигналдар бір рет саналады', j.attempt.status === 'in_progress' && h2.data.status === 'in_progress' && ev.some(e => e.type === 'connection_lost') && ev.some(e => e.type === 'connection_restored' && e.detail.gapMs >= 120000) && incs === 1,
    `күйі ${h2.data.status}; connection_lost: ${ev.some(e => e.type === 'connection_lost')}; қалпына келді (${ev.find(e => e.type === 'connection_restored')?.detail.gapMs} мс); 3 heartbeat + 2 blur → оқиға ${incs}`);
}
// P4 strict mode with a limit → annul only at the limit; teacher can restore
const T2 = await mkTest({ proctor: 'strict', maxIncidents: 2 });
{
  const c = await student(4); const st = await c.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T2, fullscreen: true } }); const aid = st.data.attempt.id;
  await c.req('/api/sigma/attempts/save', { method: 'POST', body: { attemptId: aid, answers: answers(st) } });
  const a1 = await V(c, aid, 'fullscreen'); await new Promise(r => setTimeout(r, 5));
  const a2 = await V(c, aid, 'devtools');
  const row = await journalRow(T2, 's_4');
  const early = await ta.req('/api/sigma/attempts/review', { method: 'POST', body: { attemptId: aid, decision: 'clear' } });
  const other = await tb.req('/api/sigma/attempts/review', { method: 'POST', body: { attemptId: aid, decision: 'clear' } });
  const stud = await c.req('/api/sigma/attempts/review', { method: 'POST', body: { attemptId: aid, decision: 'clear' } });
  const cl = await ta.req('/api/sigma/attempts/review', { method: 'POST', body: { attemptId: aid, decision: 'clear', note: 'Экран сөнді, студент түсіндірді' } });
  const row2 = await journalRow(T2, 's_4');
  rec('P4', 'Қатаң режим: тек шекке жеткенде аннулировать; оқытушы нәтижені қалпына келтіреді', a1.data.status === 'in_progress' && a2.data.status === 'annulled' && row.attempt.score === 0 && row.attempt.review === 'pending' && other.status === 403 && stud.status === 403 && cl.status === 200 && row2.attempt.status === 'submitted' && row2.attempt.score === 4 && row2.attempt.review === 'cleared' && row2.events.some(e => e.type === 'review_cleared' && e.detail.note),
    `1-оқиға: ${a1.data.status}; 2-оқиға: ${a2.data.status}; басқа оқытушы ${other.status}; студент ${stud.status}; «күмән жоқ» → ${row2.attempt.status}, ${row2.attempt.score}/4, review=${row2.attempt.review}`);
}
// P5 teacher confirms the violation; clean attempt has no review
{
  const c = await student(5); const st = await c.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T1, fullscreen: true } }); const aid = st.data.attempt.id;
  const mid = await ta.req('/api/sigma/attempts/review', { method: 'POST', body: { attemptId: aid, decision: 'confirm' } });
  await V(c, aid, 'devtools');
  await c.req('/api/sigma/attempts/submit', { method: 'POST', body: { attemptId: aid, answers: answers(st) } });
  const cf = await ta.req('/api/sigma/attempts/review', { method: 'POST', body: { attemptId: aid, decision: 'confirm', note: 'Скриншот бар' } });
  const row = await journalRow(T1, 's_5');
  const clean = await journalRow(T1, 's_2'); // still in progress — submit and check no review
  const c2 = await student(2); const st2 = await c2.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T1, fullscreen: true } });
  rec('P5', 'Оқытушы бұзушылықты растайды', mid.status === 409 && cf.status === 200 && row.attempt.status === 'annulled' && row.attempt.score === 0 && row.attempt.review === 'confirmed' && row.events.some(e => e.type === 'review_confirmed'),
    `тест жүріп жатқанда ${mid.status}; растау ${cf.status} → ${row.attempt.status}, ${row.attempt.score}, review=${row.attempt.review}`);
}
// P6 attempt without events → no review flag
{
  const T3 = await mkTest({}); const c = await student(3);
  const st = await c.req('/api/sigma/attempts/start', { method: 'POST', body: { testId: T3, fullscreen: true } });
  await c.req('/api/sigma/attempts/submit', { method: 'POST', body: { attemptId: st.data.attempt.id, answers: answers(st) } });
  const row = await journalRow(T3, 's_3');
  rec('P6', 'Оқиғасыз жұмыс тексеруге жіберілмейді', row.attempt.review === null && row.attempt.incidents === 0 && row.attempt.score === 4, `review=${row.attempt.review}, оқиға ${row.attempt.incidents}, ${row.attempt.score}/4`);
}
const fails = res.filter(r => !r.ok); console.log(`\nИТОГО: ${res.length - fails.length}/${res.length} PASS`); process.exit(fails.length ? 1 : 0);
