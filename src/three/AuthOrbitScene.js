import * as THREE from 'three';
import noidLogoUrl from '../assets/noid-logo.webp';

const PLANET_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying vec3 vLocalPosition;

  void main() {
    vLocalPosition = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const PLANET_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uPulse;
  uniform vec2 uPointer;
  uniform vec3 uSunDir;
  uniform vec3 uCrimson;
  uniform vec3 uDeepRed;
  uniform vec3 uHotCore;
  uniform vec3 uAccent;

  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  varying vec3 vLocalPosition;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.55;
    for (int i = 0; i < 3; i++) {
      v += a * noise(p);
      p = p * 2.18 + vec3(1.7, -2.3, 0.9);
      a *= 0.48;
    }
    return v;
  }

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    vec3 L = normalize(uSunDir + vec3(uPointer.x * 0.32, uPointer.y * 0.24, 0.0));

    vec3 samplePos = normalize(vLocalPosition) * 3.15 + vec3(uTime * 0.018, uTime * 0.006, 0.0);
    float mare = fbm3(samplePos);
    float craters = fbm3(samplePos * 3.2 - vec3(mare * 1.25));
    float surfaceMask = smoothstep(0.28, 0.72, mare * 0.7 + craters * 0.4);

    float ndotl = dot(N, L);
    float lit = smoothstep(-0.32, 0.7, ndotl);
    float terminator = smoothstep(-0.35, 0.14, ndotl) * (1.0 - smoothstep(0.14, 0.68, ndotl));

    float ndotv = max(dot(N, V), 0.0);
    float fresnel = pow(1.0 - ndotv, 2.85);
    float razorRim = pow(1.0 - ndotv, 7.0);

    vec3 baseColor = mix(uCrimson, uAccent, uPulse * 0.55);
    vec3 darkBasalt = vec3(0.011, 0.008, 0.013);
    vec3 midMare = mix(uDeepRed * 0.28, baseColor * 0.52, surfaceMask);
    vec3 highLit = mix(midMare, uHotCore, smoothstep(0.55, 0.9, craters) * 0.36 * lit);

    vec3 color = mix(darkBasalt, highLit, lit * (0.28 + 0.42 * surfaceMask));
    color += baseColor * terminator * (0.34 + uEnergy * 0.28);
    color += baseColor * fresnel * (1.05 + uEnergy * 0.5 + uPulse * 0.42);
    color += mix(uHotCore, vec3(1.0, 0.94, 0.95), 0.52) * razorRim * (1.2 + uPulse * 0.65);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const HALO_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = pow(clamp(0.68 - dot(-N, V), 0.0, 1.0), 3.4);
    gl_FragColor = vec4(uColor, rim * uIntensity);
  }
