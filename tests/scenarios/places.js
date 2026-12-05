// Name this place: where the tank stops or the helicopter lands in Jasper's Valley, he names the spot and a signpost
// goes up. Checks that the button only shows when stopped away from home, that the sign stands beside the toy on the
// ground it's on (even up on the mountaintop), welcome when coming back, renaming, taking a sign down, and that the
// names are still there after the page is opened again (they're kept only on this device).
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const shown = label => page.evaluate(l => [...document.querySelectorAll('#acts button')].some(b => b.textContent === l && !b.hidden && b.offsetParent), label);
  const list = () => page.evaluate(() => window.__places.list);
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('skyrender-places') || '[]'));
  const rest = () => page.mouse.move(400, 60);
  const name = async (text, shotName) => { await page.fill('#placeDlg input', text); if (shotName) await shot(shotName); await page.click('#placeDlg .place-ok'); await rest(); await step(4); };

  await step(20); await click(8); await step(420); await rest();
  must(!(await shown('Name this place')), 'not on the home pad', {});

  // out in the valley, stopped: name it
  await page.evaluate(() => window.__tank.place(-24, 24, -0.6)); await step(10);
  must((await page.evaluate(() => window.__tank.under(-24, 24))).kind === 'grass', 'an open grassy spot', {});
  must(await shown('Name this place'), 'the button shows when stopped', {});
  await act('Name this place'); await step(2);
  must(await page.$eval('#placeDlg', e => !e.hidden), 'the little window opens', {});
  await name('Rocky Point', 'place-dialog');
  let l = await list(), c = await cap();
  must(l.length === 1 && l[0].name === 'Rocky Point', 'one sign', l); must(c.includes('called Rocky Point'), 'says so', c);
  must((await saved()).length === 1, 'kept on this device', await saved());
  await step(40); await shot('place-sign');

  // drive away and come back: welcome
  await page.evaluate(() => window.__tank.place(-60, -30, 0)); await step(20);
  await page.evaluate(() => window.__tank.place(-23, 25, 2.4)); await step(3); c = await cap(); must(c.includes('Welcome to Rocky Point'), 'welcome back', c);
  // rename it, then a second sign elsewhere, then take that one down
  must(await shown('Rename this place'), 'the button says rename near a sign', {});
  await act('Rename this place'); await step(2); must(await page.$eval('#placeDlg input', e => e.value) === 'Rocky Point', 'the old name is ready to change', {});
  await name('Rocky Hill'); l = await list(); must(l.length === 1 && l[0].name === 'Rocky Hill', 'renamed, still one sign', l);
  await page.evaluate(() => window.__tank.place(30, 0, 0)); await step(10); await act('Name this place'); await step(2); await name('Oops'); must((await list()).length === 2, 'two signs', await list());
  await act('Rename this place'); await step(2); await page.click('#placeDlg .place-down'); await rest(); await step(2); must((await list()).length === 1, 'took one down', await list());
  // moving: no button
  await page.evaluate(() => { Object.assign(window.__tank.C, { L: 1, R: 1, mode: 'levers' }); }); await step(30); must(!(await shown('Name this place')), 'no naming while driving', {});
  await page.evaluate(() => { Object.assign(window.__tank.C, { L: 0.5, R: 0.5 }); });

  // the helicopter, landed on top of Lookout Mountain: the sign goes up there too
  await click(7); await step(500); await rest();
  await page.evaluate(() => { const g = window.__heli; g.place(64, 21.98, 43); Object.assign(g.h, { landed: true, y: 22, vy: 0 }); }); await step(30);
  must(await shown('Name this place'), 'the button shows when landed', {});
  await act('Name this place'); await step(2); await name('Lookout Top'); await step(30); await shot('place-mountain');
  l = await list(); const top = l.find(p => p.name === 'Lookout Top');
  must(top && Math.hypot(top.x - 64, top.z - 44) < 6.2, 'the sign stands on the mountaintop', l);

  // open the page again: the signs are still there
  await page.reload(); await page.waitForFunction(() => window.__raf); await step(20); await click(8); await step(420);
  l = await list(); must(l.length === 2 && l.some(p => p.name === 'Rocky Hill') && l.some(p => p.name === 'Lookout Top'), 'remembered on this device', l);
  console.log('places ok');
};
