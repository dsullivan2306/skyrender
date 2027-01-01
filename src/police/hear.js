// Jasper's change: "I'm going to tipe the problem". Dispatch reads what he types the way a real call taker listens:
// what is the problem, and where is it? Words are often spelled the way they sound, so a longer word still counts when
// it's one letter off or has two letters swapped ("kiten", "hotle"), and a few short ones are listed as they're often
// spelled ("tier", "fier"). Short words have to match exactly, so "like" never turns into "lake", and so do words
// marked = ("tired" is not "tires", and "tires" is not "fires"). Pure: no page, no three.js, so it can be checked alone.
const CALL = {
  ducks: ['duck', 'ducks', 'duckling', 'ducklings', 'quack', 'duk', 'duks'],
  kitten: ['kitten', 'kittens', 'kitty', 'kittie', 'cat', 'cats'],
  flat: ['flat', 'tire', '=tires', 'tier', 'tyre', 'wheel'],
  puppy: ['puppy', 'puppies', 'pup', 'dog', 'dogs', 'doggy', 'doggie'],
};
const PLACE = {
  hotel: ['hotel'],
  hospital: ['hospital'],
  lake: ['lake', 'soubien', 'pond', 'beach', 'boat', 'water'],
  mountain: ['mountain', 'trail', 'lookout', 'hill'],
  road: ['road', 'street', 'highway', 'roads'],
};
const KIND = {
  fire: ['fire', 'fier', '=fires', 'smoke', 'smoking', 'burning', 'flames'],
  hurt: ['hurt', 'hert', 'sick', 'ouch', 'bleeding', 'broke', 'broken', 'injured', 'fell'],
  stuck: ['stuck', 'trapped'],
  took: ['stole', 'steal', 'stealing', 'stolen', 'robber', 'robbers', 'robbing', 'thief', 'bandit'],
  crash: ['crash', 'crashed', 'wreck', 'accident'],
  noise: ['loud', 'noise', 'noisy', 'yelling'],
  lost: ['lost', 'missing'],
};
// how many single changes (add, drop, change a letter, or swap two side by side) turn a into b
function steps(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}
const like = (w, k) => k[0] === '=' ? w === k.slice(1) : w === k || (k.length >= 5 && w.length >= 4 && steps(w, k) <= 1) || (k.length >= 7 && w.startsWith(k.slice(0, 5)));
function first(words, table) {
  for (const w of words) for (const [id, keys] of Object.entries(table)) if (keys.some(k => like(w, k))) return id;
  return null;
}
// what he typed, tidied: one line, at most 60 letters
const tidy = text => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
function hear(text) {
  const said = tidy(text), words = said.toLowerCase().replace(/[^a-z ]/g, ' ').split(' ').filter(Boolean);
  let kind = first(words, KIND);
  if (!kind && /\bbad (guy|guys|man|men)\b/.test(words.join(' '))) kind = 'took';
  return { said, call: first(words, CALL), place: first(words, PLACE), kind };
}
export { hear, steps };
