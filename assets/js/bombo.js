// Bombo 3D en tiempo real: jaula de latón que gira, bolas de boj con física sencilla
// y una bola numerada que cae a la bandeja cada vez que se canta un premio.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createBombo(host, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 1.3;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(3.6, 1.15, 7.4);
  const target = new THREE.Vector3(0, 0.05, 0);
  camera.lookAt(target);

  // Luces: foco cálido de plató + contraluz rojo del telón
  const key = new THREE.SpotLight(0xffe2b0, 60, 30, 0.5, 0.6, 1.4);
  key.position.set(4, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff5a64, 1.1); rim.position.set(-5, 2, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xfff1d6, 0x2a1408, 0.8));

  const gold = new THREE.MeshStandardMaterial({ color: 0xf2c25a, metalness: 1, roughness: 0.22 });
  const goldDark = new THREE.MeshStandardMaterial({ color: 0xc08a2c, metalness: 1, roughness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xf6ead0, roughness: 0.45, metalness: 0 });

  const R = 1.55;
  const world = new THREE.Group(); scene.add(world);
  world.position.y = 0.35;

  // Jaula (gira sobre el eje X)
  const cage = new THREE.Group(); world.add(cage);
  const ringGeo = new THREE.TorusGeometry(R, 0.022, 8, 120);
  for (let i = 0; i < 12; i++) { // meridianos
    const m = new THREE.Mesh(ringGeo, gold); m.rotation.x = (i / 12) * Math.PI; m.castShadow = true; cage.add(m);
  }
  for (const f of [-0.75, -0.4, 0, 0.4, 0.75]) { // paralelos
    const r = R * Math.cos(Math.asin(f));
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, f === 0 ? 0.045 : 0.02, 8, 100), f === 0 ? goldDark : gold);
    m.rotation.y = Math.PI / 2; m.position.x = R * f; m.castShadow = true; cage.add(m);
  }
  for (const s of [-1, 1]) { // tapas
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 40), goldDark);
    cap.rotation.z = Math.PI / 2; cap.position.x = s * R; cage.add(cap);
  }

  // Eje y soporte (fijos)
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, R * 2 + 0.9, 24), goldDark);
  axle.rotation.z = Math.PI / 2; world.add(axle);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.35, 24), gold);
    post.position.set(s * (R + 0.42), -1.05, 0); post.castShadow = true; world.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), gold); knob.position.set(s * (R + 0.42), 0, 0); world.add(knob);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.75, R + 0.9, 0.16, 64), goldDark);
  base.position.y = -2.25; base.receiveShadow = true; base.castShadow = true; world.add(base);

  // Tubo de salida y bandeja
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.55, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.25 }));
  tube.position.set(0, -R - 0.18, 0.55); world.add(tube);
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.48, 0.14, 48, 1, true), gold);
  tray.position.set(0, -2.07, 0.95); tray.receiveShadow = true; world.add(tray);
  const trayBottom = new THREE.Mesh(new THREE.CircleGeometry(0.48, 48), goldDark);
  trayBottom.rotation.x = -Math.PI / 2; trayBottom.position.set(0, -2.13, 0.95); world.add(trayBottom);

  // Suelo para recibir sombra
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.35 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.95; floor.receiveShadow = true; scene.add(floor);

  // Bolas internas (instanciadas)
  const N = matchMedia('(max-width: 700px)').matches ? 70 : 110, rb = 0.105;
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(rb, 20, 14), wood, N);
  balls.castShadow = true; world.add(balls);
  const pos = [], vel = [];
  for (let i = 0; i < N; i++) {
    const p = new THREE.Vector3().randomDirection().multiplyScalar(Math.random() * (R - 0.3));
    p.y = -Math.abs(p.y) * 0.8; pos.push(p); vel.push(new THREE.Vector3());
  }
  const dummy = new THREE.Object3D();
  const spinQ = Array.from({ length: N }, () => new THREE.Quaternion().random());

  let omega = reduced ? 0.6 : 2.2, angle = 0;
  const g = new THREE.Vector3(0, -9.8, 0), tmp = new THREE.Vector3(), wallV = new THREE.Vector3();
  function step(dt) {
    const Rin = R - rb - 0.03;
    for (let i = 0; i < N; i++) {
      const p = pos[i], v = vel[i];
      v.addScaledVector(g, dt);
      p.addScaledVector(v, dt);
      const d = p.length();
      if (d > Rin) {
        const nrm = tmp.copy(p).divideScalar(d);
        p.copy(nrm).multiplyScalar(Rin);
        const vn = v.dot(nrm);
        if (vn > 0) v.addScaledVector(nrm, -1.45 * vn);
        // arrastre de la pared: v_pared = ω × p (ω en X)
        wallV.set(0, -omega * p.z, omega * p.y);
        v.lerp(wallV, 0.12);
      }
    }
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = pos[i], b = pos[j];
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 4 * rb * rb && d2 > 1e-8) {
        const d = Math.sqrt(d2), o = (2 * rb - d) / 2, nx = dx / d, ny = dy / d, nz = dz / d;
        a.x -= nx * o; a.y -= ny * o; a.z -= nz * o; b.x += nx * o; b.y += ny * o; b.z += nz * o;
        const rv = (vel[j].x - vel[i].x) * nx + (vel[j].y - vel[i].y) * ny + (vel[j].z - vel[i].z) * nz;
        if (rv < 0) { const k = -0.85 * rv; vel[i].x -= nx * k; vel[i].y -= ny * k; vel[i].z -= nz * k; vel[j].x += nx * k; vel[j].y += ny * k; vel[j].z += nz * k; }
      }
    }
  }

  // Bola numerada que cae
  const dropping = [];
  function numberTexture(text, sub) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#f1e2c2'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = '#2a0509'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const cx of [128, 384]) { // dos veces: se ve desde cualquier lado
      x.fillStyle = '#2a0509'; x.font = 'italic 900 62px "Bodoni Moda", Didot, serif';
      x.fillText(text, cx, sub ? 116 : 128, 220);
      if (sub) { x.font = '700 24px "Instrument Sans", sans-serif'; x.fillStyle = '#8a1022'; x.fillText(sub, cx, 168, 200); }
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  const bigGeo = new THREE.SphereGeometry(0.3, 48, 32);
  function drop(text, sub) {
    const mat = new THREE.MeshStandardMaterial({ map: numberTexture(text, sub), roughness: 0.45 });
    const m = new THREE.Mesh(bigGeo, mat); m.castShadow = true;
    m.rotation.y = 0.45; // la cara con el número mira a la cámara
    m.position.set(0, -R + 0.15, 0.3); m.scale.setScalar(0.2);
    world.add(m);
    dropping.push({ m, t: 0 });
    while (dropping.length > 3) { const o = dropping.shift(); world.remove(o.m); o.m.material.map.dispose(); o.m.material.dispose(); }
    omega = reduced ? 1 : 4.5; // acelera al soltar
  }

  // Bucle
  let w = 0, h = 0, running = false, last = performance.now(), visible = true;
  function resize() {
    const r = host.getBoundingClientRect(); w = r.width; h = r.height;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const fit = Math.max(8.4, 9.2 / (w / h)); camera.position.setLength(fit); camera.lookAt(target);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  let mx = 0, my = 0;
  host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width - 0.5; my = (e.clientY - r.top) / r.height - 0.5; });

  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    const base = reduced ? 0.6 : 2.2;
    omega += (base - omega) * 0.01;
    angle += omega * dt; cage.rotation.x = angle;
    step(dt / 2); step(dt / 2);
    for (let i = 0; i < N; i++) {
      spinQ[i].multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0.3, 0).normalize(), vel[i].length() * dt * 4));
      dummy.position.copy(pos[i]); dummy.quaternion.copy(spinQ[i]); dummy.updateMatrix(); balls.setMatrixAt(i, dummy.matrix);
    }
    balls.instanceMatrix.needsUpdate = true;
    for (const d of dropping) {
      d.t += dt;
      const t = Math.min(1, d.t / 1.3), e = t < 1 ? 1 - (1 - t) ** 3 : 1;
      const bounce = t > 0.55 ? Math.abs(Math.sin((t - 0.55) * 14)) * 0.18 * (1 - t) : 0;
      d.m.position.set(0, THREE.MathUtils.lerp(-R + 0.15, -1.82, e) + bounce, THREE.MathUtils.lerp(0.3, 0.95, e));
      d.m.scale.setScalar(THREE.MathUtils.lerp(0.2, 1, Math.min(1, t * 2)));
      if (d.t > 1.3) d.m.position.x = (dropping.indexOf(d) - (dropping.length - 1)) * 0.62 * Math.min(1, (d.t - 1.3) * 2);
    }
    world.rotation.y += ((mx * 0.35) - world.rotation.y) * 0.04;
    world.rotation.x += ((my * 0.12) - world.rotation.x) * 0.04;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function setRunning(v) { if (v === running) return; running = v; if (v) { last = performance.now(); requestAnimationFrame(frame); } }
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; setRunning(visible && !document.hidden); });
  io.observe(host);
  document.addEventListener('visibilitychange', () => setRunning(visible && !document.hidden));
  setRunning(true);

  return { drop, kick: () => { omega = reduced ? 1 : 5; } };
}
