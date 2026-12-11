import * as THREE from 'three';
import { glow, groundSet } from '../world/setup.js';
import { leafMats } from '../scenery/nature.js';
import { signTex } from '../people/people.js';
import { squash } from '../world/squash.js';

// Jasper's garden, the way a hummingbird sees it (Jasper's idea: "a new bird"). Skyrender shrinks to hummingbird size
// and everything else is giant: flowers as tall as trees, a watering can as big as a house, and a blue jay about three
// times his size, which is true to life. Functions only; bird.js builds it the first time he picks the bird.
// A flower: `m` is its mouth (where the beak goes in) and `a` the way it faces.
const EDGE = 50, TOP = 30;
const FLOWERS = [['trumpet', 9, 7.5, 15], ['balm', 17, 6, 8], ['trumpet', -13, 9, 13], ['balm', -20, 7, 24], ['trumpet', 27, 10, -8], ['balm', -29, 6.5, -6], ['trumpet', 8, 12, -23], ['balm', -11, 8, -27], ['trumpet', -33, 11, 18], ['balm', 24, 8.5, 27]];
const SPROUTS = [[14, 4.5, 24], [-7, 5, 24], [22, 5, -20], [-22, 4.5, -18], [33, 5, 6], [-24, 5, 8], [0, 4.5, 33], [15, 5, -32]];

