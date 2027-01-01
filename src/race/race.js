import * as THREE from 'three';
import { camera, grass, groundSet, reduceMotion, renderer, scene, stage, sun } from '../world/setup.js';
import { birdSet, cloudSet, puff } from '../scenery/sky.js';
import { scrollers } from '../scenery/nature.js';
import { sfx } from '../audio/audio.js';
import { S, c01, ease, rig, say, settled, sm } from '../game/state.js';
import { quietly } from '../rig/rig.js';
import { makePerson, signTex, walkPose } from '../people/people.js';
import { useValley } from '../heli/heli.js';
import { LAKE, runValley } from '../heli/valley.js';
import { DOOR, HOTEL, STOP, runHotel } from '../heli/hotel.js';
import { drawInside, enterInside, insideCaption, insideGo, insideLabel, insideState, insideUse, leftInside, runInside } from './inside.js';
import { WALKC, buildWalk } from './walk.js';
import { buildWard, drawWard, enterWard, runWard, wardCaption, wardGo, wardLabel, wardState, wardUse } from '../police/ward.js';   // inside Jasper Hospital (pure functions, nothing built until it's used)
import { HALF, PIT, WALL, buildFriend, buildTrack } from './track.js';
import { buildRaceControls } from './controls.js';

// Jasper's idea: "Jasper said he would like a new car" (a race car). Skyrender becomes an open-wheel race car and drives
// Jasper Raceway. The true things it plays with: a race car's wings are a plane's wings upside down, so the faster it
// goes the harder the air pushes it onto the road; tires can only hold on so hard, so bends have to be taken slower;
// gravel and walls of old tires stop a car that slides off, gently; the pit crew changes four tires in about two
// seconds; a flap in the back wing opens on the straights; slick tires slip in the rain, and rain tires have grooves.
// Built the first time he picks the race car; nothing else in the toy changes.
const C = { go: false, brake: false, held: false, steer: 0, touched: false };
const MZ = 1.55, VMAX = 24, G = Math.PI * 2;
const r = { x: 0, z: 0, yaw: 0, v: 0, i: 0, off: 0, st: 0, wheel: 0, surf: 'road', slide: 0, roll: 0, pitch: 0, k: 0, t: 0, auto: null, pit: null, crash: null, race: null, home: null, homeT: 0, tires: 'slick', rainK: 0, flapK: 0, draft: 0, squeal: 0, broke: 0, jack: 0, lap: 0, cheer: 0, yellow: 0, thumb: 0, seen: {} };
let T = null, ui = null, puffs = null, drops = null, friends = null, sunk = null, debris = null, shards = null, V = null, walker = null, walkUI = null, amb = null, wife = null;
const WC = WALKC;                     // the walking stick, inside the hotel (shared with the officer in the hospital)
const on = () => S.plan.to === 9;
const driving = () => on() && settled() && !S.parkState;
const fadeEl = () => document.getElementById('cabFade');
const wrapA = a => ((a + Math.PI) % G + G) % G - Math.PI;
function press(id, v) { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) b.setAttribute('aria-pressed', String(v)); }

function build() {
  quietly(() => {
    T = buildTrack(MZ); ui = buildRaceControls(C);
    puffs = []; for (let i = 0; i < 60; i++) { const m = new THREE.Mesh(puff, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); puffs.push({ m, t: 9, life: 1 }); }
    const n = 220, pos = new Float32Array(n * 6), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const x = Math.random() * 44 - 22, y = Math.random() * 16, z = Math.random() * 44 - 22; pos.set([x, y, z, x, y - 0.55, z], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.5 })); drops.visible = false; drops.frustumCulled = false; scene.add(drops);
    friends = [[0x3f6e9a, 7], [0x4d7a4a, 12], [0xc08a3a, 3]].map(([c, num], n2) => { const f = buildFriend(c, num); f.g.visible = false; T.set.add(f.g); return { ...f, i: 0, off: 0, want: 0, v: 0, n: n2, lap: 0 }; });
    const tg = new THREE.TorusGeometry(0.36, 0.17, 6, 12), tm = new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.95 }); debris = []; for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(tg, tm); m.castShadow = true; m.visible = false; T.set.add(m); debris.push({ m, vx: 0, vy: 0, vz: 0 }); }
    // pieces of wing and bodywork for a big wreck: race car bodies are made to break off in pieces, which soaks up the bump
    // the driver, for climbing out at the hotel: the same white suit and maroon helmet as the driver in the car
    walker = makePerson({ shirt: 0xd8d5cb, pants: 0xd8d5cb, skin: 0xd9a47a, hair: 0x5a3a26 }); walker.scale.setScalar(1.35); walker.visible = false; scene.add(walker);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshStandardMaterial({ color: 0x7a2430, roughness: 0.3, metalness: 0.1 })); helm.castShadow = true; walker.add(helm); walker.userData.helm = helm;
    walkUI = buildWalk();
    amb = buildAmbulance(); T.set.add(amb.g); for (const m of amb.crew) T.set.add(m);
    wife = buildWife(); T.set.add(wife);
    const sg = new THREE.BoxGeometry(0.4, 0.05, 0.26); shards = []; for (let i = 0; i < 18; i++) { const m = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0x22262a, roughness: 0.6 })); m.castShadow = true; m.visible = false; T.set.add(m); shards.push({ m, vx: 0, vy: 0, vz: 0, spin: 0 }); }
  });
}
function toStart(i = 0, off = 0) { const q = T ? T.at(i, off, {}) : { x: 0, z: 0, yaw: 0 }; Object.assign(r, { x: q.x, z: q.z, yaw: q.yaw, v: 0, i: T ? T.ix(i) : 0, off, offV: 0, st: 0, slide: 0, roll: 0, pitch: 0 }); }
function raceReset() {
  toStart(); Object.assign(r, { x: 0, z: 0, yaw: 0, auto: null, pit: null, crash: null, race: null, home: null, homeT: 0, tires: 'slick', flapK: 0, draft: 0, broke: 0, jack: 0, lap: 0, yellow: 0, thumb: 0, surf: 'road' });
  Object.assign(C, { go: false, brake: false, held: false, steer: 0, touched: false });
  if (friends) for (const f of friends) f.g.visible = false;
  if (debris) for (const d of debris) d.m.visible = false;
  clearWreck();
  r.trip = null; if (walker) { walker.visible = false; helmOn(true); }
  if (amb) { amb.g.visible = false; for (const m of amb.crew) m.visible = false; }
  if (T) for (const l of T.lights) l.emissiveIntensity = 0;
}

