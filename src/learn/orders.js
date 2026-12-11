// The loading dock's orders: one little story problem for each number idea on the learning map (map.js). Pure: no page,
// no 3D (tests/mathtest.js checks them). make(skill, rnd) gives { say, n, sum }: what the order slip says, how many
// boxes belong on the truck, and the sum behind it (so the Number Machine's tricks can show how, numbers.js).
// To grow the game: add a skill to map.js, then add its order here.
const STORES = ['The farm', 'The hospital', 'The airport', 'The raceway', 'The train station', 'The spaceport', 'The garden shop'];
const plural = n => n + (n === 1 ? ' box' : ' boxes');
const ORDERS = {
  ten5: r => two(r.int(1, 5), r.int(2, 4), r),
  partners: r => { const a = r.int(3, 8); return more(a, 10); },
  double: r => { const a = r.int(3, 9); return two(a, a, r); },
  teen: r => two(10, r.int(2, 9), r),
  take10: r => { const a = r.int(6, 10); return less(a, r.int(2, a - 2)); },
  near: r => { const a = r.int(5, 8); return two(a, a + 1, r); },
  maketen: r => { const a = r.int(7, 9); return two(a, r.int(11 - a + 1, 7), r); },
  nine: r => two(9, r.int(4, 8), r),
  tens: r => two(r.int(2, 5) * 10, r.int(1, 4) * 10, r),
  timesten: r => groups(r.int(3, 8), 10),
  tensones: r => { const t = r.int(2, 6) * 10, o = r.int(1, 5); return two(t + o, r.int(2, 9 - o), r); },
  hop: r => { const o = r.int(6, 9); return two(r.int(2, 6) * 10 + o, r.int(11 - o, 8), r); },
  bigdouble: r => { const a = r.int(11, 24); return two(a, a, r); },
  twotwo: r => { const a = r.int(1, 4), b = r.int(1, 4); return two(r.int(1, 4) * 10 + a, r.int(1, 4) * 10 + b, r); },
  trade: r => { const a = r.int(5, 9); return two(r.int(1, 4) * 10 + a, r.int(1, 3) * 10 + r.int(11 - a, 9), r); },
  many: r => { const a = r.int(4, 9); return many([a, r.int(2, 6), 10 - a], r); },
  missing: r => { const t = r.int(11, 18); return more(r.int(4, 8), t); },
  takehop: r => { const a = r.int(12, 17); return less(a, r.int(a - 9, 9)); },
  take: r => { const a = r.int(24, 48); return less(a, r.int(5, 14)); },
  apart: r => { const a = r.int(26, 60); return more(a - r.int(2, 5), a); },
  rows: r => rows(r.int(2, 4), r.int(2, 5)),
  timesthree: r => groups(3, r.int(3, 12)),
  timesfour: r => groups(4, r.pick([5, 6, 7, 8, 11, 12, 15, 16, 20, 25])),
  timesfive: r => groups(5, r.int(3, 9)),
  timesnine: r => groups(9, r.int(3, 8)),
  timesbig: r => groups(r.int(6, 8), r.int(11, 13)),
  share: r => { const b = r.int(2, 5), e = r.int(2, 6); return share(b * e, b); },
  hundreds: r => { const n = r.int(1, 3) * 100 + r.int(1, 9) * 10 + r.int(1, 9); return { say: `A giant order for the spaceport: ${n} boxes! Ten pallets make a tower of a hundred.`, n, sum: null }; },
};
function two(a, b, r) { const [s, t] = r.stores(2); return { say: `${s} wants ${plural(a)}. ${t} wants ${b}. How many altogether?`, n: a + b, sum: `${a}+${b}` }; }
function many(l, r) { const s = r.stores(3); return { say: `${s[0]} wants ${plural(l[0])}, ${s[1].toLowerCase()} wants ${l[1]}, and ${s[2].toLowerCase()} wants ${l[2]}. How many altogether?`, n: l.reduce((x, y) => x + y), sum: l.join('+') }; }
function more(a, t) { return { say: `The truck holds ${plural(t)}. There are ${a} on it already. How many more will fit?`, n: t - a, sum: `${t}−${a}` }; }
function less(a, b) { return { say: `The hospital ordered ${plural(a)}, but now it needs ${b} fewer. How many should we load?`, n: a - b, sum: `${a}−${b}` }; }
function groups(k, e) { return { say: `${k} stores want ${plural(e)} each. How many altogether?`, n: k * e, sum: `${k}×${e}` }; }
function rows(k, e) { return { say: `There are ${k} rows of boxes, with ${e} in each row. Load them all!`, n: k * e, sum: `${k}×${e}` }; }
function share(t, k) { return { say: `${k} trucks share ${plural(t)} fairly. How many go on ours?`, n: t / k, sum: `${t}÷${k}` }; }
function make(skill, rnd = Math.random) {
  const int = (a, b) => a + Math.floor(rnd() * (Math.max(a, b) - a + 1)), pick = l => l[int(0, l.length - 1)];
  const stores = k => { const l = STORES.slice(), out = []; while (out.length < k) out.push(l.splice(int(0, l.length - 1), 1)[0]); return out; };
  return ORDERS[skill]({ int, pick, stores });
}
export { ORDERS, make };
