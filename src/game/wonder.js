import { sfx } from '../audio/audio.js';
import { S, linked, say } from './state.js';
import { numberWonder } from '../learn/wonders.js';
import { answered, remember } from '../learn/remember.js';

// I wonder: a button that asks a question about wherever Skyrender is right now. Tap again for a clue. Some questions
// have a true answer to find (how things work, why things are the way they are); some have no right answer, just
// another way of seeing it (what would a cow think?); some ask him to spot shapes and patterns. Nothing to score,
// nothing to win: a question, and a clue if he wants one. The page only; functions at the top level, called from core.
const Q = {
  plane: [
    ['I wonder how something as heavy as a plane stays up in the air?', 'The wings are shaped so the air pushes up on them harder than it pushes down. The faster it goes, the bigger the push.'],
    ['I wonder why runways have big numbers painted on the ends?', 'The number says which way the runway points, like a compass. A runway marked 9 points east.'],
    ['I wonder what the airport looks like to a bird flying over it?', 'Nobody knows for sure. What do you think a bird would notice first?'],
    ['I wonder why planes take off into the wind?', 'Air rushing over the wings is what lifts them. Flying into the wind gives the wings more air, so they lift off sooner.'],
    ['I wonder how pilots find each other in the dark?', 'Radar! It sends out radio waves and listens for them to bounce back, like shouting across a canyon and hearing an echo.'],
    ['I wonder if you could touch a cloud?', 'A cloud is billions of tiny drops of water floating in the air. Fly into one and it\'s like thick fog: cool and wet, with nothing to stand on.'],
    ['I wonder why the sky is blue?', 'Sunlight is every color of the rainbow mixed together. The air bounces the blue light all around the sky, so blue comes at you from everywhere.'],
  ],
  space: [
    ['I wonder why the stars don\'t twinkle up here?', 'Twinkling comes from air wobbling the starlight. Space has no air, so the stars shine steady.'],
    ['I wonder if there are planets nobody has found yet?', 'Yes! Astronomers have found more than five thousand planets around other stars, and they keep finding more.'],
    ['I wonder how Earth looks to astronauts?', 'Astronauts say it looks bright and beautiful, with a thin blue glow around the edge. That glow is the air we breathe.'],
    ['I wonder why space is silent?', 'Sound needs air to travel through. Space has no air, so even a rocket makes no sound out here.'],
  ],
  moon: [
    ['I wonder why footprints on the Moon last so long?', 'The Moon has no wind or rain to wipe them away. Footprints from 1969 are still there.'],
    ['I wonder why the astronauts hop instead of walk?', 'The Moon pulls on them much less than Earth does, so every step springs them up. Hopping is easier.'],
    ['I wonder what Earth looks like from here at night?', 'What do you think? Would you be able to see your house?'],
  ],
  mars: [
    ['I wonder why Mars is red?', 'Its dust has iron in it that rusted, like an old bike left out in the rain.'],
    ['I wonder what a rover would want to look at?', 'There\'s no right answer. If you were a rover, what would you drive to first?'],
    ['I wonder how the rover knows where to go?', 'People on Earth send it a plan. Messages take minutes to get there, so in between it drives itself.'],
    ['I wonder why the biggest volcano of all is on Mars?', 'On Earth the ground slowly drifts, so one hot spot makes a whole row of volcanoes, like Hawaii. The ground on Mars stays still, so one volcano just kept growing.'],
  ],
  robot: [
    ['I wonder why giant legs swing slowly and tiny legs swing fast?', 'Long things swing slower than short things. A long rope swings slower than a short one. Try it!'],
    ['I wonder what the passengers in the chest feel when the robot walks?', 'What do you think? Would it feel like a boat, or a bumpy car?'],
    ['I wonder what shapes the robot is made of?', 'Look closely: boxes, cylinders and cones. Which shape do you see the most?'],
    ['I wonder how a robot bends its arms and legs?', 'It\'s articulated: stiff parts joined at joints, like your elbow. At each joint an actuator, a kind of motor, does the pulling.'],
    ['I wonder what keeps a robot\'s joints from squeaking?', 'Bearings! They\'re rings of little balls that roll, so the parts turn smoothly instead of scraping.'],
  ],
  train: [
    ['I wonder why train wheels don\'t slide off the rails on a curve?', 'Each wheel is shaped like a cone. On a curve, the outside wheel rolls on its wider part, so the train steers itself.'],
    ['I wonder why the whistle goes long, long, short, long?', 'It\'s a code every engineer knows. It means: a road crosses the tracks here, watch out!'],
    ['I wonder where everyone on the train is going?', 'Every traveler has a story. Where would you go?'],
    ['I wonder why the rails sit on rows of wooden ties?', 'The ties spread the train\'s weight and hold the two rails exactly the same distance apart. Count the pattern: tie, gap, tie, gap.'],
  ],
  rocket: [
    ['I wonder why the rocket points straight up?', 'Going straight up gets it out of the thick air fast. Then it tips over and races sideways, fast enough to stay up in orbit.'],
    ['I wonder what the countdown is waiting for?', 'Every second, people and computers check one more thing. If anything is wrong, they stop the clock.'],
    ['I wonder why water sprays the pad at liftoff?', 'The water soaks up the roar, so the shaking noise doesn\'t hurt the rocket. The big cloud is steam.'],
    ['I wonder why you see a rocket launch before you hear it?', 'Light is much faster than sound. It\'s the same in a storm: count the seconds from the flash to the thunder. Every five seconds is one mile.'],
  ],
  truck: [
    ['I wonder why a big rig has so many wheels?', 'Its load is very heavy. Lots of wheels share the weight, so no tire gets squished too much.'],
    ['I wonder what the driver can see from up in the cab?', 'Far ahead, over the cars. But not right beside the trailer: that\'s a blind spot, so drivers use big mirrors.'],
    ['I wonder what the cars think of the big rig?', 'What do you think? A giant? A friendly whale?'],
  ],
  tractor: [
    ['I wonder why birds follow the plow?', 'The plow turns over the dirt and finds worms and bugs. The birds get an easy lunch.'],
    ['I wonder what the cows think of Skyfly?', 'Cows are curious and often walk over to look at new things. What would you say to them?'],
    ['I wonder why the tractor\'s back tires are so big?', 'Big tires spread the weight so the tractor doesn\'t sink into soft dirt, and they grip better.'],
    ['I wonder why fields are planted in straight rows?', 'Rows make a pattern: plant, space, plant, space. People and machines can move between them without stepping on anything.'],
    ['I wonder how the tractor lifts such a heavy plow?', 'It\'s hydraulic. A pump pushes oil into a pipe, and oil can\'t be squished, so it pushes the plow up instead.'],
  ],
  heli: [
    ['I wonder how a helicopter can float in one place?', 'Its blades push air down just as hard as gravity pulls it down. When the push and the pull are equal, it hovers.'],
    ['I wonder why a helicopter needs little tail blades?', 'The big blades spin one way, so the body wants to spin the other way. The tail blades push back to hold it still.'],
    ['I wonder what the ducks think of the blade wind?', 'What do you think? A storm? A giant bird?'],
    ['I wonder why the hospital pad has a red H?', 'H means helicopters land here. A red H in a white cross means it\'s a hospital pad.'],
    ['I wonder what a helicopter and a boomerang have in common?', 'They both fly on spinning wings! Each blade is a wing, and a boomerang is two little wings joined together.'],
    ['I wonder why the sky turns orange at sunset?', 'Low in the sky, sunlight goes through much more air to reach you. The air bounces the blue away on the trip, and the reds and oranges are left.'],
  ],
  tank: [
    ['I wonder why tanks have tracks instead of wheels?', 'Tracks spread the weight over lots of ground, so a heavy tank doesn\'t sink in mud or snow.'],
    ['I wonder why a tank turns so slowly?', 'To turn, its tracks have to skid sideways over the ground. Skidding takes a lot of push.'],
    ['I wonder why the trail goes around the mountain instead of straight up?', 'Going around is longer, but each bit climbs only a little. That\'s how roads climb mountains.'],
    ['I wonder how many steel plates are on one track?', 'Count them! Each plate is the same, over and over: a pattern. Each track here has 28.'],
    ['I wonder why a boat floats but a tank sinks?', 'A boat is full of air, so it\'s buoyant: light for its size. A tank is packed with heavy steel.'],
    ['I wonder why pine trees are shaped like cones?', 'The branches slope down, so heavy snow slides off instead of breaking them. And each layer of branches can reach out to catch some sunlight.'],
  ],
  race: [
    ['I wonder why a race car has wings if it doesn\'t fly?', 'Its wings are a plane\'s wings turned upside down. Instead of lifting the car up, the air pushes it down, so the tires grip.'],
    ['I wonder why race tires are smooth?', 'Smooth rubber touches more of the road, so it grips better. Rain tires need grooves, to squeeze the water out of the way.'],
    ['I wonder how a pit crew changes four tires so fast?', 'Everyone has one job, and they all do it at the same time. They practice it hundreds of times.'],
    ['I wonder why the road bends so much?', 'What do you think? If you drew a race track, what shape would it be?'],
    ['I wonder why a wet road shines at night?', 'Water fills all the tiny bumps in the road, so it\'s smooth like a mirror. The moonlight bounces right off it into your eyes.'],
    ['I wonder why race cars break into pieces in a crash?', 'Breaking off soaks up the bump, like a bike helmet does. The driver sits inside a super strong shell that doesn\'t break.'],
  ],
  police: [
    ['I wonder why police lights are red and blue?', 'Red can be seen from far away, and blue shows up best in the dark. Together they\'re hard to miss, day or night.'],
    ['I wonder how radar knows how fast a car is going?', 'It sends out a radio beep and listens for the echo off the car. A car coming closer squeezes the echo, and the faster it goes, the more it squeezes.'],
    ['I wonder what 10-4 means?', 'It means: message received, I understand. Police radios use short number codes so calls stay quick and clear.'],
    ['I wonder why there\'s a big number on the roof?', 'So a police helicopter can tell the cars apart from way up high. This one is Car 7.'],
    ['I wonder what you\'d do if you were a police officer for a day?', 'What do you think? Who would you help first?'],
  ],
  bird: [
    ['I wonder how a hummingbird stays still in the air?', 'Its wings draw a sideways figure eight, so they push air down on the way forward and on the way back. Try Slow motion.'],
    ['I wonder why some flowers are shaped like long tubes?', 'A tube fits a hummingbird\'s beak just right. The bird gets a drink, and the flower gets its pollen carried.'],
    ['I wonder what the garden looks like to the blue jay?', 'What do you think? What would it notice first?'],
    ['I wonder why a hummingbird eats all day long?', 'Beating its wings so fast uses up a lot of energy. It eats about half its own weight in sweet nectar every day.'],
    ['I wonder how big the hummingbird looks to an ant?', 'Like a giant! Big and small depend on who\'s looking. That\'s called perspective.'],
  ],
  sleep: [
    ['I wonder what Skyrender dreams about?', 'What do you think it dreams about?'],
  ],
};
let btn = null, picks = null, shown = null, turn = 0;
const seen = {};
function place() {
  if (S.parkState === 2) return 'sleep';
  const m = S.plan.to;
  if (m === 0 || m === 6) { const pu = linked.planetUI ? linked.planetUI() : {}; if (pu.landed) return pu.where === 'moon' ? 'moon' : 'mars'; return S.alt > 150 ? 'space' : 'plane'; }
  if (m === 3) return S.alt > 150 ? 'space' : 'rocket';
  return ['plane', 'robot', 'train', 'rocket', 'truck', 'tractor', 'plane', 'heli', 'tank', 'race', 'bird', 'police'][m];
}
// Taps take turns: a question about this place, one with a number in it, another about this place, then one about
// something he met a while ago (learn/wonders.js and learn/remember.js pick what's right for him).
const up = () => !!(shown && S.flash && S.flash.text === shown.q && S.flash.until > S.clockT);
function wonder() {
  if (up()) {                                        // the question is up: here's the clue
    if (shown.picks) { shown.hinted = true; shown.q = shown.q0 + ' ' + shown.clue; say(shown.q, 14); } else { say(shown.clue, 9); shown = null; }
    sfx.ding(); return;
  }
  const key = place(), kind = turn++ % 4;
  let it = kind === 1 ? numberWonder(key) : kind === 3 ? remember() : null;
  if (!it) { const list = Q[key], i = seen[key] || 0; seen[key] = i + 1; it = { q: list[i % list.length][0], clue: list[i % list.length][1] }; }
  shown = { ...it, q0: it.q }; say(it.q, it.picks ? 14 : 9); sfx.click();
}
// every frame: the button says "A clue?" while a question is showing, and some questions have answers to pick from
let drawn = '';
function runWonder() {
  if (!btn) { btn = document.getElementById('wonder'); if (!btn) return; btn.addEventListener('click', wonder); picks = document.createElement('div'); picks.id = 'picks'; picks.hidden = true; btn.parentElement.before(picks); }
  const asking = up(), t = asking && !(shown.picks && shown.hinted) ? 'A clue?' : 'I wonder';
  if (btn.textContent !== t) btn.textContent = t;
  const key = asking && shown.picks ? shown.q0 : '';
  if (key !== drawn) {
    drawn = key; picks.textContent = ''; picks.hidden = !key;
    if (key) for (const p of shown.picks) { const b = document.createElement('button'); b.type = 'button'; b.textContent = p; b.addEventListener('click', () => { const it = shown; shown = null; answered(it, p, it.hinted); }); picks.append(b); }
  }
}
window.__wonder = { Q, place, get shown() { return shown; }, set turn(v) { turn = v; } };
export { runWonder };
