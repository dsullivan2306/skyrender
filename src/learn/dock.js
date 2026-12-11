import * as THREE from 'three';
import { camera, renderer, scene } from '../world/setup.js';
import { makePerson, signTex, walkPose } from '../people/people.js';
import { sfx } from '../audio/audio.js';
import { S, c01, ease, flyer, rig, say, settled, sm } from '../game/state.js';
import { quietly } from '../rig/rig.js';
import { squash } from '../world/squash.js';
import { solve } from './numbers.js';
import { ORDERS, make } from './orders.js';
import { load, note, pick } from './map.js';

// The loading dock: the big rig backs up, and Jasper loads it. An order slip says how many boxes the stores want; he
// puts boxes on the dock one at a time, or by the pallet (ten), or by the tower (ten pallets, a hundred), and loads
// them. Ten loose boxes always turn into a pallet, because that's how our numbers work: ten of anything makes one of
// the next size up. Nothing is ever marked wrong: if there are too many, the extra ones roll back out, and if there
// aren't enough, there's empty room in the truck. Three orders, then the truck drives off (or he can keep going, or
// leave any time). What he finds easy or hard is noted only on this iPad (map.js), and decides what comes next.
// Its own scene, built the first time; the real machine is moved into it, like the hospital does.
const D = { on: false, want: false, t: 0, phase: null, order: null, count: 0, done: 0, tried: false, hinted: false, at: 0, ones: 0, tens: 0, hundreds: 0, loadT: 0, sent: 0, inside: 0, back: 0, wave: 0, keepStop: false };
let W = null, ui = null;
const MAX = 400, SZ = { x: 0.5, y: 0.46, z: 0.54 };
const fadeEl = () => document.getElementById('cabFade');
const total = () => D.hundreds * 100 + D.tens * 10 + D.ones;

