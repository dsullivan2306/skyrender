// Numbers in the game: the Number Machine (the answer right away, blocks that show how, = again keeps the pattern
// going, what comes next, the biggest numbers, Guess first), the number rocket (ten times higher, all the way to a
// googol), the loading dock (an order, just right, too many, not enough, a trick, three orders and off it drives; the
// next ones fit how he's doing; other modes can interrupt it), words that open up, something he met coming back a day
// later, and Dad's page. The math itself is checked by tests/mathtest.js.
export default async ({ page, step, shot, act, click }) => {
  const cap = () => page.$eval('#step', e => e.textContent);
  const must = (ok, why, v) => { if (!ok) throw new Error(why + ' ' + JSON.stringify(v)); };
  const rest = () => page.mouse.move(400, 60);
  const txt = sel => page.$eval(sel, e => e.textContent), shown = sel => page.$eval(sel, e => !e.hidden);
  const key = async keys => { for (const k of keys) { await page.locator('#nums .nm-key').getByText(k, { exact: true }).click(); } await rest(); };

  // ---------- the Number Machine ----------
  await step(20); await click(1); await step(400); await page.click('#numbers'); await rest(); await step(3); await shot('num-open');
  await key('16+16+16+16='); must(await txt('.nm-ans') === '64' && await txt('.nm-words') === 'sixty-four', 'the answer, right away', await txt('.nm-ans')); await step(30); await shot('num-16'); await step(90); await shot('num-64');
  let say = await page.$$eval('.nm-say li', l => l.map(x => x.textContent)); must(say.some(t => t.includes('double again')), 'shows the trick', say);
  await key('='); must(await txt('.nm-ans') === '80', '= again keeps going', await txt('.nm-ans')); await act('What comes next?'); must(await txt('.nm-ans') === '96', 'what comes next', await txt('.nm-ans'));
  await key(['C', '8', '+', '5', '=']); await step(60); say = await page.$$eval('.nm-say li', l => l.map(x => x.textContent)); must(say.some(t => t.includes('Move 2 over')), 'makes a ten', say); await shot('num-ten');
  await key(['C', '5', '−', '8', '=']); must(await txt('.nm-ans') === '−3' && await txt('.nm-words') === 'three below zero', 'below zero', await txt('.nm-ans'));
  await key(['C', '7', '÷', '0', '=']); must((await txt('.nm-words')).includes('Nobody can share with zero'), 'sharing with zero', await txt('.nm-words'));
  for (let i = 0; i < 9; i++) await act('Big numbers'); await rest(); await step(4); must(await txt('.nm-words') === 'one googol', 'a googol', await txt('.nm-words')); await shot('num-googol');
  await act('One more'); must((await txt('.nm-ans')).endsWith('001'), 'and one more', await txt('.nm-ans'));
  // guess first, only if he wants to: a good guess is noted on the iPad
  await key('C'); await act('Guess first'); await key('9+6='); must(await txt('.nm-ans') === '?', 'waits for a guess', await txt('.nm-ans')); await key('15='); await step(4); say = await page.$$eval('.nm-say li', l => l.map(x => x.textContent)); must(say[0].startsWith('Yes!') && await page.evaluate(() => window.__learn.strength('nine') > 0.5), 'a good guess', say); await act('Guess first');
  // a real keyboard types numbers without changing modes
  await key('C'); await page.keyboard.type('3*4'); await page.keyboard.press('Enter'); must(await txt('.nm-ans') === '12', 'a keyboard works too', await txt('.nm-ans')); must(await page.evaluate(() => document.querySelector('[data-mode="1"]').getAttribute('aria-pressed') === 'true'), 'and stays a robot', {});
  await page.keyboard.press('Escape'); must(!await shown('#nums'), 'closes', {});

  // ---------- the number rocket ----------
  await click(3); await step(420); await act('Number rocket'); await step(20); await act('Ten times higher'); await step(30); await shot('nrock-10'); must(await txt('.nr-num') === '10' && (await txt('.nr-fact')).includes('tree'), 'ten big steps', await txt('.nr-fact'));
  for (let i = 0; i < 6; i++) { await act('Ten times higher'); await step(30); } await rest(); await step(2); await shot('nrock-earth'); must(await txt('.nr-word') === 'ten million big steps', 'ten million', await txt('.nr-word'));
  await act('Ten times lower'); must(await txt('.nr-num') === '1,000,000', 'and back down', await txt('.nr-num'));
  for (let i = 0; i < 21; i++) { await act('Ten times higher'); await step(16); } await step(20); must((await txt('.nr-fact')).includes('What do you think'), 'past everything anyone can see', await txt('.nr-fact')); await shot('nrock-far');
  await act('All the way to a googol'); await step(3); must(await txt('.nr-word') === 'one googol big steps', 'a googol', await txt('.nr-word')); await act('Ten times higher'); must((await txt('.nr-fact')).includes('no biggest number'), 'no biggest number', await txt('.nr-fact')); await act('Close'); must(!await shown('#numrocket'), 'closes', {});

  // ---------- the loading dock ----------
  const add = async (k, n) => { for (let i = 0; i < n; i++) await page.click(`[data-add="${k}"]`); await rest(); };
  const put = async n => { await add('hundreds', 0); await add('tens', Math.floor(n / 10)); await add('ones', n % 10); };
  const Dk = () => page.evaluate(() => { const D = window.__dock.D; return { phase: D.phase, n: D.order && D.order.n, say: D.order && D.order.say, skill: D.skill, done: D.done, total: window.__dock.total, inside: D.inside, left: D.left, boxes: window.__dock.boxes }; });
  const until = async (p, max = 400) => { for (let i = 0; i < max; i += 4) { const v = await Dk(); if (v.phase === p) return v; await step(4); } throw new Error('never got to ' + p + ' ' + JSON.stringify(await Dk())); };
  await page.evaluate(() => { const L = window.__learn; L.set({ asked: L.map.asked }); });
  await click(4); await step(420); await act('Load the truck'); await rest(); await step(30); let v = await Dk(); must(v.phase === 'count' && v.skill === 'maketen', 'the first order starts in the middle', v); await shot('dock-order');
  // just right
  await put(v.n); await step(60); must((await Dk()).total === v.n, 'boxes on the dock', await Dk()); await shot('dock-ready'); await act('Load the truck'); await rest(); await step(16); await shot('dock-loading'); let w = await until('good'); must(w.done === 1, 'just right', w); must((await txt('.dk-trick')).startsWith('One way to see it'), 'shows a way to see it', await txt('.dk-trick')); must(await page.evaluate(() => window.__learn.strength('maketen') >= 0.75), 'noted: easy', {}); await step(4); await shot('dock-good');
  // ten loose boxes turn into a pallet
  await act('Next order'); await step(3); await page.evaluate(() => window.__dock.order('hop')); await step(3); await add('ones', 10); await step(2); v = await Dk(); must(v.total === 10 && await txt('.dk-step:nth-child(2) .dk-num') === '1' && await txt('.dk-step:nth-child(3) .dk-num') === '0', 'ten ones make a pallet', v);
  // too many: the extra ones roll back out
  await put(v.n + 2 - 10); await act('Load the truck'); await rest(); v = await until('back'); await step(30); await shot('dock-extra'); c0(await cap(), v.n + ' fit'); await until('good');
  // not enough: there's room for more
  await act('Next order'); await step(3); await page.evaluate(() => window.__dock.order('trade')); await step(3); v = await Dk(); await put(v.n - 3); await act('Load the truck'); await rest(); w = await until('short'); must(w.left === 3, 'room for three more', w); await step(6); await shot('dock-short'); await add('ones', 3); await act('Load the truck'); w = await until('good'); must(w.done === 3, 'three orders', w); must(await page.evaluate(() => window.__learn.map.n.trade.s < 0.5), 'noted: still growing', {});
  // a trick, if he asks; then the truck drives off with its load
  await act('More orders'); await step(3); await page.evaluate(() => window.__dock.order('timesfour')); await step(3); await act('Show me a trick'); must((await txt('.dk-trick')).includes('Double'), 'a trick', await txt('.dk-trick')); await act('Leave'); await step(30); must(!await shown('#dockc'), 'leaves', {});
  // another mode can interrupt it
  await act('Load the truck'); await step(30); await click(1); await step(400); must(!await shown('#dockc') && (await cap()).startsWith('Robot mode'), 'a new mode works from the dock', await cap()); await rest(); await step(3); await shot('dock-robot');

  // ---------- words, and something coming back ----------
  await click(8); await step(450); await page.click('.voice .word'); await step(2); must(await shown('#wordCard') && await txt('.wc-word') === 'tank', 'a word opens', await txt('.wc-word')); await rest(); await shot('word-card'); await page.click('#wordCard button'); must(!await page.$('.voice .word'), 'a word he\'s opened rests', {});
  await page.evaluate(() => { const m = window.__learn.map; m.w.telescope = { s: 0.5, n: 0, d: m.w.tank.d - 2, miss: 0 }; m.f.backward = { s: 0.5, n: 0, d: m.w.tank.d - 2, miss: 0 }; window.__wonder.turn = 3; });
  await page.click('#wonder'); await rest(); await step(2); c0(await cap(), 'which bird can fly backward'); await act('A blue jay'); await step(2); c0(await cap(), 'Hummingbirds are the only birds'); await step(200);
  await page.evaluate(() => { window.__wonder.turn = 3; }); await page.click('#wonder'); await rest(); await step(2); c0(await cap(), '"tele" mean'); await shot('word-remember'); await act('far'); await step(2); c0(await cap(), 'Yes! "tele" means far');
  // Dad's page: hold the button at the bottom of Jasper's ideas
  await page.click('#ideasBtn'); const b = page.locator('.dad-btn'); await b.scrollIntoViewIfNeeded(); await b.click(); await step(40); must(!await page.$('#dadPage'), 'a tap isn\'t enough', {}); const bb = await b.boundingBox(); await page.mouse.move(bb.x + 20, bb.y + 10); await page.mouse.down(); await step(40); await page.mouse.up(); must(await page.$('#dadPage') && await shown('#dadPage'), 'holding it opens Dad\'s page', {}); await rest(); await step(2); await shot('dad-page');
  const notes = await page.evaluate(() => window.__dad.summary()); must(notes.includes('16+16+16+16') && notes.includes('maketen') && notes.length < 1500, 'a short summary to share', notes); await page.locator('#dadPage').getByRole('button', { name: 'Close' }).click();
  // it all stays on this iPad, and it's still there after reopening
  await page.reload(); await page.waitForFunction(() => window.__raf); await step(5); must(await page.evaluate(() => window.__learn.strength('maketen') >= 0.75), 'still there after reopening', {});
  console.log('numbers ok');
  function c0(text, part) { must(text.includes(part), 'the caption says ' + part, text); }
};
