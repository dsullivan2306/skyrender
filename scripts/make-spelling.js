// Writes src/learn/book.js: the words spelled the way books spell them, for gentle spelling (src/learn/spell.js).
// Two sources: every word in the game's own sentences (the captions, buttons and cards he reads every day), and a list
// of the words children meet first in books (the Dolch sight words and everyday ones below). Left out: his own words in
// src/ideas/list.js (kept exactly as he typed them), the guessed spellings dispatch listens for in src/police/hear.js,
// and code that only looks like text. Run with `npm run spelling` after adding captions; tests/spelltest.js checks
// that book.js is up to date.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIRST = `a about after again all always am an and any are around as ask at ate away be because been before best
better big black blue both bring brown but buy by call came can carry clean cold come could cut did do does done don
down draw drink eat eight every fall far fast find first five fly for found four from full funny gave get give go goes
going good got green grow had has have he help her here him his hold hot how hurt i if in into is it its jump just keep
kind know laugh let light like little live long look made make many may me much must my myself never new no not now of
off old on once one only open or our out over own pick play please pretty pull put ran read red ride right round run
said saw say see seven shall she show sing sit six sleep small so some soon start stop take tell ten thank that the
their them then there these they think this those three to today together too try two under up upon us use very walk
want warm was wash we well went were what when where which white who why will wish with work would write yellow yes you
your apple baby back ball bear bed bell bird birthday boat box boy bread brother cake car cat chair chicken children
christmas coat corn cow day dog doll door duck egg eye farm farmer father feet fire fish floor flower game garden girl
goodbye grass ground hand head hill home horse house kitty leg letter man men milk money morning mother name nest night
paper party picture pig rabbit rain ring robin santa school seed sheep shoe sister snow song squirrel stick street sun
table thing time top toy tree watch water way wind window wood mom dad mommy daddy grandma grandpa friend friends family
teacher class bike bus truck train plane rocket robot helicopter tank police hospital hotel lake mountain road kitten
puppy bunny monkey lion tiger elephant giraffe zebra dinosaur dragon shark whale dolphin snake turtle frog spider bug
ant bee butterfly hawk owl eagle penguin ice cream pizza cookie candy juice breakfast lunch dinner snack sandwich banana
orange grape strawberry carrot soup rice pasta cheese happy sad mad angry scared tired hungry thirsty silly sick nice
mean brave strong quick slow loud quiet soft hard wet dry dirty big huge tiny giant enormous humongous awesome cool
super really very more most less lot lots want wanted need needed love loved like liked play played playing went going
gone come came coming see saw seen look looked looking make made making take took taken give gave given find found
think thought know knew said say says tell told ask asked call called try tried cry cried fly flew flying drive drove
driving swim swam swimming climb climbed fall fell fallen break broke broken fix fixed build built catch caught throw
threw kick kicked hit push pushed pull pulled lift carry carried open opened close closed turn turned move moved stop
stopped start started finish finished win won lose lost hide hid seek find chase chased crash crashed wreck fast faster
fastest slow slower first last next then later soon before after yesterday tomorrow today tonight week weekend monday
tuesday wednesday thursday friday saturday sunday january february march april june july august september october
november december spring summer fall winter zero eleven twelve twenty thirty forty fifty hundred thousand million
problem idea ideas change button screen game games level fun funny joke story book books page word words letter
spell spelling type typed typing fry fries lego legos running`;
const SKIP = new Set('arial helvetica neue karla sans serif rpedal eq op co px'.split(' '));     // font names and labels in code
const code = /[{};=<>#\\|]|=>|\bfunction\b|\bconst\b|\breturn\b/;
function gather() {
  const files = [];
  (function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p); } })(path.join(root, 'src'));
  const words = new Set(FIRST.split(/\s+/).filter(Boolean));
  for (const f of files.sort()) {
    const rel = path.relative(root, f).split(path.sep).join('/');
    if (rel === 'src/ideas/list.js' || rel === 'src/police/hear.js' || rel === 'src/learn/book.js') continue;
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/(["'`])((?:\\.|(?!\1).)*?)\1/g)) {
      const t = m[2].replace(/\$\{[^}]*\}/g, ' ');      // a caption with a number in it
      if (!/[A-Za-z]+ [A-Za-z]+/.test(t) || code.test(t)) continue;      // sentences only, not code
      for (const w of t.toLowerCase().match(/[a-z]+/g) || []) if (w.length >= 2 && !SKIP.has(w) && !/(.)\1\1/.test(w) && /[aeiouy]/.test(w)) words.add(w);
    }
  }
  return [...words].sort();
}
const wrap = list => { const lines = []; let line = ''; for (const w of list) { if ((line + ' ' + w).length > 110) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) lines.push(line); return lines.join('\n'); };
const fileOf = (book, leave) => '// Made by scripts/make-spelling.js (npm run spelling): words spelled the way books spell them (BOOK), and real words\n' +
  '// that only look close to one of them, so they\'re left alone (LEAVE_WORDS). Don\'t edit by hand.\n' +
  'export const BOOK = `\n' + wrap(book) + '\n`;\nexport const LEAVE_WORDS = `\n' + wrap(leave) + '\n`;\n';
// the real words (from the Mac's dictionary, with -s and -ed) the speller would otherwise change into a book word; a very close sound-alike
// (a double letter, i for y) still gets the book spelling
async function leaveWords(book) {
  const { nearest } = await import('../src/learn/spell.js?' + Date.now());
  const inBook = new Set(book), out = [];
  const dict = fs.readFileSync('/usr/share/dict/words', 'utf8').split('\n').filter(w => /^[a-z]{3,12}$/.test(w) && !inBook.has(w));
  for (const w0 of dict) for (const w of [w0, w0 + 's', w0.replace(/y$/, 'ie') + 's', w0 + 'ed']) { if (inBook.has(w)) continue; const n = nearest(w); if (n && n.c > 0.3) out.push(w); }
  return [...new Set(out)].sort();
}
async function main() {
  const book = gather(), file = path.join(root, 'src/learn/book.js');
  fs.writeFileSync(file, fileOf(book, []));
  const leave = await leaveWords(book);
  fs.writeFileSync(file, fileOf(book, leave));
  console.log('book words:', book.length, 'left alone:', leave.length);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
export { gather };
