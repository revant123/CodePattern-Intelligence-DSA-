import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { COLORS, LOGOS } from '../logos.js';

const rand = (a, b) => a + Math.random() * (b - a);
const shapes = Object.entries(LOGOS).map(([slug, path]) => ({ slug, path: path && new Path2D(path) }));

// Fills one logo on its 24x24 grid in its brand colours
function paint(c, d) {
  const k = COLORS[d.slug], part = (x, y, w, h, color) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = color; c.fill(d.path, 'evenodd'); c.restore(); };
  if (k.quarters) k.quarters.forEach((color, i) => part(i % 2 * 12, i > 1 ? 12 : 0, 12, 12, color));
  else if (k.bands) k.bands.forEach(([end, color], i) => { const from = i ? k.bands[i - 1][0] : 0; part(from * 24, 0, (end - from) * 24, 24, color); });
  else if (k.layers) k.layers.forEach((color, i) => { const o = [-.7, .7, 0][i]; c.translate(o, o); c.fillStyle = color; c.fill(d.path, 'evenodd'); c.translate(-o, -o); });
  else if (k.ring) {
    const [blue, green, yellow, red] = k.ring, g = c.createConicGradient(0, 12, 12);
    for (const [from, to, color] of [[0, .125, blue], [.125, .42, green], [.42, .575, yellow], [.575, 1, red]]) { g.addColorStop(from, color); g.addColorStop(to, color); }
    c.fillStyle = g; c.fill(d.path, 'evenodd'); part(12, 9.6, 12, 5, blue);
  } else { c.fillStyle = k; c.fill(d.path, 'evenodd'); }
}

