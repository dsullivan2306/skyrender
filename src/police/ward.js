import * as THREE from 'three';
import { makePerson, signTex, walkPose } from '../people/people.js';
import { sfx } from '../audio/audio.js';

// Inside Jasper Hospital, on foot. Jasper's idea: "I'm going to go in the hospital". The police car parks by the front
// doors and the officer walks in; here Jasper walks the officer around with the stick. Its own scene and camera, like the
// hotel (race/inside.js): a dollhouse with the front wall off, seen from the front, and the camera never turns, so up on
// the stick always walks up the screen. Walking up to something shows what it does on the button.
// The true things in here: hand gel at the door stops germs; everybody inside wears a name (the officer gets a visitor
// sticker); colored lines on the floor lead to each room, as in real hospitals (the same colors as inside the hospital
// the helicopter flies into: red for X-ray, gold for the babies); a doctor's check-up (a grown-up's heart beats about 70
// times a minute; the knee kicks by itself because the message only goes to the spine and back; 6 feet is 72 inches);
// an X-ray shows bones white because X-rays pass through skin but not bone (3 bones in each finger, 2 in the thumb, 27 in
// a hand); newborn babies wear name bands and sleep about 16 hours a day; a cast holds a broken bone still while it
// heals. Nobody here is badly hurt. Functions only; built the first time someone goes in, with its own random numbers.
// The race car's driver comes here too, after Jasper sends the ambulance: the paramedics bring the driver in and tell the
// nurse what happened (a real handoff), and the driver gets a name band on the wrist, the way patients do (visitors, like
// the officer, get a sticker). The driver is 5 feet 6 inches: 60 inches and 6 more makes 66.
const W = 10, D = 12, PZ = 7.5, WALK = 2.6, R = 0.32;
const TALL = 1.24 * 1.35, FOOT = TALL / 6;             // the officer, cap and all, is 6 feet tall
const ROOMS = [{ x: 7.5, name: 'CHECK-UP', c: '#5f7d3c', line: 0x7d9a4f }, { x: 2.5, name: 'X-RAY', c: '#7a2430', line: 0x9a2a36 }, { x: -2.5, name: 'BABIES', c: '#b5832a', line: 0xd9a53a }, { x: -7.5, name: 'RESTING', c: '#3f6d88', line: 0x4f86a6 }];
const CHECK = ['heart', 'knee', 'tall', 'thanks'];
let I = null;
// its own number line: whoever builds it first (the police car or the race car), nothing else in the toy shifts
let wseed = 0x3f8a86;
const wrnd = () => { wseed = (wseed + 0x6D2B79F5) | 0; let x = Math.imul(wseed ^ (wseed >>> 15), 1 | wseed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
function buildWard() {
  if (I) return I;
  const keep = Math.random; Math.random = wrnd;
  try { return build(); } finally { Math.random = keep; }
}
function build() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd3d6cf);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe2dccf, 0.74), key = new THREE.DirectionalLight(0xfff6e6, 0.4);
  key.position.set(4, 14, -6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 }); key.shadow.bias = -0.001;
  scene.add(hemi, key, key.target);
  const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  const M = (c, r = 0.85, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const g = new THREE.Group(); scene.add(g);
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const wall = M(0xe9e4d8, 0.95), tile = M(0xc9cfc6, 0.6), maroon = M(0x7a2430, 0.7), white = M(0xf3f1ea), wood = M(0xb89468, 0.8), steel = M(0xa8aeb3, 0.35, 0.55), dark = M(0x2c3135, 0.7), sage = M(0x8fa58c, 0.9), sheet = M(0xbcd2e2, 0.95);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.25, roughness: 0.1, depthWrite: false });
  const sign = (t, c, x, y, z, w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.24), new THREE.MeshStandardMaterial({ map: signTex(t, c, '#f6f3ec', 512, 122, 64), roughness: 0.8 })); m.position.set(x, y, z); m.rotation.y = Math.PI; g.add(m); return m; };
  const solids = [], targets = [];
  const solid = (x0, x1, z0, z1) => solids.push({ x0, x1, z0, z1 });
  const person = (o, k = 1.35) => { const p = makePerson(o); p.scale.setScalar(k); g.add(p); return p; };

  // the building: floor, back and side walls, a low front wall with the doors in the middle, lights in the ceiling
  add(B(W * 2, 0.2, D + 3), tile, 0, -0.1, D / 2 + 1.5);
  add(B(W * 2 + 0.6, 3.4, 0.3), wall, 0, 1.7, D + 0.15); add(B(W * 2 + 0.6, 0.3, 0.32), maroon, 0, 1.0, D + 0.15);
  for (const s of [-1, 1]) { add(B(0.3, 3.4, D), wall, s * (W + 0.15), 1.7, D / 2); add(B(0.32, 0.3, D), maroon, s * (W + 0.15), 1.0, D / 2); }
  solid(-W - 1, W + 1, D, D + 3); solid(-W - 1, -W, -1, D + 1); solid(W, W + 1, -1, D + 1);
  for (const s of [-1, 1]) { add(B(W - 1.4, 0.5, 0.25), wall, s * (W / 2 + 0.7), 0.25, 0); solid(s > 0 ? 1.4 : -W, s > 0 ? W : -1.4, -0.5, 0.2); add(B(0.14, 1.4, 0.14), maroon, s * 1.4, 0.7, 0); }
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.4), new THREE.MeshStandardMaterial({ map: signTex('JASPER HOSPITAL', '#7a2430', '#f6f3ec', 1024, 146, 84), roughness: 0.8 })); m.position.set(4.9, 0.26, -0.14); m.rotation.y = Math.PI; g.add(m); }   // on the low front wall, beside the doors
  add(B(2.6, 0.02, 1.6), sage, 0, 0.01, 0.9).castShadow = false;                                   // the mat inside the doors
  // the wall across the middle, with a doorway into each room. It fades when the officer is behind it.
  const part = M(0xe9e4d8, 0.95, 0, { transparent: true }), partTrim = M(0x7a2430, 0.7, 0, { transparent: true });
  for (const [x0, x1] of [[8.4, W], [3.4, 6.6], [-1.6, 1.6], [-6.6, -3.4], [-W, -8.4]]) { add(B(x1 - x0, 3.2, 0.2), part, (x0 + x1) / 2, 1.6, PZ); add(B(x1 - x0, 0.3, 0.22), partTrim, (x0 + x1) / 2, 1.0, PZ); solid(x0, x1, PZ - 0.15, PZ + 0.15); }
  for (const r of ROOMS) { add(B(1.8, 0.4, 0.2), part, r.x, 3.0, PZ); sign(r.name, r.c, r.x, 2.55, PZ - 0.13, 1.7); }
  for (const x of [5, 0, -5]) { add(B(0.2, 3.2, D - PZ), wall, x, 1.6, (PZ + D) / 2); solid(x - 0.15, x + 0.15, PZ, D); }
  // the colored lines on the floor, from the front doors to each room
  ROOMS.forEach((r, n) => {
    const m = M(r.line, 0.8), lx = [0.45, 0.15, -0.15, -0.45][n], lz = [5.9, 6.5, 6.5, 5.9][n];
    const seg = (ax, az, bx, bz) => { const s = add(B(Math.abs(bx - ax) + 0.14, 0.02, Math.abs(bz - az) + 0.14), m, (ax + bx) / 2, 0.012, (az + bz) / 2); s.castShadow = false; };
    seg(lx, 0.6, lx, lz); seg(lx, lz, r.x, lz); seg(r.x, lz, r.x, PZ + 0.8);
  });

  // hand gel by the door
  add(B(0.08, 1.1, 0.08), steel, -1.9, 0.55, 1.3); add(B(0.26, 0.34, 0.18), white, -1.9, 1.25, 1.3); add(B(0.08, 0.06, 0.1), dark, -1.9, 1.05, 1.18); solid(-2.1, -1.7, 1.1, 1.5);
  targets.push({ x: -1.6, z: 1.9, r: 0.9, id: 'gel' });
  // the front desk, and the person who works there
  add(B(3.6, 1.1, 1.0), wood, 6.5, 0.55, 3.6); add(B(3.8, 0.08, 1.2), white, 6.5, 1.14, 3.6); sign('FRONT DESK', '#7a2430', 6.5, 0.62, 3.07, 1.7); solid(4.6, 8.4, 3.0, 4.2);
  add(B(0.6, 0.45, 0.05), dark, 7.4, 1.45, 3.9); add(B(0.08, 0.2, 0.08), dark, 7.4, 1.2, 3.9);                               // a computer screen
  const clerk = person({ shirt: 0x6c7f96, pants: 0x6c7f96, skin: 0x8c5a3c, hair: 0x2d2a26 }); clerk.position.set(6.3, 0, 4.9); clerk.rotation.y = Math.PI; solid(5.8, 6.8, 4.4, 5.4);
  targets.push({ x: 6.5, z: 2.3, r: 1.5, id: 'desk' });
  // the waiting chairs, and a fish tank
  for (let k = 0; k < 4; k++) { const x = -3.2 - k * 1.1; add(B(0.9, 0.45, 0.8), sage, x, 0.23, 5.1); add(B(0.9, 0.8, 0.15), sage, x, 0.6, 5.5); } solid(-7.1, -2.7, 4.7, 5.6);
  add(B(0.9, 0.8, 2.6), wood, -9.4, 0.4, 3.0); add(B(0.8, 1.0, 2.4), M(0x5f9fbf, 0.2, 0, { transparent: true, opacity: 0.55 }), -9.4, 1.3, 3.0); add(B(0.82, 0.06, 2.42), dark, -9.4, 1.82, 3.0); solid(-W, -8.9, 1.6, 4.4);
  const fish = [0xe8833a, 0xf0c23a, 0xe8833a, 0xd9503a].map((c, k) => { const f = new THREE.Group(); add(new THREE.SphereGeometry(0.07, 10, 8).scale(1.6, 1, 0.6), M(c, 0.5), 0, 0, 0, f); add(B(0.02, 0.09, 0.07).translate(0, 0, 0), M(c, 0.5), -0.13, 0, 0, f); f.userData.k = k; g.add(f); return f; });
  targets.push({ x: -8.2, z: 3.0, r: 1.2, id: 'fish' });

  // CHECK-UP: an exam table, the doctor, and a height chart on the wall
  add(B(1.0, 0.75, 2.0), white, 7.4, 0.38, 10.8); add(B(1.02, 0.08, 2.02), sheet, 7.4, 0.79, 10.8); solid(6.9, 7.9, 9.8, 11.8);
  add(B(0.9, 2.5, 0.04), white, 9.2, 1.25, D - 0.02);
  for (let k = 0; k <= 16; k++) add(B(k % 2 ? 0.2 : 0.4, 0.02, 0.02), dark, 9.2 - (k % 2 ? 0.35 : 0.25), k * FOOT / 2, D - 0.05).castShadow = false;   // a line every half foot
  const marker = add(B(0.9, 0.05, 0.3), maroon, 9.2, 2.4, D - 0.18);
  const doctor = person({ shirt: 0xf3f1ea, pants: 0x3f6d88, skin: 0xe2b48c, hair: 0x6b4630 }); doctor.position.set(8.9, 0, 9.7); doctor.rotation.y = -1.9; solid(8.5, 9.3, 9.3, 10.1);
  const scope = add(new THREE.TorusGeometry(0.1, 0.015, 6, 16, Math.PI), dark, 0, 0.98, 0.09, doctor); scope.rotation.z = Math.PI;  // the stethoscope around the neck
  const disc = add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), steel, 0, -0.44, 0.06, doctor.userData.arms[0]); disc.rotation.x = Math.PI / 2;
  const hammer = add(B(0.03, 0.16, 0.03), M(0xc9a55a, 0.5), 0, -0.48, 0.06, doctor.userData.arms[1]); add(B(0.1, 0.05, 0.05), M(0xd96a5a, 0.6), 0, -0.08, 0, hammer); hammer.visible = false;
  targets.push({ x: 7.5, z: 8.9, r: 1.4, id: 'doctor' });
  // a little heart that beats in time with the sounds
  const heartTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#7a2430'; x.beginPath(); x.moveTo(32, 56); x.bezierCurveTo(4, 36, 6, 10, 22, 10); x.bezierCurveTo(28, 10, 32, 16, 32, 20); x.bezierCurveTo(32, 16, 36, 10, 42, 10); x.bezierCurveTo(58, 10, 60, 36, 32, 56); x.fill(); return new THREE.CanvasTexture(c); })();
  const heart = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: heartTex, transparent: true, depthWrite: false })); heart.visible = false; scene.add(heart);

  // X-RAY: the machine, and a light box on the wall with a picture of a hand
  add(B(1.2, 0.7, 1.9), white, 1.6, 0.35, 10.6); add(B(0.2, 2.6, 0.2), steel, 1.2, 1.3, 11.6); add(B(0.7, 0.35, 0.6), steel, 1.6, 2.5, 10.6); solid(0.9, 2.3, 9.6, 11.8);
  const xc = document.createElement('canvas'); xc.width = 256; xc.height = 320; drawHand(xc.getContext('2d'));
  add(B(1.5, 1.8, 0.06), dark, 3.6, 1.7, D - 0.04);
  const film = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.62), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(xc) })); film.position.set(3.6, 1.7, D - 0.08); film.rotation.y = Math.PI; g.add(film);
  targets.push({ x: 3.4, z: 10.2, r: 1.3, id: 'xray' });

  // BABIES: a window, and behind it three little beds with babies, and a nurse
  add(B(4.6, 0.9, 0.12), wall, -2.5, 0.45, 9.6); add(B(4.6, 1.8, 0.04), glassM, -2.5, 1.8, 9.6).castShadow = false; add(B(4.6, 0.08, 0.14), white, -2.5, 2.72, 9.6); solid(-4.9, -0.1, 9.45, 9.75);
  const babies = [-3.8, -2.5, -1.2].map((x, k) => {
    add(B(0.7, 0.6, 0.45), steel, x, 0.3, 10.8); add(B(0.7, 0.35, 0.45), glassM, x, 0.78, 10.8).castShadow = false;
    const b = new THREE.Group(); b.position.set(x, 0.68, 10.8); g.add(b);
    add(new THREE.SphereGeometry(0.1, 10, 8).scale(2.2, 1, 1), M([0xc9d8e8, 0xf0d2dc, 0xf2e6b8][k], 0.95), 0, 0, 0, b);
    add(new THREE.SphereGeometry(0.075, 10, 8), M([0xe2b48c, 0x8c5a3c, 0xf0c8a0][k]), 0.25, 0.02, 0, b);
    add(B(0.22, 0.08, 0.01), white, x, 0.45, 10.56);                                             // each little bed has a name card
    return b;
  });
  const nurse = person({ shirt: 0x3f8a86, pants: 0x3f8a86, skin: 0xd9a47a, hair: 0x2d2a26 }); nurse.position.set(-0.6, 0, 11.3); nurse.rotation.y = Math.PI + 0.7;
  targets.push({ x: -2.5, z: 8.8, r: 1.3, id: 'babies' });

  // RESTING: a bed by the window, someone with a cast on one leg, and a balloon
  add(B(1.3, 0.55, 2.3), white, -7.8, 0.28, 10.7); add(B(1.34, 0.1, 1.6), sheet, -7.8, 0.6, 11.0); add(B(1.4, 1.1, 0.12), steel, -7.8, 0.55, 11.9); add(B(0.7, 0.14, 0.4), white, -7.8, 0.64, 11.6); solid(-8.5, -7.1, 9.5, D);
  const patient = person({ shirt: 0xbcd2e2, pants: 0xbcd2e2, skin: 0xc98e64, hair: 0x3a2a1a }); patient.rotation.set(Math.PI / 2, Math.PI, 0); patient.position.set(-7.8, 0.72, 9.95);   // lying down, head on the pillow
  add(B(0.17, 0.32, 0.19), white, 0, -0.3, 0.0, patient.userData.legs[0]);                                           // the cast
  add(new THREE.SphereGeometry(0.28, 12, 10).scale(1, 1.15, 1), M(0x7a2430, 0.4), -9.3, 2.5, 11.3); add(B(0.01, 1.6, 0.01), dark, -9.3, 1.45, 11.3); add(B(0.4, 0.5, 0.4), wood, -9.3, 0.25, 11.3); solid(-9.6, -9.0, 11.0, 11.6);
  add(B(0.1, 1.8, 2.2), M(0xb9d3e0), -W + 0.02, 1.8, 10.0);                                                             // a window
  targets.push({ x: -7.5, z: 8.8, r: 1.3, id: 'rest' });

  // the officer: police blue, the cap with its badge, and a visitor sticker once checked in
  const me = person({ shirt: 0x23324a, pants: 0x23324a, skin: 0xc98e64, hair: 0x2d2a26, hat: true }); scene.add(me);
  const sticker = add(B(0.1, 0.07, 0.01), white, -0.08, 0.84, 0.106, me); sticker.visible = false;
  // the race car's driver: the white suit, the maroon helmet carried under one arm, and a name band once checked in
  const driver = makePerson({ shirt: 0xd8d5cb, pants: 0xd8d5cb, skin: 0xd9a47a, hair: 0x5a3a26 }); driver.scale.setScalar(1.35); scene.add(driver);
  driver.updateMatrixWorld(true); driver.scale.multiplyScalar(5.5 * FOOT / new THREE.Box3().setFromObject(driver).max.y);   // 5 feet 6 inches
  add(new THREE.SphereGeometry(0.15, 16, 12), M(0x7a2430, 0.3, 0.1), 0.05, -0.5, 0.1, driver.userData.arms[1]);
  const band = add(B(0.085, 0.045, 0.085), M(0xffffff, 0.5), 0, -0.36, 0, driver.userData.arms[0]); band.visible = false;
  driver.visible = false;
  // the two paramedics who brought the driver in; after check-in they wave and head back to the ambulance
  const medics = [0, 1].map(n => { const p = person({ shirt: 0x2f4a6a, pants: 0x2f4a6a, skin: n ? 0x8c5a3c : 0xd9a47a, hair: n ? 0x1d1b19 : 0x6b4a2a }); p.visible = false; return p; });
  const cop = me;
  I = { scene, cam, solids, targets, me, cop, driver, band, medics, medT: null, who: 'officer', tall: TALL, sticker, clerk, doctor, disc, hammer, marker, heart, fish, babies, nurse, patient, part, partTrim,
    x: 0, z: 1.2, yaw: 0, step: 0, act: null, look: null, near: null, badge: false, check: 0, seen: {}, camAt: null };
  return I;
}