// ---------- driving ----------
// Grip: how hard the tires can pull the car around a bend. The wings add more the faster it goes.
const tireGrip = () => S.on.rain ? (r.tires === 'rain' ? 0.88 : 0.55) : (r.tires === 'rain' ? 0.8 : 1);
function surface(off) {
  const a = Math.abs(off), p = T.P[r.i], s = Math.sign(off);
  if (a <= HALF + 0.9) return 'road';
  const z = T.zOf(r.i); if (Math.abs(p.x) < 3 && off > 0 && z > PIT.z0 && z < PIT.z3 && off < T.pitOff(z) + 3) return 'pit';
  return p.bend === s && a < WALL + 1 ? 'gravel' : 'grass';
}
// steering itself: look a little way ahead along the road (or the pit lane) and aim there
function pilot(off) {
  const look = 5 + r.v * 0.55, q = T.at(r.i + look / T.step, typeof off === 'function' ? off(r.i + look / T.step) : off, {});
  return Math.max(-1, Math.min(1, -wrapA(Math.atan2(q.x - r.x, q.z - r.z) - r.yaw) * 2.6));
}
function drive(dt) {
  let go = C.go, brake = C.brake, steer = C.held ? C.steer : null;
  const p = T.P[r.i], z = T.zOf(r.i);
  if (r.auto) {                                         // the team drives it in to the pits
    const a = r.auto; steer = null;
    const line = i => { const zz = T.zOf(i); return a === 'pit' ? T.pitOff(zz) : 0; };
    const inLane = Math.abs(p.x) < 3 && z > PIT.z0 - 24 && z < 0.5;
    let want = p.vmax * 0.8 * (S.on.rain ? 0.8 : 1);
    if (inLane) { want = Math.min(want, z > PIT.z0 + 6 ? 7 : 10); want = Math.min(want, Math.sqrt(Math.max(0, -z) * 2 * 5) + 0.3); }
    go = r.v < want - 0.2; brake = r.v > want + 0.6; steer = pilot(line);
    if (inLane && Math.abs(z) < 0.5 && r.v < 1.2) { r.v = 0; r.auto = null; startPit(false); return; }
  } else if (steer === null && r.surf === 'pit' && r.off > 4) steer = r.v > 0.3 ? pilot(i => T.pitOff(T.zOf(i))) : 0;      // out along the pit lane
  else if (steer === null) steer = r.v > 0.3 ? pilot(Math.max(-3.6, Math.min(3.6, r.off * 0.9))) : 0;
  r.st += (steer - r.st) * Math.min(1, dt * 9);
  // speed
  const fast = VMAX + 3 * r.flapK + 2 * r.draft, g = tireGrip();
  r.surf = surface(r.off);
  const top = r.surf === 'road' || r.surf === 'pit' ? fast : r.surf === 'grass' ? 11 : 6;
  if (go && !r.back) r.v += Math.max(-9, 8.5 * (1 - (r.v / top) ** 2)) * dt * (r.surf === 'gravel' ? 0.7 : 1);
  else if (!brake) r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), (2 + Math.abs(r.v) * 0.06) * dt);
  if (brake) { if (r.v > 0.05) { r.v = Math.max(0, r.v - 15 * Math.max(0.6, g) * dt); r.stopT = 0; } else { r.stopT = (r.stopT || 0) + dt; if (r.stopT > 0.35) r.v = Math.max(-4, r.v - 5 * dt); } } else if (go && r.v < 0) r.v = Math.min(0, r.v + 9 * dt);
  if (r.surf === 'gravel') r.v -= Math.sign(r.v) * Math.min(Math.abs(r.v), (Math.abs(r.v) > 5 ? 13 : 0) * dt);
  if (r.surf === 'grass' && r.v > 11) r.v -= 9 * dt;
  // turning: as sharply as he asks, or as sharply as the tires can hold on
  const ask = -r.st * Math.sign(r.v || 1) * Math.min(1.15, Math.abs(r.v) / 5.2), hold = (11 + 0.012 * r.v * r.v) * g * (r.surf === 'grass' ? 0.6 : 1) * (1 - 0.18 * r.flapK), most = hold / Math.max(2, Math.abs(r.v));
  const turn = Math.max(-most, Math.min(most, ask)), over = Math.abs(ask) - most;
  // only a real slide when the road needs more turn than the tires can give
  const need = Math.abs(p.k) * Math.abs(r.v);
  const sliding = over > 0.05 && need > most * 0.98 && r.v > 8;
  r.slide += ((sliding ? 1 : 0) - r.slide) * Math.min(1, dt * 6);
  r.yaw += turn * dt; r.roll += (turn * r.v * 0.0016 - r.roll) * Math.min(1, dt * 5);
  const acc = (go ? 1 : 0) - (brake && r.v > 1 ? 1.4 : 0); r.pitch += (-acc * 0.008 - r.pitch) * Math.min(1, dt * 5);
  r.x += Math.sin(r.yaw) * r.v * dt; r.z += Math.cos(r.yaw) * r.v * dt;
  const was = r.i, n = T.nearest(r.x, r.z, r.i); r.offV = dt > 0 ? (n.off - r.off) / dt : 0; r.i = n.i; r.off = n.off;      // offV: how fast it's moving sideways
  if (was > T.N * 0.9 && r.i < T.N * 0.1 && r.v > 0) { r.lap++; r.cheer = 4; if (!r.race) say(['A whole lap! The crowd cheers', 'Another lap around Jasper Raceway', 'Round and round! Hear the crowd?'][(r.lap - 1) % 3], 2.6); sfx.cheer(); }
  if (was < T.N * 0.1 && r.i > T.N * 0.9 && r.v < 0) r.lap--;
  // the tire wall, and the pit wall
  const a = Math.abs(r.off), side = Math.sign(r.off), lim = p.bend === side ? WALL - 1.6 : 22;
  if (a > lim) {
    const q = T.at(r.i, side * lim, {}), into = Math.sin(r.yaw - q.yaw) * r.v * side;       // how fast it's going into the wall
    if (p.bend === side && into > 4.5) { hitWall(side); return; }
    r.x = q.x; r.z = q.z; r.off = side * lim; if (into > 0) { r.yaw += wrapA(q.yaw - r.yaw) * Math.min(1, dt * 6); if (r.v > 4) r.v -= 12 * dt; }
    if (p.bend === side && r.bumpT !== 1) { r.bumpT = 1; sfx.thump(); }
  } else r.bumpT = 0;
  if (Math.abs(p.x) < 3 && z > -32 && z < 27 && r.off > 5.6 && r.off < 8 && !r.auto) { const keep = r.off < 6.8 ? 5.6 : 8; r.x += (keep - r.off) * p.tz; r.z -= (keep - r.off) * p.tx; r.off = keep; }
  if (r.surf === 'gravel' || (r.surf === 'grass' && r.v > 6)) r.yellow = 3;
  r.yellow = Math.max(0, r.yellow - dt);
  // dust, spray and tire smoke
  if (r.v > 5 && !reduceMotion) {
    const back = () => [r.x - Math.sin(r.yaw) * 1.8 + (Math.random() - 0.5) * 1.6, r.z - Math.cos(r.yaw) * 1.8 + (Math.random() - 0.5) * 1.6];
    if ((r.surf === 'gravel' || r.surf === 'grass') && Math.random() < dt * 22) emit('dust', ...back());
    else if (r.slide > 0.4 && Math.random() < dt * 18) emit('smoke', ...back());
    else if (r.rainK > 0.5 && Math.random() < dt * 20) emit('spray', ...back());
  }
  if (r.slide > 0.5 && (r.squeal -= dt) <= 0) { r.squeal = 1.4; sfx.squeal(); }
  r.wheel += r.v * dt / 0.5;
}
function hitWall(side) {
  const q = T.at(r.i, side * WALL, {}); r.crash = { t: 0, side, phase: 'hit', v: r.v }; r.auto = null; r.slide = 0; r.yellow = 8;
  if (r.race) { r.race = null; S.on.race = false; press('race', false); }
  sfx.crash();
  debris.forEach((d, n) => { const a = q.yaw + (Math.random() - 0.5) * 3; d.m.visible = true; d.m.position.set(q.x + (Math.random() - 0.5) * 3, 0.4 + (n % 2) * 0.4, q.z + (Math.random() - 0.5) * 3); d.vx = Math.sin(a) * (2 + Math.random() * 4); d.vz = Math.cos(a) * (2 + Math.random() * 4); d.vy = 3 + Math.random() * 4; d.spin = Math.random() * 6; });
  for (let n = 0; n < 10; n++) emit('dust', r.x + (Math.random() - 0.5) * 3, r.z + (Math.random() - 0.5) * 3);
  say('Into the tire wall! The tires squash and soak up the bump, and the halo and belts keep the driver safe', 3);
}
// Jasper's change: "Instead of going through the cars it’s going to have a biiiiiiiiiiiiiiiiiiig wreck!!!!" Bumping into a racing
// friend is a big wreck: both cars spin away, pieces of wing and bodywork fly, sparks and tire smoke, and the red flag
// stops the race. The true things: the bodywork is made to break off in pieces, which soaks up the bump; the driver
// sits in a very strong shell with the halo over their head; strong ropes inside, called tethers, keep the wheels on.
// Both drivers give a thumbs up, and the crew fixes everything in the pits.
function wreck(f, side) {
  const s = side >= 0 ? -1 : 1, P = f.g.position;                 // each car spins away from the other
  r.crash = { t: 0, phase: 'wreck', side: s, v: Math.max(r.v, 6), dir: r.yaw - s * 0.25, spin: s * (4 + r.v * 0.18), f }; r.auto = null; r.slide = 0; r.v = 0; r.yellow = 12;
  f.wreck = { t: 0, x: P.x, z: P.z, yaw: f.g.rotation.y, v: Math.max(f.v, 6), dir: f.g.rotation.y + s * 0.35, spin: -s * (4 + f.v * 0.15) };
  if (r.race) r.race.phase = 'red'; T.flagM.color.setHex(0xc23a2e);                // the red flag: everyone stops
  sfx.crash(); sfx.squeal(); say('CRASH! A biiiig wreck!', 1.6);
  const cx = (r.x + P.x) / 2, cz = (r.z + P.z) / 2;
  shards.forEach((d, n) => { const a = Math.random() * G, sp = 3 + Math.random() * 7; d.m.material.color.setHex(n % 3 ? f.paint : n % 2 ? 0xe8e7e2 : 0x22262a); d.m.visible = true; d.m.position.set(cx + Math.random() - 0.5, 0.6 + Math.random() * 0.6, cz + Math.random() - 0.5); d.vx = Math.sin(a) * sp + Math.sin(r.crash.dir) * 6; d.vz = Math.cos(a) * sp + Math.cos(r.crash.dir) * 6; d.vy = 3 + Math.random() * 6; d.spin = 4 + Math.random() * 10; });
  for (let n = 0; n < 16; n++) emit(n % 2 ? 'spark' : 'smoke', cx + (Math.random() - 0.5) * 2.5, cz + (Math.random() - 0.5) * 2.5);
}
// a gentle touch: the two cars bump apart and carry on
const HARD = 3;                 // coming together sideways faster than this (steps a second) is a wreck; slower is a tap
function tap(f, s) {
  const keep = f.off - s * 1.85, q = T.at(r.i, keep, {}); r.x = q.x; r.z = q.z; r.off = keep; r.offV = 0; r.yaw -= s * 0.04 * Math.sign(r.v || 1);
  f.off = Math.max(-4.5, Math.min(4.5, f.off + s * 0.25)); f.offV = 0;
  if (r.tapT <= 0) { r.tapT = 2; r.taps = (r.taps || 0) + 1; sfx.thump(); say('Just a little tap! Gentle steering, so no wreck', 2.6); }
}
// a car spinning and sliding to a stop: it stops at the tire wall at the latest
function spinOut(o, dt, hint) {
  o.v *= Math.exp(-dt * 1.5); o.spin *= Math.exp(-dt * 1.2); if (o.v < 0.3) o.v = 0;
  const x = o.x + Math.sin(o.dir) * o.v * dt, z = o.z + Math.cos(o.dir) * o.v * dt, n = T.nearest(x, z, hint);
  if (Math.abs(n.off) < WALL - 1.8) { o.x = x; o.z = z; } else if (o.v > 0) { o.v = 0; o.spin *= 0.4; sfx.thump(); }
  o.yaw += o.spin * dt;
  if (o.v > 3 && !reduceMotion && Math.random() < dt * 26) emit(Math.random() < 0.3 ? 'spark' : 'smoke', o.x, o.z);
  return n;
}
function clearWreck() {
  if (shards) for (const d of shards) d.m.visible = false;
  if (friends) for (const f of friends) { f.wreck = null; f.arm.visible = false; f.g.rotation.z = 0; }
  if (T) T.flagM.color.setHex(0xe0b82e);
}
function runCrash(dt) {
  const c = r.crash; c.t += dt;
  if (c.phase === 'wreck') {
    const me = { x: r.x, z: r.z, yaw: r.yaw, v: c.v, dir: c.dir, spin: c.spin }, n = spinOut(me, dt, r.i);
    Object.assign(r, { x: me.x, z: me.z, yaw: me.yaw, i: n.i, off: n.off }); c.v = me.v; c.spin = me.spin;
    r.broke = Math.min(1, r.broke + dt * 4); r.thumb = c.t > 2.4 ? 1 : 0;
    const f = c.f, w = f.wreck; w.t += dt; spinOut(w, dt, T.ix(Math.round(f.p)));
    f.g.position.set(w.x, 0.02, w.z); f.g.rotation.y = w.yaw; f.g.rotation.z = w.v > 2 ? Math.sin(w.t * 11) * 0.06 : 0;
    f.arm.visible = c.t > 2.8; f.arm.rotation.z = -0.25 + Math.sin(r.t * 6) * 0.12;
    if (c.t > 2.4 && c.t - dt <= 2.4) sfx.cheer();
    decide(c, 3.6);
    if (c.amb) { if (c.amb.ward) runAmbWard(dt); else runAmb(dt); } else if (c.t > 9.5) { c.phase = 'fade'; c.t = 0; fadeEl().style.opacity = '1'; }
    return;
  }
  if (c.phase === 'hit') {
    r.v *= 1 - Math.min(1, dt * 7); r.x -= Math.sin(r.yaw) * Math.max(0, 0.5 - c.t) * 5 * dt; r.z -= Math.cos(r.yaw) * Math.max(0, 0.5 - c.t) * 5 * dt; r.yaw += c.side * Math.max(0, 1 - c.t) * 1.4 * dt; r.broke = Math.min(1, r.broke + dt * 4);
    r.thumb = c.t > 1.4 && !c.out ? 1 : 0;
    decide(c, 2.2);
    if (c.amb) { if (c.amb.ward) runAmbWard(dt); else runAmb(dt); } else if (c.t > 4.6) { c.phase = 'fade'; c.t = 0; fadeEl().style.opacity = '1'; }
  } else if (c.phase === 'fade' && c.t > 0.5) {
    if (amb) { amb.g.visible = false; for (const m of amb.crew) m.visible = false; } if (walker) { walker.visible = false; helmOn(true); }
    if (c.f) { r.race = null; r.draft = 0; S.on.race = false; press('race', false); for (const f of friends) f.g.visible = false; for (const l of T.lights) l.emissiveIntensity = 0; clearWreck(); }
    r.crash = null; r.thumb = 0; const q = T.at(T.nearest(0, 0).i, PIT.off, {}); Object.assign(r, { x: q.x, z: q.z, yaw: 0, v: 0, off: PIT.off }); r.i = T.nearest(r.x, r.z).i; for (const d of debris) d.m.visible = false; fadeEl().style.opacity = '0'; startPit(true); }
}
// Jasper's idea: "When there's a wreck, Jasper will get to decide if it's big enough to send an ambulance to the hospital
// or not." After a crash the race waits for him: Send the ambulance, or Driver is OK. Real tracks keep ambulances waiting
// at spots all around the lap, so one is always close; it drives in with its lights and siren, two paramedics check the
// driver (wiggle your fingers, follow my finger), and all three ride to Jasper Hospital.
// Jasper's idea, "I'm going to go in the hospital", for the driver too: at the hospital the paramedics bring the driver
// in, and Jasper walks the driver around (police/ward.js, the same hospital the officer visits): a name band at the front
// desk, then the doctor checks from head to toe. Back to the race leaves any time.
// Even when the driver says OK, the track's doctor checks anyway: in real racing a doctor always checks after a big crash.
// AMBULANCE is written backward on the front, so drivers ahead can read it the right way in their mirrors.
function buildAmbulance() {
  const g = new THREE.Group(); g.visible = false;
  const M = (c, rr = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rr, ...o });
  const add = (geo, mat, x, y, z, p = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), white = M(0xf3f1ea), red = M(0xb3312b), dark = M(0x22262a, 0.8), glass = M(0x3d5568, 0.2);
  add(B(2.0, 2.1, 3.2), white, 0, 1.45, -0.6); add(B(2.0, 1.5, 1.5), white, 0, 1.15, 1.75); add(B(1.8, 0.6, 0.06), glass, 0, 1.6, 2.52);
  add(B(2.02, 0.28, 4.7), red, 0, 1.05, 0.15); add(B(2.02, 0.12, 4.7), red, 0, 2.2, -0.6);
  for (const [x, z] of [[0.95, 1.6], [-0.95, 1.6], [0.95, -1.3], [-0.95, -1.3]]) add(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16).rotateZ(Math.PI / 2), dark, x, 0.4, z);
  const lights = [M(0xb3312b, 0.4, { emissive: 0xff2a1a, emissiveIntensity: 0 }), M(0xf3f1ea, 0.4, { emissive: 0xffffff, emissiveIntensity: 0 })];
  for (const [k, x] of [[0, -0.6], [1, 0], [0, 0.6]]) add(B(0.5, 0.16, 0.3), lights[k], x, 2.6, 0.75);
  // the word on the front, written backward
  const tx = signTex('AMBULANCE', '#f3f1ea', '#b3312b', 512, 96, 64); tx.wrapS = THREE.RepeatWrapping; tx.repeat.x = -1;
  const word = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.32), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.8 })); word.position.set(0, 1.92, 2.51); g.add(word);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ map: signTex('+', '#f3f1ea', '#b3312b', 128, 64, 60), roughness: 0.8 })); st.position.set(s * 1.015, 1.75, -0.6); st.rotation.y = s * Math.PI / 2; g.add(st); }
  const crew = [0, 1].map(n => { const p = makePerson({ shirt: 0x2f4a6a, pants: 0x2f4a6a, skin: n ? 0x8c5a3c : 0xd9a47a, hair: n ? 0x1d1b19 : 0x6b4a2a }); p.scale.setScalar(1.35); p.visible = false; return p; });
  return { g, lights, crew };
}
// a spot on the track (track places), and the direction it faces
const trackAt = (i, off) => { const a = T.at(i, off, {}), b = T.at(i + 1, off, {}); return { x: a.x, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; };
const carSpot = () => ({ x: r.x, z: r.z + MZ });                           // where the car really is, in track places
const wt = p => ({ x: p.x - r.x, z: p.z - r.z });                          // a track place, on the screen (the walker isn't on the track)
function decide(c, at) {
  if (!c.choice && c.t >= at) { c.t = at; if (!c.ask) { c.ask = true; say('Is it a big wreck? You decide: send the ambulance, or the driver is OK', 6); } }
}
function chooseAmb(send) {
  const c = r.crash; if (!c || !c.ask) return;
  c.ask = false; c.choice = send ? 'amb' : 'ok';
  if (!send) { say('The driver waves: I\'m OK! The track doctor checks anyway, and says all good', 4.5); return; }
  const lane = Math.max(-3.2, Math.min(3.2, r.off)) * 0.6;
  c.amb = { t: 0, from: r.i - 46, to: r.i - 7, lane, out: r.i + 40 };
  sfx.siren(); say('The ambulance is coming! Ambulances wait all around the track, so one is always close', 4.5);
}
function runAmb(dt) {
  const c = r.crash, a = c.amb, t0 = a.t; a.t += dt; const at = x => t0 < x && a.t >= x, t = a.t;
  const g = amb.g; g.visible = t < 13.6;
  const flash = Math.floor(r.t * 6) % 2; amb.lights[0].emissiveIntensity = flash ? 2.2 : 0.2; amb.lights[1].emissiveIntensity = flash ? 0.2 : 2.2;
  let idx = a.to;
  if (t < 4) idx = a.from + (a.to - a.from) * (1 - Math.pow(1 - t / 4, 2));
  else if (t > 10.6) idx = a.to + (a.out - a.to) * Math.pow(Math.min(1, (t - 10.6) / 3), 2);
  const q = trackAt(idx, a.lane); g.position.set(q.x, 0, q.z); g.rotation.y = q.yaw;
  if (at(2.2) || at(10.6)) sfx.siren();
  // the paramedics and the driver
  const side = { x: q.x + Math.cos(q.yaw) * 1.6, z: q.z - Math.sin(q.yaw) * 1.6 }, back = { x: q.x - Math.sin(q.yaw) * 3.0, z: q.z - Math.cos(q.yaw) * 3.0 };
  const car = carSpot(), byCar = n => ({ x: car.x + (n ? -1.2 : 1.2) * Math.cos(r.yaw) - Math.sin(r.yaw) * -2.4, z: car.z - (n ? -1.2 : 1.2) * Math.sin(r.yaw) - Math.cos(r.yaw) * -2.4 }), mid = { x: car.x - Math.sin(r.yaw) * -2.6, z: car.z - Math.cos(r.yaw) * -2.6 };
  const lerp = (p0, p1, u) => ({ x: p0.x + (p1.x - p0.x) * u, z: p0.z + (p1.z - p0.z) * u });
  amb.crew.forEach((m, n) => {
    m.visible = t > 4.3 && t < 10.6;
    let p = side, walk = false;
    if (t < 6.2) { p = lerp(side, byCar(n), Math.max(0, (t - 4.6) / 1.6)); walk = t > 4.6; }
    else if (t < 8.6) p = byCar(n);
    else { p = lerp(byCar(n), back, Math.min(1, (t - 8.6) / 2)); walk = true; }
    m.position.set(p.x, 0, p.z); m.rotation.y = Math.atan2(car.x - p.x, car.z - p.z) + (t > 8.6 ? Math.PI : 0);
    walkPose(m, r.t * 9 + n, walk ? 1 : 0);
    m.userData.arms[1].rotation.x = t > 7.2 && t < 8.6 ? -1.6 + Math.sin(r.t * 5 + n) * 0.2 : m.userData.arms[1].rotation.x;   // follow my finger
  });
  if (at(6.2)) { c.out = true; walker.visible = true; helmOn(true); }
  if (c.out && walker.visible) {
    let p, y = 0, walk = false;
    if (t < 7.0) { const u = sm((t - 6.2) / 0.8); p = lerp(car, mid, u); y = 0.85 * (1 - u) + Math.sin(u * Math.PI) * 0.35; }
    else if (t < 8.6) { p = mid; if (at(7.2)) helmOn(false); }
    else { p = lerp(mid, back, Math.min(1, (t - 8.6) / 2)); walk = true; }
    const w = wt(p); walker.position.set(w.x, y, w.z); walker.rotation.y = t < 8.6 ? r.yaw + Math.PI : Math.atan2(back.x - mid.x, back.z - mid.z); walkPose(walker, r.t * 9, walk ? 1 : 0);
    if (t > 10.6) walker.visible = false;
  }
  if (at(13.0)) fadeEl().style.opacity = '1';
  if (at(13.6)) { quietly(buildWard); enterWard('driver'); a.ward = true; a.t = 13.6; fadeEl().style.opacity = '0'; say('Jasper Hospital! The paramedics bring the driver in. Walk with the stick to the front desk', 5); }
}
// inside the hospital: walking around, until Back to the race (a quick fade, then off to the pits to fix the car)
function runAmbWard(dt) {
  const c = r.crash, a = c.amb;
  if (a.leave !== undefined) { a.leave += dt; if (a.leave > 0.5) { a.ward = false; c.phase = 'fade'; c.t = 0.45; } return; }
  runWard(dt, walkUI.C, say, r.t);
}
const inWard = () => !!(on() && r.crash && r.crash.amb && r.crash.amb.ward);
function leaveWard() { const a = r.crash.amb; if (a.leave === undefined) { a.leave = 0; fadeEl().style.opacity = '1'; } }
function ambCaption(a) {
  const t = a.t;
  return t < 4 ? 'Lights and siren! The ambulance drives in' : t < 6.2 ? 'Two paramedics hop out' : t < 7.2 ? 'The driver climbs out. Gently does it' : t < 8.6 ? 'Wiggle your fingers. Follow my finger with your eyes. Good!' : t < 10.6 ? 'Into the ambulance, just to be sure' : t < 13.6 ? 'Off to Jasper Hospital, siren on' : 'At Jasper Hospital: all fine!';
}

function emit(kind, x, z) {
  const p = puffs.find(q => q.t >= q.life); if (!p) return;
  const big = kind === 'dust' ? 0.3 : kind === 'spark' ? 0.09 : 0.22, spark = kind === 'spark';
  Object.assign(p, { t: 0, life: kind === 'spray' ? 0.7 : spark ? 0.4 : 1.1, x, y: spark ? 0.4 : 0.2, z, vx: (Math.random() - 0.5) * (spark ? 8 : 1.5), vy: kind === 'spray' ? 2 : spark ? 3 : 1, vz: (Math.random() - 0.5) * (spark ? 8 : 1.5), big: big * (0.7 + Math.random() * 0.6), a: kind === 'dust' ? 0.5 : spark ? 0.95 : 0.35 });
  p.m.material.color.setHex(kind === 'dust' ? 0xcbb88d : kind === 'spray' ? 0xdfe8ee : spark ? 0xffb04a : 0xf0f0ee); p.m.visible = true;
}
function runPuffs(dt) {
  for (const p of puffs) { if (p.t >= p.life) { p.m.visible = false; continue; } p.t += dt; const u = p.t / p.life; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.m.position.set(p.x - r.x, p.y, p.z - r.z + MZ); const s = p.big * (1 + u * 2.6); p.m.scale.set(s, s * 0.7, s); p.m.material.opacity = p.a * Math.min(1, u * 6) * (1 - u); }
  for (const d of shards) if (d.m.visible) fly(d, dt, 0.05);
  for (const d of debris) if (d.m.visible) fly(d, dt, 0.2);
}
function fly(d, dt, floor) {
  { d.vy -= 9.8 * dt; const m = d.m; m.position.x += d.vx * dt; m.position.y += d.vy * dt; m.position.z += d.vz * dt; if (m.position.y < floor) { m.position.y = floor; d.vy = Math.abs(d.vy) * 0.4; d.vx *= 0.7; d.vz *= 0.7; d.spin *= 0.6; } m.rotation.x += d.spin * dt; m.rotation.z += d.spin * 0.7 * dt; }
}

// ---------- the pit stop: the crew runs in, the car goes up on two jacks, four tires off, four tires on ----------
const SPOTS = [[2.75, -1.8], [-2.75, -1.8], [2.75, 1.8], [-2.75, 1.8], [0, 4.3], [0, -3.7], [1.2, 5.3]];      // by each wheel, front and back jacks, the stop sign
function startPit(fix) { r.pit = { t: 0, fix }; C.go = C.brake = false; r.v = 0; sfx.latch(); say(fix ? 'In the pits, the crew fixes everything: a new nose, a new wing, four new tires' : !r.found ? 'Pit stop! Tap the pit crew to see who does what. Can you find the driver\'s wife?' : 'Pit stop! Every person has one job, and they all do it at the same time', 4); }
function runPit(dt) {
  const p = r.pit, t0 = p.t; p.t += dt; const at = x => t0 < x && p.t >= x;
  r.jack += ((p.t > 1.1 && p.t < 4.0 ? 1 : 0) - r.jack) * Math.min(1, dt * 9); r.yaw *= 1 - Math.min(1, dt * 4); r.st *= 1 - Math.min(1, dt * 4);
  r.x += (PIT.off - r.x) * Math.min(1, dt * 3); r.z *= 1 - Math.min(1, dt * 3);
  p.off = p.t < 1.4 ? 0 : p.t < 2.1 ? sm((p.t - 1.4) / 0.7) : p.t < 2.8 ? 1 : p.t < 3.5 ? 1 - sm((p.t - 2.8) / 0.7) : 0;       // how far off the wheels are
  if (at(1.1)) sfx.hydraulic(); if (at(1.35) || at(3.4)) sfx.wheelGun(); if (at(4.0)) sfx.lock();
  if (at(2.4)) { r.tires = S.on.rain ? 'rain' : 'slick'; if (p.fix) r.broke = 0; }
  if (at(4.3)) { say(p.fix ? 'Good as new! The crew points: go, go, go!' : r.tires === 'rain' ? 'Rain tires on! Their grooves squeeze the water out of the way' : 'Four new tires! A real crew does this in about two seconds. Go, go, go!', 4); sfx.ding(); }
  if (p.t > 5.2) { r.pit = null; r.x = PIT.off; }
}
// Jasper's idea: the driver's wife is on the pit crew, with a phone, and he can find her among the other pit people.
// She wears the team's maroon like everyone else, but no helmet: her hair is up in a ponytail, and she always has her
// phone. Tap anyone in the pit crew and they say what their job is; she says who she is. When the car pulls in she holds
// the phone up for a picture, and after a crash she's on the phone telling the family he's OK.
function buildWife() {
  const p = makePerson({ shirt: 0x7a2430, pants: 0x2d3440, skin: 0xe2b48c, hair: 0x8a5a2b }); p.scale.setScalar(1.15);
  const hair = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.8 });
  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8).scale(1, 1.8, 1), hair); tail.position.set(0, 1.0, -0.15); p.add(tail);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.015, 6, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe2c46a })); band.position.set(0, 1.12, -0.13); p.add(band);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.015), new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.3, emissive: 0x3d5568, emissiveIntensity: 0.4 })); phone.position.set(0, -0.44, 0.06); p.userData.arms[1].add(phone);
  p.userData.phone = phone; return p;
}
// where she stands (by the pit wall, past the end of the crew's line) and what she's doing with the phone
function runWife() {
  const p = wife; if (!p) return;
  p.position.set(PIT.off + 5.2, 0, -5 + 7 * 1.5); p.rotation.y = -Math.PI / 2;
  const call = !!r.crash, snap = !!r.pit, a = p.userData.arms[1];
  a.rotation.x = call ? -2.6 : snap ? -1.55 : -0.9; a.rotation.z = call ? 0.45 : 0;
  p.userData.phone.rotation.x = snap ? -1.55 : 0;
}
const JOBS = ['A tire changer! One wheel gun, one tire, done in about two seconds', 'A tire changer! The wheel gun spins the nut off: zzzt', 'A tire changer! Old tire off, new tire on', 'A tire changer! There are four, one for each wheel', 'The front jack! It lifts the nose so the front tires can come off', 'The back jack! It lifts the back of the car', 'The stop sign! It stays down until every tire is on. Then: go!'];
const _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();
function raceTap(e) {
  if (!on() || !T || !T.set.visible || !wife) return;
  const rc = stage.getBoundingClientRect(); _ndc.set((e.clientX - rc.left) / rc.width * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
  _ray.setFromCamera(_ndc, camera);
  const people = [...T.crew, wife], hit = _ray.intersectObjects(people, true)[0]; if (!hit) return;
  let o = hit.object; while (o && !people.includes(o)) o = o.parent; if (!o) return;
  if (o === wife) { r.found = (r.found || 0) + 1; sfx.ding(); say(r.crash ? 'That\'s the driver\'s wife! She\'s on the phone telling the family: he\'s OK!' : r.pit ? 'That\'s the driver\'s wife! She\'s taking a picture of the pit stop for the family' : 'You found the driver\'s wife! She\'s on the pit crew, and her phone sends pictures home to the family', 5); }
  else { sfx.click(); say(JOBS[T.crew.indexOf(o)] + '. Can you find the driver\'s wife? She has a phone', 4.5); }
}
function runCrew(dt) {
  runWife();
  const p = r.pit, k = p ? (p.t < 4.2 ? sm(c01(p.t / 0.9)) : 1 - sm(c01((p.t - 4.2) / 0.9))) : 0;
  T.crew.forEach((m, n) => {
    const [sx, sz] = SPOTS[n], hx = PIT.off + 5.2, hz = -5 + n * 1.5, x = hx + (PIT.off + sx - hx) * k, z = hz + (sz - hz) * k;
    const busy = p && k > 0.98; m.position.set(x, 0, z); m.rotation.y = k > 0.02 && k < 0.98 ? Math.atan2((PIT.off + sx - hx) * (p && p.t < 4.2 ? 1 : -1), (sz - hz) * (p && p.t < 4.2 ? 1 : -1)) : busy ? Math.atan2(-sx || 0.001, n === 6 ? -1 : n > 3 ? -sz : 0) : -Math.PI / 2;
    if (n === 6 && busy) m.rotation.y = Math.PI;
    walkPose(m, r.t * 11 + n, k > 0.02 && k < 0.98 ? 1 : 0);
    if (busy && n < 6) { m.userData.arms[0].rotation.x = m.userData.arms[1].rotation.x = -1.2 + Math.sin(r.t * 20 + n) * 0.12; }
    if (n === 6) m.userData.arms[0].rotation.x = m.userData.arms[1].rotation.x = -1.4;
  });
}

// ---------- racing friends: five red lights come on, and when they all go out, go! ----------
const GRID = [[2.4, -2], [-2.4, -9], [2.4, -16], [-2.4, -23]], LAPS = 2;
function startRace() {
  r.home = 'grid'; r.homeT = 0; fadeEl().style.opacity = '1'; S.on.flap = false; press('flap', false);
}
function lineUp() {
  friends.forEach((f, n) => { f.g.visible = true; f.i = T.ix(T.N + GRID[n][1]); f.p = GRID[n][1]; f.off = f.want = GRID[n][0]; f.v = 0; f.done = false; });
  toStart(T.N + GRID[3][1], GRID[3][0]); r.auto = null; r.crash = r.pit = null; r.lap = -1;
  r.race = { phase: 'lights', t: 0, lit: 0 }; say('Everyone lines up. Five red lights come on, one at a time. When they all go out, go!', 5);
}
function runRace(dt) {
  const R = r.race; if (!R) return;
  R.t += dt;
  if (R.phase === 'lights') {
    const lit = Math.min(5, Math.max(0, Math.floor(R.t - 1.6))); if (lit > R.lit) { R.lit = lit; sfx.beep(false); }
    const out = R.t > 8.2; T.lights.forEach((l, n) => { l.emissiveIntensity = !out && n < lit ? 2.4 : 0; });
    if (out) { R.phase = 'go'; R.t = 0; sfx.beep(true); sfx.cheer(); r.cheer = 4; say('Lights out! GO!', 2.2); }
  }
  const mine = r.lap * T.N + r.i;
  if (R.phase === 'go' && mine >= LAPS * T.N) {
    R.phase = 'done'; R.t = 0; r.cheer = 8; sfx.cheer(); const ahead = friends.filter(f => f.p >= LAPS * T.N).length;
    say(ahead === 0 ? 'The checkered flag! Across the line first. The whole crowd waves' : 'The checkered flag! The racers wave to each other: good race!', 5);
  }
  for (const f of friends) {
    if (f.wreck) continue;
    const P = T.P[T.ix(f.p)], gap = mine - f.p;               // gap: how far behind him this friend is
    let want = R.phase === 'lights' || R.phase === 'red' ? 0 : Math.min(VMAX - 1.5 + f.n * 0.4, P.vmax) * (0.86 + 0.03 * f.n) * (S.on.rain ? 0.8 : 1); if (R.phase === 'done') want *= 0.6;
    // friends leave room: they steer around, and never bump into anyone
    f.want = [1.8, -1.8, 0][f.n];
    for (const o of [{ p: mine, off: r.off, v: r.v }, ...friends]) { if (o === f) continue; const d = o.p - f.p; if (Math.abs(d) < 9 && Math.abs(o.off - f.off) < 2.8) f.want = o.off > 0.5 ? Math.min(f.want, o.off - 3.2) : Math.max(f.want, o.off + 3.2); if (d > 0 && d < 7 && Math.abs(o.off - f.off) < 2.2) want = Math.min(want, Math.max(0, o.v - 0.5)); }
    f.want = Math.max(-4, Math.min(4, f.want));
    const o0 = f.off; f.v += Math.max(-14 * dt, Math.min(7 * dt, want - f.v)); f.p += f.v * dt / T.step; f.off += Math.max(-2.2 * dt, Math.min(2.2 * dt, f.want - f.off)) * Math.min(1, f.v / 4); f.offV = dt > 0 ? (f.off - o0) / dt : 0;
    const fi = Math.floor(f.p), u = f.p - fi, a = T.at(fi, f.off, {}), b = T.at(fi + 1, f.off, {}); f.g.position.set(a.x + (b.x - a.x) * u, 0.02, a.z + (b.z - a.z) * u); f.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    for (const w of f.wheels) w.rotation.x += f.v * dt / 0.5;
  }
  // He can't drive through a friend. Jasper's change: "If I Jasper spins the steering wheel just gently it will not have
  // any 😱 wreck,!!!": steering gently into a friend's side is just a tap (the cars bump apart, the way real racers sometimes
  // rub wheels), and only steering in hard, or ramming from behind, is a big wreck. Tucked in close behind, gently, he
  // slows to match. How hard is measured by how fast the two cars are coming together sideways.
  r.tapT = Math.max(0, (r.tapT || 0) - dt);
  if ((R.phase === 'go' || R.phase === 'done') && !r.crash) for (const f of friends) {
    const d = (f.p - mine) * T.step, side = f.off - r.off, s = Math.sign(side) || 1, closing = ((r.offV || 0) - (f.offV || 0)) * s;
    if (Math.abs(d) < 4.2 && Math.abs(side) < 1.8 && r.v + f.v > 3) {
      if (closing > HARD) { wreck(f, side); break; }
      tap(f, s); break;
    }
    if (d > 0 && d < 5.4 && Math.abs(side) < 1.9 && r.v > f.v) { if (r.v - f.v > 7) { wreck(f, side); break; } r.v = Math.max(f.v - 0.5, 0); }
  }
  // tucked in close behind another car, there's less air to push: that's drafting
  const tow = friends.some(f => { const d = f.p - mine; return d > 5 && d < 17 && Math.abs(f.off - r.off) < 1.8 && f.v > 8; }); r.draft += ((tow ? 1 : 0) - r.draft) * Math.min(1, dt * 2);
}
function endRace() { r.race = null; r.draft = 0; for (const f of friends) f.g.visible = false; for (const l of T.lights) l.emissiveIntensity = 0; say('The racing friends wave and drive home', 2.4); }

// ---------- Jasper's idea: Soubien Lake Hotel ----------
// "Jasper would like a hotel near soubien lake ; he wants to be able to go into as the driver of the race car." Soubien
// Lake is his name for Mirror Lake, in the valley. Drive to the hotel puts the track away and brings the valley out (a
// quick fade, like a long drive); the race car rolls in along the driveway and stops under the canopy by the doors. Go
// inside: the driver climbs out over the side, takes off the helmet and tucks it under an arm (drivers carry them
// indoors), and walks in. Inside (race/inside.js) he walks the driver around himself. Back to the race car walks out
// and climbs in; Back to the raceway goes home to the start line. Positions here are valley places: the toy stays in the
// middle and the valley slides under it, and the car's middle is MZ north of the spot (tp.x, tp.z).
const IN0 = { x: STOP.x - 4.4, z: STOP.z + 9 }, CTL = { x: STOP.x - 4.4, z: STOP.z }, IN1 = { x: STOP.x + 0.6, z: STOP.z };   // the drive in: a curve from the road to the doors
const bez = (u, k) => (1 - u) * (1 - u) * IN0[k] + 2 * (1 - u) * u * CTL[k] + u * u * IN1[k];
const bezD = (u, k) => 2 * (1 - u) * (CTL[k] - IN0[k]) + 2 * u * (IN1[k] - CTL[k]);
function startTrip() { r.trip = { phase: 'go', t: 0, vis: false, out: false, x: 0, z: 0 }; fadeEl().style.opacity = '1'; say('Off to Soubien Lake Hotel!', 2); }
function leaveHotel() { r.trip.phase = 'back'; r.trip.t = 0; fadeEl().style.opacity = '1'; sfx.click(); say('Back out to the race car', 1.2); }
// the car goes where the curve says: (tp.x, tp.z) is the valley spot under the world's middle, MZ behind the car's middle
function carAt(u) { const x = bez(u, 'x'), z = bez(u, 'z'), yaw = Math.atan2(bezD(u, 'x'), bezD(u, 'z')); r.trip.x = x; r.trip.z = z - MZ; r.yaw = yaw; }      // the car's middle always sits MZ in front of the world's middle
// where things are on the screen, from valley places
const world = (x, z) => ({ x: x - r.trip.x, z: z - r.trip.z });
function helmOn(on) { const h = walker && walker.userData.helm; if (!h) return; if (on) { walker.add(h); h.position.set(0, 1.09, 0.01); } else { walker.userData.arms[0].add(h); h.position.set(0, -0.36, 0.1); } }
function runTrip(dt) {
  const tp = r.trip, t0 = tp.t; tp.t += dt; const at = x => t0 < x && tp.t >= x, ph = tp.phase;
  r.v = 0; r.st *= 1 - Math.min(1, dt * 6);
  if (!V) V = useValley();
  const fade = v => { fadeEl().style.opacity = String(v); };
  if (ph === 'go' && at(0.5)) { tp.vis = true; tp.phase = 'arrive'; tp.t = 0; carAt(0); fade(0); }
  if (ph === 'arrive') { const u = 1 - Math.pow(1 - Math.min(1, tp.t / 3.4), 2.2); const was = r.trip.x + r.trip.z; carAt(u); r.wheel += Math.abs(r.trip.x + r.trip.z - was) / 0.5; if (tp.t > 3.4) { tp.phase = 'parked'; tp.t = 0; sfx.latch(); say('Soubien Lake Hotel! The doorman waves hello. Tap Go inside', 4); } }
  // climbing out (on the near side, where you can see), the helmet coming off, around the front of the car, and in
  const ck = { x: STOP.x - 0.55, z: STOP.z }, side = { x: STOP.x - 0.5, z: STOP.z + 1.8 };
  const route = [side, { x: STOP.x + 3.6, z: STOP.z + 1.5 }, { x: STOP.x + 3.7, z: STOP.z - 1.6 }, { x: DOOR.x + 0.4, z: DOOR.z + 0.7 }];
  const put = (p, y, yaw, walk) => { const w = world(p.x, p.z); walker.position.set(w.x, y, w.z); walker.rotation.y = yaw; walkPose(walker, r.t * 9, walk ? 1 : 0); };
  const along = (pts, d) => { for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.z - a.z); if (d <= L || i === pts.length - 1) { const u = Math.min(1, d / L); return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; } d -= L; } };
  const len = route.reduce((s2, p, i) => i ? s2 + Math.hypot(p.x - route[i - 1].x, p.z - route[i - 1].z) : 0, 0), WALKT = len / 2.2;
  if (ph === 'exit') {
    walker.visible = tp.t < 2.0 + WALKT + 0.25;
    if (tp.t < 0.7) put(ck, 0.35 + 0.5 * sm(tp.t / 0.7), Math.PI / 2, false);
    else if (tp.t < 1.4) { const u = sm((tp.t - 0.7) / 0.7); put({ x: ck.x + (side.x - ck.x) * u, z: ck.z + (side.z - ck.z) * u }, 0.85 * (1 - u) + Math.sin(u * Math.PI) * 0.35, 0, false); }
    else if (tp.t < 2.0) { put(side, 0, 0, false); if (at(1.7)) helmOn(false); walker.userData.arms[0].rotation.x = -0.5 * Math.sin((tp.t - 1.4) / 0.6 * Math.PI); }
    else { const q = along(route, (tp.t - 2.0) * 2.2); put(q, 0, q.yaw, true); }
    if (at(2.0 + WALKT)) fade(1);
    if (at(2.25 + WALKT)) { tp.phase = 'inside'; tp.t = 0; viewDirty = true; enterInside(viewTex()); fade(0); walker.visible = false; }
  }
  if (ph === 'inside') { runInside(dt, WC, say); if (leftInside()) leaveHotel(); }
  // back out: through the doors, around the front of the car, the helmet back on, and in
  if (ph === 'back') {
    const back = [...route].reverse();
    if (at(0.45)) { fade(0); walker.visible = true; helmOn(false); }
    if (tp.t > 0.45 && tp.t < 0.45 + WALKT) { const q = along(back, (tp.t - 0.45) * 2.2); put(q, 0, q.yaw, true); }
    else if (tp.t >= 0.45 + WALKT && tp.t < 0.95 + WALKT) { put(side, 0, Math.PI, false); if (at(0.7 + WALKT)) helmOn(true); }
    else if (tp.t >= 0.95 + WALKT && tp.t < 1.65 + WALKT) { const u = sm((tp.t - 0.95 - WALKT) / 0.7); put({ x: side.x + (ck.x - side.x) * u, z: side.z + (ck.z - side.z) * u }, 0.85 * u + Math.sin(u * Math.PI) * 0.35, Math.PI, false); }
    if (at(1.65 + WALKT)) { walker.visible = false; tp.out = false; tp.phase = 'parked'; tp.t = 0; sfx.latch(); say('Helmet on, belts on. Ready to go!', 3); }
  }
  if (ph === 'return') {
    if (at(0.5)) { const keepT = r.tires; r.trip = null; toStart(); r.yaw = 0; r.tires = keepT; fade(0); say('Back at Jasper Raceway', 2.4); }
  }
}
function tripCaption() {
  const tp = r.trip, ph = tp.phase;
  if (ph === 'go') return 'Off to Soubien Lake Hotel';
  if (ph === 'arrive') return 'Pulling up to Soubien Lake Hotel, right by the doors';
  if (ph === 'parked') return 'Soubien Lake Hotel, by Soubien Lake. Tap Go inside';
  if (ph === 'exit') return tp.t < 1.4 ? 'The driver climbs out over the side' : tp.t < 2.0 ? 'Helmet off, tucked under an arm. That\'s how drivers carry them inside' : 'In through the front doors';
  if (ph === 'inside') return insideCaption();
  if (ph === 'back') return tp.t < 2.6 ? 'Back out to the race car' : 'Helmet on, and climb back in';
  return 'Back to Jasper Raceway';
}
// the lake out the hotel's windows: a real picture of the valley, taken from the hotel and kept fresh every little while
let viewRT = null, viewT = -9, viewDirty = false, viewCam = null;
// made the first time (inside quietly): every new three.js object takes a random number, which would shift the other worlds
function viewTex() { if (!viewRT) quietly(() => { viewRT = new THREE.WebGLRenderTarget(512, 320); viewCam = new THREE.PerspectiveCamera(50, 1.6, 0.3, 400); }); return viewRT.texture; }
function snapLake() {
  const tp = r.trip, w0 = world(HOTEL.x + HOTEL.w / 2 + 0.7, HOTEL.z), w1 = world(LAKE.x + 4, LAKE.z - 2);
  const high = insideState() && insideState().floor > 1;                 // from the top floor, the view from way up
  viewCam.position.set(w0.x, high ? 0.9 + 9 * HOTEL.floor + 1.9 : 4.8, w0.z); viewCam.lookAt(w1.x, high ? -2 : 1.0, w1.z);
  const hide = [walker]; for (const o of hide) o.visible = false;
  scene.updateMatrixWorld(); const was = renderer.getRenderTarget(); renderer.setRenderTarget(viewRT); renderer.render(scene, viewCam); renderer.setRenderTarget(was);
  viewT = r.t; viewDirty = false; if (!tp) return;
}
const raceInside = () => !!(r.trip && r.trip.phase === 'inside') || inWard();
function drawRaceInside() { if (inWard()) { drawWard(renderer); return; } if (viewDirty || r.t - viewT > 1.5) snapLake(); drawInside(renderer); }

