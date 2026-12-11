import * as THREE from 'three';
import { quietly } from '../rig/rig.js';

// Snowmelt Creek and the bridge Jasper plans. Snow melting on Lookout Mountain runs off its east side as a creek, out
// to the edge of the valley: too deep and too fast for the tank (a snorkel only works in still water). Across it is a
// quiet meadow where deer graze. At the bridge spot two stone blocks wait on the banks (real bridges rest on blocks
// like these, called abutments). Jasper plans a bridge (what it's made of, its shape, and whether a stone pillar
// holds up the middle), it goes up piece by piece, and the tank tests it by driving across slowly, the way engineers
// test real bridges with heavy trucks. A bridge that's too weak sags and creaks, and the driver backs off; every try
// goes in the notebook. Functions only; buildValley calls buildCreek at its very end.
const X0 = 82, X1 = 128, W = 8, DECK = 0.45, HALF = 6, WIDE = 1.8, N = 12, NEED = 12;
const zAt = x => 44 + 2.5 * Math.sin((x - 87) / 7);
const SITE = { x: 104, z: zAt(104) };
// how strong each choice is. A pillar halves the gap: half as long, and a beam is many times stiffer
const MAT = { planks: 1, logs: 2, steel: 5 }, SHAPE = { flat: 1, arch: 3, truss: 4 }, PIER = { no: 1, yes: 4 };
const strength = p => MAT[p.mat] * SHAPE[p.shape] * PIER[p.pier];

function buildCreek(V, signTex) {
  const g = new THREE.Group(); V.set.add(g);
  const M = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  // the water: a ribbon along the creek, with light streaks that flow downstream
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x2 = c.getContext('2d');
  x2.fillStyle = '#4f86a6'; x2.fillRect(0, 0, 64, 256);
  x2.strokeStyle = 'rgba(230,244,248,0.55)'; x2.lineWidth = 2;
  for (let i = 0; i < 14; i++) { const x = (i * 23) % 64, y = (i * 61) % 256; x2.beginPath(); x2.moveTo(x, y); x2.lineTo(x + 3, y + 22); x2.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 6);
  const water = M(0x9cc4d6, 0.15, 0.2); water.map = tex;
  const ribbon = (w, y, mat) => {
    const pos = [], uv = [], idx = []; let k = 0;
    for (let x = X0; x <= X1; x += 1) { const z = zAt(x); pos.push(x, y, z - w / 2, x, y, z + w / 2); uv.push(0, (x - X0) / 8, 1, (x - X0) / 8); if (x > X0) idx.push(k - 2, k - 1, k, k - 1, k + 1, k); k += 2; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m); return m;
  };
  ribbon(W + 3, 0.032, M(0xc9b98a, 1)); ribbon(W, 0.05, water);
  // no trees in the creek, at the bridge spot or in the meadow
  const clear = (x, z) => (x > X0 - 2 && x < X1 + 2 && Math.abs(z - zAt(x)) < W / 2 + 3) || Math.hypot(x - SITE.x, z - (SITE.z - 10)) < 8 || Math.hypot(x - 100, z - 64) < 12;
  const m4 = new THREE.Matrix4().makeScale(0, 0, 0);
  V.trees.forEach((t, i) => { if (clear(t.x, t.z)) { t.gone = true; for (const im of V.tri) { im.setMatrixAt(i, m4); im.instanceMatrix.needsUpdate = true; } } });
  // the stone blocks on each bank, waiting for a bridge
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 1, flatShading: true });
  for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 1.5), stone); a.position.set(SITE.x, DECK - 0.525, SITE.z + s * (HALF + 0.7)); a.castShadow = a.receiveShadow = true; g.add(a); }
  const sign = new THREE.Group(); sign.position.set(SITE.x + 3.4, 0, SITE.z - HALF - 1.8); sign.rotation.y = Math.PI; g.add(sign);
  const wood = M(0x8a6a45);
  for (const sx of [-0.9, 0.9]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.8, 0.12), wood); leg.position.set(sx, 0.9, 0); leg.castShadow = true; sign.add(leg); }
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.8), new THREE.MeshStandardMaterial({ map: signTex('BRIDGE SPOT', '#7a2430', '#f3efe6', 1024, 390, 120), roughness: 0.85 })); board.position.set(0, 1.45, 0.1); sign.add(board);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 0.05), wood); back.position.set(0, 1.45, 0.07); back.castShadow = true; sign.add(back);   // plain wood behind
  // deer in the meadow across the creek: they graze, and lift their heads to listen when the tank comes close
  const deer = [[98, 62, 0.6], [102.5, 64, -2.2], [100.5, 67, 2.6]].map(([x, z, a], i) => {
    const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = a; g.add(d);
    const hide = M(0x8a6040), pale = M(0xe9dfcf);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 1.05), hide); body.position.y = 0.95; body.castShadow = true; d.add(body);
    for (const [lx, lz] of [[-0.14, 0.4], [0.14, 0.4], [-0.14, -0.4], [0.14, -0.4]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.08), hide); leg.position.set(lx, 0.38, lz); d.add(leg); }
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.08), pale); tail.position.set(0, 1.1, -0.55); d.add(tail);
    const neck = new THREE.Group(); neck.position.set(0, 1.1, 0.45); d.add(neck);
    const nk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), hide); nk.position.set(0, 0.22, 0.05); neck.add(nk);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.36), hide); head.position.set(0, 0.48, 0.18); neck.add(head);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.1), hide); ear.position.set(s * 0.12, 0.62, 0.08); ear.rotation.z = -s * 0.5; neck.add(ear); }
    return { d, neck, tail, ph: i * 2.1 };
  });
  return { g, tex, deer, site: SITE, bridge: null, plan: null, notebook: [], sag: 0, k: 1, t: 0, alert: 0 };
}

