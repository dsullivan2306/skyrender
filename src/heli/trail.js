import * as THREE from 'three';

// Lookout Trail: the way up Lookout Mountain for anything with wheels or tracks (or feet). Straight up the side is far
// too steep, so the trail does what real mountain roads do: it winds around the mountain, climbing a little at a time.
// The way is much longer, but never steep. It starts on the side that looks toward home: a flat shelf of packed dirt
// with a stone wall on the downhill side, maroon paint marks on posts to show the way (like the paint blazes on real
// trails), a trailhead sign at the bottom and a survey marker on top (a brass disk that tells mapmakers exactly how
// high the top is). Functions only; buildValley calls buildTrail at the very end, so nothing built before it changes.
const HIGH = 8;      // up here a fall is a long one (Jasper's idea: only a high fall means the hospital)
const HALF = 1.85, GRADE = 0.3, TURN_R = 2.9;

// the mountain's smooth shape (the same one groundAt uses)
const smooth = (M, r) => r >= M.r ? 0 : r <= M.top ? M.h : M.h * Math.pow((r - M.r) / (M.top - M.r), 1 / 0.75);
const slope = (M, r) => Math.max(0.05, (smooth(M, r - 0.25) - smooth(M, r + 0.25)) / 0.5);

function buildTrail(M, mtn, rock, signTex) {
  // the real rock surface, with its bumps: measured straight down
  const probe = new THREE.Mesh(rock.geometry), ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
  probe.updateMatrixWorld(true);
  const rockAt = (x, z) => { from.set(x, M.h + 10, z); ray.set(from, down); const hit = ray.intersectObject(probe)[0]; return hit ? hit.point.y : 0; };
  // snow lies near the top in winter and spring: the trail runs over it too
  const snowAt = r => r < M.top + 0.35 || r > M.top + 4.2 ? 0 : M.h - 0.05 - (r - M.top - 0.35) / 3.85 * 4.2;

  // wind up and around: climb GRADE on every step
  const face = Math.atan2(-M.z, -M.x);                     // start on the side that looks toward home
  const pts = [], turns = [];
  let r = M.r + 2.5, a = face - 0.35;
  const ds = 0.5;
  pts.push({ x: Math.cos(a) * (M.r + 6), z: Math.sin(a) * (M.r + 6) });   // the trailhead, out on the flat
  while (r > M.top + 0.2 && pts.length < 2000) {
    const dr = Math.min(ds * 0.95, GRADE * ds / slope(M, r));
    r -= dr; a += Math.sqrt(ds * ds - dr * dr) / r;
    pts.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
  }
  for (let k = 1; k <= 6; k++) pts.push({ x: Math.cos(a) * (r - k * 0.5), z: Math.sin(a) * (r - k * 0.5) });   // onto the flat top

  // how high: the smooth slope, raised wherever the bumpy rock (or snow) pokes up through the width of the trail
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    let tx = q.x - o.x, tz = q.z - o.z; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    p.nx = -tz; p.nz = tx;
    let y = smooth(M, Math.hypot(p.x, p.z));
    for (const w of [-HALF, -HALF / 2, 0, HALF / 2, HALF]) { const x = p.x + p.nx * w, z = p.z + p.nz * w, rr = Math.hypot(x, z); if (rr < M.r) y = Math.max(y, rockAt(x, z) + 0.06, snowAt(rr) + 0.06); }
    p.y = Math.min(M.h, y);
  }
  // never steeper than GRADE going up: lift earlier spots where a later bump would make a steep step
  const step = i => Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
  for (let i = pts.length - 2; i >= 0; i--) pts[i].y = Math.max(pts[i].y, pts[i + 1].y - GRADE * 1.25 * step(i));
  for (let i = 1; i < pts.length; i++) pts[i].y = Math.max(pts[i].y, pts[i - 1].y);           // always climbing
  pts[pts.length - 1].y = M.h;
  for (let i = pts.length - 7; i < pts.length; i++) pts[i].y = Math.min(pts[i].y, M.h);

  // ---------- what it looks like ----------
  const g = new THREE.Group(); mtn.add(g);
  const dirt = new THREE.MeshStandardMaterial({ color: 0xa48a64, roughness: 1 }), stone = new THREE.MeshStandardMaterial({ color: 0x77716a, roughness: 1, flatShading: true });
  const top = [], side = [];
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    const L = [p.x + p.nx * HALF, p.y + 0.02, p.z + p.nz * HALF], R = [p.x - p.nx * HALF, p.y + 0.02, p.z - p.nz * HALF];
    const L2 = [q.x + q.nx * HALF, q.y + 0.02, q.z + q.nz * HALF], R2 = [q.x - q.nx * HALF, q.y + 0.02, q.z - q.nz * HALF];
    quad(top, L, L2, R2, R);
    // the stone wall holds the trail up on the downhill side (whichever edge is farther out)
    const outL = Math.hypot(L[0], L[2]) > Math.hypot(R[0], R[2]);
    const e1 = outL ? L : R, e2 = outL ? L2 : R2, b1 = [e1[0], Math.max(0, smooth(M, Math.hypot(e1[0], e1[2])) - 1.2), e1[2]], b2 = [e2[0], Math.max(0, smooth(M, Math.hypot(e2[0], e2[2])) - 1.2), e2[2]];
    quad(side, e1, b1, b2, e2); quad(side, e1, e2, b2, b1);
  }
  const mesh = (arr, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.castShadow = mat === stone; g.add(m); return m; };
  mesh(top, dirt); mesh(side, stone);
  // a wide, flat spot at every switchback, for turning around
  const pads = turns.map(i => { const p = pts[i]; const d = new THREE.Mesh(new THREE.CylinderGeometry(TURN_R, TURN_R, 1.4, 20), stone); d.position.set(p.x, p.y - 0.68, p.z); d.receiveShadow = d.castShadow = true; g.add(d);
    const lid = new THREE.Mesh(new THREE.CircleGeometry(TURN_R, 20).rotateX(-Math.PI / 2), dirt); lid.position.set(p.x, p.y + 0.025, p.z); lid.receiveShadow = true; g.add(lid);
    return { x: p.x, z: p.z, y: p.y, i }; });
  // maroon paint marks on posts show the way, like the paint blazes on real trails
  const postM = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }), blazeM = new THREE.MeshStandardMaterial({ color: 0x7a2430, roughness: 0.8 });
  for (let i = 0; i < pts.length - 6; i += 24) {
    const p = pts[i], side2 = Math.hypot(p.x + p.nx, p.z + p.nz) > Math.hypot(p.x - p.nx, p.z - p.nz) ? 1 : -1, x = p.x + p.nx * (HALF + 0.5) * side2 * (i === 0 ? -1 : 1), z = p.z + p.nz * (HALF + 0.5) * side2 * (i === 0 ? -1 : 1);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 0.14), postM); post.position.set(x, p.y + 0.6, z); post.castShadow = true; g.add(post);
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), blazeM); blaze.position.set(x, p.y + 1.0, z); g.add(blaze);
  }
  // the trailhead sign, at the bottom
  const p0 = pts[0], sign = new THREE.Group(); sign.position.set(p0.x - p0.nx * 3.2, 0, p0.z - p0.nz * 3.2); sign.rotation.y = Math.atan2(-(M.x + sign.position.x), -(M.z + sign.position.z)); g.add(sign);   // facing home
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), postM); leg.position.set(sx * 1.2, 1.2, 0); leg.castShadow = true; sign.add(leg); }
  const face2 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.1), new THREE.MeshStandardMaterial({ map: signTex('LOOKOUT TRAIL', '#7a2430', '#f3efe6', 1024, 400, 104), roughness: 0.85 })); face2.position.set(0, 1.85, 0.11); sign.add(face2);
  const back = (w, h, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), postM); m.position.set(0, y, z); m.castShadow = true; parent.add(m); }; back(2.8, 1.1, 1.85, 0.08, sign);   // plain wood behind
  // where the trail gets high, a warning sign like the yellow ones on real mountain roads, facing anyone coming up
  const hi = pts[pts.findIndex(p => p.y >= HIGH)], out = Math.hypot(hi.x + hi.nx, hi.z + hi.nz) > Math.hypot(hi.x - hi.nx, hi.z - hi.nz) ? 1 : -1, warn = new THREE.Group();
  warn.position.set(hi.x + hi.nx * (HALF + 0.7) * out, hi.y, hi.z + hi.nz * (HALF + 0.7) * out); warn.rotation.y = Math.atan2(-hi.nz, hi.nx); g.add(warn);
  const leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.6, 0.14), postM); leg2.position.y = 0.7; leg2.castShadow = true; warn.add(leg2);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.8), new THREE.MeshStandardMaterial({ map: signTex('HIGH UP!', '#c9a03a', '#2d2a26', 1024, 410, 170), roughness: 0.85 })); plate.position.set(0, 1.75, 0.13); warn.add(plate); back(2.0, 0.8, 1.75, 0.1, warn);
  // the survey marker on top: a brass disk set in the rock
  const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0xb08d3a, roughness: 0.35, metalness: 0.8 })); disk.position.set(2.6, M.h + 0.04, -3.2); g.add(disk);

  return { pts: pts.map(p => ({ x: p.x + M.x, z: p.z + M.z, y: p.y })), pads: pads.map(p => ({ ...p, x: p.x + M.x, z: p.z + M.z })), half: HALF, turnR: TURN_R, group: g, marker: { x: 2.6 + M.x, z: -3.2 + M.z } };
}

// Is this spot on the trail? Then how high it is, how far along (0 at the bottom, 1 at the top), and whether it's a switchback
function trailAt(T, x, z) {
  if (!T) return null;
  let best = null;
  for (const p of T.pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < T.turnR) return { y: p.y, u: p.i / (T.pts.length - 1), i: p.i, turn: true }; }
  const P = T.pts;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], vx = b.x - a.x, vz = b.z - a.z, l2 = vx * vx + vz * vz || 1;
    const k = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / l2)), px = a.x + vx * k, pz = a.z + vz * k, d = Math.hypot(x - px, z - pz);
    if (d < T.half && (!best || d < best.d)) best = { d, y: a.y + (b.y - a.y) * k, u: (i + k) / (P.length - 1), i };
  }
  return best && { y: best.y, u: best.u, i: best.i, turn: false };
}

export { buildTrail, HIGH, trailAt };
