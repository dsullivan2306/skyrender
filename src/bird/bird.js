import * as THREE from 'three';
import { grass, groundSet, reduceMotion, scene } from '../world/setup.js';
import { birdSet, cloudSet } from '../scenery/sky.js';
import { scrollers } from '../scenery/nature.js';
import { sfx } from '../audio/audio.js';
import { S, c01, ease, rig, say, settled, sm } from '../game/state.js';
import { quietly } from '../rig/rig.js';
import { EDGE, TOP, buildGarden } from './garden.js';
import { buildBirdControls } from './controls.js';

// Jasper's idea: "Jasper said he would like a new bird" (his dad: a blue jay or a hummingbird). Skyrender becomes a
// ruby-throated hummingbird and shrinks to hummingbird size in Jasper's garden, and a blue jay lives there too. The
// true things it plays with: hummingbirds hover and fly backward; their wings draw a figure eight (Slow motion shows
// it); they lap nectar with a long tongue; pollen rides from flower to flower on their foreheads, so the flowers can
// make seeds (and new flowers come up the next time he visits); their feet are too tiny to walk, so they perch; their
// hearts beat about twenty times a second; on cold nights they go into a deep sleep called torpor; birds see colors
// people can't. The blue jay copies a hawk's scream and plants oak trees by forgetting where it hid its acorns.
// Built the first time he picks the bird; nothing else in the toy changes.
const C = { sx: 0, sy: 0, up: 0, touched: false };
const FULL = Math.PI * 2, BEAT = 11, HOVER = 0.75;      // HOVER: how far back its body leans while it hovers
const b = { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, vyaw: 0, pitch: 0, roll: 0, t: 0, fly: 0, ph: 0, perch: 'home', sip: null, cool: 0, last: null, pollen: null, made: 0, k: 0, slowK: 0, eyeK: 0, sleepK: 0, heart: null, home: null, homeT: 0, shook: 0, tongue: 0, seen: {}, back: 0 };
let V = null, ui = null, trail = null, blob = null, sunk = null, flyerRef = null, perches = [], rest = null;
const jay = { mode: 'limb', t: 0, trick: 0, from: null, to: null, acorn: null, trees: [], x: 0, y: 0, z: 0, yaw: 0, hop: 0, crest: 0, fly: 0 };
const on = () => S.plan.to === 10;
const flying = () => on() && settled() && !S.parkState;
const fadeEl = () => document.getElementById('cabFade');
const wrapA = a => ((a + Math.PI) % FULL + FULL) % FULL - Math.PI;
const toward = (v, to, st) => v + Math.max(-st, Math.min(st, to - v));
const KEY = 'skyrender-garden';
const grown = () => { try { return Math.max(0, Math.min(8, +localStorage.getItem(KEY) || 0)); } catch { return 0; } };   // how many new flowers his seeds have grown, kept only on this device