`;

function makeGlowTexture(innerRgba, outerRgba) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.28, outerRgba);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createDashedRing(radius, segments, color, opacity) {
  const points = [];
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 0.55) / segments) * Math.PI * 2;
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

const FOCUS_TILT = {
  firstName: { x: -0.24, y: 0.22 },
  lastName: { x: -0.24, y: -0.18 },
  email: { x: 0.14, y: 0.34 },
  mobile: { x: 0.28, y: -0.25 },
  otp: { x: 0.0, y: 0.0 },
  signIn: { x: -0.15, y: -0.28 },
};

export function createAuthOrbitScene(container, options = {}) {
  const reducedMotion = Boolean(options.reducedMotion);
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const isMobile = width < 1024;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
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
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
  camera.position.set(0, 0, isMobile ? 9.2 : 8.4);

  // Root orbital assembly shifted per viewport
  const heroGroup = new THREE.Group();
  scene.add(heroGroup);

  // Target transforms
  const layoutState = {
    x: isMobile ? 0 : -2.35,
    y: isMobile ? 1.85 : 0.05,
    scale: isMobile ? 0.72 : 1.0,
    z: isMobile ? 9.2 : 8.4,
  };
  heroGroup.position.set(layoutState.x, layoutState.y, 0);
  heroGroup.scale.setScalar(layoutState.scale);

  // Planet Core (procedural crimson eclipse)
  const planetGeo = new THREE.SphereGeometry(2.05, isMobile ? 48 : 72, isMobile ? 48 : 72);
  const planetMat = new THREE.ShaderMaterial({
    vertexShader: PLANET_VERTEX,
    fragmentShader: PLANET_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uEnergy: { value: 0.15 },
      uPulse: { value: 0 },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uSunDir: { value: new THREE.Vector3(-0.72, 0.56, 0.48).normalize() },
      uCrimson: { value: new THREE.Color('#f32330') },
      uDeepRed: { value: new THREE.Color('#5c030c') },
      uHotCore: { value: new THREE.Color('#ff6b74') },
      uAccent: { value: new THREE.Color('#ff343f') },
    },
  });
  const planet = new THREE.Mesh(planetGeo, planetMat);
  heroGroup.add(planet);

  // Outer Atmospheric Corona Halo
  const haloGeo = new THREE.SphereGeometry(2.58, isMobile ? 32 : 48, isMobile ? 32 : 48);
  const haloMat = new THREE.ShaderMaterial({
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uColor: { value: new THREE.Color('#f32330') },
      uIntensity: { value: 0.52 },
    },
  });
  const halo = new THREE.Mesh(haloGeo, haloMat);
  heroGroup.add(halo);

  // Triple Gyroscopic Orbital Rings
  const ringRig = new THREE.Group();
  heroGroup.add(ringRig);

  const primaryRingGeo = new THREE.TorusGeometry(2.85, 0.0075, 12, isMobile ? 96 : 160);
  const primaryRingMat = new THREE.MeshBasicMaterial({
    color: '#ff2b3a',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const primaryRing = new THREE.Mesh(primaryRingGeo, primaryRingMat);
  primaryRing.rotation.set(1.22, -0.35, 0.22);
  ringRig.add(primaryRing);

  const secondaryRingGeo = new THREE.TorusGeometry(3.38, 0.0055, 8, isMobile ? 96 : 140);
  const secondaryRingMat = new THREE.MeshBasicMaterial({
    color: '#ff6470',
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const secondaryRing = new THREE.Mesh(secondaryRingGeo, secondaryRingMat);
  secondaryRing.rotation.set(1.42, 0.42, -0.3);
  ringRig.add(secondaryRing);

  const dashedRing = createDashedRing(3.72, 64, '#ff2b3a', 0.28);
  dashedRing.rotation.set(1.18, -0.25, 0);
  ringRig.add(dashedRing);

  // Subtle Inner Verification Ring (brightens as fields complete)
  const syncRingGeo = new THREE.TorusGeometry(2.42, 0.009, 10, isMobile ? 80 : 128);
  const syncRingMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const syncRing = new THREE.Mesh(syncRingGeo, syncRingMat);
  syncRing.rotation.set(Math.PI / 2 - 0.15, 0.2, 0);
  ringRig.add(syncRing);

  // Four Orbital Lock-On Beacons (one per signup field)
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(243,35,48,0.85)');
  const successGlowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(57,255,136,0.75)');
  const beacons = [];
  const beaconAngles = [0.25, 1.82, 3.38, 4.95];

  beaconAngles.forEach((angle, i) => {
    const coreGeo = new THREE.SphereGeometry(0.055, 12, 12);
    const coreMat = new THREE.MeshBasicMaterial({ color: '#ff8a92' });
    const core = new THREE.Mesh(coreGeo, coreMat);

    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.38, 0.38, 1);
    core.add(sprite);

    const pivot = new THREE.Group();
    pivot.rotation.set(1.22, -0.35, 0.22);
    core.position.set(Math.cos(angle) * 2.85, Math.sin(angle) * 2.85, 0);
    pivot.add(core);
    ringRig.add(pivot);

    beacons.push({ core, coreMat, sprite, spriteMat, angle, index: i, active: 0 });
  });

  // Floating NOID Orbit Brand Emblem in Deep Space (subtle parallax depth)
  const texLoader = new THREE.TextureLoader();
  let emblemMesh = null;
  let emblemMat = null;
  texLoader.load(noidLogoUrl, (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    const aspect = tex.image && tex.image.height ? tex.image.width / tex.image.height : 1.38;
    const h = 0.72;
    const geo = new THREE.PlaneGeometry(h * aspect, h);
    emblemMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    emblemMesh = new THREE.Mesh(geo, emblemMat);
    emblemMesh.position.set(2.35, 2.2, -1.2);
    heroGroup.add(emblemMesh);
  });

  // Starfield (two depth layers)
  const starCount = isMobile ? 650 : 1250;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const cWhite = new THREE.Color('#f7f7f8');
  const cRed = new THREE.Color('#ff4552');
  const cIce = new THREE.Color('#b8c6ff');

  for (let i = 0; i < starCount; i++) {
    const radius = 14 + Math.random() * 28;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = radius * Math.cos(phi);
    starPos[i * 3 + 2] = -Math.abs(radius * Math.sin(phi) * Math.sin(theta)) - 2;

    const r = Math.random();
    const col = r < 0.14 ? cRed : r < 0.24 ? cIce : cWhite;
    const b = 0.4 + Math.random() * 0.6;
    starCol[i * 3] = col.r * b;
    starCol[i * 3 + 1] = col.g * b;
    starCol[i * 3 + 2] = col.b * b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: isMobile ? 0.09 : 0.085,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Near Crimson Cosmic Dust Particles
  const dustCount = isMobile ? 110 : 220;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const r = 3.0 + Math.random() * 5.8;
    const a = Math.random() * Math.PI * 2;
    dustPos[i * 3] = Math.cos(a) * r;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 4.2;
    dustPos[i * 3 + 2] = Math.sin(a) * r * 0.7;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    size: isMobile ? 0.055 : 0.048,
    color: '#ff4250',
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  heroGroup.add(dust);

  // Reactive state
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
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
    speed: 1,
    targetSpeed: 1,
    phase: 'form',
    validFields: [false, false, false, false],
  };

  const cCrimson = new THREE.Color('#f32330');
  const cSuccess = new THREE.Color('#39ff88');
  const cWhiteCore = new THREE.Color('#ffffff');
  const cDimBeacon = new THREE.Color('#662026');
  const cHotBeacon = new THREE.Color('#ff5d68');

  const onPointerMove = (e) => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    pointer.tx = (e.clientX / w) * 2 - 1;
    pointer.ty = -((e.clientY / h) * 2 - 1);
  };

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const mobileNow = w < 1024;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileNow ? 1.5 : 1.75));
    renderer.setSize(w, h);

    layoutState.x = mobileNow ? 0 : Math.max(-2.65, Math.min(-2.05, -w * 0.00168));
    layoutState.y = mobileNow ? 2.15 : 0.48;
    layoutState.scale = mobileNow ? 0.66 : Math.min(0.84, Math.max(0.7, w / 1680));
    layoutState.z = mobileNow ? 9.8 : 9.8;
  };

  onResize();
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });

  const clock = new THREE.Clock();
  let rafId = 0;
  let disposed = false;

  const animate = () => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    const motionScale = reducedMotion ? 0.12 : 1;

    // Smoothly damp pointer and state values
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;
    sim.progress += (sim.targetProgress - sim.progress) * 0.06;
    sim.energy += (sim.targetEnergy - sim.energy) * 0.06;
    sim.pulse += (sim.targetPulse - sim.pulse) * 0.055;
    sim.tiltX += (sim.targetTiltX - sim.tiltX) * 0.05;
    sim.tiltY += (sim.targetTiltY - sim.tiltY) * 0.05;
    sim.speed += (sim.targetSpeed - sim.speed) * 0.05;

    // Smooth layout framing
    heroGroup.position.x += (layoutState.x + pointer.x * -0.22 - heroGroup.position.x) * 0.055;
    heroGroup.position.y += (layoutState.y + pointer.y * -0.15 - heroGroup.position.y) * 0.055;
    const curScale = heroGroup.scale.x + (layoutState.scale - heroGroup.scale.x) * 0.06;
    heroGroup.scale.setScalar(curScale);
    camera.position.z += (layoutState.z - sim.pulse * 0.35 - camera.position.z) * 0.05;

    // Planet shader uniforms
    planetMat.uniforms.uTime.value = t * motionScale;
    planetMat.uniforms.uEnergy.value = sim.energy + sim.progress * 0.45;
    planetMat.uniforms.uPulse.value = sim.pulse;
    planetMat.uniforms.uPointer.value.set(pointer.x, pointer.y);

    const isVerified = sim.phase === 'success';
    planetMat.uniforms.uAccent.value.lerp(isVerified ? cSuccess : cCrimson, 0.04);
    haloMat.uniforms.uColor.value.lerp(isVerified ? cSuccess : cCrimson, 0.04);
    haloMat.uniforms.uIntensity.value = 0.48 + sim.progress * 0.22 + sim.pulse * 0.26;

    // Planet & Ring rotation
    planet.rotation.y += dt * 0.08 * sim.speed * motionScale;
    ringRig.rotation.x += (sim.tiltX + pointer.y * 0.09 - ringRig.rotation.x) * 0.04;
    ringRig.rotation.y += (sim.tiltY + pointer.x * 0.12 - ringRig.rotation.y) * 0.04;

    primaryRing.rotation.z += dt * 0.14 * sim.speed * motionScale;
    secondaryRing.rotation.z -= dt * 0.09 * sim.speed * motionScale;
    dashedRing.rotation.z += dt * 0.06 * sim.speed * motionScale;

    syncRing.rotation.z -= dt * (0.18 + sim.progress * 0.45) * sim.speed * motionScale;
    syncRingMat.opacity = 0.14 + sim.progress * 0.56 + sim.pulse * 0.22;
    syncRingMat.color.lerp(isVerified ? cSuccess : cWhiteCore, 0.05);

    // Update orbital beacons tied to form validation
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      const targetActive = sim.validFields[i] || isVerified ? 1 : 0;
      b.active += (targetActive - b.active) * 0.08;
      const orbitA = b.angle + t * 0.18 * sim.speed * motionScale;
      b.core.position.set(Math.cos(orbitA) * 2.85, Math.sin(orbitA) * 2.85, 0);
      const pulseWave = 1 + Math.sin(t * 3.5 + i * 1.4) * 0.18 * b.active;
      b.core.scale.setScalar((0.8 + b.active * 0.55) * pulseWave);
      b.coreMat.color.copy(cDimBeacon).lerp(isVerified ? cSuccess : cHotBeacon, b.active);
      b.spriteMat.map = isVerified ? successGlowTex : glowTex;
      b.spriteMat.opacity = 0.2 + b.active * 0.72;
      const spriteScale = (0.34 + b.active * 0.52) * pulseWave;
      b.sprite.scale.set(spriteScale, spriteScale, 1);
    }

    // Floating emblem drift
    if (emblemMesh && emblemMat) {
      emblemMesh.position.y = 2.22 + Math.sin(t * 0.7) * 0.08 * motionScale;
      emblemMesh.rotation.z = Math.sin(t * 0.35) * 0.03 * motionScale;
      emblemMesh.lookAt(camera.position);
      emblemMat.opacity = 0.09 + sim.energy * 0.07;
    }

    // Starfield and dust parallax
    stars.rotation.y = pointer.x * 0.035 + t * 0.008 * motionScale;
    stars.rotation.x = pointer.y * 0.025;
    dust.rotation.y -= dt * 0.055 * sim.speed * motionScale;
    dust.rotation.z = Math.sin(t * 0.2) * 0.08 * motionScale;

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
          sim.targetSpeed = 3.4;
          sim.targetPulse = 0.75;
          sim.targetEnergy = 0.9;
        } else if (next.phase === 'verify') {
          sim.targetSpeed = 1.65;
          sim.targetPulse = 0.38;
          sim.targetEnergy = 0.6;
        } else if (next.phase === 'success') {
          sim.targetSpeed = 1.25;
          sim.targetPulse = 0.9;
          sim.targetEnergy = 0.85;
        } else {
          sim.targetSpeed = next.focusedField ? 1.45 : 1.0;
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
      window.removeEventListener('resize', onResize);
      planetGeo.dispose();
      planetMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      primaryRingGeo.dispose();
      primaryRingMat.dispose();
      secondaryRingGeo.dispose();
      secondaryRingMat.dispose();
      dashedRing.geometry.dispose();
      dashedRing.material.dispose();
      syncRingGeo.dispose();
      syncRingMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      dustGeo.dispose();
      dustMat.dispose();
      glowTex.dispose();
      successGlowTex.dispose();
      beacons.forEach((b) => {
        b.core.geometry.dispose();
        b.coreMat.dispose();
        b.spriteMat.dispose();
      });
      if (emblemMesh) {
        emblemMesh.geometry.dispose();
        emblemMat.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
