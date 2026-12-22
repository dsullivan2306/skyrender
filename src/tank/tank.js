import * as THREE from 'three';
import { grass, groundSet, reduceMotion, scene } from '../world/setup.js';
import { birdSet, cloudSet, puff } from '../scenery/sky.js';
import { scrollers } from '../scenery/nature.js';
import { season } from '../scenery/seasons.js';
import { sfx } from '../audio/audio.js';
import { S, c01, ease, lerpJ, rig, say, settled, sm } from '../game/state.js';
import { quietly } from '../rig/rig.js';
import { EDGE, HOSP, LAKE, MTN, YARD, groundAt, hillAt, runValley, stillTrees } from '../heli/valley.js';
import { useValley } from '../heli/heli.js';
import { HIGH } from '../heli/trail.js';
import { buildTankControls } from './controls.js';
import { hidePlaces, namePlace, runPlaces } from '../heli/places.js';
import { buildBridge, closePlan, describe, NEED, planCard, SITE, why, worse } from '../heli/creek.js';

// Jasper's idea: "Jasper said he would like a new tank". Skyrender becomes a tank and drives around Jasper's Valley,
// the helicopter's valley. A real tank has no steering wheel: each track has its own lever, so it turns by running one
// track faster than the other, and spins in place by running them opposite ways. It climbs hills about as steep as a
// playground slide, no steeper. With a snorkel up it drives right through Mirror Lake along the bottom. At the practice
// range (a dirt hill with round wooden targets) it fires practice rounds: a laser measures how far, a computer tips the
// gun up just enough, and a hit target flips down and a lifter stands it back up. Nobody is ever near the targets: the
// gun only fires toward the dirt hill. Built the first time he picks the tank; nothing else in the toy changes.
const C = { L: 0.5, R: 0.5, turn: 0, touched: false };
const MZ = 1.75, GAUGE = 2.0, VMAX = 5.5, STEEP = 0.62, V0 = 32, G = 9.8;
// When a tank turns, its tracks have to skid sideways over the ground, so it turns much more slowly than the two track
// speeds alone would say. SLIP is how much of the turn it really gets.
const SLIP = 0.25;
const t = { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, roll: 0, vL: 0, vR: 0, wL: 0, wR: 0, aimW: 0, aim: 0, elev: 0.04, lock: null, k: 0, hatchK: 0, snorK: 0, depth: 0,
  recoil: 9, load: 0, block: null, blockT: 0, home: null, homeT: 0, t: 0, seen: {}, wet: false, still: 0, travelL: 0, travelR: 0, fired: 0, hits: 0 };
let V = null, ui = null, range = null, puffs = null, shells = null, marks = null, flash = null, more = null, grenades = null, clouds = null;
const on = () => S.plan.to === 8;
const driving = () => on() && settled() && !S.parkState;
const fadeEl = () => document.getElementById('cabFade');

// ---------- the practice range: four round targets, a dirt hill behind them to stop the rounds, a red flag ----------
const TARGETS = [[-30, -14], [-37, 5], [-45, -7], [-52, 9]];
const BERM = { x: -58, z0: -24, z1: 22 }, RANGE = { x: -44, z: -2 };
function buildRange(set) {
  const M = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const g = new THREE.Group(); set.add(g);
  // the dirt hill (soldiers call it a berm): rounds bury themselves in it, safe
  const dirt = M(0x8a6f4e, 1);
  const berm = add(new THREE.CylinderGeometry(1, 1, BERM.z1 - BERM.z0, 12, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2), dirt, BERM.x, 0, (BERM.z0 + BERM.z1) / 2, g);
  berm.rotation.y = Math.PI / 2; berm.scale.set(3.4, 4.2, 1);
  const wood = M(0x8a6a45), white = M(0xf1efe6, 0.8), maroon = M(0x7a2430, 0.8), dark = M(0x3a3e42, 0.7);
  const targets = TARGETS.map(([x, z], i) => {
    const base = new THREE.Group(); base.position.set(x, 0, z); g.add(base);
    base.rotation.y = Math.atan2(-x, -z + 1.75);                                   // facing the home pad
    for (const sx of [-1.5, 1.5]) add(new THREE.BoxGeometry(0.18, 0.7, 0.18), wood, sx, 0.35, 0, base);
    add(new THREE.BoxGeometry(3.4, 0.22, 0.4), dark, 0, 0.11, -0.3, base);           // the lifter's box
    const board = new THREE.Group(); board.position.y = 0.55; base.add(board);       // hinged at the bottom
    add(new THREE.BoxGeometry(0.12, 2.6, 0.08), wood, 0, 1.3, -0.08, board);
    const ring = (r, mat, z) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 36), mat); m.position.set(0, 1.55, z); board.add(m); return m; };
    ring(1.3, white, 0.01); ring(1.0, maroon, 0.015); ring(0.72, white, 0.02); ring(0.42, maroon, 0.025);
    const back = new THREE.Mesh(new THREE.CircleGeometry(1.3, 36), wood); back.position.set(0, 1.55, -0.005); back.rotation.y = Math.PI; board.add(back);
    return { x, z, i, base, board, down: 0, upT: 0 };
  });
  // the red flag: up means the range is in use, so everyone stays back
  const pole = add(new THREE.CylinderGeometry(0.07, 0.07, 6, 8), M(0x6b6e70, 0.5), -24, 3, -24, g);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xb3312b, roughness: 0.8, side: THREE.DoubleSide })); flag.position.set(-24.9, 5.4, -24); g.add(flag);
  pole.castShadow = true;
  return { g, targets, flag };
}

// ---------- more targets (Jasper's idea): a wooden tank that slides along a rail, and old cars nobody needs ----------
// Real tank ranges use both: plywood targets pulled along on a cable, and old wrecked cars and trucks. For a moving
// target the fire control computer aims a little ahead, where the target will be when the round gets there.
function buildMore() {
  return quietly(() => {
    const M = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const g = new THREE.Group(); g.visible = false; V.set.add(g);
    // the rail and the sled
    add(new THREE.BoxGeometry(0.5, 0.08, 40), M(0x5b5e60, 0.5, 0.5), -41, 0.04, -2, g);
    const sled = new THREE.Group(); sled.position.set(-41, 0, -2); g.add(sled);
    add(new THREE.BoxGeometry(1.2, 0.25, 3.4), M(0x3a3e42, 0.6, 0.4), 0, 0.15, 0, sled);
    const board = new THREE.Group(); board.position.y = 0.28; board.rotation.y = Math.PI / 2; sled.add(board);       // hinged at the bottom, facing the tanks
    const ply = M(0xc4a574);
    add(new THREE.BoxGeometry(3.2, 1.0, 0.08), ply, 0, 0.55, 0, board);          // a tank's shape, cut from plywood
    add(new THREE.BoxGeometry(1.5, 0.6, 0.08), ply, 0.1, 1.35, 0, board);
    add(new THREE.BoxGeometry(1.6, 0.16, 0.08), ply, 1.5, 1.4, 0, board);
    add(new THREE.CircleGeometry(0.35, 24), M(0x7a2430), 0, 0.9, 0.05, board);
    const cars = [[-47, -19, 0.4, 0x8a5a3a], [-49, 17, -0.3, 0x6d6a5f]].map(([x, z, a, c]) => {
      const car = new THREE.Group(); car.position.set(x, 0, z); car.rotation.y = a; g.add(car);
      const body = new THREE.Group(); car.add(body);
      const rust = M(c, 1);
      add(new THREE.BoxGeometry(1.9, 0.7, 4.2), rust, 0, 0.6, 0, body); add(new THREE.BoxGeometry(1.7, 0.6, 2.0), rust, 0, 1.2, -0.3, body);
      add(new THREE.BoxGeometry(1.72, 0.4, 1.9), M(0x262a2e, 0.4), 0, 1.25, -0.3, body);   // no glass left in the windows
      for (const [wx, wz] of [[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.3], [0.95, -1.3]]) { const w = add(new THREE.CylinderGeometry(0.36, 0.36, 0.25, 12), M(0x1d1d1d), wx, 0.32, wz, car); w.rotation.z = Math.PI / 2; }
      return { kind: 'car', x, z, g: car, body, down: 0, hits: 0, jolt: 0 };
    });
    const sl = { kind: 'sled', x: -41, z: -2, vz: 0, g: sled, board, down: 0, upT: 0 };
    return { g, sled: sl, cars, list: [sl, ...cars], k: 0 };
  });
}
function runMore(dt) {
  if (!more) return;
  const want = S.on.more && on() ? 1 : 0; more.k += (want - more.k) * Math.min(1, dt * 2); more.g.visible = more.k > 0.01; more.g.scale.y = Math.max(0.001, sm(more.k));
  if (!more.g.visible) return;
  const s = more.sled, z0 = s.z; s.z = -2 + 13 * Math.sin(t.t * 0.22); s.vz = (s.z - z0) / Math.max(dt, 1e-4); s.g.position.z = s.z;
  if (s.down > 0 && s.upT > 0) { s.down = Math.min(1, s.down + dt * 5); s.upT -= dt; } else if (s.down > 0) { s.down = Math.max(0, s.down - dt * 0.8); if (s.down === 0) sfx.hydraulic(); }
  s.board.rotation.x = -1.4 * ease(s.down);
  for (const c of more.cars) { c.jolt = Math.max(0, c.jolt - dt * 2.5); const sq = Math.max(0.62, 1 - 0.13 * c.hits); c.body.scale.set(1 + (1 - sq) * 0.3, sq, 1); c.body.rotation.z = Math.sin(c.jolt * 18) * 0.12 * c.jolt; c.g.position.y = Math.abs(Math.sin(c.jolt * 9)) * 0.25 * c.jolt; }
}