function build() {
  quietly(() => {
    V = buildGarden(); ui = buildBirdControls(C);
    const n = 120, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); trail = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x7a2430, size: 0.16, transparent: true, opacity: 0 })); trail.frustumCulled = false; trail.visible = false; trail.userData.at = 0;
    blob = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c2018, transparent: true, opacity: 0, depthWrite: false })); blob.visible = false; scene.add(blob);
  });
  bloom();
}
const bloom = () => { const n = grown(); V.sprouts.forEach((f, i) => { f.g.visible = i < n; f.fed = false; }); for (const f of V.flowers) f.fed = false; };   // the flowers his seeds grew, since last time
// Where its beak tip and its feet are, measured on the machine itself once it has finished changing. Everything it
// visits is placed from these.
function measure(flyer) {
  const a = new THREE.Vector3(), q = new THREE.Vector3();
  rig.bird.tip.getWorldPosition(a); rig.bird.feet.getWorldPosition(q); flyer.worldToLocal(a); flyer.worldToLocal(q);
  rest = { tip: { y: a.y, z: a.z }, feet: { y: q.y, z: q.z } };
  quietly(() => {                                       // a twig under its feet at home, one by the nest, one on the feeder's hook
    const bar = (x, y, z, len, ry) => { const m = V.add(new THREE.CylinderGeometry(0.17, 0.2, len, 8).rotateZ(Math.PI / 2), V.woodM, x, y, z, V.set); m.rotation.y = ry; return m; };
    bar(0, rest.feet.y - 0.18, rest.feet.z, 5, 0); for (const s of [-2.3, 2.3]) { const p = V.add(new THREE.CylinderGeometry(0.16, 0.2, rest.feet.y + 0.4, 7), V.woodM, s, rest.feet.y / 2, rest.feet.z, V.set); p.castShadow = true; }
    const at = (id, x, y, z, yaw, line) => { bar(x, y - 0.18, z, 4, yaw); V.add(new THREE.CylinderGeometry(0.14, 0.2, y, 7), V.woodM, x + Math.cos(yaw) * 1.9, y / 2, z - Math.sin(yaw) * 1.9, V.set); const c = Math.cos(yaw), s = Math.sin(yaw); perches.push({ id, line, yaw, x: x - s * rest.feet.z, z: z - c * rest.feet.z, y: y - rest.feet.y }); };
    perches.push({ id: 'home', yaw: 0, x: 0, y: 0, z: 0 });
    at('nest', -29.4, 9.6, 8.6, -2.2, 'Shh! That tiny nest is made of spider silk, so it stretches as the babies grow. The eggs are as small as peas');
    at('feeder', 29, 16, 10, 0.9, 'A perch by the feeder. The sweet water in it is like flower nectar: four cups of water, one cup of sugar');
  });
}
function birdReset() {
  Object.assign(b, { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, vyaw: 0, pitch: 0, roll: 0, fly: 0, perch: 'home', sip: null, cool: 0, pollen: null, heart: null, home: null, homeT: 0, tongue: 0, sleepK: 0, back: 0 });
  Object.assign(C, { sx: 0, sy: 0, up: 0, touched: false });
  jay.mode = 'limb'; jay.t = 0;
  if (V && b.k === 0) bloom();
}

