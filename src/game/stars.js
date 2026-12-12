import { S, say } from './state.js';

// One star fact a day. The first time night falls on a new day (the Day and Night button), a small star chart shows one
// real constellation or star, drawn from the real shape of the sky, and the caption tells one true thing about it.
// After a few seconds the chart tucks away, so the night is just the night again. More nights the same day stay quiet;
// tomorrow brings the next one. Which one is next, and when the last one came, is kept only on this device. The page only.
// Star spots are roughly where they sit in the real sky: x to the east (left on a sky chart is east), y up.
const SKY = [
  { name: 'The Big Dipper', fact: 'The two stars at the end of the cup point straight to the North Star.',
    stars: [[0, 0], [1.1, 0.15], [1.25, -0.75], [0.15, -0.85], [-0.75, -0.55], [-1.5, -0.8], [-2.3, -1.4]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]], bright: [0, 1] },
  { name: 'The North Star', fact: 'Polaris, the North Star, stays almost still all night while every other star turns slowly around it.',
    stars: [[0, 0], [-0.6, -0.5], [-1.0, -0.6], [-1.4, -0.9], [-1.4, -1.5], [-2.1, -1.6], [-2.2, -1.0]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], bright: [0] },
  { name: 'Orion the Hunter', fact: 'The red star at Orion\'s shoulder, Betelgeuse, is so big that if it sat where our Sun is, it would reach past Mars.',
    stars: [[-1.2, 1.6], [1.0, 1.4], [-0.35, 0], [0, 0.1], [0.35, 0.2], [-1.0, -1.6], [1.1, -1.5]], lines: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]], bright: [0, 6], red: [0] },
  { name: 'Sirius', fact: 'Sirius is the brightest star in the night sky. Its light left it about nine years ago, and it\'s only now reaching your eyes.',
    stars: [[0, 0], [-0.9, -0.5], [0.6, -1.2], [1.2, -1.6], [0.2, 0.9]], lines: [[0, 1], [0, 2], [2, 3], [0, 4]], bright: [0] },
  { name: 'The Seven Sisters', fact: 'The Seven Sisters, or Pleiades, are young stars born together. Most people can see six or seven of them with just their eyes.',
    stars: [[0, 0], [0.4, 0.25], [0.7, -0.1], [0.3, -0.45], [-0.25, -0.35], [-0.55, 0.1], [0.05, 0.55]], lines: [], bright: [0, 2] },
  { name: 'Cassiopeia', fact: 'Cassiopeia looks like a big W. As the night turns, it tips over and looks like an M.',
    stars: [[-2, 0.5], [-1, -0.4], [0, 0.2], [1, -0.5], [2, 0.6]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]], bright: [2] },
  { name: 'The Summer Triangle', fact: 'Three bright stars, Vega, Deneb and Altair, make a giant triangle across summer nights.',
    stars: [[-1.2, 1.2], [1.3, 1.5], [0.4, -1.6]], lines: [[0, 1], [1, 2], [2, 0]], bright: [0, 1, 2] },
  { name: 'Scorpius', fact: 'The red star in the Scorpion\'s heart is Antares. Its name means rival of Mars, because it\'s red like Mars.',
    stars: [[-1.8, 1.4], [-1.6, 0.9], [-1.4, 0.3], [-0.9, 0], [-0.3, -0.4], [0.1, -1.1], [0.7, -1.5], [1.4, -1.3], [1.6, -0.8]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]], bright: [3], red: [3] },
  { name: 'Leo the Lion', fact: 'The lion\'s head and mane look like a backward question mark, with the bright star Regulus at the bottom.',
    stars: [[0, -1], [0.1, -0.3], [-0.2, 0.3], [0.1, 0.9], [0.6, 1.0], [0.8, 0.6], [-1.8, -0.4], [-2.2, -1.0], [-1.0, -0.9]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [6, 7], [7, 8], [8, 0]], bright: [0] },
  { name: 'Cygnus the Swan', fact: 'Cygnus is a swan flying along the Milky Way. People also call it the Northern Cross.',
    stars: [[0, 1.8], [0, 0.6], [0, -0.3], [0, -1.6], [-1.3, 0.3], [1.3, 0.5]], lines: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]], bright: [0] },
  { name: 'The Moon', fact: 'The Moon makes no light of its own. It shines because sunlight bounces off it.',
    stars: [], lines: [], moon: true },
  { name: 'The Andromeda Galaxy', fact: 'That faint smudge is a whole galaxy of stars, the farthest thing you can see with just your eyes. Its light left it two and a half million years ago.',
    stars: [], lines: [], galaxy: true },
];
const KEY = 'skyrender-star', DAY = 'skyrender-star-day', SHOW = 10000;    // the chart stays 10 seconds
let card = null, shown = -1, wasNight = false, until = 0;
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* not remembered */ } };
const load = () => +(get(KEY) || 0) || 0;

