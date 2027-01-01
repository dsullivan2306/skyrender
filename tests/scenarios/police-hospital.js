// Jasper's idea: "I'm going to go in the hospital". The police car parks by Jasper Hospital's front doors, the officer
// walks around the car and in, and he walks them around with the stick: hand gel, checking in for a visitor sticker, the
// fish, the check-up one part at a time (heart, knee, how tall), the X-ray, the babies, someone resting with a cast, and
// back out to the police car.
export default async ({ page, step, shot, act, click }) => {
  const st = () => page.evaluate(() => { const P = window.__police; return { visit: P.visit, ward: P.ward, cap: document.querySelector('#step').textContent, btns: [...document.querySelectorAll('#acts button')].filter(b => !b.hidden).map(b => b.textContent), stick: !!document.querySelector('#walkc') && !document.querySelector('#walkc').hidden, wheel: !document.querySelector('#policec').hidden }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const until = async (ok, why, max = 600, by = 5) => { for (let i = 0; i < max; i += by) { const v = await st(); if (ok(v)) return v; await step(by); } throw new Error(why + ' ' + JSON.stringify(await st())); };
  const rest = () => page.mouse.move(400, 60);
  // push the stick toward a spot until the officer gets there (the camera never turns: up walks up the screen)
  const walkTo = async (x, z, why, via = []) => {
    for (const [vx, vz] of via) await walkTo(vx, vz, why + ' (on the way)');
    const s = await (await page.$('#walkc .stick')).boundingBox(), cx = s.x + s.width / 2, cy = s.y + s.height / 2;
    await page.mouse.move(cx, cy); await page.mouse.down();
    for (let i = 0; i < 160; i++) {
      const w = (await st()).ward, dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz);
      if (d < 0.25) break;
      await page.mouse.move(cx - dx / d * s.width * 0.35, cy - dz / d * s.height * 0.35); await step(2);
    }
    await page.mouse.up(); await rest(); await step(2);
    const w = (await st()).ward; must(Math.hypot(x - w.x, z - w.z) < 0.6, 'walked to ' + why, w);
  };
  const use = async (label, why) => { const v = await st(); must(v.btns.includes(label), why, v.btns); await act(label); await rest(); };

  await step(20); await click(11); await step(440); await rest();
  // park by the front doors: the trunk faces them, so the officer walks around the car
  await page.evaluate(() => window.__police.place(4, 50.5, Math.PI)); await step(10);
  let v = await st(); must(v.cap.includes('Go in the hospital') && v.btns.includes('Go in the hospital'), 'by the hospital, the button shows', v);
  await use('Go in the hospital', 'go in');
  await step(30); await shot('police-hosp-walk');
  v = await until(q => q.visit && q.visit.phase === 'inside', 'the officer walks in', 200);
  await step(12); v = await st();
  must(v.stick && !v.wheel && v.btns.includes('Back to the police car') && !v.btns.includes('Radar'), 'inside: the walking stick, not the wheel; only the inside buttons', v);
  must(v.cap.includes('front desk'), 'says where to start', v.cap); await shot('police-hosp-in');

  await walkTo(-1.6, 1.9, 'the hand gel'); await use('Clean hands', 'hand gel'); await step(4); must((await st()).cap.includes('germs'), 'gel stops germs', {});
  await step(30); await walkTo(6.5, 2.3, 'the front desk'); await use('Check in', 'check in'); await step(4);
  v = await st(); must(v.ward.badge && v.cap.includes('visitor sticker'), 'a visitor sticker', v); await shot('police-hosp-desk');
  await use('Which way?', 'ask the way'); await step(2); must((await st()).cap.includes('colored line'), 'follow a colored line', {});

  // the check-up, one part each tap
  await walkTo(7.5, 8.9, 'the doctor', [[3, 2.3], [3, 6.6], [7.5, 6.6]]); await use('Listen to my heart', 'the heart'); await step(50);
  v = await st(); must(v.ward.act === 'heart' && v.cap.includes('70 times a minute'), 'lub-dub', v); await shot('police-hosp-heart');
  await until(q => !q.ward.act, 'the heart check ends', 200);
  await use('Tap my knee', 'the knee'); await step(36); await shot('police-hosp-knee'); must((await st()).cap.includes('spine'), 'the knee kicks by itself', {});
  await until(q => !q.ward.act, 'the knee check ends', 200);
  await use('How tall am I?', 'how tall'); await step(60); v = await st(); must(v.cap.includes('72 inches'), '6 feet is 72 inches', v.cap); await shot('police-hosp-tall');
  await until(q => !q.ward.act, 'measured', 200);
  await walkTo(7.5, 8.9, 'the doctor again'); await use('Say thank you', 'thanks');

  // the X-ray, the babies, and someone resting
  await walkTo(3.4, 10.2, 'the X-ray', [[7.5, 6.6], [2.5, 6.6], [2.5, 8.5]]); await use('Look at the X-ray', 'the X-ray'); await step(30);
  v = await st(); must(v.ward.look === 'xray' && v.cap.includes('3 bones'), 'bones show white', v); await shot('police-hosp-xray');
  await until(q => !q.ward.look, 'done looking', 200);
  await walkTo(-2.5, 8.8, 'the babies', [[2.5, 8.5], [2.5, 6.6], [-2.5, 6.6]]); await use('Look at the babies', 'the babies'); await step(30);
  must((await st()).cap.includes('name band'), 'tiny name bands', {}); await shot('police-hosp-babies');
  await until(q => !q.ward.look, 'done looking', 200);
  await walkTo(-7.5, 8.8, 'the resting room', [[-2.5, 6.6], [-7.5, 6.6]]); await use('Say hi', 'say hi'); await step(6);
  must((await st()).cap.includes('cast'), 'a cast holds the bone still', {}); await shot('police-hosp-rest');

  // back out to the police car
  await use('Back to the police car', 'leave'); v = await until(q => !q.visit, 'walks back and gets in', 300);
  await step(6); v = await st(); must(v.wheel && !v.stick && v.btns.includes('Radar') && v.cap.includes('Back in the police car'), 'driving again', v);
  await shot('police-hosp-back');
  console.log('police hospital ok');
};
