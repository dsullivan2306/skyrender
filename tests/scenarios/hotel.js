// Jasper's idea: "Jasper would like a hotel near soubien lake ; he wants to be able to go into as the driver of the race
// car." Drive to the hotel (the valley comes out, the car pulls up under the canopy), Go inside (the driver climbs out,
// helmet off, around the front of the car and in), walking with the real stick, the locked door, checking in, the
// elevator up, the key card, the bed, his wife (who plays baseball), going to sleep and waking up, the family asleep next door, the window over the lake, the ice machine, the do-not-disturb room, down again,
// back out to the car, back to the raceway, and another mode waiting for it.
export default async ({ page, step, shot, act, click }) => {
  const st = () => page.evaluate(() => ({ trip: window.__race.trip, inside: window.__race.inside, cap: document.querySelector('#step').textContent, btns: [...document.querySelectorAll('#acts button')].filter(b => !b.hidden).map(b => b.textContent), x: window.__race.r.x, z: window.__race.r.z }));
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 600, by = 5) => { for (let i = 0; i < max; i += by) { const v = await st(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await st())); };
  const rest = () => page.mouse.move(400, 60);
  const go = async (x, z, f) => { await page.evaluate(([x, z, f]) => window.__race.go(x, z, f), [x, z, f]); await step(3); };
  await step(20); await click(9); await step(420); await rest();
  let v = await st(); must(v.btns.includes('Drive to the hotel'), 'the race car can drive to the hotel', v.btns);

  // to Soubien Lake: the track goes away, the valley comes out, and the car pulls up under the canopy
  await act('Drive to the hotel'); await rest();
  v = await until(q => q.trip && q.trip.phase === 'arrive', 'on the way'); await step(30); await shot('hotel-arrive');
  v = await until(q => q.trip.phase === 'parked', 'parked by the doors');
  must(v.btns.includes('Go inside') && v.btns.includes('Back to the raceway') && !v.btns.includes('Race friends') && !v.btns.includes('Pit stop'), 'only the hotel buttons', v.btns);
  must(await page.$eval('#racec', e => e.hidden), 'the wheel and pedals are put away', {});
  await step(10); await shot('hotel-parked');

  // the driver climbs out, takes the helmet off, walks around the front of the car and in
  await act('Go inside'); await rest();
  v = await until(q => q.trip.phase === 'exit' && q.trip.t > 1.75, 'climbing out', 100, 1); must(v.trip.out, 'the driver is out of the car', v.trip); c = v.cap; await shot('hotel-climb');
  v = await until(q => q.trip.phase === 'inside', 'in through the doors', 300);
  must(await page.$eval('#walkc', e => !e.hidden), 'the walking stick shows', {});
  must(v.cap.includes('front desk') && v.btns.includes('Back to the race car'), 'the lobby, and the way out', v);
  await step(4); await shot('hotel-lobby');

  // walk with the real stick: up and to the left of the screen, toward the front desk
  const b = await (await page.$('#walkc [data-walk]')).boundingBox(), sx = b.x + b.width / 2, sy = b.y + b.height / 2, sr = b.width / 2 - 22;
  const p0 = v.inside; await page.mouse.move(sx, sy); await page.mouse.down(); await page.mouse.move(sx - sr * 0.7, sy - sr * 0.7, { steps: 3 }); await step(20); await page.mouse.up(); await rest(); await step(2);
  v = await st(); must(v.inside.z > p0.z + 1 && v.inside.x > p0.x + 1, 'the stick walks up the screen, and left is left', { p0, p: v.inside });

  // no key yet: room 204 is locked
  await go(-4, 9.4, 1); v = await st(); must(v.btns.includes('Room 1004'), 'at room 1004', v.btns);
  await act('Room 1004'); await step(2); v = await st(); must(v.cap.includes('Locked') && !v.inside.open, 'locked without a key', v);
  await go(4.2, 6.4, 0); v = await st(); must(v.btns.includes('Check in'), 'at the front desk', v.btns);
  await act('Check in'); await step(4); v = await st(); must(v.inside.key && v.cap.includes('floor 10'), 'a key card for room 1004, on floor 10', v); await shot('hotel-desk');

  // the elevator: one ding going up
  await go(-5.5, 10.6, 0); await act('Ride up to floor 10'); await step(4); v = await st(); must(v.inside.act === 'lift', 'riding the elevator', v.inside);
  await step(40); v = await st(); const n1 = v.inside.at; await step(14); v = await st(); must(n1 > 1 && v.inside.at > n1 && v.inside.at <= 10, 'the number over the doors counts the floors going by', { n1, at: v.inside.at }); await shot('hotel-lift');
  for (let i = 0; i < 60 && (await st()).inside.act; i += 2) { await step(2); } v = await until(q => q.inside.floor === 10 && !q.inside.act, 'up on floor 10', 200); must(v.cap.includes('1004'), 'floor 10: find room 1004', v.cap); await shot('hotel-floor2');
  await go(-4, 9.4, 1); await act('Tap your key card'); v = await until(q => q.inside.open, 'the door opens with the key card', 100, 2); await step(10); await shot('hotel-door');
  must(!(await st()).btns.includes('Tap your key card'), 'nothing left to do at an open door', {});
  // in the room: the bed, and the window over the lake
  await go(-2.4, 6.0, 1); await act('Bounce on the bed'); await step(28); v = await st(); must(v.inside.act === 'bed', 'bouncing', v.inside); await shot('hotel-bed');
  v = await until(q => !q.inside.act, 'done bouncing', 120);
  // Jasper's ideas: his wife is here (a pit crew member who plays baseball), and they can go to sleep
  await go(-5.4, 4.6, 1); v = await st(); must(v.btns.includes('Say hi'), 'his wife is in the room', v.btns);
  await act('Say hi'); await step(4); v = await st(); must(v.cap.includes('baseball') && v.inside.act === 'catch', 'she plays baseball: watch her catch', v); await step(40);
  await go(-4.3, 3.2, 1); await act('Go to sleep'); await step(60); v = await st(); must(v.inside.asleep, 'asleep in bed', v); await shot('hotel-sleep');
  v = await until(q => !q.inside.act, 'good morning', 200); must(!v.inside.asleep && v.cap.includes('morning'), 'and then it is morning', v.cap);
  // and in room 1002 next door, a family asleep
  await go(4, 9.4, 1); await step(6); await shot('hotel-family');
  await go(-6.4, 3.6, 1); await act('Look at the lake'); for (let i = 0; i < 40; i++) await step(1);
  v = await st(); must(v.inside.look && v.cap.includes('Soubien Lake'), 'looking out over Soubien Lake', v); await shot('hotel-window');
  await step(80);
  // the hallway: the ice machine, and someone sleeping in room 202
  await go(6.0, 10.6, 1); await act('Get some ice'); await step(2); v = await st(); must(v.cap.includes('ice machine'), 'ice', v.cap);
  await go(4, 9.4, 1); await act('Room 1002'); await step(2); v = await st(); must(v.cap.includes('Do not disturb') && v.cap.includes('two kids'), 'shh, a family is sleeping', v.cap);
  // down again: two dings going down
  await go(-5.5, 10.6, 1); await act('Ride down to floor 1'); v = await until(q => q.inside.floor === 1 && !q.inside.act, 'back down in the lobby', 200);

  // back out to the race car: helmet on, climb in
  await act('Back to the race car'); await rest();
  v = await until(q => q.trip.phase === 'back' && q.trip.t > 1.2, 'walking back out', 200, 2); await shot('hotel-out');
  v = await until(q => q.trip.phase === 'parked', 'back in the car', 300); must(!v.trip.out, 'the driver is back in', v.trip);
  must(await page.$eval('#walkc', e => e.hidden), 'the walking stick is put away', {});
  await act('Back to the raceway'); await rest(); v = await until(q => !q.trip, 'home to the raceway', 100);
  must(v.x === 0 && v.z === 0 && v.btns.includes('Race friends') && v.btns.includes('Drive to the hotel'), 'on the start line, race buttons back', v);
  await step(20); await shot('hotel-home');

  // another mode, while he's inside: the driver comes out first, then it changes
  await act('Drive to the hotel'); await rest(); await until(q => q.trip && q.trip.phase === 'parked', 'parked again');
  await act('Go inside'); await rest(); await until(q => q.trip.phase === 'inside', 'inside again', 300);
  await click(1); await step(10); await step(400); v = await st();
  must(!v.trip && await page.$eval('#walkc', e => e.hidden), 'the hotel trip ends before changing', v);
  console.log('hotel ok');
};
let c;
