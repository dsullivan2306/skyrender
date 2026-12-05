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
  let v = await T(), c;
  must(await page.$eval('#tankc', e => !e.hidden), 'the controls show', {});
  must(v.x === 0 && v.z === 0 && v.vL === 0 && v.C.mode === 'stick', 'parked on the pad, drive stick ready', v);
  c = await cap(); must(c.includes('drive stick'), 'tells him how to drive', c);

  // stick forward: straight ahead, and both levers move up by themselves
  await stick(0, 1); v = await until(q => q.vL > 5, 'gets going'); must(Math.abs(v.yaw) < 0.01 && v.z > 1 && v.C.L === 1 && v.C.R === 1, 'straight ahead, both tracks full', v);
  await step(60); await shot('tank-drive'); v = await T(); must(v.marks > 10, 'the tracks leave prints', v);
  // a little to the right: the left track runs faster, and it turns right, gently
  await page.mouse.move(...await page.evaluate(() => { const r = document.querySelector('#tankc [data-drive]').getBoundingClientRect(), R = r.width / 2 - 22; return [r.left + r.width / 2 + 0.5 * R, r.top + r.height / 2 - R]; }), { steps: 2 });
  const y0 = (await T()).yaw; await step(60); v = await T(); must(v.C.L > v.C.R && v.yaw < y0 - 0.2 && v.yaw > y0 - 1.2, 'left track faster turns it right, not too fast', { y0, v }); c = await cap(); must(c.includes('turns right'), 'says why', c);
  await letGo(); v = await until(q => Math.abs(q.vL) + Math.abs(q.vR) < 0.05, 'lets go and it stops'); must(v.C.L === 0.5 && v.C.R === 0.5, 'the stick springs back to stop', v);
  // stick all the way to the side: one track forward, one back, and it spins in place, slowly, because the tracks skid
  let at = await T(); await stick(1, 0); await step(40); v = await T(); must(v.yaw < at.yaw - 0.8 && v.yaw > at.yaw - 2.5 && Math.hypot(v.x - at.x, v.z - at.z) < 1.5, 'spins in place', { at, v }); c = await cap(); must(c.includes('spins in place'), 'says so', c); await shot('tank-spin'); await letGo(); await step(60);

  // a tree in the way: it pushes it over
  const tr = await page.evaluate(() => { for (let i = 0; i < 190; i++) { const q = window.__tank.tree(i); if (q && Math.hypot(q.x, q.z) < 70 && Math.abs(q.z) > 10) return { ...q, i }; } return null; });
  must(tr, 'a tree to try', tr);
  await place(tr.x - 9, tr.z, Math.PI / 2); await stick(0, 0.6); v = await until(q => q.fallen > 0, 'pushes the tree over', 900); c = await cap(); must(c.includes('push a tree'), 'says why it can', c);
  await step(40); await letGo(); await step(30); await shot('tank-tree'); must(await page.evaluate(i => window.__tank.tree(i).down, tr.i), 'that tree is down', tr);

  // two levers, the old way: they stay where they're left
  await act('Two levers'); await rest(); await step(5); v = await T(); must(v.C.mode === 'levers' && v.C.L === 0.5, 'switches to two levers', v); must(await page.$eval('#tankc [data-drive]', e => e.hidden), 'the stick is put away', {});
  await place(0, 20, 0); await both(1, 1); v = await until(q => q.vL > 5, 'both levers up: gets going'); must(Math.abs(v.yaw) < 0.01, 'straight', v);
  await lever('R', 0.75); await step(50); v = await T(); must(v.yaw < -0.1, 'left lever higher turns it right', v);
  await both(1, 0); at = await T(); await step(60); v = await T(); must(v.yaw < at.yaw - 0.5 && Math.hypot(v.x - at.x, v.z - at.z) < 3, 'one up, one down spins it', { at, v });
  await page.getByRole('button', { name: 'Stop', exact: true }).click(); await rest(); v = await until(q => Math.abs(q.vL) + Math.abs(q.vR) < 0.05, 'Stop stops both tracks'); must(v.C.L === 0.5 && v.C.R === 0.5, 'both levers in the notch', v);

  // too steep: Lookout Mountain's top
  await place(40, 30, Math.atan2(64 - 40, 44 - 30)); await both(1, 1); v = await until(q => q.block === 'steep', 'stops where it is too steep', 900);
  c = await cap(); must(c.includes('playground slide'), 'says how steep a tank can go', c); await shot('tank-steep'); await both(0.5, 0.5); await step(20);

  // Mirror Lake: the snorkel stands up, it drives along the bottom, the hatch is shut
  await act('Open hatch'); await rest(); await step(40); v = await T(); must(v.hatchK > 0.9, 'the commander pops up', v); await shot('tank-hatch');
  await place(60, -40, Math.PI); await both(1, 1); v = await until(q => q.depth > 2, 'goes under', 1200);
  must(v.snorK > 0.95 && v.hatchK < 0.5, 'snorkel up, hatch shut', v); await step(20); await shot('tank-lake'); await step(160); c = await cap(); must(c.includes('snorkel'), 'tells about the snorkel', c);
  v = await until(q => q.depth === 0 && q.z < -75, 'drives out the other side', 1600); await step(80); v = await T(); must(v.snorK < 0.1, 'snorkel back down', v); await both(0.5, 0.5); await step(30);

  // Fire! far from the range: it says why, and takes him to the range
  await place(20, 30, 0); await step(10); must(await shown('Fire!'), 'Fire! is always there', {});
  await act('Fire!'); await rest(); await step(2); c = await cap(); must(c.includes('only fire at the practice range'), 'says why', c);
  v = await until(q => !q.home && Math.hypot(q.x + 14, q.z + 2 + 1.75) < 0.01, 'takes him to the range', 200, 2); must(v.fired === 0 && Math.abs(v.yaw + Math.PI / 2) < 1e-9, 'facing the targets, nothing fired', v); await step(80);
  // the practice range
  await place(-14, -2, -Math.PI / 2); await page.evaluate(() => window.__tank.aim(Math.PI / 2)); await step(30); c = await cap(); must(c.includes('red flag'), 'the range has a red flag', c); await shot('tank-range');
  await step(2); await act('Fire!'); await rest(); await step(5); v = await T(); must(v.fired === 0, 'never fires away from the dirt hill', v); c = await cap(); must(c.includes('safe'), 'says why', c);
  await page.evaluate(() => window.__tank.aim(-Math.PI / 2)); await step(2);
  await hold('Turret right', 4); v = await until(q => q.lock, 'the laser finds a target', 400);
  await step(200); v = await T(); must(v.elev > 0.08, 'the computer tips the gun up', v); c = await cap(); must(c.includes('meters'), 'the laser says how far', c); await shot('tank-aim');
  await act('Fire!'); await rest(); await step(3); await shot('tank-fire'); v = await T(); must(v.fired === 1 && v.shells === 1, 'a round flies', v);
  v = await until(q => q.hits === 1, 'hits the target', 200, 2); const hit = v.lock ? v.lock.i : null; await step(10); await shot('tank-hit');
  v = await T(); must(v.targets.some(g => g.down > 0.9), 'the target flips down', v);
  await act('Fire!'); await rest(); await step(2); v = await T(); must(v.fired === 1, 'waits for the loader', v); c = await cap(); must(c.includes('loader'), 'says why', c);
  v = await until(q => q.targets.every(g => g.down === 0), 'the lifter stands it back up', 900); must(v.load === 0, 'loaded again', v);

  // back home, then other modes wait for it
  await act('Back home'); await rest(); await step(80); v = await T(); must(Math.hypot(v.x, v.z) < 0.01 && !v.home, 'home on the pad', v);
  await both(1, 1); await step(80); await click(1); await step(5); c = await cap(); must(c.includes('home pad first'), 'comes home before changing', c);
  await step(120); must(await page.$eval('#tankc', e => e.hidden), 'levers put away', {}); await step(400); await shot('tank-robot');
  console.log('tank ok', hit);
};
