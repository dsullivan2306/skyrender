import * as THREE from 'three';
import { makePerson, signTex, walkPose } from '../people/people.js';
import { sfx } from '../audio/audio.js';
import { quietly } from '../rig/rig.js';

// Inside Soubien Lake Hotel, where the race car's driver walks around (Jasper's idea). Its own scene and camera, like the
// hospital. The camera looks in from the front like a dollhouse with the front wall taken off, and never turns, so up on
// the stick always walks up the screen. Walking up to something shows what it does on the button; tapping uses it.
// The true things in here: a room number tells the floor (1004 is on floor 10, the top); a key card unlocks the door with a beep and
// a green light; an elevator rings once going up and twice going down, so people who can't see the arrows can tell;
// every floor has an ice machine; a sign on the doorknob means let them sleep. Functions only; race.js builds it the
// first time the driver goes in. Floor 1 is at y = 0 and the top floor at y = FLOOR (the floors between are only ridden past); the front doors are at z = 0.
const RIDE = 0.32, OPEN = 1.5 + 10 * 0.32 + 0.2;      // a floor goes by every third of a second
const W = 8, D = 12, FLOOR = 4, WALK = 2.6, R = 0.32, TOP = 10;      // TOP: the hotel is ten floors high, and his room is up top
const LIFT = { x: -5.5, z: 12 };
let I = null;

