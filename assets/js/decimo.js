// Décimo realista dibujado en canvas (2000×1000 unidades), usado en 3D y en la página.
// Inspirado en el formato del décimo de Navidad (papel, matriz perforada, cuadro de Natividad,
// número en rojo, serie y fracción), sin logotipos oficiales. Es una reproducción decorativa.
const PAINT = new Image();
PAINT.decoding = 'async';
PAINT.src = 'assets/img/murillo-adoracion-pastores.jpg';
export const ready = Promise.all([
  PAINT.decode().catch(() => {}),
  document.fonts?.load ? Promise.all(['800 80px Fraunces', '700 40px Manrope', '400 40px Anton'].map(f => document.fonts.load(f))).catch(() => {}) : null,
]);

const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rng(seed) { let s = seed || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

let fibers = null;
function fiberLayer() {
  if (fibers) return fibers;
  const c = document.createElement('canvas'); c.width = 1000; c.height = 500; const x = c.getContext('2d'), r = rng(42);
  for (let i = 0; i < 1400; i++) {
    x.strokeStyle = `rgba(${r() < .5 ? '120,90,50' : '255,255,255'},${.05 + r() * .08})`; x.lineWidth = .4 + r() * .8;
    const px = r() * 1000, py = r() * 500, a = r() * Math.PI, l = 3 + r() * 12;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * .5 + r() * 3, py + Math.sin(a) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(90,60,30,${r() * .05})`; x.fillRect(r() * 1000, r() * 500, 1, 1); }
  return (fibers = c);
}

function guilloche(x, cx, cy, R, color, n = 48) {
  x.save(); x.strokeStyle = color; x.lineWidth = 1.1;
  for (let k = 0; k < n; k++) {
    x.beginPath();
    for (let t = 0; t <= Math.PI * 2 + .01; t += .02) {
      const rr = R * (.62 + .38 * Math.cos(7 * t + k * .13)) * (1 + .08 * Math.sin(13 * t));
      const px = cx + rr * Math.cos(t + k * .04), py = cy + rr * .62 * Math.sin(t + k * .04);
      t ? x.lineTo(px, py) : x.moveTo(px, py);
    }
    x.stroke();
  }
  x.restore();
}

function stamp(x, cx, cy, lines, color, seed) {
  const r = rng(seed);
  x.save(); x.translate(cx, cy); x.rotate(-.16 + r() * .08);
  x.globalAlpha = .82; x.strokeStyle = color; x.fillStyle = color;
  x.lineWidth = 9; x.beginPath(); x.roundRect(-300, -112, 600, 224, 26); x.stroke();
  x.lineWidth = 3; x.beginPath(); x.roundRect(-282, -94, 564, 188, 18); x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '400 92px Anton, Impact, sans-serif'; x.fillText(lines[0], 0, lines[1] ? -26 : 0, 540);
  if (lines[1]) { x.font = '800 50px Fraunces, Georgia, serif'; x.fillText(lines[1], 0, 54, 520); }
  // tinta irregular
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) { x.globalAlpha = r() * .7; x.beginPath(); x.arc(-310 + r() * 620, -120 + r() * 240, r() * 5, 0, Math.PI * 2); x.fill(); }
  x.restore();
}

/**
 * Dibuja un décimo en un canvas de cualquier tamaño (proporción 2:1).
 * d = { num:'79432', id, label, state:'win'|'wait'|'pending'|'none'|'empty', prize:'400.000 €', amount:'20 €' }
 */
export function drawDecimo(canvas, d) {
  const x = canvas.getContext('2d'); const S = canvas.width / 2000;
  x.setTransform(S, 0, 0, S, 0, 0);
  const seed = hash(d.id || d.num), r = rng(seed);
  const serie = String(1 + (seed % 120)).padStart(3, '0'), fr = 1 + ((seed >>> 8) % 10);
  // papel
  const g = x.createLinearGradient(0, 0, 2000, 1000); g.addColorStop(0, '#F7EFDF'); g.addColorStop(.55, '#F1E6D0'); g.addColorStop(1, '#E9DCC2');
  x.fillStyle = g; x.fillRect(0, 0, 2000, 1000);
  x.drawImage(fiberLayer(), 0, 0, 2000, 1000);
  // fondo de seguridad
  x.save(); x.globalAlpha = .55;
  for (let i = 0; i < 2000; i += 14) { x.strokeStyle = i % 56 ? 'rgba(176,120,70,.07)' : 'rgba(176,120,70,.13)'; x.beginPath(); x.moveTo(i, 0); x.bezierCurveTo(i + 60, 330, i - 60, 660, i, 1000); x.stroke(); }
  x.restore();
  guilloche(x, 1600, 560, 420, 'rgba(163,18,42,.07)');
  // matriz (izquierda) y perforado
  x.fillStyle = 'rgba(176,120,70,.08)'; x.fillRect(0, 0, 250, 1000);
  for (let y = 18; y < 1000; y += 30) { x.fillStyle = 'rgba(70,45,25,.28)'; x.beginPath(); x.arc(250, y, 6.5, 0, Math.PI * 2); x.fill(); }
  x.save(); x.translate(132, 500); x.rotate(-Math.PI / 2); x.fillStyle = '#5A3A22'; x.textAlign = 'center';
  x.font = '400 64px Anton, Impact, sans-serif'; x.fillText('DÉCIMO', 0, -36);
  x.font = '700 30px Manrope, sans-serif'; x.fillText(`NAVIDAD 2026 · SERIE ${serie}`, 0, 12);
  x.font = '800 74px Fraunces, Georgia, serif'; x.fillStyle = '#A3122A'; x.fillText(d.num, 0, 96, 820);
  x.restore();
  // código de barras decorativo
  x.fillStyle = '#3B2719'; let bx = 40;
  while (bx < 210) { const w = 2 + Math.floor(r() * 5); x.fillRect(bx, 880, w, 90); bx += w + 2 + Math.floor(r() * 4); }
  // cabecera
  x.fillStyle = '#3B2719'; x.textBaseline = 'alphabetic';
  x.font = '800 54px Fraunces, Georgia, serif'; x.fillText('SORTEO EXTRAORDINARIO DE NAVIDAD', 300, 104, 1100);
  x.font = '700 30px Manrope, sans-serif'; try { x.letterSpacing = '3px'; } catch {}
  x.fillText('MARTES 22 DE DICIEMBRE DE 2026 · MADRID', 302, 152, 1100);
  try { x.letterSpacing = '0px'; } catch {}
  x.strokeStyle = 'rgba(59,39,25,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(300, 180); x.lineTo(1950, 180); x.stroke();
  // cuadro
  const px = 300, py = 210, pw = 880, ph = 696;
  x.fillStyle = '#7A5A26'; x.fillRect(px - 12, py - 12, pw + 24, ph + 24);
  const fg = x.createLinearGradient(px, py, px + pw, py + ph); fg.addColorStop(0, '#F6D98F'); fg.addColorStop(.5, '#B9862C'); fg.addColorStop(1, '#F3D58C');
  x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(px - 6, py - 6, pw + 12, ph + 12);
  if (PAINT.complete && PAINT.naturalWidth) {
    const iw = PAINT.naturalWidth, ih = PAINT.naturalHeight, sc = Math.max(pw / iw, ph / ih), sw = pw / sc, sh = ph / sc;
    x.save(); x.beginPath(); x.rect(px, py, pw, ph); x.clip();
    x.drawImage(PAINT, (iw - sw) * .42, (ih - sh) * .5, sw, sh, px, py, pw, ph);
    const v = x.createRadialGradient(px + pw / 2, py + ph / 2, ph * .3, px + pw / 2, py + ph / 2, ph * .8); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,20,5,.35)');
    x.fillStyle = v; x.fillRect(px, py, pw, ph);
    x.fillStyle = 'rgba(241,230,208,.12)'; x.fillRect(px, py, pw, ph); // tinta sobre papel
    x.restore();
  } else { x.fillStyle = '#3a2a1c'; x.fillRect(px, py, pw, ph); }
  x.fillStyle = 'rgba(59,39,25,.75)'; x.font = 'italic 600 22px Manrope, sans-serif';
  x.fillText('B. E. Murillo · Adoración de los pastores', px, py + ph + 40);
  // número y datos
  const cx = 1240;
  x.fillStyle = '#5A3A22'; x.font = '700 30px Manrope, sans-serif'; x.fillText('NÚMERO', cx, 262);
  x.fillStyle = '#A3122A'; x.font = '800 230px Fraunces, Georgia, serif';
  x.save(); x.shadowColor = 'rgba(163,18,42,.25)'; x.shadowBlur = 2; x.fillText(d.num, cx - 8, 470, 720); x.restore();
  x.fillStyle = '#3B2719'; x.font = '700 30px Manrope, sans-serif';
  x.fillText('SERIE', cx, 548); x.fillText('FRACCIÓN', cx + 250, 548); x.fillText('PRECIO', cx + 500, 548);
  x.font = '800 74px Fraunces, Georgia, serif';
  x.fillText(serie, cx, 628); x.fillText(`${fr}ª`, cx + 250, 628); x.fillText('20 €', cx + 500, 628);
  x.strokeStyle = 'rgba(59,39,25,.35)'; x.beginPath(); x.moveTo(cx, 670); x.lineTo(1950, 670); x.stroke();
  x.font = '700 28px Manrope, sans-serif'; x.fillStyle = '#5A3A22';
  x.fillText(d.label ? 'DE DÓNDE VIENE' : 'JUEGAS', cx, 722);
  x.font = '800 52px Fraunces, Georgia, serif'; x.fillStyle = '#3B2719';
  x.fillText(d.label ? `${d.label}` : (d.amount || '20 €'), cx, 784, 700);
  if (d.label && d.amount) { x.font = '700 32px Manrope, sans-serif'; x.fillText(`Juegas ${d.amount}`, cx, 836, 700); }
  // microtexto
  x.font = '600 15px Manrope, sans-serif'; x.fillStyle = 'rgba(90,58,34,.55)';
  const micro = 'REPRODUCCIÓN DECORATIVA SIN VALOR · EL BOMBO · COMPROBADOR NO OFICIAL · ';
  x.fillText(micro.repeat(3), 300, 986, 1650);
  // sello
  if (d.state === 'win') stamp(x, 1600, 800, ['PREMIADO', d.prize || ''], '#A3122A', seed);
  else if (d.state === 'none') stamp(x, 1600, 800, ['SIN PREMIO'], '#6E5E52', seed);
  else if (d.state === 'empty') stamp(x, 1600, 800, ['APUNTA', 'tu número'], '#8B5E3C', seed);
  // envejecido de bordes
  const e = x.createRadialGradient(1000, 500, 600, 1000, 500, 1200); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(120,80,30,.16)');
  x.fillStyle = e; x.fillRect(0, 0, 2000, 1000);
  x.setTransform(1, 0, 0, 1, 0, 0);
  return canvas;
}

export function decimoCanvas(d, w = 2048) { const c = document.createElement('canvas'); c.width = w; c.height = w / 2; return drawDecimo(c, d); }

// Dorso del décimo
export function dorsoCanvas(w = 1024) {
  const c = document.createElement('canvas'); c.width = w; c.height = w / 2; const x = c.getContext('2d'), S = w / 2000;
  x.setTransform(S, 0, 0, S, 0, 0);
  x.fillStyle = '#EFE4CF'; x.fillRect(0, 0, 2000, 1000); x.drawImage(fiberLayer(), 0, 0, 2000, 1000);
  guilloche(x, 1000, 500, 700, 'rgba(139,94,60,.09)', 60);
  x.fillStyle = 'rgba(59,39,25,.5)'; x.font = '700 34px Manrope, sans-serif'; x.textAlign = 'center';
  x.fillText('REPRODUCCIÓN DECORATIVA · SIN VALOR', 1000, 520);
  return c;
}

// Mapa de relieve del papel (escala de grises)
export function paperBump(w = 512) {
  const c = document.createElement('canvas'); c.width = c.height = w; const x = c.getContext('2d'), r = rng(9);
  x.fillStyle = '#808080'; x.fillRect(0, 0, w, w);
  for (let i = 0; i < 6000; i++) { const v = 100 + r() * 60; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(r() * w, r() * w, 1 + r() * 2, 1 + r() * 2); }
  return c;
}