// ---------- buttons ----------
function goHome(why) { if (r.home) return; r.home = why; r.homeT = 0; fadeEl().style.opacity = '1'; }
function runHome(dt) {
  if (!r.home) return;
  r.homeT += dt;
  if (r.homeT > 0.45 && r.homeT - dt <= 0.45) { const keep = r.home; if (keep === 'grid') lineUp(); else { const tires = r.tires; raceReset(); if (keep === 'button') r.tires = tires; S.on.race = false; press('race', false); } r.home = keep; r.homeT = 0.46; fadeEl().style.opacity = '0'; }
  if (r.homeT > 0.9) { if (r.home === 'button') say('Back on the start line', 2); r.home = null; }
}
function raceAct(id) {
  if (!driving() || r.home || S.pending !== null) return;
  if (inWard()) { if (id === 'hin') leaveWard(); if (id === 'huse') wardUse(say); return; }
  if (id === 'race') { if (S.on.race) { if (r.crash || r.pit) { S.on.race = false; press('race', false); say('In a moment! The crew is busy', 2); } else startRace(); } else if (r.race) endRace(); }
  if (id === 'pit' && !r.pit && !r.crash) { if (r.auto === 'pit') { r.auto = null; say('Back out on the track', 1.8); } else if (Math.abs(r.x - PIT.off) < 1.2 && Math.abs(r.z) < 2) { r.v = 0; startPit(false); } else { r.auto = 'pit'; say('The team calls on the radio: box, box! That means come in to the pits', 3.4); sfx.quindar(); } }
  if (id === 'flap') { sfx.hydraulic(); say(S.on.flap ? 'The wing flap opens, so air slips through. Faster on the straights, but less grip in the bends' : 'The flap shuts. The air pushes the car down again, so the tires grip', 4); }
  if (id === 'rain') say(S.on.rain ? (r.tires === 'rain' ? 'Rain! These grooved tires can handle it' : 'Rain! Smooth tires slip on a wet road. Slow down, or make a pit stop for rain tires') : 'The rain stops, and the road dries out', 4.4);
  if (id === 'eye') say(S.on.eye ? 'Riding along! Real race cars carry a little camera up here, behind the driver\'s head' : 'Watching from outside', 3);
  if (id === 'rhome') { if (atStart()) say('We are on the start line', 1.6); else goHome('button'); }
  if (id === 'hotel') { if (!r.trip && !r.race && !r.crash && !r.pit && !r.auto) startTrip(); else if (r.trip && r.trip.phase === 'parked') { r.trip.phase = 'return'; r.trip.t = 0; fadeEl().style.opacity = '1'; } }
  if (id === 'hin' && r.trip) { if (r.trip.phase === 'parked') { r.trip.phase = 'exit'; r.trip.t = 0; r.trip.out = true; sfx.latch(); say('The driver climbs out over the side', 1.4); } else if (r.trip.phase === 'inside') leaveHotel(); }
  if (id === 'huse' && r.trip && r.trip.phase === 'inside') insideUse(say);
  if (id === 'amb' || id === 'okd') chooseAmb(id === 'amb');
}
const atStart = () => Math.hypot(r.x, r.z) < 0.1 && Math.abs(wrapA(r.yaw)) < 0.01 && Math.abs(r.v) < 0.01;

