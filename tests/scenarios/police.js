// Jasper's idea: a police car, "with police car action items and similar interactivity as the racecar, tank, etc. newer
// ones in a way that is fun, engaging, and can teach." Changing into Car 7, driving with the real pedals and wheel,
// lights and siren (the traffic pulls over), radar on the speeding car (42 in a 35: 7 too fast), pulling it over for a
// friendly warning, choosing which problem to fix (ducks crossing, a kitten up a tree, a flat tire, a lost puppy), with the arrow and the
// steps to go, typing a problem of his own (what and where), the autopilot driving to a call and handing back when a pedal is touched, back to the station, and another mode waiting for it.
export default async ({ page, step, shot, act, click }) => {
  const st = () => page.evaluate(() => { const P = window.__police; return { x: P.p.x, z: P.p.z, v: P.p.v, yaw: P.p.yaw, call: P.call, stop: P.stop, traffic: P.traffic, cap: document.querySelector('#step').textContent, btns: [...document.querySelectorAll('#acts button')].filter(b => !b.hidden).map(b => b.textContent) }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 600, by = 5) => { for (let i = 0; i < max; i += by) { const v = await st(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await st())); };
  const rest = () => page.mouse.move(400, 60);
  const hold = async sel => { const b = await (await page.$(sel)).boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); };
  const letGo = async () => { await page.mouse.up(); await rest(); };
  const place = (x, z, yaw) => page.evaluate(([x, z, yaw]) => window.__police.place(x, z, yaw), [x, z, yaw]);

  // the change: the race car's shape, then a white body, windows with the officer, the light bar, the push bumper
  await step(20); await click(11); await step(60); await shot('police-1'); await step(380); await rest();
  let v = await st(); must(v.cap.includes('Police car mode') && v.btns.includes('Lights') && v.btns.includes('Radar') && v.btns.includes('Radio call'), 'police car mode, with its buttons', v);
  must(await page.$eval('#policec', e => !e.hidden), 'the wheel and pedals show', {});
  await shot('police-2');

  // drive with the real pedals
  await hold('#policec [data-pedal="go"]'); await step(50); await letGo(); v = await st(); must(v.v > 4 && v.cap.includes('miles an hour'), 'Go drives, and it says how fast', v);
  await step(40);

  // lights and siren: the traffic pulls over to the right and stops
  await place(18.6, 2, 0); await page.evaluate(() => window.__police.putCar(1, 70, -1)); await step(4);
  await act('Lights'); await step(10); await shot('police-lights');
  await act('Siren'); await rest(); v = await until(q => q.traffic[1].pull > 0.8 && q.traffic[1].mph === 0, 'the car close by pulls over and stops', 300);
  must(v.cap.includes('pull over'), 'says why', v.cap); await shot('police-siren');
  await act('Siren'); await act('Lights'); await rest(); await step(60);

  // radar: point at the speeding car
  await place(18.5, 10, Math.PI); await page.evaluate(() => window.__police.putCar(0, 40, 1)); await step(6);
  for (let i = 0; i < 20; i++) { await page.evaluate(() => window.__police.aimAt(0)); await step(2); }
  await act('Radar'); await rest(); await step(2); v = await st();
  must(v.cap.includes('42') && v.cap.includes('35') && v.cap.includes('7 too fast') && v.btns.includes('Pull over'), 'radar: 42 in a 35 is 7 too fast', v); await shot('police-radar');
  await act('Pull over'); await rest(); v = await until(q => q.traffic[0].mph === 0, 'the speeding car pulls over and stops', 300);
  must(/drive up/i.test(v.cap), 'drive up behind it', v.cap);
  await place(v.traffic[0].x, v.traffic[0].z + 6.5, Math.PI); await step(4);      // (Jasper drives up behind it)
  v = await until(q => q.stop && q.stop.phase === 'talk', 'the officer walks up', 100);
  v = await until(q => q.stop && q.stop.t > 3, 'talking', 100, 2); must(v.cap.includes('just a warning') && v.cap.includes('7 too fast'), 'a friendly warning, with the math', v.cap); await shot('police-warning');
  v = await until(q => !q.stop, 'back in the car', 300); must(v.traffic[0].warned && v.traffic[0].want === 35, 'the driver slows down to 35', v.traffic[0]);

  // the radio: Jasper's idea, "I'm going to be able to choose the problem that I have to fix". Dispatch lists the calls
  // with how far away each one is, and he picks. Each call has the arrow and the steps to go.
  const calls = await page.evaluate(() => window.__police.CALLS.map(c => c.at));
  const choose = async label => { await act('Radio call'); await rest(); await step(2); const items = await page.$$eval('#callCard .call-pick', b => b.map(x => x.textContent)); must(items.length === 4 && items.every(t => /\d+ steps away/.test(t)), 'four problems to choose from, each with how far', items); if (label === 'ducks') await shot('police-choose'); await page.click(`#callCard [data-call="${label}"]`); await rest(); await step(4); };
  const SPOT = { ducks: [2.6, -8.5], kitten: [3.2, -3], flat: [-2.6, -6], puppy: [3, -3] };
  for (const [n, id] of ['ducks', 'kitten', 'flat', 'puppy'].entries()) {
    await choose(id);
    v = await st(); must(v.call && v.call.id === id && v.call.phase === 'go' && v.cap.includes('Dispatch to Car 7'), 'a call from dispatch: ' + id, v);
    if (n === 0) { must(v.cap.includes('10-4'), '10-4', v.cap); await step(150); v = await st(); must(/\d+ steps to go/.test(v.cap), 'how many steps to go', v.cap); await shot('police-call'); }
    await place(calls[n][0] + SPOT[id][0], calls[n][1] + SPOT[id][1], 0); await step(6);
    v = await until(q => q.call.phase === 'help', 'arrived: ' + id, 100, 2);
    await step(id === 'ducks' ? 90 : id === 'puppy' ? 140 : 70); await shot('police-' + id);
    v = await until(q => q.call.phase === 'done', 'helped: ' + id, 400);
    must(v.cap.includes('next call') || v.cap.includes('Radio'), 'done, and what next', v.cap);
    await step(60);
  }
  // Jasper's change: "I'm going to tipe the problem". Dispatch reads it for what and where, even spelled the way it
  // sounds; one that sounds like a known call goes to that call, a new one asks where (if he didn't say), and the
  // officer goes, listens, writes it down and helps. First the reader, then every place a new call can go is drivable.
  const heard = await page.evaluate(() => ['a kiten is stuk in a tree', 'I like the lake', 'the hotle is on fier', 'Im tired', 'two tires are flat', 'a bad guy took my bike'].map(t => window.__police.hear(t)));
  must(heard[0].call === 'kitten' && heard[1].call === null && heard[1].place === 'lake' && heard[2].place === 'hotel' && heard[2].kind === 'fire' && !heard[3].call && heard[4].call === 'flat' && !heard[4].kind && heard[5].kind === 'took', 'dispatch understands what he types', heard);
  const spots = await page.evaluate(() => Object.entries(window.__police.PLACES).map(([id, pl]) => [id, window.__police.free(pl.at[0], pl.at[1])]));
  must(spots.every(([, b]) => b === null), 'every place a typed call can go is open ground', spots);
  const typeIt = async words => { await act('Radio call'); await rest(); await step(2); await page.fill('#callCard .call-text', words); await page.click('#callCard .call-send'); await rest(); await step(4); };
  await typeIt('a kiten is stuk');
  v = await st(); must(v.call && v.call.id === 'kitten' && v.cap.includes('Dispatch heard: "a kitten is stuck"'), 'a typed problem that sounds like a known call goes to that call, read back the way books spell it', v);
  await place(calls[1][0] + SPOT.kitten[0], calls[1][1] + SPOT.kitten[1], 0); await step(6);
  await until(q => q.call.phase === 'help', 'arrived at the typed kitten call', 100, 2); await until(q => q.call.phase === 'done', 'helped the kitten again', 400); await step(60);
  await typeIt('my frend fell off his bike');
  const where = await page.evaluate(() => ({ q: document.querySelector('#callCard .bc-q').textContent, items: [...document.querySelectorAll('#callCard .call-pick')].map(b => b.textContent), open: !document.querySelector('#callCard').hidden }));
  must(where.open && where.q.includes('"my friend fell off his bike". Where is it?') && where.items.length === 5 && where.items.every(t => /\d+ steps away/.test(t)), 'no place in it, so dispatch asks where', where);
  await shot('police-where');
  await page.click('#callCard [data-place="hotel"]'); await rest(); await step(4);
  v = await st(); must(v.call && v.call.id === 'typed' && v.call.kind === 'hurt' && v.cap.includes('Dispatch heard: "my friend fell off his bike", at the hotel'), 'a new call of his own, at the hotel', v);
  const hotelAt = await page.evaluate(() => window.__police.PLACES.hotel.at);
  await place(hotelAt[0] + 3, hotelAt[1] + 5, Math.PI / 2); await step(6);
  await until(q => q.call.phase === 'help', 'arrived at his call', 100, 2);
  await step(60); v = await st(); must(v.cap.includes('notebook') && v.cap.includes('my friend fell off his bike'), 'the officer listens and writes it down', v.cap);
  await step(60); v = await st(); must(v.cap.includes('ambulance'), 'help that fits the problem', v.cap); await shot('police-typed');
  // Jasper noticed that the ambulance was said to come and then didn't: now it drives out from Jasper Hospital, the
  // paramedics help, and it drives back and parks where it started. The fire truck comes from the fire station.
  const help = () => page.evaluate(() => ({ h: window.__police.help, parked: window.__police.parked }));
  const untilH = async (ok, why, max = 1400, by = 10) => { for (let i = 0; i < max; i += by) { const h = await help(); if (ok(h)) return h; await step(by); } throw new Error(why + ' ' + JSON.stringify(await help())); };
  let h = await untilH(q => q.h && q.h.phase === 'come', 'the ambulance sets off', 100, 5); must(h.h.kind === 'amb' && !h.parked[0], 'it\'s the ambulance, leaving the hospital', h);
  const left0 = h.h.left; await step(40); h = await help(); must(h.h.left < left0 - 10, 'it drives closer', { left0, h });
  v = await st(); must(/Here comes the ambulance! \d+ steps to go/.test(v.cap) || v.cap.includes('ambulance'), 'the steps it still has to go', v.cap);
  await untilH(q => q.h && q.h.phase === 'work', 'the ambulance arrives'); await step(70); await shot('police-ambulance');
  v = await until(q => q.call.phase === 'done', 'his problem fixed', 400); must(v.cap.includes('All better') && v.cap.includes('ambulance'), 'fixed, and the ambulance heads back', v.cap);
  h = await untilH(q => !q.h && q.parked[0], 'the ambulance parks back at the hospital');
  await step(20); await typeIt('fire at the lake');
  v = await st(); must(v.call.id === 'typed' && v.call.kind === 'fire' && v.call.at[0] === 36 && v.cap.includes('by the lake'), 'he said where, so it goes straight there', v);
  await place(36 + 3, -26 + 5, Math.PI); await step(6); await until(q => q.call.phase === 'help', 'arrived at the fire call', 100, 2);
  h = await untilH(q => q.h && q.h.phase === 'come', 'the fire truck sets off', 200, 5); must(h.h.kind === 'truck' && !h.parked[1], 'it\'s the fire truck, leaving the fire station', h);
  await untilH(q => q.h && q.h.phase === 'work', 'the fire truck arrives'); await step(80); await shot('police-firetruck');
  v = await until(q => q.call.phase === 'done', 'the fire is out', 400); must(v.cap.includes('Fire out'), 'fire out, and the truck heads back', v.cap);
  await untilH(q => !q.h && q.parked[1], 'the fire truck parks back at the station');
  // Jasper's idea: "Jasper said he would like a autopilot". From the station, it drives itself to the call
  await step(60); await act('Back to the station'); await rest(); await step(20);
  await act('Autopilot'); await rest(); await step(4); v = await st(); must(await page.evaluate(() => window.__police.auto) && v.cap.includes('Autopilot'), 'autopilot on', v.cap);
  await choose('kitten');
  await step(110); v = await st(); must(v.v > 3 && await page.evaluate(() => window.__police.auto), 'it drives itself', v); await shot('police-autopilot');
  v = await until(q => q.call.phase === 'help', 'the autopilot drives all the way to the kitten', 1200, 10);
  v = await until(q => q.call.phase === 'done', 'helped', 400);
  await step(60); await act('Radio call'); await rest(); await step(2); await page.click('#callCard [data-call="flat"]'); await rest(); await step(80);
  await hold('#policec [data-pedal="brake"]'); await step(6); await letGo(); v = await st(); must(!(await page.evaluate(() => window.__police.auto)) && v.cap.includes('Autopilot off'), 'touching a pedal takes over', v.cap);
  // back to the station
  await step(60); await act('Back to the station'); await rest(); v = await until(q => Math.hypot(q.x, q.z) < 0.01 && !q.btns.includes('Back to the station'), 'home at the station', 60); await step(10); await shot('police-home');

  // another mode waits until it's home
  await place(16, -20, 0); await step(2); await click(1); await step(2); v = await st(); must(v.cap.includes('police station'), 'goes back to the station first', v.cap);
  await step(400); must(await page.$eval('#policec', e => e.hidden), 'the controls are put away', {}); await shot('police-robot');
  console.log('police ok');
};
