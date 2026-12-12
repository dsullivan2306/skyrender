import * as THREE from 'three';
import { glow, groundSet } from '../world/setup.js';
import { pineMat } from '../scenery/nature.js';
import { makePerson, signTex } from '../people/people.js';
import { squash } from '../world/squash.js';

// Jasper Raceway: the race car's world (Jasper's idea: "a new car"). One lap of road with a long straight, fast bends
// and slow bends, built the way real tracks are, to keep everyone safe: gravel on the outside of the bends to slow a
// car that slides off, then a soft wall of old tires, and people well back behind it. Functions only; race.js builds it
// the first time he picks the race car. The start line is at (0, 0) and the cars set off toward +z.
// A spot on the lap is `i` (an index into the points, about one step apart) and `off` (how far left of the middle).
const HALF = 5.5, GRAVEL = 14, WALL = 14.6, PIT = { off: 11, z0: -62, z1: -40, z2: 34, z3: 58 };
const GUIDE = [[0, 0], [0, 35], [0, 66], [14, 92], [40, 92], [56, 72], [52, 46], [68, 28], [98, 32], [119, 8], [106, -22], [78, -26], [62, -46], [66, -74], [44, -93], [16, -90], [0, -66], [0, -35]];

function buildTrack(MZ) {
  const set = new THREE.Group(); set.position.z = MZ; groundSet.add(set); set.visible = false;
  let sd = 991; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const M = (c, r = 0.9, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const add = (geo, mat, x, y, z, parent = set) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const white = M(0xf1efe6, 0.8), maroon = M(0x7a2430, 0.8), steel = M(0x8d9196, 0.5, 0.5), dark = M(0x2b2f33, 0.8);

  // ---------- the lap: a smooth closed curve through the guide points ----------
  const curve = new THREE.CatmullRomCurve3(GUIDE.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const L = curve.getLength(), N = Math.round(L), step = L / N;
  curve.arcLengthDivisions = N * 4; curve.updateArcLengths();
  const P = [];
  for (let i = 0; i < N; i++) { const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N); P.push({ x: p.x, z: p.z, yaw: Math.atan2(t.x, t.z), tx: t.x, tz: t.z }); }
  const ix = i => ((Math.round(i) % N) + N) % N, wrapA = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  for (let i = 0; i < N; i++) P[i].k = wrapA(P[ix(i + 3)].yaw - P[ix(i - 3)].yaw) / (6 * step);        // how sharply it bends: + is left
  for (let i = 0; i < N; i++) { let m = 0; for (let j = -14; j <= 8; j++) { const k = P[ix(i + j)].k; if (Math.abs(k) > Math.abs(m)) m = k; } P[i].bend = Math.abs(m) > 0.024 ? -Math.sign(m) : 0; }   // which side the gravel is on (+1 left)
  // how fast a careful driver goes at each spot: slow for the bends, and braking before they start
  for (const p of P) { const c = Math.abs(p.k) - 0.01; p.vmax = c > 0 ? Math.min(24, Math.sqrt(10 / c)) : 24; }
  for (let n = 0; n < 2; n++) for (let i = N - 1; i >= 0; i--) P[i].vmax = Math.min(P[i].vmax, Math.sqrt(P[ix(i + 1)].vmax ** 2 + 2 * 8 * step));
  const at = (i, off, out = {}) => { const p = P[ix(i)]; out.x = p.x + p.tz * off; out.z = p.z - p.tx * off; out.yaw = p.yaw; return out; };
  // the nearest spot on the lap, looking close to the last one (or everywhere, without a hint)
  const nearest = (x, z, hint) => {
    let bi = 0, bd = 1e9;
    const look = i => { const p = P[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } };
    if (hint === undefined) for (let i = 0; i < N; i++) look(i); else for (let j = -16; j <= 16; j++) look(ix(hint + j));
    const p = P[bi]; return { i: bi, off: (x - p.x) * p.tz - (z - p.z) * p.tx };
  };
  // ---------- strips of ground laid along the lap ----------
  const ribbon = (a, b, o0, o1, y, mat, colors) => {            // from spot a to spot b, between two offsets (numbers, or functions of i)
    const pos = [], nor = [], col = [], idx = [], f = (o, i) => typeof o === 'function' ? o(i) : o, q = {};
    for (let i = a; i <= b; i++) {
      for (const o of [o0, o1]) { at(i, f(o, i), q); pos.push(q.x, y, q.z); nor.push(0, 1, 0); if (colors) { const c = colors[Math.floor(i / 2) % 2]; col.push(c.r, c.g, c.b); } }
      if (i > a) { const n = (i - a) * 2; if (f(o1, i) > f(o0, i)) idx.push(n - 2, n, n - 1, n - 1, n, n + 1); else idx.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; set.add(m); return m;
  };
  const road = new THREE.MeshStandardMaterial({ color: 0x55575a, roughness: 0.95 }), line = new THREE.MeshStandardMaterial({ color: 0xf1efe6, roughness: 0.8 });
  const gravelM = new THREE.MeshStandardMaterial({ color: 0x9c8a64, roughness: 1 }), kerbM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  ribbon(0, N, -HALF, HALF, 0.04, road);
  for (const s of [1, -1]) ribbon(0, N, s * (HALF - 0.22), s * (HALF - 0.08), 0.052, line);
  // stretches of the lap where something is true
  const stretches = ok => { const out = []; let a = -1; for (let i = 0; i <= N; i++) { const y = i < N && ok(P[i]); if (y && a < 0) a = i; if (!y && a >= 0) { if (i - a > 4) out.push([a, i - 1]); a = -1; } } return out; };
  const kc = [new THREE.Color(0x8a2a36), new THREE.Color(0xe8e5da)];
  for (const s of [1, -1]) for (const [a, b] of stretches(p => p.k * s > 0.018)) ribbon(a, b, s * HALF, s * (HALF + 0.9), 0.05, kerbM, kc);       // the inside of each bend
  const tires = [];
  for (const s of [1, -1]) for (const [a, b] of stretches(p => p.bend === s)) {
    ribbon(a, b, s * HALF, s * (HALF + 0.7), 0.05, kerbM, kc);
    ribbon(a, b, s * (HALF + 0.7), s * GRAVEL, 0.02, gravelM);
    for (let i = a; i <= b; i++) tires.push({ i, off: s * WALL });
  }
  // the tire wall, two tires high: soft, so it squashes instead of stopping a car hard
  const tireGeo = new THREE.TorusGeometry(0.36, 0.17, 6, 12).rotateX(Math.PI / 2), tireIM = new THREE.InstancedMesh(tireGeo, M(0x232323, 0.95), tires.length * 2);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), q = {};
  tires.forEach((t, n) => { at(t.i, t.off, q); for (let k = 0; k < 2; k++) tireIM.setMatrixAt(n * 2 + k, m4.compose(new THREE.Vector3(q.x, 0.18 + k * 0.34, q.z), q4, one)); }); tireIM.frustumCulled = false; tireIM.castShadow = true; set.add(tireIM);

  // ---------- the start line, the gantry with its five lights, and the grid ----------
  const ck = document.createElement('canvas'); ck.width = 256; ck.height = 48; { const g = ck.getContext('2d'); for (let a = 0; a < 16; a++) for (let b = 0; b < 3; b++) { g.fillStyle = (a + b) % 2 ? '#22262a' : '#f1efe6'; g.fillRect(a * 16, b * 16, 16, 16); } }
  const start = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(ck), roughness: 0.9 })); start.position.set(0, 0.056, 2.2); start.receiveShadow = true; set.add(start);
  for (let n = 0; n < 4; n++) { const x = n % 2 ? -2.4 : 2.4, z = -2.4 - n * 7; for (const w of [[2.6, 0.12, 0, 2.3], [0.12, 1.2, -1.24, 1.7], [0.12, 1.2, 1.24, 1.7]]) add(B(w[0], 0.01, w[1]), white, x + w[2], 0.056, z + w[3]).castShadow = false; }
  const gan = new THREE.Group(); gan.position.z = 14; set.add(gan);
  for (const x of [-7.6, 7.6]) add(B(0.4, 7.4, 0.4), steel, x, 3.7, 0, gan);
  add(B(15.6, 1.5, 0.3), maroon, 0, 7, 0, gan);
  const face = (w, h, mat, x, y, z, ry, parent) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m; };
  const nameM = new THREE.MeshStandardMaterial({ map: signTex('JASPER RACEWAY', '#7a2430', '#f3efe6', 1024, 128, 92), roughness: 0.8 });
  face(11, 1.3, nameM, 0, 7, -0.16, Math.PI, gan); face(11, 1.3, nameM, 0, 7, 0.16, 0, gan);
  add(B(6.4, 0.9, 0.24), dark, 0, 5.7, 0, gan);
  const lights = []; for (let n = 0; n < 5; n++) { const mat = new THREE.MeshStandardMaterial({ color: 0x3a1414, emissive: 0xff2a1a, emissiveIntensity: 0, roughness: 0.4 }); const l = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), mat); l.position.set(2.4 - n * 1.2, 5.7, -0.13); l.rotation.y = Math.PI; gan.add(l); lights.push(mat); }

  // ---------- the pit lane on the inside of the straight, and the garages ----------
  const zOf = i => { const p = P[ix(i)]; return Math.abs(p.x) < 3 ? p.z : 1e3; };
  const sm = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const pitOff = z => PIT.off * sm((z - PIT.z0) / (PIT.z1 - PIT.z0)) * (1 - sm((z - PIT.z2) / (PIT.z3 - PIT.z2)));
  const ia = nearest(0, PIT.z0).i, ib = nearest(0, PIT.z3).i + N;
  const pz = i => pitOff(zOf(i));
  ribbon(ia, ib, i => Math.max(HALF - 1, pz(i) - 2.2), i => Math.max(HALF - 0.5, pz(i) + 2.6), 0.035, road);
  add(B(0.3, 0.9, 60), white, 7.4, 0.45, -3).castShadow = true;                    // the wall between the pit lane and the track
  add(B(0.32, 0.18, 60), maroon, 7.4, 0.9, -3);
  add(B(10, 0.02, 64), M(0x707274, 0.95), 17.6, 0.03, -3);
  const box = new THREE.Group(); box.position.set(PIT.off, 0, 0); set.add(box);
  for (const z of [-3.6, 3.6]) add(B(3.6, 0.012, 0.16), M(0xc9a24a), 0, 0.058, z, box).castShadow = false;
  const bld = new THREE.Group(); bld.position.set(22.6, 0, -3); set.add(bld);
  add(B(8, 4.2, 56), M(0xe4dfd2), 0, 2.1, 0, bld); add(B(8.6, 0.4, 56.6), maroon, 0, 4.3, 0, bld);
  const door = M(0x5b6166, 0.6), inside = glow(new THREE.MeshStandardMaterial({ color: 0x4a4238, emissive: 0xffc870, emissiveIntensity: 0.2 }), 0.2);
  for (let n = 0; n < 6; n++) { const z = -22 + n * 9; add(B(0.1, 2.9, 5.6), n === 2 ? inside : door, -4.02, 1.45, z, bld); }
  face(9, 1.0, new THREE.MeshStandardMaterial({ map: signTex('SKYRENDER PIT', '#f3efe6', '#7a2430', 1024, 118, 84), roughness: 0.8 }), -4.06, 3.55, 2.4, -Math.PI / 2, bld);
  // the pit crew: one for each wheel, one for each jack, and one who says stop and go
  const crew = [[0x7a2430, 0xd9a47a, 0x2d2a26], [0x7a2430, 0x6b4630, 0x1d1b19], [0x7a2430, 0xf0c8a0, 0x6b4a2a], [0x7a2430, 0x8c5a3c, 0x2d2a26], [0x3a3e42, 0xd9a47a, 0xa9805a], [0x3a3e42, 0x6b4630, 0x1d1b19], [0xd8b04a, 0xf0c8a0, 0x2d2a26]].map(([shirt, skin, hair]) => {
    const p = makePerson({ shirt, pants: 0x2d3440, skin, hair }); const cap = add(new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, 1.45), M(0xe8e7e2, 0.5), 0, 1.09, 0, p); cap.castShadow = false; p.scale.setScalar(1.15); set.add(p); return p;
  });
  const paddle = add(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20).rotateX(Math.PI / 2), M(0xb3312b), 0, 1.75, 0.3, crew[6]); add(B(0.04, 1.1, 0.04), dark, 0, 1.15, 0.3, crew[6]);
  const spare = new THREE.Group(); spare.position.set(5.4, 0, 4.6); box.add(spare); for (let n = 0; n < 4; n++) { const t = add(new THREE.CylinderGeometry(0.5, 0.5, 0.4, 20), M(0x232323, 0.95), 0, 0.22 + n * 0.42, 0, spare); t.castShadow = true; }

  // ---------- the grandstand ----------
  const st = new THREE.Group(); st.position.set(-15, 0, 4); set.add(st);
  const rows = 6, per = 22;
  for (let r = 0; r < rows; r++) add(B(1.5, 0.7 * (r + 1), 40), M(0xb9b4a6, 0.95), -r * 1.5, 0.35 * (r + 1), 0, st);
  add(B(rows * 1.5 + 2.4, 0.3, 42), maroon, -3.6, 7.6, 0, st); for (const z of [-19, 0, 19]) add(B(0.3, 7.6, 0.3), steel, -8.4, 3.8, z, st);
  add(B(0.16, 1.1, 42), white, 1.5, 0.55, 0, st);
  const people = []; for (let r = 0; r < rows; r++) for (let n = 0; n < per; n++) if (rnd() < 0.8) people.push({ x: -r * 1.5, y: 0.7 * (r + 1), z: -18.6 + n * 1.77 + rnd() * 0.5, ph: rnd() * 6.28 });
  const bodyIM = new THREE.InstancedMesh(B(0.42, 0.62, 0.42), new THREE.MeshStandardMaterial({ roughness: 0.9 }), people.length), headIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.9 }), people.length);
  const shirts = [0x3f6e9a, 0x7a2430, 0xd9a93a, 0x5d8a43, 0x8a6a45, 0xe8e7e2, 0x56624a].map(c => new THREE.Color(c)), skins = [0xd9a47a, 0x8c5a3c, 0xf0c8a0, 0x6b4630].map(c => new THREE.Color(c));
  people.forEach((p, n) => { bodyIM.setColorAt(n, shirts[Math.floor(rnd() * 7)]); headIM.setColorAt(n, skins[Math.floor(rnd() * 4)]); });
  for (const im of [bodyIM, headIM]) { im.frustumCulled = false; st.add(im); }
  const seat = (t, cheer) => { people.forEach((p, n) => { const y = p.y + Math.max(0, Math.sin(t * 7 + p.ph)) * 0.35 * cheer; bodyIM.setMatrixAt(n, m4.makeTranslation(p.x, y + 0.31, p.z)); headIM.setMatrixAt(n, m4.makeTranslation(p.x, y + 0.78, p.z)); }); bodyIM.instanceMatrix.needsUpdate = headIM.instanceMatrix.needsUpdate = true; };
  seat(0, 0);

  // ---------- helpers along the lap: braking boards, flag marshals, floodlights ----------
  const turns = stretches(p => Math.abs(p.k) > 0.024).filter(([a, b]) => b - a > 10);
  const boardAt = (i, off, txt) => { const c = at(i, off, {}), g = new THREE.Group(); g.position.set(c.x, 0, c.z); g.rotation.y = c.yaw + Math.PI; set.add(g); add(B(0.1, 1.2, 0.1), steel, 0, 0.6, -0.05, g); face(1.3, 1.3, new THREE.MeshStandardMaterial({ map: signTex(txt, '#f3efe6', '#22262a', 128, 128, 100), roughness: 0.8, side: THREE.DoubleSide }), 0, 1.6, 0, 0, g); };
  for (const n of [3, 2, 1]) boardAt(turns[0][0] - n * 11, -7.4, String(n));
  const flagM = new THREE.MeshStandardMaterial({ color: 0xe0b82e, roughness: 0.8, side: THREE.DoubleSide });
  const marshals = turns.map(([a, b]) => {
    const i = Math.round((a + b) / 2), s = P[ix(i)].bend || 1, c = at(i, s * 18, {}), p = makePerson({ shirt: 0xe0762e, pants: 0xe0762e, skin: 0xd9a47a, hair: 0x2d2a26 });
    p.position.set(c.x, 0, c.z); p.rotation.y = c.yaw - s * Math.PI / 2; set.add(p);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6).translate(0.45, 0, 0), flagM); const hand = p.userData.arms[1]; add(new THREE.CylinderGeometry(0.015, 0.015, 1, 6), dark, 0, -0.75, 0, hand); fl.position.set(0, -1.0, 0); hand.add(fl);
    return { p, i, fl };
  });
  const lampM = glow(new THREE.MeshStandardMaterial({ color: 0xf3efe2, emissive: 0xfff0d0, emissiveIntensity: 0.3 }), 0.3);
  for (let n = 0; n < 12; n++) { const i = Math.round(n * N / 12 + 8), s = P[ix(i)].bend || 1, c = at(i, -s * 12, {}); if (Math.abs(c.x - 16) < 14 && Math.abs(c.z) < 40) continue; add(B(0.18, 9, 0.18), steel, c.x, 4.5, c.z); const h = add(B(1.8, 0.5, 0.3), lampM, c.x, 9.1, c.z); h.rotation.y = c.yaw + Math.PI / 2; h.castShadow = false; }
  // trees all around, never near the road
  const trees = [];
  for (let n = 0; n < 1600 && trees.length < 210; n++) {
    const x = -70 + rnd() * 270, z = -150 + rnd() * 300, s = 0.9 + rnd() * 1.3;
    if (P.some((p, i) => i % 4 === 0 && (p.x - x) ** 2 + (p.z - z) ** 2 < 24 * 24) || (Math.abs(x - 16) < 22 && Math.abs(z) < 44) || (x < 0 && x > -32 && Math.abs(z) < 30)) continue;
    trees.push({ x, z, s });
  }
  const tall = [[new THREE.CylinderGeometry(0.12, 0.16, 0.8, 6), M(0x5a4636, 1), 0.4], [new THREE.ConeGeometry(0.9, 2.2, 7), pineMat, 1.8], [new THREE.ConeGeometry(0.7, 1.6, 7), pineMat, 2.6]];
  for (const [geo, mat, y] of tall) { const im = new THREE.InstancedMesh(geo, mat, trees.length); im.frustumCulled = false; trees.forEach((t, n) => im.setMatrixAt(n, m4.compose(new THREE.Vector3(t.x, y * t.s, t.z), q4, new THREE.Vector3(t.s, t.s, t.s)))); set.add(im); }

  for (const g of [set, gan, bld, st]) squash(g);
  return { set, P, N, L, step, ix, at, nearest, pitOff, zOf, turns, lights, crew, seat, marshals, flagM, road, stand: { x: -15, z: 4 } };
}

