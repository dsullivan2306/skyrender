import * as THREE from 'three';
import { quietly } from '../rig/rig.js';
import { sfx } from '../audio/audio.js';
import { say } from '../game/state.js';

// A red-tailed hawk's nest on a ledge of Lookout Mountain. Real red-tails build big nests of sticks high on cliffs and
// tall trees, where they're safe. Every visit (flying close in the helicopter, or driving the trail past it) a little
// more time has gone by: three eggs, then one hatches, then three fluffy chicks, then brown feathers, then young hawks
// flapping to get strong. In real life each step takes weeks. One parent sits by the nest; the other circles above,
// and calls. The number of visits is kept only on this device. Functions only; buildValley calls buildNest at its end.
const KEY = 'skyrender-nest', NEAR = 16, AWAY = 40;
const load = () => { try { return +(localStorage.getItem(KEY) || 0) || 0; } catch { return 0; } };
const store = v => { try { localStorage.setItem(KEY, String(v)); } catch { /* not remembered */ } };
const SAY = [
  'A red-tailed hawk\'s nest! Hawks build big nests of sticks high on cliffs, where they\'re safe. Three eggs. Come back and see what happens',
  'One egg hatched! Hawk eggs take about a month to hatch. In real life, weeks go by between your visits',
  'All three chicks hatched! They\'re fluffy and white. The parents bring them food',
  'The chicks are growing brown feathers now',
  'The young hawks flap their wings to get strong. About six weeks after hatching, they fly',
];

