import { sfx } from '../audio/audio.js';
import { reduceMotion } from '../world/setup.js';
import { commas, words } from './numbers.js';

// The number rocket: how far up is ten times higher, and ten times higher again? Skyrender flies straight up from home,
// and the ruler beside it always shows ten equal pieces: the whole trip so far is only the first one of the next ten.
// Every distance is real (a "big step" is one meter). It ends, if you can call it that, past everything anyone can see,
// where only the numbers keep going. Page only, no 3D; built the first time it's opened, drawn by the main loop.
const FACTS = [
  'One big step up. Hello down there!',
  'Ten big steps: as high as a tree. Ten ones make ten.',
  'A hundred big steps: as high as a giant rocket is tall. Ten tens make a hundred.',
  'A thousand big steps: higher than the tallest building in the world.',
  'Ten thousand: higher than the tallest mountain. Jet planes fly up here.',
  'A hundred thousand: the edge of space! The sky turns black.',
  'A million: more than twice as high as the Space Station. See the Earth start to curve?',
  'Ten million: now you can see the whole Earth, like a ball.',
  'A hundred million: Earth is small, and the Moon is still far ahead.',
  'A billion: past the Moon! It took the astronauts three days to get there.',
  'Ten billion: Earth and the Moon look like one dot. Space is mostly empty space!',
  'A hundred billion: past Mars.',
  'A trillion: past Jupiter, the biggest planet.',
  'Ten trillion: past Neptune. All the planets are behind us.',
  'A hundred trillion: just the dark, and some comets made of ice.',
  'A quadrillion: still nothing but dark. The next star is far, far away.',
  'Ten quadrillion: light is the fastest thing there is, and it takes a whole year to come this far.',
  'A hundred quadrillion: past the nearest star! Every star is a sun.',
  'A quintillion: a neighborhood of stars, all around.',
  'Ten quintillion: the bright stars you see at night are behind us now.',
  'A hundred quintillion: a long arm of stars, curving away.',
  'A sextillion: outside our galaxy, the Milky Way. It has more than a hundred billion suns.',
  'Ten sextillion: our whole galaxy is just a glow. There\'s another one ahead!',
  'A hundred sextillion: past the Andromeda Galaxy, our big neighbor.',
  'A septillion: thousands of galaxies, each one full of suns.',
  'Ten septillion: galaxies strung together like a giant spiderweb.',
  'A hundred septillion: out among the farthest galaxies anyone has ever seen.',
  'An octillion: past the edge of everything we can see. What\'s out here? Nobody knows! What do you think?',
];
// what's along the way: how far up (in big steps), its name, how to draw it, and its real size across
const THINGS = [
  [8849, 'the tallest mountain', 'mark'], [828, 'the tallest building', 'mark'], [400000, 'Space Station', 'station'], [3.84e8, 'the Moon', 'ball', 3.5e6, '#d9d5c8'], [7.8e10, 'Mars', 'ball', 6.8e6, '#c8643c'], [6.3e11, 'Jupiter', 'ball', 1.4e8, '#d9b48a'], [1.28e12, 'Saturn', 'ring', 1.2e8, '#e0cf9c'], [2.72e12, 'Uranus', 'ball', 5e7, '#9fd0d4'], [4.35e12, 'Neptune', 'ball', 4.9e7, '#4f74c8'],
  [4.0e16, 'the nearest star', 'star', 0, '#ffb08a'], [8.1e16, 'Sirius', 'star', 0, '#cfe0ff'], [2.4e17, 'Vega', 'star', 0, '#dfe8ff'], [6e18, 'Betelgeuse', 'star', 0, '#ff9a6a'], [2.4e22, 'Andromeda', 'galaxy', 2e21, '#cfc8ff'], [5e23, 'a crowd of galaxies', 'galaxy', 6e22, '#e8d8ff'],
];
let root = null, ui = {}, open = false, k = 0, z = 0, t = 0, far = null;
const TOP = FACTS.length - 1;
function build() {
  root = document.createElement('div'); root.id = 'numrocket'; root.hidden = true; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Number rocket');
  root.innerHTML = '<canvas></canvas><div class="nr-top" aria-live="polite"><div class="nr-num"></div><div class="nr-word"></div><div class="nr-fact"></div></div><div class="nr-acts"></div>';
  ui.c = root.querySelector('canvas'); ui.num = root.querySelector('.nr-num'); ui.word = root.querySelector('.nr-word'); ui.fact = root.querySelector('.nr-fact');
  const acts = root.querySelector('.nr-acts'), b = (label, f, cls) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = label; if (cls) x.className = cls; x.addEventListener('click', f); acts.append(x); return x; };
  ui.down = b('Ten times lower', () => hop(-1)); ui.up = b('Ten times higher', () => hop(1), 'nr-up'); ui.goog = b('All the way to a googol', googol); b('Close', () => showNumRocket(false));
  document.body.append(root);
  addEventListener('keydown', e => { if (!open) return; if (e.key === 'Escape') showNumRocket(false); else if (e.key === 'ArrowUp') hop(1); else if (e.key === 'ArrowDown') hop(-1); else return; e.preventDefault(); e.stopPropagation(); }, true);
}
function showNumRocket(v) {
  if (!root) { if (!v) return; build(); } if (open === v) return; open = v; root.hidden = !v;
  if (v) { k = 0; z = -0.4; far = null; text(); }
}
function hop(d) {
  if (far !== null) { far = Math.max(TOP, far + d); if (far === TOP) { far = null; k = TOP; } else if (far > 103) far = 103; sfx.click(); text(); return; }
  const n = k + d; if (n < 0) return;
  if (n > TOP) { far = TOP + 1; sfx.surprise(); text(); return; }
  k = n; if (d > 0) sfx.jet(); else sfx.whirr(0.8); text();
}
function googol() { far = 100; sfx.surprise(); text(); }
function text() {
  const e = far ?? k, n = 10n ** BigInt(e);
  ui.num.textContent = commas(n); ui.num.classList.toggle('long', e > 12); ui.word.textContent = (e === 100 ? 'one googol' : e > 65 ? 'a 1 with ' + e + ' zeros' : words(n)) + (e === 0 ? ' big step' : ' big steps');
  ui.fact.textContent = far === null ? FACTS[k] : e === 100 ? 'A googol! There isn\'t anything out here to count. But you could still go one step more, and one more after that. Numbers never, ever end.' : e > 100 ? 'More than a googol. Still no end! There\'s no biggest number.' : 'Farther than anything anyone has ever seen. Only numbers go this far!';
  ui.down.hidden = e === 0; ui.goog.hidden = e < TOP || e >= 100; ui.up.textContent = 'Ten times higher';
}
// ---------- the picture ----------
const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };      // a fixed scatter, the same every time
const mix = (a, b, u) => a.map((v, i) => Math.round(v + (b[i] - v) * u)), clamp = v => Math.max(0, Math.min(1, v)), rgb = c => `rgb(${c.join(',')})`;
function runNumRocket(dt) {
  if (!open) return;
  t += dt; const goal = k, speed = reduceMotion ? 99 : 1.5; z += Math.max(-speed * dt, Math.min(speed * dt, goal - z));
  paint();
}
function paint() {
  const d = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight, c = ui.c; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
  const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0);
  const sky = [[111, 156, 198], [221, 231, 236]], dark = [[7, 13, 28], [12, 18, 34]], u = clamp((z - 4) / 1.3), v = clamp((z - 5) / 2);
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, rgb(mix(sky[0], dark[0], u))); gr.addColorStop(1, rgb(mix(sky[1], dark[1], v))); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const gy = H - 128, len = Math.max(120, gy - Math.max(190, H * 0.3)), per = len / 10 ** z, X = W / 2, at = m => gy - m * per;      // per: how many dots on the screen for one big step
  // stars, then galaxies
  const st = clamp((z - 4.6) / 1) * (1 - 0.75 * clamp((z - 21) / 2)), move = z * 40;
  for (let i = 0; i < 150; i++) { const x = rnd(i) * W, y = ((rnd(i + 400) * H + move * (0.3 + (i % 5) * 0.16)) % (H + 10)), s = 0.6 + (i % 4) * 0.45; g.globalAlpha = st * (0.35 + 0.65 * ((i * 37) % 10) / 10); g.fillStyle = i % 9 ? '#fff' : '#ffd9b0'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
  const gal = clamp((z - 22.5) / 1.5); if (gal > 0) for (let i = 0; i < 70; i++) { const x = rnd(i + 900) * W, y = (rnd(i + 1300) * H + move * 0.6) % H, s = 2 + (i % 5) * 1.4; g.globalAlpha = gal * 0.55 * (z > 26.4 ? clamp(27.4 - z) : 1); g.fillStyle = ['#cfc8ff', '#ffe2c0', '#c8e0ff'][i % 3]; g.beginPath(); g.ellipse(x, y, s, s * 0.45, i, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  // our galaxy, then the Earth
  const gw = 9.5e20 * per; if (gw > 2 && z > 19.2) { g.globalAlpha = clamp((z - 19.2) / 1.4); for (let r = 7; r > 0; r--) { g.fillStyle = `rgba(214,206,255,${0.06 + 0.05 * (7 - r)})`; g.beginPath(); g.ellipse(X, gy, gw / 2 * r / 7, gw / 14 * r / 7, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
  const R = 6.371e6 * per;
  if (R > 1.2) {
    if (z > 4.3) { const a = R + 1.4e5 * per + 8; g.globalAlpha = 0.45 * clamp((z - 4.3) / 1); g.fillStyle = '#8fc4ee'; ball(g, X, gy + R, a, H); g.globalAlpha = 1; }
    const land = rgb(mix([139, 156, 106], [58, 110, 160], clamp((z - 4.6) / 1.2))); g.fillStyle = land; ball(g, X, gy + R, R, H);
    if (z > 6.2 && R < 2000) { g.save(); g.beginPath(); g.arc(X, gy + R, R, 0, 7); g.clip(); g.fillStyle = '#7c9a5c'; for (const [x, y, r] of [[-0.35, -0.5, 0.28], [-0.2, 0.15, 0.22], [0.4, -0.35, 0.34], [0.5, 0.3, 0.18], [0, 0.75, 0.2]]) { g.beginPath(); g.ellipse(X + x * R, gy + R + y * R, r * R, r * R * 0.8, x * 3, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.8)'; for (const [x, y, w] of [[-0.1, -0.75, 0.4], [0.2, 0.05, 0.5], [-0.5, 0.4, 0.3]]) { g.beginPath(); g.ellipse(X + x * R, gy + R + y * R, w * R, R * 0.05, 0.1, 0, 7); g.fill(); } g.restore(); }
  } else if (z < 12.5) { g.fillStyle = '#8fc4ee'; g.beginPath(); g.arc(X, gy, 2.4, 0, 7); g.fill(); label(g, 'Earth', X - 12, gy, 'right', clamp(13 - z)); }
  else if (z < 18.5) { g.fillStyle = '#ffe6a8'; g.beginPath(); g.arc(X, gy, 3, 0, 7); g.fill(); label(g, 'our Sun and its planets', X - 14, gy, 'right', clamp((z - 12.6) * 2) * clamp(18.5 - z)); }
  // down on the ground: a kid, a tree, the rocket's launch tower, buildings, mountains and clouds
  if (z < 6) {
    const show = (h, f) => { const px = h * per; if (px > 1.5 && px < H * 6) f(px); };
    g.fillStyle = '#75876a'; show(8849, p => { hill(g, X - p * 1.1 - 130, gy, p); }); g.fillStyle = '#8a9a80'; show(3000, p => hill(g, X + p * 1.6 + 150, gy, p)); g.fillStyle = '#5c6470'; show(828, p => { g.beginPath(); g.moveTo(X - 120 - p * 0.45, gy); g.lineTo(X - 120 - p * 0.36, gy - p * 0.5); g.lineTo(X - 120 - p * 0.3, gy - p); g.lineTo(X - 120 - p * 0.24, gy - p * 0.5); g.lineTo(X - 120 - p * 0.15, gy); g.fill(); });
    g.globalAlpha = 0.8; g.fillStyle = '#fff'; show(2000, p => { if (z > 1.6) for (const [a, b, s] of [[-2.4, 1, 1], [1.5, 1.2, 1.3], [3.2, 0.8, 0.8], [-0.9, 1.35, 0.6]]) for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(X + (a + (i - 1.5) * 0.28 * s) * p * 0.6, gy - b * p, p * 0.13 * s, p * 0.07 * s, 0, 0, 7); g.fill(); } }); g.globalAlpha = 1;
    show(100, p => { g.save(); g.translate(p * 0.25, 0); g.fillStyle = '#8d9196'; g.fillRect(X + 60 + p * 0.1, gy - p, p * 0.07, p); for (let i = 1; i < 8; i++) g.fillRect(X + 60, gy - p * i / 8, p * 0.24, Math.max(1, p * 0.012)); g.restore(); });
    show(10, p => { g.save(); g.translate(p * 0.36, 0); g.fillStyle = '#5a4636'; g.fillRect(X + 90 - p * 0.04, gy - p * 0.4, p * 0.08, p * 0.4); g.fillStyle = '#4d6246'; for (const [a, b, s] of [[0, 0.7, 0.3], [-0.16, 0.55, 0.22], [0.16, 0.55, 0.22]]) { g.beginPath(); g.arc(X + 90 + a * p, gy - b * p, s * p, 0, 7); g.fill(); } g.restore(); });
    show(1.25, p => { const x = X - 80; g.fillStyle = '#2d3440'; g.fillRect(x - p * 0.1, gy - p * 0.45, p * 0.08, p * 0.45); g.fillRect(x + p * 0.02, gy - p * 0.45, p * 0.08, p * 0.45); g.fillStyle = '#7a2430'; g.fillRect(x - p * 0.14, gy - p * 0.8, p * 0.28, p * 0.4); g.fillRect(x + p * 0.12, gy - p * 1.0, p * 0.07, p * 0.3); g.fillStyle = '#e0b08a'; g.beginPath(); g.arc(x, gy - p * 0.9, p * 0.12, 0, 7); g.fill(); g.fillStyle = '#6b4a2a'; g.beginPath(); g.arc(x, gy - p * 0.93, p * 0.12, Math.PI, 0); g.fill(); });
  }
  if (far !== null) { rocket(g, X, H * 0.6, 1.4, true); return; }
  // the ruler: ten equal pieces, and the first one is the whole trip it just made
  const frac = z - Math.floor(z + 1e-6), base = Math.floor(z + 1e-6), ink = u > 0.5 ? '#f3efe6' : '#22262a', tick = (m, w) => { g.beginPath(); g.moveTo(X + 34, at(m)); g.lineTo(X + 34 + w, at(m)); g.stroke(); };
  g.strokeStyle = ink; g.lineWidth = 2; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(X + 34, gy); g.lineTo(X + 34, gy - len); g.stroke();
  for (let p = base - 1; p <= base; p++) { const unit = 10 ** p; for (let i = 1; i <= 10; i++) { const m = unit * i; if (m <= 10 ** z * 1.001 && m * per > 8) { g.globalAlpha = p === base - 1 ? 0.8 * (1 - 0.85 * frac) : 0.8; tick(m, i === 10 ? 18 : 11); } } }
  g.globalAlpha = 1;
  if (Math.abs(z - k) < 0.01 && k > 0 && far === null) { g.strokeStyle = '#d8606c'; g.lineWidth = 6; g.beginPath(); g.moveTo(X + 34, gy); g.lineTo(X + 34, at(10 ** (k - 1))); g.stroke(); label(g, 'ten times shorter', X + 54, at(10 ** (k - 1)) + 4, 'left', 1, u > 0.5 ? '#f0a0a8' : '#7a2430'); }
  // what's along the way
  for (const [m, name, kind, size, color] of THINGS) {
    const y = at(m), f = m * per / len; if (f < 0.03 || f > 1.25) continue; const a = clamp((f - 0.03) * 14) * clamp((1.25 - f) * 5); g.globalAlpha = a; const x = X - 60, r = Math.max(kind === 'galaxy' ? 9 : 4, (size || 0) * per / 2);
    if (kind === 'ball' || kind === 'ring') { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (kind === 'ring') { g.strokeStyle = color; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * 2.1, r * 0.6, -0.3, 0, 7); g.stroke(); } }
    else if (kind === 'star') { const gl = g.createRadialGradient(x, y, 0, x, y, 12); gl.addColorStop(0, '#fff'); gl.addColorStop(0.25, color); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
    else if (kind === 'galaxy') { g.fillStyle = color; for (let q = 4; q > 0; q--) { g.globalAlpha = a * 0.25; g.beginPath(); g.ellipse(x, y, r * 1.6 * q / 4, r * 0.55 * q / 4, -0.5, 0, 7); g.fill(); } }
    else if (kind === 'station') { g.fillStyle = '#dfe4e8'; g.fillRect(x - 3, y - 2, 6, 4); g.fillStyle = '#5b7ea8'; g.fillRect(x - 15, y - 3, 10, 6); g.fillRect(x + 5, y - 3, 10, 6); }
    label(g, name, x - Math.max(16, r + 10), y, 'right', a, kind === 'mark' ? '#22262a' : undefined);
  }
  g.globalAlpha = 1;
  rocket(g, X, gy - len, 1.15, Math.abs(z - k) > 0.01);
}
function ball(g, x, y, r, H) { if (r > 40000) { g.fillRect(0, y - r, 99999, H * 2); return; } g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function hill(g, x, y, p) { g.beginPath(); g.moveTo(x - p * 1.2, y); g.lineTo(x - p * 0.25, y - p * 0.75); g.lineTo(x, y - p); g.lineTo(x + p * 0.3, y - p * 0.65); g.lineTo(x + p * 1.2, y); g.fill(); }
function label(g, s, x, y, align, a, color) { g.globalAlpha = a; g.font = '600 15px "Karla", "Helvetica Neue", Arial, sans-serif'; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color || (z > 4.6 ? '#f3efe6' : '#22262a'); g.fillText(s, x, y); g.globalAlpha = 1; }
// Skyrender, drawn small: white body, maroon fins, the team's round window
function rocket(g, x, y, s, fire) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (fire) { const f = 16 + Math.sin(t * 40) * 4; g.fillStyle = '#ff9a4a'; g.beginPath(); g.moveTo(-6, 26); g.lineTo(0, 26 + f); g.lineTo(6, 26); g.fill(); g.fillStyle = '#fff1b8'; g.beginPath(); g.moveTo(-3, 26); g.lineTo(0, 26 + f * 0.6); g.lineTo(3, 26); g.fill(); }
  g.fillStyle = '#7a2430'; g.beginPath(); g.moveTo(-9, 8); g.lineTo(-21, 27); g.lineTo(-8, 23); g.fill(); g.beginPath(); g.moveTo(9, 8); g.lineTo(21, 27); g.lineTo(8, 23); g.fill();
  g.fillStyle = '#e8e7e2'; g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(12, -14, 12, 10, 8, 26); g.lineTo(-8, 26); g.bezierCurveTo(-12, 10, -12, -14, 0, -30); g.fill();
  g.fillStyle = '#7a2430'; g.fillRect(-9.6, 10, 19.2, 3.4); g.fillStyle = '#1d2a33'; g.beginPath(); g.arc(0, -6, 4.6, 0, 7); g.fill(); g.restore();
}
window.__numrocket = { get k() { return k; }, get z() { return z; }, get far() { return far; }, get open() { return open; }, FACTS, show: showNumRocket, hop };
export { runNumRocket, showNumRocket };