function draw(i) {
  const s = SKY[i % SKY.length], cv = card.querySelector('canvas'), g = cv.getContext('2d'), W = cv.width, H = cv.height;
  g.fillStyle = '#0f1a2b'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 70; k++) { const x = (k * 97) % W, y = (k * 53 + (k * k) % 37) % H; g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, 1.5, 1.5); }   // faint background stars
  const px = p => [W / 2 + p[0] * W * 0.17, H / 2 - p[1] * H * 0.2];
  g.strokeStyle = 'rgba(160,190,230,0.55)'; g.lineWidth = 2;
  for (const [a, b] of s.lines) { const [x1, y1] = px(s.stars[a]), [x2, y2] = px(s.stars[b]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  s.stars.forEach((p, k) => { const [x, y] = px(p), big = (s.bright || []).includes(k); g.fillStyle = (s.red || []).includes(k) ? '#ff9a7a' : '#ffffff'; g.beginPath(); g.arc(x, y, big ? 5.5 : 3.5, 0, Math.PI * 2); g.fill(); });
  if (s.moon) { g.fillStyle = '#e8e4d6'; g.beginPath(); g.arc(W / 2, H / 2, 46, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(0,0,0,0.12)'; for (const [x, y, r] of [[-12, -8, 9], [14, 10, 7], [6, -18, 5]]) { g.beginPath(); g.arc(W / 2 + x, H / 2 + y, r, 0, Math.PI * 2); g.fill(); } }
  if (s.galaxy) { g.save(); g.translate(W / 2, H / 2); g.rotate(-0.5); for (let k = 6; k > 0; k--) { g.fillStyle = `rgba(220,215,255,${0.07 * (7 - k)})`; g.beginPath(); g.ellipse(0, 0, 18 * k, 5 * k, 0, 0, Math.PI * 2); g.fill(); } g.restore(); }
  card.querySelector('figcaption').textContent = 'Tonight: ' + s.name;
}
// every frame: when night falls, the next star chart; when day comes, it goes away
function runStars() {
  if (!card) { card = document.createElement('figure'); card.id = 'stars'; card.hidden = true; const cv = document.createElement('canvas'); cv.width = 360; cv.height = 200; card.append(cv, document.createElement('figcaption')); document.querySelector('.voice').append(card); }   // the chart sits in the caption card, under the fact
  const night = S.night && S.alt < 30 && !S.away && !document.body.classList.contains('in-cabin');
  if (night && !wasNight && !S.parkState && +(get(DAY) ?? -1) !== today()) {     // not at bedtime: that's for good night
    const i = load(); shown = i; draw(i); put(KEY, i + 1); put(DAY, today()); until = Date.now() + SHOW;
    const s = SKY[i % SKY.length]; say(s.name + '! ' + s.fact, 7);
  }
  wasNight = night;
  const want = night && shown >= 0 && Date.now() < until;
  if (card.hidden === want) card.hidden = !want;
}
window.__stars = { SKY, get shown() { return shown; }, tomorrow: () => put(DAY, -1) };
export { runStars };
