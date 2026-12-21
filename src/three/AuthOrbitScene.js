import * as THREE from 'three';
import { NOID_LOGO_DOTS } from './spaceshipDots';

const DOT_COUNT = NOID_LOGO_DOTS.length;
const ORBIT_DUST_COUNT = 120;

const MINI_DOT_VERTEX_SHADER = /* glsl */ `
  attribute float aLit;
  varying vec2 vUv;
  varying float vLit;

  void main() {
    vUv = uv;
    vLit = aLit;
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const MINI_DOT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uSuccess;
  varying vec2 vUv;
  varying float vLit;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float dist = length(p);
    if (dist > 1.0) discard;

    // Sleek crisp circular mini-dot core (~26% quad radius) with generous dark void around each dot
    float core = 1.0 - smoothstep(0.22, 0.29, dist);

    // Multi-layered luminous crimson-to-solar-coral aura (matches NOID waitlist spaceship)
    float innerGlow = exp(-dist * 5.0) * (0.16 + vLit * 0.96);
    float outerHalo = exp(-dist * 2.4) * (vLit * 0.58);
    float hotCenter = exp(-dist * 11.0) * (vLit * 0.72);

    vec3 dimCoreColor = mix(vec3(0.22, 0.16, 0.18), vec3(0.12, 0.22, 0.17), uSuccess);
    vec3 rubyRedColor = mix(vec3(0.95, 0.08, 0.11), vec3(0.08, 0.85, 0.45), uSuccess);
    vec3 neonRedColor = mix(vec3(1.0, 0.16, 0.14), vec3(0.22, 1.0, 0.55), uSuccess);
    vec3 warmCoreColor = mix(vec3(1.0, 0.78, 0.66), vec3(0.84, 1.0, 0.9), uSuccess);

    vec3 coreCol = mix(dimCoreColor, rubyRedColor, smoothstep(0.04, 0.45, vLit));
    coreCol = mix(coreCol, neonRedColor, smoothstep(0.45, 0.85, vLit));
    coreCol = mix(coreCol, warmCoreColor, smoothstep(0.75, 1.0, vLit) * 0.52);

    vec3 glowCol = neonRedColor * (innerGlow + outerHalo) + warmCoreColor * hotCenter;
    vec3 finalColor = coreCol * core + glowCol * (1.0 - core * 0.3);

    float alpha = clamp(core * 0.98 + innerGlow + outerHalo, 0.0, 1.0);
    if (alpha < 0.012) discard;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const FOCUS_TILT = {
  firstName: { x: -0.1, y: 0.18 },
  lastName: { x: -0.1, y: -0.12 },
  email: { x: 0.08, y: 0.2 },
  mobile: { x: 0.12, y: -0.15 },
  otp: { x: 0.0, y: 0.0 },
  signIn: { x: -0.08, y: -0.16 },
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
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
  camera.position.set(0, 0, isMobile ? 8.6 : 8.2);

  const logoGroup = new THREE.Group();
  scene.add(logoGroup);

  // Precompute dot metadata & neighbor pairs for synaptic light-threads (exact waitlist approach)
  const dotMeta = NOID_LOGO_DOTS.map(([nx, ny], idx) => {
    const dist = Math.hypot(nx, ny);
    const hash = Math.abs(Math.sin(idx * 12.9898 + nx * 78.233) * 43758.5453) % 1;
    return { nx, ny, dist, phase: hash * Math.PI * 2 };
  });

  const neighborPairs = [];
  for (let i = 0; i < DOT_COUNT; i++) {
    const [ax, ay] = NOID_LOGO_DOTS[i];
    for (let j = i + 1; j < DOT_COUNT; j++) {
      const [bx, by] = NOID_LOGO_DOTS[j];
      const d = Math.hypot(ax - bx, ay - by);
      if (d > 0.01 && d <= 0.056) {
        neighborPairs.push([i, j]);
      }
    }
  }

  // Instanced mini-dot shader quads (exact waitlist NOID spaceship look)
  const litArray = new Float32Array(DOT_COUNT);
  const dotTrail = new Float32Array(DOT_COUNT);
  const dotQuadGeo = new THREE.PlaneGeometry(1, 1);
  const aLitAttr = new THREE.InstancedBufferAttribute(litArray, 1);
  aLitAttr.setUsage(THREE.DynamicDrawUsage);
  dotQuadGeo.setAttribute('aLit', aLitAttr);

  const dotShaderMat = new THREE.ShaderMaterial({
    vertexShader: MINI_DOT_VERTEX_SHADER,
    fragmentShader: MINI_DOT_FRAGMENT_SHADER,
    uniforms: {
      uSuccess: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const logoMesh = new THREE.InstancedMesh(dotQuadGeo, dotShaderMat, DOT_COUNT);
  logoMesh.frustumCulled = false;
  logoGroup.add(logoMesh);

  // Synaptic orbital light-threads connecting nearby illuminated mini-dots
  const segCount = neighborPairs.length;
  const filamentPositions = new Float32Array(segCount * 6);
  const filamentColors = new Float32Array(segCount * 6);
  const filamentGeo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(filamentPositions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const colAttr = new THREE.BufferAttribute(filamentColors, 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  filamentGeo.setAttribute('position', posAttr);
  filamentGeo.setAttribute('color', colAttr);

  const filamentMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const filaments = new THREE.LineSegments(filamentGeo, filamentMat);
  filaments.frustumCulled = false;
  logoGroup.add(filaments);

  // Subtle ambient red mini-dot orbit dust (reuses exact same luminous mini-dot shader)
  const dustCount = isMobile ? 65 : ORBIT_DUST_COUNT;
  const dustGeo = new THREE.PlaneGeometry(1, 1);
  const dustLit = new Float32Array(dustCount).fill(0.5);
  dustGeo.setAttribute('aLit', new THREE.InstancedBufferAttribute(dustLit, 1));
  const dustMat = new THREE.ShaderMaterial({
    vertexShader: MINI_DOT_VERTEX_SHADER,
    fragmentShader: MINI_DOT_FRAGMENT_SHADER,
    uniforms: {
      uSuccess: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustMesh = new THREE.InstancedMesh(dustGeo, dustMat, dustCount);
  const dustMeta = Array.from({ length: dustCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    radiusX: 2.2 + Math.random() * 5.2,
    radiusY: 1.5 + Math.random() * 3.8,
    z: -1.8 - Math.random() * 4.5,
    speed: 0.04 + Math.random() * 0.09,
    size: 0.08 + Math.random() * 0.09,
  }));
  scene.add(dustMesh);

  // Fine distant starfield
  const starCount = isMobile ? 420 : 880;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const cWhite = new THREE.Color('#f7f7f8');
  const cRedStar = new THREE.Color('#ff3d47');
  for (let i = 0; i < starCount; i++) {
    const radius = 14 + Math.random() * 24;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = -Math.abs(radius * Math.sin(phi) * Math.sin(theta)) - 3;

    const col = Math.random() < 0.14 ? cRedStar : cWhite;
    const b = 0.28 + Math.random() * 0.55;
    starCol[i * 3] = col.r * b;
    starCol[i * 3 + 1] = col.g * b;
    starCol[i * 3 + 2] = col.b * b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: isMobile ? 0.08 : 0.072,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Layout state (responsive left-stage desktop / centered header mobile)
  const layout = {
    x: isMobile ? 0 : -2.15,
    y: isMobile ? 2.55 : 0.05,
    scale: isMobile ? 3.55 : 5.4,
    z: isMobile ? 8.6 : 8.2,
  };

  // Pointer, touch drag, click ripple & gyro state
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, active: false };
  const drag = { active: false, startX: 0, startY: 0, rotX: 0, rotY: 0, targetX: 0, targetY: 0 };
  const gyro = { tx: 0, ty: 0, x: 0, y: 0 };
  const smoothLocalCursor = new THREE.Vector2(0, 0);
  const clickWave = { x: 0, y: 0, startTime: -10 };

  const raycaster = new THREE.Raycaster();
  const logoPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hitPoint = new THREE.Vector3();
  const pointerNdc = new THREE.Vector2(0, 0);
  const tempNormal = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  const isInteractiveTarget = (target) => {
    if (!target || !target.closest) return false;
    return Boolean(target.closest('input, textarea, select, button, a, label, .auth-card'));
  };

  const onPointerMove = (e) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.tx = (e.clientX / w) * 2 - 1;
    pointer.ty = -((e.clientY / h) * 2 - 1);
    pointer.active = true;

    if (drag.active) {
      const dx = (e.clientX - drag.startX) / Math.max(w, 320);
      const dy = (e.clientY - drag.startY) / Math.max(h, 480);
      drag.targetY = Math.max(-0.85, Math.min(0.85, dx * 2.1));
      drag.targetX = Math.max(-0.6, Math.min(0.6, dy * 1.6));
    }
  };

  const onPointerLeave = () => {
    pointer.active = false;
  };

  const onPointerDown = (e) => {
    if (isInteractiveTarget(e.target)) return;
    drag.active = true;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    clickWave.x = THREE.MathUtils.clamp(smoothLocalCursor.x, -0.52, 0.52);
    clickWave.y = THREE.MathUtils.clamp(smoothLocalCursor.y, -0.22, 0.22);
    clickWave.startTime = clock.elapsedTime;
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

    // Visible frustum width at z=0
    const vHeight = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * (mobileNow ? 8.6 : 8.2);
    const vWidth = vHeight * camera.aspect;

    if (mobileNow) {
      logoGroup.visible = false;
      layout.x = 0;
      layout.y = 2.74;
      layout.scale = Math.min(vWidth * 0.8, 3.72);
      layout.z = 8.6;
    } else {
      logoGroup.visible = true;
      layout.x = -Math.min(vWidth * 0.22, 2.38);
      layout.y = 0.08;
      layout.scale = Math.min(vWidth * 0.44, 5.85);
      layout.z = 8.2;
    }
  };

  onResize();
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  window.addEventListener('deviceorientation', onDeviceOrientation, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  // Form-reactive simulation state
  const sim = {
    progress: 0,
    targetProgress: 0,
    energy: 0.15,
    targetEnergy: 0.15,
    pulse: 0,
    targetPulse: 0,
    tiltX: 0,
    tiltY: 0,
    targetTiltX: 0,
    targetTiltY: 0,
    phase: 'form',
    successBlend: 0,
    speed: 1,
    targetSpeed: 1,
  };

  const computedX = new Float32Array(DOT_COUNT);
  const computedY = new Float32Array(DOT_COUNT);
  const computedZ = new Float32Array(DOT_COUNT);

  const clock = new THREE.Clock();
  let rafId = 0;
  let disposed = false;

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    const motionScale = reducedMotion ? 0.15 : 1;

    pointer.x += (pointer.tx - pointer.x) * 0.08;
    pointer.y += (pointer.ty - pointer.y) * 0.08;
    gyro.x += (gyro.tx - gyro.x) * 0.06;
    gyro.y += (gyro.ty - gyro.y) * 0.06;
    drag.rotX += (drag.targetX - drag.rotX) * 0.08;
    drag.rotY += (drag.targetY - drag.rotY) * 0.08;

    sim.progress += (sim.targetProgress - sim.progress) * 0.06;
    sim.energy += (sim.targetEnergy - sim.energy) * 0.06;
    sim.pulse += (sim.targetPulse - sim.pulse) * 0.06;
    sim.tiltX += (sim.targetTiltX - sim.tiltX) * 0.06;
    sim.tiltY += (sim.targetTiltY - sim.tiltY) * 0.06;
    sim.speed += (sim.targetSpeed - sim.speed) * 0.06;

    const isVerified = sim.phase === 'success';
    sim.successBlend += ((isVerified ? 1 : 0) - sim.successBlend) * 0.05;
    dotShaderMat.uniforms.uSuccess.value = sim.successBlend;
    dustMat.uniforms.uSuccess.value = sim.successBlend;

    const steerX = pointer.x + gyro.x * 0.65;
    const steerY = pointer.y + gyro.y * 0.65;
    const logoScale = layout.scale;
    const quadSize = 0.072 * logoScale;

    // Gentle zero-G spatial hover & 3D tilt (exact waitlist feel)
    const floatY = Math.sin(elapsed * 0.95) * 0.065 * motionScale;
    logoGroup.position.x = THREE.MathUtils.lerp(logoGroup.position.x, layout.x + steerX * 0.16, 0.08);
    logoGroup.position.y = THREE.MathUtils.lerp(logoGroup.position.y, layout.y + floatY + steerY * 0.1, 0.08);
    logoGroup.position.z = THREE.MathUtils.lerp(logoGroup.position.z, sim.pulse * 0.42, 0.08);

    logoGroup.rotation.y = THREE.MathUtils.lerp(
      logoGroup.rotation.y,
      steerX * 0.28 + drag.rotY + sim.tiltY,
      0.08
    );
    logoGroup.rotation.x = THREE.MathUtils.lerp(
      logoGroup.rotation.x,
      -steerY * 0.2 + drag.rotX + sim.tiltX,
      0.08
    );
    logoGroup.rotation.z = THREE.MathUtils.lerp(
      logoGroup.rotation.z,
      Math.sin(elapsed * 0.5) * 0.014 * motionScale - steerX * 0.032,
      0.06
    );
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, layout.z, 0.06);

    if (logoGroup.visible) {
      // Raycast cursor onto spaceship plane for 1:1 mouse-steered epicenter
      pointerNdc.set(pointer.x, pointer.y);
      raycaster.setFromCamera(pointerNdc, camera);
      tempNormal.set(0, 0, 1).applyQuaternion(logoGroup.quaternion);
      logoPlane.setFromNormalAndCoplanarPoint(tempNormal, logoGroup.position);
      if (pointer.active && raycaster.ray.intersectPlane(logoPlane, hitPoint)) {
        logoGroup.worldToLocal(hitPoint);
        const clampedX = THREE.MathUtils.clamp(hitPoint.x / logoScale, -0.58, 0.58);
        const clampedY = THREE.MathUtils.clamp(hitPoint.y / logoScale, -0.26, 0.26);
        smoothLocalCursor.lerp(new THREE.Vector2(clampedX, clampedY), 0.28);
      } else if (!pointer.active) {
        smoothLocalCursor.lerp(new THREE.Vector2(0, 0), 0.05);
      }

      const cursorLocalX = smoothLocalCursor.x;
      const cursorLocalY = smoothLocalCursor.y;
      const clickAge = elapsed - clickWave.startTime;
      const trailDecay = Math.exp(-delta * 2.1);

      // Update all 185 mini-dots (waitlist dual concentric rings + hotspot + click wave + form ignition)
      for (let i = 0; i < DOT_COUNT; i++) {
        const d = dotMeta[i];
        const enterDelay = d.dist * 0.45;
        const enterT = reducedMotion ? 1 : THREE.MathUtils.clamp((elapsed - enterDelay) / 0.55, 0, 1);
        const easeOut = 1 - Math.pow(1 - enterT, 3);

        const dx = d.nx - cursorLocalX;
        const dy = d.ny - cursorLocalY;
        const cursorDist = Math.hypot(dx, dy);

        const ringRadius = (elapsed * 0.36 * sim.speed) % 0.68;
        const ringBand = Math.exp(-Math.pow((cursorDist - ringRadius) / 0.088, 2));
        const ringRadius2 = (elapsed * 0.36 * sim.speed + 0.34) % 0.68;
        const ringBand2 = Math.exp(-Math.pow((cursorDist - ringRadius2) / 0.088, 2)) * 0.72;

        const hotspot = pointer.active
          ? Math.exp(-Math.pow(cursorDist / 0.14, 2)) * 1.0
          : Math.exp(-Math.pow(cursorDist / 0.11, 2)) * 0.52;

        let clickRing = 0;
        if (clickAge >= 0 && clickAge < 1.3) {
          const cDist = Math.hypot(d.nx - clickWave.x, d.ny - clickWave.y);
          const cRadius = clickAge * 0.72;
          clickRing = Math.exp(-Math.pow((cDist - cRadius) / 0.08, 2)) * (1 - clickAge / 1.3) * 1.25;
        }

        // Form validation ignition boost from tail (-0.5) to nose (+0.5)
        const formLit = d.nx <= -0.5 + sim.progress * 1.05 ? 0.32 + sim.progress * 0.25 : 0.18;
        const instantLit = THREE.MathUtils.clamp(
          Math.max(ringBand, ringBand2, hotspot, formLit) + clickRing + sim.pulse * 0.48,
          0,
          1
        );
        dotTrail[i] = Math.max(dotTrail[i] * trailDecay, instantLit);
        litArray[i] = dotTrail[i];

        const x = d.nx * logoScale;
        const y = d.ny * logoScale;
        const zPop = (litArray[i] * 0.085 + sim.pulse * 0.09) * motionScale;
        const z = (1 - easeOut) * -2.2 + zPop;

        computedX[i] = x;
        computedY[i] = y;
        computedZ[i] = z;

        dummy.position.set(x, y, z);
        dummy.rotation.set(0, 0, 0);
        const scaleDot = quadSize * (0.94 + litArray[i] * 0.22);
        dummy.scale.set(scaleDot, scaleDot, 1);
        dummy.updateMatrix();
        logoMesh.setMatrixAt(i, dummy.matrix);
      }

      logoMesh.instanceMatrix.needsUpdate = true;
      aLitAttr.needsUpdate = true;

      // Update synaptic orbital light-threads connecting nearby illuminated mini-dots
      const sb = sim.successBlend;
      for (let s = 0; s < segCount; s++) {
        const [a, b] = neighborPairs[s];
        const litAvg = (litArray[a] + litArray[b]) * 0.5;
        const strength = Math.max(0, (litAvg - 0.34) / 0.66);
        const pIdx = s * 6;

        filamentPositions[pIdx] = computedX[a];
        filamentPositions[pIdx + 1] = computedY[a];
        filamentPositions[pIdx + 2] = computedZ[a] - 0.015;
        filamentPositions[pIdx + 3] = computedX[b];
        filamentPositions[pIdx + 4] = computedY[b];
        filamentPositions[pIdx + 5] = computedZ[b] - 0.015;

        const rCol = THREE.MathUtils.lerp(1.0, 0.22, sb) * strength * 0.85;
        const gCol = THREE.MathUtils.lerp(0.16, 1.0, sb) * strength * 0.85;
        const bCol = THREE.MathUtils.lerp(0.18, 0.56, sb) * strength * 0.85;

        filamentColors[pIdx] = rCol;
        filamentColors[pIdx + 1] = gCol;
        filamentColors[pIdx + 2] = bCol;
        filamentColors[pIdx + 3] = rCol;
        filamentColors[pIdx + 4] = gCol;
        filamentColors[pIdx + 5] = bCol;
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    }

    // Orbiting ambient mini-dot dust
    for (let i = 0; i < dustCount; i++) {
      const dm = dustMeta[i];
      const a = dm.angle + elapsed * dm.speed * motionScale;
      dummy.position.set(
        Math.cos(a) * dm.radiusX + steerX * 0.3,
        Math.sin(a) * dm.radiusY + steerY * 0.2,
        dm.z
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(dm.size);
      dummy.updateMatrix();
      dustMesh.setMatrixAt(i, dummy.matrix);
    }
    dustMesh.instanceMatrix.needsUpdate = true;

    // Subtle starfield drift
    stars.rotation.y = steerX * 0.025 + elapsed * 0.006 * motionScale;
    stars.rotation.x = steerY * 0.018;

    renderer.render(scene, camera);
  };

  animate();

  return {
    updateState(next = {}) {
      if (typeof next.progress === 'number') {
        sim.targetProgress = Math.max(0, Math.min(1, next.progress));
      }
      if (next.phase) {
        sim.phase = next.phase;
        if (next.phase === 'submitting') {
          sim.targetSpeed = 2.4;
          sim.targetPulse = 0.85;
          sim.targetEnergy = 0.95;
        } else if (next.phase === 'verify') {
          sim.targetSpeed = 1.4;
          sim.targetPulse = 0.35;
          sim.targetEnergy = 0.6;
        } else if (next.phase === 'success') {
          sim.targetSpeed = 1.1;
          sim.targetPulse = 0.55;
          sim.targetEnergy = 0.85;
        } else {
          sim.targetSpeed = next.focusedField ? 1.3 : 1.0;
          sim.targetPulse = 0.0;
          sim.targetEnergy = next.focusedField ? 0.45 : 0.15;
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
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('deviceorientation', onDeviceOrientation);
      window.removeEventListener('resize', onResize);

      dotQuadGeo.dispose();
      dotShaderMat.dispose();
      filamentGeo.dispose();
      filamentMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