// ---------- flying ----------
// where it would hover to drink from a flower: in front of it, beak tip just inside
function spotFor(f) { const yaw = f.a + Math.PI; return { yaw, x: f.m.x - Math.sin(yaw) * (rest.tip.z - 0.5), z: f.m.z - Math.cos(yaw) * (rest.tip.z - 0.5), y: f.m.y - rest.tip.y }; }
const all = () => [...V.flowers, ...V.sprouts.filter(f => f.g.visible), V.feeder];
const pushing = () => Math.abs(C.sx) > 0.25 || Math.abs(C.sy) > 0.25 || C.up !== 0;
function fly(dt) {
  b.cool = Math.max(0, b.cool - dt);
  if (b.perch) {                                          // sitting still: wings folded, resting
    b.fly = Math.max(0, b.fly - dt * 2.2);
    if (!pushing()) b.grip = false;
    if (b.grip) { /* still holding the button that brought it down */ } else if (pushing() && b.sleepK < 0.5) { b.perch = null; b.cool = 2.5; b.vy = 2.5; sfx.hum(); if (!b.seen.off) { b.seen.off = 1; } }
    else if (pushing()) { b.wake = (b.wake || 0) + dt; if (b.wake > 0.8) { b.wake = 0; b.sleepK = 0.4; say('Waking up! It shivers to warm up its muscles first', 2.6); } }
    const p = perches.find(q => q.id === b.perch); if (p) { b.x += (p.x - b.x) * Math.min(1, dt * 5); b.z += (p.z - b.z) * Math.min(1, dt * 5); b.y += (p.y - b.y) * Math.min(1, dt * 5); b.yaw += wrapA(p.yaw - b.yaw) * Math.min(1, dt * 5); }
    b.vx = b.vz = 0; b.vy = b.perch ? 0 : b.vy; b.pitch *= 1 - Math.min(1, dt * 5); b.roll *= 1 - Math.min(1, dt * 5);
    return;
  }
  b.fly = Math.min(1, b.fly + dt * 2.5);
  if (b.sip) { runSip(dt); return; }
  const fx = Math.sin(b.yaw), fz = Math.cos(b.yaw), go = C.sy > 0 ? C.sy * 13 : C.sy * 6.5;
  b.vyaw += (-C.sx * 1.7 - b.vyaw) * Math.min(1, dt * 6); b.yaw += b.vyaw * dt;
  const wx = fx * go, wz = fz * go, wy = C.up * 7;
  b.vx += (wx - b.vx) * Math.min(1, dt * 3.2); b.vz += (wz - b.vz) * Math.min(1, dt * 3.2); b.vy += (wy - b.vy) * Math.min(1, dt * 4.5);
  const r = Math.hypot(b.x, b.z); if (r > EDGE - 5) { const k = (r - EDGE + 5) * 1.4; b.vx -= b.x / r * k * dt * 8; b.vz -= b.z / r * k * dt * 8; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y > TOP) { b.y = TOP; b.vy = Math.min(0, b.vy); }
  const low = Math.hypot(b.x, b.z) < 3 ? 0.4 : 1.2; if (b.y < low) { b.y = Math.max(b.y, Math.min(low, b.y + dt * 6)); if (b.y < low - 0.4) b.y = low - 0.4; b.vy = Math.max(0, b.vy); b.lowT = 2; } b.lowT = Math.max(0, (b.lowT || 0) - dt);
  const sp = b.vx * fx + b.vz * fz; b.back = sp < -2.5 ? Math.min(2, b.back + dt) : Math.max(0, b.back - dt);
  b.pitch += (sp * 0.045 - b.pitch) * Math.min(1, dt * 4); b.roll += (-b.vyaw * 0.28 - b.roll) * Math.min(1, dt * 4);
  // close to a flower and going slowly: it drifts in and starts to drink
  const slow = Math.hypot(b.vx, b.vy, b.vz) < 9;
  if (slow) for (const f of all()) {
    if (f.rest > 0 || (b.cool > 0 && b.last === f)) continue;
    const s = spotFor(f), d = Math.hypot(s.x - b.x, s.y - b.y, s.z - b.z);
    if (d < 4.2 && Math.abs(wrapA(s.yaw - b.yaw)) < 1.3) { b.sip = { f, s, t: 0, in: 0 }; b.last = f; b.vx = b.vy = b.vz = b.vyaw = 0; return; }
  }
  // close above a perch and coming down: it lands
  if (b.cool === 0 && C.up <= 0) for (const p of perches) { const d = Math.hypot(p.x - b.x, p.z - b.z), dy = b.y - p.y; if (d < 2.6 && dy > -1.2 && dy < 2 && slow && (C.up < 0 || p.id !== 'home')) { b.perch = p.id; b.grip = true; b.vx = b.vy = b.vz = 0; sfx.lock(); if (p.line) say(p.line, 6); return; } }
}
function runSip(dt) {
  const q = b.sip, s = q.s; q.t += dt;
  const k = Math.min(1, dt * 3.4); b.x += (s.x - b.x) * k; b.y += (s.y - b.y) * k; b.z += (s.z - b.z) * k; b.yaw += wrapA(s.yaw - b.yaw) * k; b.pitch *= 1 - k; b.roll *= 1 - k;
  if (q.t > 0.9) { if (!q.in) { q.in = 1; sfx.sip(); } b.tongue = q.done ? 0 : 1; }
  if (q.t > 3.4 && !q.done) { q.done = true; b.tongue = 0; drink(q.f); }
  if ((q.t > 0.8 && pushing()) || q.t > 14) { b.sip = null; b.cool = 2.2; b.tongue = 0; }
}
// the nectar's gone, and some pollen has brushed onto its forehead
function drink(f) {
  if (f.kind === 'feeder') { f.rest = 6; say('Yum! Sugar water, as sweet as nectar. Pull the stick back to fly away', 5); return; }
  f.rest = 25;
  const same = b.pollen && b.pollen.f !== f && b.pollen.kind === f.kind;
  if (same && !f.fed) {
    f.fed = true; b.made++; sfx.surprise();
    const n = grown(); try { localStorage.setItem(KEY, String(Math.min(8, n + 1))); } catch { /* private browsing: it just won't remember */ }
    say(n < 8 ? 'You did it! The pollen from the other flower rubbed off here, so this flower can make seeds. Look for a new flower next time' : 'The pollen rubbed off here too, so this flower can make seeds. What a gardener!', 7);
  } else if (b.pollen && b.pollen.kind !== f.kind) say('That pollen came from a different kind of flower, so it can\'t help this one. Pull back, and find another flower like it', 6);
  else say('Yum, nectar! Yellow pollen dust stuck to its forehead. Carry it to another flower just like this one. Pull the stick back to fly out', 7);
  b.pollen = { kind: f.kind, f };
}

