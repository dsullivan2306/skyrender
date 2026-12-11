// Jasper's idea: "Jasper said he would like a new car and a new bird" (the bird: a hummingbird, with a blue jay in its
// garden). Uses the real controls on the screen: Up, Down and the stick. Checks taking off from the perch, hovering in
// place, flying backward, drinking from a flower and carrying its pollen to another of the same kind (a new flower
// comes up next time, remembered after reopening), perching, the night sleep, slow motion, bird eyes, the heartbeat,
// all three of the blue jay's visits, and that other modes wait for it to come home.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const B = () => page.evaluate(() => { const { b, C, jay } = window.__bird, V = window.__bird.V; return { x: b.x, y: b.y, z: b.z, yaw: b.yaw, vx: b.vx, vy: b.vy, vz: b.vz, fly: b.fly, perch: b.perch, sip: b.sip && { t: b.sip.t, done: !!b.sip.done }, pollen: b.pollen && b.pollen.kind, made: b.made, sleepK: b.sleepK, slowK: b.slowK, eyeK: b.eyeK, C: { ...C }, jay: jay.mode, trees: jay.trees.length, sprouts: V ? V.sprouts.filter(f => f.g.visible).length : 0 }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 800, by = 4) => { for (let i = 0; i < max; i += by) { const v = await B(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await B()) + ' ' + await cap()); };
  const rest = () => page.mouse.move(400, 60);
  const hold = async sel => { const b = await (await page.$(sel)).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); };
  const letGo = async () => { await page.mouse.up(); await rest(); };
  const stick = async (sx, sy) => { const b = await (await page.$('[data-bird]')).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, r = b.width / 2 - 22; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + sx * r, y - sy * r, { steps: 2 }); };
  const place = (x, y, z, yaw = 0) => page.evaluate(([x, y, z, yaw]) => window.__bird.place(x, y, z, yaw), [x, y, z, yaw]);
  const sfx = name => page.evaluate(n => window.__sfx.includes(n), name);
  // in front of flower i, two body lengths back
  const toFlower = async i => { const s = await page.evaluate(i => window.__bird.spot(i), i); await place(s.x - Math.sin(s.yaw) * 6, s.y, s.z - Math.cos(s.yaw) * 6, s.yaw); };

  // the change: it tips up, the wings fold back, a round head and a long beak come out, and the garden grows up around it
  await step(20); await click(10); await step(60); await shot('bird-1'); await step(90); await shot('bird-2'); await step(260); await rest(); await step(10); await shot('bird-3');
  let v = await B(), c = await cap();
  must(await page.$eval('#birdc', e => !e.hidden), 'the controls show', {}); must(v.perch === 'home' && v.fly === 0, 'sitting on the home perch', v); must(c.includes('Hold Up'), 'tells him how to fly', c);

  // Up: it takes off; let go and it hovers right there
  await hold('[data-lift="1"]'); v = await until(q => q.y > 5, 'takes off'); await letGo(); await step(30); const at = await B(); await step(60); v = await B(); must(Math.hypot(v.x - at.x, v.y - at.y, v.z - at.z) < 0.3 && v.fly === 1, 'hovers in place', { at, v }); await shot('bird-hover');
  // push the stick to fly forward, sideways to turn, pull to fly backward
  await stick(0, 1); await step(25); v = await B(); must(v.z > at.z + 5 && Math.abs(v.x - at.x) < 0.5, 'flies forward', v); await letGo();
  const y0 = (await B()).yaw; await stick(1, 0); await step(20); v = await B(); must(v.yaw < y0 - 0.5, 'turns right', v); await letGo(); await step(20);
  await place(0, 10, -10, 0); await stick(0, -1); await step(40); v = await B(); must(v.z < -14, 'flies backward', v); await step(10); c = await cap(); must(c.includes('backward'), 'and says only hummingbirds can', c); await letGo();
  // it can't land on the ground
  await place(20, 3, 20, 0); await hold('[data-lift="-1"]'); await step(30); v = await B(); must(v.y > 1 && !v.perch, 'it stays up off the ground', v); c = await cap(); must(c.includes('too tiny to walk'), 'and says why', c); await letGo();

  // slow motion, from the front: the wing tips draw a figure eight
  await place(0, 8, 0, 0.3); await act('Slow motion'); await rest(); await step(130); await shot('bird-slow'); await act('Slow motion'); await rest(); await step(30);

  // drinking: fly in toward a red trumpet flower, slowly, and it starts by itself; pollen sticks to its forehead
  await toFlower(0); await stick(0, 0.5); v = await until(q => q.sip, 'drifts in to drink', 120, 1); await letGo(); await step(50); await shot('bird-sip');
  v = await until(q => q.sip && q.sip.done, 'drinks it up', 120); must(v.pollen === 'trumpet', 'pollen on its forehead', v); await step(2); c = await cap(); must(c.includes('pollen'), 'says so', c);
  await step(150); c = await cap(); must(c.includes('backward out'), 'tells him how to leave', c);
  await stick(0, -1); v = await until(q => !q.sip, 'backs out', 60, 2); await step(10); await letGo();
  // another kind of flower doesn't count; another trumpet does
  await toFlower(1); await stick(0, 0.5); await until(q => q.sip, 'a different flower', 120, 1); await letGo(); v = await until(q => q.sip && q.sip.done, 'drinks', 160); must(v.made === 0, 'the wrong pollen makes no seeds', v);
  await toFlower(3); await stick(0, 0.5); await until(q => q.sip, 'the same kind of flower', 120, 1); await letGo(); v = await until(q => q.sip && q.sip.done, 'drinks', 160); must(v.made === 1 && v.sprouts === 0, 'the right pollen makes seeds', v); await step(2); await shot('bird-seeds');

  // perching by the nest
  await page.evaluate(() => { const p = window.__bird.perches.find(q => q.id === 'nest'); window.__bird.place(p.x, p.y + 1.6, p.z, p.yaw); }); await hold('[data-lift="-1"]'); v = await until(q => q.perch === 'nest', 'lands on the twig', 60, 1); await letGo(); await step(60); v = await B(); must(v.perch === 'nest' && v.fly === 0, 'and rests', v); await shot('bird-nest');
  await act('Heartbeat'); await rest(); await step(20); must(await sfx('heart'), 'you can hear its heart', {}); c = await cap(); must(c.includes('slows down'), 'resting heart', c);
  // at night it sleeps deeply; waking up takes a moment
  await page.click('#daynight'); await rest(); v = await until(q => q.sleepK > 0.95, 'falls into its deep sleep', 400); await step(160); c = await cap(); must(c.includes('torpor'), 'says why', c); await shot('bird-sleep'); await page.click('#daynight'); await rest(); await step(80);

  // bird eyes
  await place(-4, 9, -12, 0.2); await step(20); await act('Bird eyes'); await rest(); await step(40); await shot('bird-eyes'); await act('Bird eyes'); await rest(); await step(40);

  // the blue jay comes three times: copying a hawk, hiding an acorn (an oak comes up), and its blue feathers
  for (const [k, word] of [['hawk', 'hawk'], ['acorn', 'acorn'], ['blue', 'blue paint']]) {
    await place(0, 6, 0, 0); await act('Call the blue jay'); await rest(); await step(2); must(await sfx('jay'), 'jay! jay!', {});
    await until(q => q.jay === k, 'the jay lands', 200); await step(30); c = await cap(); must(c.includes(word), 'it does its trick: ' + k, c); await shot('bird-jay-' + k);
    v = await until(q => q.jay === 'limb', 'and flies home', 500); if (k === 'acorn') must(v.trees === 1, 'an oak seedling comes up', v);
  }

  // another mode waits for it to come home
  await place(20, 8, 10, 1); await step(4); await click(0); await step(2); c = await cap(); must(c.includes('home perch'), 'goes home first', c); await step(400); must(await page.$eval('#birdc', e => e.hidden), 'the controls are put away', {});
  // and next time, there's the new flower he helped make
  await click(10); await step(420); v = await B(); must(v.sprouts === 1, 'a new flower came up', v);
  await page.reload(); await page.waitForFunction(() => window.__raf); await step(20); await click(10); await step(420); v = await B(); must(v.sprouts === 1, 'still there after reopening', v); await rest(); await step(5); await shot('bird-again');
};
