import { SKILLS, forget, known, load, rec, sorted } from './map.js';
import { WORDS } from './words.js';

// Dad's page: what the learning map says, in plain words, with a few things to try together in the car. It opens from
// the bottom of Jasper's ideas by holding the button down, so it isn't something he bumps into. Nothing here is ever
// sent by itself: Share (the iPad's own share sheet) only happens when Dad taps it, and it goes only where he sends it.
const CAR = {
  ten5: 'What\'s 4 and 5? How do you know?', plus12: 'What\'s 37 plus 2? 99 plus 1? Can you just count up?', turn: 'Which is easier, 2 + 9 or 9 + 2? Are they the same?', skip: 'Count by 2s to 20. Now by 5s. Now by 10s. Which is fastest?', tenmore: 'What\'s 10 more than 34? 10 less than 34? Which part changes?', undo: 'If 9 and 4 make 13, what\'s 13 take away 4?', partners: 'I\'ll say a number, you say its ten partner: 7! 4! 9!', double: 'Doubles: 6 and 6? 8 and 8? What\'s the biggest double you know?', teen: '10 and 6? 10 and 9? Why are those so easy?', near: 'If 7 and 7 is 14, what\'s 7 and 8?', maketen: 'What\'s 8 and 5? Could you borrow 2 to make a ten?', nine: 'What\'s 9 and 6? Is there a trick for nines?', tens: 'What\'s 30 and 40? How about 300 and 400?', timesten: 'What\'s 6 tens? What\'s 10 sixes? Why are they the same?', tensones: 'What\'s 42 and 5? Which part doesn\'t change?', hop: 'What\'s 28 and 5? How far is it to 30?', bigdouble: 'What\'s 15 and 15? 16 and 16? 25 and 25?', twotwo: 'What\'s 23 and 14? Tens first, or ones first?', trade: 'What\'s 27 and 15? What happened to the ones?', many: 'What\'s 7 and 5 and 3? Which two did you add first?', missing: 'I have 7. I need 12. How many more?', take10: 'You have 9 and eat 4. How many left?', takehop: 'What\'s 13 take away 5? Can you stop at 10 on the way?', take: 'What\'s 32 take away 10? Take away 9?', apart: 'How far is it from 49 to 52?', rows: 'An egg carton has 2 rows of 6. How many? What if you turn it sideways?', timesthree: 'What\'s 3 sevens? Double it and one more.', timesfive: 'Count by fives on your fingers. What\'s 7 fives?', timesfour: 'What\'s 4 sixteens? Double, then double again.', share: 'Share 12 grapes between 3 people. What about 13?', hundreds: 'What\'s one more than 199? Ten more than 195?', timesnine: 'What\'s 9 sixes? What\'s 10 sixes?', timesbig: 'What\'s 7 twelves? Can you split the 12?', below: 'It\'s 3 degrees and gets 5 colder. Now what?',
};
const dateOf = d => new Date(d * 86400000).toISOString().slice(0, 10);
const list = ids => ids.map(id => SKILLS[id].dad).join(', ');
function carPrompts() {
  const s = sorted(), out = [], grow = s.growing.filter(id => rec('n', id)).sort((a, b) => rec('n', b).d - rec('n', a).d);
  for (const id of [...grow.slice(0, 2), ...s.easy.slice(-1)]) if (CAR[id] && out.length < 2) out.push(CAR[id]);
  if (!out.length) out.push(CAR.maketen, CAR.double);
  const w = known('w').map(id => WORDS.find(x => x.id === id)).filter(Boolean).pop(); out.push(w ? `What does "${w.piece}" mean in ${w.w[0]}? Can you think of another word with it?` : 'What\'s the biggest number you can think of? What comes after it?');
  return out;
}
// a short summary: small enough to paste anywhere
function summary() {
  const m = load(), s = sorted(), pc = r => Math.round(r.s * 100), seen = m.days.slice(-7);
  const num = ids => ids.filter(id => rec('n', id) && rec('n', id).n).map(id => id + ' ' + pc(rec('n', id)) + ' (' + rec('n', id).n + (rec('n', id).miss ? ', missed ' + rec('n', id).miss : '') + ')').join('; ') || 'none yet';
  const other = kind => known(kind).filter(id => rec(kind, id).n).map(id => id + ' ' + pc(rec(kind, id))).join('; ') || 'none yet';
  return ['Skyrender notes' + (seen.length ? ', ' + dateOf(seen[seen.length - 1]) : ''), 'Days played lately: ' + m.days.slice(-14).length, 'Numbers, easy: ' + num(s.easy), 'Numbers, growing: ' + num(s.growing), 'Asked the Number Machine: ' + (m.asked.slice(-12).join('  ') || 'nothing yet'), 'Words opened: ' + (known('w').join(', ') || 'none yet') + '. Remembered: ' + other('w'), 'Facts asked about: ' + other('f')].join('\n');
}
let panel = null;
function openDad() {
  if (!panel) { panel = document.createElement('div'); panel.id = 'dadPage'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Dad\'s page'); document.body.append(panel); addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) panel.hidden = true; }); }
  const m = load(), s = sorted(), el = (tag, cls, t) => { const e = document.createElement(tag); if (cls) e.className = cls; e.textContent = t; panel.append(e); return e; };
  panel.textContent = ''; panel.hidden = false; panel.scrollTop = 0;
  el('p', 'ideas-title', 'Dad\'s page');
  const played = Object.values(m.n).some(r => r.n > 0), part = (h, t) => { el('p', 'ideas-head', h); el('p', 'dad-text', t); };
  if (!played) el('p', 'dad-text', 'Nothing yet. This fills in as Jasper uses the loading dock (in Truck), Guess first on the Number Machine, and the answers under I wonder.');
  else { part('Comes easily', list(s.easy) || 'Still finding out'); part('Growing right now', list(s.growing) || 'Still finding out'); part('Later', s.later.length + ' ideas that build on these'); }
  if (m.asked.length) part('What he\'s been asking the Number Machine', m.asked.slice(-8).map(x => x.replace(/([+−×÷])/g, ' $1 ')).join(',   '));
  if (known('w').length) part('Words he\'s opened', known('w').map(id => WORDS.find(x => x.id === id)?.w[0]).filter(Boolean).join(', '));
  el('p', 'ideas-head', 'Try in the car'); const ul = document.createElement('ul'); ul.className = 'dad-car'; for (const c of carPrompts()) { const li = document.createElement('li'); li.textContent = c; ul.append(li); } panel.append(ul);
  el('p', 'dad-text', 'However he answers, the best next question is "How did you figure that out?"');
  el('p', 'ideas-head', 'Grow the game'); el('p', 'dad-text', 'Once a week or so, share these notes with yourself, and paste them to Claude. Everything stays on this iPad unless you tap Share.');
  const note = el('p', 'ideas-note', ''), row = document.createElement('div'); row.className = 'ideas-actions place-acts'; panel.append(row);
  const b = (t, f, cls) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = t; if (cls) x.className = cls; x.addEventListener('click', () => f(x)); row.append(x); };
  let sure = false;
  b('Start fresh', x => { if (!sure) { sure = true; x.textContent = 'Really forget everything?'; return; } forget(); openDad(); });
  b('Share notes', async () => { const text = summary(); try { if (navigator.share) { await navigator.share({ title: 'Skyrender notes', text }); note.textContent = ''; } else { await navigator.clipboard.writeText(text); note.textContent = 'Copied. Paste it anywhere.'; } } catch (e) { if (e && e.name === 'AbortError') return; note.textContent = text; } }, 'ideas-send');
  b('Close', () => { panel.hidden = true; });
}
// the button at the bottom of Jasper's ideas: hold it for a second and a half
function addDadButton(into) {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'dad-btn'; b.textContent = 'Dad: hold here'; let h = null;
  const start = () => { h = setTimeout(() => { h = null; openDad(); }, 1500); }, stop = () => { if (h) clearTimeout(h); h = null; };
  b.addEventListener('pointerdown', start); for (const e of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(e, stop); b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('keydown', e => { if (e.key === 'Enter') openDad(); });
  into.prepend(b);
}
window.__dad = { open: openDad, summary };
export { addDadButton };