function build() {
  quietly(() => {
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0xcfdde6); sc.fog = new THREE.Fog(0xcfdde6, 40, 110);
    const hemi = new THREE.HemisphereLight(0xf2f5f7, 0x50585e, 0.85), sun = new THREE.DirectionalLight(0xfff3e0, 0.85), fill = new THREE.DirectionalLight(0xbfd2e6, 0.35);
    sun.position.set(8, 14, -20); sun.target.position.set(0, 0, -14); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 }); sun.shadow.bias = -0.001; fill.position.set(-8, 8, -30); sc.add(hemi, sun, sun.target, fill);
    const g = new THREE.Group(); sc.add(g);
    const M = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const FY = rig.bot.position.y - 0.22;                         // the height of the trailer's floor, so boxes roll straight in
    const concrete = M(0x6b6c69, 0.95), yellow = M(0xd8b04a), maroon = M(0x7a2430), wall = M(0xa8a294), steel = M(0x8d9196, 0.5, 0.4), wood = M(0xa9824f);
    add(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), M(0x6f7273, 1), 0, 0, 0).castShadow = false;
    add(B(17, FY, 16), concrete, 0, FY / 2, -20.2); add(B(17, 0.02, 0.35), yellow, 0, FY + 0.012, -12.5).castShadow = false; add(B(2.4, 0.06, 0.7), steel, 0, FY - 0.005, -11.95);
    // the warehouse around the doorway the truck backs up to
    for (const s of [-1, 1]) add(B(6.9, 5.2, 0.4), wall, s * 5.05, 2.6 + 0, -12.35); add(B(17, 2.2, 0.4), wall, 0, 6.2, -12.35); add(B(17, 0.5, 0.5), maroon, 0, 5.2, -12.4); for (const s of [-1, 1]) add(B(0.28, 3.2, 0.5), M(0x22262a), s * 1.5, FY + 1.6, -12.45);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 0.95), new THREE.MeshStandardMaterial({ map: signTex('JASPER’S LOADING DOCK', '#7a2430', '#f3efe6', 1024, 128, 78), roughness: 0.8 })); sign.position.set(0, 6.2, -12.57); sign.rotation.y = Math.PI; g.add(sign);
    for (const s of [-1, 1]) { for (const y of [0.9, 2.1, 3.3]) add(B(2.2, 0.08, 1.0), steel, s * 7.2, FY + y, -13.2); for (const x of [-1, 1]) add(B(0.08, 3.4, 0.08), steel, s * 7.2 + x, FY + 1.7, -13.6); }
    const boxM = rig.cargo[0].children.find(m => m.material && m.material.map)?.material || M(0xb08a5a);
    for (const s of [-1, 1]) for (const y of [0.94, 2.14]) for (const x of [-0.6, 0, 0.6]) add(B(0.46, 0.42, 0.5), boxM, s * 7.2 + x, FY + y + 0.21, -13.2);
    // the conveyor the boxes come in on
    add(B(1.0, 0.12, 8), M(0x2b2f33), -8.0, FY + 0.9, -17); for (let k = 0; k < 9; k++) add(new THREE.CylinderGeometry(0.08, 0.08, 1.02, 8).rotateZ(Math.PI / 2), steel, -8.0, FY + 0.97, -20.6 + k * 0.9);
    // a painted frame for ten loose boxes: two rows of five
    for (let k = 0; k <= 5; k++) add(B(1.24, 0.012, 0.04), yellow, -2.1, FY + 0.012, -15.0 - k * 0.62).castShadow = false; for (const x of [-0.62, 0, 0.62]) add(B(0.04, 0.012, 3.1), yellow, -2.1 + x, FY + 0.012, -16.55).castShadow = false;
    squash(g);
    const boxes = new THREE.InstancedMesh(B(0.46, 0.44, 0.5), boxM, MAX); boxes.castShadow = boxes.receiveShadow = true; boxes.frustumCulled = false; boxes.count = 0; sc.add(boxes);
    const slabs = Array.from({ length: 12 }, () => { const p = new THREE.Group(); for (const y of [0, 0.13]) for (const z of [-1.2, -0.6, 0, 0.6, 1.2]) add(B(1.06, 0.04, 0.3), wood, 0, y, z, p); for (const x of [-0.45, 0, 0.45]) add(B(0.08, 0.1, 2.75), wood, x, 0.065, 0, p); squash(p); p.visible = false; sc.add(p); return p; });
    const ghost = new THREE.InstancedMesh(B(0.46, 0.44, 0.5), new THREE.MeshBasicMaterial({ color: 0xd8b04a, transparent: true, opacity: 0.3, depthWrite: false }), 60); ghost.count = 0; ghost.frustumCulled = false; sc.add(ghost);
    const helper = makePerson({ shirt: 0xd8832e, pants: 0x2d3440, skin: 0x8c5a3c, hair: 0x2d2a26 }); const hat = add(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, 1.45), M(0xe0b82e, 0.5), 0, 1.11, 0, helper); hat.castShadow = false; helper.position.set(-3.3, FY, -13.7); helper.rotation.y = Math.PI * 0.94; helper.scale.setScalar(1.25); sc.add(helper);
    W = { sc, hemi, sun, FY, boxes, slabs, ghost, helper, list: [], bg: new THREE.Color(0xcfdde6), night: new THREE.Color(0x1d2840) };
  });
  buildUI();
}
// ---------- the page: the order slip on top, the boxes on the left, Load on the right ----------
function buildUI() {
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const slip = el('div'); slip.id = 'dkSlip'; slip.hidden = true; slip.setAttribute('aria-live', 'polite'); const line = el('p', 'dk-line'), trick = el('p', 'dk-trick'); slip.append(line, trick); document.body.append(slip);
  const dock = el('div'); dock.id = 'dockc'; dock.hidden = true; dock.setAttribute('role', 'group'); dock.setAttribute('aria-label', 'Loading dock'); document.body.append(dock);
  const left = el('div', 'dk-steps'), right = el('div', 'dk-go'); dock.append(left, right);
  const steps = {};
  for (const [k, label, sub, size] of [['hundreds', 'Towers', '100 each', 100], ['tens', 'Pallets', '10 each', 10], ['ones', 'Boxes', '1 each', 1]]) {
    const box = el('div', 'dk-step'), num = el('span', 'dk-num', '0'), minus = el('button', 'dk-pm', '−'), plus = el('button', 'dk-pm', '+'), name = el('span', 'dk-name', label), small = el('span', 'dk-sub', sub);
    minus.type = plus.type = 'button'; minus.setAttribute('aria-label', 'Take away ' + size); plus.setAttribute('aria-label', 'Add ' + size); plus.dataset.add = k; minus.dataset.sub = k;
    plus.addEventListener('click', () => change(size)); minus.addEventListener('click', () => change(-size));
    const row = el('div', 'dk-row'); row.append(minus, num, plus); box.append(row, name, small); left.append(box); steps[k] = { box, num, minus };
  }
  const sum = el('div', 'dk-total'), go = el('button', 'dk-load', 'Load the truck'), small = el('div', 'dk-small'), hint = el('button', null, 'Show me a trick'), bye = el('button', null, 'Leave'); go.type = hint.type = bye.type = 'button'; go.id = 'dkGo'; hint.id = 'dkHint'; bye.id = 'dkBye';
  go.addEventListener('click', press); hint.addEventListener('click', () => { if (D.phase === 'good') { D.more = true; D.done = 0; nextOrder(); } else hintNow(); }); bye.addEventListener('click', () => leave()); small.append(hint, bye); right.append(sum, go, small);
  ui = { slip, line, trick, dock, steps, sum, go, hint, bye };
}
function change(by) {
  if (D.phase !== 'count' && D.phase !== 'short') return;
  const n = total() + by; if (n < 0 || n > MAX - 1) return;
  if (by === -1 && D.ones === 0) D.broke = true;                                   // taking one from a pallet breaks it open: ten ones again
  set(n); sfx.latch();
  if (by > 0 && n % 10 === 0 && by === 1) { say(n % 100 === 0 ? 'Ten pallets! That makes a tower of one hundred' : 'Ten boxes! That makes a pallet', 2.2); sfx.lock(); }
}
function set(n) { D.hundreds = Math.floor(n / 100); D.tens = Math.floor(n / 10) % 10; D.ones = n % 10; D.count = n; D.dirty = true; }

