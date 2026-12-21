// Sección 1: "película" en tiempo real controlada por el scroll.
// Las bolas caen al bombo, la cámara entra en la jaula, sube la bola grande con el número
// y unas etiquetas 3D salen disparadas como radios desde el remolino de bolas.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { decimoCanvas, dorsoCanvas, paperBump, ready as decimoReady } from './decimo.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = x => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
const eout = x => 1 - (1 - x) ** 3;
const LINEN = new THREE.Color('#F2ECE4');

// Claves de cámara por segundo de película
const KEYS = [
  [0.00, [3.1, 1.25, 9.4], [0, -0.15, 0]],
  [0.84, [3.0, 1.2, 9.0], [0, -0.15, 0]],
  [1.10, [2.8, 1.1, 8.1], [0, -0.2, 0]],
  [2.00, [1.35, 0.85, 4.3], [0, -0.3, 0]],
  [2.40, [0.55, 0.42, 2.25], [0, -0.55, 0]],
  [2.80, [0.25, 0.12, 1.15], [0, -0.65, -0.3]],
  [3.25, [0.1, -0.32, 0.95], [0, -0.62, -1]],
  [4.20, [-0.35, -0.45, 0.92], [0.25, -0.72, -1]],
  [5.16, [-0.62, -0.5, 0.78], [0.45, -0.8, -0.95]],
];

const TAGS = [
  { a: 17.7, rf: 113, rn: 226, dn: -400, w: 42 },
  { a: 4.0, rf: 239, rn: 370, dn: -350, w: 36 },
  { a: -170.4, rf: 198, rn: 351, dn: -380, w: 40 },
  { a: -27.0, rf: 171, rn: 346, dn: -360, w: 40 },
  { a: 154, rf: 199, rn: 370, dn: -250, w: 9 },
  { a: -10, rf: 60, rn: 120, dn: -250, w: 8 },
  { a: 75, rf: 70, rn: 150, dn: -250, w: 7 },
];