function raceCaption() {
  if (r.trip) return tripCaption();
  if (r.home) return r.home === 'grid' ? 'To the starting grid' : 'Back to the start line';
  if (inWard()) return r.crash.amb.leave !== undefined ? 'Back to the race' : wardCaption();
  if (r.crash && r.crash.amb) return ambCaption(r.crash.amb);
  if (r.crash && r.crash.ask) return 'Is it a big wreck? You decide';
  if (r.crash && r.crash.f) { const t = r.crash.t; return t < 1.6 ? 'CRASH! A biiiig wreck!' : t < 3.4 ? 'Red flag! Every car stops, so the marshals can help' : t < 5.8 ? 'Thumbs up from both drivers: we\'re OK! A super strong shell and the halo kept them safe' : t < 8 ? 'Pieces broke off to soak up the bump. Strong ropes called tethers kept the wheels on' : 'Off to the pits to fix both cars'; }
  if (r.crash) return r.crash.t > 1.4 ? 'The driver gives a thumbs up: I\'m OK!' : 'Into the soft tire wall!';
  if (r.pit) return r.pit.t < 1.1 ? 'The crew runs in' : r.pit.t < 2.2 ? 'Up on the jacks. Old tires off!' : r.pit.t < 4 ? 'New tires on!' : 'Down, and go!';
  if (r.auto === 'pit') return Math.abs(T.P[r.i].x) < 3 && T.zOf(r.i) > PIT.z0 && T.zOf(r.i) < 2 ? 'In the pit lane everyone drives slowly, to keep the crew safe' : 'Coming in to the pits. The team is ready';
  if (r.race && r.race.phase === 'lights') return r.race.lit < 1 ? 'Ready on the grid' : r.race.lit < 5 ? 'Wait for it...' : 'All five! Get ready';
  const p = T ? T.P[r.i] : { k: 0, x: 0 };
  if (r.surf === 'gravel' && r.v > 1) return 'Off into the gravel! It drags on the tires and slows the car down, to keep it safe';
  if (r.surf === 'gravel') return 'Stuck in the gravel? Hold Go, and it crawls out';
  if (r.surf === 'grass' && Math.abs(r.off) > HALF + 2) return 'Grass is slippery for race tires. Steer back to the road';
  if (r.slide > 0.4) return S.on.rain && r.tires !== 'rain' ? 'Sliding! Smooth tires can\'t grip a wet road' : 'Too fast! The tires can\'t hold on, so it slides wide. Brake before the bend';
  if (r.draft > 0.5) return 'Drafting! Tucked in behind, the other car pushes the air out of the way for you';
  if (r.v < -0.3) return 'Backing up';
  if (Math.abs(r.v) < 0.3) { if (Math.abs(r.x - PIT.off) < 2 && Math.abs(r.z) < 4) return 'Hold Go to leave the pits'; return r.lap || r.i > 4 ? 'Hold Go to drive' : 'Race car mode! Hold Go. Turn the wheel if you want to steer'; }
  if (r.race && r.race.phase === 'done') return 'What a race! One more easy lap to cool down';
  if (S.night && r.rainK > 0.6 && Math.floor(r.t / 8) % 2 === 0) return 'The wet road is smooth like a mirror, so the moonlight shines on it';     // a real thing to notice: a wet road is a mirror
  if (S.on.rain && r.tires === 'rain') return 'The grooves in rain tires squeeze the water out of the way';
  if (C.brake) return 'Braking! All that speed turns into heat in the brakes';
  // the road ahead
  let next = 0; for (let j = 6; j < 34; j += 2) { const k = T.P[T.ix(r.i + j)]; if (k.vmax < r.v - 2.5) { next = j; break; } }
  if (next) return 'A bend is coming. Ease off Go, or tap Brake';
  if (Math.abs(p.k) > 0.02) return 'The wings push the car down, so the tires can hold on around the bend';
  if (S.on.flap && r.v > 18) return 'Flap open, air slipping through. Top speed!';
  if (r.v > 19) return ['Zoom! Its wings are a plane\'s wings, upside down: they push it onto the road', 'So fast! The air pushes down harder and harder, like a giant hand'][Math.floor(r.t / 8) % 2];
  return Math.abs(p.x) < 3 && Math.abs(T.zOf(r.i)) < 40 ? 'Past the grandstand!' : 'Out on the track. Let go of the wheel and it steers itself';
}

