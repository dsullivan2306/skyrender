import { sfx } from '../audio/audio.js';
import { MAXDIGITS, SCALES, commas, families, familyName, slip, solve, words } from './numbers.js';
import { asked, note } from './map.js';

// The Number Machine: a calculator that shows how. He asks, it answers right away (like Dad's calculator), and blocks
// slide around to show a quick way to see it. Pressing = again keeps the pattern going (16, 32, 48, 64...), "What comes
// next?" never runs out, and "Big numbers" goes up past a googol to the idea that there's no biggest one. "Guess first"
// is there only if he wants it. Page only, no 3D; everything is drawn by the main loop calling runMachine.
let root = null, ui = {}, open = false, btn = null;
const st = { text: '', done: null, last: null, guess: null, guessOn: false, at: 0, asked: 0, big: -1, tip: 0 };
const anim = { steps: [], i: 0, t: 0, pos: new Map(), goal: new Map(), color: new Map(), labels: [], gone: new Set(), mode: 'none', n: null };
const TIPS = ['Type anything! Try 16 + 16, then keep pressing =', 'Add up everyone\'s ages. How old is your whole family?', 'What\'s 5 − 8? Can you go below zero?', 'Try a number times itself, like 9 × 9', 'Try 13 ÷ 2. What happens to the one left over?', 'Type the biggest number you can think of. Then press +1'];
// how long it would take to count there, one number every second, day and night: all worked out for real
const BIGS = [
  [100n, 'Counting to a hundred, one every second, takes less than two minutes.'],
  [1000n, 'Counting to a thousand takes about 17 minutes.'],
  [1000000n, 'Counting to a million, day and night, takes almost 12 days!'],
  [1000000000n, 'Counting to a billion takes almost 32 years.'],
  [1000000000000n, 'Counting to a trillion takes almost 32 thousand years. Nobody will ever finish!'],
  [10n ** 18n, 'A quintillion. It\'s getting hard to imagine, but it\'s still just a number.'],
  [10n ** 33n, 'A decillion: a 1 with 33 zeros. Count the zeros in threes!'],
  [10n ** 63n, 'A vigintillion: a 1 with 63 zeros.'],
  [10n ** 100n, 'A googol: a 1 with 100 zeros. That\'s more than all the tiny atoms in everything we can see!'],
  [10n ** 100n + 1n, 'And a googol and one. There\'s no biggest number. Whatever anybody says, you can always add one!'],
];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const button = (label, cls, f, aria) => { const b = el('button', cls, label); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); b.addEventListener('click', () => { f(); }); return b; };

