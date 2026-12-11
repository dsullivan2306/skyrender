import { sfx } from '../audio/audio.js';
import { S, linked, say } from './state.js';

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
  ],
  robot: [
    ['I wonder why giant legs swing slowly and tiny legs swing fast?', 'Long things swing slower than short things. A long rope swings slower than a short one. Try it!'],
    ['I wonder what the passengers in the chest feel when the robot walks?', 'What do you think? Would it feel like a boat, or a bumpy car?'],
    ['I wonder what shapes the robot is made of?', 'Look closely: boxes, cylinders and cones. Which shape do you see the most?'],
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
  ],
  heli: [
    ['I wonder how a helicopter can float in one place?', 'Its blades push air down just as hard as gravity pulls it down. When the push and the pull are equal, it hovers.'],
    ['I wonder why a helicopter needs little tail blades?', 'The big blades spin one way, so the body wants to spin the other way. The tail blades push back to hold it still.'],
    ['I wonder what the ducks think of the blade wind?', 'What do you think? A storm? A giant bird?'],
    ['I wonder why the hospital pad has a red H?', 'H means helicopters land here. A red H in a white cross means it\'s a hospital pad.'],
  ],
  tank: [
    ['I wonder why tanks have tracks instead of wheels?', 'Tracks spread the weight over lots of ground, so a heavy tank doesn\'t sink in mud or snow.'],
    ['I wonder why a tank turns so slowly?', 'To turn, its tracks have to skid sideways over the ground. Skidding takes a lot of push.'],
    ['I wonder why the trail goes around the mountain instead of straight up?', 'Going around is longer, but each bit climbs only a little. That\'s how roads climb mountains.'],
    ['I wonder how many steel plates are on one track?', 'Count them! Each plate is the same, over and over: a pattern. Each track here has 28.'],
  ],
  race: [
    ['I wonder why a race car has wings if it doesn\'t fly?', 'Its wings are a plane\'s wings turned upside down. Instead of lifting the car up, the air pushes it down, so the tires grip.'],
    ['I wonder why race tires are smooth?', 'Smooth rubber touches more of the road, so it grips better. Rain tires need grooves, to squeeze the water out of the way.'],
    ['I wonder how a pit crew changes four tires so fast?', 'Everyone has one job, and they all do it at the same time. They practice it hundreds of times.'],
    ['I wonder why the road bends so much?', 'What do you think? If you drew a race track, what shape would it be?'],
  ],
  bird: [
    ['I wonder how a hummingbird stays still in the air?', 'Its wings draw a sideways figure eight, so they push air down on the way forward and on the way back. Try Slow motion.'],
    ['I wonder why some flowers are shaped like long tubes?', 'A tube fits a hummingbird\'s beak just right. The bird gets a drink, and the flower gets its pollen carried.'],
    ['I wonder what the garden looks like to the blue jay?', 'What do you think? What would it notice first?'],
    ['I wonder why a hummingbird eats all day long?', 'Beating its wings so fast uses up a lot of energy. It eats about half its own weight in sweet nectar every day.'],
  ],
  sleep: [
    ['I wonder what Skyrender dreams about?', 'What do you think it dreams about?'],
  ],
};
let btn = null, at = 0, shown = null;
const seen = {};
function place() {
  if (S.parkState === 2) return 'sleep';
  const m = S.plan.to;
  if (m === 0 || m === 6) { const pu = linked.planetUI ? linked.planetUI() : {}; if (pu.landed) return pu.where === 'moon' ? 'moon' : 'mars'; return S.alt > 150 ? 'space' : 'plane'; }
  if (m === 3) return S.alt > 150 ? 'space' : 'rocket';
  return ['plane', 'robot', 'train', 'rocket', 'truck', 'tractor', 'plane', 'heli', 'tank', 'race', 'bird'][m];
}
function wonder() {
  if (shown && S.flash && S.flash.text === shown[0] && S.flash.until > S.clockT) {   // the question is up: here's the clue
    say(shown[1], 9); sfx.ding(); shown = null; return;
  }
  const key = place(), list = Q[key], i = seen[key] || 0; seen[key] = i + 1;
  shown = list[i % list.length]; say(shown[0], 9); sfx.click();
}
// every frame: the button says "A clue?" while a question is showing
function runWonder() {
  if (!btn) { btn = document.getElementById('wonder'); if (!btn) return; btn.addEventListener('click', wonder); }
  const asking = !!(shown && S.flash && S.flash.text === shown[0] && S.flash.until > S.clockT), t = asking ? 'A clue?' : 'I wonder';
  if (btn.textContent !== t) btn.textContent = t;
}
window.__wonder = { Q, place };
export { runWonder };