// ---------- the blue jay ----------
const JAYSPOTS = { limb: () => ({ x: V.limb.x, y: V.limb.y + jayFoot(), z: V.limb.z, yaw: 0.7 }), near: () => { const r = Math.hypot(b.x, b.z), a = r > 22 ? Math.atan2(-b.x, -b.z) : b.yaw - 0.1, x = b.x + Math.sin(a) * 15, z = b.z + Math.cos(a) * 15; return { x, y: jayFoot(), z, yaw: a + Math.PI - 0.7 }; } };
const jayFoot = () => V.jay.foot;
function jayFly(to, next) { jay.from = { x: jay.x, y: jay.y, z: jay.z }; jay.to = to; jay.mode = 'fly'; jay.t = 0; jay.next = next; jay.T = Math.max(1.4, Math.hypot(to.x - jay.x, to.y - jay.y, to.z - jay.z) / 17); }
function callJay() {
  if (jay.mode !== 'limb') { say('The blue jay is already busy', 1.8); return; }
  say('Here comes the blue jay! It\'s about three times as long as a hummingbird', 3); sfx.jay(); jayFly(JAYSPOTS.near(), ['hawk', 'acorn', 'blue'][jay.trick++ % 3]);
}
const JAYTALK = { hawk: 'The hawk\'s scream! But look, no hawk: the blue jay copied it. Maybe to scare other birds away from the food', acorn: 'The blue jay hides an acorn in the ground for winter. It hides thousands, and forgets some, and those grow into oak trees', blue: 'A blue jay\'s feathers have no blue paint in them. Tiny bubbles inside bounce only blue light back to your eyes' };
function runJay(dt) {
  const J = V.jay, j = jay; j.t += dt;
  if (j.mode === 'limb') { const p = JAYSPOTS.limb(); Object.assign(j, p); j.fly = Math.max(0, j.fly - dt * 3); if (j.t > 9) { j.t = 0; j.hop = 1; } }
  if (j.mode === 'fly') {
    const u = c01(j.t / j.T), k = sm(u), f = j.from, to = j.to; j.fly = Math.min(1, j.fly + dt * 4);
    j.x = f.x + (to.x - f.x) * k; j.z = f.z + (to.z - f.z) * k; j.y = f.y + (to.y - f.y) * k + Math.sin(u * Math.PI) * 5;
    const want = u > 0.85 ? to.yaw : Math.atan2(to.x - f.x, to.z - f.z); j.yaw += wrapA(want - j.yaw) * Math.min(1, dt * 5);
    if (u >= 1) { j.mode = j.next; j.t = 0; if (j.mode === 'hawk') { sfx.hawk(); } if (JAYTALK[j.mode]) say(JAYTALK[j.mode], 6); if (j.mode === 'acorn' && !j.acorn) { j.acorn = quietly(() => V.acorn(0, 0, 0, V.jay.head)); j.acorn.position.set(0, -1.1, 3.4); } }
  } else if (j.mode !== 'limb') {
    j.fly = Math.max(0, j.fly - dt * 4); j.crest = j.mode === 'hawk' ? 1 : 0.3;
    const peck = j.mode === 'acorn' && j.t > 1.2 && j.t < 3.6 ? Math.max(0, Math.sin(j.t * 6)) : 0; J.body.rotation.x += (0.55 * peck + (j.mode === 'acorn' && j.t > 1 && j.t < 4 ? 0.4 : 0) - J.body.rotation.x) * Math.min(1, dt * 10);
    if (j.mode === 'acorn' && j.t > 3.8 && j.acorn) { J.head.remove(j.acorn); j.acorn = null; plant(); }
    if (j.t > 7.5) { j.crest = 0; jayFly(JAYSPOTS.limb(), 'limb'); sfx.jay(); }
  }
  if (j.mode === 'fly' || j.mode === 'limb') J.body.rotation.x += (0 - J.body.rotation.x) * Math.min(1, dt * 5);
  j.hop = Math.max(0, j.hop - dt * 1.4);
  J.g.position.set(j.x, j.y + Math.abs(Math.sin(j.hop * Math.PI * 2)) * 0.8 * j.hop, j.z); J.g.rotation.y = j.yaw;
  J.head.rotation.y = j.fly > 0.2 ? 0 : Math.sin(b.t * 0.9) * 0.5; J.head.rotation.z = j.fly > 0.2 ? 0 : Math.sin(b.t * 0.43) * 0.25;
  J.crest.rotation.x = -1.0 + 0.8 * j.crest; J.crest.scale.y = 0.7 + 0.5 * j.crest;
  const flap = Math.sin(b.t * 15) * j.fly; for (const { w, s } of J.wings) { w.rotation.z = s * (1.45 * j.fly + flap * 0.8); w.rotation.y = s * 0.9 * j.fly; w.scale.set(1, 1 + 0.4 * j.fly, 1 + 0.15 * j.fly); }
  for (const l of J.legs) l.rotation.x = 1.0 * j.fly;
  for (const t of j.trees) if (t.k < 1) { t.k = Math.min(1, t.k + dt * 0.12); t.g.scale.setScalar(Math.max(0.01, sm(t.k))); }
}
// the acorn it forgot: a little oak seedling comes up
function plant() {
  const j = jay, x = j.x + Math.sin(j.yaw) * 7, z = j.z + Math.cos(j.yaw) * 7;
  if (j.trees.length > 5) { const t = j.trees.shift(); V.set.remove(t.g); }
  const g = quietly(() => { const g2 = new THREE.Group(); g2.position.set(x, 0, z); V.set.add(g2); V.add(new THREE.CylinderGeometry(0.1, 0.2, 4, 7), V.woodM, 0, 2, 0, g2); for (let n = 0; n < 5; n++) { const l = V.add(new THREE.SphereGeometry(1, 8, 6).scale(0.5, 0.08, 1).translate(0, 0, 0.9), V.leafM, 0, 2.2 + n * 0.45, 0, g2); l.rotation.set(-0.4, n * 2.4, 0); } return g2; });
  g.scale.setScalar(0.01); j.trees.push({ g, k: -0.6 });
}

