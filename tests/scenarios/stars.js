// One star fact a night: each time night falls, a star chart of one real constellation or star, and a true fact
// about it. The next night brings the next one; which one is next is kept on this device.
export default async ({ page, step, shot, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const SKY = await page.evaluate(() => window.__stars.SKY.map(s => s.name));
  const chart = () => page.$eval('#stars', e => !e.hidden && e.querySelector('figcaption').textContent);
  await step(20); await click(1); await step(400);
  must(!(await chart()), 'no chart in the daytime', {});
  await page.click('#daynight'); await step(60); let c = await cap();
  must(c.startsWith(SKY[0]), 'the first night: the first star fact', c); must(await chart() === 'Tonight: ' + SKY[0], 'the chart', await chart()); await shot('stars-1');
  await page.click('#daynight'); await step(30); must(!(await chart()), 'gone in the daytime', {});
  await page.click('#daynight'); await step(60); c = await cap(); must(c.startsWith(SKY[1]), 'the next night: the next one', c); await shot('stars-2');
  await page.reload(); await page.waitForFunction(() => window.__raf); await step(20); await page.click('#daynight'); await step(60);
  c = await cap(); must(c.startsWith(SKY[2]), 'remembered on this device', c);
  console.log('stars ok');
};
