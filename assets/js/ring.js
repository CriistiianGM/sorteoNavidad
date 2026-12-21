// Sección 2: carrusel 3D en anillo con tus décimos. Una línea luminosa rodea el del centro.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = x => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
const eout = x => 1 - (1 - x) ** 3;
const eio = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
const STEP = Math.PI / 3;
const CW = 540, CH = 300, BASE = -266;

const ARCS = {
  desk: { L: 'M394,352 Q484,288 612,278', R: 'M892,306 Q1012,310 1106,398' },
  small: { L: 'M30,420 Q120,360 290,348', R: 'M330,348 Q500,360 600,420' },
};

export function createRing(section, { reduced = false, onCta, onOpen, onLanding } = {}) {
  const canvas = section.querySelector('#ringCanvas');
  const svg = section.querySelector('#ringLabels');
  const pager = section.querySelector('#pager');
  const cta = section.querySelector('#ringCta');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = .62;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .9;
  const keyL = new THREE.DirectionalLight(0xfff3e4, 1.6); keyL.position.set(-300, 600, 700); scene.add(keyL);
  const camera = new THREE.PerspectiveCamera(24, 1, 10, 20000);
  const group = new THREE.Group(); scene.add(group);

  // Sombra suave bajo cada décimo
  const shC = document.createElement('canvas'); shC.width = shC.height = 128;
  { const x = shC.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(47,34,25,.35)'); g.addColorStop(1, 'rgba(47,34,25,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const shTex = new THREE.CanvasTexture(shC);

  // Geometría del décimo: placa redondeada fina
  const shape = new THREE.Shape(); const r = 22, w2 = CW / 2, h2 = CH / 2;
  shape.moveTo(-w2 + r, -h2); shape.lineTo(w2 - r, -h2); shape.quadraticCurveTo(w2, -h2, w2, -h2 + r); shape.lineTo(w2, h2 - r); shape.quadraticCurveTo(w2, h2, w2 - r, h2);
  shape.lineTo(-w2 + r, h2); shape.quadraticCurveTo(-w2, h2, -w2, h2 - r); shape.lineTo(-w2, -h2 + r); shape.quadraticCurveTo(-w2, -h2, -w2 + r, -h2);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 10, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2 }); bodyGeo.translate(0, 0, -5);
  const faceGeo = new THREE.ShapeGeometry(shape); {
    const uv = faceGeo.attributes.uv, p = faceGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + w2) / CW, (p.getY(i) + h2) / CH);
  }

  const STYLE = {
    win: { paper: '#F3D58C', paper2: '#E2B04E', ink: '#2F2219', band: '#A3122A', bandInk: '#FBF2DE' },
    wait: { paper: '#F7F1E8', paper2: '#E9DFD2', ink: '#2F2219', band: '#2F2219', bandInk: '#F2ECE4' },
    pending: { paper: '#F7F1E8', paper2: '#E9DFD2', ink: '#2F2219', band: '#8B5E3C', bandInk: '#F2ECE4' },
    none: { paper: '#E3D8CA', paper2: '#CDBFAF', ink: '#5A4A3E', band: '#9C8A7A', bandInk: '#F2ECE4' },
    empty: { paper: '#F7F1E8', paper2: '#E9DFD2', ink: '#8B5E3C', band: '#C9A27E', bandInk: '#2F2219' },
  };
  function faceTexture(it) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 600; const x = c.getContext('2d');
    const s = STYLE[it.state] || STYLE.wait;
    const g = x.createLinearGradient(0, 0, 1080, 600); g.addColorStop(0, s.paper); g.addColorStop(1, s.paper2);
    x.fillStyle = g; x.fillRect(0, 0, 1080, 600);
    // guilloché suave
    x.strokeStyle = 'rgba(47,34,25,.06)'; x.lineWidth = 2;
    for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(820, 300, 60 + i * 16, 30 + i * 9, .3, 0, Math.PI * 2); x.stroke(); }
    // perforado
    x.fillStyle = 'rgba(47,34,25,.18)'; for (let y = 30; y < 600; y += 28) { x.beginPath(); x.arc(46, y, 5, 0, Math.PI * 2); x.fill(); }
    x.strokeStyle = s.ink; x.globalAlpha = .35; x.lineWidth = 3; x.strokeRect(84, 30, 966, 540); x.globalAlpha = 1;
    x.fillStyle = s.ink; x.textBaseline = 'alphabetic';
    x.font = '700 30px Manrope, sans-serif'; try { x.letterSpacing = '4px'; } catch {}
    x.fillText('SORTEO DE NAVIDAD · 22·12·2026', 120, 92);
    try { x.letterSpacing = '0px'; } catch {}
    x.textAlign = 'right'; x.font = '800 30px Fraunces, Georgia, serif'; x.fillText(it.label ? it.label.slice(0, 22) : 'El Bombo', 1010, 92); x.textAlign = 'left';
    x.font = `800 ${it.state === 'empty' ? 120 : 250}px Fraunces, Georgia, serif`;
    x.fillText(it.num, 112, it.state === 'empty' ? 300 : 342, 880);
    x.font = '600 36px Manrope, sans-serif'; x.fillText(it.sub || '', 122, 412, 860);
    // banda de estado
    x.fillStyle = s.band; x.beginPath(); x.roundRect(120, 448, 890, 92, 14); x.fill();
    x.fillStyle = s.bandInk; x.font = '800 40px Manrope, sans-serif'; x.fillText(it.stateText, 152, 508, 560);
    if (it.prize) { x.textAlign = 'right'; x.font = '800 54px Fraunces, Georgia, serif'; x.fillText(it.prize, 980, 512, 340); x.textAlign = 'left'; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }

  let items = [], nodes = [];
  function build(list) {
    for (const n of nodes) { group.remove(n.obj); n.face.material.map.dispose(); n.face.material.dispose(); n.body.material.dispose(); n.shadow.material.dispose(); }
    nodes = list.map(it => {
      const obj = new THREE.Group();
      const card = new THREE.Group(); card.position.y = BASE + CH / 2 + 14; card.rotation.x = -.06; obj.add(card);
      const body = new THREE.Mesh(bodyGeo, new THREE.MeshStandardMaterial({ color: new THREE.Color(STYLE[it.state]?.paper2 || '#E9DFD2').multiplyScalar(.95), roughness: .78, transparent: true }));
      const face = new THREE.Mesh(faceGeo, new THREE.MeshStandardMaterial({ map: faceTexture(it), roughness: .7, transparent: true }));
      face.position.z = 7.5;
      card.add(body, face);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(CW * 1.25, 160), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
      shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, BASE - 2, 0); obj.add(shadow);
      group.add(obj);
      return { obj, card, body, face, shadow, key: it.key };
    });
  }
  function setItems(list, keepActive = true) {
    const sameShape = list.length === items.length && list.every((it, i) => it.id === items[i].id);
    if (sameShape) {
      list.forEach((it, i) => { if (it.key !== nodes[i].key) { const old = nodes[i].face.material.map; nodes[i].face.material.map = faceTexture(it); nodes[i].face.material.needsUpdate = true; old.dispose(); nodes[i].key = it.key; nodes[i].body.material.color.set(STYLE[it.state]?.paper2 || '#E9DFD2').multiplyScalar(.95); } });
      items = list; renderLabels(); renderPager(); return;
    }
    items = list; build(list);
    if (!keepActive || active >= items.length) { active = Math.max(0, Math.min(items.length - 1, active)); }
    pos = active; renderLabels(); renderPager();
  }

  // Línea luminosa
  const lineU = { lo: { value: 0 }, hi: { value: 0 }, time: { value: 0 } };
  const pts = [[-1000, 72, -600], [-720, 64, -320], [-440, 42, -100], [-235, 56, 10]].map(p => new THREE.Vector3(...p));
  { const m = new THREE.Matrix4().compose(new THREE.Vector3(-30, -112, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(.98, 0, -.20)), new THREE.Vector3(1, 1, 1));
    for (let a = -.62 * Math.PI; a >= -2.56 * Math.PI; a -= .1) pts.push(new THREE.Vector3(Math.cos(a) * 300, Math.sin(a) * 200, 0).applyMatrix4(m)); }
  pts.push(...[[250, 34, -30], [430, -22, -130], [660, -120, -390], [960, -200, -640]].map(p => new THREE.Vector3(...p)));
  const path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const lineGroup = new THREE.Group(); scene.add(lineGroup);
  const lineLayers = [[2.4, '#FFF7EC', 1], [6, '#F3C978', .5], [13, '#D9A441', .18]].map(([rad, col, op]) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...lineU, col: { value: new THREE.Color(col) }, op: { value: op } },
      vertexShader: 'varying float vu; void main(){ vu = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform float lo, hi, time, op; uniform vec3 col; varying float vu;
        void main(){ float u = vu;
          float vis = smoothstep(lo, lo + .02, u) * (1. - smoothstep(hi - .004, hi, u));
          float ends = smoothstep(0., .07, u) * (1. - smoothstep(.9, 1., u));
          float flow = .62 + .38 * pow(.5 + .5 * sin((3. * u - .32 * time) * 6.2831853), 5.);
          float head = hi < .999 && hi > .001 ? exp(-pow((hi - u) * 70., 2.)) : 0.;
          gl_FragColor = vec4(col + .4 * head, op * (vis * ends * flow + 1.6 * head)); }`,
      transparent: true, depthWrite: false, toneMapped: false,
    });
    const m = new THREE.Mesh(new THREE.TubeGeometry(path, 900, rad, 10, false), mat); m.renderOrder = 3; lineGroup.add(m);
    return { mat, op };
  });

  // Cámara y unidades
  let w = 1, h = 1, RU = 1, OX = 0, OY = 0, isSmall = false;
  function resize() {
    const rc = section.getBoundingClientRect(); w = rc.width; h = rc.height;
    isSmall = matchMedia('(max-width:819px), (orientation:portrait) and (max-width:1024px)').matches;
    if (!isSmall) { RU = Math.min(w / 1440, h / 728); OX = (w - 1440 * RU) / 2; OY = (h - 728 * RU) / 2; }
    else { RU = Math.min(w / 620, h / 960); OX = (w - 620 * RU) / 2; const nav = document.querySelector('.links'); const nb = nav ? nav.getBoundingClientRect().bottom : 120; OY = Math.max(h / 2 - 440 * RU, nb + 14 - 52 * RU); }
    renderer.setSize(w, h, false);
    const fw = isSmall ? 620 : 1440, fh = isSmall ? 960 : 728;
    const d = (h / RU / 2) / Math.tan(12 * Math.PI / 180);
    const fcx = (w / 2 - OX) / RU - fw / 2, fcy = fh / 2 - (h / 2 - OY) / RU;
    camera.aspect = w / h; camera.fov = 24; camera.position.set(fcx, fcy + 40, d); camera.lookAt(fcx, fcy, 0); camera.updateProjectionMatrix();
    section.style.setProperty('--r', RU + 'px'); section.style.setProperty('--ox', OX + 'px'); section.style.setProperty('--oy', OY + 'px');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    renderLabels();
  }

  // Etiquetas curvas (anterior y siguiente)
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function arcD(d) { return d.replace(/(-?\d+),(-?\d+)/g, (_, a, b) => `${(+a * RU + OX).toFixed(1)},${(+b * RU + OY).toFixed(1)}`); }
  function renderLabels() {
    const A = isSmall ? ARCS.small : ARCS.desk, n = items.length;
    const fs = isSmall ? 25 * RU : Math.max(12, 23 * RU);
    const prev = n > 1 ? items[(active - 1 + n) % n] : null, next = n > 1 ? items[(active + 1) % n] : null;
    const line = (it, side) => {
      if (!it) return '';
      const [l1, l2 = ''] = it.notes.split(' / ');
      const off2 = side === 'L' ? 46 * RU : 40 * RU;
      return `<text font-size="${fs.toFixed(1)}"><textPath href="#arc${side}" startOffset="${side === 'L' ? '0' : '8%'}"><tspan dy="${side === 'L' ? -12 : -10}">${esc(l1)}</tspan></textPath></text>` +
        (l2 ? `<text font-size="${(fs * .8).toFixed(1)}" class="l2"><textPath href="#arc${side}" startOffset="${(side === 'L' ? off2 : off2 + 30 * RU).toFixed(1)}"><tspan dy="${side === 'L' ? 14 : 16}">${esc(l2)}</tspan></textPath></text>` : '');
    };
    svg.innerHTML = `<defs><path id="arcL" d="${arcD(A.L)}"/><path id="arcR" d="${arcD(A.R)}"/></defs>${line(prev, 'L')}${line(next, 'R')}`;
  }
  function renderPager() {
    const n = items.length;
    if (n <= 1) { pager.innerHTML = ''; return; }
    pager.innerHTML = n <= 12
      ? items.map((it, i) => `<button type="button" data-i="${i}" aria-label="Décimo ${esc(it.num)}" aria-current="${i === active}"><i></i></button>`).join('')
      : `<span class="pcount">${active + 1} / ${n}</span>`;
  }
  pager.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) go(+b.dataset.i); });

  // Estado del carrusel
  let active = 0, pos = 0, q = 0, tr = 6.94, L = 0, dir = 0, sw = null, queued = null, time = 0, landing = { spin: 1, labels: 1, nav: 1, ctaLine: 1, warm: 1 };
  function wrapDiff(d) { const n = items.length; if (n < 2) return d; d = ((d % n) + n) % n; if (d > n / 2) d -= n; return d; }
  function go(i) {
    const n = items.length; if (n < 2) return;
    i = ((i % n) + n) % n; if (i === active && !sw) return;
    if (sw) { queued = i; return; }
    const steps = wrapDiff(i - active);
    if (!steps) return;
    if (reduced) { active = i; pos = i; renderLabels(); renderPager(); kick(); return; }
    sw = { from: pos, to: pos + steps, target: i, k: 0, dur: 600 * Math.abs(steps) ** .5, t0: performance.now(), mid: false };
    kick();
  }
  const next = () => go(active + 1), prev = () => go(active - 1);

  // Gestos: arrastre y clic en tercios
  let drag = null;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, used: false }; });
  addEventListener('pointerup', e => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; const d = drag; drag = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? next() : prev(); return; }
    if (Math.hypot(dx, dy) < 8 && e.target === canvas) {
      const rx = (e.clientX - section.getBoundingClientRect().left) / w;
      if (rx < 1 / 3) prev(); else if (rx > 2 / 3) next(); else onOpen?.(items[active]);
    }
  });
  addEventListener('keydown', e => {
    if (q < .995 || e.target.closest?.('input,textarea')) return;
    const rc = section.getBoundingClientRect(); if (rc.bottom < 100 || rc.top > innerHeight - 100) return;
    if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev();
  });
  cta.addEventListener('click', () => onCta?.());

  function setProgress(nq, ntr) {
    q = nq; tr = ntr;
    const want = q >= .995 ? 1 : -4.12;
    if (want !== dir) { dir = want; kick(); }
    kick();
  }
  const landingVals = Lv => ({
    spin: eio(seg(Lv, 0, .60)), labels: smooth(seg(Lv, .40, .70)), nav: smooth(seg(Lv, .60, .80)),
    ctaLine: smooth(seg(Lv, .70, .83)), warm: eio(seg(Lv, 1.17, 1.53)),
  });

  // Centro de la circunferencia: proyección del centro del décimo central
  const cWorld = new THREE.Vector3(), cProj = new THREE.Vector3();
  function circleCenter() {
    cWorld.set(0, BASE + CH / 2 + 14 + group.position.y, 0); cProj.copy(cWorld).project(camera);
    return [(cProj.x + 1) / 2 * w, (1 - cProj.y) / 2 * h];
  }

  let running = false, last = performance.now(), visible = false;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; kick(); }, { threshold: 0 });
  io.observe(section);
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }

  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    time += dt;
    // Aterrizaje
    if (reduced) L = q >= .995 ? 1.53 : 0;
    else L = clamp(L + dt * dir, 0, 1.53);
    const prevNav = landing.nav;
    landing = landingVals(L);
    if (landing.nav !== prevNav) onLanding?.(landing);
    // Cambio de décimo
    let labelsA = landing.labels, lo = 0, hi;
    if (sw) {
      sw.k = Math.min(1, (now - sw.t0) / sw.dur);
      const e = eio(sw.k); pos = lerp(sw.from, sw.to, e);
      if (!sw.mid && sw.k >= .45) { sw.mid = true; active = sw.target; renderLabels(); renderPager(); }
      labelsA *= sw.k < .3 ? 1 - sw.k / .3 : sw.k < .55 ? 0 : seg(sw.k, .55, .85);
      if (sw.k < .45) { lo = eio(sw.k / .45); hi = 1; } else { lo = 0; hi = eio((sw.k - .45) / .55); }
      if (sw.k >= 1) { pos = active; sw = null; if (queued != null) { const qd = queued; queued = null; go(qd); } }
    } else {
      hi = L > 0 ? lerp(.3, 1, eio(seg(L, 0, .55))) : .3 * smooth(seg(tr, 8.70, 9.0));
      if (reduced) hi = 1;
    }
    lineU.lo.value = lo; lineU.hi.value = hi; lineU.time.value = time;
    lineLayers.forEach(l => l.mat.uniforms.op.value = l.op * lerp(.7, 1, landing.warm));

    // Posiciones
    const isSm = isSmall, rx = isSm ? 520 : 720, rz = 1190;
    const spinOff = (1 - landing.spin);
    nodes.forEach((nd, k) => {
      const d = wrapDiff(k - pos - spinOff * (sw ? 0 : 1) * (items.length > 1 ? 1 : 0));
      const th = d * STEP;
      const vis = Math.abs(th) < Math.PI ? smooth(clamp((Math.cos(th) + .35) / .55)) : 0;
      nd.obj.visible = vis > .001;
      nd.obj.position.set(rx * Math.sin(th), 0, rz * (Math.cos(th) - 1));
      let yaw = -th * .22;
      const near = 1 - smooth(clamp((Math.abs(th) - .35) / .5));
      if (!sw && landing.spin < 1) yaw += Math.sin(Math.PI * landing.spin) * (Math.PI / 2) * Math.sign(th || -1) * near * .9;
      if (sw && near > .5) yaw += Math.sin(Math.PI * eio(sw.k)) * Math.PI * .5 * Math.sign(sw.to - sw.from);
      nd.obj.rotation.y = yaw;
      nd.face.material.opacity = nd.body.material.opacity = vis; nd.shadow.material.opacity = vis * .9;
    });
    group.position.y = -560 * (1 - eout(seg(tr, 8.30, 8.66)));
    lineGroup.position.y = group.position.y;
    lineGroup.visible = items.length > 0;

    // Escenario
    renderer.toneMappingExposure = lerp(.62, 1, landing.warm);
    const c1 = [0xD9, 0xCE, 0xC1], c2 = [0xF2, 0xEC, 0xE4];
    section.style.background = `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], landing.warm))).join(',')})`;
    section.style.setProperty('--labels', labelsA.toFixed(3));
    section.style.setProperty('--ctaLine', landing.ctaLine.toFixed(3));
    section.style.setProperty('--fill', landing.warm.toFixed(3));
    section.style.setProperty('--warm', landing.warm.toFixed(3));

    // Circunferencia de revelado
    const fullR = Math.hypot(w, h) / 2 + 40;
    const KN = [[8.30, 0], [8.38, .09], [8.50, .12], [8.62, .20], [8.74, .32], [8.86, .45], [9.00, -1]];
    let rad = 0;
    for (let i = 1; i < KN.length; i++) if (tr <= KN[i][0]) { const a = KN[i - 1][1] * w, b = KN[i][1] < 0 ? fullR : KN[i][1] * w; rad = lerp(a, b, seg(tr, KN[i - 1][0], KN[i][0])); break; }
    if (tr > 9) rad = fullR;
    rad = Math.max(0, rad);
    if (q >= .995 || (reduced && q > .5)) section.style.clipPath = 'none';
    else { const [cx, cy] = circleCenter(); section.style.clipPath = `circle(${rad.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`; }

    renderer.render(scene, camera);
    const moving = sw || (dir > 0 && L < 1.53) || (dir < 0 && L > 0) || (visible && !reduced);
    if (moving) requestAnimationFrame(frame); else running = false;
  }

  resize();
  return { setItems, setProgress, resize, go, next, prev, get landing() { return landing; }, get active() { return active; }, kick };
}
