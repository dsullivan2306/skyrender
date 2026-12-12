// Checks the math by itself, with no browser: number words, every answer on the Number Machine, and that every step of
// every explanation is true (no block lost or made up along the way, and it ends with the right number of blocks).
// usage: node tests/mathtest.js
import { slip, solve, words } from '../src/learn/numbers.js';
import fs from 'fs';
globalThis.window = {}; globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { ORDERS, make } = await import('../src/learn/orders.js'), { PLACES } = await import('../src/learn/wonders.js'), { SKILLS } = await import('../src/learn/map.js'), { WORDS } = await import('../src/learn/words.js'), { FACTS } = await import('../src/learn/facts.js');
const must = (ok, why, v) => { if (!ok) { console.error('math: ' + why, v); process.exit(1); } };
for (const [n, w] of [[0, 'zero'], [7, 'seven'], [13, 'thirteen'], [40, 'forty'], [64, 'sixty-four'], [100, 'one hundred'], [305, 'three hundred five'], [1000, 'one thousand'], [1234567, 'one million, two hundred thirty-four thousand, five hundred sixty-seven'], [10n ** 100n, 'one googol'], [10n ** 12n, 'one trillion'], [-3, 'three below zero'], [10n ** 70n, 'a number with 71 digits']]) must(words(n) === w, 'words for ' + n, words(n));
for (const [t, a] of [['16+16+16+16', '64'], ['2+3×4', '14'], ['13÷2', '6 and 1 left over'], ['999×1000', '999,000'], ['3−5', '−2'], ['8÷2×3', '12'], ['10−2−3', '5']]) must(solve(t).answer === a, t, solve(t).answer);
must(solve('5÷0').big === null && solve('5+') === null && solve('+') === null, 'things that can\'t be worked out', {});
must(solve('16+16+16+16').next.step === 16n && solve('64').next.step === 1n, 'what comes next', {});
let n = 0;
const check = (text, want, take) => {
  const q = solve(text); must(q.big === BigInt(want), text, q.answer); must(q.steps.length > 0, 'no steps for ' + text, q); n++;
  const last = q.steps[q.steps.length - 1];
  for (const s of q.steps) { const ids = s.piles.flat(); must(new Set(ids).size === ids.length, 'a block in two places: ' + text, s); must(!/undefined|NaN|  /.test(s.say), 'words: ' + text, s.say); if (!take) must(ids.length === want, 'blocks lost: ' + text, s); }
  must(last.piles.flat().length === want || want < 0, 'ends with the wrong number: ' + text, last);
  // the numbers in the last line have to include the answer
  must(new RegExp('(^|\\D)' + Math.abs(want) + '(\\D|$)').test(q.steps.map(s => s.say).join(' ')) || /zero changes|nothing/.test(q.steps[0].say) || want === 0, 'never says the answer: ' + text, q.steps);
};
for (let a = 0; a <= 60; a++) for (let b = 0; a + b <= 100 && b <= 60; b++) check(`${a}+${b}`, a + b);
for (let a = 0; a <= 12; a++) for (let b = 0; b <= 12; b++) if (a * b <= 100) check(`${a}×${b}`, a * b);
for (let a = 0; a <= 40; a++) for (let b = 0; b <= a; b++) check(`${a}−${b}`, a - b, true);
for (let k = 3; k <= 8; k++) for (let a = 1; k * a <= 100; a++) check(Array(k).fill(a).join('+'), k * a);
for (const l of [[3, 4, 7], [9, 5, 1, 5], [12, 8, 30], [2, 3, 4], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]]) check(l.join('+'), l.reduce((x, y) => x + y));
for (let a = 1; a <= 40; a++) for (let b = 1; b <= 9; b++) { const q = solve(`${a}÷${b}`); must(q.big === BigInt(Math.floor(a / b)), 'share', q); must(q.steps[1].piles.flat().length === a, 'share blocks', q); n++; }
// the six addition rules (turnarounds, plus 1 and 2, doubles, near doubles, plus 9, make a ten) leave just four facts
const rule = (a, b) => Math.min(a, b) <= 2 || a === b || Math.abs(a - b) === 1 || a === 9 || b === 9 || a + b > 10, left = [];
for (let a = 1; a <= 9; a++) for (let b = a; b <= 9; b++) if (!rule(a, b)) left.push(a + '+' + b);
must(left.join(' ') === '3+5 3+6 3+7 4+6', 'the four to just know', left);
must(/just four/.test(solve('5+3').steps.map(x => x.say).join(' ')) && solve('2+7').skill === 'turn' && solve('7+2').skill === 'plus12' && solve('34+10').skill === 'tenmore' && solve('5+5+5+5').skill === 'skip', 'the rules', {});
// slips: the wrong answers that come from the same few mix-ups
const sl = (t, g) => { const q = solve(t); return slip(q.nums, q.ops, g); };
for (const [t, g, want] of [['46+7', 43, /new ten/], ['46+7', 413, /joins/], ['38+40', 42, /tens, not/], ['40+38', 42, /tens, not/], ['8+5', 12, /where you start/], ['3×4', 7, /groups of/], ['52−28', 36, /opens up/], ['27+15', 32, /new ten/]]) must(want.test(sl(t, g) || ''), 'slip ' + t + ' ' + g, sl(t, g));
for (const [t, g] of [['46+7', 50], ['46+7', 53], ['8+5', 13], ['3×4', 12], ['2×2', 4], ['52−28', 24]]) must(sl(t, g) === null, 'no slip ' + t + ' ' + g, sl(t, g));
for (let a = 0; a <= 60; a++) for (let b = 0; b <= 40; b++) for (const op of ['+', '×', '−']) { const q = solve(`${a}${op}${b}`); if (q && q.big !== null) must(slip(q.nums, q.ops, Number(q.big)) === null, 'a slip for the right answer', `${a}${op}${b}`); }
// the loading dock's orders: the number on the slip is right, and it's a whole number of boxes
let o = 0; for (const id in ORDERS) for (let i = 0; i < 400; i++) { const q = make(id); must(Number.isInteger(q.n) && q.n > 0 && q.n < 400, 'order ' + id, q); must(!/undefined|NaN/.test(q.say), 'order words ' + id, q.say); if (q.sum) must(solve(q.sum).big === BigInt(q.n), 'order sum ' + id, q); o++; }
for (const place in PLACES) for (const it of PLACES[place]) { must(SKILLS[it.skill], 'a skill on the map', it.skill); for (let i = 0; i < 60; i++) { const w = it.make((a, b) => a + Math.floor(Math.random() * (b - a + 1))); must(Number.isInteger(w.n) && w.n > 0 && !/undefined|NaN/.test(w.q + w.how), 'number question ' + place, w); must(new RegExp('(^|\\D)' + w.n + '(\\D|$)').test(w.how) || /Count up|goes down|up to|take/.test(w.how), 'says how ' + place, w); } }
for (const id in ORDERS) must(SKILLS[id], 'an order for a skill on the map', id);
// every word and fact: complete, no two answers alike, and the fact really is said somewhere in the game
const src = ['game', 'heli', 'tank', 'race', 'bird', 'space', 'truck', 'learn'].flatMap(d => fs.readdirSync('src/' + d).filter(f => f !== 'facts.js').map(f => fs.readFileSync('src/' + d + '/' + f, 'utf8'))).join('\n').replace(/\\'/g, "'");
for (const f of FACTS) { must(f.hear && f.q.startsWith('I wonder') && f.a && f.no.length === 2 && f.then && new Set([f.a, ...f.no]).size === 3, 'fact ' + f.id, f); must(src.includes(f.hear), 'nothing in the game says ' + f.id, f.hear); }
const said = src.replace(fs.readFileSync('src/learn/words.js', 'utf8').replace(/\\'/g, "'"), '').toLowerCase();
for (const w of WORDS) { must(w.w.some(x => new RegExp('\\b' + x + '\\b').test(said)), 'no caption has the word ' + w.id, w.w); must(w.say && w.piece && w.means && w.w.length, 'word ' + w.id, w); }
must(new Set(WORDS.map(w => w.id)).size === WORDS.length && new Set(FACTS.map(f => f.id)).size === FACTS.length, 'no doubles', {});
console.log('math: ' + o + ' orders checked');
console.log('math: ' + n + ' sums checked, every step true');
