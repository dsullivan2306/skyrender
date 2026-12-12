import { S, say } from '../game/state.js';
import { sfx } from '../audio/audio.js';
import { WORDS } from './words.js';
import { FACTS } from './facts.js';
import { due, met, note, rec } from './map.js';

// Words and facts that come back. Every caption that goes by is checked (hear): a word worth opening gets a dotted line
// under it, and a fact he's just been told is noted, on this iPad only. Later, after a day or more, "I wonder" may ask
// about one (remember). Trying to remember something is what makes it stick, much more than hearing it again.
const find = new Map(); for (const x of WORDS) for (const w of x.w) find.set(w, x);
const RE = new RegExp('\\b(' + [...find.keys()].sort((a, b) => b.length - a.length).join('|') + ')\\b', 'i');
let card = null;
// put a caption on the page, with the first word worth opening made tappable
function dress(label, text) {
  const m0 = RE.exec(text), x0 = m0 && find.get(m0[0].toLowerCase()), m = x0 && (!rec('w', x0.id) || due('w', [x0.id]).length) ? m0 : null;      // a word he's opened rests for a while
  label.textContent = '';
  for (const f of FACTS) if (text.includes(f.hear)) met('f', f.id);
  if (!m) { label.textContent = text; return; }
  const b = document.createElement('button'); b.type = 'button'; b.className = 'word'; b.textContent = m[0]; b.setAttribute('aria-label', m[0] + ': what does it mean?');
  b.addEventListener('click', () => { openWord(x0); dress(label, text); });
  label.append(text.slice(0, m.index), b, text.slice(m.index + m[0].length));
}
function openWord(x) {
  if (!card) {
    card = document.createElement('div'); card.id = 'wordCard'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'A word'); document.body.append(card);
    addEventListener('keydown', e => { if (e.key === 'Escape' && card && !card.hidden) card.hidden = true; });
  }
  met('w', x.id); card.textContent = ''; const el = (tag, cls, t) => { const e = document.createElement(tag); e.className = cls; e.textContent = t; card.append(e); return e; };
  el('p', 'wc-word', x.w[0]);
  const ps = document.createElement('div'); ps.className = 'wc-parts'; for (const [p, m] of x.parts) if (m) { const d = document.createElement('div'); const a = document.createElement('b'), s = document.createElement('span'); a.textContent = p; s.textContent = m; d.append(a, s); ps.append(d); } if (ps.children.length) card.append(ps);
  el('p', 'wc-say', x.say); if (x.cousins) el('p', 'wc-cousin', x.cousins);
  const c = el('button', '', 'Close'); c.type = 'button'; c.addEventListener('click', () => { card.hidden = true; });
  card.hidden = false; sfx.click();
}
// something he met a while ago, as a question with three answers to pick from (or null if nothing's ready yet)
const shuffle = (l, seed) => l.map((x, i) => [x, Math.sin(seed + i * 7.3)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
let turn = 0;
function remember() {
  const ws = due('w', WORDS.map(x => x.id)), fs = due('f', FACTS.map(x => x.id)); turn++;
  if (fs.length && (turn % 2 || !ws.length)) { const f = FACTS.find(x => x.id === fs[0]); return { kind: 'f', id: f.id, q: f.q, clue: 'It starts with "' + f.a.split(' ')[0] + '"...', picks: shuffle([f.a, ...f.no], rec('f', f.id).n + f.id.length), a: f.a, yes: 'You remembered! ' + f.then, no: f.then }; }
  if (ws.length) {
    const x = WORDS.find(y => y.id === ws[0]), others = WORDS.filter(y => y.id !== x.id && y.means !== x.means), k = (rec('w', x.id).n * 5 + x.id.length * 3) % (others.length - 1), [o, p] = [others[k], others[k + 1]];
    return { kind: 'w', id: x.id, q: `I wonder: what does "${x.piece}" mean?`, clue: 'Think of the word ' + x.w[0] + '.', picks: shuffle([x.means, o.means, p.means], x.id.length + rec('w', x.id).n), a: x.means, yes: `Yes! "${x.piece}" means ${x.means}. ${x.say}`, no: `"${x.piece}" means ${x.means}. ${x.say}` };
  }
  return null;
}
// what happened with a question that had answers to pick from
function answered(it, choice, hinted) {
  const right = choice === it.a; if (!(it.role === 'reach' && !right)) note(it.kind, it.id, right ? (hinted ? 'help' : 'right') : 'miss');
  const d = it.kind === 'n' && !right ? Number(choice) - Number(it.a) : 0;      // what a near miss usually means
  const near = d === -10 ? 'One ten too few! ' : d === 10 ? 'One ten too many! ' : d && Math.abs(d) <= 2 ? `Only ${Math.abs(d)} away! ` : '';
  say(right ? it.yes : near + it.no, 9); if (right) sfx.ding(); else sfx.click();
}
window.__words = { WORDS, FACTS, openWord: id => openWord(WORDS.find(x => x.id === id)), dress };
export { answered, dress, remember };
