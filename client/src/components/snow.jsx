import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Snowflake } from 'lucide-react';

// On from December to February unless the visitor chose otherwise. Off by default for people who ask for less motion.
function initial() {
  try { const s = localStorage.getItem('snow'); if (s) return s === 'on'; } catch { /* fall through to the default */ }
  return [11, 0, 1].includes(new Date().getMonth()) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
const rand = (a, b) => a + Math.random() * (b - a);

function Flakes() {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current, c = cv.getContext('2d');
    let W, H, frame, last = performance.now(), t = 0, mouse = null, flakes = [];
    const size = () => {
      const k = Math.min(1.5, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
      cv.width = W * k; cv.height = H * k; c.setTransform(k, 0, 0, k, 0, 0);
      const n = Math.min(110, Math.round(W * H / 11000));
      flakes = Array.from({ length: n }, (_, i) => flakes[i] ?? { x: rand(0, W), y: rand(0, H), z: rand(.3, 1), phase: rand(0, 6.28), spin: rand(-.8, .8), vx: 0, vy: 0 });
    };
    // The nearest flakes are drawn as six-armed crystals, the rest as dots
    const crystal = (r, a) => { c.beginPath(); for (let i = 0; i < 6; i++) { const p = a + i * Math.PI / 3, x = Math.cos(p), y = Math.sin(p); c.moveTo(0, 0); c.lineTo(x * r, y * r); for (const s of [-1, 1]) { c.moveTo(x * r * .6, y * r * .6); c.lineTo(x * r * .6 + Math.cos(p + s * .8) * r * .32, y * r * .6 + Math.sin(p + s * .8) * r * .32); } } c.stroke(); };
    const step = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
      c.clearRect(0, 0, W, H); c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 1; c.lineCap = 'round';
      for (const f of flakes) {
        if (mouse) { // the pointer pushes flakes aside
          const dx = f.x - mouse.x, dy = f.y - mouse.y, d = Math.hypot(dx, dy);
          if (d < 110 && d > 0) { const push = (1 - d / 110) * 700 * dt; f.vx += dx / d * push; f.vy += dy / d * push; }
        }
        f.vx *= Math.exp(-dt * 2.2); f.vy *= Math.exp(-dt * 2.2);
        f.x += (Math.sin(t * .6 + f.phase) * 16 * f.z + f.vx) * dt; f.y += ((18 + 42 * f.z) + f.vy) * dt;
        if (f.y > H + 10) { f.y = -10; f.x = rand(0, W); } if (f.x < -12) f.x = W + 10; else if (f.x > W + 12) f.x = -10;
        c.globalAlpha = .12 + .4 * f.z;
        if (f.z > .82) { c.save(); c.translate(f.x, f.y); crystal(6.5 * f.z, f.phase + t * f.spin); c.restore(); }
        else { c.beginPath(); c.arc(f.x, f.y, .7 + 1.7 * f.z, 0, 6.28); c.fill(); }
      }
      frame = requestAnimationFrame(step);
    };
    const move = e => { mouse = { x: e.clientX, y: e.clientY }; }, leave = () => { mouse = null; };
    size(); frame = requestAnimationFrame(step);
    addEventListener('resize', size); addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave);
    return () => { cancelAnimationFrame(frame); removeEventListener('resize', size); removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave); };
  }, []);
  return createPortal(<canvas ref={ref} aria-hidden data-snow className="pointer-events-none fixed inset-0 z-40 size-full" />, document.body);
}

// The switch and the snow it controls
export function Snow() {
  const [on, setOn] = useState(initial), label = on ? 'Turn snow off' : 'Turn snow on';
  const toggle = () => { setOn(!on); try { localStorage.setItem('snow', on ? 'off' : 'on'); } catch { /* the choice just is not remembered */ } };
  return <><button className={`btn-icon tip-below ${on ? 'text-accent' : ''}`} aria-pressed={on} aria-label="Snow" data-tip={label} onClick={toggle}><Snowflake size={18} /></button>{on && <Flakes />}</>;
}