// ---------- smoke (Jasper's idea: keeping itself from getting hurt): launchers on the turret throw out smoke
// grenades, and a thick white wall hides the tank so nobody can see to aim at it ----------
function smoke() {
  if (t.smokeLoad > 0) { say('The launchers are being loaded again. Wait a moment', 2.2); return; }
  t.smokeLoad = 10; sfx.smokePop();
  rig.tank.smokers.forEach((tb, i) => {
    const gr = grenades[i]; tb.getWorldPosition(v3);
    const a = t.aimW + (i < 3 ? 1 : -1) * (0.3 + (i % 3) * 0.45), sp = 4.2;
    Object.assign(gr, { live: true, x: v3.x + t.x, y: v3.y, z: v3.z + t.z, vx: Math.sin(a) * sp, vy: 5, vz: Math.cos(a) * sp, at: i * 0.06 });
  });
  say('Smoke! A thick white wall hides the tank, so nobody can see to aim at it. That\'s how a tank keeps itself safe', 5);
}
function runSmoke(dt) {
  t.smokeLoad = Math.max(0, (t.smokeLoad || 0) - dt);
  for (const gr of grenades) {
    if (!gr.live) { gr.m.visible = false; continue; }
    if (gr.at > 0) { gr.at -= dt; continue; }
    gr.vy -= G * dt; gr.x += gr.vx * dt; gr.y += gr.vy * dt; gr.z += gr.vz * dt; gr.m.visible = true; gr.m.position.set(gr.x - t.x, gr.y, gr.z - t.z);
    if (gr.y < 1.2 && gr.vy < 0) { gr.live = false; gr.m.visible = false; for (let k = 0; k < 6; k++) cloud(gr.x + (Math.random() - 0.5) * 2, 0.8 + Math.random(), gr.z + (Math.random() - 0.5) * 2); }
  }
  for (const p of clouds) {
    if (p.t >= p.life) { p.m.visible = false; continue; }
    p.t += dt; const u = p.t / p.life;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 0.8; p.vz *= 1 - dt * 0.8;
    p.m.position.set(p.x - t.x, p.y, p.z - t.z); const s = 1.2 + u * 3.2; p.m.scale.set(s, s * 0.8, s); p.m.material.opacity = 0.85 * Math.min(1, u * 8) * (1 - u * u);
  }
}
function cloud(x, y, z) {
  const p = clouds.find(q => q.t >= q.life); if (!p) return;
  Object.assign(p, { t: 0, life: 10 + Math.random() * 4, x, y, z, vx: (Math.random() - 0.5) * 2.5, vy: 0.15 + Math.random() * 0.2, vz: (Math.random() - 0.5) * 2.5 }); p.m.visible = true;
}

function build() {
  quietly(() => {
    V = useValley(); ui = buildTankControls(C); range = buildRange(V.set);
    puffs = []; for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(puff, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); puffs.push({ m, t: 9, life: 1 }); }
    shells = []; for (let i = 0; i < 3; i++) {
      const m = new THREE.Group();
      m.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3e42, roughness: 0.5, metalness: 0.5 })));
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb35a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.z = -0.17; m.add(glow);
      m.visible = false; scene.add(m); shells.push({ m, live: false });
    }
    grenades = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0x5b5e52, roughness: 0.6 })); m.visible = false; scene.add(m); grenades.push({ m, live: false }); }
    clouds = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(puff, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 1, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); clouds.push({ m, t: 9, life: 1 }); }
    flash = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); flash.visible = false; scene.add(flash);
    // track marks: two rows of cleat prints pressed into the ground behind it
    marks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.012, 0.1), new THREE.MeshStandardMaterial({ color: 0x4a4636, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), 700);
    marks.count = 0; marks.frustumCulled = false; marks.userData.next = 0; V.set.add(marks);
  });
}

function tankReset() {
  hidePlaces();
  Object.assign(t, { x: 0, z: 0, y: 0, yaw: 0, pitch: 0, roll: 0, vL: 0, vR: 0, aimW: 0, aim: 0, elev: 0.04, lock: null, hatchK: 0, snorK: 0, depth: 0, recoil: 9, load: 0, block: null, blockT: 0, home: null, homeT: 0, wet: false, crunch: 0, auto: null, test: null, fall: null, wreckK: 0 });
  closePlan();
  Object.assign(C, { L: 0.5, R: 0.5, sx: 0, sy: 0, turn: 0, touched: false });
  if (rig.tank) for (const tr of rig.tank.tracks) tr.phase = 0;
  if (shells) for (const s of shells) { s.live = false; s.m.visible = false; }
  if (grenades) { for (const g of grenades) { g.live = false; g.m.visible = false; } for (const p of clouds) { p.t = p.life; p.m.visible = false; } t.smokeLoad = 0; }
  if (more) { for (const c of more.cars) { c.hits = 0; c.jolt = 0; } more.sled.down = 0; }
  if (range) for (const g of range.targets) { g.down = 0; g.upT = 0; g.board.rotation.x = 0; }
  if (marks) { marks.count = 0; marks.userData.next = 0; }
  if (V && falls.length) standTrees();
}

// ---------- what's under the tank ----------
const lakeDepth = (x, z) => Math.min(3.4, Math.max(0, (LAKE.r + 0.5 - Math.hypot(x - LAKE.x, z - LAKE.z)) * 0.5));
function under(x, z) {
  const g = groundAt(V, x, z);
  if (g.place === 'creek') return { y: 0.05, kind: 'river' };
  if (g.kind === 'water') return { y: 0.05 - lakeDepth(x, z), kind: 'water' };
  if (g.place === 'hospital' || g.place === 'hotel') return { y: g.y, kind: 'building' };
  if (g.kind === 'trees') return { y: hillAt(x, z), kind: 'trees' };
  if (Math.abs(x - BERM.x) < 3.4 && z > BERM.z0 && z < BERM.z1) return { y: 0, kind: 'berm' };
  return { y: g.y, kind: g.place === 'mountain' ? 'pad' : g.kind };
}
// the toy stays in the middle of the screen and the valley slides under it: the tank's middle sits over (t.x, t.z + MZ)
const center = () => ({ x: t.x, z: t.z + MZ });

