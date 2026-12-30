import * as THREE from 'three';
import { glow } from '../world/setup.js';
import { makePerson } from '../people/people.js';
import { squash } from '../world/squash.js';

// Soubien Lake Hotel. Jasper's idea: "Jasper would like a hotel near soubien lake ; he wants to be able to go into as
// the driver of the race car." Soubien Lake is his name for Mirror Lake. The hotel stands on the lake's west shore, three
// floors high, its rooms looking out over the water. A driveway runs from the road to a canopy over the front doors,
// where a doorman waits, so a car can stop out of the rain and its driver can step straight inside. Built at the very
// end of buildValley (inside quietly(), like everything there), so nothing built before it moves. Functions only.
const HOTEL = { x: 29, z: -68, w: 14, d: 11, floors: 10, floor: 3.1, h: 0.9 + 10 * 3.1 };     // ten floors high (Jasper's change: a humongous hotel)
const STOP = { x: 29, z: -59.2 };                // where a car stops, under the canopy, pointing east along the doors
const DOOR = { x: 29, z: HOTEL.z + HOTEL.d / 2 }; // the front doors (the north face, looking at the road)

function buildHotel(V, signTex) {
  const g = new THREE.Group(); g.position.set(HOTEL.x, 0, HOTEL.z); V.set.add(g);
  const M = (c, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const { w, d, h } = HOTEL, N = d / 2, E = w / 2;
  const wall = M(0xe7dfcf, 0.95), trim = M(0x7a2430, 0.7), stone = M(0xb7ad9c, 1), wood = M(0x8a6a45, 0.8), white = M(0xf1efe6), dark = M(0x2c3135, 0.7);
  const win = glow(new THREE.MeshStandardMaterial({ color: 0x3d5568, emissive: 0xffc870, emissiveIntensity: 0.12, roughness: 0.2 }), 0.12);
  // the building: a stone base, cream walls, a maroon band under the roof, and a roof with the boxes that cool the rooms
  add(B(w, 0.9, d), stone, 0, 0.45, 0);
  add(B(w, h - 0.9, d), wall, 0, 0.9 + (h - 0.9) / 2, 0);
  add(B(w + 0.5, 0.5, d + 0.5), trim, 0, h - 0.2, 0);
  for (const [x, z] of [[-4.6, -3.4], [4.6, -3.4]]) add(B(1.6, 0.8, 1.2), M(0x9aa0a6, 0.5, 0.3), x, h + 0.4, z);
  // a landing pad on the roof, like real tall hotels have: an H in a circle (the helicopter can land up here)
  const pad = new THREE.Mesh(new THREE.CircleGeometry(4.2, 36).rotateX(-Math.PI / 2), M(0x55585a, 0.95)); pad.position.set(0, h + 0.03, 1); pad.receiveShadow = true; g.add(pad);
  for (const sx of [-1, 1]) add(B(0.5, 0.012, 3.0), white, sx * 1.0, h + 0.05, 1); add(B(1.6, 0.012, 0.5), white, 0, h + 0.05, 1);
  // the hotel's name in big letters on top, facing the road, so you can see it from all over the valley
  const top = new THREE.Mesh(new THREE.PlaneGeometry(12, 1.5), new THREE.MeshStandardMaterial({ map: signTex('SOUBIEN LAKE HOTEL', '#7a2430', '#f3efe6', 1024, 128, 76), roughness: 0.8 })); top.position.set(0, h + 1.1, N + 0.05); g.add(top);
  add(B(12.2, 1.7, 0.12), trim, 0, h + 1.1, N - 0.03);
  // windows on every side; on the lake side (east) each room has a little balcony with a railing
  for (let f = 0; f < HOTEL.floors; f++) {
    const y = 1.9 + f * HOTEL.floor;
    for (let k = -2; k <= 2; k++) { if (!(f === 0 && Math.abs(k) < 1)) add(B(1.3, 1.4, 0.1), win, k * 2.5, y, N + 0.02).castShadow = false; add(B(1.3, 1.4, 0.1), win, k * 2.5, y, -N - 0.02).castShadow = false; }
    for (let k = -1; k <= 1; k++) {
      add(B(0.1, 1.6, 1.8), win, E + 0.02, y + 0.05, k * 3.3).castShadow = false; add(B(0.1, 1.4, 1.3), win, -E - 0.02, y, k * 3.3).castShadow = false;
      if (f > 0) { add(B(0.9, 0.1, 2.2), stone, E + 0.45, y - 0.9, k * 3.3); add(B(0.05, 0.5, 2.2), white, E + 0.88, y - 0.6, k * 3.3); }
    }
  }
  // the front doors: glass, with a big maroon frame
  add(B(3.2, 2.4, 0.12), win, 0, 1.2 + 0.45, N + 0.05).castShadow = false;
  add(B(3.6, 0.25, 0.2), trim, 0, 3.0, N + 0.08);
  // the canopy over the driveway, so a car can stop right by the doors, out of the rain. The driveway is a loop: in from
  // the road on one side, along under the canopy, and back out on the other side, so nobody ever has to back up.
  const cz = STOP.z - HOTEL.z, road = M(0x6a6b6d, 0.95);
  add(B(11, 0.3, 6.0), trim, 0, 3.4, (N + 11.5) / 2); add(B(11.2, 0.12, 6.2), white, 0, 3.6, (N + 11.5) / 2);
  for (const x of [-4.8, 4.8]) add(B(0.3, 3.4, 0.3), white, x, 1.7, 11.2);
  for (const ry of [0, Math.PI]) { const sg = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.0), new THREE.MeshStandardMaterial({ map: signTex('SOUBIEN LAKE HOTEL', '#7a2430', '#f3efe6', 1024, 128, 76), roughness: 0.8 })); sg.position.set(0, 4.2, 11.56 - (ry ? 0.02 : 0)); sg.rotation.y = ry; g.add(sg); }
  add(B(12, 0.02, 4.6), road, 0, 0.026, cz).castShadow = false;
  for (const x of [-4.4, 4.4]) { add(B(3.4, 0.02, 9), road, x, 0.024, cz + 4.4).castShadow = false; add(B(0.5, 0.012, 1.0), white, x, 0.04, cz + 6.2).castShadow = false; }
  // flower beds at the ends of the canopy
  for (const s of [-1, 1]) { add(B(1.6, 0.35, 0.9), stone, s * 5.8, 0.18, N + 0.6); for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(0.22, 8, 6), M([0xb3312b, 0xe2c46a, 0xd98bb0][k]), s * 5.8 + (k - 1) * 0.5, 0.45, N + 0.6); }
  // all the parts that never move are joined into one shape for each paint, so ten floors of windows cost the iPad little
  // the valet stand and the doorman by the doors, who waves when a car pulls up
  add(B(0.6, 1.0, 0.5), wood, 3.4, 0.5, N + 1.1); add(B(0.7, 0.08, 0.6), dark, 3.4, 1.04, N + 1.1);
  const doorman = makePerson({ shirt: 0x7a2430, pants: 0x2c3135, skin: 0x8c5a3c, hair: 0x1d1b19 }); doorman.position.set(2.3, 0, N + 0.9); g.add(doorman);
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 14), M(0x2c3135), 0, 1.24, 0, doorman); add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 14), M(0x2c3135), 0, 1.18, 0, doorman);
  // a path from the back doors down to the lake shore, and two benches looking at the water
  add(B(6, 0.016, 1.3), M(0xb9b4a6, 0.95), E + 3, 0.025, 0).castShadow = false;
  for (const z of [-2.6, 2.6]) { add(B(0.5, 0.08, 1.6), wood, E + 5.4, 0.45, z); add(B(0.08, 0.5, 1.6), wood, E + 5.15, 0.7, z); }
  // the trees where the hotel stands were cleared to build it
  const m4 = new THREE.Matrix4().makeScale(0, 0, 0), x0 = HOTEL.x - E - 3, x1 = HOTEL.x + E + 8, z0 = HOTEL.z - N - 3, z1 = STOP.z + 10;
  V.trees.forEach((t, i) => { if (t.x > x0 && t.x < x1 && t.z > z0 && t.z < z1) { t.gone = true; for (const im of V.tri) { im.setMatrixAt(i, m4); im.instanceMatrix.needsUpdate = true; } } });
  squash(g);
  return { g, doorman, door: { x: DOOR.x, z: DOOR.z }, stop: { x: STOP.x, z: STOP.z } };
}
// is this spot the hotel itself (its roof is flat: a helicopter can land up there)?
const hotelAt = (x, z) => Math.abs(x - HOTEL.x) < HOTEL.w / 2 && Math.abs(z - HOTEL.z) < HOTEL.d / 2;
// every frame: the doorman waves while someone is pulling up or coming out
function runHotel(Ho, t, wave) { const a = Ho.doorman.userData.arms[1]; a.rotation.x = wave ? -2.6 + Math.sin(t * 7) * 0.3 : 0; }

export { DOOR, HOTEL, STOP, buildHotel, hotelAt, runHotel };