// ---------- the bridge, built from his plan ----------
const COL = { planks: 0xc9a46e, logs: 0x7a5a3a, steel: 0x7d8589 };
function buildBridge(C, plan) {
  if (C.bridge) { C.g.remove(C.bridge.group); C.bridge = null; }
  return quietly(() => {
    const group = new THREE.Group(); group.position.set(SITE.x, 0, SITE.z); C.g.add(group);
    const mat = new THREE.MeshStandardMaterial({ color: COL[plan.mat], roughness: plan.mat === 'steel' ? 0.45 : 0.9, metalness: plan.mat === 'steel' ? 0.5 : 0 });
    const box = (w, h, d, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const L = 2 * HALF / N, thin = plan.mat === 'planks' ? 0.08 : plan.mat === 'logs' ? 0.2 : 0.12;
    // where the arch runs: one big arch, or two smaller ones with the pillar between
    const archY = u => { const v = plan.pier === 'yes' ? (u < 0.5 ? u * 2 : (1 - u) * 2) : u; return -0.5 + (DECK - 0.3 + 0.5) * (1 - (2 * v - 1) ** 2); };
    const segs = [];
    for (let k = 0; k < N; k++) {
      const s = new THREE.Group(); const zc = -HALF + (k + 0.5) * L; s.position.z = zc; group.add(s);
      // the deck he drives on
      if (plan.mat === 'logs') for (const dz of [-0.25, 0.25]) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, WIDE * 2, 10), mat); lg.rotation.z = Math.PI / 2; lg.position.set(0, DECK - 0.24, dz); lg.castShadow = lg.receiveShadow = true; s.add(lg); }
      else box(WIDE * 2, thin, L * 0.96, 0, DECK - thin / 2, 0, s);
      // two long beams underneath
      for (const x of [-1.3, 1.3]) {
        if (plan.mat === 'steel') { box(0.06, 0.45, L, x, DECK - 0.12 - 0.225, 0, s); box(0.3, 0.05, L, x, DECK - 0.12 - 0.45, 0, s); }
        else if (plan.mat === 'logs') { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, L, 10), mat); lg.rotation.x = Math.PI / 2; lg.position.set(x, DECK - 0.76, 0); lg.castShadow = true; s.add(lg); }
        else box(0.1, 0.22, L, x, DECK - thin - 0.11, 0, s);
      }
      // the shape
      const u0 = k / N, u1 = (k + 1) / N, uc = (k + 0.5) / N;
      if (plan.shape === 'arch') for (const x of [-1.55, 1.55]) {
        const y0 = archY(u0), y1 = archY(u1), rib = box(0.2, 0.22, Math.hypot(L, y1 - y0), x, (y0 + y1) / 2, 0, s); rib.rotation.x = -Math.atan2(y1 - y0, L);
        const hgt = DECK - 0.25 - archY(uc); if (hgt > 0.08) box(0.12, hgt, 0.12, x, archY(uc) + hgt / 2, 0, s);
      }
      if (plan.shape === 'truss') for (const x of [-1.9, 1.9]) {
        const H = 1.35;
        box(0.12, 0.14, L, x, DECK + 0.07, 0, s); box(0.12, 0.14, L, x, DECK + H, 0, s);            // bottom and top
        box(0.12, H, 0.12, x, DECK + H / 2, -L / 2, s);                                               // upright
        const dg = box(0.1, Math.hypot(L, H), 0.1, x, DECK + H / 2, 0, s); dg.rotation.x = (k % 2 ? 1 : -1) * Math.atan2(L, H);   // the diagonal: a triangle
        if (k === N - 1) box(0.12, H, 0.12, x, DECK + H / 2, L / 2, s);
      }
      s.visible = false; segs.push({ s, uc, at: 0.35 + k * 0.12 });
    }
    let pier = null;
    if (plan.pier === 'yes') { pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, DECK + 0.6, 1.3), new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 1, flatShading: true })); pier.position.set(0, (DECK - 0.6) / 2 - 0.05, 0); pier.castShadow = pier.receiveShadow = true; pier.visible = false; group.add(pier); }
    C.bridge = { group, segs, pier, plan, S: strength(plan), t: 0, done: false };
    C.plan = plan;
    return C.bridge;
  });
}
// the shape the bridge bends into: one dip in the middle, or two smaller dips either side of the pillar
const bend = (B, u) => B.plan.pier === 'yes' ? Math.abs(Math.sin(2 * Math.PI * u)) : Math.sin(Math.PI * u);
// how far it would sag with the tank at u: a strong bridge bends only a tiny bit (every bridge bends a little)
const sagFor = (B, u) => (B.S >= NEED ? 0.06 * NEED / B.S : 0.25 + 1.1 * (NEED - B.S) / NEED) * bend(B, u);