// ---------- orders ----------
function nextOrder() {
  const m = load(), ids = Object.keys(ORDERS), fresh = Object.values(m.n).filter(r => r.n > 0).length === 0;
  // the very first order starts in the middle, and goes up or down from there
  const p = fresh ? { id: 'maketen', role: 'edge' } : D.again ? { id: D.again, role: 'easy' } : pick(ids); D.again = null;
  D.role = p.role; D.skill = p.id; D.order = make(p.id); D.phase = 'count'; D.tried = D.hinted = D.broke = false; D.at = D.t; D.left = null; set(0); D.inside = 0; W.ghost.count = 0;
  for (const b of W.list) b.in = false; W.list = []; W.boxes.count = 0;
  ui.trick.textContent = p.role === 'reach' ? 'A really tricky one! Nobody expects you to know it. Try it, or tap Show me a trick.' : '';
}
function hintNow() {
  if (!D.order || !D.order.sum) { ui.trick.textContent = 'Towers are hundreds, pallets are tens, boxes are ones.'; D.hinted = true; return; }
  const q = solve(D.order.sum); D.hinted = true;
  const l = q.steps.map(s => s.say).filter(Boolean); ui.trick.textContent = l.slice(0, Math.max(1, l.length - (D.phase === 'count' ? 1 : 0))).join(' ') || q.words; sfx.click();
}
function press() {
  if (D.phase === 'count' || D.phase === 'short') { if (D.phase === 'count' && total() === 0) { say('Put some boxes on the dock first', 2); return; } startLoad(); }
  else if (D.phase === 'good') { if (D.done % 3 === 0 && D.done > 0 && !D.more) { leave(true); } else { D.more = false; nextOrder(); } }
}
function startLoad() {
  D.phase = 'load'; D.loadT = 0; D.sent = total(); sfx.roverGo(); W.ghost.count = 0;
  // pallets and towers go in whole, loose boxes one by one
  W.list.forEach((b, i) => { b.unit = i < D.hundreds * 100 ? Math.floor(i / 100) : i < D.hundreds * 100 + D.tens * 10 ? 1000 + Math.floor(i / 10) : 2000 + i; });
  const units = [...new Set(W.list.map(b => b.unit))]; let at = 0; const when = new Map(); for (const u of units) { when.set(u, at); at += u >= 2000 ? 0.16 : 0.45; }
  for (const b of W.list) { b.when = when.get(b.unit); b.fx = b.x; b.fy = b.y; b.fz = b.z; b.side = (W.list.indexOf(b) - D.hundreds * 100) % 2 ? 0.265 : -0.265; }
  D.loadEnd = at + 1.5;
}
function loaded() {
  const have = D.inside + D.sent, need = D.order.n; D.inside = have; W.list = []; W.boxes.count = 0; set(0);
  const quick = D.t - D.at < 12, first = !D.tried;
  if (have === need) {
    if (first && D.phase === 'load') { if (D.role !== 'reach' || !D.hinted) note('n', D.skill, D.hinted ? 'help' : quick ? 'easy' : 'right'); }
    win();
  } else if (have > need) {                           // too many: the extra ones roll back out
    if (first && D.role !== 'reach') { note('n', D.skill, have - need === 1 ? 'help' : 'miss'); } D.tried = true; D.back = have - need; D.inside = need; D.phase = 'back'; D.loadT = 0; sfx.thump();
    spill(Math.min(40, D.back)); D.msg = `${need} fit. ${D.back === 1 ? 'One extra box rolls' : D.back + ' extra boxes roll'} back out.`; say(D.msg, 4);
  } else {
    if (first && D.role !== 'reach') { note('n', D.skill, need - have === 1 ? 'help' : 'miss'); } D.tried = true; D.phase = 'short'; D.left = need - have; showGhost(D.left <= 20 ? D.left : 0);
    D.msg = `There's still room in the truck for ${D.left} more.`; say(D.msg, 4); sfx.creak();
  }
}
function win() {
  D.phase = 'good'; D.done++; D.wave = 3; W.ghost.count = 0; sfx.airhorn();
  const q = D.order.sum ? solve(D.order.sum) : null, l = q ? q.steps.map(s => s.say).filter(Boolean) : [];
  ui.trick.textContent = l.length ? 'One way to see it: ' + l.join(' ') : `${D.order.n}: that's ${[[Math.floor(D.order.n / 100), 'tower'], [Math.floor(D.order.n / 10) % 10, 'pallet'], [D.order.n % 10, 'box']].filter(x => x[0]).map(([k, w]) => k + ' ' + w + (k > 1 ? (w === 'box' ? 'es' : 's') : '')).join(', ')}.`;
  say(D.tried ? `${D.order.n}! Now it's just right` : [`${D.order.n}! Just right`, `${D.order.n}. Every box fits!`, `Yes! ${D.order.n} boxes, all aboard`][D.done % 3], 3.4);
  if (D.tried && D.role !== 'reach') D.again = null;
}
// ---------- the boxes ----------
// where box number i stands on the dock: towers on the left of the screen, then pallets, then loose ones in the painted
// frame, the same order the digits go in. (The camera looks toward +z, so +x is on the left of the screen.)
const bay = q => [5.0 - (q % 5) * 1.36, (D.hundreds ? -18.3 : -15.6) - Math.floor(q / 5) * 3.0];      // where pallet q stands
function spot(i) {
  const h = D.hundreds * 100, t = h + D.tens * 10, FY = W.FY;
  const on = (k, x, y, z) => [x + (k % 2 ? 0.265 : -0.265), y + 0.22, z - 1.1 + Math.floor((k % 10) / 2) * 0.55];
  if (i < h) { const q = Math.floor(i / 100), j = i % 100; return on(j % 10, 5.2 - q * 1.6, FY + 0.17 + Math.floor(j / 10) * 0.45, -14.9); }
  if (i < t) { const q = Math.floor((i - h) / 10), j = (i - h) % 10, p = bay(q); return on(j, p[0], FY + 0.17, p[1]); }
  const j = i - t; return [-2.1 + (j % 2 ? -0.31 : 0.31), FY + 0.22, -15.31 - Math.floor(j / 2) * 0.62];
}
const CHUTE = () => [-8.0, W.FY + 1.25, -20.4];
function arrange() {                                     // as many boxes as he's asked for; new ones come down the conveyor
  const n = total(); while (W.list.length > n) { W.list.pop(); } while (W.list.length < n) { const c = CHUTE(), i = W.list.length; W.list.push({ x: c[0], y: c[1], z: c[2], wait: Math.min(0.5, (i % 10) * 0.05) }); }
  W.list.forEach((b, i) => { const s = spot(i); b.tx = s[0]; b.ty = s[1]; b.tz = s[2]; });
  W.slabs.forEach((p, q) => { p.visible = q < D.tens; if (p.visible) { const [x, z] = bay(q); p.position.set(x, W.FY + 0.02, z); } });
}
const m4 = new THREE.Matrix4();
function runBoxes(dt) {
  if (D.dirty) { D.dirty = false; arrange(); }
  if (D.phase === 'load') {
    for (const b of W.list) {
      const u = c01((D.loadT - b.when) / 1.3), k = sm(u); if (u <= 0) continue;
      b.x = b.fx + ((b.unit >= 2000 ? 0 : b.side) - b.fx) * sm(c01(u * 1.7)); b.z = b.fz + (-8.6 + (b.fz + 15.6) * 0.2 - b.fz) * ease(c01((u - 0.2) / 0.8)); b.y = b.fy + Math.sin(k * Math.PI) * 0.25; b.in = u >= 1;
    }
    W.slabs.forEach(p => { p.visible = false; });
  } else for (const b of W.list) {
    if (b.roll) { b.vz -= 1.4 * dt; b.x += b.vx * dt; b.z += b.vz * dt * 0.6; b.vz = Math.max(b.vz, -3); b.vx *= 1 - dt * 0.6; if (b.z < b.stop) { b.z = b.stop; b.vz = 0; b.vx = 0; } continue; }
    if (b.wait > 0) { b.wait -= dt; continue; } const k = Math.min(1, dt * 7); b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k; b.y += (b.ty - b.y) * k + Math.min(0.06, Math.hypot(b.tx - b.x, b.tz - b.z) * 0.02);
  }
  let n = 0; for (const b of W.list) { if (b.in) continue; W.boxes.setMatrixAt(n++, m4.makeTranslation(b.x, b.y, b.z)); } W.boxes.count = n; W.boxes.instanceMatrix.needsUpdate = true;
}
function spill(n) { D.dirty = false; W.list = []; for (let i = 0; i < n; i++) W.list.push({ x: (i % 2 ? 0.3 : -0.3), y: W.FY + 0.22, z: -10.5 + Math.floor(i / 2) * 0.55, vx: ((i * 37) % 11 - 5) * 0.28, vz: -2.4, stop: -14.2 - ((i * 53) % 9) * 0.5, roll: true }); }
function showGhost(n) { for (let i = 0; i < n; i++) W.ghost.setMatrixAt(i, m4.makeTranslation(2.6 - (i % 10) * 0.58, W.FY + 0.24 + Math.floor(i / 30) * 0.5, -13.4 - (Math.floor(i / 10) % 3) * 0.62)); W.ghost.count = n; W.ghost.instanceMatrix.needsUpdate = true; }

