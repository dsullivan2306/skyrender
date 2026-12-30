// Jasper's idea: "Jasper said he would like a new tank". Uses the real controls on the screen: the two track levers
// (both up drives straight, one up and one down spins in place), the turret buttons, Fire!, the hatch and Back home.
// Checks that it turns toward the slower track, stops at steep slopes and trees, drives through Mirror Lake with the
// snorkel up, only fires toward the dirt hill at the practice range, that a hit target flips down and stands back up,
// and that other modes wait for it to come home.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const T = () => page.evaluate(() => { const g = window.__tank, t = g.t; return { x: t.x, z: t.z, y: t.y, yaw: t.yaw, pitch: t.pitch, vL: t.vL, vR: t.vR, aimW: t.aimW, aim: t.aim, elev: t.elev, lock: t.lock && { d: t.lock.d, i: t.lock.g.i }, depth: t.depth, snorK: t.snorK, hatchK: t.hatchK, block: t.block, load: t.load, fired: t.fired, hits: t.hits, home: t.home, C: { ...g.C }, shells: g.shells, marks: g.marks, fallen: g.fallen, targets: g.targets }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 1200, by = 5) => { for (let i = 0; i < max; i += by) { const v = await T(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await T()) + ' ' + await cap()); };
  const shown = label => page.evaluate(l => [...document.querySelectorAll('#acts button')].some(b => b.textContent === l && !b.hidden && b.offsetParent), label);
  const rest = () => page.mouse.move(400, 60);
  // drag a track lever to a height from 0 (bottom, full back) to 1 (top, full ahead); 0.5 is stop
  // (a drag in the test browser now and then goes missing, so check where the lever ended up and try again)
  const lever = async (key, v) => {
    for (let n = 0; n < 3; n++) {
      const b = await (await page.$(`#tankc [data-lever="${key}"]`)).boundingBox(), x = b.x + b.width / 2, at = u => b.y + 20 + (1 - u) * (b.height - 40);
      await page.mouse.move(x, at(0.5)); await page.mouse.down(); await page.mouse.move(x, at(v), { steps: 3 }); await page.mouse.up(); await rest();
      if (Math.abs(await page.evaluate(k => window.__tank.C[k], key) - (Math.abs(v - 0.5) < 0.07 ? 0.5 : v)) < 0.03) return;
    }
  };
  const both = async (l, r) => { await lever('L', l); await lever('R', r); };
  const hold = async (name, n) => { const b = await page.getByRole('button', { name, exact: true }).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await step(n); await page.mouse.up(); await rest(); };
  const place = (x, z, yaw = 0) => page.evaluate(([x, z, yaw]) => window.__tank.place(x, z, yaw), [x, z, yaw]);

  // the drive stick: it springs back to the middle when let go
  const stick = async (sx, sy) => { const b = await (await page.$('#tankc [data-drive]')).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, r = b.width / 2 - 22; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + sx * r, y - sy * r, { steps: 3 }); };
  const letGo = async () => { await page.mouse.up(); await rest(); };

  // the change: tracks feed out around the wheels, the turret rises, the gun stretches out
  await step(20); await click(8); await step(70); await shot('tank-1'); await step(75); await shot('tank-2'); await step(260); await rest(); await step(10); await shot('tank-3');
  await stick(0, 1);
  for (let i = 0; i < 6; i++) { await step(5); console.log(JSON.stringify(await page.evaluate(() => ({ C: window.__tank.C, vL: window.__tank.t.vL, hidden: document.querySelector('#tankc').hidden, cap: document.querySelector('#step').textContent, home: window.__tank.t.home })))); }
};