// ---------- every frame ----------
// trees and hills that would be standing on the track sink out of the way, and come back afterwards
function sink(k) {
  if (k > 0 && !sunk) { sunk = scrollers.filter(s => { const o = s.obj, w = o.type === 'Group' || o.scale.x < 3 ? 2 : Math.max(o.scale.x, o.scale.z), x = o.position.x, z = o.position.z - MZ, R = w + 22; return (x > -32 && x < 30 && Math.abs(z) < 50) || T.P.some((p, i) => i % 3 === 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < R * R); }).map(s => ({ o: s.obj, y: s.obj.position.y })); }
  if (sunk) { for (const q of sunk) { q.o.position.y = q.y - 24 * sm(k); q.o.visible = k < 0.99; } if (k === 0) sunk = null; }
}
let moved = false;
function runRaceCar(dt, sdt, live) {
  if (on() && !T) build();
  if (!T) return;
  if (on() && !settled()) raceReset();
  r.t += dt;
  const want = on() && !S.parkState ? 1 : 0, playing = on() && live;
  if (S.pending !== null && on() && !r.home && S.raceAway) goHome('pending');
  runHome(dt);
  if (playing && !r.home) {
    ui.readKeys(dt);
    if (r.trip) runTrip(sdt); else if (r.crash) runCrash(sdt); else if (r.pit) runPit(sdt); else if (r.race && r.race.phase === 'lights') { r.v = 0; } else drive(sdt);
    runRace(sdt);
  }
  if (!on()) r.v = 0;
  r.rainK += ((on() && S.on.rain ? 1 : 0) - r.rainK) * Math.min(1, dt * 1.5); r.flapK += ((on() && S.on.flap ? 1 : 0) - r.flapK) * Math.min(1, dt * 5);
  S.raceSpeed = on() ? Math.abs(r.v) : 0;
  S.raceIndoors = !!(on() && ((r.trip && r.trip.out) || inWard()));      // the driver is out of the car: the engine is off
  S.raceAway = on() && settled() && !S.parkState && (!!r.home || !atStart() || !!r.pit || !!r.crash || !!r.race || !!r.trip);
  // the track rises up out of the grass
  const vk = settled() ? want : want * ease(c01(S.tt / S.plan.T));
  r.k += (vk - r.k) * Math.min(1, dt * 2.2); if (r.k < 0.002 && !want) r.k = 0; if (r.k > 0.998 && want) r.k = 1;
  const inValley = !!(r.trip && r.trip.vis);      // at the hotel, the race track is put away and the valley is out instead
  T.set.visible = r.k > 0.002 && !inValley; T.set.scale.y = Math.max(0.001, sm(r.k));
  if (r.k > 0 || sunk) sink(inValley ? 0 : r.k);
  if (T.set.visible) {
    const gx = on() ? r.x : 0, gz = on() ? r.z : 0; moved = true;
    groundSet.position.x = -gx; groundSet.position.z = -gz; grass.position.x = gx; grass.position.z = gz;
    cloudSet.position.x = -gx * 0.3; cloudSet.position.z = -gz * 0.3; birdSet.position.x = -gx * 0.6; birdSet.position.z = -gz * 0.6;
    runCrew(dt);
    r.cheer = Math.max(0, r.cheer - dt); const near = Math.hypot(r.x - T.stand.x, r.z - T.stand.z) < 60;
    if (near || r.cheer > 0) T.seat(r.t, Math.min(1, r.cheer) * 0.8 + (near && r.v > 8 ? 0.35 : 0));
    for (const m of T.marshals) { const wave = r.yellow > 0; m.p.userData.arms[1].rotation.x = wave ? -2.5 + Math.sin(r.t * 8) * 0.5 : -0.3; m.fl.visible = wave; }
    T.road.roughness = 0.95 - 0.6 * r.rainK; T.road.color.setHex(0x55575a).multiplyScalar(1 - 0.35 * r.rainK);
  } else if (inValley) {
    const tp = r.trip, gx = tp.x, gz = tp.z; moved = true;
    groundSet.position.x = -gx; groundSet.position.z = -gz; grass.position.x = gx; grass.position.z = gz;
    cloudSet.position.x = -gx * 0.3; cloudSet.position.z = -gz * 0.3; birdSet.position.x = -gx * 0.6; birdSet.position.z = -gz * 0.6;
    V.set.visible = true; V.set.scale.y = 1;
    runValley(V, dt, { x: gx, z: gz, wind: 0, place: null }); runHotel(V.hotel, r.t, tp.phase === 'arrive' || tp.phase === 'parked' || tp.phase === 'exit' || tp.phase === 'back');
  } else if (moved) { moved = false; groundSet.position.x = groundSet.position.z = grass.position.x = grass.position.z = cloudSet.position.x = cloudSet.position.z = birdSet.position.x = birdSet.position.z = 0; }
  // rain falls around the car (and past it, when it's going fast)
  drops.visible = r.rainK > 0.05;
  if (drops.visible) { drops.material.opacity = 0.5 * r.rainK; const a = drops.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 6) { let y = a[i + 1] - 15 * dt; if (y < 0) y += 16; a[i + 1] = y; a[i + 4] = y - 0.55; } drops.geometry.attributes.position.needsUpdate = true; sun.intensity *= 1 - 0.45 * r.rainK; }
  if (puffs) runPuffs(dt);
  const show = playing && S.pending === null && !r.home && !r.crash && !r.pit && r.auto === null;
  ui.draw(show && !r.trip, { steer: r.st, back: r.v < 0.1 && r.surf !== 'road' });
  const indoors = !!(r.trip && r.trip.phase === 'inside') || inWard();
  if (walkUI) { if (indoors && playing) walkUI.readKeys(); walkUI.draw(indoors && playing && S.pending === null); }
  const busy = on() && ((!!r.crash && !r.crash.ask && !inWard()) || !!r.pit); if (busy || r.wasBusy) { document.body.classList.toggle('busy', busy); r.wasBusy = busy; }
  if (on()) {
    const set = (id, f) => { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) f(b); };
    set('race', b => { const t = S.on.race ? 'Stop racing' : 'Race friends'; if (b.textContent !== t) b.textContent = t; });
    set('pit', b => { const t = r.auto === 'pit' ? 'Stay out' : 'Pit stop'; if (b.textContent !== t) b.textContent = t; b.hidden = !!(r.race && r.race.phase === 'lights'); });
    set('rhome', b => { b.hidden = atStart() || !!r.race || !!r.trip || !!r.crash; });
    const trip = r.trip, ph = trip ? trip.phase : null;
    const asking = !!(r.crash && r.crash.ask);      // while he decides about the ambulance, only those two buttons
    const ward = inWard();
    for (const id of ['race', 'pit', 'eye', 'flap', 'rain']) set(id, b => { if (trip || asking || ward) b.hidden = true; else if (id !== 'pit' && b.hidden) b.hidden = false; });
    set('hotel', b => { const t = trip ? 'Back to the raceway' : 'Drive to the hotel'; if (b.textContent !== t) b.textContent = t; b.hidden = !!(r.race || r.crash || r.pit || r.home || r.auto || (trip && ph !== 'parked')); });
    set('hin', b => { const t = ward ? 'Back to the race' : ph === 'inside' ? 'Back to the race car' : 'Go inside'; if (b.textContent !== t) b.textContent = t; b.hidden = !(ph === 'parked' || ph === 'inside' || ward); });
    for (const id of ['amb', 'okd']) set(id, b => { b.hidden = !(r.crash && r.crash.ask); });
    set('huse', b => { const t = ward ? wardLabel() : ph === 'inside' ? insideLabel() : null; b.hidden = !t; if (t && b.textContent !== t) b.textContent = t; });
  }
}
// after the rig is posed: wheels steer and spin, the wing flap tips, the driver looks into the bend
function racePose() {
  const R = rig.race; if (!R) return;
  R.driver.visible = R.head.visible = !(on() && ((r.trip && r.trip.out) || (r.crash && r.crash.out)));
  if (!on() || !T || !settled()) { R.head.rotation.y = 0; R.wheel.rotation.z = 0; R.arm.visible = false; for (const f of R.flaps) f.rotation.x = -0.5; R.rain.emissiveIntensity = 0.4; for (const t of R.tires) t.tread.visible = false; return; }
  for (const h of R.steer) h.rotation.y -= r.st * 0.42;
  R.head.rotation.y = -r.st * 0.5; R.wheel.rotation.z = -r.st * 1.3;
  for (const f of R.flaps) f.rotation.x = -0.5 + 0.5 * r.flapK;
  R.rain.emissiveIntensity = r.rainK > 0.4 ? (Math.sin(r.t * 14) > 0 ? 2.6 : 0.2) : 0.4;                   // the flashing red rain light at the back
  R.compound.color.setHex(r.tires === 'rain' ? 0x2f6aa8 : 0xb3312b); for (const t of R.tires) t.tread.visible = r.tires === 'rain';
  R.arm.visible = r.thumb > 0; R.arm.rotation.z = -0.5; if (r.thumb > 0) R.arm.rotation.x = Math.sin(r.t * 6) * 0.15;
  const off = r.pit ? r.pit.off || 0 : 0; if (off > 0) for (const t of R.tires) t.hub.position.x += t.s * 0.9 * off;
  const w = ease(r.broke); if (w > 0) { R.wing.rotation.z += 0.5 * w; R.wing.rotation.x -= 0.5 * w; R.wing.position.y -= 0.25 * w; for (const q of R.front) { q.j.rotation.z += q.s * 0.45 * w; q.j.position.z -= 0.35 * w; } rig.head.rotation.y += 0.35 * w; rig.head.position.x += 0.12 * w; const hub = R.tires[2].hub; hub.rotation.z += 0.5 * w; hub.position.x += 0.35 * w; }
}
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
let flyerRef = null;
function placeRace(flyer) {
  flyerRef = flyer;
  if (!T || !on()) return;
  flyer.rotation.order = 'YXZ'; _e.set(r.pitch, r.yaw, r.roll); _v.set(0, 0, MZ).applyEuler(_e);
  flyer.rotation.x += r.pitch; flyer.rotation.y += r.yaw; flyer.rotation.z += r.roll;
  const lift = 0.04 + 0.36 * r.jack, buzz = r.v > 10 && !reduceMotion ? Math.sin(r.t * 47) * 0.008 : 0;
  flyer.position.x -= _v.x; flyer.position.y += lift + buzz; flyer.position.z += MZ - _v.z;
  for (const d of rig.drivers) d.w.rotation.x = r.wheel + d.phase;
  flyer.updateMatrixWorld();
}
function raceView() {
  const up = driving() && !!T;
  if (!up) return { on: false, zoom: 0 };
  if (r.trip && r.trip.vis) { const big = r.trip.phase === 'arrive' || (r.trip.phase === 'parked' && r.trip.t < 4); return { on: true, chase: true, yaw: r.yaw, theta: 0.45, phi: big ? 1.3 : 1.12, zoom: big ? 1.6 : 0.55, quick: 2 }; }   // pulling in: step way back to see how tall it is   // at the hotel: from the driveway, looking at the doors
  if (r.pit) return { on: true, chase: true, yaw: r.yaw, theta: -0.75, phi: 1.1, zoom: 0.25 };
  if (r.crash && r.crash.f) return { on: true, chase: true, yaw: r.yaw, theta: r.crash.dir + 0.9, phi: 1.05, zoom: 0.55 };     // the wreck: step back to see both cars
  if (r.crash) return { on: true, chase: true, yaw: r.yaw, theta: r.yaw + 0.8, phi: 1.1, zoom: 0.2 };
  if (r.race && r.race.phase === 'lights') return { on: true, chase: true, yaw: r.yaw, theta: r.yaw + Math.PI - 0.05, phi: 1.4, zoom: 0.35, quick: 1.6 };      // looking up at the five lights
  // driving: the camera stays right behind the car, even stopped, so turning the wheel left always turns it left on the screen
  const hands = C.go || C.brake || C.held;
  return { on: true, chase: true, yaw: r.yaw, theta: r.yaw + Math.PI - 0.12, phi: 1.2, zoom: 0.12 * c01(r.v / 20), quick: hands ? 3 : 1.6 };
}
// ride along: real race cars carry a little camera on top, just behind the driver's head, looking out over the nose
const _p = new THREE.Vector3();
let fov0 = null;
function raceEye(camera) {
  const ride = driving() && T && S.on.eye && !r.pit && !r.crash && !r.home && !r.trip && flyerRef;
  if (!ride) { if (fov0 !== null) { camera.fov = fov0; fov0 = null; camera.updateProjectionMatrix(); } return; }
  if (camera.fov !== 60) { fov0 = camera.fov; camera.fov = 60; camera.updateProjectionMatrix(); }
  _p.set(0, 1.5 + rig.bot.position.y, 0.7).applyMatrix4(flyerRef.matrixWorld); camera.position.copy(_p);
  _p.set(-r.st * 1.5, 0.35 + rig.bot.position.y, 9).applyMatrix4(flyerRef.matrixWorld); camera.lookAt(_p);
}

