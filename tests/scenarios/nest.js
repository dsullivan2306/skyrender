// A red-tailed hawk's nest on Lookout Mountain. Every visit a little more time has gone by: eggs, one hatched, three
// fluffy chicks, brown feathers, young hawks flapping. Visits are kept on this device.
export default async ({ page, step, shot, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const N = () => page.evaluate(() => ({ visits: window.__nest.visits, stage: window.__nest.stage, home: window.__nest.home }));
  // hover just off the ledge, facing the nest (the mountain's middle is at 64, 44)
  const visit = async () => { const h = (await N()).home; await page.evaluate(h => { const dx = h.x - 64, dz = h.z - 44, r = Math.hypot(dx, dz), x = h.x + dx / r * 9, z = h.z + dz / r * 9; window.__heli.place(x, h.y + 2.5, z); window.__heli.h.yaw = Math.atan2(h.x - x, h.z - z); }, h); await step(6); };
  const away = async () => { await page.evaluate(() => window.__heli.place(0, 6, 0)); await step(6); };
  await step(20); await click(7); await step(500);
  await page.evaluate(() => Object.assign(window.__heli.C, { throttle: 1, lever: 0.5 })); await step(80);
  let n = await N(); must(n.visits === 0 && n.home, 'a nest, not visited yet', n);
  await visit(); n = await N(); let c = await cap(); must(n.visits === 1 && c.includes('hawk') && c.includes('Three eggs'), 'first visit: eggs', { n, c }); await step(20); await shot('nest-eggs');
  await visit(); n = await N(); must(n.visits === 1, 'staying close is still one visit', n);
  const lines = ['One egg hatched', 'All three chicks hatched', 'brown feathers', 'flap their wings'];
  for (const [k, l] of lines.entries()) { await away(); await visit(); n = await N(); must(n.stage === k + 1, 'the next visit, the next stage', n); const said = await page.evaluate(() => window.__nest.said); must(said.includes(l), 'says: ' + l, said); }
  n = await N(); must(n.visits === 5 && n.stage === 4, 'five visits, young hawks', n); await step(20); await shot('nest-hawks');
  console.log('nest ok');
};
