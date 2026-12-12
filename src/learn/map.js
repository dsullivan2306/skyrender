// The learning map: what Jasper knows easily, what's growing, and what's still far off, for numbers, words and facts.
// It lives only on this iPad (localStorage) and is never sent anywhere. Dad can look at it on Dad's page (dad.js) and
// share a short summary himself if he wants to. There's nothing for Jasper to see: no scores, no levels, no timers.
//
// How it works (all plain rules, no AI on the iPad):
//   Each idea has a strength from 0 to 1. Getting something right by himself raises it, quickly and easily raises it
//   more, with help a little; missing lowers it a little. A day or more away and then remembering counts for more.
//   Most of what's offered is something he can do: that's how a floor gets solid and how it stays fun. Some is right at
//   the edge of what he knows: more of it when everything's going easily, less when it's getting hard, so he's right
//   about 8 or 9 times in 10. Now and then one is far past him, just to wonder at: nobody's supposed to know, and
//   missing it doesn't count. Two misses in a row and it drops back to the idea underneath.
const KEY = 'skyrender-learn';
const day = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const fresh = () => ({ v: 1, born: day(), n: {}, w: {}, f: {}, turn: 0, asked: [], days: [], run: [] });
let M = null;
const load = () => { if (M) return M; try { const x = JSON.parse(localStorage.getItem(KEY) || 'null'); M = x && x.v === 1 ? { ...fresh(), ...x } : fresh(); } catch { M = fresh(); } return M; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch { /* private browsing: not remembered */ } };
const today = () => { const m = load(), d = day(); if (m.days[m.days.length - 1] !== d) { m.days.push(d); if (m.days.length > 60) m.days.shift(); } };

// ---------- the number ideas, each built on the ones before it ----------
//   needs: the ideas underneath.  dad: what it's called on Dad's page.
const SKILLS = {
  // Adding single numbers is 81 facts (1 + 1 up to 9 + 9), and six rules cover all but four of them: turnarounds,
  // plus 1 and 2, doubles, near doubles, plus 9, and making a ten. The four left (3 + 5, 3 + 6, 3 + 7, 4 + 6, and their
  // turnarounds) are just known, and two of those are ten partners. tests/mathtest.js checks that count.
  ten5: { needs: [], dad: 'Adding up to ten' },
  plus12: { needs: ['ten5'], dad: 'Plus 1 and plus 2: just count up (7 + 2)' },
  turn: { needs: ['ten5'], dad: 'Turnarounds (3 + 8 is 8 + 3)' },
  skip: { needs: ['ten5'], dad: 'Counting by 2s, 5s and 10s' },
  partners: { needs: ['ten5'], dad: 'Ten partners (7 and 3)' },
  double: { needs: ['ten5'], dad: 'Doubles (6 + 6)' },
  teen: { needs: ['ten5'], dad: 'Ten and some more (10 + 6)' },
  take10: { needs: ['ten5'], dad: 'Taking away within ten' },
  near: { needs: ['double'], dad: 'Near doubles (6 + 7)' },
  maketen: { needs: ['partners', 'teen'], dad: 'Making a ten (8 + 5)' },
  nine: { needs: ['maketen'], dad: 'Plus 9: plus 10, take 1 away' },
  tenmore: { needs: ['teen'], dad: '10 more, 10 less (34 + 10)' },
  undo: { needs: ['take10', 'partners'], dad: 'Adding undoes taking away (9 + 4 is 13, so 13 − 4 is 9)' },
  tens: { needs: ['teen'], dad: 'Counting tens (20 + 30)' },
  timesten: { needs: ['teen'], dad: 'Groups of ten' },
  tensones: { needs: ['teen', 'ten5'], dad: 'The tens stay (23 + 4)' },
  hop: { needs: ['maketen', 'tensones'], dad: 'Hopping to the next ten (28 + 5)' },
  bigdouble: { needs: ['double', 'tensones'], dad: 'Big doubles (16 + 16)' },
  twotwo: { needs: ['tens', 'tensones', 'tenmore'], dad: 'Tens with tens, ones with ones (23 + 14)' },
  trade: { needs: ['twotwo', 'maketen'], dad: 'Ten ones make a new ten (27 + 15)' },
  many: { needs: ['maketen'], dad: 'Adding several numbers' },
  missing: { needs: ['partners', 'undo'], dad: 'How many more? (7 and what makes 12)' },
  takehop: { needs: ['take10', 'teen'], dad: 'Taking away past ten (13 − 5)' },
  take: { needs: ['tensones', 'take10'], dad: 'Taking away bigger numbers' },
  apart: { needs: ['missing'], dad: 'How far apart (52 and 49)' },
  rows: { needs: ['double', 'skip'], dad: 'Rows and groups (3 rows of 2)' },
  timesthree: { needs: ['rows', 'double'], dad: 'Three of something' },
  timesfive: { needs: ['rows', 'timesten'], dad: 'Fives' },
  timesfour: { needs: ['bigdouble', 'rows'], dad: 'Double, then double again (4 × 16)' },
  share: { needs: ['rows'], dad: 'Sharing equally' },
  hundreds: { needs: ['trade', 'timesten'], dad: 'Hundreds, tens and ones' },
  timesnine: { needs: ['timesten', 'timesfive'], dad: 'Nines' },
  timesbig: { needs: ['timesfour', 'twotwo'], dad: 'Splitting a big times (7 × 12)' },
  below: { needs: ['take'], dad: 'Below zero' },
};
const START = 0.5, GOOD = 0.75, READY = 0.6;
const rec = (kind, id) => load()[kind][id];
const strength = id => { const r = rec('n', id); return r ? r.s : START; };
// an idea is ready to try once everything underneath it is fairly solid
const ready = id => SKILLS[id].needs.every(k => { const r = rec('n', k); return r && r.s >= READY; }) || !!rec('n', id);
// note what happened. how: 'easy' (right, by himself, quickly), 'right', 'help' (right after a hint or a fix), 'miss'
function note(kind, id, how) {
  const m = load(), d = day(); if (kind === 'n' && !SKILLS[id]) return; today();
  const r = m[kind][id] = m[kind][id] || { s: START, n: 0, d, miss: 0 };
  const away = Math.max(0, d - r.d), up = { easy: r.n ? 0.4 : 0.6, right: 0.22, help: 0.04 }[how];
  if (how === 'miss') { r.s = Math.max(0, r.s - 0.16); r.miss = (r.miss || 0) + 1; }
  else { r.s = Math.min(1, r.s + up * (1 - r.s) * (away ? 1.3 : 1)); r.miss = how === 'help' ? r.miss || 0 : 0; }
  r.n++; r.d = d; if (kind === 'n') { m.run = [...(m.run || []), how === 'miss' ? 0 : 1].slice(-8); }
  // doing something hard easily means the ideas underneath are there too
  if (kind === 'n' && (how === 'easy' || how === 'right')) for (const k of SKILLS[id].needs) lift(k, r.s);
  save();
}
function lift(id, s, depth = 0) { if (depth > 5) return; const m = load(), r = m.n[id] = m.n[id] || { s: START, n: 0, d: day(), miss: 0 }; if (r.s < s) r.s = Math.min(s, r.s + 0.28); for (const k of SKILLS[id].needs) lift(k, s, depth + 1); }