window.__race = { r, C, get track() { return T; }, get friends() { return friends ? friends.map(f => ({ p: f.p, off: f.off, v: f.v, on: f.g.visible, wreck: !!f.wreck, arm: f.arm.visible })) : []; }, get taps() { return r.taps || 0; }, get shards() { return shards ? shards.filter(d => d.m.visible).length : 0; }, get flag() { return T ? T.flagM.color.getHexString() : null; }, place: (i, off = 0, v = 0) => { toStart(i, off); r.v = v; }, found: () => r.found || 0, screenOf: who => { const p = who === 'wife' ? wife : T.crew[who]; const v = new THREE.Vector3(); p.getWorldPosition(v); v.y += 0.9; v.project(camera); const rc = stage.getBoundingClientRect(); return { x: rc.left + (v.x + 1) / 2 * rc.width, y: rc.top + (1 - v.y) / 2 * rc.height }; }, get crash() { return r.crash ? { phase: r.crash.phase, t: r.crash.t, ask: !!r.crash.ask, choice: r.crash.choice || null, amb: r.crash.amb ? r.crash.amb.t : null, out: !!r.crash.out } : null; }, get trip() { return r.trip ? { phase: r.trip.phase, t: r.trip.t, out: r.trip.out } : null; }, get inside() { return insideState(); }, go: (x, z, f) => insideGo(x, z, f), walk: WC, get ward() { return inWard() ? wardState() : null; }, goWard: (x, z) => wardGo(x, z) };
export { buildAmbulance, drawRaceInside, placeRace, raceTap, raceAct, raceCaption, raceEye, raceInside, racePose, raceReset, raceView, runRaceCar };
