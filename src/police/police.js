import * as THREE from 'three';
import { grass, groundSet, renderer, scene } from '../world/setup.js';
import { birdSet, cloudSet } from '../scenery/sky.js';
import { makeCar } from '../scenery/road.js';
import { scrollers } from '../scenery/nature.js';
import { sfx } from '../audio/audio.js';
import { S, c01, ease, rig, say, settled, sm } from '../game/state.js';
import { alone } from '../rig/rig.js';
import { makePerson, signTex, walkPose } from '../people/people.js';
import { useValley } from '../heli/heli.js';
import { EDGE, groundAt, hillAt, runValley, stillTrees } from '../heli/valley.js';
import { buildRaceControls } from '../race/controls.js';
import { buildAmbulance } from '../race/race.js';
import { hear } from './hear.js';
import { booked } from '../learn/spell.js';
import { buildWalk } from '../race/walk.js';
import { buildWard, drawWard, enterWard, runWard, wardCaption, wardGo, wardLabel, wardState, wardUse } from './ward.js';

// Jasper's idea: a police car, "with police car action items and similar interactivity as the racecar, tank, etc. newer
// ones in a way that is fun, engaging, and can teach." Skyrender becomes Car 7 and patrols Jasper's Valley (the same
// valley as the helicopter and the tank: the hospital, the hotel, the lake). It drives with a wheel and two pedals.
// The true things it plays with:
// - Red and blue lights and a siren ask other drivers to make way; drivers who hear one pull over to the right and stop.
// - Radar sends out a radio beep and listens for the echo off a car; the echo comes back changed by the car's speed, so
//   the radar can tell how fast it's going. Then it's simple math: 42 in a 35 is 7 too fast.
// - Pulling a car over: lights on, the car stops on the side of the road, the officer walks up and talks to the driver.
//   Here it's always a friendly warning: slow down, it keeps everyone safe.
// - The radio: dispatch sends a call, and the officer answers 10-4 (message received). Officers really help with all of
//   these: stopping traffic for ducks, a kitten up a tree, a car with a flat tire (cones go out behind it, and its blinking
//   hazard lights say: I'm stopped, be careful).
// Nobody is ever in trouble or hurt. Functions only; built the first time Jasper picks the police car.
const C = { go: false, brake: false, held: false, steer: 0, touched: false };
const MZ = 1.55, TOP = 16, MPH = 3, LIMIT = 35, G = Math.PI * 2;
const p = { x: 0, z: 0, yaw: 0, v: 0, st: 0, wheel: 0, y: 0, k: 0, t: 0, bumpT: 0, lightsK: 0, sirenT: 0, home: null, homeT: 0, radar: null, stop: null, call: null, calls: 0, cop: null, still: 1 };
let V = null, ui = null, traffic = null, extras = null, cop = null, arrow = null, walkUI = null, ward = null;
const on = () => S.plan.to === 11;
const driving = () => on() && settled() && !S.parkState;
const fadeEl = () => document.getElementById('cabFade');
const wrapA = a => ((a + Math.PI) % G + G) % G - Math.PI;
const center = () => ({ x: p.x, z: p.z + MZ });                    // the car's middle, in valley places
function press(id, v) { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) b.setAttribute('aria-pressed', String(v)); }

// ---------- the road the traffic drives: the valley's roads, one long route, in both directions ----------
const ROUTE = [[-38, 59.5], [16, 59.5], [16, -51], [52, -51]];
const RL = []; { let d = 0; RL.push(0); for (let i = 1; i < ROUTE.length; i++) { d += Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]); RL.push(d); } }
const LEN = RL[RL.length - 1];
// a spot d along the route, `side` to the right of the way the car is going (dir +1 or -1)
function onRoute(d, dir, side) {
  d = Math.max(0, Math.min(LEN, d)); let i = 1; while (i < RL.length - 1 && RL[i] < d) i++;
  const a = ROUTE[i - 1], b = ROUTE[i], u = (d - RL[i - 1]) / (RL[i] - RL[i - 1]), dx = (b[0] - a[0]) * dir, dz = (b[1] - a[1]) * dir, L = Math.hypot(dx, dz);
  const tx = dx / L, tz = dz / L;                                     // heading; right of the heading is (-tz, tx) when looking down
  return { x: a[0] + (b[0] - a[0]) * u - tz * side, z: a[1] + (b[1] - a[1]) * u + tx * side, yaw: Math.atan2(tx, tz) };
}

