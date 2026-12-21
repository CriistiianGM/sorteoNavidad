import * as E from './engine.js';
import { fetchLive, loadRehearsal, rehearsalSnap } from './data.js';

{
const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);
const gsap = window.gsap;
const nf = n => n.toLocaleString('es-ES');

/* ---------------- Cuenta (guardada en este navegador) ---------------- */
const KEY = 'bombo.v1';
let store;
try { store = JSON.parse(localStorage.getItem(KEY)); } catch { store = null; }
if (!store?.accounts?.length) { const id = uid(); store = { accounts: [{ id, name: 'Mis décimos', tickets: [] }], active: id }; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
const acct = () => store.accounts.find(a => a.id === store.active) || store.accounts[0];
let sortBy = 'prize';
const undoStack = [];

/* ---------------- Estado del sorteo ---------------- */
const empty = () => ({ mode: 'live', status: 0, majors: E.emptyMajors(), list: new Map(), updated: null });
let liveSnap = empty(), snap = liveSnap;
let prevDirect = new Set(), prevMajors = new Set(), prevWin = new Map(), primed = false;
let recent = [];
let rh = null, rhK = 0, rhTimer = null;
let bombo = null;
let heroSplitDone = false;

/* ---------------- Bombo 3D ---------------- */
import('./bombo.js').then(m => {
  bombo = m.createBombo($('stage'), { reduced });
  $('stage').classList.add('ready');
}).catch(err => console.warn('Bombo 3D no disponible', err));

const dropQ = [];
let dropBusy = false;
function queueDrop(item) {
  dropQ.push(item);
  // Si se acumulan, priorizamos mayores y los tuyos
  while (dropQ.length > 5) {
    const i = dropQ.findIndex(d => d.kind === 'pedrea' && !d.mine);
    if (i < 0) break; dropQ.splice(i, 1);
  }
  if (!dropBusy) nextDrop();
}
function nextDrop() {
  const d = dropQ.shift();
  if (!d) { dropBusy = false; return; }
  dropBusy = true;
  bombo?.drop(E.fmtNum(d.n), d.sub);
  const bc = $('ballCall');
  bc.innerHTML = `<div class="bc"><b>${E.fmtNum(d.n)}</b><span>${esc(d.label)}</span></div>`;
  if (gsap && !reduced) gsap.fromTo(bc.firstChild, { y: 20, opacity: 0, scale: .9 }, { y: 0, opacity: 1, scale: 1, duration: .5, delay: .9, ease: 'back.out(2)' });
  setTimeout(nextDrop, d.kind === 'pedrea' ? 1500 : 3200);
}

/* ---------------- Reloj y cuenta atrás ---------------- */
function tick() {
  const ms = E.DRAW_DATE - Date.now();
  const live = snap.mode === 'rehearsal' || snap.status >= 1 || ms <= 0;
  $('countdown').hidden = live;
  $('heroLive').hidden = !live;
  if (!live) {
    const s = Math.floor(ms / 1000), two = v => String(v).padStart(2, '0');
    $('cd-d').textContent = two(Math.floor(s / 86400));
    $('cd-h').textContent = two(Math.floor(s / 3600) % 24);
    $('cd-m').textContent = two(Math.floor(s / 60) % 60);
    $('cd-s').textContent = two(s % 60);
  }
}
setInterval(tick, 1000);

function heroTitle() {
  if (snap.mode === 'rehearsal') return 'Ensayo: el sorteo de 2025';
  if (snap.status >= 2) return 'Ya está todo cantado';
  if (snap.status === 1) return 'Se está cantando el Gordo';
  const now = new Date(), d = E.DRAW_DATE;
  const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
  if (days <= 0) return 'Hoy se canta el Gordo';
  if (days === 1) return 'El Gordo se canta mañana';
  return `Faltan ${days} días para el Gordo`;
}

/* ---------------- Aplicar un snapshot ---------------- */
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
  const direct = E.directSet(s.list, s.majors);
  const majorsArr = E.majorsList(s.majors);
  const count = direct.size + majorsArr.length;
  const pct = s.status >= 2 ? 100 : Math.min(99.9, (count / E.TOTAL_BOLAS_PREMIO) * 100);
  const mine = new Set(acct().tickets.map(t => t.n));

  // Bolas nuevas
  let fresh = orderedNew || [
    ...majorsArr.filter(n => !prevMajors.has(n)),
    ...[...direct].filter(n => !prevDirect.has(n)),
  ];
  if (primed) {
    for (const n of fresh) {
      const kind = majorsArr.includes(n) ? 'major' : 'pedrea';
      queueDrop({ n, kind, mine: mine.has(n), label: labelFor(n, s.majors), sub: kind === 'major' ? labelFor(n, s.majors).split(' · ')[0] : '' });
    }
  } else {
    fresh = [...majorsArr];
  }
  recent = [...fresh.slice(-24).reverse(), ...recent].slice(0, 24);
  prevDirect = direct; prevMajors = new Set(majorsArr);

  renderStatus(pct, count);
  renderMajors(s.majors);
  renderRecent(mine);
  drawDots(count, fresh.length);
  renderTickets();
  renderMarquee();
  updateChant();
  primed = true;
}

