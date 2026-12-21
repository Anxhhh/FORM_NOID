import * as THREE from 'three';
import { SPACESHIP_DOTS, SPACESHIP_DOT_RADIUS } from './spaceshipDots';

function makeGlowTexture(innerRgba, midRgba) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.28, midRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createDashedRing(radius, segments, color, opacity, arcFraction = 0.56) {
  const points = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + arcFraction) / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a0) * radius, Math.sin(a0) * radius, 0));
    points.push(new THREE.Vector3(Math.cos(a1) * radius, Math.sin(a1) * radius, 0));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(points);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.LineSegments(geo, mat);
}

function createReticleArc(radius, startAngle, endAngle, steps, color, opacity) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = startAngle + ((endAngle - startAngle) * i) / steps;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Line(geo, mat);
}

const FOCUS_TILT = {
  firstName: { x: -0.16, y: 0.24 },
  lastName: { x: -0.16, y: -0.14 },
  email: { x: 0.1, y: 0.28 },
  mobile: { x: 0.18, y: -0.2 },
  otp: { x: 0.0, y: 0.0 },
  signIn: { x: -0.12, y: -0.22 },
};

export function createAuthOrbitScene(container, options = {}) {
  const reducedMotion = Boolean(options.reducedMotion);
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const isMobile = width < 1024;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  const dprCap = isMobile ? 1.5 : 1.75;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
  camera.position.set(0, 0, isMobile ? 9.6 : 9.4);

  // Subtle lighting for 3D spherical dot highlights
  const ambientLight = new THREE.AmbientLight('#401016', 1.25);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight('#ffd7da', 1.9);
  keyLight.position.set(4, 5, 7);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight('#ff2433', 18, 22);
  rimLight.position.set(-4.5, -1.5, 4.5);
  scene.add(rimLight);

  // Root spatial assembly positioned per viewport
  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  const layoutState = {
    x: isMobile ? 0 : -2.18,
    y: isMobile ? 2.48 : 0.42,
    scale: isMobile ? 0.68 : 0.88,
    z: isMobile ? 9.8 : 9.4,
  };
  heroGroup.position.set(layoutState.x, layoutState.y, 0);
  heroGroup.scale.setScalar(layoutState.scale);

  // Tilted ship pivot for smooth hover / drag / banking interaction
  const shipRig = new THREE.Group();
  heroGroup.add(shipRig);

  // =========================================================
  // 3D INTERACTIVE DOT-MATRIX NOID SPACESHIP (185 EXACT DOTS)
  // =========================================================
  const dotCount = SPACESHIP_DOTS.length;
  const dotGeo = new THREE.SphereGeometry(SPACESHIP_DOT_RADIUS * 0.96, isMobile ? 10 : 14, isMobile ? 8 : 12);

  // Front sculpted luminous hull dots (white base color so instanceColor renders pure NOID crimson!)
  const dotMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#f32330',
    emissiveIntensity: 0.52,
    roughness: 0.24,
    metalness: 0.18,
  });
  const frontMesh = new THREE.InstancedMesh(dotGeo, dotMat, dotCount);
  frontMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shipRig.add(frontMesh);

  // Rear holographic depth-echo layer (subtle 3D parallax thickness keeping ND cutout razor crisp)
  const echoGeo = new THREE.SphereGeometry(SPACESHIP_DOT_RADIUS * 0.48, 8, 6);
  const echoMat = new THREE.MeshBasicMaterial({
    color: '#ff2433',
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const echoMesh = new THREE.InstancedMesh(echoGeo, echoMat, dotCount);
  echoMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shipRig.add(echoMesh);

  // Soft additive glow sprite per dot via Points (single draw call = silky 60fps!)
  const dotGlowTex = makeGlowTexture('rgba(255,95,105,0.95)', 'rgba(243,35,48,0.45)');
  const successGlowTex = makeGlowTexture('rgba(160,255,205,0.95)', 'rgba(57,255,136,0.45)');
  const glowPositions = new Float32Array(dotCount * 3);
  const glowGeo = new THREE.BufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(glowPositions, 3));
  const glowMat = new THREE.PointsMaterial({
    map: dotGlowTex,
    size: isMobile ? 0.5 : 0.48,
    color: '#ff3d4a',
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const glowPoints = new THREE.Points(glowGeo, glowMat);
  shipRig.add(glowPoints);

  // Ambient aura wash centered behind spaceship
  const auraTex = makeGlowTexture('rgba(243,35,48,0.34)', 'rgba(184,15,20,0.12)');
  const emeraldAuraTex = makeGlowTexture('rgba(57,255,136,0.28)', 'rgba(16,185,129,0.1)');
  const auraMat = new THREE.SpriteMaterial({
    map: auraTex,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const auraSprite = new THREE.Sprite(auraMat);
  auraSprite.scale.set(8.6, 5.1, 1);
  auraSprite.position.set(-0.2, 0, -1.2);
  shipRig.add(auraSprite);

  // Volumetric thruster plume behind tail (left side of ship)
  const thrusterTex = makeGlowTexture('rgba(255,220,224,0.9)', 'rgba(243,35,48,0.48)');
  const thrusterMat = new THREE.SpriteMaterial({
    map: thrusterTex,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const thrusterSprite = new THREE.Sprite(thrusterMat);
  thrusterSprite.scale.set(2.4, 0.92, 1);
  thrusterSprite.position.set(-3.15, 0.02, -0.08);
  shipRig.add(thrusterSprite);

  // Precompute normalized hull metadata for sculptural Z arch & ripple
  const dotMeta = SPACESHIP_DOTS.map(([x, y, r], i) => {
    const nx = x / 2.8; // -1 (tail) to +1 (nose)
    const ny = y / 1.0; // -1 to +1
    // Sleek convex fuselage arch thickest around center-left
    const arch = Math.max(0, 1 - Math.pow(ny * 0.9, 2)) * (0.28 + 0.16 * (1 - Math.abs(nx + 0.1)));
    const phase = nx * 2.2 + ny * 0.8 + i * 0.015;
    return { x, y, r, nx, ny, zBase: arch, phase };
  });

  // Initialize per-instance colors so we can animate energy sweeps cleanly
  const cRuby = new THREE.Color('#a30812');
  const cCrimson = new THREE.Color('#ff1a28');
  const cBrightRed = new THREE.Color('#ff3b47');
  const cHotWhite = new THREE.Color('#fff1f2');
  const cEmerald = new THREE.Color('#39ff88');
  const cEmeraldHot = new THREE.Color('#d1ffe4');
  const tempColor = new THREE.Color();
  const tempObj = new THREE.Object3D();

  for (let i = 0; i < dotCount; i++) {
    frontMesh.setColorAt(i, cCrimson);
  }
  if (frontMesh.instanceColor) frontMesh.instanceColor.needsUpdate = true;

  // =========================================================
  // SPATIAL SCANNER RINGS & 4 VALIDATION LOCK-ON BEACONS
  // =========================================================
  const ringRig = new THREE.Group();
  heroGroup.add(ringRig);

  const outerRingGeo = new THREE.TorusGeometry(3.45, 0.007, 8, isMobile ? 96 : 160);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: '#ff2b3a',
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  outerRing.rotation.set(1.26, -0.22, 0.14);
  ringRig.add(outerRing);

  const dashedRing = createDashedRing(3.82, 60, '#ff3b47', 0.24, 0.5);
  dashedRing.rotation.set(1.22, -0.18, 0.1);
  ringRig.add(dashedRing);

  const innerArcA = createReticleArc(2.96, -0.7, 0.7, 32, '#ffffff', 0.18);
  const innerArcB = createReticleArc(2.96, Math.PI - 0.7, Math.PI + 0.7, 32, '#ff4d58', 0.24);
  const reticlePlane = new THREE.Group();
  reticlePlane.rotation.set(0.24, -0.12, 0);
  reticlePlane.add(innerArcA, innerArcB);
  ringRig.add(reticlePlane);

  const beaconGlowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(243,35,48,0.85)');
  const beaconSuccessTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(57,255,136,0.75)');
  const beacons = [];
  const beaconAngles = [0.35, 1.92, 3.48, 5.05];
  beaconAngles.forEach((angle, i) => {
    const coreGeo = new THREE.SphereGeometry(0.052, 12, 12);
    const coreMat = new THREE.MeshBasicMaterial({ color: '#ff8a92' });
    const core = new THREE.Mesh(coreGeo, coreMat);
    const spriteMat = new THREE.SpriteMaterial({
      map: beaconGlowTex,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.36, 0.36, 1);
    core.add(sprite);

    const pivot = new THREE.Group();
    pivot.rotation.set(1.26, -0.22, 0.14);
    core.position.set(Math.cos(angle) * 3.45, Math.sin(angle) * 3.45, 0);
    pivot.add(core);
    ringRig.add(pivot);
    beacons.push({ core, coreMat, sprite, spriteMat, angle, index: i, active: 0 });
  });

  // =========================================================
  // STARFIELD & WARP THRUST STREAM
  // =========================================================
  const starCount = isMobile ? 580 : 1150;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const cWhite = new THREE.Color('#f7f7f8');
  const cRedStar = new THREE.Color('#ff4552');
  const cIce = new THREE.Color('#b8c6ff');

  for (let i = 0; i < starCount; i++) {
    const radius = 13 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = -Math.abs(radius * Math.sin(phi) * Math.sin(theta)) - 2;

    const r = Math.random();
    const col = r < 0.15 ? cRedStar : r < 0.24 ? cIce : cWhite;
    const b = 0.35 + Math.random() * 0.65;
    starCol[i * 3] = col.r * b;
    starCol[i * 3 + 1] = col.g * b;
    starCol[i * 3 + 2] = col.b * b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: isMobile ? 0.088 : 0.082,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Directional speed dust flowing right-to-left past the spaceship
  const streamCount = isMobile ? 85 : 165;
  const streamPos = new Float32Array(streamCount * 3);
  const streamSpeed = new Float32Array(streamCount);
  for (let i = 0; i < streamCount; i++) {
    streamPos[i * 3] = (Math.random() - 0.5) * 14;
    streamPos[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
    streamPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 0.8;
    streamSpeed[i] = 0.8 + Math.random() * 1.9;
  }
  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute('position', new THREE.BufferAttribute(streamPos, 3));
  const streamMat = new THREE.PointsMaterial({
    size: isMobile ? 0.055 : 0.046,
    color: '#ff4250',
    transparent: true,
    opacity: 0.48,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const stream = new THREE.Points(streamGeo, streamMat);
  heroGroup.add(stream);

  // =========================================================
  // INTERACTIVE POINTER, TOUCH DRAG & GYRO CONTROLS
  // =========================================================
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const drag = { active: false, startX: 0, startY: 0, rotX: 0, rotY: 0, targetX: 0, targetY: 0 };
  const gyro = { tx: 0, ty: 0, x: 0, y: 0 };

  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2(99, 99);
  const shipPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitWorld = new THREE.Vector3();
  const hitLocal = new THREE.Vector3();
  const normalVec = new THREE.Vector3(0, 0, 1);

  const isInteractiveTarget = (target) => {
    if (!target || !target.closest) return false;
    return Boolean(target.closest('input, textarea, select, button, a, label, .auth-card'));
  };

  const onPointerMove = (e) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.tx = (e.clientX / w) * 2 - 1;
    pointer.ty = -((e.clientY / h) * 2 - 1);
    pointerNDC.set(pointer.tx, pointer.ty);

    if (drag.active) {
      const dx = (e.clientX - drag.startX) / Math.max(w, 320);
      const dy = (e.clientY - drag.startY) / Math.max(h, 480);
      drag.targetY = Math.max(-1.05, Math.min(1.05, dx * 2.4));
      drag.targetX = Math.max(-0.75, Math.min(0.75, dy * 1.9));
    }
  };

  const onPointerDown = (e) => {
    if (isInteractiveTarget(e.target)) return;
    drag.active = true;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
  };

  const onPointerUp = () => {
    drag.active = false;
    drag.targetX = 0;
    drag.targetY = 0;
  };

  const onDeviceOrientation = (e) => {
    if (e.gamma === null || e.beta === null) return;
    gyro.tx = Math.max(-1, Math.min(1, e.gamma / 30));
    gyro.ty = Math.max(-1, Math.min(1, (e.beta - 42) / 30));
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const mobileNow = w < 1024;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 1.75));
    renderer.setSize(w, h);

    layoutState.x = mobileNow ? 0 : Math.max(-2.65, Math.min(-2.05, -w * 0.00165));
    layoutState.y = mobileNow ? 2.52 : 0.42;
    layoutState.scale = mobileNow ? 0.64 : Math.min(0.92, Math.max(0.72, w / 1540));
    layoutState.z = mobileNow ? 9.8 : 9.4;
  };

  onResize();
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  // Form-reactive simulation state
  const sim = {
    progress: 0,
    targetProgress: 0,
    energy: 0.18,
    targetEnergy: 0.18,
    pulse: 0,
    targetPulse: 0,
    tiltX: 0,
    tiltY: 0,
    targetTiltX: 0,
    targetTiltY: 0,
    speed: 1,
    targetSpeed: 1,
    phase: 'form',
    validFields: [false, false, false, false],
  };

  const cDimBeacon = new THREE.Color('#662026');
  const cHotBeacon = new THREE.Color('#ff5d68');
  const clock = new THREE.Clock();
  let rafId = 0;
  let disposed = false;

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const motionScale = reducedMotion ? 0.14 : 1;

    // Smoothly damp inputs & state
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    gyro.x += (gyro.tx - gyro.x) * 0.05;
    gyro.y += (gyro.ty - gyro.y) * 0.05;
    drag.rotX += (drag.targetX - drag.rotX) * 0.08;
    drag.rotY += (drag.targetY - drag.rotY) * 0.08;

    sim.progress += (sim.targetProgress - sim.progress) * 0.06;
    sim.energy += (sim.targetEnergy - sim.energy) * 0.06;
    sim.pulse += (sim.targetPulse - sim.pulse) * 0.06;
    sim.tiltX += (sim.targetTiltX - sim.tiltX) * 0.055;
    sim.tiltY += (sim.targetTiltY - sim.tiltY) * 0.055;
    sim.speed += (sim.targetSpeed - sim.speed) * 0.055;

    const isVerified = sim.phase === 'success';
    const steerX = pointer.x + gyro.x * 0.7;
    const steerY = pointer.y + gyro.y * 0.7;

    // Layout framing + gentle zero-G hover bob
    const bobY = Math.sin(t * 1.15) * 0.11 * motionScale;
    heroGroup.position.x += (layoutState.x + steerX * -0.18 - heroGroup.position.x) * 0.06;
    heroGroup.position.y += (layoutState.y + bobY + steerY * -0.1 - heroGroup.position.y) * 0.06;
    const curScale = heroGroup.scale.x + (layoutState.scale - heroGroup.scale.x) * 0.06;
    heroGroup.scale.setScalar(curScale);
    camera.position.z += (layoutState.z - sim.pulse * 0.42 - camera.position.z) * 0.05;

    // Dynamic 3D ship banking & spatial orientation
    const baseYaw = -0.1;
    const basePitch = 0.05;
    const targetRotY = baseYaw + steerX * 0.34 + drag.rotY + sim.tiltY + Math.sin(t * 0.55) * 0.06 * motionScale;
    const targetRotX = basePitch - steerY * 0.24 + drag.rotX + sim.tiltX + Math.cos(t * 0.45) * 0.04 * motionScale;
    const targetRotZ = -steerY * 0.08 + steerX * -0.09 + Math.sin(t * 0.72) * 0.03 * motionScale;

    shipRig.rotation.y += (targetRotY - shipRig.rotation.y) * 0.08;
    shipRig.rotation.x += (targetRotX - shipRig.rotation.x) * 0.08;
    shipRig.rotation.z += (targetRotZ - shipRig.rotation.z) * 0.08;

    // Project mouse cursor onto the spaceship's local plane for interactive dot ripple!
    shipRig.updateMatrixWorld();
    normalVec.set(0, 0, 1).applyQuaternion(shipRig.getWorldQuaternion(tempObj.quaternion)).normalize();
    shipPlane.setFromNormalAndCoplanarPoint(normalVec, shipRig.position.clone().applyMatrix4(heroGroup.matrixWorld));
    raycaster.setFromCamera(pointerNDC, camera);
    const hasHit = raycaster.ray.intersectPlane(shipPlane, hitWorld);
    if (hasHit) {
      hitLocal.copy(hitWorld);
      shipRig.worldToLocal(hitLocal);
    } else {
      hitLocal.set(999, 999, 0);
    }

    // Update all 185 3D spaceship dots (sculpture + wave + cursor ripple + form ignition)
    const sweepPos = ((t * 0.55 * sim.speed) % 2.8) - 1.4; // tail (-1) to nose (+1)
    const gPosArr = glowGeo.attributes.position.array;
    const glowLimit = -1.05 + sim.progress * 2.2;

    for (let i = 0; i < dotCount; i++) {
      const m = dotMeta[i];
      const wave = Math.sin(t * 2.1 * motionScale + m.phase) * 0.055 * motionScale;

      // Cursor spatial ripple
      const dx = m.x - hitLocal.x;
      const dy = m.y - hitLocal.y;
      const distSq = dx * dx + dy * dy;
      const ripple = !reducedMotion && distSq < 1.85 ? Math.exp(-distSq * 1.45) : 0;

      // Traveling ignition pulse along hull
      const sweepGlow = Math.exp(-Math.pow((m.nx - sweepPos) * 2.8, 2));
      const litByForm = isVerified || m.nx <= glowLimit ? 1 : 0;

      const zFront = m.zBase + wave + ripple * 0.42 + sim.pulse * 0.08 * (1 - Math.abs(m.nx));
      const scaleDot = m.r * (0.94 + ripple * 0.34 + sweepGlow * 0.14 + sim.pulse * 0.08);

      tempObj.position.set(m.x, m.y, zFront);
      tempObj.rotation.set(0, 0, 0);
      tempObj.scale.setScalar(scaleDot);
      tempObj.updateMatrix();
      frontMesh.setMatrixAt(i, tempObj.matrix);

      // Rear holographic echo dot for spatial 3D volume
      tempObj.position.set(m.x * 0.99, m.y * 0.99, m.zBase - 0.34 - wave * 0.5 - ripple * 0.16);
      tempObj.scale.setScalar(m.r * 0.92);
      tempObj.updateMatrix();
      echoMesh.setMatrixAt(i, tempObj.matrix);

      // Sync additive glow point coordinates
      gPosArr[i * 3] = m.x;
      gPosArr[i * 3 + 1] = m.y;
      gPosArr[i * 3 + 2] = zFront + 0.03;

      // Per-dot dynamic color
      if (isVerified) {
        tempColor.copy(cEmerald).lerp(cEmeraldHot, Math.min(1, sweepGlow * 0.5 + ripple * 0.7));
      } else {
        const intensity = litByForm ? 0.85 : 0.48;
        tempColor.copy(cRuby).lerp(cCrimson, intensity);
        tempColor.lerp(cBrightRed, Math.min(1, sweepGlow * 0.65 + sim.pulse * 0.4));
        tempColor.lerp(cHotWhite, Math.min(0.82, ripple * 0.85 + sweepGlow * sim.pulse * 0.45));
      }
      frontMesh.setColorAt(i, tempColor);
    }

    frontMesh.instanceMatrix.needsUpdate = true;
    echoMesh.instanceMatrix.needsUpdate = true;
    if (frontMesh.instanceColor) frontMesh.instanceColor.needsUpdate = true;
    glowGeo.attributes.position.needsUpdate = true;

    // Color transitions for aura, glow points, rings & thruster
    const targetAccent = isVerified ? cEmerald : cCrimson;
    dotMat.emissive.lerp(targetAccent, 0.06);
    dotMat.emissiveIntensity = 0.44 + sim.progress * 0.28 + sim.pulse * 0.36;
    echoMat.color.lerp(targetAccent, 0.06);
    glowMat.color.lerp(targetAccent, 0.06);
    glowMat.map = isVerified ? successGlowTex : dotGlowTex;
    glowMat.opacity = 0.44 + sim.progress * 0.24 + sim.pulse * 0.2;
    auraMat.map = isVerified ? emeraldAuraTex : auraTex;
    auraMat.opacity = 0.68 + sim.energy * 0.28 + sim.pulse * 0.18;
    rimLight.color.lerp(targetAccent, 0.06);

    // Thruster flicker & warp elongation
    const flicker = 0.9 + Math.sin(t * 28) * 0.1 + Math.cos(t * 17) * 0.06;
    thrusterSprite.scale.set(
      (2.1 + sim.progress * 1.15 + sim.pulse * 1.85) * flicker,
      (0.82 + sim.pulse * 0.36) * flicker,
      1
    );
    thrusterMat.opacity = Math.min(0.95, 0.44 + sim.progress * 0.2 + sim.pulse * 0.35);

    // Scanner ring motion
    ringRig.rotation.x += (steerY * 0.08 + sim.tiltX * 0.4 - ringRig.rotation.x) * 0.04;
    ringRig.rotation.y += (steerX * 0.1 + sim.tiltY * 0.4 - ringRig.rotation.y) * 0.04;
    outerRing.rotation.z += dt * 0.12 * sim.speed * motionScale;
    dashedRing.rotation.z -= dt * 0.08 * sim.speed * motionScale;
    reticlePlane.rotation.z += dt * 0.2 * sim.speed * motionScale;
    outerRingMat.color.lerp(targetAccent, 0.06);
    outerRingMat.opacity = 0.34 + sim.progress * 0.25 + sim.pulse * 0.2;

    // 4 Validation Lock-On Beacons
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      const targetActive = sim.validFields[i] || isVerified ? 1 : 0;
      b.active += (targetActive - b.active) * 0.08;
      const orbitA = b.angle + t * 0.16 * sim.speed * motionScale;
      b.core.position.set(Math.cos(orbitA) * 3.45, Math.sin(orbitA) * 3.45, 0);
      const pw = 1 + Math.sin(t * 3.6 + i * 1.3) * 0.2 * b.active;
      b.core.scale.setScalar((0.78 + b.active * 0.55) * pw);
      b.coreMat.color.copy(cDimBeacon).lerp(isVerified ? cEmerald : cHotBeacon, b.active);
      b.spriteMat.map = isVerified ? beaconSuccessTex : beaconGlowTex;
      b.spriteMat.opacity = 0.22 + b.active * 0.72;
      const sc = (0.34 + b.active * 0.5) * pw;
      b.sprite.scale.set(sc, sc, 1);
    }

    // Starfield parallax & directional warp dust
    stars.rotation.y = steerX * 0.035 + t * 0.008 * motionScale;
    stars.rotation.x = steerY * 0.025;

    const sArr = streamGeo.attributes.position.array;
    const flowMult = (0.85 + sim.progress * 1.15 + sim.pulse * 3.2) * motionScale;
    for (let i = 0; i < streamCount; i++) {
      sArr[i * 3] -= streamSpeed[i] * dt * flowMult;
      if (sArr[i * 3] < -7.2) {
        sArr[i * 3] = 7.2;
        sArr[i * 3 + 1] = (Math.random() - 0.5) * 6.5;
      }
    }
    streamGeo.attributes.position.needsUpdate = true;
    streamMat.color.lerp(targetAccent, 0.06);

    renderer.render(scene, camera);
  };

  animate();

  return {
    updateState(next = {}) {
      if (typeof next.progress === 'number') {
        sim.targetProgress = Math.max(0, Math.min(1, next.progress));
      }
      if (Array.isArray(next.validFields)) {
        sim.validFields = next.validFields.slice(0, 4);
      }
      if (next.phase) {
        sim.phase = next.phase;
        if (next.phase === 'submitting') {
          sim.targetSpeed = 3.2;
          sim.targetPulse = 0.85;
          sim.targetEnergy = 0.95;
        } else if (next.phase === 'verify') {
          sim.targetSpeed = 1.6;
          sim.targetPulse = 0.42;
          sim.targetEnergy = 0.65;
        } else if (next.phase === 'success') {
          sim.targetSpeed = 1.2;
          sim.targetPulse = 0.9;
          sim.targetEnergy = 0.88;
        } else {
          sim.targetSpeed = next.focusedField ? 1.45 : 1.0;
          sim.targetPulse = 0.0;
          sim.targetEnergy = next.focusedField ? 0.5 : 0.18;
        }
      }
      if (next.focusedField && FOCUS_TILT[next.focusedField]) {
        sim.targetTiltX = FOCUS_TILT[next.focusedField].x;
        sim.targetTiltY = FOCUS_TILT[next.focusedField].y;
      } else {
        sim.targetTiltX = 0;
        sim.targetTiltY = 0;
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('resize', onResize);

      dotGeo.dispose();
      dotMat.dispose();
      echoGeo.dispose();
      echoMat.dispose();
      glowGeo.dispose();
      glowMat.dispose();
      dotGlowTex.dispose();
      successGlowTex.dispose();
      auraTex.dispose();
      emeraldAuraTex.dispose();
      auraMat.dispose();
      thrusterTex.dispose();
      thrusterMat.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      dashedRing.geometry.dispose();
      dashedRing.material.dispose();
      innerArcA.geometry.dispose();
      innerArcA.material.dispose();
      innerArcB.geometry.dispose();
      innerArcB.material.dispose();
      beaconGlowTex.dispose();
      beaconSuccessTex.dispose();
      beacons.forEach((b) => {
        b.core.geometry.dispose();
        b.coreMat.dispose();
        b.spriteMat.dispose();
      });
      starGeo.dispose();
      starMat.dispose();
      streamGeo.dispose();
      streamMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
