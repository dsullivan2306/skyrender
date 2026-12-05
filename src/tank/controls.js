// The tank's controls on the screen. A tank has no steering wheel: each track has its own lever, the way the drivers
// of older tanks (and bulldozers) steer. Push both up and it goes straight. Push one up more and it turns toward the
// slower side. Push one up and pull the other down and it spins in place. The levers stay where you leave them; the
// middle notch is stop. On the right, buttons turn the turret. Page only, no 3D. Built the first time Jasper picks it.
function buildTankControls(C) {
  const root = document.createElement('div'); root.id = 'tankc'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Tank controls');
  const left = document.createElement('div'), right = document.createElement('div'); left.className = 'heli-side'; right.className = 'heli-side tank-right'; root.append(left, right);

  const lever = (key, label, hint) => {
    const w = document.createElement('div'); w.className = 'lever';
    const val = document.createElement('span'), track = document.createElement('div'), knob = document.createElement('div'), name = document.createElement('span');
    val.className = 'lever-val'; track.className = 'lever-track'; knob.className = 'lever-knob'; name.className = 'lever-name'; name.textContent = label;
    track.tabIndex = 0; track.setAttribute('role', 'slider'); track.setAttribute('aria-label', label + ': ' + hint); track.setAttribute('aria-orientation', 'vertical'); track.setAttribute('aria-valuemin', '-100'); track.setAttribute('aria-valuemax', '100');
    track.dataset.lever = key;
    const n = document.createElement('div'); n.className = 'lever-notch'; n.style.bottom = 'calc(50% - 1px)'; track.append(n);
    track.append(knob); w.append(val, track, name);
    let held = false;
    const at = e => { const r = track.getBoundingClientRect(), pad = 20; let v = 1 - (e.clientY - r.top - pad) / (r.height - pad * 2); v = Math.max(0, Math.min(1, v)); if (Math.abs(v - 0.5) < 0.07) v = 0.5; C[key] = v; C.touched = true; };
    track.addEventListener('pointerdown', e => { held = true; track.setPointerCapture(e.pointerId); at(e); e.preventDefault(); });
    track.addEventListener('pointermove', e => { if (held) at(e); });
    for (const ev of ['pointerup', 'pointercancel']) track.addEventListener(ev, () => { held = false; });
    track.addEventListener('keydown', e => { const d = { ArrowUp: 0.05, ArrowDown: -0.05, PageUp: 0.2, PageDown: -0.2, Home: -1, End: 1 }[e.key]; if (d) { C[key] = Math.max(0, Math.min(1, Math.round((C[key] + d) * 100) / 100)); C.touched = true; e.preventDefault(); e.stopPropagation(); } });
    return { w, draw(text) { const v = C[key], s = Math.round((v - 0.5) * 200); knob.style.bottom = `calc(${v} * (100% - 40px))`; if (val.textContent !== text) val.textContent = text; if (track.getAttribute('aria-valuenow') !== String(s)) track.setAttribute('aria-valuenow', String(s)); track.setAttribute('aria-valuetext', text); } };
  };
  const L = lever('L', 'Left track', 'up to go, down to back up'), R = lever('R', 'Right track', 'up to go, down to back up');
  left.append(L.w);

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
  stop.addEventListener('click', () => { C.L = C.R = 0.5; C.touched = true; });
  const col = document.createElement('div'); col.className = 'tank-col'; col.append(turret, stop);
  right.append(col, R.w);

  // on a keyboard: W and S work the left track, I and K the right one; the arrows drive both together
  // (left and right spin it in place); Q and E turn the turret
  const keys = new Set(), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (root.hidden || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault(); keys.add(k); });
  addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  addEventListener('blur', () => keys.clear());
  let keyed = false, turned = false;
  const readKeys = dt => {
    const on = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0);
    const y = on('ArrowUp', 'ArrowDown'), x = on('ArrowRight', 'ArrowLeft');
    if (x || y) { keyed = true; C.L = 0.5 + 0.5 * Math.max(-1, Math.min(1, y + x)); C.R = 0.5 + 0.5 * Math.max(-1, Math.min(1, y - x)); C.touched = true; } else if (keyed) { keyed = false; C.L = C.R = 0.5; }
    const l = on('w', 's'), r = on('i', 'k');
    if (l) { C.L = Math.max(0, Math.min(1, C.L + l * dt * 0.8)); C.touched = true; }
    if (r) { C.R = Math.max(0, Math.min(1, C.R + r * dt * 0.8)); C.touched = true; }
    const t = on('q', 'e'); if (t) { turned = true; C.turn = t; } else if (turned) { turned = false; C.turn = 0; }
  };
  document.body.append(root);
  const bar = document.querySelector('.bar');
  const draw = (show, info) => {
    if (root.hidden === show) { root.hidden = !show; document.body.classList.toggle('in-heli', show); if (!show) { keys.clear(); C.turn = 0; } }
    if (!show) return;
    const h = bar.offsetHeight + 'px'; if (root.style.bottom !== h) { root.style.bottom = h; document.documentElement.style.setProperty('--bar', h); }
    L.draw(info.L); R.draw(info.R);
  };
  return { root, draw, readKeys };
}
export { buildTankControls };
