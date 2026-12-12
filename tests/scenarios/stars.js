// One star fact a day: the first night of a day, a star chart of one real constellation or star, and a true fact
// about it. The chart tucks away after a few seconds; more nights the same day stay quiet; the next day brings the
// next one; which one is next is kept on this device.
export default async ({ page, step, shot, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const SKY = await page.evaluate(() => window.__stars.SKY.map(s => s.name));
  const chart = () => page.$eval('#stars', e => !e.hidden && e.querySelector('figcaption').textContent);
  await step(20); await click(1); await step(400);
  must(!(await chart()), 'no chart in the daytime', {});
  await page.click('#daynight'); await step(60); let c = await cap();
  must(c.startsWith(SKY[0]), 'the first night: the first star fact', c); must(await chart() === 'Tonight: ' + SKY[0], 'the chart', await chart()); await shot('stars-1');
  await step(160); must(!(await chart()), 'the chart tucks away after a few seconds', {}); must(!(await cap()).startsWith(SKY[0]), 'and the fact too', await cap());
  await page.click('#daynight'); await step(30); must(!(await chart()), 'gone in the daytime', {});
  await page.click('#daynight'); await step(60); c = await cap(); must(!c.startsWith(SKY[1]) && !(await chart()), 'another night the same day stays quiet', c);
  await page.click('#daynight'); await step(30); await page.evaluate(() => window.__stars.tomorrow());
  await page.click('#daynight'); await step(60); c = await cap(); must(c.startsWith(SKY[1]), 'the next day: the next one', c); await shot('stars-2');
  await page.reload(); await page.waitForFunction(() => window.__raf); await step(20); await page.evaluate(() => window.__stars.tomorrow()); await page.click('#daynight'); await step(60);
  c = await cap(); must(c.startsWith(SKY[2]), 'remembered on this device', c);
  console.log('stars ok');
};
