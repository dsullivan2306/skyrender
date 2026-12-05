import * as THREE from 'three';
import { sfx } from '../audio/audio.js';
import { say } from '../game/state.js';
import { quietly } from '../rig/rig.js';
import { groundAt, LAKE } from './valley.js';

// Name this place: wherever the helicopter lands or the tank stops in Jasper's Valley, he can name the spot, and a
// wooden signpost goes up there with his name on it. Explorers have always named the places they find, so other people
// can find them again: that's how places get onto maps. The names are kept only on this iPad (localStorage), never
// sent anywhere. Coming back near a sign, the caption says welcome. Functions only; built the first time it's needed.
const KEY = 'skyrender-places', MAX = 16, NEAR = 7;
let signs = null, set = null, dlg = null, here = null, greeted = null, V = null;
const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(p => p && typeof p.name === 'string' && isFinite(p.x) && isFinite(p.z)) : []; } catch { return []; } };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(signs.map(s => ({ x: s.x, z: s.z, a: s.a, name: s.name })))); } catch { /* private browsing: not remembered */ } };

// the board: his words in dark paint on light wood, the same on both faces
function boardTex(name) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#c9a46e'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = 'rgba(90,60,30,0.25)'; g.lineWidth = 3; for (let y = 22; y < 160; y += 34) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y - 6, 340, y + 6, 512, y - 2); g.stroke(); }
  g.strokeStyle = '#7a2430'; g.lineWidth = 10; g.strokeRect(5, 5, 502, 150);
  g.fillStyle = '#2d2a26'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let size = 78; g.font = `700 ${size}px "Karla", "Helvetica Neue", Arial, sans-serif`;
  while (g.measureText(name).width > 460 && size > 28) { size -= 4; g.font = `700 ${size}px "Karla", "Helvetica Neue", Arial, sans-serif`; }
  g.fillText(name, 256, 84);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}
let wood = null;
function makeSign(p) { return quietly(() => makeSign0(p)); }      // their own random numbers, so nothing else in the toy shifts
function makeSign0(p) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), wood); post.position.y = 1.3; post.castShadow = true; g.add(post);
  const mat = new THREE.MeshStandardMaterial({ map: boardTex(p.name), roughness: 0.85 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.82, 0.08), [wood, wood, wood, wood, mat, mat]); board.position.y = 2.25; board.castShadow = true; g.add(board);
  g.position.set(p.x, groundAt(V, p.x, p.z).y, p.z); g.rotation.y = p.a;
  set.add(g);
  return { ...p, g, mat };
}
function build(v) { quietly(() => build0(v)); }
function build0(v) {
  V = v; wood = new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }); set = new THREE.Group(); V.set.add(set);
  signs = load().slice(0, MAX).map(makeSign);
}

// the little window where he types the name
function dialog() {
  if (dlg) return dlg;
  const el = document.createElement('div'); el.id = 'placeDlg'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Name this place');
  el.innerHTML = '<p class="ideas-title">What do you call this place?</p><input class="ideas-text place-name" maxlength="24" autocomplete="off" aria-label="The name of this place"><p class="place-tip">Explorers name the places they find, so everyone can find them again.</p><div class="ideas-actions place-acts"><button type="button" class="place-down">Take the sign down</button><button type="button" class="place-no">Not now</button><button type="button" class="place-ok ideas-send">Put up the sign</button></div>';
  document.body.append(el);
  const input = el.querySelector('input'), ok = el.querySelector('.place-ok'), no = el.querySelector('.place-no'), down = el.querySelector('.place-down');
  const close = () => { el.hidden = true; input.blur(); };
  ok.addEventListener('click', () => { const name = input.value.trim().replace(/\s+/g, ' '); if (!name) { input.focus(); return; } put(name); close(); });
  no.addEventListener('click', close);
  down.addEventListener('click', () => { remove(); close(); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } if (e.key === 'Escape') close(); e.stopPropagation(); });
  dlg = { el, input, down };
  return dlg;
}
const nearest = () => { let best = null; for (const s of signs) { const d = Math.hypot(s.x - here.x, s.z - here.z); if (d < NEAR && (!best || d < best.d)) best = { s, d }; } return best && best.s; };

// put the sign beside the toy, facing it, somewhere it can stand: on dry ground, not in the lake
function spot() {
  const lx = Math.cos(here.yaw), lz = -Math.sin(here.yaw), fx = Math.sin(here.yaw), fz = Math.cos(here.yaw);
  for (const [dx, dz] of [[lx * 3.6, lz * 3.6], [-lx * 3.6, -lz * 3.6], [fx * 4.2, fz * 4.2], [-fx * 4.2, -fz * 4.2]]) {
    const x = here.x + dx, z = here.z + dz, g = groundAt(V, x, z);
    if (g.kind === 'water' || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 1 || g.kind === 'trees') continue;
    if (here.place && g.place !== here.place) continue;            // up on a roof or a mountaintop, the sign stays up there too
    return { x, z, a: Math.atan2(here.x - x, here.z - z) };
  }
  return null;
}
function put(name) {
  const old = nearest();
  if (old) { old.name = name; old.mat.map.dispose(); old.mat.map = quietly(() => boardTex(name)); old.mat.needsUpdate = true; }
  else {
    const p = spot(); if (!p) { say('No room for a sign right here. Try somewhere else', 2.6); return; }
    if (signs.length >= MAX) { const gone = signs.shift(); set.remove(gone.g); }
    signs.push(makeSign({ ...p, name }));
  }
  store(); greeted = name; sfx.thump();
  say(old ? 'The sign says ' + name + ' now' : 'This place is called ' + name + '! Now everyone can find it again', 3.6);
}
function remove() {
  const s = nearest(); if (!s) return;
  set.remove(s.g); signs.splice(signs.indexOf(s), 1); store(); greeted = null;
  say('The sign comes down', 1.8);
}

// Every frame, from the helicopter or the tank: where it is, and whether it's stopped somewhere a sign could go.
function runPlaces(v, at, can) {
  if (!signs) build(v);
  here = at;
  const near = nearest();
  if (near && greeted !== near.name && !(dlg && !dlg.el.hidden)) { greeted = near.name; say('Welcome to ' + near.name + '!', 2.6); }
  if (!near && signs.every(s => Math.hypot(s.x - at.x, s.z - at.z) > NEAR * 1.8)) greeted = null;
  const b = document.querySelector('#acts [data-id="name"]');
  if (b) { b.hidden = !can; const t = near ? 'Rename this place' : 'Name this place'; if (b.textContent !== t) b.textContent = t; }
  if (!can && dlg && !dlg.el.hidden) dlg.el.hidden = true;
}
function namePlace() {
  const d = dialog(), near = nearest();
  d.input.value = near ? near.name : ''; d.down.hidden = !near; d.el.hidden = false;
  setTimeout(() => d.input.focus(), 0);
}
function hidePlaces() { if (dlg) dlg.el.hidden = true; const b = document.querySelector('#acts [data-id="name"]'); if (b) b.hidden = true; }

window.__places = { get list() { return signs ? signs.map(s => ({ x: s.x, z: s.z, name: s.name })) : load(); } };

export { hidePlaces, namePlace, runPlaces };
