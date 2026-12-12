// SigmaLock: математикалық эквиваленттілікті тексеру жиынтығы (SLMath, _worker.js ішінен).
// usage: node tests/sigma/equiv.mjs [path/to/_worker.js]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(process.argv[2] || path.join(HERE, '../../_worker.js'), 'utf8');
const a = src.indexOf('var SLMath = (function () {'), b = src.indexOf('if (typeof module !== "undefined") module.exports = SLMath;', a);
const SLMath = new Function(src.slice(a, b) + '; return SLMath;')();
// [студент жауабы, эталон, күтілетін: true | false | "domain" | "review", опциялар?]
const CASES = [
  // ТЗ мысалдары
  ['x+x', '2x', true], ['x^2-1', '(x-1)(x+1)', true], ['\\frac{x^2-1}{x-1}', 'x+1', 'domain'], ['x+1', '\\frac{x^2-1}{x-1}', 'domain'],
  ['\\frac{x^2-1}{x-1}', 'x+1', true, { allowRemovable: true }], ['\\sqrt{x^2}', 'x', false], ['\\sqrt{x^2}', '|x|', true],
  // көпмүшелер, бөлшектер
  ['(x+1)^2', 'x^2+2x+1', true], ['(x+1)^2', 'x^2+1', false], ['(a+b)^3', 'a^3+3a^2b+3ab^2+b^3', true], ['(a-b)(a+b)', 'a^2-b^2', true],
  ['\\frac{1}{x}+\\frac{1}{y}', '\\frac{x+y}{xy}', true], ['\\frac{x}{x}', '1', 'domain'], ['\\frac{2x}{4}', '\\frac{x}{2}', true], ['0.5x', '\\frac{x}{2}', true],
  ['\\frac{x^2-4}{x+2}', 'x-2', 'domain'], ['\\frac{(x-1)^2}{x-1}', 'x-1', 'domain'], ['\\frac{1}{x^2+1}', '\\frac{2}{2x^2+2}', true],
  ['\\frac{x^3-1}{x-1}', 'x^2+x+1', 'domain'], ['\\frac{x}{x^2-x}', '\\frac{1}{x-1}', 'domain'], ['x^{-1}', '\\frac{1}{x}', true],
  ['\\frac{x^2-3x+2}{x-1}', 'x-2', 'domain'], ['\\frac{x^2-2}{x-\\sqrt{2}}', 'x+\\sqrt{2}', 'domain'],
  ['x^2+y^2', '(x+y)^2-2xy', true], ['xy+x', 'x(y+1)', true], ['xy+x', 'x(y-1)', false],
  // түбірлер
  ['\\sqrt{x}^2', 'x', 'domain'], ['\\sqrt{x}\\sqrt{x}', 'x', 'domain'], ['\\sqrt{4x^2}', '2|x|', true], ['\\sqrt{x+1}', '\\sqrt{x}+1', false],
  ['\\sqrt{x}\\cdot\\sqrt{x+1}', '\\sqrt{x^2+x}', 'domain'], ['\\sqrt[3]{x^3}', 'x', true], ['\\frac{1}{\\sqrt{x}}', '\\frac{\\sqrt{x}}{x}', true],
  // дәрежелер, логарифм, экспонента
  ['\\ln(x^2)', '2\\ln(x)', 'domain'], ['\\ln(x^2)', '2\\ln|x|', true], ['\\ln(xy)', '\\ln x+\\ln y', 'domain'], ['e^{x+1}', 'e\\cdot e^x', true], ['2^{x+1}', '2\\cdot 2^x', true],
  ['\\log_2 8', '3', true], ['e^{\\ln x}', 'x', 'domain'], ['\\ln(e^x)', 'x', true],
  // тригонометрия
  ['\\sin^2 x+\\cos^2 x', '1', true], ['\\sin 2x', '2\\sin x\\cos x', true], ['\\tan x', '\\frac{\\sin x}{\\cos x}', true], ['\\cos 2x', '1-2\\sin^2 x', true],
  ['\\tan x\\cdot\\cos x', '\\sin x', 'domain'], ['\\cot x', '\\frac{1}{\\tan x}', 'domain'], ['\\sin(x+\\pi)', '-\\sin x', true], ['\\sin x', '\\cos x', false],
  ['\\arcsin(\\sin x)', 'x', false], ['\\sin(\\arcsin x)', 'x', 'domain'],
  // қатынастар, жиындар (бұрынғы мінез сақталады)
  ['x=2', '2', true], ['2x+4=0', 'x=-2', true], ['x>2', '(2;+\\infty)', true], ['x\\ge 2', '(2;+\\infty)', false],
  // сенімсіз жағдайлар → мұғалімге
  ['\\ln(x-50)+\\ln 2', '\\ln(2x-100)', 'review'], ['\\sqrt{x-100}', '\\sqrt{x-100}', true], ['\\ln(x-50)', '\\ln(x-50)', true],
  // константалар
  ['\\frac{1}{2}', '0.5', true], ['\\sqrt{2}', '1.41421356', true], ['\\sqrt{2}', '1.414', false], ['\\pi', '3.14159265358979', true],
];
let pass = 0; const fails = [];
const t0 = performance.now();
for (const [ans, key, exp, opt] of CASES) {
  const r = SLMath.equiv(ans, key, opt);
  const got = r.ok ? true : r.review ? 'review' : r.domain ? 'domain' : false;
  const ok = got === exp || (exp === false && got === 'domain');
  if (ok) pass++; else fails.push(`${ans}  vs  ${key}: күтілген ${exp}, алынды ${got} (${r.reason || r.method || ''})`);
  if (process.env.VERBOSE) console.log((ok ? 'PASS ' : 'FAIL ') + `${ans} ~ ${key} → ${got} [${r.method || ''}] ${r.reason || r.note || ''}`);
}
const ms = (performance.now() - t0) / CASES.length;
fails.forEach(f => console.log('FAIL', f));
console.log(`\nИТОГО: ${pass}/${CASES.length} PASS · орташа уақыт ${ms.toFixed(1)} мс/салыстыру`);
process.exit(fails.length ? 1 : 0);
