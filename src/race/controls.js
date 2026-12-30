// The race car's controls on the screen: a steering wheel under the left thumb, and two pedals under the right, the
// way a real race car has them (the right foot presses Go, the left foot presses Brake). The wheel springs back when
// he lets go, and then the car steers itself along the road, so holding Go is enough to drive a lap: he can think
// about one thing (how fast) and add steering when he's ready. Page only, no 3D.
function buildRaceControls(C, id = 'racec', label = 'Race car controls') {      // the police car uses the same wheel and pedals
  const root = document.createElement('div'); root.id = id; root.hidden = true; root.setAttribute('role', 'group'); root.setAttribute('aria-label', label);
  const left = document.createElement('div'), right = document.createElement('div'); left.className = 'heli-side'; right.className = 'heli-side'; root.append(left, right);

  // the steering wheel: drag it left or right
  const wheel = document.createElement('div'), rim = document.createElement('div'); wheel.className = 'rwheel'; rim.className = 'rwheel-rim';
  wheel.setAttribute('role', 'slider'); wheel.setAttribute('aria-label', 'Steering wheel'); wheel.setAttribute('aria-valuemin', '-100'); wheel.setAttribute('aria-valuemax', '100'); wheel.setAttribute('aria-valuenow', '0'); wheel.tabIndex = 0; wheel.dataset.wheel = '1';
  rim.append(document.createElement('span'), document.createElement('span')); wheel.append(rim); left.append(wheel);
  let wid = null, x0 = 0;
  wheel.addEventListener('pointerdown', e => { wid = e.pointerId; x0 = e.clientX; wheel.setPointerCapture(wid); C.held = true; C.steer = 0; C.touched = true; e.preventDefault(); });
  wheel.addEventListener('pointermove', e => { if (e.pointerId === wid) C.steer = Math.max(-1, Math.min(1, (e.clientX - x0) / 62)); });
  for (const ev of ['pointerup', 'pointercancel']) wheel.addEventListener(ev, e => { if (e.pointerId === wid) { wid = null; C.held = false; C.steer = 0; } });

  const pedals = document.createElement('div'); pedals.className = 'rpedals'; right.append(pedals);
  const pedal = (key, label) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pedal rpedal ' + key; b.textContent = label; b.dataset.pedal = key;
    b.addEventListener('pointerdown', e => { C[key] = true; C.touched = true; b.setPointerCapture(e.pointerId); b.classList.add('down'); });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { C[key] = false; b.classList.remove('down'); });
    b.addEventListener('contextmenu', e => e.preventDefault());
    pedals.append(b); return b;
  };
  const bBrake = pedal('brake', 'Brake'), bGo = pedal('go', 'Go');

  // on a keyboard: the arrows (up is Go, down is Brake)
  const keys = new Set(), typing = e => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  addEventListener('keydown', e => { if (root.hidden || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; if (e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); } });
  addEventListener('keyup', e => keys.delete(e.key));
  addEventListener('blur', () => keys.clear());
  let keyed = false;
  const readKeys = dt => {
    const x = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), any = keys.size > 0;
    if (any) { keyed = true; C.go = keys.has('ArrowUp'); C.brake = keys.has('ArrowDown'); if (x) { C.held = true; C.steer += (x - C.steer) * Math.min(1, dt * 6); } else if (wid === null) { C.held = false; C.steer = 0; } C.touched = true; }
    else if (keyed) { keyed = false; C.go = C.brake = false; if (wid === null) { C.held = false; C.steer = 0; } }
  };
  document.body.append(root);
  const bar = document.querySelector('.bar');
  let stale = true, ticks = 0, shownAngle = null;
  addEventListener('resize', () => { stale = true; });
  const draw = (show, info) => {
    if (root.hidden === show) { stale = true; root.hidden = !show; document.body.classList.toggle('in-heli', show); if (!show) { keys.clear(); C.go = C.brake = C.held = false; C.steer = 0; for (const b of [bGo, bBrake]) b.classList.remove('down'); document.documentElement.style.setProperty('--dock', '0px'); } }
    if (!show) return;
    if (stale || ++ticks % 60 === 0) {
      stale = false;
      const h = bar.offsetHeight + 'px', set = (k, v) => { if (document.documentElement.style.getPropertyValue(k) !== v) document.documentElement.style.setProperty(k, v); };
      if (root.style.bottom !== h) root.style.bottom = h; set('--bar', h); set('--dock', root.offsetHeight + 'px');
    }
    const a = Math.round(info.steer * 100); if (a !== shownAngle) { shownAngle = a; rim.style.transform = `rotate(${a * 0.9}deg)`; wheel.setAttribute('aria-valuenow', String(a)); }
    wheel.classList.toggle('auto', !C.held);
    const t = info.back ? 'Back up' : 'Brake'; if (bBrake.textContent !== t) bBrake.textContent = t;
  };
  return { root, draw, readKeys };
}
export { buildRaceControls };
