// The tank's controls on the screen. Every tank turns the same way: one track runs faster than the other. Older tanks
// (and bulldozers) gave the driver two levers, one for each track. Newer tanks give the driver a handlebar instead,
// and the transmission works out each track's speed. So there's a drive stick (push it the way you want to go; it
// springs back to stop), and the two track levers move by themselves to show what each track is doing. "Two levers"
// switches to the old way: the levers are his, they stay where he leaves them, and the middle notch is stop.
// On the right, buttons turn the turret. Page only, no 3D. Built the first time Jasper picks the tank.
const TURN = 0.6;          // how much the stick can slow one track and speed up the other
function buildTankControls(C) {
  C.mode = C.mode || 'stick'; C.sx = C.sx || 0; C.sy = C.sy || 0;
  const root = document.createElement('div'); root.id = 'tankc'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Tank controls');
  const left = document.createElement('div'), right = document.createElement('div'); left.className = 'heli-side'; right.className = 'heli-side'; root.append(left, right);

  const lever = (key, label, hint) => {
    const w = document.createElement('div'); w.className = 'lever';
    const val = document.createElement('span'), track = document.createElement('div'), knob = document.createElement('div'), name = document.createElement('span');
    val.className = 'lever-val'; track.className = 'lever-track'; knob.className = 'lever-knob'; name.className = 'lever-name'; name.textContent = label;
    track.tabIndex = 0; track.setAttribute('role', 'slider'); track.setAttribute('aria-label', label + ': ' + hint); track.setAttribute('aria-orientation', 'vertical'); track.setAttribute('aria-valuemin', '-100'); track.setAttribute('aria-valuemax', '100');
    track.dataset.lever = key;
    const n = document.createElement('div'); n.className = 'lever-notch'; n.style.bottom = 'calc(50% - 1px)'; track.append(n);
    track.append(knob); w.append(val, track, name);
    let held = false;
    const mine = () => C.mode === 'levers';
    const at = e => { const r = track.getBoundingClientRect(), pad = 20; let v = 1 - (e.clientY - r.top - pad) / (r.height - pad * 2); v = Math.max(0, Math.min(1, v)); if (Math.abs(v - 0.5) < 0.07) v = 0.5; C[key] = v; C.touched = true; };
    track.addEventListener('pointerdown', e => { if (!mine()) return; held = true; track.setPointerCapture(e.pointerId); at(e); e.preventDefault(); });
    track.addEventListener('pointermove', e => { if (held) at(e); });
    for (const ev of ['pointerup', 'pointercancel']) track.addEventListener(ev, () => { held = false; });
    track.addEventListener('keydown', e => { if (!mine()) return; const d = { ArrowUp: 0.05, ArrowDown: -0.05, PageUp: 0.2, PageDown: -0.2, Home: -1, End: 1 }[e.key]; if (d) { C[key] = Math.max(0, Math.min(1, Math.round((C[key] + d) * 100) / 100)); C.touched = true; e.preventDefault(); e.stopPropagation(); } });
    return { w, track, draw(text) { const v = C[key], s = Math.round((v - 0.5) * 200); knob.style.bottom = `calc(${v} * (100% - 40px))`; if (val.textContent !== text) val.textContent = text; if (track.getAttribute('aria-valuenow') !== String(s)) track.setAttribute('aria-valuenow', String(s)); track.setAttribute('aria-valuetext', text); } };
  };
  const L = lever('L', 'Left track', 'up to go, down to back up'), R = lever('R', 'Right track', 'up to go, down to back up');
  left.append(L.w, R.w);

  // the drive stick: it springs back to the middle (stop) when you let go
  const stick = document.createElement('div'), sknob = document.createElement('div'); stick.className = 'stick'; sknob.className = 'stick-knob';
  stick.setAttribute('role', 'application'); stick.setAttribute('aria-label', 'Drive stick: push it the way you want to go'); stick.tabIndex = 0; stick.dataset.drive = '1';
  for (const c of ['n', 'e', 's', 'w']) { const t = document.createElement('span'); t.className = 'stick-tick ' + c; stick.append(t); }
  stick.append(sknob);
  let sid = null;
  const move = e => { const r = stick.getBoundingClientRect(), Rr = r.width / 2 - 22; let x = (e.clientX - r.left - r.width / 2) / Rr, y = -(e.clientY - r.top - r.height / 2) / Rr; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } C.sx = x; C.sy = y; C.touched = true; };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  for (const ev of ['pointerup', 'pointercancel']) stick.addEventListener(ev, e => { if (e.pointerId === sid) { sid = null; C.sx = C.sy = 0; } });

  // hold to turn the turret
  const turret = document.createElement('div'); turret.className = 'pedals';
  for (const [d, label] of [[1, 'Turret left'], [-1, 'Turret right']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.className = 'pedal'; b.dataset.turn = String(d);
    b.addEventListener('pointerdown', e => { C.turn = d; b.setPointerCapture(e.pointerId); b.classList.add('down'); });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { if (C.turn === d) C.turn = 0; b.classList.remove('down'); });
    b.addEventListener('contextmenu', e => e.preventDefault());
    turret.append(b);
  }
  const stop = document.createElement('button'); stop.type = 'button'; stop.className = 'pedal'; stop.textContent = 'Stop';
  stop.addEventListener('click', () => { C.L = C.R = 0.5; C.sx = C.sy = 0; C.touched = true; });
  const way = document.createElement('button'); way.type = 'button'; way.className = 'pedal'; way.textContent = 'Two levers'; way.setAttribute('aria-pressed', 'false');
  way.addEventListener('click', () => { C.mode = C.mode === 'stick' ? 'levers' : 'stick'; C.L = C.R = 0.5; C.sx = C.sy = 0; C.switched = true; });
  // Stop and Two levers sit by the levers they work; the turret buttons sit by the stick
  const col = document.createElement('div'); col.className = 'tank-col'; col.append(stop, way); left.append(col);
  right.append(turret, stick);

  // on a keyboard: the arrows are the drive stick. With two levers, W and S work the left track and I and K the
  // right one, and the arrows push both together. Q and E turn the turret.
  const keys = new Set(), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (root.hidden || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); keys.add(k); });
  addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  addEventListener('blur', () => keys.clear());
  let keyed = false, turned = false;
  const clamp = v => Math.max(-1, Math.min(1, v));
  const readKeys = dt => {
    const on = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
    const y = on('ArrowUp', 'ArrowDown'), x = on('ArrowRight', 'ArrowLeft');
    if (C.mode === 'stick') {
      if (x || y) { keyed = true; C.sx = x; C.sy = y; C.touched = true; } else if (keyed) { keyed = false; C.sx = C.sy = 0; }
      // the transmission: the stick's push sets the speed, its tilt slows one track and speeds up the other
      C.L = 0.5 + 0.5 * clamp(C.sy + C.sx * TURN); C.R = 0.5 + 0.5 * clamp(C.sy - C.sx * TURN);
    } else {
      if (x || y) { keyed = true; C.L = 0.5 + 0.5 * clamp(y + x); C.R = 0.5 + 0.5 * clamp(y - x); C.touched = true; } else if (keyed) { keyed = false; C.L = C.R = 0.5; }
      const l = on('w', 's'), r = on('i', 'k');
      if (l) { C.L = Math.max(0, Math.min(1, C.L + l * dt * 0.8)); C.touched = true; }
      if (r) { C.R = Math.max(0, Math.min(1, C.R + r * dt * 0.8)); C.touched = true; }
    }
    const t = on('q', 'e'); if (t) { turned = true; C.turn = t; } else if (turned) { turned = false; C.turn = 0; }
  };
  document.body.append(root);
  const bar = document.querySelector('.bar');
  let shown = '';
  let stale = true, ticks = 0, reach = 44;
  addEventListener('resize', () => { stale = true; });
  const draw = (show, info) => {
    if (root.hidden === show) { stale = true; root.hidden = !show; document.body.classList.toggle('in-heli', show); if (!show) { keys.clear(); C.turn = 0; C.sx = C.sy = 0; document.documentElement.style.setProperty('--dock', '0px'); } }
    if (!show) return;
    if (shown !== C.mode) { stale = true; shown = C.mode; const sticky = C.mode === 'stick'; stick.hidden = !sticky; way.setAttribute('aria-pressed', String(!sticky)); for (const l of [L, R]) { l.track.classList.toggle('auto', sticky); l.track.tabIndex = sticky ? -1 : 0; } }
    L.draw(info.L); R.draw(info.R);
    // measuring the page is slow, so only when something could have changed: just shown, a new size, or now and then
    if (stale || ++ticks % 60 === 0) {
      stale = false; reach = stick.clientWidth / 2 - 22;
      const h = bar.offsetHeight + 'px', set = (k, v) => { if (document.documentElement.style.getPropertyValue(k) !== v) document.documentElement.style.setProperty(k, v); };
      if (root.style.bottom !== h) root.style.bottom = h; set('--bar', h); set('--dock', root.offsetHeight + 'px');   // the buttons on the right stop above the controls
    }
    sknob.style.transform = `translate(calc(-50% + ${(C.sx * reach).toFixed(1)}px), calc(-50% + ${(-C.sy * reach).toFixed(1)}px))`;
  };
  return { root, draw, readKeys };
}
export { buildTankControls };