// ---------- Lookout Trail: the driver follows the bends by itself, and the stick and levers show what it does ----------
const near = (P, r) => { const c = center(); return Math.hypot(c.x - P.x, c.z - P.z) < r; };
function trailIndex() { const c = center(), P = V.trail.pts; let bi = 0, bd = 1e9; P.forEach((p, i) => { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < bd) { bd = d; bi = i; } }); return { i: bi, d: bd }; }
function startTrail(dir) { const n = trailIndex(); drivePath(V.trail.pts, { dir, i: n.i, end: dir > 0 ? 'The top of Lookout Mountain! What a view' : 'Back at the bottom of Lookout Trail' }); }
// the driver follows a path of points by itself (a: i, dir, back for reversing, speed, end = what to say at the end)
function drivePath(pts, a) { t.auto = { i: 0, dir: 1, speed: 0.7, ...a, pts }; C.touched = false; C.sx = C.sy = 0; }
function followTrail() {
  const a = t.auto, P = a.pts, c = center(), reach = a.back ? 1.2 : 2.4;
  if (C.touched) { t.auto = null; C.sx = C.sy = 0; if (t.test) t.test = null; return; }   // he took the controls back
  while (a.i >= 0 && a.i < P.length && Math.hypot(P[a.i].x - c.x, P[a.i].z - c.z) < reach) a.i += a.dir;
  if (a.i < 0 || a.i >= P.length) { t.auto = null; C.sx = C.sy = 0; C.L = C.R = 0.5; if (a.end) say(a.end, 3); if (a.done) a.done(); return; }
  const err = wrapA(Math.atan2(P[a.i].x - c.x, P[a.i].z - c.z) - t.yaw - (a.back ? Math.PI : 0));
  if (!a.back && Math.abs(err) > 0.55) { C.sy = 0; C.sx = err > 0 ? -1 : 1; }  // a sharp bend: spin around on the spot
  else { C.sy = a.back ? -0.6 : a.speed; C.sx = Math.max(-1, Math.min(1, -err * 2.4)); }
  if (C.mode === 'levers') { C.L = 0.5 + 0.5 * Math.max(-1, Math.min(1, C.sy + C.sx * 0.6)); C.R = 0.5 + 0.5 * Math.max(-1, Math.min(1, C.sy - C.sx * 0.6)); }
  C.touched = false;
}

// ---------- the bridge: built from his plan, then tested by driving across slowly ----------
function startBridge(plan) {
  const c = center(), s = c.z < SITE.z ? -1 : 1;               // which bank the tank is on
  const from = { x: SITE.x, z: SITE.z + s * 10 }, to = { x: SITE.x, z: SITE.z - s * 11.5 };
  buildBridge(V.creek, plan); sfx.hydraulic();
  t.test = { phase: 'build', plan, from, to };
  drivePath([{ x: from.x, z: from.z + s * 2.5 }, from, { x: from.x, z: from.z - s * 0.8 }], {});   // line up with the bridge
  say('The bridge goes up, piece by piece', 3);
}
function runTest() {
  const T = t.test, CK = V && V.creek; if (!T || !CK.bridge) return;
  if (T.phase === 'build' && CK.bridge.done && !t.auto) {
    T.phase = 'go'; say('Engineers test a new bridge with something heavy. Here goes the tank, slowly!', 4);
    drivePath([T.to], { speed: 0.35, done: () => { CK.notebook.push(describe(T.plan) + ': it held!'); say('It holds! ' + why(T.plan, true) + ' The tank is across', 4.5); sfx.ding(); t.test = null; } });
  }
  if (T.phase === 'go' && CK.bridge.S < NEED && CK.sag > 0.33) {
    T.phase = 'back'; sfx.creak(); CK.notebook.push(describe(T.plan) + ': it sagged too much.');
    say('Creak! It\'s sagging too much, so the driver backs off. ' + why(T.plan, false) + ' Change the plan and try again', 6);
    drivePath([T.from], { back: true, done: () => { t.test = null; } });
  }
}

// ---------- over the edge (Jasper's change): it slides straight down the mountainside, crashes at the bottom, and goes
// to Jasper Hospital, where the doctors check the crew (everyone is fine) and the mechanics fix the tank. But only from
// high up: close to the ground it's just a bump, and he drives on. The higher a fall, the harder the landing ----------
const mtnY = (x, z) => { const r = Math.hypot(x - MTN.x, z - MTN.z); return r >= MTN.r ? 0 : r <= MTN.top ? MTN.h : MTN.h * Math.pow((r - MTN.r) / (MTN.top - MTN.r), 1 / 0.75); };
function startFall() {
  const c = center(), r = Math.hypot(c.x - MTN.x, c.z - MTN.z) || 1;
  t.fall = { phase: 'slide', t: 0, dx: (c.x - MTN.x) / r, dz: (c.z - MTN.z) / r, sp: 1.5, high: t.y >= HIGH };
  t.auto = null; t.test = null; t.block = null; t.vL = t.vR = 0; C.sx = C.sy = 0; C.L = C.R = 0.5;
  sfx.skid(); say(t.fall.high ? 'Uh oh! Over the edge! It slides straight down the mountainside' : 'Whoa! Over the edge, but it\'s close to the ground', 3);
}
function runFall(dt) {
  const f = t.fall, c = center(); f.t += dt;
  const fade = v => { fadeEl().style.opacity = v ? '1' : '0'; };
  if (f.phase === 'slide') {
    f.sp = Math.min(f.high ? 9 : 5, f.sp + 6 * dt);          // a longer fall ends faster
    t.x += f.dx * f.sp * dt; t.z += f.dz * f.sp * dt;
    const c2 = center(), y = mtnY(c2.x, c2.z), slope = (mtnY(c2.x - f.dx, c2.z - f.dz) - mtnY(c2.x + f.dx, c2.z + f.dz)) / 2;
    const fw = f.dx * Math.sin(t.yaw) + f.dz * Math.cos(t.yaw), lf = f.dx * Math.cos(t.yaw) - f.dz * Math.sin(t.yaw);
    t.y += (y + Math.abs(Math.sin(f.t * 7)) * 0.25 * Math.min(1, f.t) - t.y) * Math.min(1, dt * 7);   // it drops off the edge onto the rock: bump, bump, bump
    t.pitch = Math.atan(slope) * fw; t.roll = -Math.atan(slope) * lf + Math.sin(f.t * 9) * 0.12 * Math.min(1, f.t);
    t.wL += f.sp * dt; t.wR += f.sp * dt * 0.8;
    if (Math.random() < dt * 14) emit('dust', c2.x + (Math.random() - 0.5) * 3, t.y + 0.2, c2.z + (Math.random() - 0.5) * 3);
    if (Math.hypot(c2.x - MTN.x, c2.z - MTN.z) > MTN.r + 1.5) {
      f.t = 0; t.y = 0;
      if (!f.high) {                                              // a low fall: bump, some dust, nothing broken
        f.phase = 'bump'; sfx.thump(); for (let i = 0; i < 6; i++) emit('dust', c2.x + (Math.random() - 0.5) * 3, 0.2, c2.z + (Math.random() - 0.5) * 3);
        say('Bump! It only fell a little way, so nothing broke. The higher the fall, the harder the landing', 5); return;
      }
      f.phase = 'crash'; sfx.crash();
      for (let i = 0; i < 16; i++) emit('dirt', c2.x + (Math.random() - 0.5) * 4, 0.4, c2.z + (Math.random() - 0.5) * 4);
      say('CRASH! The tank is broken, but everyone inside is safe: thick armor, and strong seats with belts. The commander pops up: we\'re OK!', 6);
    }
  } else if (f.phase === 'bump') {                              // it rocks on its tracks, then he drives on
    t.pitch *= 1 - Math.min(1, dt * 5); t.roll = t.roll * (1 - Math.min(1, dt * 5)) + Math.sin(f.t * 14) * 0.02 * Math.max(0, 1 - f.t);
    if (f.t > 1.2) { t.pitch = t.roll = 0; t.fall = null; }
  } else if (f.phase === 'crash') {
    t.pitch *= 1 - Math.min(1, dt * 4); t.roll += (0.16 - t.roll) * Math.min(1, dt * 4);
    if (Math.random() < dt * 6) emit('wreck', c.x + (Math.random() - 0.5), 1.4, c.z + (Math.random() - 0.5));
    if (f.t > 6) { f.phase = 'ride'; f.t = 0; fade(1); }
  } else if (f.phase === 'ride') {                              // a big truck carries the tank to the hospital
    if (f.t > 0.45 && f.t - dt <= 0.45) { t.x = YARD.x; t.z = YARD.z - 3 - MZ; t.yaw = 0; t.aimW = 0; t.aim = 0; t.y = 0; t.pitch = 0; t.roll = 0.16; fade(0); say('The tank gets a ride to Jasper Hospital. In it goes, through the big front doors!', 3.6); }
    if (f.t > 2.2) { f.phase = 'in'; f.t = 0; }
  } else if (f.phase === 'in') {                                // in through the big front doors
    t.z += 1.5 * dt; t.wL += 1.5 * dt / 0.4; t.wR += 1.5 * dt / 0.4; t.roll *= 1 - Math.min(1, dt);
    if (center().z > HOSP.z - HOSP.d / 2 + 1.2) { f.phase = 'fix'; f.t = 0; fade(1); }
  } else if (f.phase === 'fix') {                               // inside: the doctors check the crew, the mechanics fix the tank
    if (f.t > 0.4 && t.wreckK > 0) { t.wreckK = 0; t.roll = 0; say('Inside Jasper Hospital, the doctors check the crew: everyone is fine! The mechanics fix the tank, good as new', 5); }
    if (f.t > 3.4) { f.phase = 'out'; f.t = 0; fade(0); sfx.ding(); }
  } else if (f.phase === 'out') {                               // and it backs out, all better
    t.z -= 1.5 * dt; t.wL -= 1.5 * dt / 0.4; t.wR -= 1.5 * dt / 0.4;
    if (center().z < YARD.z) { t.fall = null; say('All better! The tank is fixed and the crew is fine. Ready to roll', 4); }
  }
}