// a hand on an X-ray film: dark where X-rays went through, white where bones stopped them
function drawHand(x) {
  x.fillStyle = '#0d1418'; x.fillRect(0, 0, 256, 320);
  const glow = x.createRadialGradient(128, 190, 20, 128, 190, 150); glow.addColorStop(0, 'rgba(70,95,110,0.55)'); glow.addColorStop(1, 'rgba(20,30,36,0)'); x.fillStyle = glow; x.fillRect(0, 0, 256, 320);
  const bone = (cx, cy, len, w, ang) => { x.save(); x.translate(cx, cy); x.rotate(ang); x.fillStyle = '#e8eef0'; x.beginPath(); x.ellipse(0, 0, w / 2, len / 2, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = '#cfd8dc'; x.fillRect(-w / 4, -len / 2.6, w / 2, len / 1.3); x.restore(); };
  bone(108, 300, 90, 20, 0.04); bone(150, 300, 90, 18, -0.04);                                  // the two arm bones
  for (const [cx, cy] of [[104, 246], [124, 240], [144, 242], [164, 248], [112, 226], [134, 222], [156, 226]]) { x.fillStyle = '#dfe6e8'; x.beginPath(); x.arc(cx, cy, 10, 0, Math.PI * 2); x.fill(); }   // the little wrist bones
  const fingers = [[92, -0.32, 3, 52], [112, -0.1, 3, 60], [134, 0.02, 3, 64], [156, 0.14, 3, 58], [176, 0.3, 3, 46]];
  for (const [bx, a, n, len] of fingers) {
    let cx = bx + Math.sin(a) * 30, cy = 212 - Math.cos(a) * 30; bone(cx, cy, 50, 14, a);        // the palm bones
    cx += Math.sin(a) * 30; cy -= Math.cos(a) * 30; let l = len * 0.5;
    for (let k = 0; k < n; k++) { cx += Math.sin(a) * (l / 2 + 4); cy -= Math.cos(a) * (l / 2 + 4); bone(cx, cy, l, 12 - k, a); cx += Math.sin(a) * l / 2; cy -= Math.cos(a) * l / 2; l *= 0.72; }
  }
  // the thumb: two bones, reaching out to the side
  let cx = 92, cy = 226; const a = -0.95; cx += Math.sin(a) * 26; cy -= Math.cos(a) * 26; bone(cx, cy, 44, 14, a);
  let l = 34; for (let k = 0; k < 2; k++) { cx += Math.sin(a) * (l / 2 + 26 * (k ? 0.35 : 0.9)); cy -= Math.cos(a) * (l / 2 + 26 * (k ? 0.35 : 0.9)); bone(cx, cy, l, 13 - k, a); l *= 0.8; }
  x.fillStyle = '#e8eef0'; x.font = '700 18px Karla, Arial, sans-serif'; x.fillText('R', 220, 30);    // X-ray films are marked R or L for right or left
}

// who goes in: 'officer' (from the police car) or 'driver' (brought by the ambulance)
const SPOT = [[2.5, 2.9], [3.3, 3.1]];
function enterWard(who = 'officer') {
  if (who !== I.who || who === 'driver') Object.assign(I, { badge: false, check: 0, seen: {} });     // each ambulance ride is a new check-in
  I.who = who; I.me = who === 'driver' ? I.driver : I.cop; I.cop.visible = who !== 'driver'; I.driver.visible = who === 'driver';
  I.tall = who === 'driver' ? 5.5 * FOOT : TALL;
  I.medT = who === 'driver' ? 0 : null;
  I.medics.forEach((m, k) => { m.visible = who === 'driver'; m.position.set(SPOT[k][0], 0, SPOT[k][1]); });
  Object.assign(I, { x: 0, z: 1.2, yaw: 0, act: null, look: null, camAt: null });
  I.me.position.set(0, 0, 1.2); I.near = nearest();
}
const blocked = (x, z) => I.solids.some(s => x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R) || I.medics.some(m => m.visible && Math.hypot(x - m.position.x, z - m.position.z) < 0.55);
// the paramedics: waiting by the desk, then (after check-in) a wave goodbye and out through the front doors
function runMedics(dt, time) {
  if (I.medT === null) return;
  if (I.badge) I.medT += dt;
  I.medics.forEach((m, k) => {
    if (!m.visible) return;
    const t = I.medT, path = [SPOT[k], [0.3 + k * 0.6, 1.0], [0.3 + k * 0.6, -1.6]];
    if (t < 1.6) {
      m.rotation.y = Math.atan2(I.x - m.position.x, I.z - m.position.z); walkPose(m, 0, 0);
      m.userData.arms[1].rotation.x = t > 0.2 ? -2.6 + Math.sin(time * 8 + k) * 0.3 : 0;
      return;
    }
    let d = (t - 1.6 - k * 0.3) * 1.6; if (d < 0) { walkPose(m, 0, 0); return; }
    for (let j = 1; j < path.length; j++) {
      const a = path[j - 1], b = path[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (d <= L || j === path.length - 1) { const u = Math.min(1, d / L); m.position.set(a[0] + (b[0] - a[0]) * u, 0, a[1] + (b[1] - a[1]) * u); m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); if (u >= 1) m.visible = false; break; }
      d -= L;
    }
    walkPose(m, time * 9 + k, 1);
  });
}
function nearest() {
  let best = null, bd = 1e9;
  for (const t of I.targets) { const d = Math.hypot(t.x - I.x, t.z - I.z); if (d < t.r && d < bd) { bd = d; best = t; } }
  return best;
}
const toward = (dt, x, z, k = 5) => { I.x += (x - I.x) * Math.min(1, dt * k); I.z += (z - I.z) * Math.min(1, dt * k); };
// every frame, while the officer is inside
function runWard(dt, C, say, time) {
  const a = I.act, t0 = a ? a.t : 0; if (a) a.t += dt;
  const at = x => a && t0 < x && a.t >= x;
  let mx = 0, mz = 0;
  if (!a && !I.look) { mx = -C.sx; mz = C.sy; }          // the camera looks in from the front, so the screen's right is the building's -x
  const sp = Math.hypot(mx, mz);
  if (sp > 0.08) {
    const vx = mx * WALK * dt, vz = mz * WALK * dt;
    if (!blocked(I.x + vx, I.z)) I.x += vx; if (!blocked(I.x, I.z + vz)) I.z += vz;
    I.x = Math.max(-W + R, Math.min(W - R, I.x)); I.z = Math.max(0.3, Math.min(D - R, I.z));
    const want = Math.atan2(mx, mz), dy = ((want - I.yaw) % 6.283 + 9.425) % 6.283 - 3.1416; I.yaw += dy * Math.min(1, dt * 10);
    I.step += dt * 9 * Math.min(1, sp);
  }
  let sit = false, walking = sp > 0.08, face = null, kick = 0;
  const D0 = I.doctor.userData.arms;
  D0[0].rotation.x = D0[1].rotation.x = D0[0].rotation.z = 0; I.hammer.visible = false; I.heart.visible = false;
  // the check-up: one part each time he taps. Sit on the table for the heart and the knee; stand by the chart to be measured.
  if (a && (a.id === 'heart' || a.id === 'knee')) {
    if (a.t < 0.8) { toward(dt, 7.4, 9.5); walking = true; } else { sit = true; I.x = 7.4; I.z = 9.75; }
    face = Math.PI;
    if (a.id === 'heart' && a.t > 1.0 && a.t < 6.0) {
      D0[0].rotation.x = -1.1; D0[0].rotation.z = 0.5;
      const beat = (a.t - 1.0) % 0.86, n = Math.floor((a.t - 1.0) / 0.86);      // about 70 beats a minute: lub, and right after, dub
      if (at(1.0 + n * 0.86 + 0.01)) sfx.heart(); if (at(1.0 + n * 0.86 + 0.2)) sfx.heart();
      I.heart.visible = true; const k = beat < 0.12 || (beat > 0.2 && beat < 0.3) ? 1.25 : 1; I.heart.scale.setScalar(k);
      I.heart.position.set(7.4, 2.35, 9.6); I.heart.lookAt(I.cam.position);
    }
    if (a.id === 'knee') {
      I.hammer.visible = a.t > 0.9 && a.t < 3.6; D0[1].rotation.x = a.t > 1.2 && a.t < 3.4 ? -0.9 - (a.t > 1.6 && a.t < 1.8 ? 0.5 : 0) : 0;
      if (at(1.7)) sfx.thump();
      kick = a.t > 1.75 && a.t < 2.3 ? Math.sin((a.t - 1.75) / 0.55 * Math.PI) : 0;
    }
    if (a.t > (a.id === 'heart' ? 6.4 : 3.8)) { I.act = null; I.x = 7.4; I.z = 8.9; }
  }
  if (a && a.id === 'tall') {
    if (a.t < 1.2) { toward(dt, 9.2, 11.45); walking = true; } else if (a.t < 4.6) { I.x = 9.2; I.z = 11.45; } else { toward(dt, 7.6, 8.9, 4); walking = true; }
    face = a.t < 4.6 ? Math.PI : Math.atan2(7.6 - I.x, 8.9 - I.z); D0[1].rotation.x = a.t > 1.2 && a.t < 3.6 ? -2.4 : 0;
    I.marker.position.y = a.t < 1.4 ? 2.4 : Math.max(I.tall, 2.4 - (a.t - 1.4) * 1.2);      // down until it touches the top of the cap
    if (at(2.4)) sfx.click();
    if (a.t > 4.6) I.marker.position.y = 2.4;
    if (a.t > 5.6) { I.act = null; I.x = 7.6; I.z = 8.9; }
  }
  if (a && a.id === 'gel') { I.me.userData.arms[0].rotation.x = I.me.userData.arms[1].rotation.x = -0.9 + Math.sin(a.t * 14) * 0.12; if (a.t > 1.4) I.act = null; }
  // looking closely: the camera goes up to the X-ray film or the babies' window
  if (I.look) { I.look.t -= dt; if (I.look.t <= 0) I.look = null; }
  // the fish swim back and forth, the babies breathe, the nurse rocks, the patient waves
  for (const f of I.fish) { const k = f.userData.k, u = time * (0.35 + k * 0.08) + k * 1.7, z = 3.0 + Math.sin(u) * 0.9; f.position.set(-9.4 + Math.sin(u * 1.7 + k) * 0.18, 1.0 + k * 0.17 + Math.sin(u * 2.3) * 0.05, z); f.rotation.y = Math.cos(u) > 0 ? -Math.PI / 2 : Math.PI / 2; }
  I.babies.forEach((b, k) => b.scale.setScalar(1 + Math.sin(time * 2.2 + k * 2) * 0.03));
  I.nurse.rotation.z = Math.sin(time * 1.6) * 0.05;
  I.patient.userData.arms[1].rotation.x = I.near && I.near.id === 'rest' ? -2.6 + Math.sin(time * 8) * 0.3 : 0;
  I.clerk.rotation.y = Math.PI + (I.near && I.near.id === 'desk' ? 0.15 : 0);
  runMedics(dt, time);
  // the wall across the middle fades while the officer is behind it
  const fade = I.z > PZ ? 0.18 : 1; I.part.opacity += (fade - I.part.opacity) * Math.min(1, dt * 6); I.partTrim.opacity = I.part.opacity;
  // the officer
  const m = I.me; m.visible = !I.look;
  m.position.set(I.x, sit ? 0.16 : 0, I.z); m.rotation.y = face !== null ? face : I.yaw;
  if (face !== null) I.yaw = face;
  if (walking && sp <= 0.08) I.step += dt * 9;
  if (!(a && a.id === 'gel')) walkPose(m, I.step, walking ? 1 : 0);      // (rubbing hands with gel: the arms were set above)
  const L = m.userData.legs;
  if (sit) { L[0].rotation.x = -1.2 - 0.8 * kick; L[1].rotation.x = -1.2; }
  I.sticker.visible = I.badge && I.who === 'officer'; I.band.visible = I.badge && I.who === 'driver';
  I.near = a || I.look ? null : nearest();
}
// what the use button says right now (or null: nothing close by)
function wardLabel() {
  const n = I && !I.act && !I.look ? I.near : null; if (!n) return null;
  if (n.id === 'doctor') return { heart: 'Listen to my heart', knee: 'Tap my knee', tall: 'How tall am I?', thanks: 'Say thank you' }[CHECK[I.check % CHECK.length]];
  return { gel: 'Clean hands', desk: I.badge ? 'Which way?' : 'Check in', fish: 'Look at the fish', xray: 'Look at the X-ray', babies: 'Look at the babies', rest: 'Say hi' }[n.id];
}
function wardUse(say) {
  const n = I.near; if (!n || I.act || I.look) return;
  const again = I.seen[n.id] = (I.seen[n.id] || 0) + 1;
  if (n.id === 'gel') { I.act = { id: 'gel', t: 0 }; sfx.spray(); say('Squish! Rub your hands until they\'re dry. Hand gel stops germs, so nobody brings a cold inside', 5); }
  const drv = I.who === 'driver';
  if (n.id === 'desk') {
    sfx.ding();
    if (!I.badge) { I.badge = true; say(drv ? 'The paramedics tell the nurse what happened, so the doctor knows. Here\'s a name band for your wrist. Every patient wears one, so everybody knows who\'s who' : 'Hello, Officer! Here\'s a visitor sticker with your name on it. Everybody in a hospital wears a name, so the nurses know who\'s who', 7); }
    else say(drv ? 'The doctor is waiting to check you. Follow the green line on the floor to the check-up room' : 'Follow a colored line on the floor. Green goes to Check-up, red to X-ray, gold to the babies, and blue to Resting', 6);
  }
  if (n.id === 'fish') say(again % 2 ? 'Watching fish helps people feel calm while they wait. How many fish can you count?' : 'Four fish! Two orange, one yellow and one red', 5);
  if (n.id === 'doctor') {
    const part = CHECK[I.check % CHECK.length]; I.check++;
    if (part === 'heart') { I.act = { id: 'heart', t: 0 }; say('Hop up on the table. The doctor listens with a stethoscope. Lub-dub, lub-dub! A grown-up\'s heart beats about 70 times a minute, even when they sleep', 7); }
    if (part === 'knee') { I.act = { id: 'knee', t: 0 }; say('Tap! The leg kicks all by itself. The message zips to the spine and right back, so fast the brain doesn\'t even get asked', 6); }
    if (part === 'tall') { I.act = { id: 'tall', t: 0 }; say(drv ? 'Stand up straight! The driver is 5 feet 6 inches tall. 5 feet is 60 inches, and 6 more makes 66 inches' : 'Stand up straight! The officer is 6 feet tall. That\'s 72 inches, because every foot is 12 inches', 6); }
    if (part === 'thanks') say(drv ? 'Thank you, doctor! Checked from head to toe: heart, knees and all. Not a scratch. You can go back to racing!' : 'Thank you, doctor! All healthy. The doctor says: come back any time, Officer', 5);
  }
  if (n.id === 'xray') { I.look = { id: 'xray', t: 6 }; sfx.xray(); say(again % 2 ? 'An X-ray of a hand! X-rays go right through skin, but bones stop them, so bones show up white. Each finger has 3 bones, and the thumb has 2' : 'One hand has 27 bones. More than a quarter of all your bones are in your hands!', 6); }
  if (n.id === 'babies') { I.look = { id: 'babies', t: 6 }; if (again % 2) sfx.lullaby(); say(again % 2 ? 'The babies were born this week. Each one wears a tiny name band, so everybody knows whose baby is whose' : 'New babies sleep about 16 hours a day. They wake up every few hours to eat', 6); }
  if (n.id === 'rest') say(again % 2 ? (drv ? 'Hi! Are you the race car driver? ' : 'Hi, Officer! ') + 'I broke my leg, so the doctor put on a cast. It holds the bone still while it grows back together' : 'Bones can fix themselves! In about six weeks the cast comes off', 6);
}
function wardCaption() {
  const a = I.act;
  if (a && a.id === 'heart') return a.t < 1 ? 'Up on the table' : 'Lub-dub, lub-dub... count the beats';
  if (a && a.id === 'knee') return 'Tap, and kick!';
  if (a && a.id === 'tall') return a.t < 1.2 ? 'Over to the height chart' : '6 feet tall!';
  if (I.look) return I.look.id === 'xray' ? 'The bones of a hand' : 'The babies, sleeping';
  if (I.z > PZ) { const r = ROOMS.reduce((b, q) => Math.abs(q.x - I.x) < Math.abs(b.x - I.x) ? q : b); return { 'CHECK-UP': 'The check-up room. Walk up to the doctor', 'X-RAY': 'The X-ray room', BABIES: 'The babies\' room. Shh!', RESTING: 'Someone is resting here' }[r.name]; }
  if (I.who === 'driver') return I.badge ? 'Follow the green line to the doctor' : 'The paramedics bring the driver in. Walk to the front desk to check in';
  return I.badge ? 'Follow a colored line to a room' : 'Jasper Hospital! Walk to the front desk to check in';
}
// draw it: the camera hangs in front and above, and follows along without ever turning
const _t = new THREE.Vector3();
const LOOK = { xray: { at: [3.6, 1.7, 9.6], to: [3.6, 1.7, D] }, babies: { at: [-2.5, 1.9, 7.7], to: [-2.5, 0.7, 11] } };
function drawWard(renderer) {
  const c = I.cam, cv = renderer.domElement;
  if (c.aspect !== cv.clientWidth / Math.max(1, cv.clientHeight)) { c.aspect = cv.clientWidth / Math.max(1, cv.clientHeight); c.updateProjectionMatrix(); }
  const L = I.look && LOOK[I.look.id], px = I.x * 0.7;
  const want = L ? L.at : [px, 8.2, I.z - 7.6];
  if (!I.camAt) I.camAt = new THREE.Vector3(...want);
  I.camAt.lerp(_t.set(...want), 0.12); c.position.copy(I.camAt);
  if (L) c.lookAt(...L.to); else c.lookAt(px, 0.6, I.z + 1.6);
  renderer.render(I.scene, c);
}
const wardState = () => I ? { x: I.x, z: I.z, near: I.near && I.near.id, act: I.act && I.act.id, look: I.look && I.look.id, badge: I.badge, check: I.check, who: I.who, medics: I.medics.filter(m => m.visible).length } : null;
const wardGo = (x, z) => { I.x = x; I.z = z; I.near = nearest(); };
export { buildWard, drawWard, enterWard, runWard, wardCaption, wardGo, wardLabel, wardState, wardUse };
