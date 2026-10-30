// Celebración del ganador en canvas propio (sin workers ni dependencias, compatible con la CSP):
// cañones, fuegos artificiales y lluvia de confeti durante ~15 s.
const COLORS = ["#2b3b9e", "#29b6e8", "#ffffff", "#c4ccd8", "#3446b3"];
const LIFE_MS = 15000;
const RAIN_END_MS = 11500;
const MAX_PIECES = 1400;

interface Piece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  r: number;
  vr: number;
  sway: number;
  c: string;
}

export function createCelebration(canvas: HTMLCanvasElement, reduce: MediaQueryList) {
  const ctx = canvas.getContext("2d");
  let parts: Piece[] = [];
  let raf = 0;

  function stop() {
    cancelAnimationFrame(raf);
    parts = [];
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  }

  function launch() {
    if (!ctx || reduce.matches) return;
    stop();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.min(1.6, Math.max(1, W / 1000));
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);

    const piece = (x: number, y: number, vx: number, vy: number, k: number) =>
      parts.push({
        x, y, vx, vy,
        w: rnd(14, 28) * scale,
        h: rnd(7, 15) * scale,
        r: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.35,
        sway: Math.random() * Math.PI * 2,
        c: COLORS[k % COLORS.length],
      });
    // Cañón: chorro inclinado desde abajo (dir 0 = recto hacia arriba)
    const cannon = (x: number, dir: number, n: number) => {
      for (let k = 0; k < n; k++) piece(x, H * 0.92, dir === 0 ? rnd(-8, 8) : dir * rnd(4, 15), -rnd(13, 26), k);
    };
    // Fuego artificial: explosión radial en el aire
    const firework = (x: number, y: number, n: number) => {
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rnd(-0.1, 0.1);
        const v = rnd(6, 13);
        piece(x, y, Math.cos(a) * v, Math.sin(a) * v - 3, k);
      }
    };

    const events: [number, () => void][] = [
      [0, () => { cannon(W * 0.06, 1, 140); cannon(W * 0.94, -1, 140); }],
      [450, () => cannon(W * 0.5, 0, 120)],
      [900, () => { cannon(W * 0.22, 1, 80); cannon(W * 0.78, -1, 80); }],
    ];
    for (let t = 1400; t <= 10600; t += 650) {
      events.push([t, () => firework(rnd(W * 0.15, W * 0.85), rnd(H * 0.12, H * 0.45), 70)]);
    }
    for (let t = 3000; t <= 10500; t += 2500) {
      events.push([t, () => { cannon(W * 0.06, 1, 90); cannon(W * 0.94, -1, 90); }]);
    }
    events.push([11200, () => { firework(W * 0.3, H * 0.3, 90); firework(W * 0.7, H * 0.3, 90); cannon(W * 0.5, 0, 140); }]);
    events.sort((a, b) => a[0] - b[0]);

    const t0 = performance.now();
    let next = 0;
    const tick = (now: number) => {
      const el = now - t0;
      while (next < events.length && events[next][0] <= el) events[next++][1]();
      if (el < RAIN_END_MS && parts.length < MAX_PIECES) {
        for (let k = 0; k < 3; k++) piece(rnd(0, W), -20, rnd(-1, 1), rnd(1, 3), k);
      }
      ctx.clearRect(0, 0, W, H);
      const fade = Math.max(0, Math.min(1, (LIFE_MS - el) / 1500));
      parts = parts.filter((p) => p.y < H + 60);
      for (const p of parts) {
        p.vy = Math.min(p.vy + 0.3, 5.5);
        p.vx *= 0.985;
        p.sway += 0.08;
        p.x += p.vx + Math.sin(p.sway) * 0.8;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.scale(1, Math.cos(p.sway * 1.5));
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (el < LIFE_MS) raf = requestAnimationFrame(tick);
      else stop();
    };
    raf = requestAnimationFrame(tick);
  }

  return { launch, stop };
}