function build() {
  alone(() => {
    V = useValley(); ui = buildRaceControls(C, 'policec', 'Police car controls');
    const M = (c, r = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
    const g = new THREE.Group(); V.set.add(g); g.visible = false;
    // traffic: three cars, one of them in a bit of a hurry
    traffic = [['sedan', 0x3f6e9a, 42, 10, 1], ['suv', 0x5d8a43, 33, 70, -1], ['pickup', 0xc9903a, 30, 150, 1]].map(([kind, color, mph, d, dir], n) => {
      const car = makeCar(kind, color); car.scale.setScalar(1.35); g.add(car);
      return { car, n, mph, want: mph, d, dir, side: 1.1, v: mph / MPH, pull: 0, stopped: false, warned: false };
    });
    // speed limit signs, for the radar's math
    const sign = (x, z, ry) => { const s = new THREE.Group(); s.position.set(x, 0, z); s.rotation.y = ry; g.add(s); add(B(0.08, 1.6, 0.08), M(0x8a8f94, 0.4), 0, 0.8, 0, s); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), M(0xffffff, 0.8, { map: speedTex() })); f.position.set(0, 1.9, 0.05); s.add(f); };
    sign(18.6, 30, 0); sign(13.4, -10, Math.PI); sign(30, -48.4, -Math.PI / 2);
    // the police station, by the home pad: a little building with a flag
    const st = new THREE.Group(); st.position.set(-17, 0, -2); g.add(st);
    add(B(8, 3.6, 6), M(0xd9d2c3, 0.95), 0, 1.8, 0, st); add(B(8.4, 0.4, 6.4), M(0x2f4a6a, 0.7), 0, 3.7, 0, st);
    add(B(0.1, 2.2, 3.4), M(0x3d5568, 0.2), 4.02, 1.1, 0, st);
    const ss = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.8), M(0xffffff, 0.8, { map: signTex('POLICE', '#2f4a6a', '#f3efe6', 512, 96, 64) })); ss.position.set(4.06, 3.0, 0); ss.rotation.y = Math.PI / 2; st.add(ss);
    add(B(0.08, 5, 0.08), M(0x8a8f94, 0.4), 5.5, 2.5, 3.6, st); add(B(0.03, 0.7, 1.1), M(0x7a2430, 0.8), 5.5, 4.5, 3.05, st);
    // the radio calls: a mother duck and ducklings by the road, a kitten up a tree, a car with a flat tire
    const ducks = new THREE.Group(); g.add(ducks); ducks.visible = false;
    for (let i = 0; i < 5; i++) { const d = new THREE.Group(), body = M(i ? 0xe2c46a : 0x8a6a45); add(new THREE.SphereGeometry(0.3, 10, 8).scale(0.8, 0.6, 1.2), body, 0, 0.18, 0, d); add(new THREE.SphereGeometry(0.16, 8, 6), i ? body : M(0x2f5d4a), 0, 0.42, 0.26, d); add(B(0.1, 0.04, 0.14), M(0xe08a3a), 0, 0.4, 0.44, d); d.scale.setScalar(i ? 0.55 : 1); ducks.add(d); }
    const tree = new THREE.Group(); g.add(tree); add(new THREE.CylinderGeometry(0.25, 0.35, 3, 8), M(0x5a4636, 1), 0, 1.5, 0, tree); add(new THREE.SphereGeometry(1.8, 10, 8), M(0x5f7d45, 0.9), 0, 3.6, 0, tree); add(B(1.2, 0.12, 0.12), M(0x5a4636, 1), 0.7, 2.6, 0, tree);
    const kitten = new THREE.Group(); tree.add(kitten); kitten.position.set(1.0, 2.75, 0); add(new THREE.SphereGeometry(0.2, 10, 8).scale(1, 0.8, 1.3), M(0xd98a3a), 0, 0, 0, kitten); add(new THREE.SphereGeometry(0.14, 10, 8), M(0xd98a3a), 0, 0.12, 0.2, kitten);
    for (const x of [-0.07, 0.07]) add(new THREE.ConeGeometry(0.05, 0.1, 4), M(0xd98a3a), x, 0.26, 0.2, kitten);
    const girl = makePerson({ shirt: 0xd98bb0, pants: 0x3f6e9a, skin: 0x8c5a3c, hair: 0x1d1b19 }); girl.scale.setScalar(0.9); tree.add(girl); girl.position.set(-1.6, 0, 1.2);
    const flat = makeCar('sedan', 0x8a6a9a); flat.scale.setScalar(1.35); g.add(flat);
    const hazard = new THREE.MeshStandardMaterial({ color: 0x8a5a1a, emissive: 0xffa42a, emissiveIntensity: 0 });
    for (const x of [-0.7, 0.7]) for (const z of [-2.3, 2.3]) add(B(0.25, 0.15, 0.05), hazard, x, 0.75, z, flat);
    const cones = [0, 1].map(() => { const c = new THREE.Group(); add(new THREE.ConeGeometry(0.25, 0.7, 12), M(0xe8662a, 0.7), 0, 0.35, 0, c); add(new THREE.CylinderGeometry(0.17, 0.2, 0.08, 12), M(0xf3f1ea), 0, 0.32, 0, c); c.visible = false; g.add(c); return c; });
    // a lost puppy, and the boy it belongs to
    const pup = new THREE.Group(); g.add(pup); pup.visible = false; const fur = M(0xb08a5a, 0.9);
    add(B(0.4, 0.3, 0.7), fur, 0, 0.35, 0, pup); add(B(0.3, 0.28, 0.3), fur, 0, 0.6, 0.42, pup); add(B(0.1, 0.1, 0.12), M(0x2d2a26), 0, 0.58, 0.6, pup);
    for (const x of [-0.12, 0.12]) { add(B(0.08, 0.18, 0.06), M(0x6b4a2a), x, 0.74, 0.36, pup); for (const z of [-0.22, 0.22]) add(B(0.1, 0.22, 0.1), fur, x, 0.11, z, pup); }
    add(B(0.32, 0.06, 0.06), M(0x7a2430), 0, 0.5, 0.3, pup); add(new THREE.SphereGeometry(0.04, 8, 6), M(0xd8b04a, 0.3, { metalness: 0.7 }), 0, 0.45, 0.34, pup);   // the collar and its tag
    const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.35); pup.add(tail); add(B(0.06, 0.06, 0.3), fur, 0, 0.05, -0.12, tail);
    const boy = makePerson({ shirt: 0xc9903a, pants: 0x3f6e9a, skin: 0xd9a47a, hair: 0x6b4a2a }); boy.scale.setScalar(0.9); boy.visible = false; g.add(boy);
    extras = { g, ducks, tree, kitten, girl, flat, hazard, cones, pup, tail, boy };
    // the officer, for getting out of the car
    cop = makePerson({ shirt: 0x23324a, pants: 0x23324a, skin: 0xc98e64, hair: 0x2d2a26, hat: true }); cop.scale.setScalar(1.35); cop.visible = false; scene.add(cop);
    // the arrow that points to where dispatch sent him, floating over the car
    arrow = new THREE.Group(); scene.add(arrow); arrow.visible = false;
    const am = M(0x7a2430, 0.5, { emissive: 0x7a2430, emissiveIntensity: 0.3 });
    add(new THREE.ConeGeometry(0.4, 0.9, 12).rotateX(Math.PI / 2), am, 0, 0, 0.75, arrow); add(B(0.22, 0.12, 1.0), am, 0, 0, 0, arrow);
    own(() => buildHelp(g, M, B, add));
  });
  placeCalls();
}
// the sign: SPEED LIMIT 35, the way real ones look
function speedTex() {
  const c = document.createElement('canvas'); c.width = 192; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 192, 256); g.strokeStyle = '#1b1d1f'; g.lineWidth = 8; g.strokeRect(10, 10, 172, 236);
  g.fillStyle = '#1b1d1f'; g.textAlign = 'center'; g.font = '800 34px Karla, Arial, sans-serif'; g.fillText('SPEED', 96, 62); g.fillText('LIMIT', 96, 100); g.font = '800 104px Karla, Arial, sans-serif'; g.fillText(String(LIMIT), 96, 200);
  return new THREE.CanvasTexture(c);
}
// ---------- the radio calls ----------
const CALLS = [
  { id: 'ducks', at: [16, -4], say: 'Dispatch to Car 7: a mother duck and her ducklings want to cross the main road. Can you help? The officer answers: 10-4! That means message received' },
  { id: 'kitten', at: [38, -24], say: 'Dispatch to Car 7: a kitten is stuck up a tree near the lake, and a girl is waiting below. 10-4, on the way!' },
  { id: 'flat', at: [19.5, 34], say: 'Dispatch to Car 7: a car has a flat tire on the main road, north of home. 10-4, on the way!' },
  { id: 'puppy', at: [-8, 48], say: 'Dispatch to Car 7: a lost puppy is wandering near the hospital. Its family must be worried. 10-4, on the way!' },
];
// Jasper's idea: "I'm going to be able to choose the problem that I have to fix". Radio call opens dispatch's list of
// calls, each with how far away it is, and he picks the one to take.
const PICK = { ducks: 'Ducks want to cross the road', kitten: 'A kitten is stuck up a tree', flat: 'A car has a flat tire', puppy: 'A lost puppy needs its family' };
// Jasper's change: "I'm going to tipe the problem". Under the list he can type a problem of his own. Dispatch listens the
// way a real call taker does, for two things: what the problem is, and where (hear.js). A problem that sounds like one
// of the four goes to that call. Anything else is a new call: if he didn't say where, dispatch asks, with the places
// of the valley to pick from. What he types stays on the page: it's never kept or sent anywhere.
const PLACES = {
  road: { at: [19.5, 14], name: 'On the main road', where: 'on the main road' },
  lake: { at: [36, -26], name: 'By the lake', where: 'by the lake' },
  hospital: { at: [-8, 48], name: 'By the hospital', where: 'by the hospital' },
  hotel: { at: [21, -55], name: 'At the hotel', where: 'at the hotel' },
  mountain: { at: [39, 27], name: 'At the mountain', where: 'at the bottom of the mountain' },
};
let card = null, typed = null;
function pickCall() {
  if (!card) {
    card = document.createElement('div'); card.id = 'callCard'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Choose a call');
    card.innerHTML = '<p class="ideas-title">Dispatch to Car 7</p><p class="bc-q"></p><div class="call-list"></div><div class="call-type"><input class="ideas-text call-text" maxlength="60" autocomplete="off" enterkeyhint="send" aria-label="Type a problem" placeholder="Or type a problem"><button type="button" class="call-send">Send</button></div><div class="ideas-actions place-acts"><button type="button" class="bc-no">Not now</button></div>';
    document.body.append(card);
    const input = card.querySelector('.call-text');
    card.querySelector('.bc-no').addEventListener('click', closePick);
    card.querySelector('.call-send').addEventListener('click', () => sendTyped(input));
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); sendTyped(input); } if (e.key === 'Escape') closePick(); e.stopPropagation(); });
    card.addEventListener('click', e => {
      const b = e.target.closest('[data-call], [data-place]'); if (!b) return;
      closePick();
      if (b.dataset.call) startCall(b.dataset.call); else startTyped(typed, b.dataset.place);
    });
  }
  typed = null; card.querySelector('.call-text').value = ''; card.querySelector('.call-type').hidden = false;
  card.querySelector('.bc-q').textContent = 'Which problem will you fix?';
  const list = card.querySelector('.call-list'); list.textContent = '';
  for (const c of CALLS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.call = c.id; b.className = 'call-pick'; b.textContent = `${PICK[c.id]}: ${distTo(c)} steps away`; list.append(b); }
  card.hidden = false; sfx.quindar();
}
function sendTyped(input) {
  const h = hear(input.value); if (!h.said) { input.focus(); return; }
  input.blur(); typed = h; h.said = booked(h.said);        // dispatch says it back the way books spell it (learn/spell.js)
  if (h.call) { closePick(); startCall(h.call, h.said); return; }
  if (h.place) { closePick(); startTyped(h, h.place); return; }
  // like a real dispatcher: and where is it?
  card.querySelector('.bc-q').textContent = `"${h.said}". Where is it?`; card.querySelector('.call-type').hidden = true;
  const list = card.querySelector('.call-list'); list.textContent = '';
  for (const [id, pl] of Object.entries(PLACES)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.place = id; b.className = 'call-pick'; b.textContent = `${pl.name}: ${distTo(pl)} steps away`; list.append(b); }
  sfx.click();
}
const closePick = () => { if (card) { card.hidden = true; card.querySelector('.call-text').blur(); } };
// what the officer does, by the kind of problem; nobody is ever in trouble or hurt for long
const HELP = {
  fire: 'The officer radios the fire department: the fire truck is on the way! Everyone stays back, safe',
  hurt: 'The officer radios for an ambulance. It\'s on the way from Jasper Hospital!',
  stuck: 'Push together: one, two, three... unstuck!',
  took: 'The officer talks with the one who took it. They give it back and say sorry',
  crash: 'Nobody is hurt. The officer puts out cones and helps move the cars off the road',
  noise: 'The officer asks them to please be a little quieter. Ahh, nice and quiet',
  lost: 'They look together, high and low... there it is! Found it!',
  help: 'The officer thinks it through and helps fix it, one step at a time',
};
// the person who called, waiting and waving; built the first time, with its own numbers so no other picture changes
let cseed = 0x5c4117;
const crnd = () => { cseed = (cseed + 0x6D2B79F5) | 0; let x = Math.imul(cseed ^ (cseed >>> 15), 1 | cseed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
function own(fn) { const keep = Math.random; Math.random = crnd; try { return fn(); } finally { Math.random = keep; } }
function caller() {
  if (!extras.caller) own(() => { const c = makePerson({ shirt: 0x5d8a43, pants: 0x4a4038, skin: 0xb07a52, hair: 0x2d2a26 }); c.visible = false; extras.g.add(c); extras.caller = c; });
  return extras.caller;
}
function startTyped(h, where) {
  const pl = PLACES[where] || PLACES.road; p.calls++;
  p.call = { id: 'typed', at: pl.at, said: h.said, kind: h.kind || 'help', t: 0, phase: 'go' };
  sfx.quindar(); say(`Dispatch heard: "${h.said}", ${pl.where}. The officer answers: 10-4, on the way!`, 7);
  extras.ducks.visible = extras.flat.visible = extras.pup.visible = extras.boy.visible = false; for (const k of extras.cones) k.visible = false;
  const c = caller(); c.visible = true; c.position.set(pl.at[0], hillAt(pl.at[0], pl.at[1]), pl.at[1]);
  const f = helpers.blaze; f.visible = p.call.kind === 'fire'; f.scale.setScalar(1); f.position.set(pl.at[0] + 3.2, hillAt(pl.at[0] + 3.2, pl.at[1] - 2.4), pl.at[1] - 2.4);
}
function placeCalls() {
  const { ducks, tree, flat, pup, boy } = extras;
  pup.position.set(CALLS[3].at[0] - 1.5, 0, CALLS[3].at[1] + 1.5); boy.position.set(CALLS[3].at[0] - 9, 0, CALLS[3].at[1] + 9);
  tree.position.set(CALLS[1].at[0] + 2.5, 0, CALLS[1].at[1] - 2.5);
  flat.position.set(CALLS[2].at[0], 0, CALLS[2].at[1]); flat.rotation.y = Math.PI;
  ducks.position.set(12.2, 0, CALLS[0].at[1]);
}
function startCall(id, said) {
  const c = CALLS.find(k => k.id === id) || CALLS[p.calls % CALLS.length]; p.calls++;
  p.call = { ...c, t: 0, phase: 'go' }; sfx.quindar(); say(said ? `Dispatch heard: "${said}". ${c.say}` : c.say, 7);
  if (extras.caller) extras.caller.visible = false;
  const { ducks, flat, cones, kitten, hazard } = extras;
  ducks.visible = c.id === 'ducks'; ducks.position.x = 12.2; ducks.children.forEach((d, i) => { d.position.set(0, 0, -i * 0.7); d.rotation.y = Math.PI / 2; });
  kitten.position.set(1.0, 2.75, 0); kitten.visible = true;
  flat.visible = c.id === 'flat'; flat.rotation.z = c.id === 'flat' ? 0.05 : 0; for (const k of cones) k.visible = false; hazard.emissiveIntensity = 0;
  extras.pup.visible = c.id === 'puppy'; extras.boy.visible = false; placeCalls();
}
// how far there is still to go, in steps (a step is about a meter)
const distTo = c => Math.round(Math.hypot(c.at[0] - center().x, c.at[1] - center().z));
function runCall(dt) {
  const c = p.call; if (!c) return;
  const t0 = c.t; c.t += dt; const at = x => t0 < x && c.t >= x;
  const here = distTo(c) < (c.id === 'ducks' ? 10 : 8) && Math.abs(p.v) < 0.6;
  if (c.phase === 'go' && here && !p.stop) { c.phase = 'help'; c.t = 0; sfx.latch(); }
  const { ducks, kitten, girl, flat, cones, hazard } = extras;
  if (c.id === 'flat') hazard.emissiveIntensity = c.phase !== 'done' && Math.floor(p.t * 2.5) % 2 ? 1.6 : 0.05;
  if (c.id === 'typed') { waveCaller(c); if (helpers && helpers.blaze.visible) helpers.flames.forEach((fl, i) => { fl.scale.y = 0.8 + Math.sin(p.t * 17 + i * 2) * 0.2; }); }
  if (c.phase !== 'help') return;
  if (c.id === 'ducks') {
    // the cars stop (runTraffic watches for this), and the ducks waddle across in a line
    copOut(c.t, { x: 17.6, z: CALLS[0].at[1] - 2.2 });
    const u = c01((c.t - 1.0) / 6); ducks.position.x = 12.2 + 7.6 * u; ducks.children.forEach((d, i) => { d.position.y = Math.abs(Math.sin(p.t * 9 + i)) * 0.06; });
    if (at(1.0)) say('The officer holds up a hand: stop! The cars wait, and the ducks waddle across in a line', 6);
    if (c.t > 7.5) { ducks.visible = false; done('All across! Real police stop traffic for ducks too. Tap Radio for the next call'); }
  }
  if (c.id === 'kitten') {
    copOut(c.t, { x: extras.tree.position.x - 0.6, z: extras.tree.position.z + 0.6 });
    if (c.t > 3.2 && c.t < 4.4) { const u = (c.t - 3.2) / 1.2; kitten.position.set(1.0 - 1.4 * u, 2.75 - 1.4 * u - Math.sin(u * Math.PI) * -0.4, 0.4 * u); }
    if (at(3.2)) say('The officer reaches up, and the kitten jumps down into safe hands', 4);
    if (c.t > 4.4 && c.t < 6.2) { const u = (c.t - 4.4) / 1.8; kitten.position.set(-0.4 - 1.0 * u, 1.35 - 0.5 * u, 0.4 + 0.6 * u); }
    if (at(6.2)) { kitten.visible = false; sfx.ding(); say('The girl hugs her kitten. Thank you, officer!', 4); }
    girl.userData.arms[1].rotation.x = c.t > 6.2 ? -2.6 + Math.sin(p.t * 7) * 0.3 : -0.5;
    if (c.t > 8.5) done('Kitten safe! Tap Radio for the next call');
  }
  if (c.id === 'puppy') {
    const { pup, tail, boy } = extras; copOut(c.t, { x: pup.position.x + 0.9, z: pup.position.z - 0.9 });
    tail.rotation.y = Math.sin(p.t * 14) * 0.6;
    if (at(2.6)) say('The officer kneels down and reads the tag on the collar: it has the family\'s phone number. A quick call...', 5);
    if (at(5.0)) { boy.visible = true; sfx.ding(); say('Here comes the boy, running! The puppy wags and wags. Hooray!', 4); }
    if (c.t > 5.0) { const u = c01((c.t - 5.0) / 2.2); boy.position.set(CALLS[3].at[0] - 9 + 7 * u, 0, CALLS[3].at[1] + 9 - 7 * u); boy.rotation.y = Math.PI * 0.75; walkPose(boy, p.t * 10, u < 1 ? 1 : 0); if (u >= 1) boy.userData.arms[0].rotation.x = boy.userData.arms[1].rotation.x = -1.2; }
    if (c.t > 9) { pup.visible = false; boy.visible = false; done('The puppy is home with its family. Tap Radio call for another problem'); }
  }
  if (c.id === 'typed') {
    const who = extras.caller; copOut(c.t, { x: who.position.x + Math.sin(who.rotation.y) * 1.3, z: who.position.z + Math.cos(who.rotation.y) * 1.3 });
    if (at(2.6)) say(`The officer listens and writes it in a notebook: "${c.said}"`, 5);
    const sends = c.kind === 'hurt' || c.kind === 'fire';
    if (at(5.2)) { say(HELP[c.kind] || HELP.help, 6); if (c.kind === 'crash') cones.forEach((k, i) => { k.visible = true; k.position.set(who.position.x + 2 + i * 1.2, 0, who.position.z + 2 + i * 1.2); }); if (sends) sendHelp(c); }
    if (!sends && c.t > 10) done('Problem fixed! Thank you, officer! Tap Radio call for another problem');
  }
  if (c.id === 'flat') {
    copOut(c.t, { x: flat.position.x - 1.8, z: flat.position.z + 3.4 });
    if (at(2.6)) { cones.forEach((k, i) => { k.visible = true; k.position.set(flat.position.x - 0.3 + i * 0.6, 0, flat.position.z + 5.5 + i * 1.6); }); sfx.click(); say('Cones go out behind the car, so other drivers know to go around. Its blinking lights mean: I\'m stopped, be careful', 6); }
    if (c.t > 4 && c.t < 6.5) flat.rotation.z = 0.05 * (1 - (c.t - 4) / 2.5);
    if (at(4.5)) say('The officer helps put on the spare tire. Ka-chunk!', 3);
    if (c.t > 8.5) done('Fixed! The car drives off safely. Tap Radio for the next call');
  }
}
// ---------- help that comes: the ambulance and the fire truck ----------
// Jasper noticed that dispatch said an ambulance would come, and then it didn't. Now it really comes: the ambulance
// waits by Jasper Hospital's front doors and the fire truck at the fire station next to the police station, and when
// the officer radios for one it drives out along the valley's roads, lights flashing and siren on, parks on the far side
// of the caller, and its crew gets out to help. Then it drives back and parks where it started. The steps it still has
// to go are in the caption, like the police car's own.
const FIRE = { x: -17, z: -13, w: 10, d: 8 };            // the fire station
const PARK = { amb: { x: 11, z: 51, yaw: Math.PI }, truck: { x: -10, z: -13, yaw: Math.PI / 2 } };
let helpers = null;
function buildHelp(g, M, B, add) {
  // the fire station: a wide garage door for the truck, the name over it, and a little tower where hoses hang to dry
  const fs = new THREE.Group(); fs.position.set(FIRE.x, 0, FIRE.z); g.add(fs);
  add(B(FIRE.w, 4.2, FIRE.d), M(0xa8503e, 0.95), 0, 2.1, 0, fs); add(B(FIRE.w + 0.4, 0.4, FIRE.d + 0.4), M(0x4a4038, 0.8), 0, 4.3, 0, fs);
  add(B(0.1, 3.1, 4.2), M(0xe9e4d8, 0.6), FIRE.w / 2 + 0.02, 1.55, 0, fs);
  for (let k = 0; k < 5; k++) add(B(0.12, 0.06, 4.2), M(0xbdb6a6, 0.6), FIRE.w / 2 + 0.06, 0.4 + k * 0.6, 0, fs);
  const fsg = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.8), M(0xffffff, 0.8, { map: signTex('FIRE STATION', '#7a2430', '#f3efe6', 768, 96, 64) })); fsg.position.set(FIRE.w / 2 + 0.06, 3.55, 0); fsg.rotation.y = Math.PI / 2; fs.add(fsg);
  add(B(2, 7.5, 2), M(0xa8503e, 0.95), -FIRE.w / 2 + 1.2, 3.75, -FIRE.d / 2 + 1.2, fs);
  // the fire truck: a red cab and body, a ladder on top, hose and a light bar, FIRE on its sides
  const truck = new THREE.Group(); g.add(truck); const red = M(0xb3312b, 0.5), white = M(0xf3f1ea), dark = M(0x22262a, 0.8), chrome = M(0xc9ccce, 0.3, { metalness: 0.6 });
  add(B(2.2, 2.0, 1.9), red, 0, 1.4, 2.4, truck); add(B(2.0, 0.7, 0.06), M(0x3d5568, 0.2), 0, 1.85, 3.36, truck);
  add(B(2.2, 1.5, 4.4), red, 0, 1.15, -0.8, truck); add(B(2.22, 0.18, 6.3), white, 0, 1.0, 0.15, truck); add(B(2.3, 0.2, 0.3), chrome, 0, 0.55, 3.4, truck);
  for (const x of [-0.55, 0.55]) add(B(0.08, 0.08, 5.2), chrome, x, 2.05, -0.4, truck);
  for (let k = 0; k < 11; k++) add(B(1.1, 0.05, 0.06), chrome, 0, 2.05, -2.9 + k * 0.5, truck);
  add(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 14).rotateZ(Math.PI / 2), M(0xd8b04a, 0.5), 0, 1.5, -2.6, truck);
  for (const [x, z] of [[1.05, 2.3], [-1.05, 2.3], [1.05, -1.6], [-1.05, -1.6], [1.05, -2.6], [-1.05, -2.6]]) add(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 16).rotateZ(Math.PI / 2), dark, x, 0.45, z, truck);
  const tl = [M(0xb3312b, 0.4, { emissive: 0xff2a1a, emissiveIntensity: 0 }), M(0xf3f1ea, 0.4, { emissive: 0xffffff, emissiveIntensity: 0 })];
  for (const [k, x] of [[0, -0.6], [1, 0], [0, 0.6]]) add(B(0.5, 0.16, 0.3), tl[k], x, 2.5, 2.9, truck);
  for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), M(0xffffff, 0.8, { map: signTex('FIRE', '#b3312b', '#f3efe6', 256, 96, 64) })); w.position.set(sd * 1.115, 1.55, -0.8); w.rotation.y = sd * Math.PI / 2; truck.add(w); }
  truck.scale.setScalar(1.1);
  const firefighters = [0, 1].map(n => { const f = makePerson({ shirt: 0xc9a23a, pants: 0x3a3630, skin: n ? 0x8c5a3c : 0xd9a47a, hair: 0x2d2a26 }); f.scale.setScalar(1.35); f.visible = false; g.add(f); return f; });
  // the ambulance from the race track, and its paramedics
  const a = buildAmbulance(); g.add(a.g); a.g.visible = true; for (const m of a.crew) g.add(m);
  // a small fire, for a fire call, and the water from the hose
  const blaze = new THREE.Group(); g.add(blaze); blaze.visible = false; const fireBox = new THREE.Group(); blaze.add(fireBox); fireBox.scale.setScalar(1.8);
  for (let k = 0; k < 5; k++) { const a2 = k * 1.26; add(B(0.9, 0.14, 0.14), M(0x5a4636, 1), Math.cos(a2) * 0.2, 0.1, Math.sin(a2) * 0.2, fireBox).rotation.y = a2; }
  const flames = [[0, 1.1, 0.5, 0xff8a2a], [0.22, 0.8, 0.32, 0xffc24a], [-0.2, 0.75, 0.3, 0xffc24a]].map(([x, h, r, c]) => add(new THREE.ConeGeometry(r, h, 10), M(c, 0.6, { emissive: c, emissiveIntensity: 0.9 }), x, h / 2 + 0.15, 0, fireBox));
  const water = Array.from({ length: 24 }, () => { const d = add(new THREE.SphereGeometry(0.2, 8, 6), M(0x6fa8d8, 0.3, { transparent: true, opacity: 0.85 }), 0, 0, 0, g); d.visible = false; return d; });
  const steam = Array.from({ length: 6 }, () => { const d = add(new THREE.SphereGeometry(0.35, 8, 6), M(0xf3f1ea, 1, { transparent: true, opacity: 0.6 }), 0, 0, 0, g); d.visible = false; return d; });
  helpers = { amb: { g: a.g, lights: a.lights, crew: a.crew, park: PARK.amb, name: 'ambulance' }, truck: { g: truck, lights: tl, crew: firefighters, park: PARK.truck, name: 'fire truck' }, blaze, flames, water, steam };
  parkHelpers();
}
function setAt(o, x, z, yaw) { o.position.set(x, hillAt(x, z), z); o.rotation.y = yaw; }
function parkHelpers() {
  if (!helpers) return;
  for (const k of ['amb', 'truck']) { const h = helpers[k]; setAt(h.g, h.park.x, h.park.z, h.park.yaw); for (const m of h.lights) m.emissiveIntensity = 0; for (const c of h.crew) c.visible = false; }
  helpers.blaze.visible = false; for (const d of helpers.water) d.visible = false; for (const d of helpers.steam) d.visible = false;
}
// out to the road, along it, and off it to the stop
function roadPath(from, to) {
  const a = nearRoad(from.x, from.z).d, b = nearRoad(to.x, to.z).d, dir = b >= a ? 1 : -1, pts = [{ x: from.x, z: from.z }];
  for (let d = a; dir > 0 ? d < b : d > b; d += dir * 2) pts.push(onRoute(d, dir, 1.1));
  pts.push(onRoute(b, dir, 1.1), { x: to.x, z: to.z });
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, L, len: L[L.length - 1] };
}
function alongPath(P, s) {
  s = Math.max(0, Math.min(P.len, s)); let i = 1; while (i < P.L.length - 1 && P.L[i] < s) i++;
  const a = P.pts[i - 1], b = P.pts[i], u = (s - P.L[i - 1]) / Math.max(1e-6, P.L[i] - P.L[i - 1]);
  return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
}
function sendHelp(c) {
  const who = extras.caller.position, car = center(), kind = c.kind === 'fire' ? 'truck' : 'amb', h = helpers[kind];
  let ux = who.x - car.x, uz = who.z - car.z; const n = Math.hypot(ux, uz) || 1; ux /= n; uz /= n;      // park on the far side of the caller
  const stop = c.kind === 'fire' ? { x: who.x + ux * 4 - uz * 3, z: who.z + uz * 4 + ux * 3 } : { x: who.x + ux * 4.5, z: who.z + uz * 4.5 };
  p.help = { kind, h, P: roadPath(h.park, stop), s: 0, yaw: h.park.yaw, phase: 'come', t: 0 };
  sfx.siren();
}
const SPEED = 12;
function runHelp(dt) {
  const H = p.help; if (!H || !helpers) return;
  const { h, P } = H, c = p.call; H.t += dt;
  const flash = Math.floor(p.t * 5) % 2; h.lights[0].emissiveIntensity = H.phase !== 'home' ? (flash ? 2 : 0.1) : 0; h.lights[1].emissiveIntensity = H.phase !== 'home' ? (flash ? 0.1 : 2) : 0;
  const drive = dir => { const left = dir > 0 ? P.len - H.s : H.s; H.s += dir * dt * Math.min(SPEED, 2 + left * 0.9); const q = alongPath(P, H.s); H.yaw += wrapA((dir > 0 ? q.yaw : q.yaw + Math.PI) - H.yaw) * Math.min(1, dt * 6); setAt(h.g, q.x, q.z, H.yaw); return left; };
  const walk = (m, from, to, u, face) => { m.visible = true; m.position.set(from.x + (to.x - from.x) * u, hillAt(to.x, to.z), from.z + (to.z - from.z) * u); m.rotation.y = face; walkPose(m, p.t * 9, u > 0 && u < 1 ? 1 : 0); };
  if (H.phase === 'come') { if (drive(1) < 0.15) { H.phase = 'work'; H.t = 0; sfx.latch(); say(H.kind === 'amb' ? 'The ambulance is here! Out come the paramedics' : 'The fire truck is here! Out come the firefighters with the hose', 4); } return; }
  const who = extras.caller.position, back = { x: h.g.position.x - Math.sin(H.yaw) * 2.6, z: h.g.position.z - Math.cos(H.yaw) * 2.6 };
  if (H.phase === 'work') {
    const t = H.t, goOut = c01((t - 0.5) / 1.6), goBack = c01((t - 7.4) / 1.6);
    h.crew.forEach((m, i) => {
      const spot = H.kind === 'amb' ? { x: who.x + (i ? 0.9 : -0.9) + Math.sin(H.yaw) * 0.9, z: who.z + Math.cos(H.yaw) * 0.9 } : { x: back.x + (i ? 1.2 : -1.2) * Math.cos(H.yaw), z: back.z - (i ? 1.2 : -1.2) * Math.sin(H.yaw) };
      const f = helpers.blaze.position, face = H.kind === 'amb' ? Math.atan2(who.x - spot.x, who.z - spot.z) : Math.atan2(f.x - spot.x, f.z - spot.z);
      if (t < 7.4) walk(m, back, spot, goOut, goOut < 1 ? Math.atan2(spot.x - back.x, spot.z - back.z) : face); else walk(m, spot, back, goBack, Math.atan2(back.x - spot.x, back.z - spot.z));
      if (H.kind === 'truck' && goOut >= 1 && t < 7.4) m.userData.arms[1].rotation.x = -1.4;
      if (t > 9.2) m.visible = false;
    });
    if (H.kind === 'amb') {
      if (t > 2.2 && t - dt <= 2.2) say('The paramedics check: arms, legs, all OK. A bandage on the scrape, and a sticker. They will be OK!', 5);
    } else {
      // the water arcs from the hose onto the fire, the flames get smaller, and steam rises
      const f = helpers.blaze, spraying = t > 2.2 && t < 6.8, from = h.crew[0].position, to = f.position;
      helpers.water.forEach((d, k) => { d.visible = spraying; if (!spraying) return; const u = ((k / 24) + p.t * 1.6) % 1; d.position.set(from.x + (to.x - from.x) * u, 1.3 + Math.sin(u * Math.PI) * 1.6 - 0.9 * u, from.z + (to.z - from.z) * u); });
      if (t > 2.2 && t - dt <= 2.2) say('Whoosh! Water puts the fire out. It cools the fire down, and steam goes up', 5);
      const k = 1 - c01((t - 2.6) / 3.6); f.scale.set(1, Math.max(0.02, k), 1); f.visible = k > 0.02;
      helpers.flames.forEach((fl, i) => { fl.scale.y = 0.8 + Math.sin(p.t * 17 + i * 2) * 0.2; });
      helpers.steam.forEach((d, i) => { const u = ((p.t * 0.5 + i / 6) % 1); d.visible = t > 3 && t < 9; d.position.set(to.x + Math.sin(i * 2.1) * 0.5, 0.6 + u * 3.5, to.z + Math.cos(i * 2.1) * 0.5); d.scale.setScalar(0.6 + u); d.material.opacity = 0.6 * (1 - u); });
      if (t > 6.8 && t - dt <= 6.8) say('The fire is out! Everyone stayed back, safe', 4);
    }
    if (t > 9.4) { H.phase = 'leave'; done(H.kind === 'amb' ? 'All better! The ambulance heads back to Jasper Hospital. Tap Radio call for another problem' : 'Fire out! The fire truck heads back to the fire station. Tap Radio call for another problem'); }
    return;
  }
  if (H.phase === 'leave' && drive(-1) < 0.15) { p.help = null; parkHelpers(); }
}
// the caller waves the car over, turns to talk with the officer, and cheers when it's fixed
function waveCaller(c) {
  const who = extras.caller; if (!who || !who.visible) return;
  const car = center(); who.rotation.y = Math.atan2(car.x - who.position.x, car.z - who.position.z);
  const [l, r] = who.userData.arms, fixed = c.phase === 'done' && c.t < 14, talk = c.phase === 'help' || c.phase === 'done';
  r.rotation.x = fixed ? -2.7 + Math.sin(p.t * 8) * 0.25 : talk ? -0.3 : -2.6 + Math.sin(p.t * 9) * 0.45;
  l.rotation.x = fixed ? -2.7 - Math.sin(p.t * 8) * 0.25 : 0;
}
function done(line) { p.call.phase = 'done'; say(line, 5); sfx.ding(); extras.flat.visible = false; for (const k of extras.cones) k.visible = false; if (p.cop) p.cop.back = true; }
// the officer gets out, walks over, and later comes back and gets in
function copOut(t, spot) { if (!p.cop) p.cop = { t: 0, spot, back: false }; else p.cop.spot = spot; }
function runCop(dt) {
  const o = p.cop; if (!o) { cop.visible = false; return; }
  o.t += dt; const c = center(), door = { x: c.x + Math.cos(p.yaw) * 1.8, z: c.z - Math.sin(p.yaw) * 1.8 };
  const goTo = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u });
  let at, walk = false, face = 0;
  if (o.via) {                                      // around the car first (going in the hospital from the far side)
    const pts = o.back ? [o.spot, ...o.via.slice().reverse(), door] : [door, ...o.via, o.spot], len = [];
    let L = 0; for (let i = 1; i < pts.length; i++) { len.push(Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)); L += len[i - 1]; }
    const tt = o.back ? (o.bt = (o.bt || 0) + dt) : o.t - 0.6, d = c01(tt * 2.2 / L) * L;
    let k = 0, rest = d; while (k < len.length - 1 && rest > len[k]) { rest -= len[k]; k++; }
    const a = pts[k], b = pts[k + 1]; at = goTo(a, b, len[k] ? Math.min(1, rest / len[k]) : 1); walk = d > 0 && d < L; face = Math.atan2(b.x - a.x, b.z - a.z);
    if (!o.back && o.t > 0.4) cop.visible = true;
    o.arrived = d >= L; if (o.back && o.arrived) { p.cop = null; cop.visible = false; return; }
  } else if (!o.back) { const u = c01((o.t - 0.6) / 1.8); at = goTo(door, o.spot, u); walk = u > 0 && u < 1; face = Math.atan2(o.spot.x - door.x, o.spot.z - door.z); if (o.t > 0.4) cop.visible = true; }
  else { o.bt = (o.bt || 0) + dt; const u = c01(o.bt / 1.8); at = goTo(o.spot, door, u); walk = u < 1; face = Math.atan2(door.x - o.spot.x, door.z - o.spot.z); if (o.bt > 2.0) { p.cop = null; cop.visible = false; return; } }
  cop.position.set(at.x - p.x, hillAt(at.x, at.z), at.z - p.z); cop.rotation.y = face; walkPose(cop, p.t * 9, walk ? 1 : 0);
  cop.userData.arms[1].rotation.x = !walk && !o.back && p.call && p.call.id === 'ducks' ? -2.8 : cop.userData.arms[1].rotation.x;
}
// ---------- traffic ----------
function runTraffic(dt) {
  const c = center(), siren = S.on.siren && p.lightsK > 0.5;
  for (const t of traffic) {
    if (t.car.parent && !t.car.parent.visible) continue;
    const q = onRoute(t.d, t.dir, t.side), near = Math.hypot(q.x - c.x, q.z - c.z);
    // a siren close by: pull over to the right and stop. Ducks crossing: stop and wait. Pulled over: stay stopped.
    const ducks = p.call && p.call.id === 'ducks' && p.call.phase === 'help' && Math.hypot(q.x - 16, q.z - CALLS[0].at[1]) < 22;
    const pulled = p.stop && p.stop.car === t;
    const yieldK = (siren && near < 32) || pulled ? 1 : 0;
    t.pull += (yieldK - t.pull) * Math.min(1, dt * 1.5);
    const want = (yieldK || ducks) ? 0 : t.want / MPH;
    t.v += Math.max(-7 * dt, Math.min(3 * dt, want - t.v));
    t.d += t.v * dt * t.dir; t.side = 1.1 + 1.6 * t.pull;
    if (t.d > LEN) { t.d = LEN; t.dir = -1; } if (t.d < 0) { t.d = 0; t.dir = 1; }      // the ends of the road: turn around
    const r = onRoute(t.d, t.dir, t.side); t.car.position.set(r.x, hillAt(r.x, r.z), r.z); t.car.rotation.y = r.yaw;
  }
}
// the radar: point the car at another car and press. It finds the closest car in front.
function radar() {
  const c = center(), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  let best = null, bd = 60;
  for (const t of traffic) { const dx = t.car.position.x - c.x, dz = t.car.position.z - c.z, d = Math.hypot(dx, dz), cos = (dx * fx + dz * fz) / (d || 1); if (cos > 0.82 && d < bd) { bd = d; best = t; } }
  sfx.beep(true);
  if (!best) { p.radar = null; say('Beep! The radar didn\'t hear an echo. Point the car down the road at another car, then try again', 5); return; }
  const mph = Math.round(best.v * MPH);
  p.radar = best;
  if (mph > LIMIT) say(`Radar: ${mph} miles an hour. The sign says ${LIMIT}. That's ${mph - LIMIT} too fast! Tap Pull over`, 7);
  else if (mph === 0) say('Radar: 0. That car is stopped', 3);
  else say(`Radar: ${mph} miles an hour. The sign says ${LIMIT}. That's under the limit. Good driving!`, 5);
}
function pullOver() {
  const t = p.radar; if (!t || p.stop) return;
  p.stop = { car: t, t: 0, phase: 'stopping' }; S.on.plights = true; press('plights', true); sfx.siren();
  say('Lights on! The driver sees them, pulls over to the right side of the road, and stops. Now drive up behind it', 6);
}
function runStop(dt) {
  const s = p.stop; if (!s) return;
  s.t += dt; const t0 = s.t - dt, at = x => t0 < x && s.t >= x;
  const car = s.car.car.position, c = center(), near = Math.hypot(car.x - c.x, car.z - c.z);
  if (s.phase === 'stopping' && near < 11 && Math.abs(p.v) < 0.6 && s.car.v < 0.3) { s.phase = 'talk'; s.t = 0; p.cop = { t: 0, spot: { x: car.x + Math.cos(s.car.car.rotation.y) * 1.6, z: car.z - Math.sin(s.car.car.rotation.y) * 1.6 }, back: false }; }
  if (s.phase === 'talk') {
    const mph = s.car.want;
    if (at(2.6)) say(mph > LIMIT ? `Hello! You were going ${mph}, and the limit here is ${LIMIT}. That's ${mph - LIMIT} too fast. Please slow down: it keeps everyone safe. This is just a warning` : 'Hello! Just checking you\'re OK. Drive safely!', 8);
    if (at(9)) { p.cop.back = true; say('The driver says: thank you, officer! I\'ll slow down', 4); }
    if (s.t > 11.5) { s.car.want = Math.min(s.car.want, LIMIT); s.car.warned = true; p.stop = null; p.radar = null; S.on.plights = false; press('plights', false); }
  }
}