// ---------- coming and going ----------
function showDock() {
  if (D.on || D.want || !settled() || S.plan.to !== 4) return;
  if (S.on.wreck || S.crash) { say('Fix the truck first! Press Crash! again to rebuild it', 2.6); return; }
  if (S.jrPhase) { say('Wait for Jr. to land first', 2.2); return; }
  D.want = true; D.t = 0; D.phase = 'in'; D.keepStop = !!S.on.stop; S.on.stop = true; fadeEl().style.opacity = '1'; say('Backing up to the loading dock', 2); for (let i = 0; i < 3; i++) setTimeout(() => sfx.beep(false), i * 350);
}
function enter() {
  if (!W) build(); D.on = true; D.want = false; D.done = 0; D.more = false; S.on.tdoors = true; W.sc.add(flyer); document.body.classList.add('in-dock', 'in-heli'); ui.slip.hidden = ui.dock.hidden = false; D.stale = true; nextOrder(); fadeEl().style.opacity = '0';
}
function close() {
  if (!D.on && !D.want) return; const was = D.on; D.on = D.want = false; D.phase = null; fadeEl().style.opacity = '0';
  if (was) { scene.add(flyer); document.body.classList.remove('in-dock', 'in-heli'); ui.slip.hidden = ui.dock.hidden = true; document.documentElement.style.setProperty('--dock', '0px'); }
  S.on.tdoors = false; S.on.stop = D.keepStop; for (const id of ['tdoors', 'stop']) { const b = document.querySelector(`#acts [data-id="${id}"]`); if (b) b.setAttribute('aria-pressed', String(!!S.on[id])); }
}
function leave(full) { if (D.phase === 'out') return; D.phase = 'out'; D.loadT = 0; fadeEl().style.opacity = '1'; if (full) sfx.airhorn(); D.full = full; }
function dockReset() { close(); }
function runDock(dt) {
  if (!D.on && !D.want) return;
  if (S.plan.to !== 4 || !settled() || S.parkState || S.parkQueued) { close(); return; }
  D.t += dt; D.loadT += dt; S.truckSpeed = 0;
  if (D.want) { if (D.t > 0.5) enter(); return; }
  if (D.phase === 'out') { if (D.loadT > 0.45) { const f = D.full; close(); if (f) say('All loaded up! Off to make the deliveries. Honk honk!', 3.4); } return; }
  if (D.phase === 'load' && D.loadT > D.loadEnd) loaded();
  if (D.phase === 'back' && D.loadT > 3.4) { W.list = []; win(); }
  runBoxes(dt);
  D.wave = Math.max(0, D.wave - dt); W.helper.userData.arms[1].rotation.x = D.wave > 0 ? -2.7 + Math.sin(D.t * 8) * 0.3 : 0; walkPose(W.helper, 0, 0); if (D.wave > 0) W.helper.userData.arms[1].rotation.x = -2.7 + Math.sin(D.t * 8) * 0.3;
  const n = ease(c01(S.nightK)); W.sc.background.copy(W.bg).lerp(W.night, n); W.sc.fog.color.copy(W.sc.background); W.hemi.intensity = 0.85 - 0.35 * n; W.sun.intensity = 0.85 - 0.35 * n;
  draw();
}
const word = (k, w) => k + ' ' + w + (k === 1 ? '' : w === 'box' ? 'es' : 's');
let drawn = '';
function draw() {
  const o = D.order, busy = D.phase === 'load' || D.phase === 'back', n = total();
  const key = [D.phase, n, D.done, D.left, o && o.say, D.more].join('|'); if (key === drawn && !D.stale) return; drawn = key; D.stale = false;
  ui.line.textContent = D.phase === 'short' ? `There's room for ${D.left} more. Load ${D.left} more!` : o ? o.say : '';
  const big = (o && o.n >= 100) || D.hundreds > 0; ui.steps.hundreds.box.hidden = !big;
  for (const k of ['hundreds', 'tens', 'ones']) { ui.steps[k].num.textContent = String(D[k]); ui.steps[k].minus.disabled = busy || n < { hundreds: 100, tens: 10, ones: 1 }[k]; }
  ui.sum.textContent = D.phase === 'good' ? `${o.n} boxes, all loaded` : n === 0 ? 'Nothing on the dock yet' : `On the dock: ${n}`;
  const end = D.phase === 'good' && D.done % 3 === 0; ui.go.textContent = D.phase === 'good' ? (end ? 'Drive off!' : 'Next order') : busy ? 'Loading...' : 'Load the truck'; ui.go.disabled = busy;
  ui.hint.textContent = D.phase === 'good' && end ? 'More orders' : 'Show me a trick'; ui.hint.hidden = busy || (D.phase === 'good' && !end);
  const bar = document.querySelector('.bar').offsetHeight; ui.dock.style.bottom = bar + 'px'; document.documentElement.style.setProperty('--dock', ui.dock.offsetHeight + 'px');
}
addEventListener('resize', () => { D.stale = true; });
const dockOn = () => D.on;
function drawDock() {
  const FY = W.FY, tall = camera.aspect < 1; camera.position.set(-2.2, FY + (tall ? 9.5 : 6.9), tall ? -35 : -28.5); camera.lookAt(0.6, FY + 1.35, -14.5);
  renderer.render(W.sc, camera);
}
function dockCaption() { return D.phase === 'load' ? 'In they go!' : D.phase === 'back' ? D.msg : D.phase === 'short' ? D.msg : D.phase === 'good' ? 'All loaded!' : 'Jasper\'s loading dock. Read the order, then load the boxes'; }
window.__dock = { D, change, get total() { return total(); }, get boxes() { return W ? W.boxes.count : 0; }, order(skill) { D.again = skill; nextOrder(); } };
export { dockCaption, dockOn, dockReset, drawDock, runDock, showDock };
