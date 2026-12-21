// Splash de entrada (2,05 s): una bola dorada con el "26", un chorro de oro que la rodea en espiral,
// se cierra en anillo y estalla hacia fuera con la página dentro.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = x => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;

export function runSplash(handoff) {
  const cv = document.getElementById('splash');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!cv) { handoff(); return; }
  if (reduced || scrollY > 20) { cv.remove(); handoff(); return; }
  const html = document.documentElement;
  html.style.overflow = 'hidden';
  const x = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);

  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tailDrops = Array.from({ length: 12 }, () => ({ u: rnd() * 1.4, v: .3 + rnd() * .7, s: .05 + rnd() * .08, j: rnd() - .5 }));
  const ringDrops = Array.from({ length: 34 }, () => ({ a: rnd() * Math.PI * 2, v: .25 + rnd() * .6, s: .06 + rnd() * .12, d: rnd() * .25 }));
  const KN = [[1.16, .157], [1.24, .383], [1.32, .436], [1.40, .523], [1.48, .575], [1.56, .784], [1.64, .871], [1.80, 1.08], [2.05, 1.40]];
  const knot = t => { if (t <= KN[0][0]) return KN[0][1]; for (let i = 1; i < KN.length; i++) if (t <= KN[i][0]) return lerp(KN[i - 1][1], KN[i][1], (t - KN[i - 1][0]) / (KN[i][0] - KN[i - 1][0])); return KN.at(-1)[1]; };
  const PHI0 = -Math.PI / 2 - .7, UEND = 3.05 * Math.PI + .4;
  const LAYERS = [[1, 0, '#8A6420'], [.86, -.03, '#C9973C'], [.5, -.1, '#E6BC66'], [.14, -.24, 'rgba(255,244,214,.92)']];

  function blob(px, py, sz, ang) {
    x.save(); x.translate(px, py); x.rotate(ang);
    x.fillStyle = '#C9973C'; x.beginPath(); x.ellipse(0, 0, 1.35 * sz, sz, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = 'rgba(255,244,214,.85)'; x.beginPath(); x.arc(-.3 * sz, -.32 * sz, .28 * sz, 0, Math.PI * 2); x.fill();
    x.restore();
  }

  function band(pts, closed, maxW) {
    // pts: [{x,y,nx,ny,w}]
    LAYERS.forEach(([sc, sh, col], li) => {
      x.save();
      if (li === 0) { x.shadowBlur = .35 * maxW; x.shadowColor = 'rgba(0,0,0,.35)'; }
      x.fillStyle = col; x.beginPath();
      const edge = (p, sign) => { const o = sign * p.w / 2 * sc + sh * p.w; return [p.x + p.nx * o, p.y + p.ny * o]; };
      if (closed) {
        pts.forEach((p, i) => { const [a, b] = edge(p, 1); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
        [...pts].reverse().forEach((p, i) => { const [a, b] = edge(p, -1); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.closePath();
        x.fill('evenodd');
      } else {
        pts.forEach((p, i) => { const [a, b] = edge(p, 1); i ? x.lineTo(a, b) : x.moveTo(a, b); });
        for (let i = pts.length - 1; i >= 0; i--) { const [a, b] = edge(pts[i], -1); x.lineTo(a, b); }
        x.closePath(); x.fill();
      }
      x.restore();
    });
  }

  function draw(t) {
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, diag = Math.hypot(W, H) / 2, m = Math.min(W, H);
    const Rd = Math.min(Math.max(W * .06, m * .09), m * .11);
    const R = t < 1.16 ? 1.5 * Rd : Math.max(1.5 * Rd, knot(t) * diag);
    const ringW = t < 1.16 ? 0 : lerp(.5 * Rd, diag * lerp(.12, .19, seg(t, 1.24, 1.9)), seg(t, 1.16, 1.24));
    const S = R / (1.5 * Rd);

    // Pantalla oscura con el agujero del anillo
    const bgA = 1 - smooth(seg(t, 1.22, 1.55));
    x.fillStyle = '#1C0A0C'; x.fillRect(0, 0, W, H);
    const vg = x.createRadialGradient(cx, cy, .3 * diag, cx, cy, diag);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)');
    x.fillStyle = vg; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'destination-out';
    if (t >= 1.16) { x.fillStyle = '#000'; x.beginPath(); x.arc(cx, cy, Math.max(0, R - ringW * .3), 0, Math.PI * 2); x.fill(); }
    x.fillStyle = `rgba(0,0,0,${1 - bgA})`; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';

    // La bola
    const dA = smooth(seg(t, 0, .25)) * (1 - smooth(seg(t, 1.16, 1.26)));
    if (dA > 0) {
      x.save(); x.globalAlpha = dA;
      if (t < .25) x.filter = `blur(${(1 - t / .25) * 10}px)`;
      x.beginPath(); x.arc(cx, cy, Rd, 0, Math.PI * 2); x.clip();
      x.fillStyle = '#D9A441'; x.fillRect(cx - Rd, cy - Rd, 2 * Rd, 2 * Rd);
      x.fillStyle = 'rgba(59,24,12,.82)'; x.font = `italic 800 ${Rd * .95}px Fraunces, Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('26', cx + Rd * .04, cy + Rd * .06);
      const g = x.createRadialGradient(cx - .3 * Rd, cy - .35 * Rd, .1 * Rd, cx, cy, Rd);
      g.addColorStop(0, 'rgba(255,236,170,.30)'); g.addColorStop(.75, 'rgba(214,160,62,.30)'); g.addColorStop(1, 'rgba(120,70,20,.75)');
      x.fillStyle = g; x.fillRect(cx - Rd, cy - Rd, 2 * Rd, 2 * Rd);
      x.restore();
      x.save(); x.globalAlpha = dA * .8; x.strokeStyle = 'rgba(255,240,196,.7)'; x.lineWidth = Math.max(1, .04 * Rd);
      x.beginPath(); x.arc(cx, cy, Rd * .97, .95 * Math.PI, 1.6 * Math.PI); x.stroke(); x.restore();
    }

    // El chorro en espiral
    const spR = u => Rd * (1.45 + 3.4 * Math.exp(-u / 1.5)) * S;
    const spW = u => Rd * (.16 + .4 * smooth(clamp((u - .8 * Math.PI - .4) / (1.6 * Math.PI))));
    const thick = (1 + .55 * seg(t, 1.0, 1.2)) * S ** .55;
    let U0 = -1.2, head;
    if (t < .42) head = U0;
    else if (t < .52) { head = lerp(-1.2, 0, seg(t, .42, .52)); }
    else head = UEND * seg(t, .52, 1.18) ** 1.1;
    const tailU = lerp(U0, 1.1 * Math.PI + .4, smooth(seg(t, .95, 1.35)));
    const sA = 1 - smooth(seg(t, 1.24, 1.5));
    if (sA > 0 && head > tailU + .02) {
      const n = Math.max(10, Math.ceil((head - tailU) / .03)), pts = [];
      let maxW = 0;
      for (let i = 0; i <= n; i++) {
        const u = lerp(tailU, head, i / n), phi = PHI0 - u, r = spR(u);
        const tailT = t > .95 ? smooth(clamp((u - tailU) / .5)) : 1;
        const headT = .75 + .25 * smooth(clamp((head - u) / .25));
        const w = spW(u) * thick * Math.max(.35, tailT * headT);
        maxW = Math.max(maxW, w);
        pts.push({ x: cx + r * Math.cos(phi), y: cy + r * Math.sin(phi), w });
      }
      pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1; p.nx = -ty / l; p.ny = tx / l; });
      x.save(); x.globalAlpha = sA; band(pts, false, maxW);
      const hp = pts.at(-1); blob(hp.x, hp.y, .55 * hp.w, Math.atan2(hp.ny, hp.nx) + Math.PI / 2);
      x.restore();
    }

    // Gotas de la cola
    const k1 = seg(t, .95, 1.5);
    if (k1 > 0 && k1 < 1) for (const d of tailDrops) {
      const ang = PHI0 - d.u + .3 * d.j, r = spR(d.u) + Rd * d.v * 2.5 * k1;
      blob(cx + r * Math.cos(ang), cy + r * Math.sin(ang) + 1.6 * Rd * k1 * k1, Rd * d.s * (1 - .6 * k1), ang);
    }

    // El anillo
    if (t >= 1.12) {
      const rA = seg(t, 1.12, 1.16), pts = [];
      let maxW = 0;
      for (let i = 0; i < 140; i++) {
        const ph = i / 140 * Math.PI * 2;
        const r = R * (1 + .05 * Math.sin(3 * ph + 5 * t) + .025 * Math.sin(5 * ph - 3.2 * t));
        const w = Math.max(.5 * Rd, ringW) * (1 + .22 * Math.sin(2 * ph + 1.3 + 2 * t));
        maxW = Math.max(maxW, w);
        pts.push({ x: cx + r * Math.cos(ph), y: cy + r * Math.sin(ph), nx: Math.cos(ph), ny: Math.sin(ph), w });
      }
      x.save(); x.globalAlpha = rA; band(pts, true, maxW); x.restore();
      for (const d of ringDrops) {
        const k = clamp((t - 1.2 - .5 * d.d) / .7);
        if (k <= 0 || k >= 1) continue;
        const r = R + ringW / 2 + diag * d.v * k * .6;
        blob(cx + r * Math.cos(d.a), cy + r * Math.sin(d.a), Rd * d.s * (1 - .5 * k) * S ** .3, d.a);
      }
    }
  }

  const freeze = parseFloat(new URLSearchParams(location.search).get('splashT'));
  if (freeze >= 0) { cv.style.background = 'transparent'; draw(freeze); return; }
  let t0 = null, handed = false;
  function frame(now) {
    if (t0 == null) { t0 = now; cv.style.background = 'transparent'; }
    const t = (now - t0) / 1000;
    if (t > 1.16 && !handed) { handed = true; handoff(); }
    if (t >= 2.05) { cv.remove(); html.style.overflow = ''; removeEventListener('resize', size); return; }
    draw(t); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
