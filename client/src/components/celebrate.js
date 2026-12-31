// Confetti drawn once over the page, then removed. big: a pattern was finished. from: the control that was used.
const COLORS = ['#8b7cff', '#38c995', '#f0b45b', '#f07178', '#f5f5f7'];
export function celebrate(from, big) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), W = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio || 1), time = big ? 2.6 : 1.3;
  cv.width = W * k; cv.height = H * k; c.scale(k, k);
  // A popover sits in the browser's top layer, so the confetti also shows above an open question panel
  cv.popover = 'manual'; cv.ariaHidden = 'true'; cv.dataset.confetti = big ? 'big' : 'small';
  cv.className = 'pointer-events-none fixed inset-0 m-0 size-full max-h-none max-w-none border-0 bg-transparent p-0';
  document.body.append(cv); cv.showPopover();
  const burst = (n, x, y, angle, spread, speed) => Array.from({ length: n }, (_, i) => {
    const a = angle + (Math.random() - .5) * spread, v = speed * (.45 + Math.random() * .55);
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 5 + Math.random() * 5, turn: Math.random() * 6.28, spin: (Math.random() - .5) * 14, color: COLORS[i % COLORS.length] };
  });
  const bits = big ? [...burst(90, 0, H * .8, -1.05, .7, 1250), ...burst(90, W, H * .8, -2.09, .7, 1250)] : burst(34, from.x, from.y, -Math.PI / 2, 2.6, 430);
  let last = performance.now(), t = 0;
  const step = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    if (t >= time) return cv.remove();
    c.clearRect(0, 0, W, H); c.globalAlpha = Math.min(1, (time - t) * 2.5);
    for (const b of bits) {
      b.vx *= Math.exp(-dt * 1.6); b.vy = b.vy * Math.exp(-dt * 1.6) + 900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      c.save(); c.translate(b.x, b.y); c.rotate(b.turn); c.scale(1, Math.cos(b.turn * 1.7)); c.fillStyle = b.color; c.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * .66); c.restore();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
// Middle of the control last used. Read before saving, because the row can leave the list once it is solved.
let used;
for (const type of ['click', 'change']) addEventListener(type, e => { used = e.target; }, true);
export function origin() {
  const r = used?.getBoundingClientRect?.();
  return r?.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
}
