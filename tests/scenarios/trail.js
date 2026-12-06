// Lookout Trail: the tank can't climb straight up Lookout Mountain, but the trail winds around it, climbing a little at
// a time. Checks the trailhead caption, that "Up the trail" drives all the way to the top without ever being too steep
// (the driver steers with the stick, and the levers show each track), the view from the top, "Down the trail", and
// that driving off the edge of the trail is stopped.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const T = () => page.evaluate(() => { const t = window.__tank.t, C = window.__tank.C; return { x: t.x, z: t.z, y: t.y, yaw: t.yaw, pitch: t.pitch, roll: t.roll, auto: t.auto && { ...t.auto }, block: t.block, L: C.L, R: C.R }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const shown = label => page.evaluate(l => [...document.querySelectorAll('#acts button')].some(b => b.textContent === l && !b.hidden && b.offsetParent), label);
  const rest = () => page.mouse.move(400, 60);

  await step(20); await click(8); await step(420); await rest();
  const tr = await page.evaluate(() => window.__tank.trail); must(tr && tr.pts > 100, 'the trail is there', tr);
  // at the trailhead
  await page.evaluate(h => window.__tank.place(h.x - 5, h.z - 5, 0.7), tr.head); await step(20);
  let c = await cap(); must(c.includes('Lookout Trail starts here'), 'the trailhead', c); must(await shown('Up the trail'), 'the button', {});
  await shot('trail-start');
  // all the way up by itself, never too steep, never tipping over
  await act('Up the trail'); await rest();
  let worst = 0, roll = 0, v, mid = false, curve = false;
  for (let i = 0; i < 1500; i += 5) {
    await step(5); v = await T(); worst = Math.max(worst, Math.abs(v.pitch)); roll = Math.max(roll, Math.abs(v.roll));
    must(!v.block, 'never stopped on the way up', v);
    if (v.y > 9 && !mid) { mid = true; await shot('trail-climb'); c = await cap(); must(c.includes('Watch the levers') || c.includes('winds around'), 'tells about the trail', c); }
    if (v.auto && v.L > v.R + 0.05) curve = true;
    if (!v.auto) break;
  }
  must(!v.auto && v.y > 21.9, 'at the top', v); must(worst < 0.4 && roll < 0.2, 'never steep, never tipping', { worst, roll }); must(curve, 'the levers showed one track slower on the curve', {});
  await step(120); c = await cap(); must(c.includes('The view from the top'), 'the view', c); await shot('trail-top');
  // and back down
  must(await shown('Down the trail'), 'the way down', {}); await act('Down the trail'); await rest();
  for (let i = 0; i < 1500 && (await T()).auto; i += 10) await step(10);
  v = await T(); must(v.y < 0.5 && !v.block, 'back at the bottom', v);
  // off the edge: it slides down the mountainside (tests/scenarios/tumble.js follows it all the way to the hospital)
  await page.evaluate(() => { const p = window.__tank.trailPt(60); window.__tank.place(p.x, p.z, Math.atan2(p.x - 64, p.z - 44)); }); await step(5);
  await page.evaluate(() => { Object.assign(window.__tank.C, { mode: 'levers', L: 0.8, R: 0.8 }); }); await step(40);
  const f = await page.evaluate(() => window.__tank.fall); must(f === 'slide' || f === 'crash', 'over the edge it slides down', f); await shot('trail-edge');
  console.log('trail ok', worst.toFixed(3), roll.toFixed(3));
};