// ---------- driving: each track has its own speed ----------
function drive(dt) {
  if (t.auto) followTrail();
  const cmdL = (C.L - 0.5) * 2, cmdR = (C.R - 0.5) * 2;
  const slow = t.depth > 0.5 ? 0.5 : 1;
  t.vL += (cmdL * VMAX * slow - t.vL) * Math.min(1, dt * 1.6); t.vR += (cmdR * VMAX * slow - t.vR) * Math.min(1, dt * 1.6);   // heavy: it takes a moment to get going
  if (Math.abs(t.vL) < 0.01 && !cmdL) t.vL = 0; if (Math.abs(t.vR) < 0.01 && !cmdR) t.vR = 0;
  const crunch = t.crunch > 0 ? 0.45 : 1;                                     // pushing a tree over slows it down for a moment
  const v = (t.vL + t.vR) / 2 * crunch, spin = (t.vR - t.vL) / GAUGE * SLIP;
  // look where it's going: too steep, trees, the hospital, the edge of the valley
  const c = center(), fx = Math.sin(t.yaw), fz = Math.cos(t.yaw), dir = Math.sign(v);
  let block = null;
  if (dir) {
    const nx = c.x + fx * v * dt, nz = c.z + fz * v * dt, px = nx + fx * dir * 2.2, pz = nz + fz * dir * 2.2;
    const here = under(nx, nz), ahead = under(px, pz);
    if (ahead.kind === 'trees') knock(px, pz, fx * dir, fz * dir);       // heavy enough to push a tree right over
    if (ahead.kind === 'river' && here.kind !== 'river') block = 'river';      // (if a slide ends in the creek, it can drive out)
    else if (ahead.kind === 'bridge' && worse(V.creek, c.z, nz) && V.creek.sag > 0.33) block = 'sag';
    else if (ahead.kind === 'building') block = 'hospital';
    else if (ahead.kind === 'berm') block = 'berm';
    else if (ahead.y - here.y > STEEP * 2.2) block = 'steep';
    else if (here.y - ahead.y > STEEP * 2.6) { if (Math.hypot(c.x - MTN.x, c.z - MTN.z) < MTN.r + 1) { startFall(); return; } block = 'drop'; }
    else if (Math.hypot(px, pz) > EDGE - 6) block = 'edge';
    else if (ahead.kind === 'water' && t.snorK < 0.95) { block = 'snorkel'; t.wet = true; }
  }
  if (block) { t.vL = t.vR = 0; if (t.block !== block) { t.block = block; t.blockT = 0; sfx.lock(); } } else if (Math.abs(v) > 0.3 || (!dir && t.blockT > 2.5)) t.block = null;
  t.blockT += dt;
  const mv = block ? 0 : v;
  t.x += Math.sin(t.yaw) * mv * dt; t.z += Math.cos(t.yaw) * mv * dt;
  t.yaw += spin * dt;                          // it turns around its own middle
  // sit on the ground: front, back, left and right
  const cc = center(), f = [Math.sin(t.yaw), Math.cos(t.yaw)], l = [Math.cos(t.yaw), -Math.sin(t.yaw)];
  const yF0 = under(cc.x + f[0] * 1.6, cc.z + f[1] * 1.6), yB0 = under(cc.x - f[0] * 1.6, cc.z - f[1] * 1.6);
  const uC = under(cc.x, cc.z), onTrail = uC.kind === 'trail', yC = uC.y;
  const at = (x, z) => { const u = under(x, z); return onTrail && u.kind !== 'trail' ? yC : u.y; };   // on the trail, it rides the trail
  const yL = at(cc.x + l[0], cc.z + l[1]), yR = at(cc.x - l[0], cc.z - l[1]);
  const yF = onTrail && yF0.kind !== 'trail' ? yC : yF0.y, yB = onTrail && yB0.kind !== 'trail' ? yC : yB0.y;
  const wantY = Math.max(yC, (yF + yB) / 2, (yL + yR) / 2);
  t.y += (wantY - t.y) * Math.min(1, dt * 8);
  t.pitch += (-Math.atan2(yF - yB, 3.2) - t.pitch) * Math.min(1, dt * 6);
  t.roll += (Math.atan2(yL - yR, 2) - t.roll) * Math.min(1, dt * 6);
  t.depth = under(cc.x, cc.z).kind === 'water' ? lakeDepth(cc.x, cc.z) : 0;
  // the snorkel goes up near the water, and the hatch shuts before it goes under
  const nearWater = lakeDepth(cc.x + f[0] * 4 * (dir || 1), cc.z + f[1] * 4 * (dir || 1)) > 0 || t.depth > 0;
  if (nearWater && t.snorK === 0) say('A snorkel pipe stands up, to bring the engine air down under the water', 3.4);
  t.snorK = c01(t.snorK + (nearWater ? 1 : -1) * dt * 0.9);
  if (t.depth > 0.6 && S.on.thatch) { S.on.thatch = false; press('thatch', false); say('Hatch shut tight! Under water it has to be closed', 3); }
  if (t.depth > 0.2 && !t.splashed) { t.splashed = true; sfx.splash(); for (let i = 0; i < 10; i++) emit('splash', cc.x + (Math.random() - 0.5) * 2.6, 0.1, cc.z + (Math.random() - 0.5) * 2.6); }
  if (t.depth < 0.05) t.splashed = false;
  // the tracks run around, and they leave prints
  t.wL += t.vL * dt / 0.4; t.wR += t.vR * dt / 0.4;
  for (const tr of rig.tank.tracks) tr.phase -= (tr.s > 0 ? t.vL : t.vR) * dt;
  t.travelL += Math.abs(t.vL) * dt; t.travelR += Math.abs(t.vR) * dt;
  if (t.depth === 0) for (const [s, key] of [[1, 'travelL'], [-1, 'travelR']]) if (t[key] > 0.55) { t[key] = 0; print(cc.x + l[0] * s, cc.z + l[1] * s); }
  // dust from the tracks on dry ground
  if (t.depth === 0 && Math.abs(v) > 2.5 && Math.random() < dt * 9) emit('dust', cc.x - f[0] * 2.2 + (Math.random() - 0.5) * 2, 0.1, cc.z - f[1] * 2.2);
}
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(1, 1, 1), e3 = new THREE.Euler();
function print(x, z) {
  const k = marks.userData.next; marks.userData.next = (k + 1) % 700; marks.count = Math.max(marks.count, k + 1);
  q4.setFromEuler(e3.set(0, t.yaw, 0)); marks.setMatrixAt(k, m4.compose(v3.set(x, under(x, z).y + 0.035, z), q4, s3)); marks.instanceMatrix.needsUpdate = true;
}

