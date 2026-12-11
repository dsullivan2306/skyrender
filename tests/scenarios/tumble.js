// Jasper's change: "Instead of the tank stoping whenever I Jasper is making the tank going down the hill on the edge of
// the hill it is going to just go straight down the hill towards the bottom of the hill and then get destroyed and then
// the tank will go into the hospital". Off the trail's edge, it slides straight down, crashes at the bottom (everyone
// inside is safe, and the commander pops up to wave), rides to Jasper Hospital, goes in through the front doors, and
// comes back out fixed.
export default async ({ page, step, shot, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const T = () => page.evaluate(() => { const g = window.__tank, t = g.t; return { x: t.x, z: t.z, y: t.y, fall: g.fall, high: !!(t.fall && t.fall.high), wreck: g.wreck, cmd: g.rig.cmd.visible }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 900, by = 4) => { for (let i = 0; i < max; i += by) { const v = await T(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await T()) + ' ' + await cap()); };
  const shown = () => page.$eval('#tankc', e => !e.hidden);
  // off the edge of the trail at one of its points, facing straight out
  const over = async i => { await page.evaluate(i => { const p = window.__tank.trailPt(i); Object.assign(window.__tank.C, { mode: 'levers', L: 0.5, R: 0.5 }); window.__tank.place(p.x, p.z, Math.atan2(p.x - 64, p.z - 44)); }, i); await step(8); await page.evaluate(() => { Object.assign(window.__tank.C, { L: 0.8, R: 0.8 }); }); return until(q => q.fall === 'slide', 'over the edge', 200, 2); };

  await step(20); await click(8); await step(420); await page.mouse.move(400, 300);
  // "Whenever the tank is close to the ground and it falls off it will not go in the hospital, only high": low down, a bump
  const pts = await page.evaluate(() => { const n = window.__tank.trail.pts; return [...Array(n).keys()].map(i => window.__tank.trailPt(i).y); });
  const low = pts.findIndex(y => y > 5), up = pts.findIndex(y => y > 8.6); must(low > 0 && up > low, 'a low part and a high part', { low, up });
  let v = await over(low); must(!v.high, 'starts low', v); v = await until(q => q.fall !== 'slide', 'reaches the bottom'); must(v.fall === 'bump' && v.wreck === 0, 'just a bump', v); let c = await cap(); must(c.includes('nothing broke'), 'says why', c); await step(4); await shot('tumble-low');
  v = await until(q => !q.fall, 'drives on', 100); must(v.wreck === 0 && v.y === 0 && await shown(), 'nothing broken, his controls back', v);
  const at = v; await page.evaluate(() => { Object.assign(window.__tank.C, { L: 0.8, R: 0.8 }); }); await step(50); v = await T(); must(Math.hypot(v.x - at.x, v.z - at.z) > 2 && !v.fall, 'and it drives', { at, v });
  // just above the HIGH UP sign: all the way to the hospital
  v = await over(up); const y0 = v.y; must(v.high, 'starts high', v); must(!(await shown()), 'no driving while it slides', {});
  await step(12); await shot('tumble-slide'); v = await T(); must(v.y < y0, 'sliding down', { y0, v });
  v = await until(q => q.fall === 'crash', 'crashes at the bottom'); c = await cap(); must(c.includes('everyone inside is safe'), 'everyone is safe', c);
  await step(40); v = await T(); must(v.wreck > 0.9 && v.cmd && v.y === 0, 'broken, at the bottom, the commander waves', v); await shot('tumble-crash');
  v = await until(q => q.fall === 'in', 'off to the hospital'); await step(30); await shot('tumble-doors'); c = await cap(); must(c.includes('Hospital'), 'at the hospital', c);
  v = await until(q => q.fall === 'fix', 'in through the doors'); await step(30); c = await cap(); must(c.includes('everyone is fine') && c.includes('fix the tank'), 'the doctors and the mechanics', c);
  v = await until(q => !q.fall, 'out again', 900); c = await cap(); must(c.includes('All better') && v.wreck === 0, 'fixed', { v, c });
  await step(30); await shot('tumble-fixed'); must(await shown(), 'ready to drive again', {});
  console.log('tumble ok');
};
