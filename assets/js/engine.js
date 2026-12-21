// Motor de premios del Sorteo Extraordinario de Navidad.
// Importes por décimo (20 €). Estructura del sorteo de 2026 (igual que 2025).
export const DECIMO = 20;
export const TOTAL_BOLAS_PREMIO = 1807; // 1+1+1+2+8 mayores + 1.794 pedreas
export const DRAW_DATE = new Date('2026-12-22T09:00:00+01:00');
export const YEAR = 2026;

export const P = {
  first: 400000, second: 125000, third: 50000, fourth: 20000, fifth: 6000, pedrea: 100,
  apx1: 2000, apx2: 1250, apx3: 960, centena: 100, terminacion: 100, reintegro: 20,
};

export const ESTRUCTURA = [
  { name: 'El Gordo', amount: P.first, count: 1 },
  { name: 'Segundo premio', amount: P.second, count: 1 },
  { name: 'Tercer premio', amount: P.third, count: 1 },
  { name: 'Cuartos premios', amount: P.fourth, count: 2 },
  { name: 'Quintos premios', amount: P.fifth, count: 8 },
  { name: 'Aproximaciones al Gordo', amount: P.apx1, count: 2 },
  { name: 'Aproximaciones al segundo', amount: P.apx2, count: 2 },
  { name: 'Aproximaciones al tercero', amount: P.apx3, count: 2 },
  { name: 'Pedrea', amount: P.pedrea, count: 1794 },
  { name: 'Centenas de 1º, 2º, 3º y cuartos', amount: P.centena, count: 495 },
  { name: 'Dos últimas cifras de 1º, 2º y 3º', amount: P.terminacion, count: 2997 },
  { name: 'Reintegro (última cifra del Gordo)', amount: P.reintegro, count: 9999 },
];

export const pad = n => String(n).padStart(5, '0');
export const fmtNum = n => pad(n).replace(/^(\d{2})(\d{3})$/, '$1.$2');
export const eur = (v, d = 0) => v.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: d, minimumFractionDigits: d });

const near = (n, v) => n === (v + 1) % 100000 || n === (v + 99999) % 100000;

/** Premios derivados de los mayores ya cantados. m = {first,second,third,fourth:[],fifth:[]} (null si aún no han salido) */
export function derived(num, m) {
  const n = +num, s = pad(n), out = [];
  const add = (label, amount, kind) => out.push({ label, amount, kind });
  if (m.first === n) add('El Gordo', P.first, 'major');
  if (m.second === n) add('Segundo premio', P.second, 'major');
  if (m.third === n) add('Tercer premio', P.third, 'major');
  m.fourth.forEach(v => v === n && add('Cuarto premio', P.fourth, 'major'));
  m.fifth.forEach(v => v === n && add('Quinto premio', P.fifth, 'major'));
  if (m.first != null && near(n, m.first)) add('Aproximación al Gordo', P.apx1, 'apx');
  if (m.second != null && near(n, m.second)) add('Aproximación al segundo', P.apx2, 'apx');
  if (m.third != null && near(n, m.third)) add('Aproximación al tercero', P.apx3, 'apx');
  const cen = [[m.first, 'del Gordo'], [m.second, 'del segundo'], [m.third, 'del tercero'], ...m.fourth.map(v => [v, 'de un cuarto'])];
  for (const [v, l] of cen) if (v != null && v !== n && pad(v).slice(0, 3) === s.slice(0, 3)) add(`Centena ${l}`, P.centena, 'centena');
  for (const [v, l] of [[m.first, 'del Gordo'], [m.second, 'del segundo'], [m.third, 'del tercero']])
    if (v != null && v !== n && pad(v).slice(3) === s.slice(3)) add(`Dos últimas cifras ${l}`, P.terminacion, 'term');
  if (m.first != null && m.first !== n && pad(m.first)[4] === s[4]) add('Reintegro', P.reintegro, 'reintegro');
  return out;
}

export const emptyMajors = () => ({ first: null, second: null, third: null, fourth: [], fifth: [] });
export const majorsList = m => [m.first, m.second, m.third, ...m.fourth, ...m.fifth].filter(v => v != null);

/**
 * Premio por décimo de un número.
 * listed: importe por décimo según la lista publicada (o 0 si no aparece).
 */
export function prizeFor(num, majors, listed = 0) {
  const parts = derived(num, majors);
  const sum = parts.reduce((a, p) => a + p.amount, 0);
  const extra = listed - sum;
  if (extra > 0) {
    const isMajor = parts.some(p => p.kind === 'major');
    parts.push({ label: !isMajor && extra === P.pedrea ? 'Pedrea' : 'Otros premios de la lista', amount: extra, kind: 'pedrea' });
  }
  const total = Math.max(listed, sum);
  return { total, parts };
}

/** Cuántas bolas de premio han salido ya (mayores + pedreas directas) */
export function directSet(list, majors) {
  const majorsSet = new Set(majorsList(majors));
  const set = new Set();
  for (const [k, v] of list) {
    if (majorsSet.has(k)) continue;
    const d = derived(k, majors).reduce((a, p) => a + p.amount, 0);
    if (v - d >= P.pedrea) set.add(k);
  }
  return set;
}

/** Hacienda: 20 % sobre lo que exceda de 40.000 € por décimo, prorrateado si se juega menos o más de un décimo. */
export function net(prizePerDecimo, played) {
  const ratio = played / DECIMO;
  const gross = prizePerDecimo * ratio;
  const tax = Math.max(0, prizePerDecimo - 40000) * 0.2 * ratio;
  return { gross, tax, net: gross - tax };
}

// ---- Números a palabras (para "cantar" los premios) ----
const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
function lt1000(n, apoc) {
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100), r = n % 100, out = [];
  if (c) out.push(C[c]);
  if (r) {
    let w = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' y ' + U[r % 10] : '');
    if (apoc) w = w.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
    out.push(w);
  }
  return out.join(' ');
}
export function words(n) {
  n = Math.round(n);
  if (n === 0) return 'cero';
  const mill = Math.floor(n / 1e6), th = Math.floor((n % 1e6) / 1000), r = n % 1000, out = [];
  if (mill) out.push(mill === 1 ? 'un millón' : lt1000(mill, true) + ' millones');
  if (th) out.push(th === 1 ? 'mil' : lt1000(th, true) + ' mil');
  if (r) out.push(lt1000(r, false));
  return out.join(' ');
}
export const wordsEuros = n => {
  const w = words(n);
  return (/uno$/.test(w) ? w.replace(/uno$/, 'un') : w) + (/(millón|millones)$/.test(w) ? ' de euros' : ' euros');
};