// ---------- trees: a tank is heavy enough to push a tree over. They fall the way it pushes, slowly at first ----------
const falls = [], _q = new THREE.Quaternion(), _ax = new THREE.Vector3(), _m = new THREE.Matrix4(), _t1 = new THREE.Matrix4(), _s = new THREE.Vector3();
function knock(x, z, fx, fz) {
  let any = false;
  for (const tr of V.trees) if (!tr.down && !tr.gone && Math.abs(tr.x - x) < 2.6 && Math.abs(tr.z - z) < 2.6) { tr.down = true; falls.push({ tr, ax: fz, az: -fx, k: 0 }); any = true; }
  for (const sc of scrollers) { const o = sc.obj; if (o.type === 'Group' && o.children.length >= 3 && !o.userData.down && Math.abs(o.position.x - x) < 2.6 && Math.abs(o.position.z - z) < 2.6) { o.userData.down = true; falls.push({ o, ax: fz, az: -fx, k: 0 }); any = true; } }
  if (!any) return;
  t.crunch = 0.6; sfx.crunch();
  say(t.seen.tree ? 'Crunch!' : 'Crunch! A tank is so heavy it can push a tree right over', t.seen.tree ? 1.2 : 3.4); t.seen.tree = 1;
}
function tipTree(f, a) {
  _ax.set(f.ax, 0, f.az).normalize(); _q.setFromAxisAngle(_ax, a);
  if (f.o) { f.o.quaternion.copy(_q); return; }
  const tr = f.tr;
  V.tri.forEach((im, i) => {
    _m.makeTranslation(tr.x, tr.y, tr.z).multiply(_t1.makeRotationFromQuaternion(_q)).multiply(_t1.makeTranslation(0, V.treeY[i] * tr.s, 0)).multiply(_t1.makeScale(tr.s, tr.s, tr.s));
    im.setMatrixAt(V.trees.indexOf(tr), _m); im.instanceMatrix.needsUpdate = true;
  });
}
function runFalls(dt) {
  for (const f of falls) { if (f.k >= 1) { tipTree(f, 1.48); continue; } f.k = Math.min(1, f.k + dt * 0.9); tipTree(f, 1.48 * f.k * f.k); }
}
function standTrees() {                        // back home, the valley is just as it was
  for (const f of falls) { tipTree(f, 0); if (f.o) f.o.userData.down = false; else f.tr.down = false; }
  falls.length = 0;
}

// ---------- the turret, the laser and the gun ----------
const bearing = (x, z) => { const c = center(); return Math.atan2(x - c.x, z - c.z); };
const wrapA = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const rangeDist = () => { const c = center(); return Math.hypot(RANGE.x - c.x, RANGE.z - c.z); };
function aimTurret(dt) {
  const c = center();
  // a target close to where the turret points: the laser finds it, and the turret holds on it
  let best = null; const near = rangeDist() < 32;          // the laser looks for targets only at the range
  for (const g of more && more.k > 0.9 ? [...range.targets, ...more.list] : range.targets) {
    if (g.down > 0.05) continue;
    const d = Math.hypot(g.x - c.x, g.z - c.z), lead = g.kind === 'sled' ? g.vz * d / V0 : 0;   // a moving target: aim where it will be
    const ax = g.x, az = g.z + lead, off = Math.abs(wrapA(bearing(ax, az) - t.aimW));
    if (near && d < 60 && off < 0.22 && (!best || off < best.off)) best = { g, d, off, ax, az };
  }
  if (C.turn) { t.aimW += C.turn * 0.65 * dt; if (!t.seen.turret) { t.seen.turret = 1; } }
  else if (best) t.aimW += Math.max(-0.5 * dt, Math.min(0.5 * dt, wrapA(bearing(best.ax, best.az) - t.aimW)));
  t.aim = wrapA(t.aimW - t.yaw);                          // remember where the turret points, compared with the hull
  const was = t.lock; t.lock = best && best.off < (best.g.kind === 'sled' ? 0.05 : 0.03) ? best : null;
  if (t.lock && (!was || was.g !== t.lock.g)) sfx.beep(false);
  // the computer works out how high to tip the gun: farther away, a little higher
  const want = t.lock ? 0.5 * Math.asin(Math.min(1, G * t.lock.d / (V0 * V0))) : 0.04;
  t.elev += (want - t.elev) * Math.min(1, dt * 3);
}

function fire() {
  if (!driving() || t.home || S.pending !== null) return;
  if (t.depth > 0.4) { say('Not under water! Drive out of the lake first', 2.4); return; }
  if (t.load > 0) { say('Wait, the loader is putting in the next practice round', 2.2); return; }
  const c = center(), d = rangeDist(), toward = bearing(RANGE.x, RANGE.z), off = wrapA(t.aimW - toward), wide = Math.atan2(24, d) + 0.06;
  if (d > 32) { say('Tank crews only fire at the practice range, where it\'s safe. Off we go!', 3.4); goHome('range'); return; }
  if (c.x < BERM.x + 6) { say('Too close to the dirt hill! Back up first', 2.4); return; }
  if (Math.abs(off) > wide) { say('Only toward the dirt hill, where it\'s safe! Turn the turret ' + (off > 0 ? 'right' : 'left'), 3.2); return; }
  const s = shells.find(q => !q.live); if (!s) return;
  // the round leaves the muzzle, pointing where the gun points
  rig.tank.muzzle.getWorldPosition(v3);
  const e = t.elev;
  Object.assign(s, { live: true, x: v3.x + t.x, y: v3.y, z: v3.z + t.z, vx: Math.sin(t.aimW) * Math.cos(e) * V0, vy: Math.sin(e) * V0, vz: Math.cos(t.aimW) * Math.cos(e) * V0, aim: t.lock ? t.lock.g : null, dist: t.lock ? t.lock.d : null, sx: c.x, sz: c.z, age: 0 });
  s.m.visible = true;
  t.recoil = 0; t.load = 3; t.fired++; sfx.cannon();
  flash.visible = true; flash.position.copy(v3); flash.userData.t = 0;
  for (let i = 0; i < 6; i++) emit('smoke', s.x + s.vx / V0 * (0.3 + i * 0.25), s.y, s.z + s.vz / V0 * (0.3 + i * 0.25));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; emit('blast', s.x + Math.cos(a) * 0.8, 0.12 + t.y, s.z + Math.sin(a) * 0.8, Math.cos(a), Math.sin(a)); }
  say(t.lock ? 'BOOM! The gun slides back to soak up the push, then springs forward again' : 'BOOM! Into the dirt hill. That\'s what it\'s there for', 3);
}
function runShells(dt) {
  for (const s of shells) {
    if (!s.live) { s.m.visible = false; continue; }
    s.age += dt; s.vy -= G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
    s.m.position.set(s.x - t.x, s.y, s.z - t.z); s.m.lookAt(s.m.position.x + s.vx, s.m.position.y + s.vy, s.m.position.z + s.vz);
    const flown = Math.hypot(s.x - s.sx, s.z - s.sz);
    if (s.aim && s.aim.kind && flown >= s.dist - 0.2) {          // the moving target, or an old car
      const g = s.aim, half = g.kind === 'sled' ? 1.8 : 2.3;
      if (Math.abs(s.z - g.z) < half) {
        s.live = false; t.hits++;
        if (g.kind === 'sled') { g.down = 0.001; g.upT = 4; sfx.targetHit(); say('Hit! Even while it was moving. The computer aimed just ahead of it', 3.4); for (let i = 0; i < 8; i++) emit('chips', s.x, 1.2 + Math.random(), s.z); }
        else { g.hits++; g.jolt = 1; sfx.thump(); say(g.hits === 1 ? 'Clang! A big dent in the old car. Old cars nobody needs make good practice targets' : 'Clang!', 3.4); for (let i = 0; i < 8; i++) emit('dirt', g.x + (Math.random() - 0.5) * 2, 0.8, g.z + (Math.random() - 0.5) * 2); }
        continue;
      }
      s.aim = null;                                              // missed: it flies on into the dirt hill
    }
    if (s.aim && flown >= s.dist - 0.2) {                       // a hit: the board flips down
      s.live = false; s.aim.down = 0.001; s.aim.upT = 4; t.hits++; sfx.targetHit();
      for (let i = 0; i < 8; i++) emit('chips', s.aim.x + (Math.random() - 0.5), 1.6 + Math.random(), s.aim.z + (Math.random() - 0.5));
      say(t.hits === 1 ? 'Hit! The target flips down. Then a lifter stands it back up for the next one' : 'Hit!', 3.2);
    } else if (s.y <= under(s.x, s.z).y + 0.1 || (s.x < BERM.x + 2.5 && s.y < 3.6) || s.age > 6) {
      s.live = false; sfx.thump();
      for (let i = 0; i < 9; i++) emit('dirt', s.x + (Math.random() - 0.5) * 1.2, Math.max(0.2, s.y), s.z + (Math.random() - 0.5) * 1.2);
    }
  }
  for (const g of range.targets) {                            // the lifter stands it back up after a while
    if (g.down > 0 && g.upT > 0) { g.down = Math.min(1, g.down + dt * 5); g.upT -= dt; }
    else if (g.down > 0) { g.down = Math.max(0, g.down - dt * 0.8); if (g.down === 0) sfx.hydraulic(); }
    g.board.rotation.x = -1.5 * ease(g.down);
  }
  if (flash.visible) { flash.userData.t += dt; flash.material.opacity = 0.9 * (1 - flash.userData.t / 0.12); if (flash.userData.t > 0.12) flash.visible = false; }
  const before = t.load; t.load = Math.max(0, t.load - dt); if (before > 0 && t.load === 0) sfx.loaded();
  t.recoil += dt;
  range.flag.rotation.y = Math.sin(t.t * 2.2) * 0.25; range.flag.position.y = 5.4;
}