function buildGarden() {
  const set = new THREE.Group(); groundSet.add(set); set.visible = false;
  let sd = 8117; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const M = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const add = (geo, mat, x, y, z, parent = set) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const stemM = M(0x4d7a3a), leafM = new THREE.MeshStandardMaterial({ color: 0x5d8a43, roughness: 0.9, side: THREE.DoubleSide }), dirtM = M(0x6a5238, 1), woodM = M(0x7a5c3e, 1), white = M(0xe8e5da, 0.8), maroon = M(0x7a2430, 0.7);
  const leafGeo = new THREE.SphereGeometry(1, 10, 6).scale(0.75, 0.06, 1.7).translate(0, 0, 1.6);
  const stem = (x0, z0, x, y, z, r, parent) => {                  // a curved stem from the ground up to a flower
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x0, y * 0.75, z0), new THREE.Vector3(x, y, z));
    add(new THREE.TubeGeometry(c, 14, r, 7), stemM, 0, 0, 0, parent);
    for (const u of [0.25, 0.42, 0.58]) { const p = c.getPoint(u), l = add(leafGeo, leafM, p.x, p.y, p.z, parent); l.rotation.set(-0.35, u * 19, 0); }
  };
  const bed = (x, z, r) => { const m = add(new THREE.CircleGeometry(r, 24).rotateX(-Math.PI / 2), dirtM, x, 0.03 + r * 0.001, z); m.castShadow = false; };

  // ---------- the flowers hummingbirds love best: red, shaped like tubes, full of sweet nectar ----------
  const flower = (kind, x, y, z, small) => {
    const g = new THREE.Group(); set.add(g);
    const a = Math.atan2(-x, -z) + (rnd() - 0.5) * 0.7, dx = Math.sin(a), dz = Math.cos(a), k = small ? 0.75 : 1;
    const col = new THREE.Color(kind === 'balm' ? 0xb03a5b : 0xc23a28);
    const petal = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7, side: THREE.DoubleSide, emissive: 0x7a3cff, emissiveIntensity: 0 }), heart = new THREE.MeshStandardMaterial({ color: 0xe0b83a, roughness: 0.8, emissive: 0xc08aff, emissiveIntensity: 0 });
    const head = new THREE.Group(); head.position.set(x, y, z); head.rotation.y = a; head.scale.setScalar(k); g.add(head);
    let reach = 0;
    if (kind === 'trumpet') {
      const tube = new THREE.CylinderGeometry(0.95, 0.3, 3.2, 16, 1, true).rotateX(Math.PI / 2); add(tube, petal, 0, 0, 0, head);
      for (let n = 0; n < 5; n++) { const t = n / 5 * Math.PI * 2, p = add(new THREE.SphereGeometry(0.75, 10, 8).scale(1, 1, 0.16), petal, Math.cos(t) * 1.15, Math.sin(t) * 1.15, 1.55, head); p.rotation.set(-Math.sin(t) * 0.4, Math.cos(t) * 0.4, 0); }
      add(new THREE.CylinderGeometry(0.42, 0.28, 0.7, 10).rotateX(Math.PI / 2), stemM, 0, 0, -1.7, head);
      add(new THREE.CircleGeometry(0.6, 16), heart, 0, 0, 0.4, head);
      for (const s of [-0.2, 0.2]) add(new THREE.SphereGeometry(0.13, 8, 6), heart, s, 0.45, 1.5, head);             // pollen hangs at the top of the mouth, just where a bird's forehead goes
      reach = 1.5; stem(x - dx * 4, z - dz * 4, x - dx * 1.9 * k, y, z - dz * 1.9 * k, 0.16, g);
    } else {
      for (let n = 0; n < 22; n++) { const t = n * 2.4, u = (n % 11) / 10 * 1.7 - 0.5, p = add(new THREE.ConeGeometry(0.17, 1.9, 7).translate(0, 0.95, 0), petal, 0, 0, 0, head); p.rotation.set(Math.cos(t) * (Math.PI / 2 - u), 0, Math.sin(t) * (Math.PI / 2 - u)); }
      add(new THREE.SphereGeometry(0.75, 14, 10), maroon, 0, 0, 0, head); const c = add(new THREE.CircleGeometry(0.32, 14), heart, 0, 0, 1.15, head); add(new THREE.CylinderGeometry(0.42, 0.2, 1.2, 12, 1, true).rotateX(Math.PI / 2), petal, 0, 0, 1.2, head);
      reach = 1.7; c.castShadow = false; stem(x, z, x, y - 0.6 * k, z, 0.17, g);
    }
    squash(head); squash(g);
    if (!small) bed(kind === 'trumpet' ? x - dx * 4 : x, kind === 'trumpet' ? z - dz * 4 : z, 3.4);
    return { kind, a, g, petal, heart, col, head, m: { x: x + dx * reach * k, y, z: z + dz * reach * k }, rest: 0, fed: false, small };
  };
  const flowers = FLOWERS.map(([k, x, y, z]) => flower(k, x, y, z, false));
  // places where new flowers can come up, from seeds he helped make
  const sprouts = SPROUTS.map(([x, y, z], n) => { const f = flower(n % 2 ? 'balm' : 'trumpet', x, y, z, true); f.g.visible = false; f.sprout = true; return f; });

  // ---------- the feeder, hanging from a hook ----------
  const fd = new THREE.Group(); fd.position.set(35, 0, 18); set.add(fd);
  const iron = M(0x3a3e42, 0.6, 0.4); add(new THREE.CylinderGeometry(0.22, 0.22, 22, 8), iron, 0, 11, 0, fd); const hook = add(new THREE.TorusGeometry(2, 0.2, 8, 18, Math.PI), iron, -2, 22, 0, fd);
  const cup = new THREE.Group(); cup.position.set(-4, 12, 0); fd.add(cup);
  add(new THREE.CylinderGeometry(0.04, 0.04, 5, 5), iron, 0, 7.6, 0, cup); add(new THREE.CylinderGeometry(1.5, 1.5, 4.4, 20), new THREE.MeshStandardMaterial({ color: 0xdfe8ec, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false }), 0, 2.7, 0, cup); add(new THREE.CylinderGeometry(1.4, 1.4, 2.6, 20), new THREE.MeshStandardMaterial({ color: 0xeef2f2, roughness: 0.1, transparent: true, opacity: 0.5, depthWrite: false }), 0, 1.9, 0, cup);
  add(new THREE.CylinderGeometry(2.6, 2.3, 0.6, 24), M(0xb3312b, 0.5), 0, 0.2, 0, cup); add(new THREE.CylinderGeometry(1.6, 1.6, 0.4, 20), M(0xb3312b, 0.5), 0, 5.0, 0, cup);
  const port = add(new THREE.SphereGeometry(0.45, 12, 8).scale(1, 1, 0.5), M(0xe0b83a), -2.4, 0.4, 0, cup); port.rotation.y = -Math.PI / 2;
  const feeder = { kind: 'feeder', a: -Math.PI / 2, m: { x: 35 - 4 - 2.5, y: 12.4, z: 18 }, rest: 0, g: fd, petal: null };

  // ---------- an oak tree at the edge, with a bush in front holding a tiny nest ----------
  const bark = M(0x5f4b38, 1), oak = new THREE.Group(); oak.position.set(-46, 0, -34); set.add(oak);
  add(new THREE.CylinderGeometry(4.6, 6.4, 60, 12), bark, 0, 30, 0, oak);
  const limb = (x0, y0, z0, x1, y1, z1, r) => add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3((x0 + x1) / 2, y1, (z0 + z1) / 2), new THREE.Vector3(x1, y1, z1)), 12, r, 8), bark, 0, 0, 0, oak);
  limb(0, 14, 0, 20, 19, 12, 1.1); limb(0, 20, 0, -4, 30, 24, 1.3);
  for (let n = 0; n < 16; n++) add(new THREE.IcosahedronGeometry(6 + rnd() * 5, 0), leafMats[n % 3], Math.cos(n * 2.1) * (8 + rnd() * 12), 40 + rnd() * 18, Math.sin(n * 2.1) * (8 + rnd() * 12), oak);
  const acornM = M(0x8a6234, 0.6), capM = M(0x5a4630, 1);
  const acorn = (x, y, z, parent = set) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); add(new THREE.SphereGeometry(0.7, 12, 8).scale(1, 1.25, 1), acornM, 0, 0.8, 0, g); add(new THREE.SphereGeometry(0.78, 12, 6, 0, 6.3, 0, 1.4), capM, 0, 1.0, 0, g); add(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 6), capM, 0, 1.9, 0, g); return g; };
  for (const [x, z] of [[-31, -20], [-36, -14], [-28, -29], [-39, -8]]) acorn(x, 0, z).rotation.z = rnd() * 2;
  const bush = new THREE.Group(); bush.position.set(-36, 0, 4); set.add(bush);
  const twig = (x0, y0, z0, x1, y1, z1, r) => add(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x0, y1, z0), new THREE.Vector3(x1, y1, z1)), 10, r, 6), woodM, 0, 0, 0, bush);
  twig(0, 0, 0, 7, 9, 1, 0.28); twig(0, 0, 0, -3, 13, 4, 0.3); twig(0, 0, 0, 1, 11, -7, 0.25); twig(0, 0, 0, 5, 6, 7, 0.24);
  for (let n = 0; n < 12; n++) add(new THREE.IcosahedronGeometry(1.4 + rnd() * 1.1, 0), leafMats[n % 3], -3 + rnd() * 5, 9 + rnd() * 5, -6 + rnd() * 10, bush);
  // the nest: smaller than half a walnut shell, with two eggs the size of peas
  const nest = new THREE.Group(); nest.position.set(5.2, 9.0, 0.7); bush.add(nest);
  add(new THREE.CylinderGeometry(1.35, 0.8, 1.5, 16), M(0x8d9a78, 1), 0, 0.75, 0, nest); add(new THREE.TorusGeometry(1.2, 0.3, 8, 18).rotateX(Math.PI / 2), M(0xa7ac92, 1), 0, 1.5, 0, nest); add(new THREE.CircleGeometry(1.1, 16).rotateX(-Math.PI / 2), M(0xd8cfb8, 1), 0, 1.35, 0, nest);
  for (const x of [-0.35, 0.4]) add(new THREE.SphereGeometry(0.36, 12, 9).scale(1, 1, 1.4), white, x, 1.6, 0.1, nest);

  // ---------- the rest of the garden, giant: fence, watering can, pots, stepping stones, tall grass ----------
  const n4 = 72, pick = new THREE.InstancedMesh(B(4.2, 20, 0.8), white, n4), tip = new THREE.InstancedMesh(new THREE.ConeGeometry(2.97, 4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.19), white, n4), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), yAx = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (let n = 0; n < n4; n++) { const t = n / n4 * Math.PI * 2, x = Math.sin(t) * 66, z = Math.cos(t) * 66; q4.setFromAxisAngle(yAx, t); pick.setMatrixAt(n, m4.compose(new THREE.Vector3(x, 10, z), q4, one)); tip.setMatrixAt(n, m4.compose(new THREE.Vector3(x, 22, z), q4, one)); }
  for (const im of [pick, tip]) { im.frustumCulled = false; set.add(im); }
  for (const y of [6, 15]) add(new THREE.CylinderGeometry(66.8, 66.8, 1.4, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0xd6d2c4, roughness: 0.9, side: THREE.DoubleSide }), 0, y, 0).castShadow = false;
  const can = new THREE.Group(); can.position.set(38, 0, -24); can.rotation.y = 0.7; set.add(can); const tin = M(0x6f8f8a, 0.4, 0.4);
  add(new THREE.CylinderGeometry(6, 7, 13, 24), tin, 0, 6.5, 0, can); const sp = add(new THREE.CylinderGeometry(0.8, 1.6, 14, 12), tin, -10, 9, 0, can); sp.rotation.z = 0.9; const rose = add(new THREE.CylinderGeometry(2.4, 0.9, 2, 16), tin, -16, 13.6, 0, can); rose.rotation.z = 0.9; add(new THREE.TorusGeometry(5, 0.6, 8, 20, Math.PI), tin, 0, 13, 0, can);
  for (const [x, z, s] of [[24, -34, 1], [33, -36, 0.75]]) { const p = new THREE.Group(); p.position.set(x, 0, z); p.scale.setScalar(s); set.add(p); add(new THREE.CylinderGeometry(6, 4.4, 10, 20), M(0xa8583a, 0.9), 0, 5, 0, p); add(new THREE.CylinderGeometry(6.6, 6.6, 2, 20), M(0xa8583a, 0.9), 0, 10, 0, p); add(new THREE.SphereGeometry(5, 12, 8).scale(1, 0.7, 1), leafMats[0], 0, 12, 0, p); for (let n = 0; n < 9; n++) add(new THREE.SphereGeometry(1.1, 8, 6), M([0xd8b04a, 0xc77a9a, 0xe8e5da][n % 3]), Math.cos(n * 2.2) * 3.6, 13.5 + (n % 3) * 0.8, Math.sin(n * 2.2) * 3.6, p); }
  for (const [x, z, r] of [[3, 8, 4], [0, 19, 4.6], [-5, 31, 4.2], [-2, 43, 4.8]]) add(new THREE.CylinderGeometry(r, r * 1.04, 0.5, 11), M(0x8f8d86, 1), x, 0.2, z);
  const sg = new THREE.Group(); sg.position.set(13, 0, 36); sg.rotation.y = Math.PI + 0.25; set.add(sg); add(B(1, 13, 1), woodM, 0, 6.5, 0, sg); add(B(16, 5, 0.7), woodM, 0, 11.5, 0.6, sg);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.2), new THREE.MeshStandardMaterial({ map: signTex('JASPER’S GARDEN', '#f3efe6', '#7a2430', 1024, 286, 110), roughness: 0.9 })); face.position.set(0, 11.5, 0.97); sg.add(face);
  const bladeM = M(0x6f9a46, 1), blades = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 1, 4).translate(0, 0.5, 0), bladeM, 620); let nb = 0; const e = new THREE.Euler();
  for (let n = 0; n < 3000 && nb < 620; n++) { const x = (rnd() - 0.5) * 120, z = (rnd() - 0.5) * 120, d = Math.hypot(x, z); if (d < 7 || d > 64 || (Math.abs(x + z * 0.05) < 6 && z > 0 && z < 48)) continue; const h = 1.6 + rnd() * 3.2; blades.setMatrixAt(nb++, m4.compose(new THREE.Vector3(x, 0, z), q4.setFromEuler(e.set((rnd() - 0.5) * 0.6, rnd() * 6, (rnd() - 0.5) * 0.6)), new THREE.Vector3(1 + rnd(), h, 1 + rnd()))); }
  blades.count = nb; blades.frustumCulled = false; set.add(blades);
  const dewM = new THREE.MeshStandardMaterial({ color: 0xeaf6fb, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.7 }); for (let n = 0; n < 14; n++) { const t = rnd() * 6.28, d = 9 + rnd() * 30; add(new THREE.SphereGeometry(0.35 + rnd() * 0.3, 12, 9), dewM, Math.cos(t) * d, 0.4, Math.sin(t) * d).castShadow = false; }
  for (const q of [oak, bush, can, fd, nest]) squash(q);
  // a soft lamp for the night garden: fireflies
  const fireM = glow(new THREE.MeshStandardMaterial({ color: 0x3a3a20, emissive: 0xd8ff6a, emissiveIntensity: 0.05 }), 0.05), fireflies = []; for (let n = 0; n < 12; n++) { const f = add(new THREE.SphereGeometry(0.22, 8, 6), fireM, 0, 0, 0); f.castShadow = false; f.visible = false; fireflies.push({ f, a: rnd() * 6.28, r: 12 + rnd() * 30, y: 3 + rnd() * 9, p: rnd() * 6 }); }

  // ---------- neighbors: a bumblebee and a butterfly ----------
  const wingM = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
  const bee = new THREE.Group(); set.add(bee); add(new THREE.SphereGeometry(0.6, 12, 9).scale(0.9, 0.9, 1.2), M(0xd8a92e, 1), 0, 0, 0, bee); add(new THREE.SphereGeometry(0.5, 12, 9), M(0x1f1c18, 1), 0, 0, -0.6, bee); add(new THREE.SphereGeometry(0.32, 10, 8), M(0x1f1c18, 1), 0, 0, 0.75, bee);
  const beeW = [1, -1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.2, 0.45, 0); bee.add(w); const p = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12).scale(1, 0.5, 1).rotateX(-Math.PI / 2), wingM); p.position.x = s * 0.6; w.add(p); return { w, s }; });
  const bfly = new THREE.Group(); set.add(bfly); add(new THREE.CylinderGeometry(0.12, 0.08, 1.6, 8).rotateX(Math.PI / 2), M(0x2a241e), 0, 0, 0, bfly);
  const bwM = new THREE.MeshStandardMaterial({ color: 0xd8832e, roughness: 0.8, side: THREE.DoubleSide }); const bfW = [1, -1].map(s => { const w = new THREE.Group(); bfly.add(w); for (const [x, z, r] of [[0.95, 0.5, 1.05], [0.7, -0.7, 0.8]]) { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 16).rotateX(-Math.PI / 2), bwM); p.position.set(s * x, 0, z); p.castShadow = true; w.add(p); } return { w, s }; });

  return { set, flowers, sprouts, feeder, nest: { x: -36 + 5.2, y: 10, z: 4.7 }, add, woodM, leafM, acorn, bee, beeW, bfly, bfW, fireflies, jay: buildJay(set, add, M), limb: { x: -46 + 20, y: 20.2, z: -34 + 12 } };
}