// trees standing on the roads sink out of the way while the police car is out, and come back afterwards (like the race
// track's); the traffic drives these roads, so nothing should be standing on them
let sunk = null;
function roadDist(x, z) { let best = 1e9; for (let i = 1; i < ROUTE.length; i++) { const [ax, az] = ROUTE[i - 1], [bx, bz] = ROUTE[i], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); best = Math.min(best, Math.hypot(ax + dx * u - x, az + dz * u - z)); } return best; }
// the fire station and where the ambulance and fire truck park (and the way out to the road) need room too
const clearSpot = (x, z) => (Math.abs(x - FIRE.x) < FIRE.w / 2 + 3 && Math.abs(z - FIRE.z) < FIRE.d / 2 + 3) || (x > FIRE.x && x < 16 && Math.abs(z - FIRE.z) < 3.5) || Math.hypot(x - PARK.amb.x, z - PARK.amb.z) < 4;
function sinkRoadTrees(k) {
  if (k > 0 && !sunk) sunk = scrollers.filter(q => q.obj.type === 'Group' && (roadDist(q.obj.position.x, q.obj.position.z) < 4.6 || clearSpot(q.obj.position.x, q.obj.position.z))).map(q => ({ o: q.obj, y: q.obj.position.y }));
  if (sunk) { for (const q of sunk) { q.o.position.y = q.y - 24 * sm(k); q.o.visible = k < 0.99; q.o.userData.down = k > 0.5; } if (k === 0) { for (const q of sunk) q.o.userData.down = false; sunk = null; } }
}
// ---------- driving ----------
function blocked(x, z) {
  if (Math.hypot(x, z) > EDGE - 6) return 'edge';
  const g = groundAt(V, x, z);
  if (g.kind === 'water') return g.place === 'creek' ? 'creek' : 'lake';
  if (g.place === 'hospital' || g.place === 'hotel' || g.place === 'mountain') return 'building';
  if (g.kind === 'trees') return 'trees';
  if (Math.abs(x + 17) < 4.4 && Math.abs(z + 2) < 3.4) return 'building';
  if (Math.abs(x - FIRE.x) < FIRE.w / 2 + 0.4 && Math.abs(z - FIRE.z) < FIRE.d / 2 + 0.4) return 'building';
  return null;
}
const BUMP = { edge: 'That\'s the edge of the valley. Turn around', lake: 'Water! Police cars can\'t swim. Back up and go around', creek: 'The creek is too deep. Find a bridge', building: 'Bump! Back up and go around', trees: 'Trees in the way. Back up and go around', steep: 'Too steep for a car' };
function drive(dt) {
  if (p.auto && C.touched) { p.auto = null; S.on.auto = false; press('auto', false); say('You took over. Autopilot off', 2.5); }
  const A = p.auto ? autoDrive() : null, go = A ? !!A.go : C.go, brake = A ? !!A.brake : C.brake;
  if (A && A.rev) p.v = Math.max(-3, p.v - 8 * dt);
  const steer = A ? (A.steer || 0) : C.held ? C.steer : 0;
  p.st += (steer - p.st) * Math.min(1, dt * 8);
  if (go && p.v < TOP) p.v += Math.max(0.5, 6 * (1 - p.v / TOP)) * dt;
  else if (!brake && !(A && A.rev)) p.v -= Math.sign(p.v) * Math.min(Math.abs(p.v), (1.5 + Math.abs(p.v) * 0.08) * dt);
  if (brake) { if (p.v > 0.05) { p.v = Math.max(0, p.v - 14 * dt); p.stopT = 0; } else if (!A) { p.stopT = (p.stopT || 0) + dt; if (p.stopT > 0.35) p.v = Math.max(-4, p.v - 5 * dt); } } else if (go && p.v < 0) p.v = Math.min(0, p.v + 10 * dt);
  p.yaw += -p.st * Math.sign(p.v || 1) * Math.min(1.1, Math.abs(p.v) / 4) * dt;
  const nx = p.x + Math.sin(p.yaw) * p.v * dt, nz = p.z + Math.cos(p.yaw) * p.v * dt;
  // check the front (or the back, backing up) of the car where it would be
  const ahead = Math.sign(p.v) * 2.9, fx = nx + Math.sin(p.yaw) * ahead, fz = nz + MZ + Math.cos(p.yaw) * ahead;
  let why = Math.abs(p.v) > 0.01 ? blocked(fx, fz) : null;
  const y0 = hillAt(p.x, p.z + MZ), y1 = hillAt(fx, fz); if (!why && Math.abs(p.v) > 0.01 && (y1 - y0) / 2.9 > 0.42) why = 'steep';
  if (why) { if (Math.abs(p.v) > 2 && p.bumpT <= 0 && !p.auto) { sfx.thump(); say(BUMP[why], 3); p.bumpT = 1.5; } if (p.auto && p.v > 0) p.auto.back = 1.2; p.v = 0; }
  else { p.x = nx; p.z = nz; }
  p.bumpT -= dt;
  p.y += (hillAt(p.x, p.z + MZ) - p.y) * Math.min(1, dt * 8);
  p.wheel += p.v * dt / 0.55;
}
// ---------- the autopilot ----------
// Jasper's idea: "Jasper said he would like a autopilot". It drives the car by itself: onto the main road, along it, and
// off it to the call, keeping to the speed limit and slowing down to stop close by. With no call it patrols the road.
// Touching the wheel or the pedals turns it off, the way a real car's driver takes over. Real self-driving cars watch the
// road with cameras and sensors, and the person in the driver's seat stays ready to take over.
function autopilot(onNow) {
  if (onNow) { p.auto = { dir: 1 }; C.touched = false; say('Autopilot on! It keeps to the speed limit and drives itself. Touch the wheel or the pedals to take over', 5); sfx.beep(true); }
  else { p.auto = null; say('Autopilot off. You\'re driving', 2.5); }
}
// the spot on the road closest to (x, z), as a distance along it
function nearRoad(x, z) { let best = 0, bd = 1e9; for (let d = 0; d <= LEN; d += 1) { const q = onRoute(d, 1, 0), dd = Math.hypot(q.x - x, q.z - z); if (dd < bd) { bd = dd; best = d; } } return { d: best, off: bd }; }
function autoDrive() {
  if (p.cop || (p.call && p.call.phase === 'help') || (p.stop && p.stop.phase === 'talk')) return { steer: 0, brake: true };      // the officer is out: wait
  const c = center(), call = p.call && p.call.phase === 'go' ? p.call : null, me = nearRoad(c.x, c.z);
  let aim, want = LIMIT / MPH;
  if (call) {
    const goal = nearRoad(call.at[0], call.at[1]), far = Math.hypot(call.at[0] - c.x, call.at[1] - c.z);
    const dir = goal.d > me.d ? 1 : -1;
    if (far < 14 || (Math.abs(goal.d - me.d) < 8 && me.off < 4)) { aim = { x: call.at[0], z: call.at[1] }; want = Math.min(want, Math.max(0, (far - 6) * 0.9)); }
    else { aim = onRoute(me.d + dir * (me.off > 3 ? 10 : 9), dir, 1.1); if (me.off > 2) want = Math.min(want, 5); }      // join the road at a slant, slowly
  } else {
    if (me.d > LEN - 6) p.auto.dir = -1; if (me.d < 6) p.auto.dir = 1;
    aim = onRoute(me.d + p.auto.dir * (me.off > 3 ? 10 : 9), p.auto.dir, 1.1); if (me.off > 2) want = Math.min(want, 5);
  }
  if (p.auto.back > 0) { p.auto.back -= 1 / 60; return { steer: Math.max(-1, Math.min(1, wrapA(Math.atan2(aim.x - c.x, aim.z - c.z) - p.yaw) * 2.4)), rev: true }; }   // blocked: back up a little, turning, and try again
  const yawTo = Math.atan2(aim.x - c.x, aim.z - c.z), diff = wrapA(yawTo - p.yaw);
  if (Math.abs(diff) > 1.4) want = Math.min(want, 3);                       // turning around: go slowly
  return { steer: Math.max(-1, Math.min(1, -diff * 2.4)), go: p.v < want - 0.3, brake: p.v > want + 0.8 };
}

