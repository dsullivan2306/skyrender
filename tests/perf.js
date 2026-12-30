// How smoothly does Skyrender run? Plays each mode in WebKit (the engine inside Safari) at iPad Air size
// and pixel density, on the real clock, and measures how long the game's own work takes each frame.
// usage: node tests/perf.js      (run npm run build first; npm test does)
// The budget is for this Mac: an iPad is roughly twice as slow, so 8 ms here leaves room for 60 frames
// a second there (16.7 ms per frame). GPU drawing time isn't counted; watch Jasper's iPad for that.
import { webkit } from 'playwright';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), dist = path.resolve(here, '../dist');
const BUDGET_MS = 8;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const f = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')));
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await webkit.launch();
const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, hasTouch: true });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.route('**fonts.g**', r => r.abort());
await page.addInitScript(() => {
  window.__perf = []; const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => raf(t => { const a = performance.now(); f(t); window.__perf.push([t, performance.now() - a]); });
});
await page.goto(`http://127.0.0.1:${server.address().port}/index.html`, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const measure = async (name, setup) => {
  await setup(); await page.waitForTimeout(3500);          // let the transformation finish
  await page.evaluate(() => { window.__perf = []; });
  await page.waitForTimeout(3000);
  const p = await page.evaluate(() => window.__perf);
  const work = p.map(x => x[1]), gaps = p.slice(1).map((x, i) => x[0] - p[i][0]);
  const r = { name, work50: pct(work, 0.5), work95: pct(work, 0.95), fps: gaps.length ? 1000 / pct(gaps, 0.5) : 0 };
  r.draws = await page.evaluate(() => window.__renderInfo ? window.__renderInfo.render.calls : 0);
  console.log(`${name.padEnd(16)} game work ${r.work50.toFixed(1)} ms typical, ${r.work95.toFixed(1)} ms slowest 5% | ${r.fps.toFixed(0)} frames a second here | ${r.draws} draws`);
  return r;
};
const MODES = ['Plane', 'Robot', 'Train', 'Rocket', 'Truck', 'Tractor'];
const results = [];
for (const [i, m] of MODES.entries()) results.push(await measure(m, () => page.tap(`[data-mode="${i}"]`)));
results.push(await measure('Helicopter', async () => {                     // flying over the trees
  await page.tap('[data-mode="7"]'); await page.waitForTimeout(14000);
  await page.evaluate(() => { Object.assign(window.__heli.C, { throttle: 1, lever: 0.7 }); }); await page.waitForTimeout(8000);
  await page.evaluate(() => { Object.assign(window.__heli.C, { lever: 0.5, sy: 0.5, sx: 0.3 }); });
}));
results.push(await measure('Helicopter inside', async () => { await page.getByRole('button', { name: 'Sit inside', exact: true }).tap(); }));
results.push(await measure('In the hospital', async () => {
  await page.getByRole('button', { name: 'Sit inside', exact: true }).tap();
  await page.evaluate(() => { const g = window.__heli; Object.assign(g.C, { lever: 0.2, sy: 0, sx: 0 }); g.place(4, 0.3, 45); }); await page.waitForTimeout(4000);
  await page.getByRole('button', { name: 'Fly in the hospital', exact: true }).tap(); await page.waitForTimeout(4500);
  await page.evaluate(() => { const g = window.__heli; Object.assign(g.C, { throttle: 1, lever: 0.5 }); Object.assign(g.h, { x: 20, y: 8, z: 50, landed: false, yaw: 0.6 }); });
}));
results.push(await measure('Truck crash', async () => { await page.tap('[data-mode="4"]'); await page.waitForTimeout(3500); await page.getByRole('button', { name: 'Crash!', exact: true }).tap(); }));
results.push(await measure('Tank', async () => {                          // driving and turning at the practice range
  await page.tap('[data-mode="8"]'); await page.waitForTimeout(9000);
  await page.evaluate(() => { const g = window.__tank; g.place(-10, -2, -Math.PI / 2); Object.assign(g.C, { L: 0.9, R: 0.75 }); });
}));
results.push(await measure('Race car', async () => {                      // racing friends, in the rain
  await page.tap('[data-mode="9"]'); await page.waitForTimeout(9000);
  await page.getByRole('button', { name: 'Rain', exact: true }).tap(); await page.getByRole('button', { name: 'Race friends', exact: true }).tap(); await page.waitForTimeout(10000);
  await page.evaluate(() => { window.__race.C.go = true; });
}));
results.push(await measure('Police car', async () => {                    // driving down the main road with lights and siren
  await page.tap('[data-mode="11"]'); await page.waitForTimeout(9000);
  await page.getByRole('button', { name: 'Lights', exact: true }).tap(); await page.getByRole('button', { name: 'Siren', exact: true }).tap();
  await page.evaluate(() => { const g = window.__police; g.place(17, -30, 0); g.C.go = true; });
}));
results.push(await measure('Hummingbird', async () => {                   // flying, with the blue jay around
  await page.tap('[data-mode="10"]'); await page.waitForTimeout(12000);
  await page.getByRole('button', { name: 'Call the blue jay', exact: true }).tap(); await page.evaluate(() => { const g = window.__bird; g.place(4, 8, 0); Object.assign(g.C, { sx: 0.6, sy: 0.4 }); });
}));
results.push(await measure('Airport inside', async () => { await page.tap('[data-mode="0"]'); await page.waitForTimeout(3500); await page.getByRole('button', { name: 'Go inside airport', exact: true }).tap(); }));
results.push(await measure('Space, astronauts', async () => {             // the telescope window and the photo draw the scene again
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForTimeout(17000);           // a fresh start: plane mode takes off by itself
  await page.getByRole('button', { name: 'Fly to space', exact: true }).tap(); await page.waitForTimeout(12000);
  await page.getByRole('button', { name: 'Astronauts', exact: true }).tap(); await page.waitForTimeout(9000);
}));
await browser.close(); server.close();
const over = results.filter(r => r.work95 > BUDGET_MS);
console.log(over.length ? 'over budget (' + BUDGET_MS + ' ms): ' + over.map(r => r.name).join(', ') : 'all within the ' + BUDGET_MS + ' ms budget');
console.log('errors', errs);
// Over budget is reported, not failed: the budget is an estimate until we know how Jasper's iPad feels.
if (errs.length) process.exit(1);
