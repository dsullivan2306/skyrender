// The bird's controls on the screen: up and down under the left thumb, and a stick under the right (push to fly, pull
// to fly backward, sideways to turn). Let go of everything and it hovers right where it is, the way a hummingbird
// really does. Page only, no 3D.
function buildBirdControls(C) {
  const root = document.createElement('div'); root.id = 'birdc'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Bird controls');
  const left = document.createElement('div'), right = document.createElement('div'); left.className = 'heli-side'; right.className = 'heli-side'; root.append(left, right);
  const col = document.createElement('div'); col.className = 'bird-col'; left.append(col);
  const hold = (d, label) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pedal rpedal'; b.textContent = label; b.dataset.lift = String(d);
    b.addEventListener('pointerdown', e => { C.up = d; C.touched = true; b.setPointerCapture(e.pointerId); b.classList.add('down'); });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { if (C.up === d) C.up = 0; b.classList.remove('down'); });
    b.addEventListener('contextmenu', e => e.preventDefault()); col.append(b); return b;
  };
  const bU = hold(1, 'Up'), bD = hold(-1, 'Down');
  const stick = document.createElement('div'), knob = document.createElement('div'); stick.className = 'stick big'; knob.className = 'stick-knob';
  stick.setAttribute('role', 'application'); stick.setAttribute('aria-label', 'Stick: push to fly forward, pull to fly backward, sideways to turn'); stick.tabIndex = 0; stick.dataset.bird = '1';
  for (const c of ['n', 'e', 's', 'w']) { const t = document.createElement('span'); t.className = 'stick-tick ' + c; stick.append(t); }
  stick.append(knob); right.append(stick);
  let sid = null;
  const move = e => { const r = stick.getBoundingClientRect(), R = r.width / 2 - 22; let x = (e.clientX - r.left - r.width / 2) / R, y = -(e.clientY - r.top - r.height / 2) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } C.sx = x; C.sy = y; C.touched = true; };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  for (const ev of ['pointerup', 'pointercancel']) stick.addEventListener(ev, e => { if (e.pointerId === sid) { sid = null; C.sx = C.sy = 0; } });
  // on a keyboard: the arrows are the stick, W goes up and S goes down
  const keys = new Set(), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (root.hidden || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k.startsWith('Arrow')) e.preventDefault(); keys.add(k); });
  addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  addEventListener('blur', () => keys.clear());
  let keyed = false;
  const readKeys = () => {
    const on = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0), x = on('ArrowRight', 'ArrowLeft'), y = on('ArrowUp', 'ArrowDown'), u = on('w', 's');
    if (x || y || u) { keyed = true; C.sx = x; C.sy = y; C.up = u; C.touched = true; } else if (keyed) { keyed = false; C.sx = C.sy = C.up = 0; }
  };
  document.body.append(root);
  const bar = document.querySelector('.bar');
  let stale = true, ticks = 0, reach = 50;
  addEventListener('resize', () => { stale = true; });
  const draw = show => {
    if (root.hidden === show) { stale = true; root.hidden = !show; document.body.classList.toggle('in-heli', show); if (!show) { keys.clear(); C.sx = C.sy = C.up = 0; for (const b of [bU, bD]) b.classList.remove('down'); document.documentElement.style.setProperty('--dock', '0px'); } }
    if (!show) return;
    if (stale || ++ticks % 60 === 0) {
      stale = false; reach = stick.clientWidth / 2 - 22;
      const h = bar.offsetHeight + 'px', set = (k, v) => { if (document.documentElement.style.getPropertyValue(k) !== v) document.documentElement.style.setProperty(k, v); };
      if (root.style.bottom !== h) root.style.bottom = h; set('--bar', h); set('--dock', root.offsetHeight + 'px');
    }
    knob.style.transform = `translate(calc(-50% + ${(C.sx * reach).toFixed(1)}px), calc(-50% + ${(-C.sy * reach).toFixed(1)}px))`;
  };
  return { root, draw, readKeys };
}
export { buildBirdControls };