// another race car: the same kind of car in another color, a friend to race with
function buildFriend(color, number) {
  const g = new THREE.Group();
  const M = (c, r = 0.5, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const body = M(color), dark = M(0x22262a, 0.8), rub = M(0x1b1b1b, 0.95), white = M(0xe8e7e2);
  const add = (geo, mat, x, y, z, p = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; p.add(m); return m; };
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  add(B(0.9, 0.5, 3.0), body, 0, 0.55, -0.4); add(new THREE.CylinderGeometry(0.16, 0.45, 2.2, 14).rotateX(Math.PI / 2), body, 0, 0.5, 2.1);
  for (const s of [1, -1]) add(B(0.6, 0.45, 2.0), body, s * 0.72, 0.42, -0.4);
  add(B(0.5, 0.5, 1.4), body, 0, 0.95, -1.0); add(B(2.2, 0.06, 0.6), white, 0, 0.28, 2.9); add(B(2.1, 0.07, 0.5), white, 0, 1.35, -2.0); for (const s of [1, -1]) add(B(0.05, 0.6, 0.6), body, s * 1.05, 1.2, -2.0);
  add(B(0.5, 0.06, 0.9), dark, 0, 0.81, 0.35); add(new THREE.SphereGeometry(0.2, 16, 12), white, 0, 1.0, 0.25); add(B(0.24, 0.08, 0.1), dark, 0, 1.02, 0.4);
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: signTex(String(number), '#f3efe6', '#22262a', 128, 128, 100), roughness: 0.8 })); num.position.set(0, 1.21, -1.0); num.rotation.y = Math.PI; g.add(num);
  const wheels = [];
  for (const [x, z, w] of [[1, 1.55, 0.36], [-1, 1.55, 0.36], [1.05, -1.6, 0.46], [-1.05, -1.6, 0.46]]) { const wg = new THREE.Group(); wg.position.set(x, 0.5, z); g.add(wg); add(new THREE.CylinderGeometry(0.5, 0.5, w, 20).rotateZ(Math.PI / 2), rub, 0, 0, 0, wg); add(B(w + 0.02, 0.5, 0.08), white, 0, 0, 0, wg); wheels.push(wg); }
  squash(g); for (const w of wheels) squash(w);
  // the driver's arm, tucked inside: after a crash it comes up out of the cockpit, thumb up
  const arm = new THREE.Group(); arm.position.set(0.32, 0.95, 0.25); arm.visible = false; g.add(arm);
  add(B(0.12, 0.55, 0.12), body, 0, 0.27, 0, arm); add(new THREE.SphereGeometry(0.1, 10, 8), white, 0, 0.6, 0, arm);
  return { g, wheels, arm, paint: color };
}
export { HALF, GRAVEL, PIT, WALL, buildFriend, buildTrack };
