import { renderer } from '../world/setup.js';

// Smoothness on a slower screen. If frames keep coming slowly, draw a little less sharp (fewer dots for the graphics
// chip to color in), which the eye hardly notices on an iPad, and a choppy picture it does. If less sharp doesn't help
// (a screen in low power mode is held to 30 frames a second no matter what), go back to fully sharp and leave it.
// Add ?speed to the web address to see a small readout on the iPad itself. Nothing is sent anywhere.
const full = renderer.getPixelRatio(), LEVELS = [full, 1.5, 1.25].filter((v, i) => i === 0 || v < full);
const N = 90, SLOW = 21;               // judge 90 frames at a time; slower than 21 ms is under about 48 frames a second
let gaps = [], last = 0, skip = 180, level = 0, atFull = 0, done = LEVELS.length < 2, meter = null;
if (new URLSearchParams(location.search).has('speed')) { meter = document.createElement('div'); meter.id = 'speed'; document.body.append(meter); }
function setLevel(n) { level = n; skip = 60; renderer.setPixelRatio(LEVELS[n]); }
function runSpeed() {
  if (done && !meter) return;
  const now = performance.now(), gap = now - last; last = now;
  if (skip > 0) { skip--; return; }
  if (gap > 250) return;                // the page was in the background
  gaps.push(gap); if (gaps.length < N) return;
  gaps.sort((a, b) => a - b); const mid = gaps[N >> 1], slow = gaps[Math.floor(N * 0.95)]; gaps = [];
  if (meter) meter.textContent = Math.round(1000 / mid) + ' frames a second, slowest ' + Math.round(1000 / slow) + ', sharpness ' + LEVELS[level] + ' of ' + full;
  if (done || mid <= SLOW) return;
  if (level === 0) atFull = mid;
  if (level < LEVELS.length - 1) { setLevel(level + 1); return; }
  done = true; if (mid > atFull * 0.92) setLevel(0);
}
export { runSpeed };