/* ---------------- Directo ---------------- */
let shownPct = 0;
function renderStatus(pct, count) {
  const title = heroTitle();
  if ($('heroTitle').dataset.t !== title) { $('heroTitle').dataset.t = title; if (heroSplitDone) $('heroTitle').textContent = title; }
  tick();
  const to = { v: shownPct };
  const setP = v => { const t = v >= 100 ? '100' : v <= 0 ? '0' : v.toLocaleString('es-ES', { maximumFractionDigits: v < 10 ? 1 : 0, minimumFractionDigits: v < 10 ? 1 : 0 }); $('pct').textContent = t; $('heroPct').textContent = t; };
  if (gsap && !reduced) gsap.to(to, { v: pct, duration: 1.4, ease: 'power2.out', onUpdate: () => setP(to.v) }); else setP(pct);
  shownPct = pct;
  $('heroTube').style.width = pct + '%';
  $('dotsCount').textContent = `${nf(Math.min(count, E.TOTAL_BOLAS_PREMIO))} de 1.807 bolas de premio`;
  $('updated').textContent = snap.updated ? `Actualizado a las ${snap.updated.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Sin datos todavía';

  const pill = $('pill');
  pill.className = 'pill' + (snap.status === 1 || snap.mode === 'rehearsal' ? ' on' : '') + (snap.error ? ' err' : '');
  $('pillText').textContent = snap.error ? 'Sin conexión, reintentando' :
    snap.mode === 'rehearsal' ? 'Ensayo 2025' :
    snap.status === 0 ? 'Empieza el 22 a las 9:00' :
    snap.status === 1 ? 'En directo' : snap.status === 2 ? 'Terminado · lista provisional' : 'Lista oficial';

  const lt = $('liveTitle'), ls = $('liveSub');
  if (snap.status === 0 && snap.mode === 'live') {
    lt.textContent = 'Aún no ha salido ninguna bola';
    ls.textContent = 'El sorteo empieza el martes 22 de diciembre a las 9:00 (hora peninsular) en el Teatro Real. Deja esta página abierta: se actualiza sola.';
  } else if (snap.status === 1) {
    lt.textContent = count ? `Van ${nf(count)} bolas de premio` : 'Ya ha empezado el sorteo';
    ls.textContent = 'Cada pocos minutos llega la lista nueva y comprobamos todos tus números. No hace falta recargar.';
  } else {
    lt.textContent = 'Sorteo terminado';
    ls.textContent = snap.mode === 'rehearsal' ? 'Así quedó el sorteo de 2025. Pulsa "Volver al sorteo de 2026" para salir del ensayo.' : 'La lista es provisional hasta que se publique la oficial. Comprueba siempre tu décimo antes de cobrar.';
  }
}

const MAJ = [
  ['first', 'El Gordo', '400.000 € al décimo', true],
  ['second', 'Segundo', '125.000 €'], ['third', 'Tercero', '50.000 €'],
  ['fourth', 'Cuarto', '20.000 €'], ['fourth', 'Cuarto', '20.000 €'],
  ...Array.from({ length: 8 }, () => ['fifth', 'Quinto', '6.000 €']),
];
let majorsShown = [];
function renderMajors(m) {
  const idx = { fourth: 0, fifth: 0 };
  const vals = MAJ.map(([k]) => (k === 'fourth' || k === 'fifth') ? m[k][idx[k]++] ?? null : m[k]);
  $('majors').innerHTML = MAJ.map(([k, name, amt, big], i) => {
    const v = vals[i], hit = v != null && majorsShown[i] == null && primed;
    return `<div class="mj ${big ? 'big' : ''} ${v == null ? 'wait' : ''} ${hit ? 'hit' : ''}"><small>${name}</small><b>${v == null ? '–' : E.fmtNum(v)}</b><span>${amt}</span></div>`;
  }).join('');
  majorsShown = vals;
}

function renderRecent(mine) {
  const ul = $('recent');
  if (!recent.length) { ul.innerHTML = '<li class="empty">Aquí irán apareciendo los números según salgan.</li>'; return; }
  ul.innerHTML = recent.map(n => `<li class="${mine.has(n) ? 'mine' : ''}"><b>${E.fmtNum(n)}</b>${esc(labelFor(n, snap.majors).split(' · ')[0])}</li>`).join('');
}

// Mapa de 1.807 bolas
const dots = $('dots');
let dotsCount = 0, dotsAnim = 0, dotsFresh = 0;
function drawDots(count, freshN) {
  const from = dotsCount; dotsCount = Math.min(count, E.TOTAL_BOLAS_PREMIO); dotsFresh = freshN;
  cancelAnimationFrame(dotsAnim);
  const t0 = performance.now(), dur = reduced || !primed ? 0 : 1200;
  const loop = now => { const k = dur ? Math.min(1, (now - t0) / dur) : 1; paintDots(Math.round(from + (dotsCount - from) * (1 - (1 - k) ** 3))); if (k < 1) dotsAnim = requestAnimationFrame(loop); };
  dotsAnim = requestAnimationFrame(loop);
}
function paintDots(filled) {
  const w = dots.clientWidth || 600, dpr = Math.min(devicePixelRatio, 2);
  const cell = Math.max(7, Math.min(17, w / 64)), cols = Math.floor(w / cell), rows = Math.ceil(E.TOTAL_BOLAS_PREMIO / cols);
  const h = rows * cell;
  if (dots.width !== Math.round(w * dpr) || dots.height !== Math.round(h * dpr)) { dots.width = Math.round(w * dpr); dots.height = Math.round(h * dpr); dots.style.height = h + 'px'; }
  const x = dots.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  const r = cell * 0.36, ox = (w - cols * cell) / 2;
  for (let i = 0; i < E.TOTAL_BOLAS_PREMIO; i++) {
    const cx = ox + (i % cols) * cell + cell / 2, cy = Math.floor(i / cols) * cell + cell / 2;
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2);
    if (i < filled) {
      const g = x.createRadialGradient(cx - r * .35, cy - r * .4, r * .1, cx, cy, r);
      const hot = i >= filled - dotsFresh && dotsFresh < 200;
      g.addColorStop(0, '#fff8e6'); g.addColorStop(.55, hot ? '#f6d78f' : '#e2b04e'); g.addColorStop(1, hot ? '#e2b04e' : '#9a6a22');
      x.fillStyle = g; x.fill();
    } else { x.fillStyle = 'rgba(251,242,222,.07)'; x.fill(); }
  }
}
new ResizeObserver(() => paintDots(dotsCount)).observe(dots);

/* ---------------- Marquesina ---------------- */
let mqTween = null, mqKey = '';
function renderMarquee() {
  const m = snap.majors, arr = E.majorsList(m);
  const items = arr.length
    ? arr.map(n => `${E.fmtNum(n)} · ${labelFor(n, m).split(' · ')[0]}`)
    : E.ESTRUCTURA.slice(0, 9).map(p => `${p.name} · ${E.eur(p.amount)}`);
  const key = items.join('|'); if (key === mqKey) return; mqKey = key;
  const html = items.map(t => `<span>${esc(t)}</span>`).join('');
  $('mq').innerHTML = html + html;
  if (gsap && !reduced) {
    mqTween?.kill(); gsap.set('#mq', { xPercent: 0 });
    mqTween = gsap.to('#mq', { xPercent: -50, duration: Math.max(24, items.length * 4), ease: 'none', repeat: -1 });
  }
}

/* ---------------- Canto ---------------- */
const SYL = ['cua', 'tro', ' mi', 'llo', 'nes', ' de', ' eu', 'ros'];
$('chantWords').innerHTML = SYL.map(s => `<span class="syl">${s}</span>`).join('');
let chantP = 0;
function chantTarget() {
  if (snap.majors.first != null) return E.pad(snap.majors.first);
  const t = acct().tickets[0];
  return t ? E.pad(t.n) : '00000';
}
function updateChant(p = chantP) {
  chantP = p;
  const tgt = chantTarget();
  const settle = Math.min(1, p / 0.45);
  const digits = tgt.split('').map((d, i) => settle >= (i + 1) / 5 ? d : String(Math.floor((p * 97 * (i + 3)) % 10)));
  $('chantNum').textContent = digits.slice(0, 2).join('') + '.' + digits.slice(2).join('');
  const lit = Math.floor(Math.max(0, (p - 0.4) / 0.5) * SYL.length + 0.001);
  [...$('chantWords').children].forEach((s, i) => s.classList.toggle('on', i < lit || reduced));
  const note = document.querySelector('.chant-note');
  const txt = snap.majors.first != null ? 'El Gordo: así lo cantan, por el billete entero de diez décimos. A cada décimo le tocan 400.000 €.' :
    acct().tickets.length ? 'Así sonaría tu número. Los niños cantan el premio del billete entero: a cada décimo le tocan 400.000 €.' :
    'Los niños cantan el premio del billete entero de diez décimos: a cada décimo le tocan 400.000 €.';
  if (note.textContent !== txt) note.textContent = txt;
}

/* ---------------- Mis décimos ---------------- */
function resultFor(t) {
  const r = E.prizeFor(t.n, snap.majors, snap.list.get(t.n) || 0);
  const money = E.net(r.total, t.amount);
  let state;
  if (r.total > 0) state = 'win';
  else if (snap.mode === 'live' && snap.status === 0) state = 'wait';
  else if (snap.status >= 2) state = 'none';
  else state = 'pending';
  return { ...r, ...money, state };
}
const STATE_TXT = { win: 'Premiado', wait: 'Esperando al sorteo', none: 'Sin premio', pending: 'De momento, nada' };

function renderAccounts() {
  const box = $('accounts');
  box.innerHTML = store.accounts.map(a => `<button type="button" role="tab" aria-selected="${a.id === store.active}" data-acc="${a.id}">${esc(a.name)} · ${a.tickets.length}</button>`).join('') +
    `<button type="button" class="ghostbtn" id="newAcc">+ Nueva cuenta</button>` +
    (store.accounts.length > 1 ? `<button type="button" class="ghostbtn" id="delAcc">Borrar esta</button>` : '');
}
$('accounts').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.acc) { store.active = b.dataset.acc; save(); primeWins(); renderAll(); return; }
  if (b.id === 'newAcc') {
    const inp = document.createElement('input'); inp.id = 'accName'; inp.placeholder = 'Nombre: Familia, Oficina…'; inp.maxLength = 30;
    b.replaceWith(inp); inp.focus();
    const done = () => { const name = inp.value.trim(); if (name) { const id = uid(); store.accounts.push({ id, name, tickets: [] }); store.active = id; save(); } renderAll(); };
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') done(); if (ev.key === 'Escape') renderAll(); });
    inp.addEventListener('blur', done, { once: true });
  }
  if (b.id === 'delAcc') {
    if (b.dataset.sure) { store.accounts = store.accounts.filter(a => a.id !== store.active); store.active = store.accounts[0].id; save(); renderAll(); }
    else { b.dataset.sure = 1; b.textContent = '¿Seguro? Pulsa otra vez'; }
  }
});

function renderTickets() {
  const a = acct();
  const rows = a.tickets.map((t, i) => ({ t, i, r: resultFor(t) }));
  if (sortBy === 'prize') rows.sort((x, y) => y.r.gross - x.r.gross || x.i - y.i);
  if (sortBy === 'num') rows.sort((x, y) => x.t.n - y.t.n);
  if (sortBy === 'new') rows.sort((x, y) => y.i - x.i);

  const ul = $('tickets');
  ul.innerHTML = rows.length ? rows.map(({ t, r }) => `
    <li class="tk ${r.state}" data-id="${t.id}">
      <span class="tk-num">${E.pad(t.n)}</span>
      <div class="tk-info">
        <strong>${E.eur(t.amount, t.amount % 1 ? 2 : 0)} jugados${t.amount === 20 ? ' · 1 décimo' : t.amount % 20 === 0 ? ` · ${t.amount / 20} décimos` : ''}</strong>
        ${t.label ? `<span>${esc(t.label)}</span>` : ''}
        ${r.parts.length ? `<ul class="tk-parts">${r.parts.map(p => `<li>${esc(p.label)} · ${E.eur(p.amount)}</li>`).join('')}</ul>` : ''}
      </div>
      <div class="tk-prize">
        <span class="tk-state">${STATE_TXT[r.state]}</span>
        ${r.state === 'win' ? `<b>${E.eur(r.gross, r.gross % 1 ? 2 : 0)}</b>` : ''}
      </div>
      <button type="button" class="del" aria-label="Quitar el ${E.pad(t.n)}" title="Quitar">×</button>
    </li>`).join('')
    : `<li class="empty-tk"><b>Todavía no has apuntado ningún número</b>Escribe el número de tu décimo o participación y lo que juegas en él.</li>`;

  // Totales
  const tot = rows.reduce((o, { t, r }) => (o.played += t.amount, o.gross += r.gross, o.net += r.net, o.hits += r.state === 'win' ? 1 : 0, o), { played: 0, gross: 0, net: 0, hits: 0 });
  $('tPlayed').textContent = E.eur(tot.played, tot.played % 1 ? 2 : 0);
  $('tHits').textContent = `${tot.hits} de ${rows.length}`;
  $('tNet').textContent = E.eur(tot.net, tot.net % 1 ? 2 : 0);
  $('total').classList.toggle('won', tot.gross > 0);
  const waiting = snap.mode === 'live' && snap.status === 0;
  $('tLabel').textContent = waiting ? 'Lo que llevas ganado' : snap.status >= 2 ? 'Te ha tocado en total' : 'Llevas ganado por ahora';
  animateMoney($('tAmount'), tot.gross);
  $('tWords').textContent = waiting ? 'Esperando a que empiece el sorteo' :
    tot.gross > 0 ? `Cantado: ${E.wordsEuros(Math.round(tot.gross))}` :
    rows.length ? (snap.status >= 2 ? 'Esta vez no ha habido suerte. Salud, que es lo que importa.' : 'Nada todavía. Quedan bolas en el bombo.') : 'Apunta tus números para empezar';
  $('tWords').hidden = false;
  $('undoBtn').hidden = !undoStack.length;
  checkWins(rows);
}

let moneyShown = 0;
function animateMoney(el, v) {
  const o = { v: moneyShown }; moneyShown = v;
  const put = x => el.textContent = E.eur(x, v % 1 ? 2 : 0);
  if (gsap && !reduced && o.v !== v) gsap.to(o, { v, duration: 1.2, ease: 'power3.out', onUpdate: () => put(o.v) }); else put(v);
}

function primeWins() { prevWin = new Map(acct().tickets.map(t => [t.id, resultFor(t).total])); }
function checkWins(rows) {
  const won = [];
  for (const { t, r } of rows) {
    const before = prevWin.get(t.id);
    if (before !== undefined && r.total > before && primed) won.push({ t, r });
    prevWin.set(t.id, r.total);
  }
  if (!won.length) return;
  won.sort((a, b) => b.r.gross - a.r.gross);
  const best = won[0];
  toast(`<b>¡${E.fmtNum(best.t.n)} premiado!</b>${esc(best.r.parts.at(-1)?.label || 'Premio')} · llevas ${E.eur(best.r.gross)} con este número${won.length > 1 ? ` (y ${won.length - 1} más)` : ''}`, 'gold', 8000);
  celebrate(best.r.total);
  navigator.vibrate?.([80, 40, 160]);
  for (const { t } of won) document.querySelector(`.tk[data-id="${t.id}"]`)?.animate?.([{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function celebrate(perDecimo) {
  if (reduced || !window.confetti) return;
  const big = perDecimo >= 6000;
  const colors = ['#e2b04e', '#f6d78f', '#fbf2de', '#b3122b'];
  confetti({ particleCount: big ? 220 : 90, spread: big ? 120 : 70, origin: { y: .7 }, colors, scalar: 1.1 });
  if (big) setTimeout(() => { confetti({ particleCount: 120, angle: 60, spread: 70, origin: { x: 0, y: .8 }, colors }); confetti({ particleCount: 120, angle: 120, spread: 70, origin: { x: 1, y: .8 }, colors }); }, 350);
}

function toast(html, kind = '', ms = 4000) {
  const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = html;
  $('toasts').appendChild(d);
  if (gsap && !reduced) gsap.from(d, { y: 30, opacity: 0, duration: .45, ease: 'back.out(1.8)' });
  setTimeout(() => { d.style.transition = 'opacity .4s'; d.style.opacity = 0; setTimeout(() => d.remove(), 450); }, ms);
  return d;
}

/* Formulario */
const fNum = $('fNum'), fAmt = $('fAmt'), fLab = $('fLab');
const parseAmt = v => { const x = parseFloat(String(v).replace(/\s|€/g, '').replace(',', '.')); return x > 0 && x <= 1e6 ? Math.round(x * 100) / 100 : null; };
fNum.addEventListener('input', () => { fNum.value = fNum.value.replace(/\D/g, '').slice(0, 5); peek(); });
fAmt.addEventListener('input', peek);
function peek() {
  const v = fNum.value, p = $('peek');
  if (v.length < 5) { p.textContent = v ? `Faltan ${5 - v.length} cifras (o pulsa Añadir y lo completamos con ceros)` : ''; return; }
  const n = +v, dup = acct().tickets.some(t => t.n === n);
  const r = E.prizeFor(n, snap.majors, snap.list.get(n) || 0);
  let msg = snap.mode === 'live' && snap.status === 0 ? 'El sorteo aún no ha empezado.' :
    r.total ? `Ahora mismo lleva ${E.eur(r.total)} al décimo (${r.parts.map(x => x.label).join(', ')}).` : 'De momento, este número no tiene premio.';
  if (dup) msg = 'Ya lo tienes apuntado en esta cuenta. ' + msg;
  p.textContent = msg;
}
document.querySelector('.chips').addEventListener('click', e => { const b = e.target.closest('[data-amt]'); if (b) { fAmt.value = b.dataset.amt; peek(); } });

function addTicket(n, amount, label) {
  const t = { id: uid(), n, amount, label: (label || '').slice(0, 40) };
  acct().tickets.push(t); prevWin.set(t.id, resultFor(t).total); return t;
}
$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const raw = fNum.value.replace(/\D/g, '');
  const amt = parseAmt(fAmt.value);
  if (!raw) { fNum.focus(); return; }
  if (!amt) { $('peek').textContent = 'Escribe cuánto juegas en este número, por ejemplo 20 €.'; fAmt.focus(); return; }
  const t = addTicket(+raw, amt, fLab.value.trim());
  save(); renderAll();
  const li = document.querySelector(`.tk[data-id="${t.id}"]`);
  if (li && gsap && !reduced) gsap.from(li, { y: -24, opacity: 0, scale: .96, duration: .55, ease: 'back.out(1.7)' });
  fNum.value = ''; fLab.value = ''; $('peek').textContent = `${E.pad(t.n)} apuntado.`; fNum.focus();
});
$('bulkBtn').addEventListener('click', () => {
  let ok = 0, bad = 0;
  for (const line of $('bulkText').value.split(/\n+/)) {
    const m = line.trim().match(/^(\d{1,5})(?:[\s;,\t]+(\d+(?:[.,]\d{1,2})?)\s*€?)?(?:[\s;,\t]+(.+))?$/);
    if (!line.trim()) continue;
    if (!m) { bad++; continue; }
    addTicket(+m[1], parseAmt(m[2] || '20') || 20, m[3]?.trim()); ok++;
  }
  save(); renderAll();
  $('bulkText').value = bad ? $('bulkText').value : '';
  toast(`<b>${ok} número${ok === 1 ? '' : 's'} añadido${ok === 1 ? '' : 's'}</b>${bad ? `${bad} línea${bad === 1 ? '' : 's'} no se entendieron.` : 'Si no pones importe, contamos un décimo (20 €).'}`);
});
$('tickets').addEventListener('click', e => {
  const b = e.target.closest('.del'); if (!b) return;
  const id = b.closest('.tk').dataset.id, a = acct(), i = a.tickets.findIndex(t => t.id === id);
  if (i < 0) return;
  undoStack.push({ acc: a.id, t: a.tickets[i], i }); a.tickets.splice(i, 1); save(); renderAll();
});
$('undoBtn').addEventListener('click', () => {
  const u = undoStack.pop(); if (!u) return;
  const a = store.accounts.find(x => x.id === u.acc); if (a) a.tickets.splice(u.i, 0, u.t);
  save(); renderAll();
});
document.querySelector('.sort').addEventListener('click', e => {
  const b = e.target.closest('[data-sort]'); if (!b) return;
  sortBy = b.dataset.sort;
  document.querySelectorAll('.sort button').forEach(x => x.setAttribute('aria-pressed', x === b));
  renderTickets();
});

/* Compartir cuenta por enlace */
const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
$('shareBtn').addEventListener('click', async () => {
  const a = acct();
  if (!a.tickets.length) { toast('<b>No hay nada que compartir</b>Apunta primero algún número.'); return; }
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
      store.active = id; save(); primeWins(); renderAll(); el.remove();
      history.replaceState(null, '', location.pathname);
      document.getElementById('decimos').scrollIntoView({ behavior: 'smooth' });
    });
  } catch {}
}

/* ---------------- Reparto de premios ---------------- */
{
  const max = Math.log10(E.P.first), min = Math.log10(E.P.reintegro) - 0.6;
  $('bars').innerHTML = E.ESTRUCTURA.map((p, i) => `
    <li class="bar ${i === 0 ? 'top' : ''}">
      <span class="bar-name">${p.name}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${((Math.log10(p.amount) - min) / (max - min) * 100).toFixed(1)}%"><b>${E.eur(p.amount)}</b></div></div>
      <span class="bar-count">${nf(p.count)} ${p.count === 1 ? 'número' : 'números'}</span>
    </li>`).join('');
}

function renderAll() { renderAccounts(); renderTickets(); updateChant(); peek(); }

/* ---------------- Datos en vivo ---------------- */
let pollT = null;
async function poll() {
  clearTimeout(pollT);
  try {
    const s = await fetchLive();
    liveSnap = s;
    if (snap.mode !== 'rehearsal') apply(s);
  } catch (err) {
    console.warn(err);
    liveSnap.error = true;
    if (snap.mode !== 'rehearsal') { snap.error = true; renderStatus(shownPct, prevDirect.size + prevMajors.size); }
  }
  const near = Math.abs(Date.now() - E.DRAW_DATE) < 15 * 60e3 || (Date.now() > E.DRAW_DATE && Date.now() - E.DRAW_DATE < 12 * 3600e3);
  const delay = liveSnap.error ? 20e3 : liveSnap.status === 1 || near ? 30e3 : 120e3;
  liveSnap.error = false;
  pollT = setTimeout(poll, delay);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && snap.mode === 'live') poll(); });

/* ---------------- Ensayo ---------------- */
$('rehearseBtn').addEventListener('click', async () => {
  if (snap.mode === 'rehearsal') return stopRehearsal();
  $('rehearseBtn').textContent = 'Cargando ensayo…';
  try { rh = rh || await loadRehearsal(); } catch { $('rehearseBtn').textContent = 'Ensayar con el sorteo de 2025'; toast('<b>No se pudo cargar el ensayo</b>Prueba de nuevo en un momento.'); return; }
  rhK = 0; recent = []; prevDirect = new Set(); prevMajors = new Set(); primed = false;
  apply(rehearsalSnap(rh, 0)); primeWins();
  $('rbar').hidden = false; $('rehearseBtn').textContent = 'Parar el ensayo';
  document.getElementById('top').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  const perTick = Math.ceil(rh.total / 600);
  rhTimer = setInterval(() => {
    const from = rhK; rhK = Math.min(rh.total, rhK + perTick);
    apply(rehearsalSnap(rh, rhK), rh.order.slice(from, rhK).map(o => o.n));
    $('rprog').textContent = Math.round(rhK / rh.total * 100) + ' %';
    if (rhK >= rh.total) clearInterval(rhTimer);
  }, 110);
});
function stopRehearsal() {
  clearInterval(rhTimer); $('rbar').hidden = true; $('rehearseBtn').textContent = 'Ensayar con el sorteo de 2025';
  recent = []; prevDirect = new Set(); prevMajors = new Set(); primed = false; dropQ.length = 0;
  snap = liveSnap; apply(liveSnap); primeWins();
}
$('rstop').addEventListener('click', stopRehearsal);

/* ---------------- Animaciones de scroll ---------------- */
function motion() {
  const title = $('heroTitle');
  const text = heroTitle(); title.dataset.t = text;
  if (!gsap || reduced) { title.textContent = text; heroSplitDone = true; return; }
  title.innerHTML = text.split(' ').map(w => `<span style="display:inline-block;white-space:nowrap">${[...w].map(c => `<span class="ch">${esc(c)}</span>`).join('')}</span>`).join(' ');
  heroSplitDone = true;
  const ST = window.ScrollTrigger; gsap.registerPlugin(ST);
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .from('.kicker', { y: 20, opacity: 0, duration: .8 })
    .from('.h-hero .ch', { yPercent: 110, rotate: 8, opacity: 0, duration: 1.1, stagger: .025 }, '-=.5')
    .from('.lead, .count, .hero-live, .cta', { y: 30, opacity: 0, duration: .9, stagger: .08 }, '-=.8')
    .from('.stage', { scale: .85, opacity: 0, duration: 1.6 }, 0);

  gsap.to('.hero-copy', { yPercent: -18, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to('.stage', { yPercent: 12, scale: .92, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  ST.create({ start: 40, end: 'max', onToggle: s => $('nav').classList.toggle('solid', s.isActive) });
  // La marquesina acelera con la velocidad del scroll
  ST.create({ onUpdate: s => { if (!mqTween) return; const v = Math.min(5, 1 + Math.abs(s.getVelocity()) / 400); gsap.to(mqTween, { timeScale: v, duration: .3, overwrite: true }); gsap.to(mqTween, { timeScale: 1, duration: 1.2, delay: .3 }); } });

  for (const sel of ['#directo .live-head', '.dots-wrap', '#majors', '.recent', '#decimos .paper-head', '.add', '.bulk', '.total', '#premios .h2', '#premios .muted']) {
    gsap.from(sel, { y: 50, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: sel, start: 'top 88%', once: true } });
  }
  gsap.from('.bar-fill', { scaleX: 0, duration: 1.2, ease: 'expo.out', stagger: .07, scrollTrigger: { trigger: '#bars', start: 'top 80%', once: true } });
  gsap.from('.big-pct', { scale: .6, opacity: 0, duration: 1.2, ease: 'elastic.out(1,.6)', scrollTrigger: { trigger: '.big-pct', start: 'top 85%', once: true } });

  ST.create({ trigger: '#chant', start: 'top top', end: 'bottom bottom', scrub: true, onUpdate: s => updateChant(s.progress) });
  gsap.fromTo('.chant-num', { scale: .7 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '#chant', start: 'top bottom', end: 'center center', scrub: true } });
}

/* ---------------- Arranque ---------------- */
renderAccounts();
renderMajors(snap.majors);
renderMarquee();
paintDots(0);
renderTickets();
motion();
updateChant(reduced ? 1 : 0);
tick();
primeWins();
importFromHash();
poll();
}
