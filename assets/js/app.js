import * as E from './engine.js';
import { fetchLive, loadRehearsal, rehearsalSnap } from './data.js';
import { runSplash } from './splash.js';
import { drawDecimo, ready as decimoReady } from './decimo.js';

{
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const nf = n => n.toLocaleString('es-ES');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = x => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;

/* ---------------- Cuenta (en este navegador) ---------------- */
const KEY = 'bombo.v1';
let store;
try { store = JSON.parse(localStorage.getItem(KEY)); } catch { store = null; }
if (!store?.accounts?.length) { const id = uid(); store = { accounts: [{ id, name: 'Mis décimos', tickets: [] }], active: id }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const acct = () => store.accounts.find(a => a.id === store.active) || store.accounts[0];
let sortBy = 'prize';
const undoStack = [];
let bellOn = false; try { bellOn = localStorage.getItem('bombo.bell') === '1' && Notification.permission === 'granted'; } catch {}

/* ---------------- Estado del sorteo ---------------- */
const empty = () => ({ mode: 'live', status: 0, majors: E.emptyMajors(), list: new Map(), updated: null });
let liveSnap = empty(), snap = liveSnap;
let prevDirect = new Set(), prevMajors = new Set(), prevWin = new Map(), primed = false;
let recent = [], count = 0, pctNow = 0;
let rh = null, rhK = 0, rhTimer = null;
let film = null, ring = null, entered = false;

/* ---------------- Escena 3D ---------------- */
Promise.all([import('./film.js'), import('./ring.js')]).then(([F, Rg]) => {
  film = F.createFilm($('film'), { reduced });
  ring = Rg.createRing($('ring'), {
    reduced,
    onCta: goAdd,
    onOpen: goAdd,
    onLanding: () => onScroll(),
  });
  ring.setItems(ringItems(), false);
  updateFilmTexts();
  film.setDecimos(ringItems());
  if (entered) startIntro();
  onScroll();
}).catch(err => { console.warn('3D no disponible', err); document.documentElement.classList.add('no3d'); });

function goAdd() { $('decimos').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); setTimeout(() => $('fNum').focus({ preventScroll: true }), reduced ? 0 : 700); }

/* ---------------- Splash y entrada ---------------- */
function entrance() {
  entered = true;
  document.documentElement.classList.add('in');
  if (!reduced && document.body.animate) {
    const opts = (d) => ({ duration: 1000, delay: d, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    [...document.querySelectorAll('.nav > *')].forEach((el, i) => el.animate([{ opacity: 0, transform: el.classList.contains('logo') || el.classList.contains('links') ? getComputedStyle(el).transform.replace('none', '') + ' translateY(-10px)' : 'translateY(-10px)' }, { opacity: 1 }], opts(i * 80)));
    [$('h1a'), $('h1b'), $('spec')].forEach((el, i) => el.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], opts(220 + i * 120)));
  }
  if (film) startIntro();
}
let introF = reduced ? .84 : 0, introStarted = false;
function startIntro() {
  if (introStarted) return; introStarted = true;
  film.startPour();
  if (reduced) { introF = .84; onScroll(); return; }
  const t0 = performance.now();
  const step = now => { introF = Math.min(.84, (now - t0) / 1000); onScroll(); if (introF < .84) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
runSplash(entrance);

/* ---------------- Scroll: película, zambullida y anillo ---------------- */
const filmEl = $('top'), stage = $('stage'), filmCv = $('film'), nav = $('nav');
const FK = [[3.94, null], [4.50, 1.10], [5.30, 2.10], [5.60, 2.55], [5.80, 2.95], [6.05, 3.25], [6.94, 5.16]];
function filmTime(t) {
  const v = i => FK[i][1] ?? introF;
  if (t <= FK[0][0]) return v(0);
  for (let i = 1; i < FK.length; i++) if (t <= FK[i][0]) return lerp(v(i - 1), v(i), (t - FK[i - 1][0]) / (FK[i][0] - FK[i - 1][0]));
  return 5.16;
}
let ticking = false;
function onScroll() {
  const vh = innerHeight, sc = -filmEl.getBoundingClientRect().top;
  const p = clamp(sc / (3 * vh)), t = 3.94 + 3 * p;
  const q = clamp((sc - 3 * vh) / vh);
  const tr = q < .3 ? 6.94 + 1.36 * q / .3 : 8.30 + .70 * (q - .3) / .7;
  const ft = filmTime(t);
  $('headline').style.opacity = 1 - smooth(seg(t, 4.55, 4.90));
  const ol = $('outline');
  ol.style.opacity = smooth(seg(t, 4.57, 4.90)) * (1 - smooth(seg(t, 5.80, 6.00)));
  ol.style.transform = `scale(${1 + .07 * seg(t, 4.57, 5.38)})`;
  $('cue').style.opacity = entered ? 1 - smooth(seg(t, 3.94, 4.15)) : 0;
  const dv = q > 0 ? smooth(seg(tr, 6.94, 8.30)) : 0;
  filmCv.style.transform = dv ? `scale(${1 + .22 * dv})` : '';
  filmCv.style.filter = dv ? `brightness(${1 - .38 * dv}) saturate(${1 + .25 * dv})` : '';
  const top = t < 4.3 && sc < vh * .45;
  stage.classList.toggle('top', top);
  if (film) {
    film.setState({ f: ft, reel: q > 0 ? tr : t, transparentTop: top });
    film.setRunning(sc < 5 * vh && !document.hidden);
  }
  ring?.setProgress(q, tr);
  let navA;
  if (sc > 5 * vh - 2) navA = 1;
  else if (q > 0 && tr >= 8.30) navA = ring ? ring.landing.nav : 1;
  else navA = 1 - smooth(seg(t, 5.85, 6.15));
  nav.style.opacity = navA;
  nav.classList.toggle('off', navA <= .5);
  nav.classList.toggle('solid', sc > 5 * vh - 2);
  // Enlace activo
  const secs = ['top', 'directo', 'decimos', 'premios'];
  let cur = 'top'; for (const id of secs.slice(1)) if ($(id).getBoundingClientRect().top < vh * .4) cur = id;
  document.querySelectorAll('.links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + cur));
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); } }, { passive: true });
addEventListener('resize', () => { film?.resize(); ring?.resize(); onScroll(); paintDots(dotsCount); });
document.addEventListener('visibilitychange', onScroll);

/* ---------------- Textos de la película ---------------- */
function drawDay() {
  const now = new Date(), d = E.DRAW_DATE;
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
}
function updateFilmTexts() {
  let a, b, spec;
  const pctTxt = pctNow >= 100 ? '100' : pctNow.toLocaleString('es-ES', { maximumFractionDigits: pctNow < 10 ? 1 : 0 });
  if (snap.mode === 'rehearsal') { a = 'ENSAYO'; b = 'DE 2025.'; spec = `CÁMARA RÁPIDA · ${pctTxt} %`; }
  else if (snap.status >= 2) { a = 'YA ESTÁ'; b = 'CANTADO.'; spec = 'LISTA PROVISIONAL'; }
  else if (snap.status === 1 || Date.now() >= E.DRAW_DATE) { a = 'SE ESTÁ'; b = 'CANTANDO.'; spec = `EN DIRECTO · ${pctTxt} %`; }
  else {
    const days = drawDay();
    if (days > 1) { a = `FALTAN ${days}`; b = 'DÍAS.'; } else { a = 'SE CANTA'; b = days === 1 ? 'MAÑANA.' : 'HOY.'; }
    const ms = E.DRAW_DATE - Date.now(), hh = Math.floor(ms / 3600e3), mm = Math.floor(ms / 60e3) % 60;
    spec = `EN ${hh} H ${String(mm).padStart(2, '0')} MIN · 9:00`;
  }
  if ($('h1a').textContent !== a) $('h1a').textContent = a;
  if ($('h1b').textContent !== b) $('h1b').textContent = b;
  if ($('spec').textContent !== spec) $('spec').textContent = spec;
  if (!film) return;
  const m = snap.majors, t0 = acct().tickets[0];
  if (m.first != null) film.setBigBall(E.fmtNum(m.first), 'EL GORDO');
  else if (t0) film.setBigBall(E.fmtNum(t0.n), 'TU NÚMERO');
  else film.setBigBall('?????', 'EL GORDO');
  const hits = acct().tickets.filter(t => resultFor(t).total > 0).length;
  film.setTagTexts(snap.mode === 'live' && snap.status === 0
    ? ['EL GORDO · 400.000 €', '1.807 PREMIOS', '100.000 NÚMEROS', 'PEDREA · 100 €']
    : [`${pctTxt} % CANTADO`, `${nf(count)} BOLAS`, m.first != null ? `GORDO · ${E.fmtNum(m.first)}` : 'EL GORDO · 400.000 €', `${hits} PREMIADOS TUYOS`]);
}

/* ---------------- Bolas que caen ---------------- */
const dropQ = []; let dropBusy = false;
function queueDrop(item) {
  dropQ.push(item);
  while (dropQ.length > 5) { const i = dropQ.findIndex(d => d.kind === 'pedrea' && !d.mine); if (i < 0) break; dropQ.splice(i, 1); }
  if (!dropBusy) nextDrop();
}
function nextDrop() {
  const d = dropQ.shift(); if (!d) { dropBusy = false; return; }
  dropBusy = true; film?.drop(E.fmtNum(d.n), d.sub);
  setTimeout(nextDrop, d.kind === 'pedrea' ? 1500 : 3200);
}

/* ---------------- Cuenta atrás ---------------- */
function tick() {
  const ms = E.DRAW_DATE - Date.now();
  const live = snap.mode === 'rehearsal' || snap.status >= 1 || ms <= 0;
  $('countdown').hidden = live;
  if (!live) {
    const s = Math.floor(ms / 1000), two = v => String(v).padStart(2, '0');
    $('cd-d').textContent = two(Math.floor(s / 86400)); $('cd-h').textContent = two(Math.floor(s / 3600) % 24);
    $('cd-m').textContent = two(Math.floor(s / 60) % 60); $('cd-s').textContent = two(s % 60);
  }
  updateFilmTexts();
}
setInterval(tick, 1000);

/* ---------------- Aplicar datos ---------------- */
function labelFor(n, m) {
  if (m.first === n) return 'El Gordo · 400.000 € al décimo';
  if (m.second === n) return 'Segundo premio · 125.000 €';
  if (m.third === n) return 'Tercer premio · 50.000 €';
  if (m.fourth.includes(n)) return 'Cuarto premio · 20.000 €';
  if (m.fifth.includes(n)) return 'Quinto premio · 6.000 €';
  return 'Pedrea · 100 € al décimo';
}
function apply(s, orderedNew) {
  snap = s;
  const direct = E.directSet(s.list, s.majors), majorsArr = E.majorsList(s.majors);
  count = direct.size + majorsArr.length;
  pctNow = s.status >= 2 ? 100 : Math.min(99.9, count / E.TOTAL_BOLAS_PREMIO * 100);
  const mine = new Set(acct().tickets.map(t => t.n));
  let fresh = orderedNew || [...majorsArr.filter(n => !prevMajors.has(n)), ...[...direct].filter(n => !prevDirect.has(n))];
  if (primed) for (const n of fresh) {
    const kind = majorsArr.includes(n) ? 'major' : 'pedrea', lab = labelFor(n, s.majors).split(' · ')[0];
    queueDrop({ n, kind, mine: mine.has(n), sub: kind === 'major' || mine.has(n) ? lab.toUpperCase() : '' });
  } else fresh = [...majorsArr];
  recent = [...fresh.slice(-24).reverse(), ...recent].slice(0, 24);
  prevDirect = direct; prevMajors = new Set(majorsArr);
  renderStatus(); renderMajors(s.majors); renderRecent(mine); drawDots(count, fresh.length); renderTickets(); tick();
  primed = true;
}

/* ---------------- Directo ---------------- */
let shownPct = 0;
function tween(from, to, ms, fn) {
  if (reduced || from === to) { fn(to); return; }
  const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - (1 - k) ** 3; fn(from + (to - from) * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
function renderStatus() {
  const fmt = v => v >= 100 ? '100' : v <= 0 ? '0' : v.toLocaleString('es-ES', { maximumFractionDigits: v < 10 ? 1 : 0, minimumFractionDigits: v < 10 ? 1 : 0 });
  tween(shownPct, pctNow, 1400, v => $('pct').textContent = fmt(v)); shownPct = pctNow;
  $('dotsCount').textContent = `${nf(Math.min(count, E.TOTAL_BOLAS_PREMIO))} de 1.807 bolas de premio`;
  $('updated').textContent = snap.updated ? `Actualizado a las ${snap.updated.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Sin datos todavía';
  $('pill').className = 'live' + (snap.status === 1 || snap.mode === 'rehearsal' ? ' on' : '') + (snap.error ? ' err' : '');
  $('pillText').textContent = snap.error ? 'Sin conexión' : snap.mode === 'rehearsal' ? 'Ensayo 2025' : snap.status === 0 ? 'Martes 9:00' : snap.status === 1 ? 'En directo' : 'Terminado';
  const lt = $('liveTitle'), ls = $('liveSub');
  if (snap.status === 0 && snap.mode === 'live') { lt.textContent = 'Aún no ha salido ninguna bola'; ls.textContent = 'El sorteo empieza el martes 22 de diciembre a las 9:00 (hora peninsular) en el Teatro Real. Deja esta página abierta: se actualiza sola.'; }
  else if (snap.status === 1) { lt.textContent = count ? `Van ${nf(count)} bolas de premio` : 'Ya ha empezado el sorteo'; ls.textContent = 'Cada pocos minutos llega la lista nueva y comprobamos todos tus números. No hace falta recargar.'; }
  else { lt.textContent = 'Sorteo terminado'; ls.textContent = snap.mode === 'rehearsal' ? 'Así quedó el sorteo de 2025. Pulsa "Volver al sorteo de 2026" para salir del ensayo.' : 'La lista es provisional hasta que se publique la oficial. Comprueba siempre tu décimo antes de cobrar.'; }
}
const MAJ = [['first', 'El Gordo', '400.000 € al décimo', true], ['second', 'Segundo', '125.000 €'], ['third', 'Tercero', '50.000 €'], ['fourth', 'Cuarto', '20.000 €'], ['fourth', 'Cuarto', '20.000 €'], ...Array.from({ length: 8 }, () => ['fifth', 'Quinto', '6.000 €'])];
let majorsShown = [];
function renderMajors(m) {
  const idx = { fourth: 0, fifth: 0 };
  const vals = MAJ.map(([k]) => (k === 'fourth' || k === 'fifth') ? m[k][idx[k]++] ?? null : m[k]);
  $('majors').innerHTML = MAJ.map(([, name, amt, big], i) => { const v = vals[i], hit = v != null && majorsShown[i] == null && primed; return `<div class="mj ${big ? 'big' : ''} ${v == null ? 'wait' : ''} ${hit ? 'hit' : ''}"><small>${name}</small><b>${v == null ? '–' : E.fmtNum(v)}</b><span>${amt}</span></div>`; }).join('');
  majorsShown = vals;
}
function renderRecent(mine) {
  $('recent').innerHTML = recent.length ? recent.map(n => `<li class="${mine.has(n) ? 'mine' : ''}"><b>${E.fmtNum(n)}</b>${esc(labelFor(n, snap.majors).split(' · ')[0])}</li>`).join('') : '<li class="empty">Aquí irán apareciendo los números según salgan.</li>';
}
const dots = $('dots'); let dotsCount = 0, dotsAnim = 0, dotsFresh = 0;
function drawDots(c, freshN) {
  const from = dotsCount; dotsCount = Math.min(c, E.TOTAL_BOLAS_PREMIO); dotsFresh = freshN;
  cancelAnimationFrame(dotsAnim); const t0 = performance.now(), dur = reduced || !primed ? 0 : 1200;
  const loop = now => { const k = dur ? Math.min(1, (now - t0) / dur) : 1; paintDots(Math.round(from + (dotsCount - from) * (1 - (1 - k) ** 3))); if (k < 1) dotsAnim = requestAnimationFrame(loop); };
  dotsAnim = requestAnimationFrame(loop);
}
function paintDots(filled) {
  const w = dots.clientWidth || 600, dpr = Math.min(devicePixelRatio, 2);
  const cell = Math.max(7, Math.min(17, w / 64)), cols = Math.floor(w / cell), rows = Math.ceil(E.TOTAL_BOLAS_PREMIO / cols), h = rows * cell;
  if (dots.width !== Math.round(w * dpr) || dots.height !== Math.round(h * dpr)) { dots.width = Math.round(w * dpr); dots.height = Math.round(h * dpr); dots.style.height = h + 'px'; }
  const x = dots.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  const r = cell * .36, ox = (w - cols * cell) / 2;
  for (let i = 0; i < E.TOTAL_BOLAS_PREMIO; i++) {
    const cx = ox + (i % cols) * cell + cell / 2, cy = Math.floor(i / cols) * cell + cell / 2;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2);
    if (i < filled) { const g = x.createRadialGradient(cx - r * .35, cy - r * .4, r * .1, cx, cy, r), hot = i >= filled - dotsFresh && dotsFresh < 200; g.addColorStop(0, '#fff8e6'); g.addColorStop(.55, hot ? '#F3D58C' : '#D9A441'); g.addColorStop(1, hot ? '#D9A441' : '#8B5E3C'); x.fillStyle = g; }
    else x.fillStyle = 'rgba(242,236,228,.08)';
    x.fill();
  }
}
new ResizeObserver(() => paintDots(dotsCount)).observe(dots);

/* ---------------- Mis décimos ---------------- */
function resultFor(t) {
  const r = E.prizeFor(t.n, snap.majors, snap.list.get(t.n) || 0), money = E.net(r.total, t.amount);
  const state = r.total > 0 ? 'win' : snap.mode === 'live' && snap.status === 0 ? 'wait' : snap.status >= 2 ? 'none' : 'pending';
  return { ...r, ...money, state };
}
const STATE_TXT = { win: 'Premiado', wait: 'Esperando al sorteo', none: 'Sin premio', pending: 'De momento, nada' };
const amtTxt = a => E.eur(a, a % 1 ? 2 : 0) + (a === 20 ? ' · 1 décimo' : a % 20 === 0 ? ` · ${a / 20} décimos` : '');

function ringItems() {
  const ts = acct().tickets;
  if (!ts.length) return [{ id: 'empty', key: 'empty', state: 'empty', num: '?????', amount: '20 €', sub: 'Apunta tus décimos y los comprobamos solos', stateText: 'AÑADE TU PRIMER NÚMERO', prize: '', notes: '', label: '' }];
  return ts.map(t => {
    const r = resultFor(t), prize = r.state === 'win' ? E.eur(r.gross, r.gross % 1 ? 2 : 0) : '';
    const it = { id: t.id, num: E.pad(t.n), amount: E.eur(t.amount, t.amount % 1 ? 2 : 0), sub: amtTxt(t.amount), label: t.label, state: r.state, stateText: STATE_TXT[r.state].toUpperCase(), prize,
      notes: `${E.fmtNum(t.n)} · ${E.eur(t.amount, t.amount % 1 ? 2 : 0)} / ${STATE_TXT[r.state]}${prize ? ' · ' + prize : ''}` };
    it.key = [it.num, it.sub, it.label, it.state, it.prize].join('|');
    return it;
  });
}

function renderAccounts() {
  $('accounts').innerHTML = store.accounts.map(a => `<button type="button" role="tab" aria-selected="${a.id === store.active}" data-acc="${a.id}">${esc(a.name)} · ${a.tickets.length}</button>`).join('') +
    `<button type="button" class="ghostbtn" id="newAcc">+ Nueva cuenta</button>` + (store.accounts.length > 1 ? `<button type="button" class="ghostbtn" id="delAcc">Borrar esta</button>` : '');
  $('myBtn').textContent = `Mis décimos · ${acct().tickets.length}`;
}
$('accounts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.acc) { store.active = b.dataset.acc; save(); primeWins(); renderAll(); return; }
  if (b.id === 'newAcc') {
    const inp = document.createElement('input'); inp.id = 'accName'; inp.placeholder = 'Familia, Oficina…'; inp.maxLength = 30; b.replaceWith(inp); inp.focus();
    const done = () => { const name = inp.value.trim(); if (name) { const id = uid(); store.accounts.push({ id, name, tickets: [] }); store.active = id; save(); } renderAll(); };
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') done(); if (ev.key === 'Escape') renderAll(); });
    inp.addEventListener('blur', done, { once: true });
  }
  if (b.id === 'delAcc') {
    if (b.dataset.sure) { store.accounts = store.accounts.filter(a => a.id !== store.active); store.active = store.accounts[0].id; save(); renderAll(); }
    else { b.dataset.sure = 1; b.textContent = '¿Seguro? Pulsa otra vez'; }
  }
});

let moneyShown = 0;
function renderTickets() {
  const a = acct(), rows = a.tickets.map((t, i) => ({ t, i, r: resultFor(t) }));
  if (sortBy === 'prize') rows.sort((x, y) => y.r.gross - x.r.gross || x.i - y.i);
  if (sortBy === 'num') rows.sort((x, y) => x.t.n - y.t.n);
  if (sortBy === 'new') rows.sort((x, y) => y.i - x.i);
  $('tickets').innerHTML = rows.length ? rows.map(({ t, r }) => `
    <li class="tk ${r.state}" data-id="${t.id}">
      <canvas class="tk-dec" width="560" height="280" aria-label="Décimo ${E.pad(t.n)}"></canvas>
      <div class="tk-info"><strong>${amtTxt(t.amount)}</strong>${t.label ? `<span>${esc(t.label)}</span>` : ''}
        ${r.parts.length ? `<ul class="tk-parts">${r.parts.map(p => `<li>${esc(p.label)} · ${E.eur(p.amount)}</li>`).join('')}</ul>` : ''}</div>
      <div class="tk-prize"><span class="tk-state">${STATE_TXT[r.state]}</span>${r.state === 'win' ? `<b>${E.eur(r.gross, r.gross % 1 ? 2 : 0)}</b>` : ''}</div>
      <button type="button" class="del" aria-label="Quitar el ${E.pad(t.n)}" title="Quitar">×</button>
    </li>`).join('') : `<li class="empty-tk"><b>Todavía no has apuntado ningún número</b>Escribe el número de tu décimo o participación y lo que juegas en él.</li>`;
  const tot = rows.reduce((o, { t, r }) => (o.played += t.amount, o.gross += r.gross, o.net += r.net, o.hits += r.state === 'win' ? 1 : 0, o), { played: 0, gross: 0, net: 0, hits: 0 });
  $('tPlayed').textContent = E.eur(tot.played, tot.played % 1 ? 2 : 0);
  $('tHits').textContent = `${tot.hits} de ${rows.length}`;
  $('tNet').textContent = E.eur(tot.net, tot.net % 1 ? 2 : 0);
  $('total').classList.toggle('won', tot.gross > 0);
  const waiting = snap.mode === 'live' && snap.status === 0;
  $('tLabel').textContent = waiting ? 'Lo que llevas ganado' : snap.status >= 2 ? 'Te ha tocado en total' : 'Llevas ganado por ahora';
  tween(moneyShown, tot.gross, 1200, v => $('tAmount').textContent = E.eur(v, tot.gross % 1 ? 2 : 0)); moneyShown = tot.gross;
  $('tWords').textContent = waiting ? 'Esperando a que empiece el sorteo' : tot.gross > 0 ? `Cantado: ${E.wordsEuros(Math.round(tot.gross))}` :
    rows.length ? (snap.status >= 2 ? 'Esta vez no ha habido suerte. Salud, que es lo que importa.' : 'Nada todavía. Quedan bolas en el bombo.') : 'Apunta tus números para empezar';
  $('undoBtn').hidden = !undoStack.length;
  $('ringSum').innerHTML = rows.length
    ? `<b>${tot.gross > 0 ? `Llevas ${esc(E.eur(tot.gross, tot.gross % 1 ? 2 : 0))}` : `${rows.length} ${rows.length === 1 ? 'número' : 'números'} en juego`}</b>${esc(E.eur(tot.played, tot.played % 1 ? 2 : 0))} jugados · ${tot.hits} premiado${tot.hits === 1 ? '' : 's'}`
    : '<b>Tu bombo está vacío</b>Apunta tus décimos y participaciones.';
  const ri = ringItems();
  ring?.setItems(ri);
  film?.setDecimos(ri);
  paintThumbs(rows);
  checkWins(rows);
}
// Miniaturas de décimo (con caché por contenido)
const thumbCache = new Map();
function paintThumbs(rows) {
  for (const { t, r } of rows) {
    const cv = document.querySelector(`.tk[data-id="${t.id}"] .tk-dec`); if (!cv) continue;
    const d = { id: t.id, num: E.pad(t.n), label: t.label, amount: E.eur(t.amount, t.amount % 1 ? 2 : 0), state: r.state === 'pending' ? 'wait' : r.state, prize: r.state === 'win' ? E.eur(r.gross, r.gross % 1 ? 2 : 0) : '' };
    const key = JSON.stringify(d);
    let src = thumbCache.get(key);
    if (!src) { src = document.createElement('canvas'); src.width = 560; src.height = 280; drawDecimo(src, d); thumbCache.set(key, src); if (thumbCache.size > 300) thumbCache.delete(thumbCache.keys().next().value); }
    cv.getContext('2d').drawImage(src, 0, 0);
  }
}
decimoReady.then(() => { thumbCache.clear(); renderTickets(); });

function primeWins() { prevWin = new Map(acct().tickets.map(t => [t.id, resultFor(t).total])); }
function checkWins(rows) {
  const won = [];
  for (const { t, r } of rows) { const before = prevWin.get(t.id); if (before !== undefined && r.total > before && primed) won.push({ t, r }); prevWin.set(t.id, r.total); }
  if (!won.length) return;
  won.sort((a, b) => b.r.gross - a.r.gross);
  const best = won[0], msg = `${best.r.parts.at(-1)?.label || 'Premio'} · llevas ${E.eur(best.r.gross)} con este número${won.length > 1 ? ` (y ${won.length - 1} más)` : ''}`;
  toast(`<b>¡${E.fmtNum(best.t.n)} premiado!</b>${esc(msg)}`, 'gold', 8000);
  if (bellOn && document.hidden) try { new Notification(`¡Tu ${E.fmtNum(best.t.n)} ha salido!`, { body: msg }); } catch {}
  celebrate(best.r.total); navigator.vibrate?.([80, 40, 160]);
}
function celebrate(perDecimo) {
  if (reduced || !window.confetti) return;
  const big = perDecimo >= 6000, colors = ['#D9A441', '#F3D58C', '#F2ECE4', '#8B5E3C', '#A3122A'];
  confetti({ particleCount: big ? 220 : 90, spread: big ? 120 : 70, origin: { y: .7 }, colors });
  if (big) setTimeout(() => { confetti({ particleCount: 120, angle: 60, spread: 70, origin: { x: 0, y: .8 }, colors }); confetti({ particleCount: 120, angle: 120, spread: 70, origin: { x: 1, y: .8 }, colors }); }, 350);
}
function toast(html, kind = '', ms = 4000) {
  const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = html; $('toasts').appendChild(d);
  setTimeout(() => { d.style.transition = 'opacity .4s'; d.style.opacity = 0; setTimeout(() => d.remove(), 450); }, ms);
  return d;
}

/* Formulario */
const fNum = $('fNum'), fAmt = $('fAmt'), fLab = $('fLab');
const parseAmt = v => { const x = parseFloat(String(v).replace(/\s|€/g, '').replace(',', '.')); return x > 0 && x <= 1e6 ? Math.round(x * 100) / 100 : null; };
function describe(n) {
  const r = E.prizeFor(n, snap.majors, snap.list.get(n) || 0);
  if (snap.mode === 'live' && snap.status === 0) return 'El sorteo aún no ha empezado.';
  return r.total ? `Ahora mismo lleva ${E.eur(r.total)} al décimo (${r.parts.map(x => x.label).join(', ')}).` : 'De momento, este número no tiene premio.';
}
function peek() {
  const v = fNum.value, p = $('peek');
  if (v.length < 5) { p.textContent = v ? `Faltan ${5 - v.length} cifras (o pulsa Añadir y lo completamos con ceros)` : ''; return; }
  p.textContent = (acct().tickets.some(t => t.n === +v) ? 'Ya lo tienes apuntado en esta cuenta. ' : '') + describe(+v);
}
fNum.addEventListener('input', () => { fNum.value = fNum.value.replace(/\D/g, '').slice(0, 5); peek(); });
document.querySelector('.chips').addEventListener('click', e => { const b = e.target.closest('[data-amt]'); if (b) fAmt.value = b.dataset.amt; });
function addTicket(n, amount, label) { const t = { id: uid(), n, amount, label: (label || '').slice(0, 40) }; acct().tickets.push(t); prevWin.set(t.id, resultFor(t).total); return t; }
$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const raw = fNum.value.replace(/\D/g, ''), amt = parseAmt(fAmt.value);
  if (!raw) { fNum.focus(); return; }
  if (!amt) { $('peek').textContent = 'Escribe cuánto juegas en este número, por ejemplo 20 €.'; fAmt.focus(); return; }
  const t = addTicket(+raw, amt, fLab.value.trim()); save(); renderAll();
  document.querySelector(`.tk[data-id="${t.id}"]`)?.animate?.([{ opacity: 0, transform: 'translateY(-20px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.16,1,.3,1)' });
  ring?.go(acct().tickets.length - 1);
  fNum.value = ''; fLab.value = ''; $('peek').textContent = `${E.pad(t.n)} apuntado.`; fNum.focus();
});
$('bulkBtn').addEventListener('click', () => {
  let ok = 0, bad = 0;
  for (const line of $('bulkText').value.split(/\n+/)) {
    if (!line.trim()) continue;
    const m = line.trim().match(/^(\d{1,5})(?:[\s;,\t]+(\d+(?:[.,]\d{1,2})?)\s*€?)?(?:[\s;,\t]+(.+))?$/);
    if (!m) { bad++; continue; }
    addTicket(+m[1], parseAmt(m[2] || '20') || 20, m[3]?.trim()); ok++;
  }
  save(); renderAll(); if (!bad) $('bulkText').value = '';
  toast(`<b>${ok} número${ok === 1 ? '' : 's'} añadido${ok === 1 ? '' : 's'}</b>${bad ? `${bad} línea${bad === 1 ? '' : 's'} no se entendieron.` : 'Si no pones importe, contamos un décimo (20 €).'}`);
});
$('tickets').addEventListener('click', e => {
  const b = e.target.closest('.del'); if (!b) return;
  const id = b.closest('.tk').dataset.id, a = acct(), i = a.tickets.findIndex(t => t.id === id); if (i < 0) return;
  undoStack.push({ acc: a.id, t: a.tickets[i], i }); a.tickets.splice(i, 1); save(); renderAll();
});
$('undoBtn').addEventListener('click', () => { const u = undoStack.pop(); if (!u) return; store.accounts.find(x => x.id === u.acc)?.tickets.splice(u.i, 0, u.t); save(); renderAll(); });
document.querySelector('.sort').addEventListener('click', e => {
  const b = e.target.closest('[data-sort]'); if (!b) return; sortBy = b.dataset.sort;
  document.querySelectorAll('.sort button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderTickets();
});

/* Compartir cuenta */
const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
$('shareBtn').addEventListener('click', async () => {
  const a = acct(); if (!a.tickets.length) { toast('<b>No hay nada que compartir</b>Apunta primero algún número.'); return; }
  const url = location.origin + location.pathname + '#c=' + b64e(JSON.stringify({ n: a.name, t: a.tickets.map(t => [t.n, t.amount, t.label || '']) }));
  try { await navigator.clipboard.writeText(url); toast('<b>Enlace copiado</b>Ábrelo en el móvil o mándaselo a quien juegue contigo: verá estos mismos números.'); }
  catch { toast(`<b>Copia este enlace</b><span style="word-break:break-all;font-size:12px">${esc(url)}</span>`, '', 15000); }
});
function importFromHash() {
  const m = location.hash.match(/^#c=([\w-]+)/); if (!m) return;
  try {
    const d = JSON.parse(b64d(m[1]));
    const tickets = (d.t || []).filter(x => Number.isInteger(x[0]) && x[0] >= 0 && x[0] < 1e5 && x[1] > 0).slice(0, 500);
    if (!tickets.length) return;
    const el = toast(`<b>${esc(d.n || 'Cuenta compartida')}</b>${tickets.length} números. <button class="btn line sm" type="button" style="margin-top:10px">Añadir como cuenta nueva</button>`, '', 20000);
    el.querySelector('button').addEventListener('click', () => {
      const id = uid(); store.accounts.push({ id, name: String(d.n || 'Compartida').slice(0, 30), tickets: tickets.map(x => ({ id: uid(), n: x[0], amount: +x[1], label: String(x[2] || '').slice(0, 40) })) });
      store.active = id; save(); primeWins(); renderAll(); el.remove(); history.replaceState(null, '', location.pathname); goAdd();
    });
  } catch {}
}

/* Comprobación rápida y avisos */
$('searchBtn').addEventListener('click', () => { const q = $('quick'), open = q.hidden; q.hidden = !open; $('searchBtn').setAttribute('aria-expanded', open); if (open) $('qNum').focus(); });
$('qNum').addEventListener('input', e => { const v = e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); $('qOut').textContent = v.length < 5 ? 'Escribe las cinco cifras.' : describe(+v); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('quick').hidden) { $('quick').hidden = true; $('searchBtn').setAttribute('aria-expanded', false); $('searchBtn').focus(); } });
$('bellBtn').setAttribute('aria-pressed', bellOn);
$('bellBtn').addEventListener('click', async () => {
  if (!('Notification' in window)) { toast('<b>Este navegador no puede avisar</b>Deja la pestaña abierta: verás el aviso aquí.'); return; }
  if (bellOn) { bellOn = false; } else { const p = await Notification.requestPermission().catch(() => 'denied'); bellOn = p === 'granted'; if (!bellOn) toast('<b>Avisos bloqueados</b>Actívalos en los permisos del navegador para esta web.'); }
  try { localStorage.setItem('bombo.bell', bellOn ? '1' : '0'); } catch {}
  $('bellBtn').setAttribute('aria-pressed', bellOn);
  if (bellOn) toast('<b>Te avisaremos</b>Si sale uno de tus números con la pestaña en segundo plano, te llegará una notificación.');
});

/* Reparto de premios */
{
  const max = Math.log10(E.P.first), min = Math.log10(E.P.reintegro) - .6;
  $('bars').innerHTML = E.ESTRUCTURA.map((p, i) => `<li class="bar ${i === 0 ? 'top' : ''}"><span class="bar-name">${p.name}</span><div class="bar-track"><div class="bar-fill" style="width:${((Math.log10(p.amount) - min) / (max - min) * 100).toFixed(1)}%"><b>${E.eur(p.amount)}</b></div></div><span class="bar-count">${nf(p.count)} ${p.count === 1 ? 'número' : 'números'}</span></li>`).join('');
}

/* Aparición al hacer scroll */
if (!reduced && 'IntersectionObserver' in window) {
  const els = document.querySelectorAll('.band .live-head, .dots-wrap, .majors, .recent, .paper-head, .add, .bulk, .total, .tickets, #premios .h2, #premios .muted, .bar');
  els.forEach(el => el.classList.add('rv'));
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -10% 0px' });
  els.forEach(el => io.observe(el));
}

function renderAll() { renderAccounts(); renderTickets(); updateFilmTexts(); peek(); }

/* ---------------- Datos en vivo ---------------- */
let pollT = null;
async function poll() {
  clearTimeout(pollT);
  try { const s = await fetchLive(); liveSnap = s; if (snap.mode !== 'rehearsal') apply(s); }
  catch (err) { console.warn(err); liveSnap.error = true; if (snap.mode !== 'rehearsal') { snap.error = true; renderStatus(); } }
  const near = Math.abs(Date.now() - E.DRAW_DATE) < 15 * 60e3 || (Date.now() > E.DRAW_DATE && Date.now() - E.DRAW_DATE < 12 * 3600e3);
  const delay = liveSnap.error ? 20e3 : liveSnap.status === 1 || near ? 30e3 : 120e3;
  liveSnap.error = false; pollT = setTimeout(poll, delay);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && snap.mode === 'live') poll(); });

/* ---------------- Ensayo ---------------- */
$('rehearseBtn').addEventListener('click', async () => {
  if (snap.mode === 'rehearsal') return stopRehearsal();
  $('rehearseBtn').textContent = 'Cargando…';
  try { rh = rh || await loadRehearsal(); } catch { $('rehearseBtn').textContent = 'Ensayo'; toast('<b>No se pudo cargar el ensayo</b>Prueba de nuevo en un momento.'); return; }
  rhK = 0; recent = []; prevDirect = new Set(); prevMajors = new Set(); primed = false;
  apply(rehearsalSnap(rh, 0)); primeWins();
  $('rbar').hidden = false; $('rehearseBtn').textContent = 'Parar ensayo'; $('rehearseBtn').setAttribute('aria-pressed', 'true');
  scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  const perTick = Math.ceil(rh.total / 600);
  rhTimer = setInterval(() => {
    const from = rhK; rhK = Math.min(rh.total, rhK + perTick);
    apply(rehearsalSnap(rh, rhK), rh.order.slice(from, rhK).map(o => o.n));
    $('rprog').textContent = Math.round(rhK / rh.total * 100) + ' %';
    if (rhK >= rh.total) clearInterval(rhTimer);
  }, 110);
});
function stopRehearsal() {
  clearInterval(rhTimer); $('rbar').hidden = true; $('rehearseBtn').textContent = 'Ensayo'; $('rehearseBtn').setAttribute('aria-pressed', 'false');
  recent = []; prevDirect = new Set(); prevMajors = new Set(); primed = false; dropQ.length = 0;
  apply(liveSnap); primeWins();
}
$('rstop').addEventListener('click', stopRehearsal);

/* ---------------- Arranque ---------------- */
renderAccounts(); renderMajors(snap.majors); paintDots(0); renderTickets(); tick(); primeWins(); importFromHash(); onScroll(); poll();
}