function build() {
  root = el('div'); root.id = 'nums'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Number Machine');
  const left = el('div', 'nm-left'), right = el('div', 'nm-right'); root.append(left, right);
  ui.expr = el('div', 'nm-expr'); ui.ans = el('div', 'nm-ans'); ui.words = el('div', 'nm-words'); ui.ans.setAttribute('aria-live', 'polite');
  const scr = el('div', 'nm-screen'); scr.append(ui.expr, ui.ans, ui.words); left.append(scr);
  const pad = el('div', 'nm-pad'); left.append(pad);
  for (const k of ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', 'C', '⌫', '+']) pad.append(button(k, /\d/.test(k) ? 'nm-key' : 'nm-key op', () => key(k), { '÷': 'share', '×': 'times', '−': 'take away', '+': 'plus', C: 'clear', '⌫': 'rub out' }[k]));
  ui.eq = button('=', 'nm-key nm-eq', () => key('='), 'equals'); pad.append(ui.eq);
  ui.canvas = el('canvas', 'nm-pic'); ui.say = el('ol', 'nm-say'); ui.say.setAttribute('aria-live', 'polite'); right.append(ui.canvas, ui.say);
  const acts = el('div', 'nm-acts'); right.append(acts);
  ui.next = button('What comes next?', 'nm-act', next); ui.again = button('Show me again', 'nm-act', () => play(anim.steps)); ui.big = button('Big numbers', 'nm-act', big);
  ui.guess = button('Guess first', 'nm-act', () => { st.guessOn = !st.guessOn; ui.guess.setAttribute('aria-pressed', String(st.guessOn)); if (!st.guessOn) st.guess = null; draw(); }); ui.guess.setAttribute('aria-pressed', 'false');
  acts.append(ui.next, ui.big, ui.guess, ui.again, button('Close', 'nm-act', () => show(false)));
  document.body.append(root);
  addEventListener('keydown', e => {                  // a keyboard works too, and doesn't change modes while this is open
    if (!open || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    const k = { '*': '×', x: '×', '/': '÷', '-': '−', Enter: '=', Backspace: '⌫', Escape: 'close', c: 'C' }[e.key] || e.key;
    if (k === 'close') { show(false); } else if (/^[0-9]$/.test(k) || '+−×÷=⌫C'.includes(k)) { if (e.key === 'Enter' && e.target.tagName === 'BUTTON' && e.target !== document.activeElement) return; key(k); } else return;
    e.preventDefault(); e.stopPropagation();
  }, true);
}
function show(v) {
  if (!root) build(); open = v; root.hidden = !v; btn.setAttribute('aria-expanded', String(v)); document.body.classList.toggle('in-nums', v);
  if (v) { if (!st.text && !st.done) { st.tip++; reset(); } size(); draw(); } else btn.blur();
}
const OPS = '+−×÷';
function reset() { st.text = ''; st.done = null; st.guess = null; st.big = -1; anim.steps = []; anim.mode = 'none'; anim.pos.clear(); ui.say.textContent = ''; ui.say.append(el('li', 'nm-tip', TIPS[(st.tip - 1 + TIPS.length) % TIPS.length])); draw(); }
function key(k) {
  sfx.switchOn(k === '=');
  if (st.guess !== null) return guessKey(k);
  if (k === 'C') { st.tip++; reset(); return; }
  if (k === '⌫') { if (st.done) reset(); else st.text = st.text.slice(0, -1); draw(); return; }
  if (k === '=') { equals(); return; }
  if (OPS.includes(k)) {
    if (st.done) { if (st.done.big === null || st.done.big < 0n || String(st.done.big).length > MAXDIGITS) return; st.text = String(st.done.big); st.done = null; }
    if (!st.text) return;
    st.text = OPS.includes(st.text.slice(-1)) ? st.text.slice(0, -1) + k : st.text + k;
  } else {
    if (st.done) { st.done = null; st.text = ''; st.big = -1; }
    const cur = st.text.split(/[+−×÷]/).pop(); if (cur.length >= MAXDIGITS || st.text.length > 90) return;
    st.text = cur === '0' ? st.text.slice(0, -1) + k : st.text + k;
  }
  draw();
}
function equals() {
  if (st.done) {                                     // = again: keep going the same way, like a real calculator
    const l = st.last; if (!l || st.done.big === null || st.done.big < 0n) return;
    st.text = String(st.done.big) + l.op + l.n; st.done = null; st.chain = (st.chain || 1) + 1;
  } else st.chain = 1;
  while (OPS.includes(st.text.slice(-1)) && st.text) st.text = st.text.slice(0, -1);
  if (!st.text) return;
  const q = solve(st.text); if (!q) return;
  if (st.guessOn && q.steps.length && st.chain === 1) { st.guess = ''; st.asked = performance.now(); st.q = q; ui.say.textContent = ''; ui.say.append(el('li', 'nm-tip', 'What\'s your guess? Type it, then press =')); anim.mode = 'none'; draw(); return; }
  finish(q);
}
function finish(q, first) {
  st.done = q; st.q = q;
  if (q.ops && q.ops.length) st.last = { op: q.ops[q.ops.length - 1], n: String(q.nums[q.nums.length - 1]) };
  if (st.chain > 1 && st.last.op === '+' && q.next) q.next.step = BigInt(st.last.n);      // = again and again makes a pattern
  if (q.ops && q.ops.length) asked(q.text.replace(/ /g, ''));
  if (q.big !== null && q.big > 100n) picture(q.big); else play(q.steps.length ? q.steps : q.big !== null && q.big >= 0n ? [{ say: q.big === 0n ? 'Zero. Nothing at all!' : words(q.big), piles: [Array.from({ length: Number(q.big) }, (_, i) => i)] }] : [], first);
  sfx.ding(); draw();
}
function guessKey(k) {
  if (k === 'C') { st.guess = null; reset(); return; }
  if (k === '⌫') st.guess = st.guess.slice(0, -1);
  else if (/\d/.test(k)) { if (st.guess.length < 6) st.guess += k; }
  else if (k === '=' && st.guess) {
    const g = Number(st.guess), q = st.q, a = Number(q.big), off = Math.abs(g - a), quick = performance.now() - st.asked < 9000; st.guess = null;
    if (q.skill) note('n', q.skill, off === 0 ? (quick ? 'easy' : 'right') : off <= 2 ? 'help' : 'miss');
    const why = off ? slip(q.nums, q.ops, g) : null;                   // a slip everyone makes: say what probably happened
    finish(q, off === 0 ? `Yes! You said ${commas(g)}. How did you see it? Here's one way:` : why ? `You said ${commas(g)}. It's ${commas(a)}. ${why} Here's one way to see it:` : off <= Math.max(2, a * 0.1) ? `You said ${commas(g)}. So close, only ${off} away! Here's one way to see it:` : `You said ${commas(g)}. It's ${commas(a)}. Here's one way to see it:`); return;
  }
  draw();
}
// the next number in the pattern, or one more
function next() {
  const q = st.done; if (!q || q.big === null) { if (!st.text || OPS.includes(st.text.slice(-1))) { st.text = '1'; } equals(); return; }
  const step = q.next ? q.next.step : 1n, list = [q.big, q.big + step, q.big + 2n * step, q.big + 3n * step];
  const n = q.big + step, short = list.every(x => String(x).length <= 9);
  st.text = commas(n); st.done = { text: step === 1n ? 'one more' : commas(step) + ' more', big: n, answer: commas(n), words: words(n), steps: [], next: { step }, nums: [n], ops: [] };
  st.last = { op: '+', n: String(step) };
  if (n > 100n) picture(n); else play([{ say: step === 1n ? `After ${commas(q.big)} comes ${commas(n)}` : `Each one is ${commas(step)} more`, piles: [Array.from({ length: Number(n) }, (_, i) => i)] }]);
  if (short) ui.say.append(el('li', 'nm-tip', list.map(commas).join(',  ') + ' ... '));
  sfx.click(); draw();
}
function big() {
  st.big = (st.big + 1) % BIGS.length; const [n, line] = BIGS[st.big];
  st.text = String(n); st.done = { text: '', big: n, answer: commas(n), words: n === 10n ** 100n + 1n ? 'one googol and one' : words(n), steps: [], next: { step: 1n }, nums: [n], ops: [] }; st.last = { op: '+', n: '1' }; st.guess = null;
  picture(n); ui.say.textContent = ''; ui.say.append(el('li', '', line)); sfx.surprise(); draw();
}

// ---------- what's on the screen ----------
function draw() {
  if (!root) return;
  const q = st.done, typing = st.text.replace(/\d+/g, d => commas(d)).replace(/([+−×÷])/g, ' $1 ');
  ui.expr.textContent = st.guess !== null ? st.q.text + ' =' : q && q.ops && q.ops.length ? q.text + ' =' : q && q.text.endsWith('more') ? q.text : '';
  const a = st.guess !== null ? (st.guess || '?') : q ? q.answer : typing || '0'; ui.ans.textContent = a;
  ui.ans.style.fontSize = a.length > 60 ? '.82rem' : a.length > 30 ? '1.05rem' : a.length > 16 ? '1.4rem' : a.length > 10 ? '1.9rem' : '';
  ui.words.textContent = st.guess !== null ? 'your guess' : q ? q.words : '';
  ui.again.hidden = !(q && q.steps && q.steps.length); ui.next.textContent = q && q.next && q.next.step !== 1n ? 'What comes next?' : 'One more'; 
}
function size() { const r = ui.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; ui.canvas.width = Math.round(r.width * d); ui.canvas.height = Math.round(r.height * d); ui.w = r.width; ui.h = r.height; ui.d = d; anim.dirty = true; }
addEventListener('resize', () => { if (open) size(); });
const PAINT = ['#7a2430', '#3f6e9a', '#c9903a', '#5d8a43', '#8a6a9a', '#4f8a86', '#b0603a', '#6b7a45'];
// Where every block goes in one step. Piles stand in columns of ten, so tens are always easy to see.
function layout(step) {
  const out = new Map(), labels = []; let W = 0, H = 0;
  if (step.shape === 'rows' || step.shape === 'cols') {
    step.piles.forEach((p, i) => p.forEach((id, k) => { const a = k * 1.1, c = i * 1.3; out.set(id, step.shape === 'rows' ? [a, c] : [c, a]); W = Math.max(W, (step.shape === 'rows' ? a : c) + 1); H = Math.max(H, (step.shape === 'rows' ? c : a) + 1); }));
    step.piles.forEach((p, i) => labels.push(step.shape === 'rows' ? { t: p.length, x: W + 0.7, y: i * 1.3 + 0.5 } : { t: p.length, x: i * 1.3 + 0.5, y: H + 0.8 })); if (step.shape === 'rows') W += 1.4; else H += 1.4;
    return { out, labels, W, H };
  }
  const piles = step.piles.filter(p => p.length), wide = p => Math.ceil(p.length / 10) * 1.08, total = piles.reduce((s, p) => s + wide(p) + 1.1, -1.1), rows = total > 22 && piles.length > 2 ? 2 : 1, per = Math.ceil(piles.length / rows);
  for (let r = 0; r < rows; r++) {
    let x = 0; const row = piles.slice(r * per, (r + 1) * per), tall = Math.max(1, ...row.map(p => Math.min(10, p.length))), y0 = H + (r ? 1.2 : 0);
    for (const p of row) { p.forEach((id, k) => out.set(id, [x + Math.floor(k / 10) * 1.08, y0 + (tall - 1 - (k % 10)) * 1.08])); labels.push({ t: p.length, x: x + wide(p) / 2, y: y0 + tall * 1.08 + 0.75 }); x += wide(p) + 1.1; }
    W = Math.max(W, x - 1.1); H = y0 + tall * 1.08 + 1.5;
  }
  return { out, labels, W, H };
}
function play(steps, first) {
  anim.steps = steps; anim.i = -1; anim.t = 0; anim.pos.clear(); anim.gone.clear(); anim.mode = steps.length ? 'blocks' : 'none'; anim.first = first || null; anim.dirty = true;
  ui.say.textContent = ''; if (first) ui.say.append(el('li', 'nm-first', first));
  anim.color.clear(); if (steps[0]) steps[0].piles.forEach((p, i) => p.forEach(id => anim.color.set(id, PAINT[i % PAINT.length])));
  if (steps.length) goTo(0);
}
function goTo(i) {
  const s = anim.steps[i]; anim.i = i; anim.t = 0; anim.dirty = true;
  for (const li of ui.say.children) li.classList.remove('now');
  if (s.say) ui.say.append(el('li', 'now', s.say));
  const L = layout(s); anim.labels = L.labels; anim.W = L.W; anim.H = L.H; anim.goal = L.out; for (const id of s.gone || []) anim.gone.add(id);
  for (const [id, p] of L.out) if (!anim.pos.has(id)) anim.pos.set(id, [p[0], p[1] - (i ? 0 : 2)]);
}
function picture(n) { anim.mode = 'place'; anim.n = n; anim.steps = []; anim.dirty = true; ui.say.textContent = ''; }
const PACE = 2.1;
function runMachine(dt) {
  if (!btn) { const row = document.querySelector('.voice-row'); if (!row) return; btn = button('Numbers', null, () => show(!open)); btn.id = 'numbers'; btn.setAttribute('aria-haspopup', 'dialog'); document.getElementById('wonder').after(btn); }
  if (!open) return;
  if (anim.mode === 'blocks') {
    anim.t += dt;
    if (anim.t > PACE && anim.i < anim.steps.length - 1) goTo(anim.i + 1);
    let moving = anim.t < 0.2; const k = Math.min(1, dt * 6);
    for (const [id, g] of anim.goal) { const p = anim.pos.get(id), dx = g[0] - p[0], dy = g[1] - p[1]; if (Math.abs(dx) + Math.abs(dy) > 0.004) { p[0] += dx * k; p[1] += dy * k; moving = true; } }
    const F = fit(); for (const c of ['u', 'x', 'y']) { const v = F[c]; if (anim['f' + c] === undefined || anim.i <= 0) anim['f' + c] = v; else if (Math.abs(v - anim['f' + c]) > 0.01) { anim['f' + c] += (v - anim['f' + c]) * k; moving = true; } }
    if (moving) anim.dirty = true;
  }
  if (anim.dirty) { anim.dirty = false; paint(); }
}
const fit = () => { const u = Math.min((ui.w - 24) / Math.max(anim.W || 1, 4), (ui.h - 14) / Math.max(anim.H || 1, 4), 26); return { u, x: (ui.w - (anim.W || 0) * u) / 2, y: Math.max(8, (ui.h - (anim.H || 0) * u) / 2) }; };
function paint() {
  const g = ui.canvas.getContext('2d'), ink = getComputedStyle(root).color; if (!ui.w) return; g.setTransform(ui.d, 0, 0, ui.d, 0, 0); g.clearRect(0, 0, ui.w, ui.h);
  const font = (s, b = 600) => { g.font = `${b} ${s}px "Karla", "Helvetica Neue", Arial, sans-serif`; }; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (anim.mode === 'blocks') {
    const u = anim.fu, X = anim.fx, Y = anim.fy, s = u * 0.94;
    const block = (id, p, ghost) => { g.globalAlpha = ghost ? 0.16 : 1; g.fillStyle = anim.color.get(id) || PAINT[0]; g.beginPath(); if (g.roundRect) g.roundRect(X + p[0] * u, Y + p[1] * u, s, s, u * 0.18); else g.rect(X + p[0] * u, Y + p[1] * u, s, s); g.fill(); g.globalAlpha = 1; };
    for (const id of anim.gone) if (anim.pos.has(id) && !anim.goal.has(id)) block(id, anim.pos.get(id), true);
    for (const id of anim.goal.keys()) block(id, anim.pos.get(id));
    g.fillStyle = ink; font(Math.max(12, Math.min(20, u * 0.85))); for (const l of anim.labels) g.fillText(String(l.t), X + l.x * u, Y + l.y * u);
  } else if (anim.mode === 'place') placeValue(g, ink, font);
}
// bigger numbers: hundreds as big squares, tens as rods, ones as blocks; and past that, families of three digits
function placeValue(g, ink, font) {
  const n = anim.n, w = ui.w, h = ui.h;
  if (n < 1000n) {
    const N = Number(n), hs = Math.floor(N / 100), ts = Math.floor(N / 10) % 10, os = N % 10, u = Math.min((w - 30) / ((hs ? Math.min(hs, 3) * 11 : 0) + ts * 1.3 + (os ? 2.5 : 0) + 2), (h - 46) / Math.max(hs > 6 ? 33 : hs > 3 ? 22 : 11, 11)); let x = 14; const top = 10;
    const grid = (x0, y0, cols, rows, c) => { g.fillStyle = c; for (let a = 0; a < cols; a++) for (let b = 0; b < rows; b++) g.fillRect(x0 + a * u, y0 + b * u, u * 0.86, u * 0.86); };
    for (let i = 0; i < hs; i++) grid(x + (i % 3) * 11 * u, top + Math.floor(i / 3) * 11 * u, 10, 10, PAINT[0]); if (hs) x += Math.min(hs, 3) * 11 * u;
    for (let i = 0; i < ts; i++) grid(x + i * 1.3 * u, top, 1, 10, PAINT[1]); x += ts * 1.3 * u + u * 0.6;
    for (let i = 0; i < os; i++) grid(x, top + i * u, 1, 1, PAINT[2]);
    g.fillStyle = ink; font(15); g.fillText([hs && hs + (hs > 1 ? ' hundreds' : ' hundred'), ts && ts + (ts > 1 ? ' tens' : ' ten'), os && os + (os > 1 ? ' ones' : ' one')].filter(Boolean).join(',  '), w / 2, h - 16);
    return;
  }
  const f = families(n), m = f.length, cols = m <= 4 ? m : m <= 9 ? 3 : m <= 22 ? 4 : 6, rows = Math.ceil(m / cols), cw = Math.min(130, (w - 12) / cols), ch = Math.min(96, (h - 34) / rows), x0 = (w - cw * cols) / 2, y0 = (h - 24 - ch * rows) / 2, pad = cols * rows - m;
  f.forEach((v, k) => {
    const i = k + (m > 4 ? pad : 0), x = x0 + (i % cols) * cw, y = y0 + Math.floor(i / cols) * ch, fam = m - 1 - k, t = String(v).padStart(k ? 3 : 1, '0');
    g.fillStyle = PAINT[fam % PAINT.length]; g.globalAlpha = 0.13; g.beginPath(); if (g.roundRect) g.roundRect(x + 3, y + 2, cw - 6, ch - 5, 9); else g.rect(x + 3, y + 2, cw - 6, ch - 5); g.fill(); g.globalAlpha = 1;
    g.fillStyle = ink; font(Math.min(28, ch * 0.42, cw * 0.3)); g.fillText(t, x + cw / 2, y + ch * (ch > 40 ? 0.4 : 0.5)); if (ch > 40 && m <= SCALES.length) { font(Math.min(13, cw * 0.13), 400); g.fillText(familyName(fam), x + cw / 2, y + ch * 0.76); }
  });
  g.fillStyle = ink; font(13, 400); g.fillText('Every family has three digits: hundreds, tens, ones', w / 2, h - 12);
}
window.__nums = { st, anim, key, show, get open() { return open; } };
export { runMachine };