// ---------- buttons ----------
// ---------- going in the hospital ----------
// Jasper's idea: "I'm going to go in the hospital". Park by Jasper Hospital's front doors, and the officer gets out,
// walks in, and Jasper walks them around inside (ward.js). Back to the police car walks out and gets back in.
const DOORS = { x: 4, z: 55.8 };                                  // just outside the hospital's front doors
const byHospital = () => Math.hypot(center().x - DOORS.x, center().z - (DOORS.z - 3)) < 9;
const canVisit = () => !p.visit && byHospital() && Math.abs(p.v) < 0.3 && !p.cop && !p.stop && !p.help && !(p.call && p.call.phase === 'help');
// the officer gets out on the driver's side; if the doors are on the other side, walk around the nose or the trunk
function around() {
  const c = center(), sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw), fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), rx = DOORS.x - c.x, rz = DOORS.z - c.z;
  if (rx * sx + rz * sz > 0) return [];
  const e = rx * fx + rz * fz > 0 ? 3.1 : -3.1, pt = side => ({ x: c.x + fx * e + sx * side, z: c.z + fz * e + sz * side });
  return [pt(1.8), pt(-1.8)];
}
function startVisit() {
  p.v = 0; C.go = false; if (S.on.auto) { S.on.auto = false; press('auto', false); } p.auto = null;
  p.visit = { phase: 'out', t: 0 }; p.cop = { t: 0, spot: { ...DOORS }, back: false, via: around() };
  say('The officer parks and walks up to the front doors', 3);
}
function leaveVisit() { if (p.visit && p.visit.phase === 'inside') { p.visit = { phase: 'fadeout', t: 0 }; fadeEl().style.opacity = '1'; } }
function runVisit(dt) {
  const v = p.visit; if (!v) return; v.t += dt;
  if (v.phase === 'out' && p.cop && p.cop.arrived && p.cop.t > 0.3) { v.phase = 'fadein'; v.t = 0; fadeEl().style.opacity = '1'; }
  if (v.phase === 'fadein' && v.t > 0.45) {
    if (!ward) ward = own(buildWard);              // its own random numbers, so nothing else in the toy shifts
    if (!walkUI) walkUI = buildWalk();
    enterWard(); p.cop = null; cop.visible = false; v.phase = 'inside'; v.t = 0; fadeEl().style.opacity = '0';
    say('Jasper Hospital! Use the stick to walk. Start at the front desk', 4);
  }
  if (v.phase === 'inside') runWard(dt, walkUI.C, say, p.t);
  if (v.phase === 'fadeout' && v.t > 0.45) { v.phase = 'back'; v.t = 0; fadeEl().style.opacity = '0'; p.cop = { t: 3, bt: 0, spot: { ...DOORS }, back: true, via: around() }; cop.visible = true; }
  if (v.phase === 'back' && !p.cop) { p.visit = null; say('Back in the police car. Hold Go to drive', 3); }
}
const policeInside = () => !!(on() && p.visit && p.visit.phase === 'inside');
function drawPoliceInside() { drawWard(renderer); }