// Which idea to offer next, out of a list. Turns go: mostly easy, some at the edge, one far past it.
const TURNS = ['edge', 'easy', 'edge', 'easy', 'easy', 'reach', 'easy', 'edge', 'easy', 'easy'];
function pick(ids, kind) {
  const m = load(), list = ids.filter(id => SKILLS[id]);
  const old = (a, b) => (rec('n', a)?.d ?? 0) - (rec('n', b)?.d ?? 0) || (rec('n', a)?.n ?? 0) - (rec('n', b)?.n ?? 0);
  // among the easy ones, the newest-learned come first: the ones nothing else he's good at already uses
  const used = id => list.filter(k => SKILLS[k].needs.includes(id) && strength(k) >= GOOD).length;
  const easy = list.filter(id => ready(id) && strength(id) >= GOOD).sort((a, b) => (day() - rec('n', b).d >= 7) - (day() - rec('n', a).d >= 7) || used(a) - used(b) || old(a, b));
  const edge = list.filter(id => (SKILLS[id].needs.length === 0 || ready(id)) && strength(id) < GOOD).sort((a, b) => strength(b) - strength(a) || old(a, b));
  const reach = list.filter(id => !ready(id) && SKILLS[id].needs.length > 0);
  const stuck = edge.find(id => (rec('n', id)?.miss || 0) >= 2);                     // two misses: go to what's underneath
  if (stuck) { const under = SKILLS[stuck].needs.filter(k => list.includes(k)); rec('n', stuck).miss = 0; rec('n', stuck).wait = day() + 2; save(); if (under.length) return { id: under.sort(old)[0], role: 'easy' }; }
  const wait = id => (rec('n', id)?.wait || 0) > day();
  // when it's all going easily, more from the edge, so it's never boring; when it's getting hard, more that's easy
  const run = m.run || [], rate = run.length ? run.reduce((x, y) => x + y, 0) / run.length : 1, t = m.turn++;
  const role = kind || (rate < 0.62 ? 'easy' : rate > 0.9 && t % 4 && TURNS[t % TURNS.length] !== 'reach' ? 'edge' : TURNS[t % TURNS.length]); save();
  const open = edge.filter(id => !wait(id));
  if (role === 'reach' && reach.length) return { id: reach[0], role };
  if (role === 'edge' && open.length) return { id: open[0], role };
  if (easy.length) return { id: easy[0], role: 'easy' };
  if (open.length) return { id: open[0], role: 'edge' };
  return { id: (edge[0] || list[0]), role: 'edge' };
}
// words and facts come back after a while: a day, then three, then a week, then longer as he keeps remembering them
const GAP = r => r.s < 0.6 ? 1 : r.s < 0.75 ? 3 : r.s < 0.88 ? 7 : 21;
const met = (kind, id) => { const m = load(); today(); if (!m[kind][id]) { m[kind][id] = { s: START, n: 0, d: day(), miss: 0 }; save(); } };
const due = (kind, ids) => { const d = day(); return ids.filter(id => { const r = rec(kind, id); return r && d - r.d >= GAP(r); }).sort((a, b) => rec(kind, a).d - rec(kind, b).d); };
const known = kind => Object.keys(load()[kind]);
// the last sums he asked the Number Machine, newest last: what he's curious about shows where his edge is
function asked(text) { const m = load(); today(); if (m.asked[m.asked.length - 1] !== text) { m.asked.push(text); if (m.asked.length > 24) m.asked.shift(); } save(); }
// for Dad's page
function sorted() {
  const out = { easy: [], growing: [], later: [] };
  for (const id in SKILLS) { const r = rec('n', id); if (!r || !r.n) { if (!r || r.s < GOOD) out.later.push(id); else out.easy.push(id); } else (r.s >= GOOD ? out.easy : out.growing).push(id); }
  return out;
}
function forget() { M = fresh(); save(); }
window.__learn = { get map() { return load(); }, note, pick, strength, ready, sorted, SKILLS, set(m) { M = { ...fresh(), ...m }; save(); } };
export { SKILLS, asked, day, due, forget, known, load, met, note, pick, ready, rec, sorted, strength };