function buildInside() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd6d2c8);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xe0d8c8, 0.72), key = new THREE.DirectionalLight(0xfff4e2, 0.42);
  key.position.set(4, 14, -6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); key.shadow.bias = -0.001;
  scene.add(hemi, key, key.target);
  const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 200);
  const M = (c, r = 0.85, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const cream = M(0xece5d6, 0.95), maroon = M(0x7a2430, 0.7), wood = M(0x9a7550, 0.75), dark = M(0x2c3135, 0.7), white = M(0xf3f1ea), brass = M(0xc9a55a, 0.35, 0.6), sage = M(0x8fa58c, 0.9), steel = M(0xa8aeb3, 0.35, 0.55), carpet = M(0x6f4a4e, 1), tile = M(0xcfc7b6, 0.6);
  const sign = (t, x, y, z, w, parent, bg = '#7a2430', ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.22), new THREE.MeshStandardMaterial({ map: signTex(t, bg, '#f3efe6', 512, 112, 64), roughness: 0.8 })); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  const viewM = new THREE.MeshBasicMaterial({ color: 0xb9d3e0 });          // the lake out the windows (a real picture, once it's taken)
  const floors = [new THREE.Group(), new THREE.Group()]; scene.add(floors[0], floors[1]); floors[1].position.y = FLOOR; floors[1].visible = false;
  const solids = [[], []], targets = [];
  const solid = (f, x0, x1, z0, z1) => solids[f].push({ x0, x1, z0, z1 });
  // each floor: a floor, the back and side walls (the front is open, like a dollhouse), and the elevator
  const lifts = [];
  for (let f = 0; f < 2; f++) {
    const g = floors[f];
    add(B(W * 2, 0.2, D + 3), f ? carpet : tile, 0, -0.1, D / 2 + 1.5, g);
    for (const [x0, x1] of [[-W - 0.2, LIFT.x - 1.2], [LIFT.x + 1.2, W + 0.2]]) { add(B(x1 - x0, 3.4, 0.3), cream, (x0 + x1) / 2, 1.7, D + 0.15, g); add(B(x1 - x0, 0.3, 0.32), maroon, (x0 + x1) / 2, 1.0, D + 0.15, g); }
    add(B(2.4, 0.4, 0.3), cream, LIFT.x, 3.2, D + 0.15, g);                                   // over the elevator doors
    for (const s of [-1, 1]) add(B(0.3, 3.4, D), cream, s * (W + 0.15), 1.7, D / 2, g);
    solid(f, -W - 1, W + 1, D, D + 3); solid(f, -W - 1, -W, -1, D + 1); solid(f, W, W + 1, -1, D + 1);
    // the elevator: a cab behind the back wall, two doors that slide apart, and the floor number lit above
    const cab = new THREE.Group(); cab.position.set(LIFT.x, 0, LIFT.z); g.add(cab);
    add(B(2.4, 3.0, 0.1), steel, 0, 1.5, 2.3, cab); for (const s of [-1, 1]) add(B(0.1, 3.0, 2.3), steel, s * 1.2, 1.5, 1.15, cab); add(B(2.4, 0.05, 2.3), dark, 0, 0.02, 1.15, cab);
    add(B(2.8, 3.2, 0.34), maroon, 0, 1.6, -0.02, cab).scale.set(1, 1, 1);
    const doors = [-1, 1].map(s => add(B(1.05, 2.8, 0.08), brass, s * 0.53, 1.45, -0.22, cab));
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const num = new THREE.CanvasTexture(cv);
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: num })); disp.position.set(0, 3.75, -0.25); disp.rotation.x = -0.35; cab.add(disp);      // big, and tipped toward the camera
    lifts.push({ doors, cv, num, open: 0 });
    // the hole in the back wall where the elevator is: no wall there
    targets.push({ f, x: LIFT.x, z: LIFT.z - 1.2, r: 1.5, id: 'lift' });
  }
  // ---------- floor 1: the lobby ----------
  const L = floors[0];
  add(B(7, 0.02, 5), maroon, -0.5, 0.01, 4.5, L).castShadow = false;                       // a big rug
  for (const s of [-1, 1]) { add(B(W - 1.4, 0.5, 0.25), cream, s * (W / 2 + 0.7), 0.25, 0, L); solid(0, s > 0 ? 1.4 : -W, s > 0 ? W : -1.4, -0.5, 0.2); }   // the front wall, low, with the doors in the middle
  for (const s of [-1, 1]) add(B(0.14, 3.0, 0.14), brass, s * 1.4, 1.5, 0, L);
  // the front desk, with a bell, and the person who works there
  add(B(3.8, 1.1, 1.0), wood, 4.2, 0.55, 8, L); add(B(4.0, 0.08, 1.2), dark, 4.2, 1.14, 8, L); solid(0, 2.1, 6.3, 7.3, 8.7); solid(0, 2.1, W, 8.7, D);
  const bell = add(new THREE.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), brass, 3.0, 1.18, 7.75, L);
  add(B(0.3, 0.6, 0.06), maroon, 5.2, 1.48, 7.6, L);                                         // a little stand of maps
  const clerk = makePerson({ shirt: 0xe7dfcf, pants: 0x2c3135, skin: 0xd9a47a, hair: 0x6b4630 }); clerk.scale.setScalar(1.35); clerk.position.set(4.2, 0, 9.4); clerk.rotation.y = Math.PI; L.add(clerk);
  add(B(0.36, 0.1, 0.06), maroon, 0, 0.98, 0.11, clerk);                                       // a maroon tie-pin badge
  sign('FRONT DESK', 4.2, 2.7, D - 0.05, 3.2, L);
  targets.push({ f: 0, x: 4.2, z: 6.6, r: 1.6, id: 'desk' });
  // a sofa and a table by the big window, a plant, a cart for suitcases
  add(B(1.0, 0.5, 3.2), sage, -6.6, 0.25, 4.5, L); add(B(0.4, 0.9, 3.2), sage, -7.25, 0.45, 4.5, L); solid(0, -W, -6.0, 2.8, 6.2);
  add(B(1.2, 0.45, 1.6), wood, -4.6, 0.23, 4.5, L); solid(0, -5.3, -3.9, 3.6, 5.4);
  add(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 12), maroon, 7, 0.3, 1.2, L); add(new THREE.SphereGeometry(0.7, 10, 8), M(0x5f7d45), 7, 1.2, 1.2, L); solid(0, 6.4, W, 0.5, 1.9);
  const cart = new THREE.Group(); cart.position.set(-2.8, 0, 8.6); L.add(cart);
  add(B(1.4, 0.08, 0.8), brass, 0, 0.3, 0, cart); for (const x of [-0.65, 0.65]) add(B(0.06, 1.8, 0.06), brass, x, 1.2, 0, cart); add(B(1.4, 0.06, 0.06), brass, 0, 2.1, 0, cart);
  for (const [c, y] of [[0x3f6e9a, 0.6], [0xb3312b, 1.0]]) add(B(0.9, 0.4, 0.5), M(c, 0.5), 0, y, 0, cart); solid(0, -3.6, -2.0, 8.1, 9.1);
  // the big window looking out at the lake
  add(B(0.1, 2.2, 5.2), viewM, -W + 0.02, 1.7, 4.5, L); add(B(0.16, 0.12, 5.4), white, -W + 0.05, 2.85, 4.5, L); add(B(0.16, 0.12, 5.4), white, -W + 0.05, 0.6, 4.5, L);
  targets.push({ f: 0, x: -5.6, z: 7.2, r: 1.0, id: 'lookL' });
  sign('WELCOME', 0, 3.0, 0.0, 2.6, L, '#7a2430', Math.PI);
  // ---------- the top floor: the hallway, room 1002 (a family sleeping) and room 1004 (his room) ----------
  const U = floors[1];
  const part = M(0xece5d6, 0.95, 0, { transparent: true }), partTrim = M(0x7a2430, 0.7, 0, { transparent: true });
  const wallBits = [];
  for (const [x0, x1] of [[-W, -4.8], [-3.2, 3.2], [4.8, W]]) { wallBits.push(add(B(x1 - x0, 3.2, 0.2), part, (x0 + x1) / 2, 1.6, 8, U)); wallBits.push(add(B(x1 - x0, 0.3, 0.22), partTrim, (x0 + x1) / 2, 1.0, 8, U)); solid(1, x0, x1, 7.85, 8.15); }
  add(B(0.2, 3.2, 8), cream, 0, 1.6, 4, U); solid(1, -0.15, 0.15, 0, 8);                      // between the two rooms
  for (const s of [-1, 1]) { add(B(W - 1.4, 0.5, 0.25), cream, s * (W / 2 + 0.7), 0.25, 0, U); } solid(1, -W, W, -0.5, 0.2);
  const door = (x, n) => { const p = new THREE.Group(); p.position.set(x - 0.8, 0, 8); U.add(p); add(B(1.6, 2.6, 0.12), wood, 0.8, 1.3, 0, p); add(new THREE.SphereGeometry(0.07, 8, 6), brass, 1.4, 1.2, -0.1, p); add(new THREE.SphereGeometry(0.07, 8, 6), brass, 1.4, 1.2, 0.1, p); sign(String(n), 0.8, 2.25, 0.08, 0.6, p, '#2c3135'); return p; };
  const d202 = door(4, 1002), d204 = door(-4, 1004); solid(1, 3.2, 4.8, 7.8, 8.2); const lock204 = { x0: -4.8, x1: -3.2, z0: 7.8, z1: 8.2 }; solids[1].push(lock204);
  add(B(0.3, 0.5, 0.03), M(0xe2c46a), 4.65, 1.05, 8.16, U);                                   // the do-not-disturb hanger on 202's knob
  const light = add(B(0.12, 0.2, 0.05), M(0x8a1a1a, 0.5, 0, { emissive: 0xff2a1a, emissiveIntensity: 0.6 }), -3.35, 1.45, 8.12, U);   // the card lock's light
  targets.push({ f: 1, x: -4, z: 9.1, r: 1.0, id: 'door' }, { f: 1, x: 4, z: 9.1, r: 1.0, id: 'shh' });
  // the ice machine at the end of the hall
  add(B(1.1, 1.8, 0.9), steel, 7.2, 0.9, 10.6, U); add(B(0.6, 0.4, 0.05), dark, 7.2, 1.2, 10.1, U); solid(1, 6.6, W, 10.1, 11.1); sign('ICE', 7.2, 2.3, 11.1 - 0.5, 0.9, U, '#3f6d88', 0);
  targets.push({ f: 1, x: 6.0, z: 10.6, r: 1.0, id: 'ice' });
  // room 1004: a bed, a lamp, a chair, and the window over the lake
  add(B(2.6, 0.55, 3.4), white, -2.4, 0.28, 3.6, U); add(B(2.7, 0.1, 3.5), M(0xbcd2e2, 0.95), -2.4, 0.6, 3.6, U); add(B(2.8, 1.3, 0.2), wood, -2.4, 0.65, 1.8, U);
  for (const x of [-1.7, -3.1]) add(B(0.9, 0.2, 0.6), white, x, 0.75, 2.3, U);
  solid(1, -3.8, -1.0, 1.7, 5.4); targets.push({ f: 1, x: -2.4, z: 6.0, r: 1.0, id: 'bed' });
  add(B(0.6, 0.6, 0.6), wood, -0.7, 0.3, 1.6, U); add(new THREE.CylinderGeometry(0.18, 0.24, 0.4, 10), M(0xf4e9c9, 0.9, 0, { emissive: 0xffe2a0, emissiveIntensity: 0.5 }), -0.7, 0.85, 1.6, U); solid(1, -1.0, -0.3, 1.2, 2.0);
  add(B(0.7, 0.8, 0.7), maroon, -6.8, 0.4, 6.6, U); solid(1, -W, -6.4, 6.2, 7.0);
  add(B(0.1, 2.3, 4.6), viewM, -W + 0.02, 1.75, 3.6, U); add(B(0.16, 0.12, 4.8), white, -W + 0.05, 2.95, 3.6, U); add(B(0.16, 0.12, 4.8), white, -W + 0.05, 0.55, 3.6, U);
  targets.push({ f: 1, x: -6.6, z: 3.6, r: 1.1, id: 'lookU' });
  // Jasper's ideas: "The racer can also sleep on the bed with a wife who will be a good pit and baseball player", "He can
  // sleep on his bed", and "I'm going to be able to see the kids or grownup in the bedroom sleeping". In room 1004 the
  // driver's wife (from the pit crew) is waiting, in her baseball cap with her glove and bat; she can catch a ball. Go to
  // sleep: they lie down under the blanket, the room goes dark, Zzz float up, and then it's morning. In room 1002 next
  // door a grown-up and two kids are asleep, and with the front wall off he can see them (a night light glows).
  const lie = (p, x, y, z) => { p.rotation.set(-Math.PI / 2, 0, 0); p.position.set(x, y, z); };
  const zTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#3f6d88'; g.font = '800 54px Karla, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 32, 34); return new THREE.CanvasTexture(c); })();
  const zzz = (parent, x, y, z) => [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), new THREE.MeshBasicMaterial({ map: zTex, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.userData.base = [x, y, z, k]; parent.add(m); return m; });
  // his wife, by the window
  const wife = makePerson({ shirt: 0xf3f1ea, pants: 0x2d3440, skin: 0xe2b48c, hair: 0x8a5a2b }); wife.scale.setScalar(1.35); U.add(wife); wife.position.set(-6.4, 0, 5.2); wife.rotation.y = Math.PI * 0.75; solid(1, -6.8, -6.0, 4.8, 5.6);
  add(new THREE.SphereGeometry(0.075, 10, 8).scale(1, 1.8, 1), M(0x8a5a2b), 0, 1.0, -0.15, wife);                        // her ponytail
  add(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, 1.4), maroon, 0, 1.12, 0, wife); add(B(0.2, 0.025, 0.14), maroon, 0, 1.11, 0.15, wife);   // her baseball cap
  add(B(0.32, 0.1, 0.21), maroon, 0, 0.84, 0.0, wife);                                                                      // team colors
  const glove = add(new THREE.SphereGeometry(0.1, 10, 8).scale(1, 1.1, 0.6), M(0x8a5a2b, 0.8), 0, -0.44, 0.05, wife.userData.arms[0]);
  const ball = add(new THREE.SphereGeometry(0.05, 10, 8), white, 0, -0.42, 0.12, wife.userData.arms[0]);
  const bat = add(new THREE.CylinderGeometry(0.04, 0.07, 1.0, 10), M(0xb08a5a, 0.6), -7.6, 0.5, 4.2, U); bat.rotation.z = 0.25;
  targets.push({ f: 1, x: -5.4, z: 4.6, r: 1.0, id: 'wife' }, { f: 1, x: -4.3, z: 3.2, r: 0.9, id: 'sleep' });
  // the blanket that comes up over them, and their Zzz
  const blanket = add(B(2.65, 0.1, 2.3), M(0xbcd2e2, 0.95), -2.4, 0.84, 4.2, U); blanket.visible = false;
  const zMine = zzz(U, -2.4, 1.4, 2.6); for (const m of zMine) m.visible = false;
  // room 1002: a family asleep
  const famBed = (x, z, w, l) => { add(B(w, 0.5, l), white, x, 0.25, z, U); add(B(w + 0.1, 0.1, l * 0.72), M(0xd9c7a2, 0.95), x, 0.56, z + l * 0.12, U); add(B(w + 0.1, 1.0, 0.16), wood, x, 0.5, z - l / 2, U); add(B(w * 0.6, 0.14, 0.4), white, x, 0.6, z - l / 2 + 0.35, U); solid(1, x - w / 2, x + w / 2, z - l / 2, z + l / 2); };
  famBed(5.4, 3.4, 2.4, 3.2); famBed(1.7, 2.6, 1.3, 2.3); famBed(1.7, 5.9, 1.3, 2.3);
  const sleepers = [[0x3f6e9a, 0xd9a47a, 0x3a2a1a, 1.35, 5.4, 4.3], [0xd98bb0, 0x8c5a3c, 0x1d1b19, 0.85, 1.7, 3.15], [0x5d8a43, 0xf0c8a0, 0xc9903a, 0.85, 1.7, 6.45]].map(([shirt, skin, hair, k, x, z]) => { const p = makePerson({ shirt, pants: shirt, skin, hair }); p.scale.setScalar(k); lie(p, x, 0.62, z); U.add(p); return p; });
  const lightM = M(0xf4e9c9, 0.6, 0, { emissive: 0xffd27a, emissiveIntensity: 1.2 }); add(new THREE.SphereGeometry(0.12, 10, 8), lightM, 3.4, 0.35, 7.6, U);   // a night light
  const zFam = [...zzz(U, 5.4, 1.4, 2.4), ...zzz(U, 1.7, 1.1, 1.9)];
  // the driver: in a white racing suit, helmet off and tucked under one arm, the way drivers carry them indoors
  const me = makePerson({ shirt: 0xd8d5cb, pants: 0xd8d5cb, skin: 0xd9a47a, hair: 0x5a3a26 }); me.scale.setScalar(1.35); scene.add(me);
  add(B(0.34, 0.05, 0.22), maroon, 0, 0.78, 0.105, me);                                         // the team stripe
  const helmet = add(new THREE.SphereGeometry(0.13, 14, 10), M(0x7a2430, 0.3, 0.1), 0, -0.36, 0.1, me.userData.arms[0]);
  const card = add(B(0.12, 0.08, 0.01), M(0xf3efe6, 0.5), 0, -0.44, 0.08, me.userData.arms[1]); card.visible = false;
  I = { scene, cam, floors, solids, targets, lifts, me, card, helmet, bell, clerk, wallBits, part, partTrim, d204, d202, lock204, light, viewM, hemi, keyLight: key, wife, glove, ball, blanket, zMine, zFam, sleepers, lie,
    x: 0, z: 1.4, f: 0, yaw: 0, step: 0, key: false, open: 0, act: null, look: 0, near: null, done: {}, leave: false };
  drawNum(0); drawNum(1);
  return I;
}
function drawNum(k) { const l = I.lifts[k], g = l.cv.getContext('2d'); g.fillStyle = '#1b1d1f'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#ffb04a'; g.font = '700 44px Karla, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((I.act && I.act.id === 'lift' ? (I.act.at || (I.f ? TOP : 1)) : k ? TOP : 1) + (I.act && I.act.id === 'lift' ? (I.act.up ? ' \u25B2' : ' \u25BC') : ''), 64, 34); l.num.needsUpdate = true; }

// in through the front doors
function enterInside(view) {
  if (!I) quietly(buildInside);              // its own random numbers, so nothing else in the toy shifts
  if (view) { I.viewM.map = view; I.viewM.color.setHex(0xffffff); I.viewM.needsUpdate = true; }
  Object.assign(I, { x: 0, z: 1.2, f: 0, yaw: 0, act: null, look: 0, leave: false });
  I.floors[0].visible = true; I.floors[1].visible = false; I.me.position.set(0, 0, 1.2);
}
const blocked = (f, x, z) => I.solids[f].some(s => x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R);
function nearest() {
  let best = null, bd = 1e9;
  for (const t of I.targets) { if (t.f !== I.f) continue; const d = Math.hypot(t.x - I.x, t.z - I.z); if (d < t.r && d < bd) { bd = d; best = t; } }
  return best;
}
// every frame, while he's inside: walking, and whatever is happening (the elevator, the door, bouncing)
function runInside(dt, C, say) {
  const a = I.act, t0 = a ? a.t : 0; if (a) a.t += dt;
  const at = x => a && t0 < x && a.t >= x;
  let mx = 0, mz = 0;
  if (!a && !I.look) { mx = -C.sx; mz = C.sy; }          // the camera looks in from the front, so the screen's right is the building's -x
  const sp = Math.hypot(mx, mz);
  if (sp > 0.08) {
    const vx = mx * WALK * dt, vz = mz * WALK * dt;
    if (!blocked(I.f, I.x + vx, I.z)) I.x += vx; if (!blocked(I.f, I.x, I.z + vz)) I.z += vz;
    I.x = Math.max(-W + R, Math.min(W - R, I.x)); I.z = Math.max(0.3, Math.min(D - R, I.z));
    const want = Math.atan2(mx, mz), dy = ((want - I.yaw) % 6.283 + 9.425) % 6.283 - 3.1416; I.yaw += dy * Math.min(1, dt * 10);
    I.step += dt * 9 * Math.min(1, sp);
  }
  // the elevator: walk in, the doors close, it rings (once going up, twice going down), the doors open on the other floor
  if (a && a.id === 'lift') {
    const L0 = I.lifts[a.from], L1 = I.lifts[a.to];
    if (a.t < 1.0) { I.x += (LIFT.x - I.x) * Math.min(1, dt * 4); I.z += (LIFT.z + 1.0 - I.z) * Math.min(1, dt * 4); I.yaw += (Math.PI - I.yaw) * Math.min(1, dt * 6); I.step += dt * 9; }
    L0.open = a.t < 1.0 ? 1 : Math.max(0, 1 - (a.t - 1.0) * 2.5);
    if (at(1.5)) sfx.hydraulic();
    // the number over the doors counts every floor going by: 1, 2, 3... 10 (or back down)
    const n = Math.min(TOP - 1, Math.max(0, Math.floor((a.t - 1.5) / RIDE))), shown = a.up ? 1 + n : TOP - n;
    if (a.t > 1.5 && shown !== a.at) { a.at = shown; drawNum(a.from); drawNum(a.to); if (n > 0) sfx.click(); }
    if (at(OPEN - 0.4)) { I.f = a.to; I.floors[a.from].visible = false; I.floors[a.to].visible = true; drawNum(a.to); }
    if (at(OPEN - 0.1)) { sfx.ding(); if (!a.up) setTimeout(() => sfx.ding(), 380); }
    L1.open = a.t < OPEN ? 0 : Math.min(1, (a.t - OPEN) * 2.5);
    if (a.t > OPEN + 0.4) { I.z += (LIFT.z - 1.4 - I.z) * Math.min(1, dt * 4); I.step += dt * 9; }
    if (a.t > OPEN + 1.2) { I.act = null; L1.open = 1; drawNum(a.to); say(a.to === 1 ? `Floor ${TOP}, the top! Look for room 1004` : 'Floor 1, the lobby', 3); }
  }
  // the bed: boing, boing
  let hop = 0;
  if (a && a.id === 'bed') { const u = a.t; if (u < 0.6) { I.x += (-2.4 - I.x) * Math.min(1, dt * 6); I.z += (3.8 - I.z) * Math.min(1, dt * 6); } hop = u > 0.6 && u < 3.0 ? Math.abs(Math.sin((u - 0.6) * 5.2)) * 0.7 + 0.55 : u >= 3.0 && u < 3.4 ? 0.55 * (1 - (u - 3.0) / 0.4) : u > 0.4 ? 0.55 * Math.min(1, (u - 0.4) * 5) : 0; if (at(1.0) || at(1.6) || at(2.2)) sfx.boing ? sfx.boing() : sfx.thump(); if (u > 3.6) { I.act = null; I.x = -2.4; I.z = 6.0; } }
  // going to sleep: lie down, lights out, Zzz, and then good morning
  let dark = 0;
  if (a && a.id === 'sleep') {
    const u = a.t;
    if (u < 0.8) { I.x += (-4.4 - I.x) * Math.min(1, dt * 5); I.z += (4.2 - I.z) * Math.min(1, dt * 5); I.step += dt * 9; }
    if (at(0.8)) { I.asleep = true; I.blanket.visible = true; I.lie(I.wife, -1.75, 0.72, 3.95); }
    dark = u < 0.8 ? 0 : u < 1.6 ? (u - 0.8) / 0.8 : u < 7.2 ? 1 : u < 8.0 ? 1 - (u - 7.2) / 0.8 : 0;
    if (at(1.6)) sfx.click();
    if (at(7.6)) { sfx.bird(); I.asleep = false; I.blanket.visible = false; I.wife.rotation.set(0, Math.PI * 0.75, 0); I.wife.position.set(-6.4, 0, 5.2); I.x = -4.4; I.z = 3.2; say('Good morning! The sun is up over Soubien Lake. Time for another race!', 4); }
    if (u > 8.4) I.act = null;
  }
  for (const m of I.zMine) m.visible = dark > 0.5;
  // Zzz drift up and fade, over and over
  for (const m of [...I.zMine, ...I.zFam]) { const [x, y, z, k] = m.userData.base, u = (Date.now() / 1000 * 0.4 + k / 3) % 1; m.position.set(x + Math.sin(u * 6) * 0.15 + k * 0.12, y + u * 1.0, z); m.material.opacity = (1 - u) * 0.9; m.scale.setScalar(0.6 + u * 0.6); m.lookAt(I.cam.position); }
  I.hemi.intensity = 0.72 * (1 - 0.7 * dark); I.keyLight.intensity = 0.42 * (1 - 0.8 * dark); I.viewM.color.setHex(dark > 0.5 ? 0x24304a : I.viewM.map ? 0xffffff : 0xb9d3e0);
  // catching a ball
  if (a && a.id === 'catch') { const u = a.t; I.ball.position.y = -0.42 + (u < 1.4 ? Math.sin(u / 1.4 * Math.PI) * 1.6 : 0); I.wife.userData.arms[0].rotation.x = -1.2; if (at(1.4)) sfx.thump(); if (u > 1.8) { I.act = null; I.wife.userData.arms[0].rotation.x = 0; } }
  // the room door: beep, the light turns green, the door swings in
  if (I.key && I.open > 0) I.open = Math.min(1, I.open + dt * 1.2);
  I.d204.rotation.y = -1.6 * I.open; I.lock204.z0 = I.open > 0.5 ? -99 : 7.8; I.lock204.z1 = I.open > 0.5 ? -99 : 8.2;
  I.light.material.emissive.setHex(I.open > 0 ? 0x3fe06a : 0xff2a1a); I.light.material.color.setHex(I.open > 0 ? 0x2f8a4a : 0x8a1a1a);
  for (const l of I.lifts) { l.doors[0].position.x = -0.53 - 0.95 * l.open; l.doors[1].position.x = 0.53 + 0.95 * l.open; }
  if (!a && I.lifts[I.f].open > 0 && Math.hypot(I.x - LIFT.x, I.z - LIFT.z) > 2.5) I.lifts[I.f].open = Math.max(0, I.lifts[I.f].open - dt * 2);
  // the hallway wall fades while he's out in the hallway (it's between him and the camera)
  const fade = I.f === 1 && I.z > 8.1 ? 0.18 : 1; I.part.opacity += (fade - I.part.opacity) * Math.min(1, dt * 6); I.partTrim.opacity = I.part.opacity;
  // the person
  I.me.position.set(I.x, I.f * FLOOR + hop, I.z); I.me.rotation.y = I.yaw; I.me.visible = !I.look;
  if (I.asleep) { I.me.rotation.set(-Math.PI / 2, 0, 0); I.me.position.set(-3.05, I.f * FLOOR + 0.72, 3.95); } else if (I.me.rotation.x) I.me.rotation.set(0, I.yaw, 0);     // looking out, the camera stands where the driver's eyes are
  walkPose(I.me, I.step, sp > 0.08 || (a && (a.id === 'lift' && (a.t < 1.0 || a.t > OPEN + 0.4))) ? 1 : 0);
  I.card.visible = I.key; I.clerk.rotation.y = Math.PI + Math.sin(I.look ? 0 : (I.near && I.near.id === 'desk' ? 0.4 : 0)) * 0.3;
  if (I.look > 0) { I.look -= dt; if (I.look <= 0) I.look = 0; }
  I.near = a ? null : nearest();
}
// what the use button says right now (or null: nothing close by)
function insideLabel() {
  const n = I && !I.act && !I.look ? I.near : null; if (!n) return null;
  return { desk: I.key ? 'Ring the bell' : 'Check in', lift: I.f ? 'Ride down to floor 1' : `Ride up to floor ${TOP}`, door: I.open ? null : I.key ? 'Tap your key card' : 'Room 1004', shh: 'Room 1002', wife: 'Say hi', sleep: 'Go to sleep', ice: 'Get some ice', bed: 'Bounce on the bed', lookL: 'Look at the lake', lookU: 'Look at the lake' }[n.id];
}
function insideUse(say) {
  const n = I.near; if (!n || I.act) return;
  if (n.id === 'desk') { sfx.ding(); if (!I.key) { I.key = true; say('Welcome! Here is your key card for room 1004. The first two numbers tell the floor: 1004 is on floor 10, the very top', 6); } else say('Ding! The clerk smiles. Anything else? Your room is 1004, up on floor 10', 4); }
  if (n.id === 'lift') { I.act = { id: 'lift', t: 0, from: I.f, to: 1 - I.f, up: I.f === 0 }; drawNum(I.f); say(I.f === 0 ? 'Going up! Count the floors with me. Listen: one ding means up' : 'Going down. Two dings mean down', 3); }
  if (n.id === 'door') { if (I.key) { I.open = 0.01; sfx.beep(true); say('Beep! The little light turns green. The card has a tiny chip that tells the lock it\'s you', 5); } else { sfx.beep(false); say('Locked! Get a key card at the front desk', 3); } }
  if (n.id === 'shh') say('Shh! A family is asleep in room 1002: a grown-up and two kids. See them? The sign on the door says Do not disturb', 5);
  if (n.id === 'wife') { I.act = { id: 'catch', t: 0 }; say('Hi! It\'s the driver\'s wife. She\'s on the pit crew, and she plays baseball too. Watch her catch!', 5); }
  if (n.id === 'sleep') { I.act = { id: 'sleep', t: 0 }; say('Good night! The driver and his wife climb into bed. Hotel curtains are thick, so it gets really dark', 5); }
  if (n.id === 'ice') { sfx.crunch(); say('Clunk, clatter! Every floor of a hotel has an ice machine, making new ice all day and night', 5); }
  if (n.id === 'bed') { I.act = { id: 'bed', t: 0 }; say('Boing! Boing! Hotel beds are full of springs', 3); }
  if (n.id === 'lookL' || n.id === 'lookU') { I.look = 5; say('Soubien Lake! See the ducks, and the little rowboat by the dock?', 5); }
}
function insideCaption() {
  if (I.act && I.act.id === 'lift') return I.act.t < 1.5 ? 'The doors close. Going ' + (I.act.up ? 'up' : 'down') : I.act.t < OPEN - 0.1 ? 'Floor ' + I.act.at + '...' : 'Ding! Floor ' + (I.act.to ? TOP : 1);
  if (I.act && I.act.id === 'sleep') return I.act.t < 1.6 ? 'Into bed' : I.act.t < 7.2 ? 'Zzz... sleeping' : 'Good morning!';
  if (I.look) return 'Looking out at Soubien Lake';
  if (I.f === 0) return I.key ? `You have your key card. Ride the elevator up to floor ${TOP}` : 'The hotel lobby! Walk to the front desk to check in';
  if (I.z > 8.1) return I.open ? `Floor ${TOP}. Your door is open` : `Floor ${TOP}. Find room 1004`;
  return I.x < 0 ? 'Room 1004, way up high. The driver\'s wife is here!' : `Floor ${TOP}`;
}
// draw it: the camera hangs in front and above, and follows along without ever turning
const _t = new THREE.Vector3();
function drawInside(renderer) {
  const c = I.cam, cv = renderer.domElement, y = I.f * FLOOR;
  if (c.aspect !== cv.clientWidth / cv.clientHeight) { c.aspect = cv.clientWidth / Math.max(1, cv.clientHeight); c.updateProjectionMatrix(); }
  const lx = I.look ? 1 : 0;
  const px = I.x * 0.7, want = lx ? [-W + 3.2, y + 2.0, (I.f ? 3.6 : 4.5)] : [px, y + 8.2, I.z - 7.6];
  if (!I.camAt) I.camAt = new THREE.Vector3(...want);
  I.camAt.lerp(_t.set(...want), 0.12); c.position.copy(I.camAt);
  c.lookAt(lx ? -W - 2 : px, y + (lx ? 1.7 : 0.6), lx ? (I.f ? 3.6 : 4.5) : I.z + 1.6);
  renderer.render(I.scene, c);
}
const insideState = () => I ? { x: I.x, z: I.z, floor: I.f ? TOP : 1, key: I.key, open: I.open > 0.5, near: I.near && I.near.id, act: I.act && I.act.id, at: I.act && I.act.at, look: I.look > 0, asleep: !!I.asleep } : null;
const insideGo = (x, z, f) => { I.x = x; I.z = z; if (f !== undefined && f !== I.f) { I.f = f; I.floors[0].visible = f === 0; I.floors[1].visible = f === 1; } I.near = nearest(); };
export { buildInside, drawInside, enterInside, insideCaption, insideGo, insideLabel, insideState, insideUse, runInside };
const leftInside = () => I && I.leave;
export { leftInside };