// Every frame: the water flows, the bridge goes up piece by piece and bends under the tank, the deer graze and listen
function runCreek(C, dt, tank) {
  C.t += dt; C.tex.offset.x = 0; C.tex.offset.y = (C.tex.offset.y - dt * 0.35) % 1;
  const B = C.bridge;
  if (B) {
    B.t += dt;
    if (B.pier) { const k = Math.min(1, B.t / 0.3); B.pier.visible = true; B.pier.position.y = (DECK - 0.6) / 2 - 0.05 + (1 - k * k) * 2.5; }
    let all = true;
    const u = tank && Math.abs(tank.x - SITE.x) < WIDE + 0.4 && Math.abs(tank.z - SITE.z) < HALF ? (tank.z - SITE.z + HALF) / (2 * HALF) : null;
    const want = u === null ? 0 : sagFor(B, u); if (u !== null) C.u = u;
    C.sag += (want - C.sag) * Math.min(1, dt * (want > C.sag ? 1.4 : 3));      // it gives slowly, and springs back
    for (const q of B.segs) {
      const k = Math.min(1, Math.max(0, (B.t - q.at) / 0.3)); if (k < 1) all = false;
      q.s.visible = k > 0;
      const shape = u === null ? 0 : bend(B, q.uc) / Math.max(0.3, bend(B, u)), drop = -Math.min(DECK - 0.12, C.sag * Math.min(1.6, shape));   // it bends, but stays out of the water
      q.s.position.y = (1 - k * k) * 2.5 + drop;
    }
    B.done = all;
  }
  // the deer: heads down to graze; up to listen when something comes near
  const near = tank ? Math.hypot(tank.x - 100, tank.z - 64) : 99;
  C.alert += ((near < 22 ? 1 : 0) - C.alert) * Math.min(1, dt * 3);
  for (const d of C.deer) { const graze = (Math.sin(C.t * 0.5 + d.ph) > -0.2 ? 1 : 0) * (1 - C.alert); d.neck.rotation.x += (graze * 1.5 - d.neck.rotation.x) * Math.min(1, dt * 2.5); d.tail.rotation.x = C.alert > 0.5 ? -0.9 + Math.sin(C.t * 9 + d.ph) * 0.2 : 0; }
}
// What's at a spot: the creek's water, or the bridge deck (bent by the tank), or the stone blocks
function creekAt(C, x, z) {
  if (!C || x < X0 - 1 || x > X1 + 1) return null;
  const B = C.bridge, dz = z - SITE.z;
  if (Math.abs(x - SITE.x) < 2.2 && Math.abs(dz) > HALF - 0.1 && Math.abs(dz) < HALF + 1.45) return { kind: 'bridge', y: DECK };
  if (B && B.done && Math.abs(x - SITE.x) < WIDE && Math.abs(dz) <= HALF) { const u = (dz + HALF) / (2 * HALF); return { kind: 'bridge', y: DECK - Math.min(DECK - 0.12, C.sag * Math.min(1.6, bend(B, u) / Math.max(0.3, bend(B, C.u || 0.5)))) }; }
  if (Math.abs(z - zAt(x)) < W / 2) return { kind: 'river', y: 0.05 };
  return null;
}