function goHome(why) { if (p.home) return; p.home = why; p.homeT = 0; fadeEl().style.opacity = '1'; }
function runHome(dt) {
  if (!p.home) return; p.homeT += dt;
  if (p.homeT > 0.45 && p.homeT - dt <= 0.45) { const keep = p.home; reset(); p.home = keep; p.homeT = 0.46; fadeEl().style.opacity = '0'; }
  if (p.homeT > 0.9) { if (p.home === 'button') say('Back at the police station', 2); p.home = null; }
}
function policeAct(id) {
  if (!driving() || p.home || S.pending !== null) return;
  if (id === 'plights') say(S.on.plights ? 'Red and blue lights! They ask other drivers to make way. Red can be seen from far away, and blue shows up best in the dark' : 'Lights off', 5);
  if (id === 'siren') { if (S.on.siren) { if (!S.on.plights) { S.on.plights = true; press('plights', true); } sfx.siren(); p.sirenT = 2.6; say('Siren! Drivers who hear it pull over to the right and stop, so the police car can get by', 5); } else say('Siren off', 1.6); }
  if (id === 'radar') radar();
  if (id === 'pull') pullOver();
  if (p.visit && id !== 'hosp' && id !== 'puse') return;
  if (id === 'call' && p.stop) { say('First, finish talking with the driver', 2.5); return; }
  if (id === 'call') { if (p.call && p.call.phase !== 'done') say(`The call is still waiting: ${distTo(p.call)} steps that way. Follow the arrow`, 4); else pickCall(); }
  if (id === 'auto') autopilot(S.on.auto);
  if (id === 'phome') { if (atHome()) say('We are at the station', 1.6); else goHome('button'); }
  if (id === 'hosp') { if (p.visit) leaveVisit(); else if (canVisit()) startVisit(); }
  if (id === 'puse' && policeInside()) wardUse(say);
}
const atHome = () => Math.hypot(p.x, p.z) < 0.1 && Math.abs(wrapA(p.yaw)) < 0.01 && Math.abs(p.v) < 0.01;
function reset() {
  Object.assign(p, { x: 0, z: 0, yaw: 0, v: 0, st: 0, y: 0, radar: null, stop: null, call: null, cop: null, home: null, homeT: 0, auto: null, help: null, visit: null });
  parkHelpers();
  closePick();
  Object.assign(C, { go: false, brake: false, held: false, steer: 0, touched: false });
  S.on.plights = S.on.siren = S.on.auto = false;
  if (cop) cop.visible = false; if (arrow) arrow.visible = false;
  if (extras) { extras.pup.visible = false; extras.boy.visible = false; extras.ducks.visible = false; extras.flat.visible = false; for (const k of extras.cones) k.visible = false; extras.kitten.visible = true; if (extras.caller) extras.caller.visible = false; }
  if (traffic) traffic.forEach((t, n) => { t.want = t.mph; t.warned = false; t.pull = 0; t.stopped = false; });
}
function policeReset() { reset(); }

