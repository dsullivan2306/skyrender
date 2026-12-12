// The math itself, with no page and no 3D, so it can be checked by itself (tests/mathtest.js).
//   words(n)     a whole number in words, as big as you like
//   solve(text)  works out what was typed on the Number Machine: the answer, and how to see it, one step at a time
// Every explanation is a real mental math trick: make a ten, double it, tens with tens and ones with ones, turn the
// rows sideways. They all come from a few big ideas (you can take numbers apart and put them back together, and ten of
// anything makes one of the next size up), so each new trick builds on the ones before.

// ---------- numbers in words ----------
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion', 'undecillion', 'duodecillion', 'tredecillion', 'quattuordecillion', 'quindecillion', 'sexdecillion', 'septendecillion', 'octodecillion', 'novemdecillion', 'vigintillion'];
const under1000 = n => { const out = []; if (n >= 100) { out.push(ONES[Math.floor(n / 100)] + ' hundred'); n %= 100; } if (n >= 20) { out.push(TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '')); } else if (n > 0) out.push(ONES[n]); return out.join(' '); };
const GOOGOL = 10n ** 100n;
// the families of three digits, biggest first: 1234567 is [1, 234, 567]
const families = n => { const s = String(n < 0n ? -n : n), out = []; for (let i = s.length; i > 0; i -= 3) out.unshift(+s.slice(Math.max(0, i - 3), i)); return out; };
function words(n) {
  n = BigInt(n);
  if (n < 0n) return words(-n) + ' below zero';
  if (n === 0n) return 'zero';
  if (n === GOOGOL) return 'one googol';
  const f = families(n);
  if (f.length > SCALES.length) return 'a number with ' + String(n).length + ' digits';
  const parts = f.map((v, i) => v ? under1000(v) + (f.length - 1 - i ? ' ' + SCALES[f.length - 1 - i] : '') : '').filter(Boolean);
  return parts.length > 4 ? parts.slice(0, 2).join(', ') + ', and more' : parts.join(', ');
}
const commas = n => { const s = String(n), neg = s[0] === '-'; return (neg ? '−' : '') + (neg ? s.slice(1) : s).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
// the name of the family a digit lives in, for showing that every family has the same three rooms: ones, tens, hundreds
const familyName = i => i === 0 ? 'ones' : SCALES[i] || '';

// ---------- reading what was typed ----------
const MAXDIGITS = 40;
function parse(text) {                       // '16+16' to { nums: [16n, 16n], ops: ['+'] }
  const nums = [], ops = []; let cur = '';
  for (const c of text) { if (c >= '0' && c <= '9') cur += c; else if ('+−×÷'.includes(c)) { if (!cur) return null; nums.push(BigInt(cur)); ops.push(c); cur = ''; } else return null; }
  if (!cur) return null; nums.push(BigInt(cur)); return { nums, ops };
}
const show = (nums, ops) => nums.map((n, i) => (i ? ' ' + ops[i - 1] + ' ' : '') + commas(n)).join('');
// times and shares first, then plus and take away, left to right
function value({ nums, ops }) {
  const n = [nums[0]], o = []; let rest = null;
  for (let i = 0; i < ops.length; i++) {
    const b = nums[i + 1], k = n.length - 1;
    if (ops[i] === '×') n[k] *= b;
    else if (ops[i] === '÷') { if (b === 0n) return { zero: true }; rest = (rest || n[k] % b !== 0n) ? { by: b, left: n[k] % b, only: ops.length === 1 } : null; n[k] /= b; }
    else { o.push(ops[i]); n.push(b); }
  }
  let v = n[0]; o.forEach((p, i) => { v = p === '+' ? v + n[i + 1] : v - n[i + 1]; });
  return { v, rest };
}

// ---------- how to see it ----------
// A step is { say, piles }: piles is a list of piles of blocks, and each pile lists the numbers of its blocks, so the
// same block can be followed from one step to the next. `shape` is 'rows' for rows and columns, `wide` how many across.
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const split = sizes => { let at = 0; return sizes.map(s => { const r = range(at, at + s); at += s; return r; }); };
const SMALL = 100;

function explainAdd(a, b) {
  const sum = a + b, s = [], [A, B] = split([a, b]);
  const start = say => s.push({ say, piles: [A, B] }), end = say => s.push({ say, piles: [[...A, ...B]] });
  if (a === 0 || b === 0) { end('Adding zero changes nothing.'); return { skill: 'ten5', trick: 'zero', s }; }
  if (a === b) { start(`Two ${a}s. That's a double!`); end(`Double ${a} is ${sum}.`); return { skill: a <= 10 ? 'double' : 'bigdouble', trick: 'double', s }; }
  if (a < 10 && b < 10) {
    if (sum === 10) { start(`${a} and ${b}`); end(`${a} and ${b} are ten partners. They always make 10.`); return { skill: 'partners', trick: 'partners', s }; }
    const hi = Math.max(a, b), lo = Math.min(a, b), turned = a < b && b - a > 1;
    if (sum < 10 && lo <= 2) {                                   // plus 1 and plus 2: just count up from the bigger one
      start(turned ? `Turn it around: ${b} + ${a} is the same, and easier.` : `Plus ${lo}? Just count up from ${hi}.`);
      end(`${Array.from({ length: lo }, (_, i) => hi + i + 1).join(', ')}. ${sum}!`); return { skill: turned ? 'turn' : 'plus12', trick: 'count up', s };
    }
    if (sum < 10 && Math.abs(a - b) > 1) {                       // 3 + 5 and 3 + 6: two of the only four with no trick
      start(turned ? `Turn it around: ${b} + ${a} is the same. Start at ${hi} and count on ${lo}.` : `Start at the bigger one, ${hi}, and count on ${lo}.`);
      end(`${sum}. This is one of just four sums with no trick: 3 + 5, 3 + 6, 3 + 7 and 4 + 6. You get to know them.`); return { skill: turned ? 'turn' : 'ten5', trick: 'count on', s };
    }
    if (Math.abs(a - b) === 1) { const lo = Math.min(a, b); start(`${a} and ${b} are neighbors.`); const big = a > b ? A : B, sm = a > b ? B : A; s.push({ say: `Double ${lo} is ${lo * 2}, and one more.`, piles: [[...sm, ...big.slice(0, lo)], big.slice(lo)] }); end(`${sum}`); return { skill: 'near', trick: 'near double', s }; }
    const big = a >= b ? A : B, sm = a >= b ? B : A, need = 10 - big.length;
    start(`${big.length} is almost ten. It needs ${need} more.`); s.push({ say: `Move ${need} over. Now it's 10 and ${sm.length - need}.`, piles: [[...big, ...sm.slice(0, need)], sm.slice(need)] }); end(`10 and ${sm.length - need} is ${sum}.` + (big.length === 9 ? ` Plus 9 is always plus 10, take 1 away.` : ''));
    return { skill: big.length === 9 ? 'nine' : 'maketen', trick: 'make a ten', s };
  }
  const big = a >= b ? A : B, sm = a >= b ? B : A, bo = big.length % 10, so = sm.length % 10, bt = big.length - bo, st = sm.length - so;
  if (sm.length < 10) {
    if (bo + sm.length < 10 || bo === 0) { start(`The ${bt ? bt : ''}${bo ? ' stays. Just do the ones: ' + bo + ' and ' + sm.length : ' stays, and ' + sm.length + ' more'}.`); end(`${sum}`); return { skill: bt === 10 && bo === 0 ? 'teen' : 'tensones', trick: 'the tens stay', s }; }
    const need = 10 - bo; start(`${big.length} needs ${need} to reach ${big.length + need}.`); s.push({ say: `Hop ${need}, then ${sm.length - need} more.`, piles: [[...big, ...sm.slice(0, need)], sm.slice(need)] }); end(`${big.length + need} and ${sm.length - need} is ${sum}.`);
    return { skill: 'hop', trick: 'hop to the next ten', s };
  }
  if (sm.length === 10 && bo) { s.push({ say: `10 more: only the tens change. ${bt / 10} tens becomes ${bt / 10 + 1} tens.`, piles: [[...big.slice(0, bt), ...sm], big.slice(bt)] }); end(`${sum}. The ${bo} just waits.`); return { skill: 'tenmore', trick: 'ten more', s }; }
  if (bo === 0 && so === 0) { start(`${big.length / 10} tens and ${sm.length / 10} tens`); end(`${sum / 10} tens is ${sum}.`); return { skill: 'tens', trick: 'count the tens', s }; }
  if (so === 9 || so === 8) { const r = 10 - so; start(`${sm.length} is almost ${sm.length + r}.`); s.push({ say: `Give it ${r} from the ${big.length}: now it's ${big.length - r} and ${sm.length + r}.`, piles: [big.slice(r), [...sm, ...big.slice(0, r)]] }); end(`${sum}`); return { skill: 'twotwo', trick: 'round up', s }; }
  if (bo === 0 || so === 0) { s.push({ say: `Add the tens: ${bt} and ${st} is ${bt + st}. The ${bo + so} just waits.`, piles: [[...big.slice(0, bt), ...sm.slice(0, st)], [...big.slice(bt), ...sm.slice(st)]] }); end(`${bt + st} and ${bo + so} is ${sum}.`); return { skill: 'twotwo', trick: 'tens with tens', s }; }
  start('Tens with tens, ones with ones.'); s.push({ say: `${bt} and ${st} is ${bt + st}. ${bo} and ${so} is ${bo + so}.`, piles: [[...big.slice(0, bt), ...sm.slice(0, st)], [...big.slice(bt), ...sm.slice(st)]] });
  end(bo + so >= 10 ? `${bt + st} and ${bo + so} is ${sum}. Ten ones made a new ten!` : `${bt + st} and ${bo + so} is ${sum}.`);
  return { skill: bo + so >= 10 ? 'trade' : 'twotwo', trick: 'tens with tens', s };
}
// the same number, over and over: 16 + 16 + 16 + 16, or 4 × 16
function explainGroups(n, each, typed) {
  const s = [], piles = split(Array(n).fill(each)), total = n * each, join = k => { const out = []; for (let i = 0; i < piles.length; i += k) out.push(piles.slice(i, i + k).flat()); return out; };
  const all = say => s.push({ say, piles: [piles.flat()] });
  if (n === 0 || each === 0) { all('Nothing, however many times, is still nothing.'); return { skill: 'rows', trick: 'zero', s }; }
  if (typed === '×' && each < n && each > 1 && n !== 10 && n !== 2) { const q = explainGroups(each, n, 'turn'), back = id => (id % n) * each + Math.floor(id / n);      // the same blocks, so each keeps its own number
    s.push({ say: `${n} groups of ${each}`, piles, shape: 'rows' }, { say: `Turn it sideways: ${each} groups of ${n}. The same blocks!`, piles: q.s[0].piles.map(p => p.map(back)), shape: 'cols' });
    return { ...q, skill: 'rows', s: [...s, ...q.s.slice(1).map(x => ({ ...x, piles: x.piles.map(p => p.map(back)) }))] }; }
  if (n === 1 || each === 1) { all(`One group of ${total}.`); return { skill: 'rows', trick: 'one', s }; }
  if ((each === 2 || each === 5) && n > 2 && n <= 10) { s.push({ say: typed === '+' ? `${n} groups of ${each}. That's the same as ${n} × ${each}.` : `${n} groups of ${each}`, piles, shape: 'rows' }); all(`Count by ${each}s: ${Array.from({ length: n }, (_, i) => (i + 1) * each).join(', ')}.`); return { skill: 'skip', trick: 'count by ' + each + 's', s }; }
  s.push({ say: typed === '+' ? `${n} groups of ${each}. That's the same as ${n} × ${each}.` : `${n} groups of ${each}`, piles, shape: each <= 12 && n <= 12 ? 'rows' : undefined });
  if (each === 10 || n === 10) { all(each === 10 ? `${n} tens is ${total}.` : `Ten ${each}s: every block becomes a ten, so ${total}.`); return { skill: 'timesten', trick: 'times ten', s }; }
  if (n === 2) { all(`Double ${each} is ${total}.`); return { skill: each <= 10 ? 'double' : 'bigdouble', trick: 'double', s }; }
  if (n === 4 || n === 8) { s.push({ say: `Double ${each} is ${each * 2}.`, piles: join(2) }); s.push({ say: `Double ${each * 2} is ${each * 4}.`, piles: join(4) }); if (n === 8) all(`And double again: ${total}.`); s[s.length - 1].say += n === 4 ? ' Double, then double again!' : ''; return { skill: 'timesfour', trick: 'double double', s }; }
  if (n === 3) { s.push({ say: `Double ${each} is ${each * 2}, and one more ${each}.`, piles: [[...piles[0], ...piles[1]], piles[2]] }); all(`${total}`); return { skill: 'timesthree', trick: 'double and one more', s }; }
  if (n === 5 && each <= 20) { s.push({ say: `Ten ${each}s would be ${each * 10}. Five is half of that.`, piles }); all(`Half of ${each * 10} is ${total}.`); return { skill: 'timesfive', trick: 'half of ten times', s }; }
  if (n === 9) { s.push({ say: `Ten ${each}s would be ${each * 10}. Take one ${each} away.`, piles }); all(`${total}`); return { skill: 'timesnine', trick: 'ten times, less one', s }; }
  if (each > 10 && each % 10) { const t = each - each % 10; s.push({ say: `Split each ${each} into ${t} and ${each % 10}.`, piles: [piles.flatMap(p => p.slice(0, t)), piles.flatMap(p => p.slice(t))] }); all(`${n * t} and ${n * (each % 10)} is ${total}.`); return { skill: 'timesbig', trick: 'split it', s }; }
  all(`${total}`); return { skill: 'rows', trick: 'groups', s };
}
function explainTake(a, b) {
  const s = [], A = range(0, a);
  if (b > a) return { skill: 'below', trick: 'below zero', s: [{ say: `${a} take away ${b} goes past zero! ${b - a} below. Thermometers do that when it's very cold.`, piles: [] }] };
  s.push({ say: `${a} blocks`, piles: [A] });
  const to = a % 10;
  if (a > 10 && to && b > to && b < 10) { s.push({ say: `Take ${to} to get down to ${a - to}.`, piles: [A.slice(0, a - to)], gone: A.slice(a - to) }); s.push({ say: `Then ${b - to} more. ${a - b} left.`, piles: [A.slice(0, a - b)], gone: A.slice(a - b) }); return { skill: 'takehop', trick: 'down to ten', s }; }
  if (a - b <= 3 && b > 5) { s.push({ say: `They're close! Count up from ${b} to ${a}. That's ${a - b}.`, piles: [A.slice(0, a - b)], gone: A.slice(a - b) }); return { skill: 'apart', trick: 'count up', s }; }
  s.push({ say: `Take ${b} away. ${a - b} left.`, piles: [A.slice(0, a - b)], gone: A.slice(a - b) }); return { skill: a <= 10 ? 'take10' : 'take', trick: 'take away', s };
}
function explainShare(a, b) {
  const each = Math.floor(a / b), left = a % b, A = range(0, a), s = [{ say: `${a} blocks to share between ${b}`, piles: [A] }];
  s.push({ say: `${each} each` + (left ? `, and ${left} left over.` : '.'), piles: [...range(0, b).map(i => A.slice(i * each, (i + 1) * each)), ...(left ? [A.slice(b * each)] : [])] });
  return { skill: 'share', trick: 'share', s };
}
// find the easy pairs in a longer sum: ones that make tens
function explainSum(list) {
  const total = list.reduce((x, y) => x + y, 0), piles = split(list), s = [{ say: list.join(' + '), piles }];
  let cur = piles.map(p => p.slice());
  for (let g = 0; g < 4; g++) {
    let hit = null; for (let i = 0; i < cur.length && !hit; i++) for (let j = i + 1; j < cur.length; j++) if ((cur[i].length + cur[j].length) % 10 === 0) { hit = [i, j]; break; }
    if (!hit || cur.length < 3) break;
    const [i, j] = hit, x = cur[i].length, y = cur[j].length; cur = cur.map((p, k) => k === i ? [...p, ...cur[j]] : p).filter((_, k) => k !== j); s.push({ say: `Look for friends: ${x} and ${y} make ${x + y}.`, piles: cur });
  }
  if (s.length === 1 && cur.length > 2) { cur = [[...cur[0], ...cur[1]], ...cur.slice(2)]; s.push({ say: `Start with two of them: ${list[0]} and ${list[1]} is ${list[0] + list[1]}.`, piles: cur }); }
  s.push({ say: `${total} altogether.`, piles: [piles.flat()] });
  return { skill: 'many', trick: 'friends first', s };
}
// Some wrong answers come from the same few slips, again and again (teachers have long lists of them). When a guess
// matches one, the answer can talk about that slip: where the ten went, or what times means. Pure, so it's tested alone.
function slip(nums, ops, guess) {
  if (nums.length !== 2 || ops.length !== 1) return null;
  const [a, b] = nums.map(Number), g = Number(guess), op = ops[0];
  if (op === '+') {
    const s = a + b, ones = a % 10 + b % 10, tens = (a - a % 10) + (b - b % 10), two = a >= 10 || b >= 10;
    if (g === s) return null;
    if (two && ones >= 10 && tens && g === Number(`${tens / 10}${ones}`)) return `The ${ones} went right after the ${tens / 10}. But ${ones} is a ten and ${ones - 10}, and that ten joins the other tens.`;
    if (two && ones >= 10 && g === s - 10) return `${a % 10} and ${b % 10} make ${ones}. That's a new ten, and it's easy to lose!`;
    for (const [x, y] of [[a, b], [b, a]]) if (y >= 20 && y % 10 === 0 && x % 10 && g === x + y / 10) return `${y} is ${y / 10} tens, not ${y / 10} ones.`;
    if (s <= 18 && Math.min(a, b) > 1 && g === s - 1) return `When you count on from ${Math.max(a, b)}, the ${Math.max(a, b)} is where you start. The first count is ${Math.max(a, b) + 1}.`;
  }
  if (op === '×' && g === a + b && a * b !== a + b) return `${a} + ${b} is ${a + b}. Times means ${a} groups of ${b}.`;
  if (op === '−' && a >= 10 && b >= 10 && a > b && a % 10 < b % 10 && g === (Math.floor(a / 10) - Math.floor(b / 10)) * 10 + (b % 10 - a % 10)) return `In the ones, ${a % 10} take away ${b % 10} can't be done. So one ten opens up into ones: ${a % 10 + 10} take away ${b % 10}.`;
  return null;
}
// the next numbers in the pattern: 16, 32, 48... or just one more
function pattern({ nums, ops }, v) {
  if (nums.length > 1 && ops.every(o => o === '+') && nums.every(n => n === nums[0]) && nums[0] > 0n) return { step: nums[0], from: v };
  if (nums.length === 2 && ops[0] === '×' && nums[1] > 0n) return { step: nums[1], from: v };
  return { step: 1n, from: v };
}
function solve(text) {
  const p = parse(text); if (!p) return null;
  const r = value(p), { nums, ops } = p;
  if (r.zero) return { text: show(nums, ops), big: null, answer: '', words: 'Nobody can share with zero. There\'s no one to give it to! It\'s the one thing numbers won\'t do', steps: [], skill: null, next: null };
  const v = r.v, n = nums.map(Number), small = nums.every(x => x <= 100n) && v >= -100n;
  let e = { skill: null, trick: null, s: [] };
  if (ops.length && small) {
    const plus = ops.every(o => o === '+');
    const fits = v <= SMALL;
    if (fits && plus && nums.length > 2 && n.every(x => x === n[0])) e = explainGroups(n.length, n[0], '+');
    else if (fits && plus && nums.length === 2) e = explainAdd(n[0], n[1]);
    else if (fits && plus) e = explainSum(n);
    else if (ops.length === 1 && ops[0] === '×' && fits) e = explainGroups(n[0], n[1], '×');
    else if (ops.length === 1 && ops[0] === '−') e = explainTake(n[0], n[1]);
    else if (ops.length === 1 && ops[0] === '÷' && n[1] <= 20) e = explainShare(n[0], n[1]);
  }
  const left = r.rest && r.rest.only ? r.rest.left : null;
  const inexact = r.rest && !r.rest.only;
  return { text: show(nums, ops), big: inexact ? null : v, answer: inexact ? '' : commas(v) + (left ? ' and ' + commas(left) + ' left over' : ''), words: inexact ? 'That one doesn\'t share out evenly. Try sharing by itself first' : words(v) + (left ? ', and ' + words(left) + ' left over' : ''), steps: e.s, skill: e.skill, trick: e.trick, next: inexact ? null : pattern(p, v), nums, ops };
}
export { GOOGOL, MAXDIGITS, SCALES, commas, families, familyName, parse, slip, solve, words };