// ---------- puffs: smoke from the muzzle, dust, dirt, wood chips, splashes ----------
const LOOK = { wreck: [0x55575a, 0.45, 2.4, 0.9], smoke: [0xd9d6cf, 0.42, 1.4, 0.5], blast: [0xc9b896, 0.4, 0.9, 0.2], dust: [0xb9ae84, 0.28, 1.2, 0.3], dirt: [0x7a6248, 0.5, 1.1, 2.2], chips: [0xc9a46e, 0.6, 0.8, 1.2], splash: [0xeaf4f8, 0.6, 0.9, 2.4] };
function emit(kind, x, y, z, ox = 0, oz = 0) {
  if (reduceMotion && kind !== 'dirt') return;
  const p = puffs.find(q => q.t >= q.life); if (!p) return;
  const [col, a, life, up] = LOOK[kind];
  Object.assign(p, { t: 0, life: life * (0.8 + Math.random() * 0.4), x, y, z, vx: ox * 4 + (Math.random() - 0.5) * 0.8, vy: up * (0.6 + Math.random() * 0.6), vz: oz * 4 + (Math.random() - 0.5) * 0.8, a, big: kind === 'smoke' ? 0.5 : kind === 'chips' ? 0.12 : 0.35, fall: kind === 'dirt' || kind === 'chips' || kind === 'splash' });
  p.m.material.color.setHex(season === 'Winter' && (kind === 'dust' || kind === 'blast') ? 0xf4f6f8 : col); p.m.visible = true;
}
function runPuffs(dt) {
  for (const p of puffs) {
    if (p.t >= p.life) { p.m.visible = false; continue; }
    p.t += dt; const u = p.t / p.life;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4; if (p.fall) p.vy -= 6 * dt;
    p.m.position.set(p.x - t.x, p.y, p.z - t.z); const s = p.big * (1 + u * 2.2); p.m.scale.set(s, s * 0.7, s); p.m.material.opacity = p.a * Math.min(1, u * 6) * (1 - u);
  }
}

// ---------- going home: a quick fade, and it's back on the pad ----------
function goHome(why) {
  if (t.home) return;
  t.home = why; t.homeT = 0; fadeEl().style.opacity = '1';
}
function runHome(dt) {
  if (!t.home) return;
  t.homeT += dt;
  if (t.homeT > 0.45 && t.homeT - dt <= 0.45) {
    const keep = t.home; tankReset(); t.home = keep; t.homeT = 0.46; fadeEl().style.opacity = '0';
    if (keep === 'range') { t.yaw = t.aimW = -Math.PI / 2; t.aim = 0; t.x = RANGE.x + 30; t.z = RANGE.z - MZ; }   // at the range, facing the targets
  }
  if (t.homeT > 0.9) { if (t.home === 'button') say('Home again, on the pad', 2); if (t.home === 'range') say('The practice range! Turn the turret toward a target, then Fire!', 3.4); t.home = null; }
}

function tankAct(id) {
  if (!driving() || t.fall) return;
  if (id === 'fire') fire();
  if (id === 'smoke') smoke();
  if (id === 'more') { if (!more) more = buildMore(); say(S.on.more ? 'More targets! A wooden tank that slides along a rail, and old cars nobody needs' : 'The extra targets go away', 3.2); }
  if (id === 'name') namePlace();
  if (id === 'bridge') { if (!t.test) planCard(V.creek, startBridge); }
  if (id === 'trail' && V.trail) { const top = near(MTN, MTN.top + 1); startTrail(top ? -1 : 1); say(top ? 'Down Lookout Trail, nice and slow' : 'Up Lookout Trail! Watch how the driver steers', 2.6); }
  if (id === 'thome') { if (Math.hypot(t.x, t.z) < 0.1 && Math.abs(t.yaw) < 0.01) say('We are home!', 1.6); else goHome('button'); }
  if (id === 'thatch') {
    if (S.on.thatch && t.depth > 0.4) { S.on.thatch = false; press('thatch', false); say('Not under water! The water would pour in', 2.6); return; }
    sfx.latch(); say(S.on.thatch ? 'Hatch open! The commander pops up to look around' : 'Hatch shut. Now the crew looks out through little periscopes', 3);
  }
  if (id === 'lights') say(S.on.lights ? 'Lights on' : 'Lights off', 1.4);
}
function press(id, v) { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) b.setAttribute('aria-pressed', String(v)); }

