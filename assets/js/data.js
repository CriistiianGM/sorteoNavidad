// Fuentes de datos. La web oficial (loteriasyapuestas.es) bloquea peticiones automáticas y
// la API de El País cerró, así que usamos la API abierta (CORS *) que publica los datos de RTVE.
import { YEAR, DECIMO, emptyMajors, majorsList, derived, P } from './engine.js';

const API = 'https://api-loteria.pabloclementeperez.com/output/';
const bust = () => `?t=${Math.floor(Date.now() / 15000)}`;

async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

function majorsFromResumen(r) {
  const m = emptyMajors();
  const v = k => (r[k] != null && +r[k] >= 0 ? +r[k] : null);
  m.first = v('numero1'); m.second = v('numero2'); m.third = v('numero3');
  m.fourth = [v('numero4'), v('numero5')].filter(x => x != null);
  m.fifth = [6, 7, 8, 9, 10, 11, 12, 13].map(i => v('numero' + i)).filter(x => x != null);
  return m;
}

/** Snapshot uniforme: { mode, status(0..4), message, majors, list: Map(num -> € por décimo), updated } */
export async function fetchLive() {
  const st = await getJSON(API + 'LoteriaNavidadCurrentStatus.json' + bust());
  const snap = { mode: 'live', status: +st.status || 0, message: st.message || '', majors: emptyMajors(), list: new Map(), updated: new Date(), year: +st.year };
  if (+st.year !== YEAR || snap.status === 0) return snap;
  const [res, list] = await Promise.all([
    getJSON(API + 'LoteriaNavidadResumen.json' + bust()).catch(() => null),
    getJSON(API + 'LoteriaNavidad.json' + bust()).catch(() => null),
  ]);
  if (res && +res.year === YEAR) snap.majors = majorsFromResumen(res);
  // Solo aceptamos la lista si es la de este año (antes del sorteo contiene la de 2025).
  if (list && String(list.year) === String(YEAR)) {
    for (const [k, v] of Object.entries(list)) if (/^\d+$/.test(k)) snap.list.set(+k, (+v) / 10);
  }
  return snap;
}

// ---------- Ensayo: reproduce el sorteo de 2025 a cámara rápida ----------
export async function loadRehearsal() {
  const d = await getJSON('data/navidad-2025.json');
  const list = new Map(Object.entries(d.list).map(([k, v]) => [+k, v / 10]));
  const majorsAll = d.majors;
  const mset = new Set(majorsList(majorsAll));
  const pedreas = [];
  for (const [k, v] of list) {
    if (mset.has(k)) continue;
    const s = derived(k, majorsAll).reduce((a, p) => a + p.amount, 0);
    if (v - s >= P.pedrea) pedreas.push(k);
  }
  // Orden de salida: pedreas barajadas con los 13 mayores intercalados al azar.
  const order = pedreas.map(n => ({ n, kind: 'pedrea' }));
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const majorsSeq = [
    ['fifth', majorsAll.fifth[0]], ['fourth', majorsAll.fourth[0]], ['fifth', majorsAll.fifth[1]], ['fifth', majorsAll.fifth[2]],
    ['third', majorsAll.third], ['fifth', majorsAll.fifth[3]], ['fifth', majorsAll.fifth[4]], ['fourth', majorsAll.fourth[1]],
    ['second', majorsAll.second], ['fifth', majorsAll.fifth[5]], ['first', majorsAll.first], ['fifth', majorsAll.fifth[6]], ['fifth', majorsAll.fifth[7]],
  ];
  majorsSeq.forEach(([kind, n], i) => {
    const at = Math.floor(((i + 0.6) / majorsSeq.length) * order.length);
    order.splice(at + i, 0, { n, kind });
  });
  return { order, total: order.length };
}

/** Construye el snapshot del ensayo tras `k` bolas cantadas. */
export function rehearsalSnap(rh, k) {
  const majors = emptyMajors();
  const ped = new Set();
  for (let i = 0; i < k; i++) {
    const { n, kind } = rh.order[i];
    if (kind === 'pedrea') ped.add(n);
    else if (kind === 'fourth' || kind === 'fifth') majors[kind].push(n);
    else majors[kind] = n;
  }
  // La "lista" del ensayo: solo pedreas directas; el motor añade lo derivado de los mayores.
  const list = new Map();
  for (const n of ped) list.set(n, derived(n, majors).reduce((a, p) => a + p.amount, 0) + P.pedrea);
  return { mode: 'rehearsal', status: k >= rh.total ? 2 : 1, message: '', majors, list, updated: new Date(), year: 2025, sung: k };
}

export { DECIMO };
