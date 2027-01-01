// Gentle spelling (Daniel's idea). When Jasper types, the game never marks a word wrong. It does what good teachers and
// parents do when a child says a word their own way: it says it back the usual way, warmly, and moves on (teachers call
// this recasting). So his own words stay exactly as he typed them, and nearby the game shows them the way books spell
// them, only when something differs.
// How a word is matched: children spell by sound, so the sound-alike differences cost little (one letter for a double,
// i for y, c or k for ck, a left-out or different vowel, a silent e, two letters swapped) and other differences cost a lot. A word is
// only changed when one book word is a clear, close match; when it isn't sure, it leaves the word alone. Words it
// doesn't know stay as they are, and so do real words that only look close to a book word (LEAVE, from the Mac's
// dictionary: "pool" is not "pole"). Nothing about what he types is ever kept or sent. Pure: no page.
import { BOOK, LEAVE_WORDS } from './book.js';

const WORDS = new Set(BOOK.split(/\s+/).filter(Boolean)), LEAVE = new Set(LEAVE_WORDS.split(/\s+/).filter(Boolean));
const BYFIRST = new Map();
for (const w of WORDS) { const k = first(w[0]); if (!BYFIRST.has(k)) BYFIRST.set(k, []); BYFIRST.get(k).push(w); }
function first(c) { return c === 'k' ? 'c' : c; }        // a word that starts with a c sound can start with either
const VOWEL = /[aeiouy]/;
const ALIKE = new Set(['iy', 'yi', 'ck', 'kc', 'sz', 'zs', 'cs', 'sc']);
// what it costs to turn what he typed (a) into a book word (b)
function cost(a, b) {
  const n = a.length, m = b.length, d = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  const add = j => {                    // the book word has a letter he left out
    const c = b[j - 1], prev = b[j - 2], next = b[j];
    if (c === prev || c === next) return 0.2;                  // a double letter
    if (c === 'c' && next === 'k') return 0.3;                 // ck
    if (c === 'h' && /[wgct]/.test(prev || '')) return 0.4;     // wh, gh, ch, th
    if (c === 'e' && j === m) return 0.4;                      // a silent e at the end
    return VOWEL.test(c) ? 0.6 : 1;
  };
  const drop = i => {                   // he typed a letter the book word doesn't have
    const c = a[i - 1];
    if (c === a[i - 2] || c === a[i]) return 0.2;
    return VOWEL.test(c) ? 0.6 : 1;
  };
  for (let i = 1; i <= n; i++) d[i][0] = d[i - 1][0] + drop(i);
  for (let j = 1; j <= m; j++) d[0][j] = d[0][j - 1] + add(j);
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
    const x = a[i - 1], y = b[j - 1];
    d[i][j] = Math.min(d[i - 1][j] + drop(i), d[i][j - 1] + add(j), d[i - 1][j - 1] + (x === y ? 0 : ALIKE.has(x + y) ? 0.3 : VOWEL.test(x) && VOWEL.test(y) ? 0.6 : 1));
    if (i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 0.5);
  }
  return d[n][m];
}
const CLOSE = 0.7, CLEAR = 0.2;
// every consonant he typed has to be in the book word too (or its sound-alike), so "shell" never becomes "she"
const SAME = { c: 'cks', k: 'ckq', s: 'scz', z: 'zs', q: 'qk' };
const keeps = (low, b) => [...low].every(c => VOWEL.test(c) || [...(SAME[c] || c)].some(x => b.includes(x)));
// the candidate book word and how close it is, or null
function nearest(low) {
  let best = null, bc = Infinity, second = Infinity;
  for (const b of BYFIRST.get(first(low[0])) || []) {
    if (Math.abs(b.length - low.length) > 2 || !keeps(low, b)) continue;
    const c = cost(low, b);
    if (c < bc) { second = bc; bc = c; best = b; } else if (c < second) second = c;
  }
  return best && bc <= CLOSE && second - bc >= CLEAR ? { b: best, c: bc } : null;
}
// a word he may have meant: a book word, a real word that only looks close to one (LEAVE), or one of those with an
// ending (cats, fries, jumped, running)
const STEMS = [[/ies$/, 'y'], [/ied$/, 'y'], [/es$/, ''], [/s$/, ''], [/ed$/, ''], [/ed$/, 'e'], [/ing$/, ''], [/ing$/, 'e'], [/(.)\1ing$/, '$1'], [/(.)\1ed$/, '$1'], [/er$/, ''], [/ly$/, '']];
// a short word like run doubles its last letter before -ing, -ed or -er (running), so "runing" isn't a known form
const short = (x, to) => to === '' && x.length <= 4 && /[^aeiou][aeiou][^aeiouwxy]$/.test(x);
const real = x => x.length >= 2 && (WORDS.has(x) || LEAVE.has(x));
// (an ending that puts back a letter, like rune to runing, only counts for book words)
// and a word ending in a silent e drops it before -ing (make, making), so "makeing" isn't a known form either
const known = low => real(low) || STEMS.some(([re, to]) => re.test(low) && (x => (to === '' ? real(x) : WORDS.has(x)) && !(/[^e]eing$/.test(low) && to === '') && !(/(ing|ed|er)$/.test(low) && !/(.)\1(ing|ed|er)$/.test(low) && short(x, to)))(low.replace(re, to)));
function bookWord(w) {
  const low = w.toLowerCase();
  if (low.length < 4 || known(low)) return null;
  const n = nearest(low); if (!n) return null; const best = n.b;
  if (w === w.toUpperCase() && w.length > 1) return best.toUpperCase();
  return w[0] === w[0].toUpperCase() ? best[0].toUpperCase() + best.slice(1) : best;
}
// his words, the way books spell them: parts to show (fix: this word is spelled differently), or null if nothing differs
function recast(text) {
  const parts = [];
  let changed = 0;
  for (const bit of String(text || '').split(/([A-Za-z]+)/)) {
    if (!bit) continue;
    const b = /^[A-Za-z]+$/.test(bit) ? bookWord(bit) : null;
    if (b) { parts.push({ t: b, fix: true }); changed++; } else parts.push({ t: bit, fix: false });
  }
  return changed ? { parts, text: parts.map(p => p.t).join('') } : null;
}
const booked = text => { const r = recast(text); return r ? r.text : String(text || ''); };
export { recast, booked, bookWord, nearest, cost };