// Company logos spinning in a funnel. Drag to spin, hover to slow down and name a logo, click to pick it.
// names: { slug: { name, questions } }. clear: ref to the text that logos should fade behind.
export function Tornado({ names = {}, onPick, clear, copies = 4, className = '' }) {
  const canvas = useRef(), live = useRef({}), [running, setRunning] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  live.current.names = names; live.current.onPick = onPick;
  useEffect(() => {
    const cv = canvas.current, c = cv.getContext('2d'), css = getComputedStyle(document.documentElement);
    const color = n => css.getPropertyValue(`--color-${n}`).trim(), INK = color('ink'), ACCENT = color('accent'), RAISED = color('raised');
    const total = shapes.length * copies;
    const debris = Array.from({ length: total }, (_, i) => ({ ...shapes[i % shapes.length], h: (i * .618) % 1, a: rand(0, 6.28), r: rand(.8, 1.15), tilt: rand(-.4, .4), grow: 0 }));
    const wind = Array.from({ length: 170 }, () => ({ h: Math.random(), a: rand(0, 6.28), r: rand(.35, 1.1), len: rand(.4, 1.6) }));
    let W, H, box, t = 0, last = 0, frame = 0, visible = true, lean = 0, aim = 0, push = 0, speed = 1, hover = null, mouse = null, drag = null;
    const wide = () => W > H * 1.6;
    const radius = h => Math.min(W * .6, H * (wide() ? 1.5 : .95)) * (.05 + .95 * h ** 1.5);
    const axis = h => W / 2 + Math.sin(t * .5 + h * 3) * W * .04 * (1 - h * .5) + lean * W * .12 * (1 - h);
    const level = h => H - h * H * 1.02;

    function draw() {
      c.clearRect(0, 0, W, H); c.lineCap = 'round';
      for (const w of wind) {
        const r = radius(w.h) * w.r;
        c.globalAlpha = w.len > 1 ? .16 : .09; c.strokeStyle = w.len > 1 ? ACCENT : INK; c.lineWidth = 1 + w.h * 5;
        c.beginPath(); c.ellipse(axis(w.h), level(w.h), r, r * .2, 0, w.a, w.a + w.len); c.stroke();
      }
      debris.sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
      const unit = Math.max(30, Math.min(W * .8, H) * .08);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const d of debris) {
        const r = radius(d.h) * d.r, near = (Math.sin(d.a) + 1) / 2;
        d.x = axis(d.h) + Math.cos(d.a) * r; d.y = level(d.h) + Math.sin(d.a) * r * .2;
        d.s = unit * (.35 + .65 * d.h) * (.55 + .75 * near) * (1 + d.grow * .35); d.near = near;
        const fade = box ? Math.min(1, Math.max(.12, Math.hypot((d.x - box.x) / box.w, (d.y - box.y) / box.h) ** 3 * .6)) : 1;
        c.globalAlpha = d === hover ? 1 : (.3 + .7 * near) * fade * Math.max(0, Math.min(1, d.h * 12, (1 - d.h) * 8));
        c.save(); c.translate(d.x, d.y); c.rotate((d.tilt + Math.cos(d.a) * .2) * (1 - d.grow));
        if (d.path) { c.scale(d.s / 24, d.s / 24); c.translate(-12, -12); paint(c, d); }
        else { c.fillStyle = COLORS[d.slug]; c.font = `600 ${d.s * .55}px Geist, sans-serif`; c.fillText(name(d), 0, 0); }
        c.restore();
      }
      if (hover) {
        const info = live.current.names[hover.slug], text = name(hover) + (info ? `, ${info.questions} questions` : '');
        c.globalAlpha = 1; c.font = '500 14px Geist, sans-serif';
        const w = c.measureText(text).width + 20, x = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, hover.x)), y = hover.y > 60 ? hover.y - hover.s / 2 - 22 : hover.y + hover.s / 2 + 22;
        c.fillStyle = RAISED; c.beginPath(); c.roundRect(x - w / 2, y - 15, w, 30, 8); c.fill(); c.fillStyle = INK; c.fillText(text, x, y + 1);
      }
    }
    const name = d => live.current.names[d.slug]?.name ?? d.slug.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
    // The nearest logo in front, with a forgiving hit area
    function find() {
      let best = null, score = Infinity;
      if (mouse && !drag?.moved) for (const d of debris) {
        const reach = Math.max(22, d.s * .7), dist = Math.hypot((d.x - mouse.x) / (d.path ? 1 : 2), d.y - mouse.y);
        if (dist < reach && d.h > .04 && d.h < .97 && dist - d.near * 20 < score) { best = d; score = dist - d.near * 20; }
      }
      hover = best; cv.style.cursor = drag?.moved ? 'grabbing' : hover ? 'pointer' : 'grab';
    }
    function step(now) {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      speed += ((hover ? .12 : 1) - speed) * Math.min(1, dt * 8); push *= Math.exp(-dt * 1.6); lean += (aim - lean) * Math.min(1, dt * 2.5); t += dt * speed;
      for (const d of debris) { d.a += (1.4 - d.h) * dt * speed + push * dt; d.h = (d.h + dt * .016 * speed) % 1; d.grow += ((d === hover ? 1 : 0) - d.grow) * Math.min(1, dt * 12); }
      for (const w of wind) w.a += (1.4 - w.h) * 1.8 * dt * speed + push * dt;
      find(); draw(); frame = requestAnimationFrame(step);
    }
    const start = () => { if (live.current.running && visible && !frame) { last = performance.now(); frame = requestAnimationFrame(step); } };
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const still = () => { if (!frame) { find(); draw(); } }; // keeps hover working while paused
    live.current.sync = () => { stop(); start(); if (W) still(); };

    const size = new ResizeObserver(() => {
      const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; c.setTransform(k, 0, 0, k, 0, 0);
      const b = clear?.current?.getBoundingClientRect();
      box = b && { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, w: b.width / 2 + 40, h: b.height / 2 + 30 };
      if (frame) draw(); else still();
    });
    size.observe(cv); if (clear?.current) size.observe(clear.current);
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); });
    seen.observe(cv);

    const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const move = e => {
      mouse = at(e); aim = (mouse.x / W - .5) * 2;
      if (drag) { const dx = mouse.x - drag.x; if (Math.abs(mouse.x - drag.from) > 6) drag.moved = true; if (drag.moved) push = Math.max(-9, Math.min(9, push - dx * .05)); drag.x = mouse.x; }
      still();
    };
    const down = e => { mouse = at(e); drag = { x: mouse.x, from: mouse.x }; still(); };
    const up = e => { const tapped = drag && !drag.moved; mouse = at(e); drag = null; find(); if (tapped && hover) live.current.onPick?.(hover.slug); if (e.pointerType !== 'mouse') leave(); };
    const leave = () => { mouse = drag = null; aim = 0; still(); };
    const on = { pointermove: move, pointerdown: down, pointerup: up, pointerleave: leave, pointercancel: leave };
    for (const [k, f] of Object.entries(on)) cv.addEventListener(k, f);
    return () => { stop(); size.disconnect(); seen.disconnect(); for (const [k, f] of Object.entries(on)) cv.removeEventListener(k, f); };
  }, []);
  live.current.running = running;
  useEffect(() => live.current.sync(), [running]);
  return <div className={`absolute inset-0 ${className}`}>
    <canvas ref={canvas} aria-hidden className="size-full touch-pan-y select-none" />
    <div className="absolute right-3 bottom-3"><button className="btn-icon tip-left bg-panel/80" data-tip={running ? 'Pause storm' : 'Start storm'} aria-label={running ? 'Pause storm' : 'Start storm'} onClick={() => setRunning(!running)}>{running ? <Pause size={17} /> : <Play size={17} />}</button></div></div>;
}
