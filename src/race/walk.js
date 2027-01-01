// The stick for walking someone around inside a building (the race car's driver in Soubien Lake Hotel, the officer in
// Jasper Hospital): push it the way you want to walk on the
// screen (up walks up the screen), and it springs back to the middle when you let go. The camera inside never turns,
// so up is always up. Arrow keys work too. Page only, no 3D.
// There is only one stick, shared by everyone who walks; each world says whether it wants it shown.
const WALKC = { sx: 0, sy: 0 };
let made = null;
function buildWalk() {
  if (made) return made;
  const C = WALKC;
  const root = document.createElement('div'); root.id = 'walkc'; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Walking');
  const left = document.createElement('div'), right = document.createElement('div'); left.className = 'heli-side'; right.className = 'heli-side'; root.append(left, right);
  const stick = document.createElement('div'), knob = document.createElement('div'); stick.className = 'stick'; knob.className = 'stick-knob';
  stick.setAttribute('role', 'application'); stick.setAttribute('aria-label', 'Walk: push the stick the way you want to go'); stick.tabIndex = 0; stick.dataset.walk = '1';
  for (const c of ['n', 'e', 's', 'w']) { const t = document.createElement('span'); t.className = 'stick-tick ' + c; stick.append(t); }
  stick.append(knob); right.append(stick);
  let sid = null;
  const move = e => { const r = stick.getBoundingClientRect(), R = r.width / 2 - 22; let x = (e.clientX - r.left - r.width / 2) / R, y = -(e.clientY - r.top - r.height / 2) / R; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } C.sx = x; C.sy = y; };
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); move(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  for (const ev of ['pointerup', 'pointercancel']) stick.addEventListener(ev, e => { if (e.pointerId === sid) { sid = null; C.sx = C.sy = 0; } });
  const keys = new Set(), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (root.hidden || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); } });
  addEventListener('keyup', e => keys.delete(e.key));
  addEventListener('blur', () => keys.clear());
  let keyed = false;
  const readKeys = () => {
    const on = (a, b) => (keys.has(a) ? 1 : 0) - (keys.has(b) ? 1 : 0), x = on('ArrowRight', 'ArrowLeft'), y = on('ArrowUp', 'ArrowDown');
    if (x || y) { keyed = true; const d = Math.hypot(x, y); C.sx = x / d; C.sy = y / d; } else if (keyed) { keyed = false; C.sx = C.sy = 0; }
  };
  document.body.append(root);
  const bar = document.querySelector('.bar');
  let stale = true, ticks = 0, reach = 44;
  addEventListener('resize', () => { stale = true; });
  const want = {};
  const draw = (mine, who = 'race') => {
    want[who] = mine; let show = false; for (const k in want) show = show || want[k];
    if (root.hidden === show) { stale = true; root.hidden = !show; document.body.classList.toggle('in-heli', show); if (!show) { keys.clear(); C.sx = C.sy = 0; document.documentElement.style.setProperty('--dock', '0px'); } }
    if (!show) return;
    if (stale || ++ticks % 60 === 0) {
      stale = false; reach = stick.clientWidth / 2 - 22;
      const h = bar.offsetHeight + 'px', set = (k, v) => { if (document.documentElement.style.getPropertyValue(k) !== v) document.documentElement.style.setProperty(k, v); };
      if (root.style.bottom !== h) root.style.bottom = h; set('--bar', h); set('--dock', root.offsetHeight + 'px');
    }
    knob.style.transform = `translate(calc(-50% + ${(C.sx * reach).toFixed(1)}px), calc(-50% + ${(-C.sy * reach).toFixed(1)}px))`;
  };
  made = { root, draw, readKeys, C };
  return made;
}
export { WALKC, buildWalk };
