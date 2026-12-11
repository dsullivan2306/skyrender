// I wonder: one button asks a question about wherever Skyrender is, and a second tap gives a clue. Checks that the
// question fits the place (the robot, the farm, the tank), that the clue follows the question, that the next tap asks
// one with a number in it (with answers to pick from) and then a new question about the place, and that the button goes back to "I wonder" when the question has gone.
export default async ({ page, step, shot, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const label = () => page.$eval('#wonder', e => e.textContent);
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const tap = async () => { await page.click('#wonder'); await page.mouse.move(400, 60); await step(2); };
  const Q = await page.evaluate(() => window.__wonder.Q);

  await step(20); await click(1); await step(400);
  must(await label() === 'I wonder', 'the button', {});
  await tap(); let c = await cap(); must(c === Q.robot[0][0], 'a robot question', c); must(await label() === 'A clue?', 'it offers a clue', {}); await shot('wonder-q');
  await tap(); c = await cap(); must(c === Q.robot[0][1], 'the clue', c); must(await label() === 'I wonder', 'back to wondering', {}); await shot('wonder-clue');
  // the next one has a number in it, about something that's really there, with three answers to pick from
  await tap(); c = await cap(); let W = await page.evaluate(() => window.__wonder.shown); must(c === W.q && W.kind === 'n' && W.picks.length === 3 && W.picks.includes(W.a), 'a question with a number in it', W); await shot('wonder-number');
  await page.getByRole('button', { name: W.a, exact: true }).click(); await page.mouse.move(400, 60); await step(2); c = await cap(); must(c === W.yes, 'he picks the answer, and it says how to see it', c); must(await page.$eval('#picks', e => e.hidden), 'the answers go away', {});
  must(await page.evaluate(id => window.__learn.map.n[id].n === 1, W.id), 'noted on the iPad', W.id);
  await step(200); await tap(); c = await cap(); must(c === Q.robot[1][0], 'then another about this place', c);
  await step(200); must(await label() === 'I wonder', 'when the question goes, the button goes back', {});

  await click(5); await step(400); await tap(); c = await cap(); must(c === Q.tractor[0][0], 'a farm question on the farm', c);
  await click(8); await step(450); await tap(); c = await cap(); must(c === Q.tank[0][0], 'a tank question in the tank', c); await shot('wonder-tank');
  console.log('wonder ok');
};
