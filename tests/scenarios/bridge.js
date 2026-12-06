// Plan a bridge, test it, fix it. Snowmelt Creek stops the tank. At the bridge spot he plans a bridge (made of, shape,
// what holds up the middle); it goes up piece by piece and the tank tests it by driving across slowly. Thin planks
// laid flat sag, and the driver backs off safely; the notebook remembers. Logs in triangles on a stone pillar hold,
// and the tank crosses to the deer. Also checks the strength of every plan against the rule it teaches.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const T = () => page.evaluate(() => { const t = window.__tank.t; return { x: t.x, z: t.z, y: t.y, test: t.test && t.test.phase, auto: !!t.auto, block: t.block }; });
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const shown = label => page.evaluate(l => [...document.querySelectorAll('#acts button')].some(b => b.textContent === l && !b.hidden && b.offsetParent), label);
  const rest = () => page.mouse.move(400, 60);
  const pick = async l => { await page.click(`#bridgeCard button:text-is("${l}")`); };
  const notebook = () => page.$$eval('#bridgeCard .bc-nb li', l => l.map(e => e.textContent));

  // the rule: 12 is what a tank needs. Planks 1, logs 2, steel 5; flat 1, arch 3, triangles 4; a pillar 4 times
  const rule = await page.evaluate(() => { const s = window.__creek.strength, ok = []; for (const mat of ['planks', 'logs', 'steel']) for (const shape of ['flat', 'arch', 'truss']) for (const pier of ['no', 'yes']) if (s({ mat, shape, pier }) >= window.__creek.NEED) ok.push(mat + ' ' + shape + ' ' + pier); return ok; });
  must(rule.length === 9 && !rule.includes('planks flat yes') && !rule.includes('steel flat no') && rule.includes('steel truss no'), 'some plans hold and some do not', rule);

  await step(20); await click(8); await step(420); await rest();
  const S = await page.evaluate(() => window.__creek.SITE);
  // the creek stops it
  await page.evaluate(s => window.__tank.place(s.x + 10, s.z - 12, 0), S); await page.evaluate(() => Object.assign(window.__tank.C, { mode: 'levers', L: 0.8, R: 0.8 })); await step(80);
  let v = await T(), c = await cap(); must(v.block === 'river' && c.includes('too deep and fast'), 'the creek stops it', { v, c });
  await page.evaluate(() => Object.assign(window.__tank.C, { L: 0.5, R: 0.5, mode: 'stick' })); await step(20);
  // the bridge spot
  await page.evaluate(s => window.__tank.place(s.x + 2, s.z - 12, 0), S); await step(30);
  c = await cap(); must(c.includes('The bridge spot'), 'the bridge spot', c); must(await shown('Plan a bridge'), 'the button', {});
  await shot('bridge-spot');
  // try 1: thin planks, flat, nothing in the middle
  await act('Plan a bridge'); await step(2); must(await page.$eval('#bridgeCard', e => !e.hidden), 'the plan', {});
  await pick('Planks'); await pick('Flat'); await pick('Nothing'); await shot('bridge-plan');
  await act('Build it and test it'); await rest();
  v = await (async () => { for (let i = 0; i < 600; i += 4) { const q = await T(); if (q.test === 'back') return q; await step(4); } return T(); })();
  must(v.test === 'back', 'it sags, and the driver backs off', v); c = await cap(); must(c.includes('sagging too much'), 'says so', c); await step(6); await shot('bridge-sag');
  for (let i = 0; i < 400 && (await T()).test; i += 10) await step(10);
  v = await T(); must(v.z + 1.75 < S.z - 7, 'safe back on the bank', v);
  // try 2: logs, triangles, a stone pillar
  await act('Change the bridge'); await step(2);
  must((await notebook())[0] === 'Planks, flat, nothing in the middle: it sagged too much.', 'the notebook remembers', await notebook());
  await pick('Logs'); await pick('Triangles'); await pick('Stone pillar'); c = await page.$eval('#bridgeCard .bc-tip', e => e.textContent); must(c.includes('halves the gap'), 'tells what a pillar does', c);
  await act('Build it and test it'); await rest();
  let mid = false;
  for (let i = 0; i < 900; i += 5) { const q = await T(); if (!mid && q.test === 'go' && q.z + 1.75 > S.z - 1) { mid = true; await shot('bridge-test'); } if (!q.test && !q.auto && q.z > S.z) break; must(q.test !== 'back', 'this one holds', q); await step(5); }
  v = await T(); c = await cap(); must(v.z + 1.75 > S.z + 7 && c.includes('It holds'), 'the tank is across', { v, c });
  await step(100); c = await cap(); must(c.includes('Deer'), 'the deer listen', c); await shot('bridge-across');
  console.log('bridge ok');
};