let last = null;
function buildNest(M, mtn, trail) {
  return last = quietly(() => {
    // a ledge on the side of the mountain, as far as can be from the trail
    let best = null;
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      const r = 12.5, x = M.x + Math.cos(a) * r, z = M.z + Math.sin(a) * r;
      const far = Math.min(...trail.pts.map(p => Math.hypot(p.x - x, p.z - z)));
      if (!best || far > best.far) best = { a, r, far, x, z };
    }
    const y = M.h * Math.pow((best.r - M.r) / (M.top - M.r), 1 / 0.75);
    const g = new THREE.Group(); g.position.set(Math.cos(best.a) * best.r, y + 0.35, Math.sin(best.a) * best.r); g.rotation.y = -best.a + Math.PI / 2; g.scale.setScalar(1.8); mtn.add(g);   // bigger than life, so he can see the chicks
    const Mt = (c, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const add = (geo, mat, x, y2, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y2, z); m.castShadow = true; parent.add(m); return m; };
    add(new THREE.CylinderGeometry(2.0, 1.6, 0.7, 10), new THREE.MeshStandardMaterial({ color: 0x847d72, roughness: 1, flatShading: true }), 0, -0.3, 0);   // the ledge
    const sticks = Mt(0x6e5236, 1);
    add(new THREE.TorusGeometry(0.7, 0.22, 8, 18).rotateX(Math.PI / 2), sticks, 0, 0.18, 0);
    add(new THREE.CylinderGeometry(0.62, 0.55, 0.12, 14), Mt(0x8a6b45, 1), 0, 0.08, 0);
    for (let k = 0; k < 10; k++) { const s = add(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 5), sticks, Math.cos(k * 0.63) * 0.75, 0.25, Math.sin(k * 0.63) * 0.75); s.rotation.set(Math.PI / 2, 0, k * 0.63 + 0.4); }
    const spots = [[-0.22, 0.12], [0.2, 0.18], [0, -0.2]];
    const eggs = spots.map(([x, z]) => { const e = add(new THREE.SphereGeometry(0.12, 12, 10).scale(1, 1.3, 1), Mt(0xece6d6, 0.6), x, 0.27, z); e.rotation.z = 1.2; return e; });
    const chicks = spots.map(([x, z], i) => {
      const c = new THREE.Group(); c.position.set(x, 0.2, z); c.rotation.y = i * 2.1; g.add(c);
      const body = add(new THREE.SphereGeometry(0.17, 12, 10), Mt(0xf2efe8, 1), 0, 0.15, 0, c);
      const head = add(new THREE.SphereGeometry(0.11, 10, 8), Mt(0xf2efe8, 1), 0, 0.33, 0.06, c);
      add(new THREE.ConeGeometry(0.035, 0.08, 6).rotateX(Math.PI / 2), Mt(0x3a3530), 0, 0.33, 0.18, c);
      for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.02, 6, 4), Mt(0x111111, 0.3), s * 0.05, 0.36, 0.15, c);
      const wings = [-1, 1].map(s => { const w = add(new THREE.BoxGeometry(0.03, 0.12, 0.2), Mt(0x8a6a4a), s * 0.17, 0.18, 0, c); return w; });
      c.visible = false; return { c, body, head, wings, i };
    });
    // a grown hawk: brown back, pale chest, rusty red tail
    const hawk = (parent) => {
      const h = new THREE.Group(); parent.add(h);
      const brown = Mt(0x6b4a30), pale = Mt(0xe8dcc6), rust = Mt(0xa8542a);
      add(new THREE.SphereGeometry(0.28, 12, 10).scale(1, 1.1, 1.5), brown, 0, 0, 0, h); add(new THREE.SphereGeometry(0.24, 10, 8).scale(0.9, 1, 0.8), pale, 0, -0.05, 0.12, h);
      add(new THREE.SphereGeometry(0.17, 10, 8), brown, 0, 0.22, 0.36, h); add(new THREE.ConeGeometry(0.05, 0.12, 6).rotateX(Math.PI / 2), Mt(0xd8b040), 0, 0.2, 0.55, h);
      add(new THREE.BoxGeometry(0.3, 0.05, 0.45), rust, 0, -0.05, -0.55, h);
      const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.22, 0.06, 0); h.add(w); add(new THREE.BoxGeometry(1.0, 0.04, 0.42), brown, s * 0.5, 0, 0, w); return w; });
      return { h, wings };
    };
    const sitter = hawk(g); sitter.h.position.set(1.15, 0.5, -0.6); sitter.h.rotation.y = -0.9; for (const w of sitter.wings) w.rotation.z = 0; sitter.wings[0].rotation.z = 1.3; sitter.wings[1].rotation.z = -1.3;   // wings folded
    const flier = hawk(mtn); flier.h.scale.setScalar(1.4);
    return { g, eggs, chicks, sitter, flier, home: { x: M.x + Math.cos(best.a) * best.r, z: M.z + Math.sin(best.a) * best.r, y: y + 0.4 }, center: { x: g.position.x, y: g.position.y, z: g.position.z }, visits: load(), shownFor: -1, near: false, left: true, t: 0, called: 0 };
  });
}
// how the nest looks after n visits
function show(N, n) {
  const st = Math.min(4, n);
  N.eggs.forEach((e, i) => { e.visible = st === 0 || (st === 1 && i > 0); });
  N.chicks.forEach((c, i) => { c.c.visible = st >= 2 || (st === 1 && i === 0); const s = st <= 2 ? 0.8 : st === 3 ? 1.1 : 1.45; c.c.scale.setScalar(s); c.body.material.color.setHex(st >= 3 ? 0x9a7652 : 0xf2efe8); });
  N.shownFor = n;
}
// every frame, while the valley is out: count a visit when Skyrender comes close, the chicks bob and flap, the parent circles
function runNest(N, dt, at) {
  N.t += dt;
  if (N.shownFor < 0) show(N, Math.max(0, N.visits - 1));       // as it was at the last visit
  const d = at ? Math.hypot(at.x - N.home.x, at.z - N.home.z) : 99;
  if (d < NEAR && N.left) {                                 // here again: a little more time has gone by
    N.left = false; const n = N.visits; show(N, n); say(N.said = SAY[Math.min(4, n)], 6); N.visits = n + 1; store(N.visits); sfx.hawk(); N.called = 0;
  }
  if (d > AWAY) N.left = true;
  const st = Math.min(4, N.shownFor);
  N.chicks.forEach(c => { if (!c.c.visible) return; c.head.position.y = 0.33 + Math.max(0, Math.sin(N.t * 3 + c.i * 2)) * 0.05; const flap = st >= 4 ? Math.sin(N.t * 12 + c.i) * 0.9 : 0; c.wings[0].rotation.z = flap; c.wings[1].rotation.z = -flap; });
  // the other parent circles high above the nest
  const a = N.t * 0.35, f = N.flier;
  f.h.position.set(N.center.x + Math.cos(a) * 9, N.center.y + 9 + Math.sin(N.t * 0.6), N.center.z + Math.sin(a) * 9); f.h.rotation.set(0, -a, 0.35);
  const flap = Math.sin(N.t * 1.3) > 0.85 ? Math.sin(N.t * 14) * 0.5 : 0.05; f.wings[0].rotation.z = flap; f.wings[1].rotation.z = -flap;   // soaring, with a flap now and then
  if (d < NEAR * 1.5) { N.called += dt; if (N.called > 9) { N.called = 0; sfx.hawk(); } }
}
window.__nest = { get visits() { return load(); }, get home() { return last && last.home; }, get stage() { return last ? Math.min(4, last.shownFor) : -1; }, get said() { return last && last.said; } };
export { buildNest, runNest };