// ---------- the blue jay: about three times a hummingbird's size, and one of the cleverest birds in the garden ----------
function buildJay(set, add, M) {
  const g = new THREE.Group(); set.add(g);
  const blue = M(0x3f6fae, 0.6), pale = M(0xe4e6e6, 0.9), black = M(0x1c2026, 0.8), deep = M(0x2f5590, 0.6);
  const body = new THREE.Group(); g.add(body);
  add(new THREE.SphereGeometry(2.6, 20, 14).scale(0.95, 1, 1.75), blue, 0, 0, 0, body); add(new THREE.SphereGeometry(2.45, 20, 14).scale(0.9, 0.95, 1.7), pale, 0, -0.45, 0.25, body);
  const head = new THREE.Group(); head.position.set(0, 2.5, 3.6); body.add(head);
  add(new THREE.SphereGeometry(1.75, 18, 14), blue, 0, 0, 0, head); add(new THREE.SphereGeometry(1.62, 18, 14), pale, 0, -0.25, 0.35, head); add(new THREE.ConeGeometry(0.55, 2.0, 10).rotateX(Math.PI / 2), black, 0, -0.1, 2.4, head);
  for (const s of [1, -1]) { add(new THREE.SphereGeometry(0.28, 10, 8), black, s * 1.3, 0.3, 1.15, head); const e = add(new THREE.SphereGeometry(0.09, 8, 6), pale, s * 1.45, 0.42, 1.32, head); e.castShadow = false; }
  add(new THREE.TorusGeometry(1.72, 0.2, 8, 24).rotateX(1.15), black, 0, -0.75, -0.35, head);                              // the black necklace
  const crest = new THREE.Group(); crest.position.set(0, 1.2, -0.4); head.add(crest); add(new THREE.ConeGeometry(0.75, 2.6, 10).translate(0, 1.1, 0), blue, 0, 0, 0, crest);
  const wings = [1, -1].map(s => {
    const w = new THREE.Group(); w.position.set(s * 2.2, 0.8, 1.2); body.add(w);
    add(new THREE.SphereGeometry(1, 14, 10).scale(0.35, 1.5, 3.4), deep, 0, -0.3, -2.0, w);
    for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(0.1, 0.22, 1.1), k % 2 ? pale : black, s * 0.36, -0.2 + k * 0.28, -2.6, w);
    return { w, s };
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.2, -4.0); body.add(tail);
  for (let k = -2; k <= 2; k++) { const f = add(new THREE.BoxGeometry(0.7, 0.12, 5.2), k % 2 ? blue : deep, k * 0.5, 0, -2.2, tail); f.rotation.y = -k * 0.07; add(new THREE.BoxGeometry(0.72, 0.13, 0.5), pale, k * 0.52 + k * 0.28, 0, -4.6, tail); for (let b = 0; b < 4; b++) add(new THREE.BoxGeometry(0.71, 0.14, 0.14), black, k * 0.5 + k * 0.06 * b, 0.005, -1 - b * 0.9, tail); }
  const legs = [1, -1].map(s => { const l = new THREE.Group(); l.position.set(s * 0.9, -2.3, 0.2); body.add(l); add(new THREE.CylinderGeometry(0.16, 0.16, 1.8, 7), black, 0, -0.9, 0, l); for (const a of [-0.5, 0, 0.5]) { const t = add(new THREE.CylinderGeometry(0.1, 0.06, 1.1, 6).rotateX(Math.PI / 2), black, Math.sin(a) * 0.5, -1.75, Math.cos(a) * 0.5, l); t.rotation.y = a; } return l; });
  for (const q of [head, crest, tail, ...wings.map(w => w.w), ...legs]) squash(q);
  return { g, body, head, crest, wings, tail, legs, foot: 4.05 };
}
export { EDGE, TOP, buildGarden };