export function createFilm(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.1;
  // Iluminación fotográfica real: HDRI de un estudio navideño (Poly Haven, CC0)
  new RGBELoader().load('assets/tex/christmas_photo_studio_04_1k.hdr', hdr => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(hdr).texture; scene.environmentIntensity = .95;
    scene.environmentRotation = new THREE.Euler(0, 2.2, 0); hdr.dispose();
  });
  const TL = new THREE.TextureLoader();
  const tex = (name, rep = 1, srgb = false) => { const t = TL.load('assets/tex/' + name + '.jpg'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  const camera = new THREE.PerspectiveCamera(32, 1, 0.03, 100);
  const key = new THREE.DirectionalLight(0xfff3e4, 2.2);
  key.position.set(-3, 6, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); key.shadow.bias = -0.0005; key.shadow.radius = 6;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0xfff6ea, 0xc8b8a9, 0.9));

  // Latón pulido, bolas de madera clara (boj) y losa de mármol, con texturas fotográficas
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xe0ac4a, metalness: 1, roughness: 0.16, clearcoat: .4, clearcoatRoughness: .2 });
  const goldDark = new THREE.MeshPhysicalMaterial({ color: 0xb9883a, metalness: 1, roughness: 0.26 });
  const boj = new THREE.MeshStandardMaterial({ map: tex('white_maple_veneer_diff', .5, true), normalMap: tex('white_maple_veneer_nor', .5), roughnessMap: tex('white_maple_veneer_rough', .5), color: 0xfff1da, roughness: .9 });
  boj.normalScale.set(.6, .6);
  const stone = new THREE.MeshStandardMaterial({ map: tex('marble_01_diff', 1.2, true), normalMap: tex('marble_01_nor', 1.2), roughnessMap: tex('marble_01_rough', 1.2), color: 0xfaf3ea });
  const velvet = new THREE.MeshStandardMaterial({ map: tex('velour_velvet_diff', 2, true), normalMap: tex('velour_velvet_nor', 2), color: 0xb0303f, roughness: .95, side: THREE.DoubleSide });

  const R = 1.55;
  const world = new THREE.Group(); scene.add(world);
  const cage = new THREE.Group(); world.add(cage);
  const ringGeo = new THREE.TorusGeometry(R, 0.024, 12, 160);
  for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(ringGeo, gold); m.rotation.x = i / 14 * Math.PI; m.castShadow = true; cage.add(m); }
  for (const f of [-0.75, -0.4, 0, 0.4, 0.75]) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R * Math.cos(Math.asin(f)), f === 0 ? 0.045 : 0.02, 8, 120), f === 0 ? goldDark : gold);
    m.rotation.y = Math.PI / 2; m.position.x = R * f; m.castShadow = true; cage.add(m);
  }
  for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 40), goldDark); c.rotation.z = Math.PI / 2; c.position.x = s * R; cage.add(c); }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, R * 2 + 0.9, 24), goldDark); axle.rotation.z = Math.PI / 2; world.add(axle);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.35, 24), gold); post.position.set(s * (R + 0.42), -1.15, 0); post.castShadow = true; world.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), gold); knob.position.set(s * (R + 0.42), 0, 0); world.add(knob);
  }
  const slab = new THREE.Mesh(new THREE.BoxGeometry(R * 2 + 2.2, 0.22, 3.4), stone); slab.position.y = -2.42; slab.receiveShadow = true; slab.castShadow = true; world.add(slab);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.14, 64, 1, true), gold); tray.position.set(0, -2.24, 0.95); world.add(tray);
  const trayRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 12, 64), gold); trayRim.rotation.x = Math.PI / 2; trayRim.position.set(0, -2.17, 0.95); world.add(trayRim);
  const trayB = new THREE.Mesh(new THREE.CircleGeometry(0.48, 48), velvet); trayB.rotation.x = -Math.PI / 2; trayB.position.set(0, -2.29, 0.95); trayB.receiveShadow = true; world.add(trayB);
  // Tubo de salida de las bolas, de cristal
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.7, 32, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: .05, transmission: .9, thickness: .05, transparent: true, opacity: .5 }));
  tube.position.set(0, -R - .2, .45); tube.rotation.x = .5; world.add(tube);

  // Décimos sobre la losa
  const bump = new THREE.CanvasTexture(paperBump());
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const dorso = new THREE.CanvasTexture(dorsoCanvas()); dorso.colorSpace = THREE.SRGBColorSpace;
  function paperGeo(w, h, curl) {
    const g = new THREE.PlaneGeometry(w, h, 32, 8), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (w / 2), v = p.getY(i) / (h / 2); p.setZ(i, curl * (u * u) + .012 * Math.sin(v * 3 + u * 2)); }
    g.computeVertexNormals(); return g;
  }
  const DEC = [
    { pos: [1.55, -2.302, 1.1], rz: -.32, curl: .03 },
    { pos: [1.95, -2.296, .72], rz: -.08, curl: .025 },
    { pos: [-1.7, -2.302, 1.15], rz: .42, curl: .035 },
  ];
  const decs = DEC.map(c => {
    const front = new THREE.MeshStandardMaterial({ roughness: .82, bumpMap: bump, bumpScale: .6, color: 0xffffff });
    const back = new THREE.MeshStandardMaterial({ map: dorso, roughness: .85, side: THREE.BackSide });
    const geo = paperGeo(1.0, .5, c.curl);
    const g = new THREE.Group();
    const m1 = new THREE.Mesh(geo, front), m2 = new THREE.Mesh(geo, back);
    m1.receiveShadow = m1.castShadow = true;
    g.add(m1, m2); g.rotation.set(-Math.PI / 2, 0, c.rz); g.position.set(...c.pos); world.add(g);
    return { front };
  });
  let decKey = '';
  function setDecimos(list) {
    const key = JSON.stringify(list.slice(0, 3)); if (key === decKey) return; decKey = key;
    decimoReady.then(() => decs.forEach((d, i) => {
      const it = list[i % Math.max(1, list.length)] || { num: '00000', state: 'wait' };
      const t = new THREE.CanvasTexture(decimoCanvas(it, 1536)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      d.front.map?.dispose(); d.front.map = t; d.front.needsUpdate = true;
    }));
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.18 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.53; floor.receiveShadow = true; scene.add(floor);

  // Bolas
  const small = matchMedia('(max-width: 819px)').matches;
  const N = small ? 80 : 120, rb = 0.1;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(rb, 20, 14), boj, N); balls.castShadow = true; balls.frustumCulled = false; world.add(balls);
  const pos = [], vel = [], rel = [], spinQ = [];
  for (let i = 0; i < N; i++) {
    pos.push(new THREE.Vector3((Math.random() - .5) * .25, 7 + i * 0.06, (Math.random() - .5) * .25));
    vel.push(new THREE.Vector3()); rel.push(0.12 + i * 0.006); spinQ.push(new THREE.Quaternion().random());
  }
  let poured = false, pourT = 0;
  const settleInside = () => { for (let i = 0; i < N; i++) { pos[i].randomDirection().multiplyScalar(Math.random() * (R - .3)); pos[i].y = -Math.abs(pos[i].y) * .8; rel[i] = -1; } };
  if (reduced) { settleInside(); poured = true; }

  let omega = reduced ? 0.5 : 2.0;
  const g = new THREE.Vector3(0, -9.8, 0), tmp = new THREE.Vector3(), wallV = new THREE.Vector3();
  function step(dt) {
    const Rin = R - rb - 0.03;
    for (let i = 0; i < N; i++) {
      const p = pos[i], v = vel[i];
      if (rel[i] > 0) { if (!poured || pourT < rel[i]) continue; }
      v.addScaledVector(g, dt); p.addScaledVector(v, dt);
      const d = p.length();
      if (rel[i] > 0 && d < Rin) rel[i] = -1; // ya está dentro
      if (rel[i] < 0 && d > Rin) {
        const nrm = tmp.copy(p).divideScalar(d); p.copy(nrm).multiplyScalar(Rin);
        const vn = v.dot(nrm); if (vn > 0) v.addScaledVector(nrm, -1.45 * vn);
        wallV.set(0, -omega * p.z, omega * p.y); v.lerp(wallV, 0.12);
      }
    }
    for (let i = 0; i < N; i++) {
      if (rel[i] > 0) continue;
      for (let j = i + 1; j < N; j++) {
        if (rel[j] > 0) continue;
        const a = pos[i], b = pos[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 4 * rb * rb && d2 > 1e-8) {
          const d = Math.sqrt(d2), o = (2 * rb - d) / 2, nx = dx / d, ny = dy / d, nz = dz / d;
          a.x -= nx * o; a.y -= ny * o; a.z -= nz * o; b.x += nx * o; b.y += ny * o; b.z += nz * o;
          const rv = (vel[j].x - vel[i].x) * nx + (vel[j].y - vel[i].y) * ny + (vel[j].z - vel[i].z) * nz;
          if (rv < 0) { const k = -0.85 * rv; vel[i].x -= nx * k; vel[i].y -= ny * k; vel[i].z -= nz * k; vel[j].x += nx * k; vel[j].y += ny * k; vel[j].z += nz * k; }
        }
      }
    }
  }
  function crown() { for (let i = 0; i < N; i++) if (rel[i] < 0 && pos[i].y < -0.6) vel[i].y += 4 + Math.random() * 3; omega = 4.5; }

  // Bola grande (sube y se queda arriba a la izquierda)
  function numberTexture(text, sub) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const x = c.getContext('2d');
    x.fillStyle = '#F4E7CC'; x.fillRect(0, 0, 1024, 512);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const cx of [256, 768]) {
      x.fillStyle = '#3B2719'; x.font = '800 118px Fraunces, Georgia, serif'; x.fillText(text, cx, sub ? 236 : 256, 440);
      if (sub) { x.fillStyle = '#8B5E3C'; x.font = '700 38px Manrope, sans-serif'; x.fillText(sub, cx, 330, 400); }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const bigMat = new THREE.MeshStandardMaterial({ map: numberTexture('?????', ''), roughness: 0.35 });
  const big = new THREE.Mesh(new THREE.SphereGeometry(0.13, 64, 40), bigMat); big.visible = false; scene.add(big);
  let bigKey = '';
  function setBigBall(text, sub = '') {
    const k = text + '|' + sub; if (k === bigKey) return; bigKey = k;
    const old = bigMat.map; bigMat.map = numberTexture(text, sub); bigMat.needsUpdate = true; old?.dispose();
  }

  // Bolas numeradas que caen a la bandeja al cantarse un premio
  const dropping = [], dropGeo = new THREE.SphereGeometry(0.28, 48, 32);
  function drop(text, sub) {
    const m = new THREE.Mesh(dropGeo, new THREE.MeshStandardMaterial({ map: numberTexture(text, sub), roughness: .4 }));
    m.castShadow = true; m.position.set(0, -R + .15, .3); m.scale.setScalar(.2); world.add(m);
    dropping.push({ m, t: 0 });
    while (dropping.length > 3) { const o = dropping.shift(); world.remove(o.m); o.m.material.map.dispose(); o.m.material.dispose(); }
    omega = reduced ? 1 : 4.5;
  }

  // Etiquetas 3D (escena y cámara propias)
  const tagScene = new THREE.Scene();
  const tagCam = new THREE.PerspectiveCamera(34, 1, 1, 20000);
  const tags = [];
  let tagTexts = ['EL GORDO · 400.000 €', '1.807 PREMIOS', '100.000 NÚMEROS', 'PEDREA · 100 €'];
  function tagTexture(b, text) {
    const len = Math.hypot(b.rn - b.rf, b.dn), W = 2048, H = Math.max(24, Math.round(W * b.w / len));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, 'rgba(62,26,20,0)'); gr.addColorStop(.03, 'rgba(62,26,20,.96)'); gr.addColorStop(.97, 'rgba(90,20,24,.96)'); gr.addColorStop(1, 'rgba(90,20,24,0)');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,240,220,.10)'; x.fillRect(0, 0, W, Math.max(2, .04 * H));
    if (text) {
      const fs = Math.round(.72 * H); x.font = `400 ${fs}px Anton, Impact, sans-serif`;
      try { x.letterSpacing = Math.round(.03 * H) + 'px'; } catch {}
      x.fillStyle = '#F6D78F'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const mw = x.measureText(text).width, sx = Math.min(1, W * .9 / mw);
      x.save(); x.translate(W / 2, .54 * H); x.scale(sx, 1); x.fillText(text, 0, 0); x.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function buildTags() {
    for (const tg of tags) { tagScene.remove(tg.mesh); tg.mesh.material.map.dispose(); }
    tags.length = 0;
    TAGS.forEach((b, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 1, 1, 0]), 2));
      geo.setIndex([0, 1, 2, 1, 3, 2]);
      const mat = new THREE.MeshBasicMaterial({ map: tagTexture(b, tagTexts[i] || ''), transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; tagScene.add(mesh);
      tags.push({ b, mesh });
    });
  }
  (document.fonts?.load ? Promise.all([document.fonts.load('400 40px Anton'), document.fonts.load('800 40px Fraunces')]) : Promise.resolve()).then(buildTags, buildTags);
  function setTagTexts(arr) { if (arr.join('|') === tagTexts.join('|')) return; tagTexts = arr; if (tags.length) buildTags(); }

  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vD = new THREE.Vector3(), vN = new THREE.Vector3(), vW = new THREE.Vector3(), pr = new THREE.Vector3(), pr2 = new THREE.Vector3();
  function updateTags(t, w, h, shift) {
    const vis = t > 6.30 && t < 7.30 && tags.length;
    tagScene.visible = !!vis;
    if (!vis) return;
    const op = smooth(seg(t, 6.30, 6.42)) * (1 - smooth(seg(t, 6.94, 7.25)));
    const Z = t < 6.62 ? lerp(2600, 1150, eout(seg(t, 6.32, 6.62))) : t < 6.94 ? lerp(1150, 700, seg(t, 6.62, 6.94)) : lerp(700, 380, seg(t, 6.94, 7.30));
    const spin = (t - 6.6) * .35, portrait = w < .9 * h, SQ = portrait ? .62 : 1;
    tagCam.fov = portrait ? 50 : 34; tagCam.aspect = w / h;
    tagCam.setViewOffset(w, h, -shift * w, 0, w, h); tagCam.updateProjectionMatrix();
    for (const { b, mesh } of tags) {
      const al = b.a * Math.PI / 180 + spin;
      vA.set(Math.cos(al) * SQ * b.rf, Math.sin(al) * b.rf, -Z);
      vB.set(Math.cos(al) * SQ * b.rn, Math.sin(al) * b.rn, -(Z + b.dn));
      vD.subVectors(vB, vA).normalize();
      vN.addVectors(vA, vB).multiplyScalar(-.5).normalize();
      vW.crossVectors(vD, vN).normalize().multiplyScalar(b.w / 2);
      const P = mesh.geometry.attributes.position;
      P.setXYZ(0, vA.x + vW.x, vA.y + vW.y, vA.z + vW.z); P.setXYZ(1, vA.x - vW.x, vA.y - vW.y, vA.z - vW.z);
      P.setXYZ(2, vB.x + vW.x, vB.y + vW.y, vB.z + vW.z); P.setXYZ(3, vB.x - vW.x, vB.y - vW.y, vB.z - vW.z);
      P.needsUpdate = true;
      // Que se lea siempre de izquierda a derecha y derecho
      const sa = pr.copy(vA).project(tagCam), sb = pr2.copy(vB).project(tagCam);
      const flipU = sb.x < sa.x;
      const up = pr.copy(vA).add(vW).project(tagCam).y, dn = pr2.copy(vA).sub(vW).project(tagCam).y;
      const flipV = up < dn;
      const map = mesh.material.map;
      map.repeat.set(flipU ? -1 : 1, flipV ? -1 : 1); map.offset.set(flipU ? 1 : 0, flipV ? 1 : 0);
      mesh.material.opacity = op;
    }
  }

  // Estado controlado desde fuera
  const camCurve = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[1])));
  const tgtCurve = new THREE.CatmullRomCurve3(KEYS.map(k => new THREE.Vector3(...k[2])));
  let f = 0, lastF = 0, reel = 3.94, transparentTop = true, w = 1, h = 1;
  function curveU(fv) {
    for (let i = 1; i < KEYS.length; i++) if (fv <= KEYS[i][0]) return (i - 1 + (fv - KEYS[i - 1][0]) / (KEYS[i][0] - KEYS[i - 1][0])) / (KEYS.length - 1);
    return 1;
  }
  let vortexShift = 0;
  function placeCamera() {
    const u = curveU(clamp(f, 0, 5.16));
    camera.position.copy(camCurve.getPoint(u));
    camera.lookAt(tgtCurve.getPoint(u));
    const portrait = w < h * .9;
    camera.fov = portrait ? 46 : 32; camera.aspect = w / h;
    const fx = portrait ? .5 : lerp(.345, .5, smooth(seg(f, 1.1, 2.1)));
    const fy = portrait ? lerp(.62, .5, smooth(seg(f, 1.1, 2.1))) : .5;
    vortexShift = fx - .5;
    camera.setViewOffset(w, h, (.5 - fx) * w, (.5 - fy) * h, w, h);
    camera.updateProjectionMatrix();
  }

  function setState(o) {
    if (o.f != null) { lastF = f; f = o.f; if (lastF < 2.5 && f >= 2.5) crown(); }
    if (o.reel != null) reel = o.reel;
    if (o.transparentTop != null) transparentTop = o.transparentTop;
  }
  function startPour() { if (poured) return; poured = true; pourT = 0; }

  function resize() {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
  }
  resize();

  const bigPos = new THREE.Vector3();
  let last = performance.now(), running = false;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(.033, (now - last) / 1000); last = now;
    if (poured) pourT += dt;
    const base = reduced ? .5 : 2.0; omega += (base - omega) * .01;
    cage.rotation.x += omega * dt;
    step(dt / 2); step(dt / 2);
    const q = new THREE.Quaternion(), ax = new THREE.Vector3(1, .3, 0).normalize();
    for (let i = 0; i < N; i++) {
      spinQ[i].multiply(q.setFromAxisAngle(ax, vel[i].length() * dt * 4));
      tmpObj.position.copy(pos[i]); tmpObj.quaternion.copy(spinQ[i]); tmpObj.updateMatrix(); balls.setMatrixAt(i, tmpObj.matrix);
    }
    balls.instanceMatrix.needsUpdate = true;
    for (const d of dropping) {
      d.t += dt; const k = Math.min(1, d.t / 1.3), e = 1 - (1 - k) ** 3;
      const bounce = k > .55 ? Math.abs(Math.sin((k - .55) * 14)) * .18 * (1 - k) : 0;
      d.m.position.set(0, lerp(-R + .15, -1.98, e) + bounce, lerp(.3, .95, e));
      d.m.scale.setScalar(lerp(.2, 1, Math.min(1, k * 2)));
      d.m.rotation.y = .45;
      if (d.t > 1.3) d.m.position.x = (dropping.indexOf(d) - (dropping.length - 1)) * .6 * Math.min(1, (d.t - 1.3) * 2);
    }
    placeCamera();
    // Bola grande, en espacio de cámara
    const kb = eout(seg(f, 2.9, 3.25));
    big.visible = f > 2.85;
    if (big.visible) {
      const portrait = w < h * .9;
      bigPos.set(lerp(-.15, portrait ? -.1 : -.36, kb), lerp(-.6, portrait ? .32 : .19, kb) + Math.sin(now / 900) * .012, -1.05);
      camera.updateMatrixWorld(); big.position.copy(camera.localToWorld(bigPos));
      big.quaternion.copy(camera.quaternion); big.rotateY(Math.sin(now / 1400) * .25); big.rotateX(-.15);
      big.scale.setScalar(lerp(.5, 1, kb));
    }
    renderer.setClearColor(LINEN, transparentTop ? 0 : 1);
    renderer.clear();
    renderer.render(scene, camera);
    updateTags(reel, w, h, vortexShift);
    if (tagScene.visible) { renderer.clearDepth(); renderer.render(tagScene, tagCam); }
    requestAnimationFrame(frame);
  }
  const tmpObj = new THREE.Object3D();
  function setRunning(v) { if (v === running) return; running = v; if (v) { last = performance.now(); requestAnimationFrame(frame); } }

  return { setState, startPour, setBigBall, setTagTexts, setDecimos, drop, resize, setRunning, get vortexShift() { return vortexShift; } };
}