// ---------- the plan: a card where he picks, and the notebook of every try ----------
const TIPS = {
  planks: 'Planks are thin boards: light, but they bend easily.', logs: 'Logs are thick and much stiffer than planks.', steel: 'Steel beams are the strongest of all.',
  flat: 'A flat bridge has nothing to stop it bending in the middle.', arch: 'An arch pushes the weight out into the banks, so it hardly bends.', truss: 'Triangles can\'t be squished out of shape, so the bridge stays stiff.',
  no: 'Nothing in the middle: the whole gap at once.', yes: 'A stone pillar in the middle halves the gap. Half as long is much, much stiffer!',
};
let card = null;
function planCard(C, onTest) {
  if (!card) {
    const el = document.createElement('div'); el.id = 'bridgeCard'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Plan a bridge');
    const rows = [['mat', 'Made of', [['planks', 'Planks'], ['logs', 'Logs'], ['steel', 'Steel']]], ['shape', 'Shape', [['flat', 'Flat'], ['arch', 'Arch'], ['truss', 'Triangles']]], ['pier', 'Middle', [['no', 'Nothing'], ['yes', 'Stone pillar']]]];
    el.innerHTML = '<p class="ideas-title">Plan a bridge</p><p class="bc-q">The tank is very heavy. What will hold it up?</p>' +
      rows.map(([k, name, opts]) => `<div class="bc-row" role="group" aria-label="${name}"><span class="bc-name">${name}</span>${opts.map(([v, l]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="false">${l}</button>`).join('')}</div>`).join('') +
      '<p class="bc-tip"></p><div class="ideas-actions place-acts"><button type="button" class="bc-no">Not now</button><button type="button" class="bc-go ideas-send">Build it and test it</button></div><p class="ideas-head bc-nb-h">Notebook</p><ol class="bc-nb"></ol>';
    document.body.append(el);
    card = { el, plan: { mat: 'planks', shape: 'flat', pier: 'no' }, tip: el.querySelector('.bc-tip'), nb: el.querySelector('.bc-nb'), nbh: el.querySelector('.bc-nb-h') };
    const show = () => { for (const b of el.querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', String(card.plan[b.dataset.k] === b.dataset.v)); };
    card.show = show;
    el.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; card.plan[b.dataset.k] = b.dataset.v; card.tip.textContent = TIPS[b.dataset.v]; show(); });
    el.querySelector('.bc-no').addEventListener('click', () => { el.hidden = true; });
    el.querySelector('.bc-go').addEventListener('click', () => { el.hidden = true; card.onTest({ ...card.plan }); });
  }
  card.onTest = onTest;
  if (C.plan) card.plan = { ...C.plan };
  card.show(); card.tip.textContent = 'Pick what it\'s made of, its shape, and what holds up the middle.';
  card.nb.innerHTML = ''; for (const n of C.notebook) { const li = document.createElement('li'); li.textContent = n; card.nb.append(li); }
  card.nbh.hidden = !C.notebook.length;
  card.el.hidden = false;
}
const closePlan = () => { if (card) card.el.hidden = true; };
const NAMES = { planks: 'Planks', logs: 'Logs', steel: 'Steel', flat: 'flat', arch: 'arch', truss: 'triangles', no: 'nothing in the middle', yes: 'a stone pillar' };
const describe = p => `${NAMES[p.mat]}, ${NAMES[p.shape]}, ${NAMES[p.pier]}`;
// why it held, or why it sagged: the strongest or weakest part of the plan
function why(p, held) {
  if (held) return p.pier === 'yes' ? 'The pillar holds up the middle.' : p.shape === 'truss' ? 'The triangles keep it stiff.' : p.shape === 'arch' ? 'The arch pushes the weight into the banks.' : 'Steel is very strong.';
  return p.mat === 'planks' && p.shape === 'flat' ? 'Thin planks, and nothing to stop them bending.' : p.pier === 'no' ? 'The gap is long, with nothing in the middle.' : p.shape === 'flat' ? 'A flat bridge bends in the middle.' : 'It needs to be stiffer.';
}

// on a bridge that's too weak, is this step toward the part that bends most?
const worse = (C, z0, z1) => { const B = C.bridge; if (!B || !B.done || B.S >= NEED) return false; const u = z => (z - SITE.z + HALF) / (2 * HALF); return u(z1) > 0 && u(z1) < 1 && bend(B, u(z1)) > bend(B, u(z0)); };
window.__creek = { SITE, NEED, strength, zAt };
export { buildBridge, buildCreek, closePlan, creekAt, describe, NEED, planCard, runCreek, SITE, why, worse };
