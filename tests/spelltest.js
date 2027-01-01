// Gentle spelling (src/learn/spell.js), checked without a browser: the book words are up to date with the game's
// captions, sound-alike spellings get the book spelling, and correct words (including ones the game never uses) are
// left alone. The examples are made-up spellings any young writer might use.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { bookWord, booked } from '../src/learn/spell.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), file = path.join(root, 'src/learn/book.js');
const errors = [];
const before = fs.readFileSync(file, 'utf8');
execFileSync('node', [path.join(root, 'scripts/make-spelling.js')]);
if (fs.readFileSync(file, 'utf8') !== before) errors.push('src/learn/book.js was out of date (now remade: look at the diff and commit it)');
const fixes = { kiten: 'kitten', stuk: 'stuck', hotle: 'hotel', fier: 'fire', pupy: 'puppy', frend: 'friend', helicoptor: 'helicopter', hospitel: 'hospital', mountin: 'mountain', dinosour: 'dinosaur', polise: 'police', ambulence: 'ambulance', skool: 'school', runing: 'running', swiming: 'swimming', makeing: 'making', rideing: 'riding', Kiten: 'Kitten' };
for (const [a, b] of Object.entries(fixes)) if (bookWord(a) !== b) errors.push(`${a} should be ${b}, got ${bookWord(a)}`);
const fine = 'bike ran boat cats dogs mom sand pillow pillows lego legos soccer bat glove taco slide swing pool beach shell shells castle king queen knight wizard hotdog popcorn ninja pirate treasure lava volcano laser fries trampoline scooter helmet blanket puzzle crayons tolls loaves diner seeing being the and is a'.split(' ');
for (const w of fine) if (bookWord(w)) errors.push(`${w} is already right, but became ${bookWord(w)}`);
if (booked('I want a humongous hotel!') !== 'I want a humongous hotel!') errors.push('a sentence spelled right stays the same');
if (booked('the kiten is stuk') !== 'the kitten is stuck') errors.push('a sentence gets its book spelling: ' + booked('the kiten is stuk'));
console.log('spelling:', Object.keys(fixes).length, 'fixes,', fine.length, 'words left alone');
console.log('errors', errors);
if (errors.length) process.exit(1);