function tankCaption() {
  if (S.pending !== null || t.home === 'pending') return 'Back to the home pad first';
  if (t.fall) return t.fall.phase === 'slide' ? 'Sliding down the mountainside!' : t.fall.phase === 'bump' ? 'Bump! Nothing broke' : t.fall.phase === 'crash' ? 'Everyone inside is safe. The commander waves: we\'re OK!' : t.fall.phase === 'out' ? 'Backing out of Jasper Hospital, all fixed' : 'At Jasper Hospital';
  if (t.home) return t.home === 'range' ? 'Off to the practice range' : 'Back to the home pad';
  const v = (t.vL + t.vR) / 2, cmdL = C.L - 0.5, cmdR = C.R - 0.5, c = center();
  if (t.block === 'steep') return near(MTN, 30) ? 'Too steep! Tanks climb about as steep as a playground slide. Lookout Trail starts on the side facing home' : 'Too steep, even for a tank! Tanks climb hills about as steep as a playground slide';
  if (t.block === 'drop') return 'Too steep to go down! Stay on the trail';
  if (t.block === 'river') return 'Snowmelt Creek is too deep and fast to drive through. Find the bridge spot, by the stone blocks';
  if (t.block === 'sag') return 'It\'s sagging! Back up';
  if (t.test) return t.test.phase === 'build' ? 'Building the bridge, piece by piece' : t.test.phase === 'back' ? 'Backing off the bridge, nice and slow' : 'Testing the bridge: slowly does it';
  if (t.smokeLoad > 6) return 'The smoke hides the tank. It drifts away slowly in the wind';
  if (t.crunch > 0) return 'Crunch! A tank is so heavy it can push a tree right over';
  if (t.block === 'hospital') return 'That\'s the hospital! Drive around it';
  if (t.block === 'berm') return 'That\'s the dirt hill that catches the rounds. Back up';
  if (t.block === 'edge') return 'That\'s the edge of the valley. Turn around to see home';
  if (t.block === 'snorkel') return 'Wait at the edge while the snorkel goes up';
  const tk = under(c.x, c.z);
  if (tk.kind === 'bridge' && V.creek.bridge) return 'Across Snowmelt Creek, on the bridge you planned';
  if (Math.hypot(c.x - 100, c.z - 64) < 20) return 'Deer! They lift their heads and turn their big ears to listen';
  if (Math.abs(c.x - SITE.x) < 9 && Math.abs(c.z - SITE.z) < 16 && Math.abs(v) < 0.2) return V.creek.bridge ? 'The bridge you planned. Drive across, or change the plan' : 'The bridge spot! What could hold up a heavy tank? Tap Plan a bridge';
  if (tk.kind === 'pad' && near(MTN, MTN.top)) return 'The view from the top! Home, Jasper Hospital and Mirror Lake, all at once. The brass disk tells mapmakers how high it is';
  if (tk.kind === 'trail') return t.auto ? 'Watch the levers: the driver keeps one track a little slower to follow the curve' : 'Lookout Trail winds around the mountain, climbing a little at a time, so it\'s never too steep';
  if (V.trail && Math.hypot(c.x - V.trail.pts[0].x, c.z - V.trail.pts[0].z) < 12 && Math.abs(v) < 0.2) return 'Lookout Trail starts here. Tap Up the trail, or drive it yourself';
  if (t.depth > 2.4) return 'Driving along the bottom of Mirror Lake! Only the snorkel sticks up, breathing for the engine';
  if (t.depth > 0.3) return 'Into Mirror Lake! The ducks paddle out of the way';
  if (t.load > 2.2) return 'The gun slid back to soak up the push. Springs bring it forward again';
  if (t.load > 0) return 'The loader puts in the next practice round';
  if (t.lock && t.lock.g.kind === 'sled') return 'A moving target! The computer aims a little ahead, where it will be when the round gets there';
  if (t.lock && t.lock.g.kind === 'car' && Math.abs(v) < 0.5) return 'An old car nobody needs. Target! The laser says ' + Math.round(t.lock.d * 1.5) + ' meters';
  if (t.lock && Math.abs(v) < 0.5) return 'Target! The laser says ' + Math.round(t.lock.d * 1.5) + ' meters. The computer tips the gun up just enough. Fire!';
  if (t.lock) return 'The gun stays on the target while the tank moves. A gyroscope helps it hold steady';
  if (cmdL * cmdR < 0 && Math.abs(cmdL) > 0.15 && Math.abs(cmdR) > 0.15) return 'One track forward, one back: it spins in place! Cars can\'t do that';
  if (Math.abs(v) < 0.2 && Math.abs(t.vL - t.vR) < 0.2) {
    if (rangeDist() < 32) return 'The practice range! The red flag means nobody goes near the targets. Turn the turret to aim';
    if (S.on.thatch) return 'The commander rides with the hatch open, to see all around';
    return C.mode === 'levers' ? 'Two levers: push both up to drive. One faster turns the tank' : 'Tank mode! Push the drive stick to go. Watch the levers: each track has its own speed';
  }
  if (Math.abs(t.pitch) > 0.15) return t.pitch < 0 ? 'Climbing! The cleats on the tracks grip the hill' : 'Rolling down the hill, nice and slow';
  if (v < -0.3) return 'Backing up. Watch out behind!';
  if (Math.abs(t.vL - t.vR) > 0.6) return (t.vL > t.vR ? 'The left track goes faster, so the tank turns right' : 'The right track goes faster, so the tank turns left');
  if (Math.hypot(c.x - MTN.x, c.z - MTN.z) < MTN.r + 6) return 'Lookout Mountain! See how steep it gets near the top?';
  if (Math.abs(c.x - HOSP.x) < 18 && Math.abs(c.z - HOSP.z) < 16) return 'Jasper Hospital. The nurses wave hello';
  return (Math.floor(t.t / 9) % 2) ? 'Wide tracks spread its weight out, so it presses down more gently than car tires do' : 'Both tracks the same speed: straight ahead';
}

