// Jasper's idea: "Jasper said he would like a new car and a new bird" (the car: a race car). Uses the real controls on
// the screen: the Go and Brake pedals and the steering wheel. Checks that holding Go alone drives (it steers itself),
// that too fast a bend slides wide into the gravel and a careful one doesn't, the pit stop (crew in, four wheels off
// and on, rain tires in the rain), the driver's wife in the pit crew (tap to find her), racing friends (five lights, then go), the big wreck when he bumps a friend, deciding about the ambulance (both ways), the driver inside Jasper Hospital, the soft crash and the fix, and that other
// modes wait for it to come back to the start line.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const R = () => page.evaluate(() => { const { r, C, friends, track } = window.__race; return { x: r.x, z: r.z, yaw: r.yaw, v: r.v, i: r.i, off: r.off, surf: r.surf, slide: r.slide, auto: r.auto, pit: r.pit && { t: r.pit.t, off: r.pit.off }, crash: r.crash && r.crash.phase, race: r.race && r.race.phase, lit: r.race && r.race.lit, tires: r.tires, lap: r.lap, jack: r.jack, broke: r.broke, draft: r.draft, st: r.st, C: { ...C }, friends, N: track.N, crew: track.crew.map(p => ({ x: p.position.x, z: p.position.z })) }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 1200, by = 5) => { for (let i = 0; i < max; i += by) { const v = await R(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await R()) + ' ' + await cap()); };
  const rest = () => page.mouse.move(400, 60);
  const hold = async sel => { const b = await (await page.$(sel)).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); };
  const letGo = async () => { await page.mouse.up(); await rest(); };
  const place = (i, off, v) => page.evaluate(([i, off, v]) => window.__race.place(i, off, v), [i, off, v]);

  // the change: the back half swings forward into side pods, the wings flip under, wheels slide out, tires pump up
  await step(20); await click(9); await step(60); await shot('race-1'); await step(75); await shot('race-2'); await step(260); await rest(); await step(10); await shot('race-3');
  let v = await R(), c = await cap();
  must(await page.$eval('#racec', e => !e.hidden), 'the controls show', {}); must(v.x === 0 && v.z === 0 && v.v === 0, 'on the start line', v); must(c.includes('Hold Go'), 'tells him how to drive', c);

  // Go: it picks up speed and steers itself around; too fast, so the first bend slides it wide into the gravel
  await hold('[data-pedal="go"]'); v = await until(q => q.v > 18, 'gets going'); must(Math.abs(v.off) < 1, 'straight down the middle', v); await shot('race-go');
  v = await until(q => q.slide > 0.5, 'too fast for the bend, so it slides'); c = await cap(); must(c.includes('Too fast') || c.includes('squeeze') || c.includes('bend'), 'says why', c);
  v = await until(q => q.surf === 'gravel', 'runs wide into the gravel'); await step(6); await shot('race-gravel'); c = await cap(); must(c.includes('gravel'), 'the gravel slows it', c);
  v = await until(q => q.surf === 'road' && q.v > 10, 'finds its way back to the road by itself', 600); await letGo();
  // Brake stops it
  await hold('[data-pedal="brake"]'); v = await until(q => q.v < 0.1, 'brakes', 200); await letGo();
  // a careful lap: easing off before the bends keeps it on the road
  await place(0, 0, 0);
  let off = 0; for (let k = 0; k < 900; k++) { const q = await page.evaluate(() => { const g = window.__race, p = g.track.P[g.r.i]; g.C.go = g.r.v < p.vmax * 0.92; g.C.brake = g.r.v > p.vmax + 0.5; return { i: g.r.i, lap: g.r.lap, off: g.r.off, surf: g.r.surf }; }); if (q.surf !== 'road') off++; if (q.lap > 0) break; await step(4); }
  v = await R(); must(v.lap > 0 && off === 0, 'a careful lap, all on the road', { v, off }); await page.evaluate(() => { const C = window.__race.C; C.go = C.brake = false; });
  // the steering wheel: turning it right goes right
  await place(0, 0, 8); const y0 = (await R()).yaw; { const b = await (await page.$('[data-wheel]')).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 50, y, { steps: 2 }); await step(12); v = await R(); must(v.C.steer > 0.5 && v.yaw < y0 - 0.15, 'the wheel steers right', v); await letGo(); await step(2); v = await R(); must(v.C.steer === 0 && !v.C.held, 'and springs back', v); }

  // a pit stop in the rain: it drives itself in, the crew runs out, wheels off, rain tires on
  await act('Rain'); await rest(); await place(480, 0, 12); await act('Pit stop'); await rest(); await step(1); c = await cap(); must(c.includes('box, box'), 'the radio call', c);
  v = await until(q => q.pit, 'drives itself into the pits', 800); must(Math.abs(v.x - 11) < 1.5 && Math.abs(v.z) < 1.5, 'stops in its box', v);
  v = await until(q => q.pit && q.pit.off > 0.98, 'the wheels come off', 100, 1); must(v.jack > 0.9, 'up on the jacks', v); must(v.crew.every(p => Math.hypot(p.x - 11, p.z) < 6.5), 'the crew is all there', v.crew); await shot('race-pit');
  // Jasper's idea: the driver's wife is on the pit crew with a phone, and he can find her. Tap a crew member, then her
  const tap = async who => { const q = await page.evaluate(w => window.__race.screenOf(w), who); await page.mouse.click(q.x, q.y); await rest(); await step(2); return cap(); };
  c = await tap(5); must(/jack|tire changer|stop sign/.test(c) && c.includes('find the driver'), 'a crew member says their job', c);
  c = await tap('wife'); must(c.includes("driver's wife") && await page.evaluate(() => window.__race.found()) === 1, 'and there she is, with her phone', c); await shot('race-wife');
  v = await until(q => !q.pit, 'and down again', 200); must(v.tires === 'rain', 'rain tires for the rain', v); await step(6); await shot('race-rain');
  await act('Rain'); await rest();

  // racing friends: nobody moves until all five lights go out
  await act('Race friends'); await rest(); await step(30); v = await R(); must(v.race === 'lights' && v.friends.every(f => f.on), 'lined up on the grid', v);
  await hold('[data-pedal="go"]'); v = await until(q => q.lit === 5, 'five red lights'); must(v.v === 0 && v.friends.every(f => f.v === 0), 'everyone waits', v); await step(2); await shot('race-lights');
  v = await until(q => q.race === 'go', 'lights out'); c = await cap(); must(c.includes('GO'), 'go!', c); await step(60); v = await R(); must(v.friends.every(f => f.v > 5), 'everyone races', v); await shot('race-friends');
  await letGo(); await act('Stop racing'); await rest(); await step(4); v = await R(); must(!v.race && v.friends.every(f => !f.on), 'the friends go home', v);

  // Jasper's change: "Instead of going through the cars it’s going to have a biiiiiiiiiiiiiiiiiiig wreck!!!!"
  await act('Race friends'); await rest(); v = await until(q => q.race === 'go', 'lights out again', 600); await step(40);
  // Jasper's next change: "If I Jasper spins the steering wheel just gently it will not have any 😱 wreck": a gentle touch is a tap
  await page.evaluate(() => { const g = window.__race, f = g.friends[1]; g.place(f.p - 1, f.off + 1.5, f.v); g.r.lap = Math.floor(f.p / g.track.N); });
  await step(3); v = await R(); let taps = await page.evaluate(() => window.__race.taps); c = await cap();
  must(!v.crash && taps === 1 && c.includes('tap'), 'gently: just a tap, no wreck', { crash: v.crash, taps, c }); await shot('race-tap'); await step(20); v = await R(); must(!v.crash && v.race === 'go', 'and the race goes on', v);
  // steering in hard is still a big wreck
  await page.evaluate(() => { const g = window.__race, f = g.friends[1], T = g.track; g.place(f.p, f.off + 2.6, f.v); g.r.lap = Math.floor(f.p / T.N); const a = T.at(f.p, f.off + 2.6, {}), b = T.at(f.p + 6, f.off, {}); g.r.yaw = Math.atan2(b.x - a.x, b.z - a.z); });
  v = await until(q => q.crash === 'wreck', 'a big wreck, not driving through', 20, 1); await step(8);
  let w = await page.evaluate(() => ({ shards: window.__race.shards, flag: window.__race.flag, friends: window.__race.friends }));
  must(w.shards > 10 && w.flag === 'c23a2e' && w.friends.filter(f => f.wreck).length === 1, 'pieces fly, and the red flag', w); c = await cap(); must(c.includes('wreck'), 'says so', c); await shot('race-wreck');
  // Jasper decides: is it big enough for the ambulance? This time, no: the driver is OK
  const crashNow = () => page.evaluate(() => window.__race.crash), visible = () => page.evaluate(() => [...document.querySelectorAll('#acts button')].filter(b => !b.hidden && getComputedStyle(document.querySelector('#acts')).visibility !== 'hidden').map(b => b.textContent));
  for (let i = 0; i < 120 && !(await crashNow()).ask; i += 5) await step(5);
  let k = await crashNow(), btns = await visible(); must(k.ask && btns.includes('Send the ambulance') && btns.includes('Driver is OK') && !btns.includes('Race friends'), 'he decides: ambulance or OK', { k, btns });
  await step(20); must((await crashNow()).ask, 'it waits for him', {});
  await act('Driver is OK'); await rest(); await step(4); c = await cap(); must(c.includes('OK') && c.includes('doctor'), 'the driver is OK, and the doctor checks anyway', c);
  await step(60); v = await R(); must(v.friends.every(f => f.wreck || f.v < 1), 'everyone else stops for the red flag', v.friends); c = await cap(); must(c.includes('OK'), 'both drivers are OK', c);
  w = await page.evaluate(() => window.__race.friends); must(w.some(f => f.arm), 'the other driver waves a thumbs up', w); await shot('race-wreck-ok');
  v = await until(q => q.pit, 'to the pits to fix it', 300); must(!v.race && v.friends.every(f => !f.on && !f.wreck), 'the race is over', v);
  w = await page.evaluate(() => ({ shards: window.__race.shards, flag: window.__race.flag })); must(w.shards === 0 && w.flag === 'e0b82e', 'tidied up', w);
  v = await until(q => !q.pit, 'fixed', 200); must(v.broke === 0, 'good as new', v);

  // ride along
  await place(20, 0, 12); await act('Ride along'); await rest(); await step(6); await shot('race-ride'); await act('Ride along'); await rest(); await step(4);

  // into the tire wall: a soft crash, the driver's fine, and the crew fixes it
  await place(96, -4, 20); await page.evaluate(() => { const g = window.__race; g.r.yaw -= 0.5; g.C.held = true; g.C.steer = 0.4; });
  v = await until(q => q.crash, 'into the tire wall', 100, 1); await page.evaluate(() => { const C = window.__race.C; C.held = false; C.steer = 0; }); await step(14); await shot('race-crash');
  // this time he sends the ambulance: it drives in, the paramedics check the driver, and off to Jasper Hospital
  for (let i = 0; i < 120 && !(await crashNow()).ask; i += 5) await step(5);
  c = await cap(); must(c.includes('You decide'), 'asks him', c); await shot('race-ask');
  await act('Send the ambulance'); await rest();
  for (let i = 0; i < 300 && (await crashNow()).amb < 5.2; i += 5) await step(5);
  c = await cap(); must(c.includes('paramedics'), 'the paramedics hop out', c); await shot('race-ambulance');
  for (let i = 0; i < 300 && (await crashNow()).amb < 7.6; i += 5) await step(5);
  k = await crashNow(); must(k.out, 'the driver is out, being checked', k); c = await cap(); must(c.includes('finger'), 'wiggle your fingers', c); await shot('race-checkup');
  // Jasper's idea, "I'm going to go in the hospital": the ambulance brings the driver inside Jasper Hospital, and he walks
  // the driver around with the stick: a name band at the front desk (the paramedics tell the nurse what happened, then
  // wave and head out), and the doctor's check-up, which measures the driver: 5 feet 6 inches is 66 inches
  const W = () => page.evaluate(() => ({ w: window.__race.ward, btns: [...document.querySelectorAll('#acts button')].filter(b => !b.hidden).map(b => b.textContent), stick: !!document.querySelector('#walkc') && !document.querySelector('#walkc').hidden, busy: document.body.classList.contains('busy') }));
  const untilW = async (ok, why, max = 600) => { for (let i = 0; i < max; i += 5) { const q = await W(); if (ok(q)) return q; await step(5); } throw new Error(why + ' ' + JSON.stringify(await W()) + ' ' + await cap()); };
  let h = await untilW(q => q.w, 'in Jasper Hospital', 300); await step(12); h = await W(); c = await cap();
  must(h.w.who === 'driver' && h.w.medics === 2 && h.stick && !h.busy && h.btns.includes('Back to the race') && !h.btns.includes('Race friends'), 'inside: the driver, the paramedics, the stick', h);
  must(c.includes('paramedics') && c.includes('front desk'), 'says where to go', c); await shot('race-hosp-in');
  await page.evaluate(() => window.__race.goWard(5.2, 2.3)); await step(4); h = await W(); must(h.btns.includes('Check in'), 'at the desk', h);
  await act('Check in'); await rest(); await step(8); h = await W(); c = await cap(); must(h.w.badge && c.includes('name band'), 'a name band for the wrist', { h, c }); await shot('race-hosp-desk');
  await untilW(q => q.w.medics === 0, 'the paramedics head back out', 200);
  await page.evaluate(() => window.__race.goWard(7.5, 8.9)); await step(4);
  for (const part of ['Listen to my heart', 'Tap my knee']) { await act(part); await rest(); await step(4); await untilW(q => !q.w.act, part + ' done', 300); await step(2); }
  await act('How tall am I?'); await rest(); await step(60); c = await cap(); must(c.includes('66 inches'), '5 feet 6 inches is 66 inches', c); await shot('race-hosp-tall');
  await untilW(q => !q.w.act, 'measured', 200); await step(2); await act('Say thank you'); await rest(); await step(2); c = await cap(); must(c.includes('head to toe'), 'checked from head to toe', c);
  await act('Back to the race'); await rest();
  v = await until(q => q.pit, 'in the pits to be fixed', 400); v = await until(q => !q.pit, 'fixed', 200); must(v.broke === 0 && v.tires === 'slick', 'good as new', v);

  // another mode waits for it to get back to the start line
  await step(90); await place(200, 0, 10); await step(2); await click(1); await step(2); c = await cap(); must(c.includes('start line'), 'goes back first', c); await step(400);
  must(await page.$eval('#racec', e => e.hidden), 'the controls are put away', {}); v = await R(); must(v.x === 0 && v.z === 0, 'back at the start', v); await rest(); await step(5); await shot('race-robot');
};