// ---------- buttons ----------
function goHome(why) { if (b.home) return; b.home = why; b.homeT = 0; fadeEl().style.opacity = '1'; }
function runHome(dt) {
  if (!b.home) return; b.homeT += dt;
  if (b.homeT > 0.45 && b.homeT - dt <= 0.45) { const keep = b.home; birdReset(); b.home = keep; b.homeT = 0.46; fadeEl().style.opacity = '0'; }
  if (b.homeT > 0.9) { if (b.home === 'button') say('Back on the home perch', 2); b.home = null; }
}
const atHome = () => b.perch === 'home' && Math.hypot(b.x, b.z) < 0.05 && Math.abs(b.y) < 0.05 && Math.abs(wrapA(b.yaw)) < 0.02;
function birdAct(id) {
  if (!flying() || b.home || S.pending !== null) return;
  if (id === 'slow') say(S.on.slow ? (b.fly > 0.5 ? 'Slow motion! Watch the wing tips: they draw a sideways figure eight, so the wings push air down both ways' : 'Slow motion! Now fly, and watch the wings') : 'Full speed: about fifty wing beats every second. Too fast to see', 5);
  if (id === 'jay') callJay();
  if (id === 'eyes') say(S.on.eyes ? 'Bird eyes! Birds see ultraviolet, a color people can\'t. Nobody knows how it looks to them, so here it glows violet. It shows them the way to the nectar' : 'People eyes again', 6);
  if (id === 'heart') { const n = b.sleepK > 0.5 ? 1 : b.fly > 0.5 ? 20 : 5; b.heart = { t: 0, next: 0, n }; say(n === 20 ? 'Thump-thump! Flying hard, its heart beats about twenty times every second. Yours beats one or two' : n === 5 ? 'Resting, its heart slows down to about five beats a second' : 'In its deep night sleep, the heart slows down to about one beat a second', 5); }
  if (id === 'bhome') { if (atHome()) say('We are home!', 1.6); else goHome('button'); }
}
function birdCaption() {
  if (b.home) return 'Back to the home perch';
  if (b.sleepK > 0.6) return 'Shh. On cold nights a hummingbird goes into a deep sleep called torpor, to save its energy';
  if (b.sip) return b.sip.t < 0.9 ? 'In goes the beak' : !b.sip.done ? 'Its tongue laps up nectar, thirteen licks every second' : 'Pull the stick back. Only hummingbirds can fly backward out of a flower!';
  if (b.perch === 'home') return b.seen.off ? 'Resting on the home perch. Hold Up to fly' : 'Hummingbird mode! Everything looks giant from down here. Hold Up to fly';
  if (b.perch) return 'Resting. Hummingbird feet are too tiny to walk, but just right for holding a twig';
  if (b.slowK > 0.5) return 'See the figure eight? The wings push air down on the way forward and on the way back';
  if (b.back > 0.5) return 'Flying backward! Hummingbirds are the only birds that really can';
  if (b.lowT > 0) return 'It can\'t land on the ground: its feet are too tiny to walk. Find a twig to perch on';
  const r = Math.hypot(b.x, b.z); if (r > EDGE - 6) return 'That\'s the edge of the garden. Turn around';
  if (Math.hypot(b.x - V.nest.x, b.y - V.nest.y, b.z - V.nest.z) < 9) return 'A hummingbird nest! It\'s half as big as a walnut, with eggs as small as peas';
  const j = V.jay.g.position; if (Math.hypot(b.x - j.x, b.y - j.y, b.z - j.z) < 12) return 'Hello, blue jay! Its crest goes up when it\'s excited';
  if (S.on.eyes) return 'With bird eyes, the bright spots in the flowers say: nectar here!';
  if (b.pollen) return b.pollen.kind === 'balm' ? 'Pollen on its forehead! Find another pink, spiky flower' : 'Pollen on its forehead! Find another red trumpet flower';
  let best = null, bd = 13; for (const f of all()) { const d = Math.hypot(f.m.x - b.x, f.m.y - b.y, f.m.z - b.z); if (f.rest <= 0 && d < bd) { bd = d; best = f; } }
  if (best) return best.kind === 'feeder' ? 'A feeder! Fly up close, slowly, to drink' : best.kind === 'balm' ? 'Bee balm! Fly in close and slowly, beak first' : 'A trumpet flower, just the right shape for a long beak. Fly in close, slowly';
  if (Math.hypot(b.vx, b.vz) > 8) return 'Zoom! A hummingbird can fly as fast as a car drives through town';
  if (Math.hypot(b.vx, b.vy, b.vz) < 1) return 'Hovering! Its wings beat so fast they hum. That\'s how it got its name';
  return 'Off to find flowers! Red ones are easy for hummingbirds to spot';
}