// ---------- captions ----------
function helpCaption() {
  const H = p.help; if (!H) return 'The officer: how can I help?';
  if (H.phase === 'come') return `Here comes the ${H.h.name}! ${Math.max(1, Math.round(H.P.len - H.s))} steps to go`;
  return H.kind === 'amb' ? 'The paramedics are helping' : 'The firefighters spray water on the fire';
}
function policeCaption() {
  if (p.home) return 'Back to the police station';
  if (p.visit) return p.visit.phase === 'inside' ? wardCaption() : p.visit.phase === 'out' || p.visit.phase === 'fadein' ? 'The officer walks in through the front doors of Jasper Hospital' : 'Back to the police car';
  if (p.stop) return p.stop.phase === 'stopping' ? 'The car pulls over. Drive up close behind it, then stop' : 'The officer talks to the driver';
  const c = p.call;
  if (c && c.phase === 'go') { const d = distTo(c); return d < 14 ? 'Almost there. Slow down and stop close by' : `${d} steps to go. Follow the arrow`; }
  if (c && c.phase === 'help') return c.id === 'ducks' ? 'Waddle, waddle! The cars wait' : c.id === 'kitten' ? 'Here, kitty kitty' : c.id === 'puppy' ? 'Good puppy! Let\'s find your family' : c.id === 'typed' ? helpCaption() : 'Helping with the flat tire';
  if (p.auto && Math.abs(p.v) > 0.3) return p.call && p.call.phase === 'go' ? `Autopilot: driving itself to the call. ${distTo(p.call)} steps to go` : 'Autopilot: patrolling the main road at 35';
  if (S.on.siren) return 'Siren on: the cars nearby pull over to the right and stop';
  if (Math.abs(p.v) < 0.3 && canVisit()) return 'Jasper Hospital! Tap Go in the hospital';
  if (Math.abs(p.v) < 0.3) return atHome() ? 'Police car mode! Hold Go, and turn the wheel to steer. Tap Radio for a call' : 'Hold Go to drive. Tap Radio for a call';
  if (p.v < -0.3) return 'Backing up';
  const mph = Math.round(Math.abs(p.v) * MPH);
  return `${mph} miles an hour. On patrol`;
}

