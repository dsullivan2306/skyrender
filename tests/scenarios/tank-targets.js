// Jasper's idea: "There's going to be a new button for this tank to shoot some more things that aren't people ...
// staying in the same tank and keeping itself from getting hurt". More targets at the range: a wooden tank that slides
// along a rail (the computer aims a little ahead of it) and old cars nobody needs. Smoke: launchers on the turret
// throw out a wall of smoke that hides the tank.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const T = () => page.evaluate(() => { const g = window.__tank, t = g.t; return { lock: t.lock && { kind: t.lock.g.kind, d: t.lock.d }, hits: t.hits, fired: t.fired, load: t.load, more: g.more, clouds: g.clouds, smokeLoad: t.smokeLoad }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 600, by = 2) => { for (let i = 0; i < max; i += by) { const v = await T(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await T()) + ' ' + await cap()); };
  const shown = label => page.evaluate(l => [...document.querySelectorAll('#acts button')].some(b => b.textContent === l && !b.hidden && b.offsetParent), label);
  const rest = () => page.mouse.move(400, 300);
  const aimAt = (x, z) => page.evaluate(([x, z]) => { const t = window.__tank.t, cx = t.x, cz = t.z + 1.75; window.__tank.aim(Math.atan2(x - cx, z - cz)); }, [x, z]);

  await step(20); await click(8); await step(420); await rest();
  must(!(await shown('More targets')), 'more targets only at the range', {});
  // smoke, anywhere
  must(await shown('Smoke'), 'the smoke button', {});
  await act('Smoke'); await rest(); await step(4); let c = await cap(); must(c.includes('keeps itself safe'), 'says what smoke is for', c);
  await step(40); let v = await T(); must(v.clouds > 20, 'a wall of smoke', v); await shot('tank-smoke');
  await act('Smoke'); await rest(); await step(2); c = await cap(); must(c.includes('loaded again'), 'the launchers need loading', c);
  await step(300);
  // more targets at the range
  await page.evaluate(() => window.__tank.place(-14, -2, -Math.PI / 2)); await step(20);
  must(await shown('More targets'), 'the button at the range', {});
  await act('More targets'); await rest(); await step(60); v = await T(); must(v.more && v.more.k > 0.9, 'the extra targets come out', v); await shot('tank-more');
  // the old car
  await aimAt(-47, -19); v = await until(q => q.lock && q.lock.kind === 'car', 'the laser finds the old car');
  await act('Fire!'); await rest(); v = await until(q => q.more.cars[0] === 1, 'clang', 300); c = await cap(); must(c.includes('Clang'), 'says clang', c); await step(4); await shot('tank-car');
  // the moving target: wait for the loader, aim near it, let the computer lead it
  await until(q => q.load === 0, 'loaded', 200, 5); await step(60);
  const sz = await page.evaluate(() => window.__tank.more.sled.z); await aimAt(-41, sz);
  v = await until(q => q.lock && q.lock.kind === 'sled', 'the laser finds the moving target', 400);
  c = await cap(); must(c.includes('aims a little ahead'), 'it leads the target', c); await shot('tank-sled');
  const h0 = v.hits; await act('Fire!'); await rest();
  v = await until(q => q.hits > h0 || (q.more.sled.down > 0), 'hits the moving target', 300); must(v.more.sled.down > 0, 'the moving target flips down', v);
  console.log('tank targets ok');
};