// ---------- every frame ----------
function runTank(dt, sdt, live) {
  if (on() && !V) build();
  if (!V) return;
  if (on() && !settled()) tankReset();
  t.t += dt;
  const want = on() && !S.parkState ? 1 : 0, playing = on() && live;
  if (S.pending !== null && on() && !t.home && S.tankAway) goHome('pending');
  runHome(dt);
  if (C.switched) { C.switched = false; say(C.mode === 'levers' ? 'Two levers, like older tanks: one for each track. They stay where you leave them' : 'The drive stick, like newer tanks: the computer runs each track for you', 3.6); }
  if (playing && !t.home && t.fall) runFall(sdt);
  else if (playing && !t.home) { runTest(); ui.readKeys(dt); drive(sdt); aimTurret(sdt); }
  t.wreckK = t.fall && t.fall.phase !== 'slide' && t.fall.phase !== 'bump' && t.fall.phase !== 'out' && (t.fall.phase !== 'fix' || t.fall.t < 0.4) ? Math.min(1, (t.wreckK || 0) + sdt * 3) : t.fall && t.fall.phase === 'fix' ? 0 : Math.max(0, (t.wreckK || 0) - sdt * 3);
  t.crunch = Math.max(0, t.crunch - sdt);
  if (on()) { runShells(sdt); runMore(sdt); runSmoke(sdt); }
  S.tankSpeed = on() ? (Math.abs(t.vL) + Math.abs(t.vR)) / 2 : 0;
  S.tankAway = on() && settled() && !S.parkState && (!!t.home || Math.hypot(t.x, t.z) > 0.05 || Math.abs(t.yaw) > 0.01 || Math.abs(t.vL) + Math.abs(t.vR) > 0.01 || shells.some(s => s.live));
  // the valley rises around the pad, and slides by as it drives
  const vk = settled() ? want : want * ease(c01(S.tt / S.plan.T));
  t.k += (vk - t.k) * Math.min(1, dt * 2.2); if (t.k < 0.002 && !want) t.k = 0;
  range.g.visible = t.k > 0.002;
  if (t.k > 0.002) {
    V.set.visible = true; V.set.scale.y = Math.max(V.set.scale.y > 0.0011 && V.set.visible ? V.set.scale.y : 0.001, sm(t.k));
    const gx = on() ? t.x : 0, gz = on() ? t.z : 0;
    groundSet.position.x = -gx; groundSet.position.z = -gz; grass.position.x = gx; grass.position.z = gz;
    cloudSet.position.x = -gx * 0.3; cloudSet.position.z = -gz * 0.3; birdSet.position.x = -gx * 0.6; birdSet.position.z = -gz * 0.6;
    const c = center();
    runValley(V, dt, { x: c.x, z: c.z, wind: t.depth > 0.2 ? 0.7 : 0, place: t.depth > 0.2 ? 'lake' : null, tank: on() ? c : null });
    runFalls(sdt);
    t.still = 0;
  } else if (t.still !== 1) { t.still = 1; stillTrees(); }
  runPuffs(dt);
  const show = playing && S.pending === null && !t.home && !t.fall;
  if (document.body.classList.contains('busy') !== (on() && !!t.fall)) document.body.classList.toggle('busy', on() && !!t.fall);   // no buttons while it's out of his hands
  const word = v => Math.abs(v - 0.5) < 0.02 ? 'Stop' : v > 0.5 ? 'Go ' + Math.round((v - 0.5) * 200) + '%' : 'Back';
  ui.draw(show, { L: word(C.L), R: word(C.R) });
  if (on()) {
    const set = (id, f) => { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) f(b); };
    set('thome', b => { b.hidden = Math.hypot(t.x, t.z) < 0.1 && Math.abs(t.yaw) < 0.01; });
    set('bridge', b => { const c2 = center(), dz = c2.z - SITE.z, t2 = V && V.creek.bridge ? 'Change the bridge' : 'Plan a bridge'; b.hidden = !V || t.home || !!t.auto || !!t.test || Math.abs(c2.x - SITE.x) > 9 || Math.abs(dz) < 6.2 || Math.abs(dz) > 16; if (b.textContent !== t2) b.textContent = t2; });
    set('trail', b => { const k = V && V.trail ? trailIndex() : null, top = near(MTN, MTN.top + 1), t2 = top ? 'Down the trail' : 'Up the trail'; b.hidden = !k || t.home || !!t.auto || !(top || k.d < 10); if (b.textContent !== t2) b.textContent = t2; });
    set('fire', b => { b.hidden = t.depth > 0.4 || !!t.home; });
    set('more', b => { b.hidden = rangeDist() > 32 || !!t.home; });
    set('smoke', b => { b.hidden = t.depth > 0.4 || !!t.home; });
    // stopped somewhere away from home: he can name the place, and a sign goes up beside the tank
    if (V) { const c = center(); runPlaces(V, { x: c.x, z: c.z, yaw: t.yaw, place: groundAt(V, c.x, c.z).place }, driving() && !t.home && S.pending === null && Math.abs(t.vL) + Math.abs(t.vR) < 0.3 && t.depth === 0 && Math.hypot(c.x, c.z) > 9); }
  }
}
// after the rig is posed: the turret turns, the gun tips and recoils, the hatch and the snorkel
function tankPose() {
  const T = rig.tank; if (!T) return;
  if (!on() || !V || !settled()) { T.cmd.visible = false; T.hatch.rotation.x = 0; T.cradle.position.z = 0; T.elev.rotation.x = 0; return; }
  // without a target, the turret turns with the tank; locked on, it holds still while the tank turns under it
  if (!t.lock && !C.turn) t.aimW = t.yaw + t.aim;
  t.aim = wrapA(t.aimW - t.yaw);
  T.turret.rotation.y += t.aim;
  // the gun keeps its aim up and down while the tank rocks (a stabilizer, run by a gyroscope)
  const lean = -t.pitch * Math.cos(t.aim) + t.roll * Math.sin(t.aim);
  T.elev.rotation.x = -(t.elev - lean);
  const r = t.recoil; T.cradle.position.z = r < 0.06 ? -0.32 * r / 0.06 : -0.32 * Math.max(0, 1 - (r - 0.06) / 0.7);
  // the hatch flips open and the commander pops up and waves
  t.hatchK = c01(t.hatchK + (S.on.thatch ? 1 : -1) * 0.04);
  const hk = ease(t.hatchK); T.hatch.rotation.x = -1.9 * hk; T.cmd.visible = hk > 0.02; T.cmd.position.y = -0.45 + 0.52 * hk;
  T.arm.rotation.z = hk > 0.9 && Math.abs(t.vL + t.vR) < 0.4 ? -2.6 + Math.sin(t.t * 7) * 0.35 : -0.2;
  // the snorkel: the chrome stack stands up and stretches
  const sk = ease(t.snorK); if (sk > 0) for (const j of rig.tank.snorkel) lerpJ(j, j.userData.snork, sk);
  // broken in the crash: the turret knocked sideways, the gun drooping, the tracks hanging loose
  const w = ease(t.wreckK || 0);
  if (w > 0) {
    T.turret.position.x += 1.1 * w; T.turret.position.y -= 0.3 * w; T.turret.position.z -= 0.5 * w; T.turret.rotation.z += 0.7 * w; T.turret.rotation.x += 0.15 * w;
    T.elev.rotation.x += 0.45 * w;
    for (const tr of T.tracks) { tr.j.position.x += tr.s * 0.5 * w; tr.j.position.y -= 0.2 * w; tr.j.rotation.z += tr.s * 0.3 * w; tr.plates.forEach((p, i) => { p.position.y -= w * ((i * 7) % 5) * 0.05; p.rotation.x += w * (((i * 13) % 7) - 3) * 0.1; }); }
    if (t.fall && t.fall.phase === 'crash') { t.hatchK = Math.min(1, t.hatchK + 0.06); const hk2 = ease(t.hatchK); T.hatch.rotation.x = -1.9 * hk2; T.cmd.visible = hk2 > 0.02; T.cmd.position.y = -0.45 + 0.52 * hk2; T.arm.rotation.z = -2.6 + Math.sin(t.t * 7) * 0.35; }
  }
}
// the whole toy sits on the ground, turned and tipped to fit it, and the wheels turn with their own track
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
function placeTank(flyer, beam) {
  if (!V || !on()) return;
  flyer.rotation.order = 'YXZ';
  _e.set(t.pitch, t.yaw, t.roll); _v.set(0, 0, MZ).applyEuler(_e);
  flyer.rotation.x += t.pitch; flyer.rotation.y += t.yaw; flyer.rotation.z += t.roll;
  flyer.position.x += -_v.x; flyer.position.y += t.y - _v.y; flyer.position.z += MZ - _v.z;
  for (const d of rig.drivers) d.w.rotation.x = (d.phase === 0 ? t.wL : t.wR) + d.phase;
  const f = [Math.sin(t.yaw), Math.cos(t.yaw)];
  beam.position.set(f[0] * 3.6, t.y + 1.0, MZ + f[1] * 3.6); beam.target.position.set(f[0] * 12, t.y, MZ + f[1] * 12);
  flyer.updateMatrixWorld();
}
function tankView() {
  const up = driving() && !!V, moving = Math.abs(t.vL) + Math.abs(t.vR) > 0.8;
  const shot = shells && shells.some(s => s.live);
  const lk = t.lock ? 1 : 0;
  if (up && t.fall) return { on: true, chase: true, yaw: t.yaw, theta: t.fall.phase === 'slide' || t.fall.phase === 'bump' ? Math.atan2(t.fall.dx, t.fall.dz) + 0.75 : t.fall.phase === 'crash' ? t.yaw + 1.1 : t.yaw + Math.PI - 0.5, phi: 1.12, zoom: 0.3, lean: 0, lx: 0, lz: 0 };
  // While he drives, the camera stays right behind the tank, so pushing the stick up always drives it up the screen and
  // left always turns it left (the stick steers the tank, not the picture). Only once he has let go of the stick (or the
  // levers) for a little while does it look around: all around from the mountain top, over the turret at the range.
  // The moment he drives again, it hurries back behind.
  const hands = !!(C.sx || C.sy) || (C.mode === 'levers' && (C.L !== 0.5 || C.R !== 0.5)) || !!t.auto;
  if (hands || moving) t.handsT = t.t;
  const quiet = t.t - (t.handsT ?? -9), back = hands ? 4 : 1.4;
  const view = up && V && !moving && !shot && !t.lock && quiet > 4 && near(MTN, MTN.top);       // on top of the mountain: a slow look all around
  if (view) return { on: true, chase: true, yaw: t.yaw, theta: t.yaw + Math.PI + (t.t - t.handsT - 4) * 0.12, phi: 1.02, zoom: 1.0, lean: 0, lx: 0, lz: 0 };
  // at the practice range: stand behind the turret and look out over the targets
  if (up && !moving && !hands && quiet > 1.2 && rangeDist() < 32) return { on: true, chase: true, yaw: t.yaw, theta: t.aimW + Math.PI - 0.12, phi: 1.2, zoom: 0.8, lean: 0.12, lx: (t.lock ? t.lock.g.x : RANGE.x) - t.x, lz: (t.lock ? t.lock.g.z : RANGE.z) - t.z };
  const aimed = (shot || t.lock) && !hands;
  return { on: up, chase: up, yaw: t.yaw, theta: aimed ? t.aimW + Math.PI - 0.25 : t.yaw + Math.PI - 0.2, quick: back, phi: aimed ? 1.08 : 1.15, zoom: up ? 0.1 + 0.15 * lk : 0,
    lean: up && t.lock ? 0.12 : 0, lx: t.lock ? t.lock.g.x - t.x : 0, lz: t.lock ? t.lock.g.z - t.z : 0 };
}

window.__tank = { t, C, get targets() { return range ? range.targets.map(g => ({ x: g.x, z: g.z, down: g.down })) : []; }, get shells() { return shells ? shells.filter(s => s.live).length : 0; }, get marks() { return marks ? marks.count : 0; }, get fallen() { return falls.length; }, get fall() { return t.fall ? t.fall.phase : null; }, get wreck() { return t.wreckK || 0; }, get more() { return more ? { k: more.k, sled: { z: more.sled.z, down: more.sled.down }, cars: more.cars.map(c => c.hits) } : null; }, get clouds() { return clouds ? clouds.filter(p => p.t < p.life).length : 0; }, get trail() { return V && V.trail ? { pts: V.trail.pts.length, pads: V.trail.pads.length, head: V.trail.pts[0], top: V.trail.pts[V.trail.pts.length - 1] } : null; }, trailPt: i => V.trail.pts[i], tree: i => V && V.trees[i] ? { x: V.trees[i].x, z: V.trees[i].z, down: !!V.trees[i].down } : null,
  place: (x, z, yaw = 0) => { t.x = x; t.z = z - MZ; t.yaw = yaw; t.aimW = yaw; t.vL = t.vR = 0; t.block = null; }, aim: a => { t.aimW = a; t.aim = wrapA(a - t.yaw); }, under: (x, z) => V ? under(x, z) : null, rig: rig.tank };

export { placeTank, runTank, tankAct, tankCaption, tankPose, tankReset, tankView };