// ---------- every frame ----------
let moved = false;
function runPolice(dt, sdt, live) {
  if (on() && !V) build();
  if (!V) return;
  if (on() && !settled()) reset();
  p.t += dt;
  const want = on() && !S.parkState ? 1 : 0, playing = on() && live;
  if (S.pending !== null && on() && !p.home && S.policeAway) goHome('pending');
  runHome(dt);
  if (playing && !p.home) runVisit(sdt);
  if (playing && !p.home && !p.visit) { ui.readKeys(dt); if (p.stop && p.stop.phase === 'talk' || (p.call && p.call.phase === 'help')) { p.v *= 1 - Math.min(1, sdt * 6); C.go = false; } drive(sdt); runStop(sdt); runCall(sdt); runHelp(sdt); }
  if (!on()) p.v = 0;
  S.policeSpeed = on() ? Math.abs(p.v) : 0;
  S.policeIndoors = !!(on() && p.visit);             // the officer is out of the car: the engine is off
  S.policeAway = on() && settled() && !S.parkState && (!!p.home || !atHome() || !!p.stop || !!p.visit || !!(p.call && p.call.phase === 'help'));
  // the valley rises around the pad
  const vk = settled() ? want : want * ease(c01(S.tt / S.plan.T));
  p.k += (vk - p.k) * Math.min(1, dt * 2.2); if (p.k < 0.002 && !want) p.k = 0; if (p.k > 0.998 && want) p.k = 1;
  extras.g.visible = p.k > 0.002;
  if (p.k > 0 || sunk) sinkRoadTrees(p.k);
  if (p.k > 0.002) {
    V.set.visible = true; V.set.scale.y = Math.max(0.001, sm(p.k)); moved = true;
    const gx = on() ? p.x : 0, gz = on() ? p.z : 0;
    groundSet.position.x = -gx; groundSet.position.z = -gz; grass.position.x = gx; grass.position.z = gz;
    cloudSet.position.x = -gx * 0.3; cloudSet.position.z = -gz * 0.3; birdSet.position.x = -gx * 0.6; birdSet.position.z = -gz * 0.6;
    const c = center(); runValley(V, dt, { x: c.x, z: c.z, wind: 0, place: null });
    if (playing) runTraffic(sdt);
    p.still = 0;
  } else if (p.still !== 1) { p.still = 1; stillTrees(); }
  // the lights flash: red, blue, red, blue; the siren keeps going while it's on
  p.lightsK += ((on() && S.on.plights ? 1 : 0) - p.lightsK) * Math.min(1, dt * 8);
  const L = rig.police && rig.police.lights;
  if (L) { const f = Math.floor(p.t * 6) % 2, k = p.lightsK; L[0].emissiveIntensity = 0.15 + (f ? 2.6 : 0.1) * k; L[1].emissiveIntensity = 0.15 + (f ? 0.1 : 2.6) * k; }
  if (on() && S.on.siren && playing) { p.sirenT -= dt; if (p.sirenT <= 0) { p.sirenT = 2.7; sfx.siren(); } }
  // the officer, and the arrow to the call
  if (cop) runCop(dt);
  if (arrow) {
    const c = p.call, show = on() && settled() && c && c.phase === 'go' && !p.home;
    arrow.visible = !!show;
    if (show) { arrow.position.set(0, 3.3 + p.y + Math.sin(p.t * 3) * 0.12, MZ); arrow.rotation.y = Math.atan2(c.at[0] - center().x, c.at[1] - center().z); }
  }
  const show = playing && S.pending === null && !p.home;
  ui.draw(show && !p.visit, { steer: p.st, back: p.v < 0.1 && C.brake });
  const indoors = policeInside() && playing;
  if (walkUI) { if (indoors) walkUI.readKeys(); walkUI.draw(indoors && S.pending === null, 'police'); }
  if (on()) {
    const set = (id, f) => { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) f(b); };
    set('pull', b => { b.hidden = !(p.radar && Math.round(p.radar.v * MPH) > LIMIT && !p.stop); });
    set('call', b => { const t = p.call && p.call.phase !== 'done' ? 'Where\'s the call?' : 'Radio call'; if (b.textContent !== t) b.textContent = t; });
    set('phome', b => { b.hidden = atHome() || !!p.visit; });
    for (const id of ['plights', 'siren', 'radar', 'call', 'auto']) set(id, b => { if (b.hidden !== !!p.visit) b.hidden = !!p.visit; });
    if (p.visit) set('pull', b => { b.hidden = true; });
    set('hosp', b => { const t = p.visit ? 'Back to the police car' : 'Go in the hospital'; if (b.textContent !== t) b.textContent = t; b.hidden = !(policeInside() || canVisit()); });
    set('puse', b => { const t = policeInside() ? wardLabel() : null; b.hidden = !t; if (t && b.textContent !== t) b.textContent = t; });
  }
}
// after the rig is posed: the wheels steer and roll, the officer's head turns into the bend
function policePose() {
  const R = rig.police; if (!R) return;
  R.officer.visible = !(on() && ((p.cop && cop && cop.visible) || p.visit));
  if (on()) { rig.race.compound.color.setHex(0x3a3e42); for (const t of rig.race.tires) t.tread.visible = false; }      // plain street tires, not the race car's colored bands
  if (!on() || !V || !settled()) return;
  for (const h of rig.race.steer) h.rotation.y -= p.st * 0.42;
}
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = new THREE.Vector3();
function placePolice(flyer) {
  if (!V || !on()) return;
  flyer.rotation.order = 'YXZ'; _e.set(0, p.yaw, 0); _v.set(0, 0, MZ).applyEuler(_e);
  flyer.rotation.y += p.yaw; flyer.position.x -= _v.x; flyer.position.y += 0.04 + p.y; flyer.position.z += MZ - _v.z;
  for (const d of rig.drivers) d.w.rotation.x = p.wheel + d.phase;
  flyer.updateMatrixWorld();
}
function policeView() {
  const up = driving() && !!V;
  if (!up) return { on: false, zoom: 0 };
  if (p.visit) return { on: true, chase: true, yaw: p.yaw, theta: Math.PI - 0.7, phi: 1.05, zoom: 0.6, quick: 1.5 };     // watch the officer walk in, from the side away from the hospital
  if (p.cop || (p.call && p.call.phase === 'help')) return { on: true, chase: true, yaw: p.yaw, theta: p.yaw + 2.2, phi: 1.1, zoom: 0.55, quick: 1.5 };   // step back to watch the officer
  const hands = C.go || C.brake || C.held;
  return { on: true, chase: true, yaw: p.yaw, theta: p.yaw + Math.PI - 0.12, phi: 1.2, zoom: 0.18 + 0.12 * c01(p.v / TOP), quick: hands ? 3 : 1.6 };
}
window.__police = { p, C, get traffic() { return traffic ? traffic.map(t => ({ mph: Math.round(t.v * MPH), want: t.want, x: t.car.position.x, z: t.car.position.z, pull: t.pull, warned: t.warned })) : []; }, get call() { return p.call ? { id: p.call.id, phase: p.call.phase, kind: p.call.kind, at: p.call.at, dist: distTo(p.call), t: p.call.t } : null; }, get stop() { return p.stop ? { phase: p.stop.phase, t: p.stop.t } : null; },
  get auto() { return !!p.auto; }, place: (x, z, yaw = 0) => { p.x = x; p.z = z - MZ; p.yaw = yaw; p.v = 0; }, aimAt: n => { const t = traffic[n], c = center(); p.yaw = Math.atan2(t.car.position.x - c.x, t.car.position.z - c.z); }, putCar: (n, d, dir) => { traffic[n].d = d; traffic[n].dir = dir; }, CALLS, PLACES, hear, free: (x, z) => blocked(x, z), get help() { return p.help ? { kind: p.help.kind, phase: p.help.phase, left: Math.round(p.help.P.len - p.help.s) } : null; }, get visit() { return p.visit ? { phase: p.visit.phase, t: p.visit.t } : null; }, get ward() { return wardState(); }, goWard: (x, z) => wardGo(x, z), get canVisit() { return canVisit(); }, get parked() { return helpers && ['amb', 'truck'].map(k => { const o = helpers[k]; return Math.hypot(o.g.position.x - o.park.x, o.g.position.z - o.park.z) < 0.01; }); } };
export { drawPoliceInside, policeInside, placePolice, policeAct, policeCaption, policePose, policeReset, policeView, runPolice };