// ---------- every frame ----------
function sink(k) {                 // trees and hills, far too small for a hummingbird's garden, sink out of sight
  if (k > 0 && !sunk) sunk = scrollers.map(s => ({ o: s.obj, y: s.obj.position.y }));
  if (sunk) { for (const q of sunk) { q.o.position.y = q.y - 24 * sm(k); q.o.visible = k < 0.99; } if (k === 0) sunk = null; }
}
let moved = false;
function runBird(dt, sdt, live) {
  if (on() && !V) build();
  if (!V) return;
  if (on() && !settled()) birdReset();
  const want = on() && !S.parkState ? 1 : 0, playing = on() && live;
  b.slowK += ((on() && S.on.slow ? 1 : 0) - b.slowK) * Math.min(1, dt * 4);
  const ts = 1 - 0.8 * b.slowK; b.t += dt * ts;
  if (S.pending !== null && on() && !b.home && S.birdAway) goHome('pending');
  runHome(dt);
  if (playing && !b.home && rest) { ui.readKeys(); fly(sdt * ts); }
  b.sleepK = c01(b.sleepK + (playing && b.perch && b.fly === 0 && S.night && S.nightK > 0.8 ? 0.35 : -1.2) * dt);
  b.ph += dt * FULL * (BEAT - (BEAT - 0.55) * b.slowK);
  b.eyeK += ((on() && S.on.eyes ? 1 : 0) - b.eyeK) * Math.min(1, dt * 4);
  if (b.heart) { const q = b.heart; q.t += dt; if (q.t >= q.next) { q.next += 1 / q.n; if (q.next < 2.6 || q.n === 1 && q.next < 5) sfx.heart(); } if (q.t > 5) b.heart = null; }
  S.birdHum = on() ? b.fly * ts : 0;
  S.birdAway = on() && settled() && !S.parkState && (!!b.home || !atHome());
  const vk = settled() ? want : want * ease(c01(S.tt / S.plan.T));
  b.k += (vk - b.k) * Math.min(1, dt * 2.2); if (b.k < 0.002 && !want) b.k = 0; if (b.k > 0.998 && want) b.k = 1;
  V.set.visible = b.k > 0.002; V.set.scale.y = Math.max(0.001, sm(b.k));
  if (b.k > 0 || sunk) sink(b.k);
  if (V.set.visible) {
    moved = true; const gx = on() ? b.x : 0, gz = on() ? b.z : 0;
    groundSet.position.x = -gx; groundSet.position.z = -gz; grass.position.x = gx; grass.position.z = gz;
    cloudSet.position.x = -gx * 0.1; cloudSet.position.z = -gz * 0.1; birdSet.position.x = -gx * 0.1; birdSet.position.z = -gz * 0.1;
    runJay(dt * ts);
    for (const f of [...V.flowers, ...V.sprouts, V.feeder]) { f.rest = Math.max(0, f.rest - dt); if (f.petal) { f.petal.emissiveIntensity = 0.45 * b.eyeK; f.heart.emissiveIntensity = 2.2 * b.eyeK; f.head.rotation.z = Math.sin(b.t * 1.1 + f.m.x) * 0.03; } }
    // the bee goes from flower to flower, and the butterfly wanders
    const T = b.t, n = V.flowers.length, u = (T * 0.11) % n, fa = V.flowers[Math.floor(u)].m, fb = V.flowers[(Math.floor(u) + 1) % n].m, bk = sm(c01((u % 1 - 0.35) / 0.65)); V.bee.position.set(fa.x + (fb.x - fa.x) * bk + Math.sin(T * 2.3) * 0.6, fa.y + (fb.y - fa.y) * bk + 1.2 + Math.sin(T * 3.1) * 0.5, fa.z + (fb.z - fa.z) * bk); V.bee.rotation.y = Math.atan2(fb.x - fa.x, fb.z - fa.z); for (const { w, s } of V.beeW) w.rotation.z = s * Math.sin(T * 60) * 0.6;
    const bx = Math.sin(T * 0.17) * 22, bz = Math.cos(T * 0.23) * 20; V.bfly.position.set(bx, 10 + Math.sin(T * 0.9) * 3 + Math.sin(T * 5) * 0.35, bz); V.bfly.rotation.y = Math.atan2(Math.cos(T * 0.17) * 0.17 * 22, -Math.sin(T * 0.23) * 0.23 * 20); for (const { w, s } of V.bfW) w.rotation.z = s * (0.2 + Math.sin(T * 5) * 1.0);
    for (const f of V.fireflies) { f.f.visible = S.nightK > 0.5 && Math.sin(T * 1.4 + f.p) > -0.2; f.a += dt * 0.05; f.f.position.set(Math.cos(f.a) * f.r, f.y + Math.sin(T * 0.8 + f.p), Math.sin(f.a) * f.r); }
  } else if (moved) { moved = false; groundSet.position.x = groundSet.position.z = grass.position.x = grass.position.z = cloudSet.position.x = cloudSet.position.z = birdSet.position.x = birdSet.position.z = 0; }
  ui.draw(playing && S.pending === null && !b.home);
  if (on()) { const set = (id, f) => { const q = document.querySelector(`#acts [data-id="${id}"]`); if (q) f(q); }; set('bhome', q => { q.hidden = atHome(); }); set('jay', q => { q.hidden = jay.mode !== 'limb'; }); }
  blob.visible = on() && settled() && b.y > 1.5; if (blob.visible) { blob.position.set(0, 0.35, 0.2); blob.material.opacity = 0.22 * (1 - 0.6 * S.nightK); }
}
// after the toy has been measured (so its size doesn't change with every wing beat): the wings beat, the tongue, the
// feathers, and the whole bird put where it's flying
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _x = new THREE.Vector3(1, 0, 0), _y = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1), _qa = new THREE.Quaternion();
let chest = null;
function placeBird(flyer) {
  flyerRef = flyer; const R = rig.bird; if (!R) return;
  if (!V || !on()) { if (trail && trail.parent) trail.parent.remove(trail); for (const d of R.fans) d.visible = false; R.tongue.position.z = 0; R.pollen.visible = false; rig.bot.scale.setScalar(1); return; }
  if (!settled()) { for (const d of R.fans) d.visible = false; R.pollen.visible = false; return; }
  flyer.updateMatrixWorld(true);
  if (!rest) measure(flyer);
  // the engines are its chest muscles: they stay put while the wings they ride on swing around
  if (!chest) chest = R.engines.map((e, i) => { const w = R.wings[i].j; w.updateMatrix(); e.updateMatrix(); return new THREE.Matrix4().multiplyMatrices(w.matrix, e.matrix); });
  const f = sm(b.fly), lean = HOVER;
  R.wings.forEach(({ j, s }, i) => {
    if (f > 0) {
      // a figure eight: forward and back like oars, flipping over at each end, a little up and down twice every beat
      const ph = b.ph, sweep = 1.05 * Math.cos(ph), twist = 0.75 * Math.sin(ph), rise = 0.18 * Math.sin(2 * ph) + 0.12;
      _qa.setFromAxisAngle(_x, lean + b.pitch * 0.4).multiply(_q.setFromAxisAngle(_y, -s * (sweep - 0.35))).multiply(_q.setFromAxisAngle(_z, s * rise)).multiply(_q.setFromAxisAngle(_x, -twist - 0.15));
      _q.setFromEuler(j.rotation).slerp(_qa, f); j.rotation.setFromQuaternion(_q, j.rotation.order);
    } else if (b.sleepK > 0) j.rotation.z -= s * 0.1 * sm(b.sleepK);
    j.updateMatrix(); const e = R.engines[i]; _m.copy(j.matrix).invert().multiply(chest[i]); _m.decompose(e.position, _q, _s); e.rotation.setFromQuaternion(_q);
    const d = R.fans[i]; d.visible = f > 0.3 && b.slowK < 0.6; d.material.opacity = 0.17 * f * (1 - b.slowK); d.rotation.x = lean + b.pitch * 0.4;
  });
  const breathe = Math.sin(b.t * (b.sleepK > 0.5 ? 1 : 3)) * 0.02;
  R.tongue.position.z = b.tongue ? 0.5 + 0.28 * Math.sin(b.t * 26) : 0;
  R.pollen.visible = !!b.pollen;
  const look = b.perch ? Math.sin(b.t * 0.8) * 0.5 * (1 - b.sleepK) : 0, nod = 0.45 * sm(b.sleepK) - b.pitch * 0.5; for (const h of [rig.head, R.crown]) { h.rotation.y += look; h.rotation.x += nod; }
  for (const l of R.lids) l.scale.y = Math.max(0.001, sm(b.sleepK));
  rig.bot.scale.setScalar(1 + (0.05 * sm(b.sleepK)) + breathe * 0.3);
  // put it in the air
  flyer.rotation.order = 'YXZ'; flyer.rotation.x += b.pitch; flyer.rotation.y += b.yaw; flyer.rotation.z += b.roll;
  flyer.position.y += b.y + (b.fly > 0.5 && !reduceMotion ? Math.sin(b.t * 2.1) * 0.06 : 0);
  flyer.updateMatrixWorld(true);
  // Slow motion: dots trace the path of the wing tips
  if (trail) {
    if (trail.parent !== flyer) flyer.add(trail);
    const show = b.slowK > 0.3 && f > 0.6; trail.visible = show; trail.material.opacity = show ? 0.9 * b.slowK : 0;
    if (show) { const a = trail.geometry.attributes.position, n = a.count / 2, at = trail.userData.at++ % n; R.wings.forEach(({ j, s }, i) => { _p.set(s * 3.6, 0, -1.3); j.localToWorld(_p); flyer.worldToLocal(_p); a.setXYZ(at + i * n, _p.x, _p.y, _p.z); if (!trail.userData.full) for (let k = at + 1; k < n; k++) a.setXYZ(k + i * n, _p.x, _p.y, _p.z); }); if (at === n - 1) trail.userData.full = true; a.needsUpdate = true; } else { trail.userData.at = 0; trail.userData.full = false; }
  }
}
// its throat flashes ruby when the light catches it, and looks nearly black from the side, as the real feathers do
function birdGlint(camera) {
  if (!on() || !V || !rig.bird) return;
  rig.head.getWorldPosition(_p); _s.set(0, 0, 1).applyQuaternion(rig.head.getWorldQuaternion(_q)); const d = _m2 && camera.position.clone().sub(_p).normalize().dot(_s); rig.bird.ruby.emissiveIntensity = 0.9 * c01((d + 0.1) / 0.8);
}
function birdView() { const up = flying() && !!V; if (!up) return { on: false, zoom: 0 }; const moving = b.fly > 0.3; return { on: true, chase: moving, yaw: b.yaw, theta: b.yaw + (b.sip ? Math.PI + 1.9 : b.slowK > 0.5 ? 0.75 : Math.PI - 0.5), phi: b.sip ? 1.35 : 1.24, zoom: b.sip ? -0.05 : 0.25, quick: 1.2 }; }

window.__bird = { b, C, jay, get V() { return V; }, get perches() { return perches.map(p => ({ ...p })); }, spot: i => spotFor(V.flowers[i]), feeder: () => spotFor(V.feeder), place: (x, y, z, yaw = 0) => { Object.assign(b, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, perch: null, sip: null, fly: 1, cool: 0, last: null }); } };
export { birdAct, birdCaption, birdGlint, birdReset, birdView, placeBird, runBird };
