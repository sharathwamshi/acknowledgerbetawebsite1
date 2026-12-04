(function () {
'use strict';
/* ================= Acky — Acknowledger First pen mascot =================
   3D (Three.js) when WebGL is available, automatic 2D (SVG) fallback when it
   is blocked, unsupported, or the GPU drops the context mid-session. */
const NAME = 'Acky';                       // mascot name — change here

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const buddy = $('buddy'), hit = $('buddyHit'), canvas = $('buddyCanvas'), shadowEl = $('bShadow');
const bubble = $('bubble'), bMsg = $('bMsg'), bActs = $('bActs'), dock = $('dock');
$('bWho').textContent = NAME;
hit.setAttribute('aria-label', 'Open ' + NAME + ', the Acknowledger First assistant');
dock.textContent = 'Bring ' + NAME + ' back';

/* ---------------- shared geometry (world units, camera-centred) ---------------- */
const FOV = 30, CAM_Z = 11.5, CAM_Y = -0.25;
const VEH = {
  cycle: { r: 0.5, seat: { x: -0.32, y: 0.14 } },
  bike: { r: 0.53, seat: { x: -0.42, y: 0.14 } },
  car: { r: 0.36, seat: { x: -0.25, y: 0.02 } }
};

/* ---------------- sizing & position ---------------- */
const small = () => innerWidth < 720;
let S = small() ? { w: 140, h: 168 } : { w: 200, h: 240 };
const pos = { x: -260, y: innerHeight - S.h - 16 };
const unitPx = () => S.h / (2 * CAM_Z * Math.tan(FOV / 2 * Math.PI / 180));
function applySize() {
  S = small() ? { w: 140, h: 168 } : { w: 200, h: 240 };
  buddy.style.width = S.w + 'px'; buddy.style.height = S.h + 'px';
  if (G) { G.renderer.setSize(S.w, S.h, false); G.camera.aspect = S.w / S.h; G.camera.updateProjectionMatrix(); }
}
function placeBuddy() { buddy.style.transform = `translate3d(${pos.x}px,${pos.y}px,0)`; if (st && st.presenting) window.dispatchEvent(new Event('acky:moved')); if (bubble.classList.contains('show')) placeBubble(); }
const clampX = x => Math.max(6, Math.min(innerWidth - S.w - 6, x));
const clampY = y => Math.max(10, Math.min(innerHeight - S.h - 6, y));

/* ---------------- state ---------------- */
const st = {
  t: 0, vehicle: null, lastVeh: null, vScale: 0, dir: 1, vDir: 1, wheelAng: 0,
  eyeP: 1, eyeV: 0, eyeTarget: 1, blink: 0, nextBlink: 2,
  mood: 'idle', moodUntil: 0, pointDir: 1, look: { x: 0, y: 0 }, mouse: { x: innerWidth / 2, y: innerHeight / 2 },
  travel: null, dragging: false, spin: 0, knock: 0, jump: 0, armL: -0.35, armR: 0, lean: 0,
  penOff: { x: 0, y: -0.45 }, shades: 0, shadesT: 0, umb: 0, umbT: 0, mug: 0, mugT: 0, cap: 0, capT: 0, period: 'day', sipAt: 0, hidden: false, lastUser: performance.now(), lastAct: performance.now(),
  nextRoam: 14000 + Math.random() * 8000, ridePref: 'auto', busy: false, tour: false
};

/* ================= 3D renderer (optional) ================= */
let G = null;          // 3D handles when available
let glOK = false;      // false → SVG fallback is drawn

function boot3D() {
  // Three.js is loaded as a normal <script> (works from file:// and on any server)
  const THREE = window.THREE;
  if (!THREE || !THREE.RoomEnvironment) return false;
  // Ask for the context ourselves: when the browser has blocked WebGL this returns null quietly
  const attrs = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'default', failIfMajorPerformanceCaveat: false };
  let ctx = null;
  try { ctx = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs); } catch (e) { ctx = null; }
  if (!ctx) return false;
  try {
    G = build3D(THREE, THREE.RoomEnvironment, ctx);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); useSvg(true); }, false);
    canvas.addEventListener('webglcontextrestored', () => { useSvg(false); }, false);
    addEventListener('pagehide', () => { try { G.renderer.dispose(); } catch (e) {} });
    return true;
  } catch (e) {
    console.warn('[' + NAME + '] 3D unavailable, using 2D mascot.', e);
    G = null; return false;
  }
}

function build3D(THREE, RoomEnvironment, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setSize(S.w, S.h, false);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, S.w / S.h, 0.1, 100);
  camera.position.set(0, CAM_Y, CAM_Z); camera.lookAt(0, CAM_Y, 0);
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(3, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9db5ff, 1.0); rim.position.set(-4, 2, -3); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));

  // Lightweight materials only (no transmission / sheen passes)
  const M = {
    barrel: new THREE.MeshPhysicalMaterial({ color: 0x46534a, metalness: 0.85, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.12 }),
    darkChrome: new THREE.MeshStandardMaterial({ color: 0x3a3f46, metalness: 1, roughness: 0.22 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b1f24, metalness: 0.4, roughness: 0.4 }),
    white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
    pupil: new THREE.MeshStandardMaterial({ color: 0x0b1b33, roughness: 0.15 }),
    tie: new THREE.MeshStandardMaterial({ color: 0xc62828, roughness: 0.45 }),
    stripe: new THREE.MeshStandardMaterial({ color: 0xffd54a, roughness: 0.5 }),
    glove: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.85 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xe8613c, metalness: 0.3, roughness: 0.35 }),
    red: new THREE.MeshStandardMaterial({ color: 0xd92d20, metalness: 0.3, roughness: 0.3 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xffcf33, metalness: 0.2, roughness: 0.28 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.05, transparent: true, opacity: 0.5 }),
    lampW: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2b0, emissiveIntensity: 1.2 }),
    lampR: new THREE.MeshStandardMaterial({ color: 0xff4d4d, emissive: 0xff2020, emissiveIntensity: 0.8 })
  };

  const world = new THREE.Group(); world.rotation.y = -0.32; scene.add(world);
  const penRoot = new THREE.Group(); world.add(penRoot);
  const pen = new THREE.Group(); penRoot.add(pen);
  const cyl = (r1, r2, h, mat, y, seg = 40) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat); m.position.y = y; pen.add(m); return m; };

  cyl(0.26, 0.26, 2.2, M.barrel, 0.2);
  { // engraving
    const c = document.createElement('canvas'); c.width = 704; c.height = 1024;
    const g = c.getContext('2d');
    g.translate(352, 430); g.rotate(-Math.PI / 2);
    g.fillStyle = 'rgba(226,231,228,0.95)'; g.strokeStyle = g.fillStyle;
    g.font = '700 46px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('Acknowledger First', 30, 0);
    g.lineWidth = 5; g.beginPath(); g.arc(-212, 0, 17, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(-212, 0, 7, 0, Math.PI * 2); g.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2615, 0.2615, 2.2, 48, 1, true, Math.PI, Math.PI * 2),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, metalness: 0.7, roughness: 0.3 }));
    m.position.y = 0.2; pen.add(m);
  }
  cyl(0.268, 0.268, 0.035, M.chrome, -0.16); cyl(0.268, 0.268, 0.035, M.chrome, -0.25);
  cyl(0.262, 0.262, 0.34, M.chrome, 1.47); cyl(0.235, 0.24, 0.1, M.darkChrome, 1.69);
  { const clip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.05, 0.08), M.darkChrome); clip.position.set(-0.31, 1.1, 0.02); clip.rotation.z = 0.025; pen.add(clip);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.1), M.darkChrome); br.position.set(-0.27, 1.6, 0.02); pen.add(br); }
  { const pts = [[0.262, 0], [0.256, -0.06], [0.2, -0.2], [0.12, -0.42], [0.07, -0.58], [0.04, -0.66], [0.0, -0.69]].map(p => new THREE.Vector2(p[0], p[1]));
    const tip = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), M.chrome); tip.position.y = -0.9; pen.add(tip);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), M.dark); ball.position.y = -1.6; pen.add(ball); }
  { const s = new THREE.Shape();
    s.moveTo(-0.07, 0); s.lineTo(0.07, 0); s.lineTo(0.05, -0.09); s.lineTo(0.11, -0.52); s.lineTo(0, -0.64); s.lineTo(-0.11, -0.52); s.lineTo(-0.05, -0.09); s.lineTo(-0.07, 0);
    const tie = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }), M.tie);
    tie.position.set(0, 0.66, 0.245); pen.add(tie);
    const st1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.01), M.stripe); st1.position.set(0, 0.36, 0.29); st1.rotation.z = 0.5; pen.add(st1);
    const st2 = st1.clone(); st2.position.y = 0.22; pen.add(st2);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.025, 8, 32, Math.PI * 0.9), M.white); collar.rotation.x = Math.PI / 2; collar.rotation.z = Math.PI * 0.05; collar.position.y = 0.68; pen.add(collar); }

  const eyes = [];
  for (const sx of [-1, 1]) {
    const rig = new THREE.Group(); rig.position.set(sx * 0.17, 1.02, 0.15); pen.add(rig);
    const stalkGeo = new THREE.CylinderGeometry(0.03, 0.04, 1, 10); stalkGeo.rotateX(Math.PI / 2); stalkGeo.translate(0, 0, 0.5);
    const stalk = new THREE.Mesh(stalkGeo, M.darkChrome); rig.add(stalk);
    const ball = new THREE.Group(); rig.add(ball);
    ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 28, 18), M.white));
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), M.pupil); pupil.position.z = 0.12; ball.add(pupil);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), M.white); glint.position.set(0.03, 0.03, 0.06); pupil.add(glint);
    const rimG = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 8, 32), M.dark); rimG.position.z = 0.06; ball.add(rimG);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.22), M.dark); arm.position.set(sx * 0.19, 0, -0.05); ball.add(arm);
    // sunglasses lens (hidden until the sun comes out)
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x0b0f17, metalness: 0.6, roughness: 0.08 }));
    shade.rotation.x = Math.PI / 2; shade.position.z = 0.15; shade.scale.setScalar(0.001); ball.add(shade);
    const glint2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.01), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
    glint2.rotation.z = 0.6; glint2.position.set(0.04, 0.06, 0.03); glint2.rotation.x = -Math.PI / 2; shade.add(glint2);
    eyes.push({ stalk, ball, pupil, sx, shade });
  }
  const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), M.dark); bridge.rotation.z = Math.PI / 2; pen.add(bridge);

  // umbrella (opens when it rains), held in the right hand
  const umbrella = new THREE.Group(); umbrella.position.set(0.72, 1.08, 0.05); umbrella.rotation.z = 0.38; pen.add(umbrella);
  const uShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 8), M.darkChrome); uShaft.position.y = 0.6; umbrella.add(uShaft);
  const uHook = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 16, Math.PI), M.dark); uHook.position.set(-0.1, -0.05, 0); uHook.rotation.z = Math.PI; umbrella.add(uHook);
  const canopy = new THREE.Group(); canopy.position.y = 1.25; umbrella.add(canopy);
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.95, 6, 8, i * Math.PI / 4, Math.PI / 4, 0, Math.PI / 2.4),
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xFFE066 : 0x1747D1, roughness: 0.55, side: THREE.DoubleSide }));
    seg.scale.y = 0.55; canopy.add(seg);
  }
  const uTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.darkChrome); uTip.position.y = 0.55; canopy.add(uTip);
  umbrella.scale.setScalar(0.001);

  const makeArm = sx => {
    const pivot = new THREE.Group(); pivot.position.set(sx * 0.27, 0.62, 0.02); pen.add(pivot);
    const g = new THREE.CylinderGeometry(0.035, 0.03, 0.62, 10); g.translate(0, -0.31, 0);
    pivot.add(new THREE.Mesh(g, M.darkChrome));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), M.glove); hand.position.y = -0.64; pivot.add(hand);
    const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), M.glove); thumb.position.set(sx * -0.06, -0.6, 0.05); pivot.add(thumb);
    return pivot;
  };
  const armL = makeArm(-1), armR = makeArm(1);
  // coffee mug (morning / late night), held in the left hand
  const mug = new THREE.Group(); mug.position.set(0.02, -0.66, 0.1); armL.add(mug);
  const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.2, 20), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })); mug.add(mugBody);
  const mugBand = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.098, 0.05, 20), new THREE.MeshStandardMaterial({ color: 0x1747D1, roughness: 0.4 })); mugBand.position.y = 0.02; mug.add(mugBand);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.088, 20), new THREE.MeshStandardMaterial({ color: 0x5B3A1E, roughness: 0.3 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.095; mug.add(coffee);
  const mugH = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 8, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })); mugH.position.set(-0.11, 0, 0); mug.add(mugH);
  mug.scale.setScalar(0.001);
  // nightcap (after midnight)
  const cap = new THREE.Group(); cap.position.set(0, 1.74, 0); pen.add(cap);
  const capCone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x1747D1, roughness: 0.8, side: THREE.DoubleSide }));
  capCone.position.set(0.12, 0.33, 0); capCone.rotation.z = -0.5; cap.add(capCone);
  const capBrim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 10, 28), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 })); capBrim.rotation.x = Math.PI / 2; cap.add(capBrim);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), new THREE.MeshStandardMaterial({ color: 0xFFE066, roughness: 0.9 })); pom.position.set(0.34, 0.6, 0); cap.add(pom);
  cap.scale.setScalar(0.001);

  const vRoot = new THREE.Group(); world.add(vRoot);
  const tube = (a, b, r, mat, parent) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = new THREE.Vector3().subVectors(B, A);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat);
    m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); parent.add(m); return m;
  };
  const spoked = (parent, x, y, r, tr, n) => {
    const w = new THREE.Group(); w.position.set(x, y, 0); parent.add(w);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(r, tr, 12, 40), M.rubber));
    w.add(new THREE.Mesh(new THREE.TorusGeometry(r - tr, 0.015, 6, 40), M.chrome));
    for (let i = 0; i < n; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, (r - tr) * 2, 5), M.chrome); s.rotation.z = (i / n) * Math.PI; w.add(s); }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 12), M.chrome); hub.rotation.x = Math.PI / 2; w.add(hub);
    return w;
  };
  const V = {};
  { const g = new THREE.Group(); vRoot.add(g);
    const wheels = [spoked(g, -0.95, -2.1, 0.5, 0.045, 6), spoked(g, 0.95, -2.1, 0.5, 0.045, 6)];
    const R = [-0.95, -2.1, 0], B = [-0.1, -2.1, 0], Sx = [-0.35, -1.5, 0], H = [0.62, -1.42, 0], F = [0.95, -2.1, 0];
    [[R, B], [B, Sx], [Sx, R], [Sx, H], [B, H], [H, F]].forEach(p => tube(p[0], p[1], 0.04, M.orange, g));
    tube(H, [0.72, -1.12, 0], 0.035, M.darkChrome, g); tube([0.72, -1.12, -0.22], [0.72, -1.12, 0.22], 0.03, M.dark, g);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.16), M.dark); seat.position.set(-0.35, -1.45, 0); g.add(seat);
    const crank = new THREE.Group(); crank.position.set(-0.1, -2.1, 0.06); g.add(crank);
    crank.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.03), M.darkChrome));
    V.cycle = { g, wheels, crank }; }
  { const g = new THREE.Group(); vRoot.add(g);
    const mk = x => { const w = new THREE.Group(); w.position.set(x, -2.12, 0); g.add(w);
      w.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.13, 12, 32), M.rubber));
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20), M.chrome); disc.rotation.x = Math.PI / 2; w.add(disc);
      for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.08), M.darkChrome); s.rotation.z = i / 5 * Math.PI; w.add(s); }
      return w; };
    const wheels = [mk(-1.0), mk(1.0)];
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 6, 14), M.red); tank.rotation.z = Math.PI / 2 + 0.12; tank.position.set(0.18, -1.52, 0); g.add(tank);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.16, 0.34), M.red); tail.position.set(-0.7, -1.5, 0); tail.rotation.z = 0.15; g.add(tail);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.32), M.dark); seat.position.set(-0.4, -1.4, 0); g.add(seat);
    const eng = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.38, 0.36), M.darkChrome); eng.position.set(-0.05, -1.92, 0); g.add(eng);
    tube([-1.0, -2.12, 0], [-0.2, -1.75, 0], 0.05, M.darkChrome, g);
    tube([0.72, -1.25, 0], [1.0, -2.12, 0], 0.05, M.chrome, g);
    tube([0.72, -1.25, 0], [0.62, -1.02, 0], 0.035, M.dark, g); tube([0.62, -1.02, -0.3], [0.62, -1.02, 0.3], 0.035, M.dark, g);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), M.lampW); lamp.position.set(0.86, -1.32, 0); g.add(lamp);
    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 10), M.chrome); exh.rotation.z = Math.PI / 2 - 0.1; exh.position.set(-0.55, -2.02, 0.22); g.add(exh);
    V.bike = { g, wheels }; }
  { const g = new THREE.Group(); vRoot.add(g);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 2.2, 6, 20), M.yellow); body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 1.9); body.position.set(0, -1.6, 0); g.add(body);
    const seatB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.3, 0.7), M.dark); seatB.position.set(-0.25, -1.2, 0); g.add(seatB);
    const rest = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.5), M.dark); rest.position.set(-0.55, -1.05, 0); g.add(rest);
    const bump = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 1.1), M.chrome); bump.position.set(1.48, -1.72, 0); g.add(bump);
    const bump2 = bump.clone(); bump2.position.x = -1.48; g.add(bump2);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 1.05), M.glass); ws.position.set(0.32, -1.04, 0); ws.rotation.z = -0.45; g.add(ws);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.02), M.dark); stripe.position.set(0, -1.62, 0.63); g.add(stripe);
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 24); wheelGeo.rotateX(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.28, 6); hubGeo.rotateX(Math.PI / 2);
    const wheels = [];
    for (const x of [-0.95, 0.95]) for (const z of [-0.55, 0.55]) {
      const w = new THREE.Group(); w.position.set(x, -1.95, z); g.add(w);
      w.add(new THREE.Mesh(wheelGeo, M.rubber)); w.add(new THREE.Mesh(hubGeo, M.chrome)); wheels.push(w);
    }
    for (const z of [-0.4, 0.4]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), M.lampW); l.position.set(1.42, -1.5, z); g.add(l);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.18), M.lampR); t.position.set(-1.45, -1.48, z); g.add(t); }
    const wheelS = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 20), M.dark); wheelS.position.set(0.12, -1.0, 0.18); wheelS.rotation.y = Math.PI / 2; wheelS.rotation.x = 0.5; g.add(wheelS);
    V.car = { g, wheels }; }
  Object.values(V).forEach(v => { v.g.visible = false; v.g.scale.setScalar(0.001); });

  return { THREE, renderer, scene, camera, world, penRoot, pen, eyes, bridge, armL, armR, vRoot, V, umbrella, canopy, mug, cap, tmp: new THREE.Vector3() };
}

/* ================= 2D fallback (SVG, same geometry) ================= */
const SV = {};
(function buildSvg() {
  const NS = 'http://www.w3.org/2000/svg';
  const u = 240 / (2 * CAM_Z * Math.tan(FOV / 2 * Math.PI / 180));
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 240'); svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:none';
  svg.innerHTML = `
  <defs>
    <linearGradient id="akB" x1="0" x2="1"><stop offset="0" stop-color="#2a332d"/><stop offset=".35" stop-color="#5d6b61"/><stop offset=".6" stop-color="#46534a"/><stop offset="1" stop-color="#1f2621"/></linearGradient>
    <linearGradient id="akC" x1="0" x2="1"><stop offset="0" stop-color="#9aa4b5"/><stop offset=".45" stop-color="#f4f6f9"/><stop offset="1" stop-color="#6b7587"/></linearGradient>
    <linearGradient id="akY" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#ffe98a"/><stop offset=".55" stop-color="#ffcf33"/><stop offset="1" stop-color="#d9a800"/></linearGradient>
  </defs>
  <g id="akRoot" transform="translate(100,${(120 + CAM_Y * u).toFixed(2)}) scale(${u.toFixed(3)},${(-u).toFixed(3)})">
    <g id="akVeh">
      <g id="akCycle" stroke-linecap="round" stroke-linejoin="round">
        <g id="akCw1" transform="translate(-0.95,-2.1)"><circle r=".5" fill="none" stroke="#15181d" stroke-width=".09"/><path d="M0 -.46V.46M-.46 0H.46M-.33 -.33L.33 .33M.33 -.33L-.33 .33" stroke="#aab3c2" stroke-width=".02"/></g>
        <g id="akCw2" transform="translate(0.95,-2.1)"><circle r=".5" fill="none" stroke="#15181d" stroke-width=".09"/><path d="M0 -.46V.46M-.46 0H.46M-.33 -.33L.33 .33M.33 -.33L-.33 .33" stroke="#aab3c2" stroke-width=".02"/></g>
        <path d="M-.95 -2.1L-.1 -2.1L-.35 -1.5Z M-.35 -1.5L.62 -1.42L-.1 -2.1 M.62 -1.42L.95 -2.1" fill="none" stroke="#e8613c" stroke-width=".08"/>
        <path d="M.62 -1.42L.72 -1.12L.58 -1.08" fill="none" stroke="#1b1f24" stroke-width=".06"/>
        <rect x="-.52" y="-1.48" width=".34" height=".08" rx=".03" fill="#1b1f24"/>
      </g>
      <g id="akBike">
        <g id="akBw1" transform="translate(-1,-2.12)"><circle r=".4" fill="#c9d1de" stroke="#15181d" stroke-width=".26"/><path d="M0 -.27V.27M-.27 0H.27" stroke="#3a3f46" stroke-width=".05"/></g>
        <g id="akBw2" transform="translate(1,-2.12)"><circle r=".4" fill="#c9d1de" stroke="#15181d" stroke-width=".26"/><path d="M0 -.27V.27M-.27 0H.27" stroke="#3a3f46" stroke-width=".05"/></g>
        <rect x="-.35" y="-2.11" width=".6" height=".38" fill="#3a3f46"/>
        <path d="M.72 -1.25L1 -2.12" stroke="#c9d1de" stroke-width=".1"/>
        <path d="M.72 -1.25L.62 -1.02M.5 -1.02H.74" stroke="#1b1f24" stroke-width=".07" stroke-linecap="round"/>
        <ellipse cx=".18" cy="-1.52" rx=".52" ry=".22" fill="#d92d20"/>
        <rect x="-1.05" y="-1.6" width=".7" height=".16" fill="#d92d20"/>
        <rect x="-.71" y="-1.45" width=".62" height=".1" rx=".04" fill="#1b1f24"/>
        <circle cx=".86" cy="-1.32" r=".12" fill="#fff6c0" stroke="#1b1f24" stroke-width=".03"/>
      </g>
    </g>
    <g id="akPen">
      <g id="akUmb" transform="translate(.72,1.08) rotate(22)" style="display:none"><path d="M0 0V1.25" stroke="#3a3f46" stroke-width=".05"/><path d="M0 0q0 -.14 -.14 -.1" fill="none" stroke="#1b1f24" stroke-width=".05" stroke-linecap="round"/><g id="akCan" transform="translate(0,1.25)"><path d="M-.95 0Q-.9 .55 0 .55Q.9 .55 .95 0Q.72 .12 .48 0Q.24 .12 0 0Q-.24 .12 -.48 0Q-.72 .12 -.95 0Z" fill="#1747D1"/><path d="M-.48 0Q-.4 .5 0 .55Q-.2 .3 -.24 .06ZM.48 0Q.4 .5 0 .55Q.2 .3 .24 .06Z" fill="#FFE066"/><circle cy=".58" r=".05" fill="#3a3f46"/></g></g>
      <g id="akArmL" transform="translate(-.27,.62)"><path d="M0 0V-.62" stroke="#3a3f46" stroke-width=".07" stroke-linecap="round"/><circle cy="-.64" r=".085" fill="#fff" stroke="#1b1f24" stroke-width=".02"/><g id="akMug" style="display:none" transform="translate(.02,-.66)"><path d="M-.1 .1L-.085 -.1H.085L.1 .1Z" fill="#fff" stroke="#c9d1de" stroke-width=".015"/><rect x="-.1" y="0" width=".2" height=".05" fill="#1747D1"/><path d="M-.1 .05q-.1 0 -.1 -.05t.09 -.05" fill="none" stroke="#fff" stroke-width=".025"/></g></g>
      <g id="akArmR" transform="translate(.27,.62)"><path d="M0 0V-.62" stroke="#3a3f46" stroke-width=".07" stroke-linecap="round"/><circle cy="-.64" r=".085" fill="#fff" stroke="#1b1f24" stroke-width=".02"/></g>
      <g id="akCap" style="display:none"><path d="M-.27 1.74Q.1 2.6 .5 2.2Q.3 2 .27 1.74Z" fill="#1747D1"/><rect x="-.29" y="1.68" width=".58" height=".12" rx=".06" fill="#fff"/><circle cx=".5" cy="2.2" r=".09" fill="#FFE066"/></g>
      <path d="M-.262 -.9L-.2 -1.1L-.07 -1.48L0 -1.6L.07 -1.48L.2 -1.1L.262 -.9Z" fill="url(#akC)"/>
      <rect x="-.26" y="-.9" width=".52" height="2.2" fill="url(#akB)"/>
      <rect x="-.17" y="-.8" width=".05" height="2" fill="#fff" opacity=".22"/>
      <rect x="-.268" y="-.2" width=".536" height=".04" fill="url(#akC)"/><rect x="-.268" y="-.29" width=".536" height=".04" fill="url(#akC)"/>
      <rect x="-.262" y="1.3" width=".524" height=".34" fill="url(#akC)"/>
      <rect x="-.24" y="1.64" width=".48" height=".1" rx=".03" fill="#3a3f46"/>
      <rect x="-.35" y=".58" width=".07" height="1.05" rx=".03" fill="#3a3f46"/>
      <path d="M-.22 .7Q0 .62 .22 .7" fill="none" stroke="#fff" stroke-width=".05"/>
      <path d="M-.07 .66L.07 .66L.05 .57L.11 .14L0 .02L-.11 .14L-.05 .57Z" fill="#c62828"/>
      <path d="M-.08 .42L.06 .3M-.09 .28L.08 .14" stroke="#ffd54a" stroke-width=".025"/>
      <line id="akSt0" stroke="#3a3f46" stroke-width=".06" stroke-linecap="round"/>
      <line id="akSt1" stroke="#3a3f46" stroke-width=".06" stroke-linecap="round"/>
      <line id="akBr" stroke="#1b1f24" stroke-width=".035"/>
      <g id="akE0"><circle r=".16" fill="#fff" stroke="#c9d1de" stroke-width=".015"/><circle id="akP0" r=".075" fill="#0b1b33"/><circle r=".19" fill="none" stroke="#1b1f24" stroke-width=".04"/><g id="akS0" style="display:none"><circle r=".205" fill="#0b0f17"/><path d="M-.08 .1L.1 -.02" stroke="#fff" stroke-width=".03" opacity=".7"/></g></g>
      <g id="akE1"><circle r=".16" fill="#fff" stroke="#c9d1de" stroke-width=".015"/><circle id="akP1" r=".075" fill="#0b1b33"/><circle r=".19" fill="none" stroke="#1b1f24" stroke-width=".04"/><g id="akS1" style="display:none"><circle r=".205" fill="#0b0f17"/><path d="M-.08 .1L.1 -.02" stroke="#fff" stroke-width=".03" opacity=".7"/></g></g>
    </g>
    <g id="akCar">
      <rect x="-.52" y="-1.38" width=".55" height=".32" fill="#1b1f24"/>
      <rect x="-.61" y="-1.3" width=".12" height=".45" rx=".03" fill="#1b1f24"/>
      <path d="M.2 -1.25L.42 -.84L.5 -.84L.3 -1.25Z" fill="#bfe3ff" stroke="#3a3f46" stroke-width=".03"/>
      <rect x="-1.45" y="-1.93" width="2.9" height=".66" rx=".33" fill="url(#akY)"/>
      <rect x="-1.3" y="-1.65" width="2.6" height=".06" fill="#1b1f24"/>
      <circle cx="1.38" cy="-1.5" r=".09" fill="#fff6c0"/>
      <rect x="-1.5" y="-1.53" width=".07" height=".1" fill="#ff4d4d"/>
      <g id="akKw1" transform="translate(-.95,-1.95)"><circle r=".36" fill="#15181d"/><path d="M.18 0L.09 .156L-.09 .156L-.18 0L-.09 -.156L.09 -.156Z" fill="#dfe3e8"/></g>
      <g id="akKw2" transform="translate(.95,-1.95)"><circle r=".36" fill="#15181d"/><path d="M.18 0L.09 .156L-.09 .156L-.18 0L-.09 -.156L.09 -.156Z" fill="#dfe3e8"/></g>
    </g>
  </g>`;
  buddy.insertBefore(svg, hit);
  SV.svg = svg;
  ['akMug', 'akCap', 'akS0', 'akS1', 'akUmb', 'akCan', 'akRoot', 'akVeh', 'akCycle', 'akBike', 'akCar', 'akPen', 'akArmL', 'akArmR', 'akSt0', 'akSt1', 'akBr', 'akE0', 'akE1', 'akP0', 'akP1', 'akCw1', 'akCw2', 'akBw1', 'akBw2', 'akKw1', 'akKw2']
    .forEach(id => SV[id] = svg.querySelector('#' + id));
  SV.rootBase = SV.akRoot.getAttribute('transform');
})();

function useSvg(on) {
  glOK = !on && !!G;
  canvas.style.display = glOK ? 'block' : 'none';
  SV.svg.style.display = glOK ? 'none' : 'block';
}

/* ---------------- lines ---------------- */
const pick = a => a[Math.floor(Math.random() * a.length)];
const LINES = {
  idle: ["Just stretching my wheels.", "Click me if you need anything!", "Tip: you can drag me anywhere on the screen.", "Psst, the products up top are worth a look.",
    "I may be a pen, but I never run out of ideas.", "Clean code, clean hires. That's my motto.", "Need a call back? Leave us a note at the bottom.",
    "I've cycled between Bengaluru and Kuala Lumpur. In my head.", "Ask me for a tour. I'm a great guide.", "Every great hire starts with a note.",
    "My tie? Company dress code.", "Have you met Hira, Isha and Disha yet?", "I run on ink and good ideas.", "Fun fact: I can't spell 'pen' without a nib.",
    "Hiring? I know three AI agents who can help.", "Is it just me, or does this page look sharp?", "I clicked my own button once. Still dizzy.",
    "Psst, try typing my name: a-c-k-y.", "Double-click me. I dare you."],
  wake: ["Huh? I wasn't sleeping!", "I'm up, I'm up!", "Just resting my eyes. Both of them.", "Oh hi! Where were we?", "Mmm, five more minutes... kidding!"],
  sleep: ["Yawn... I'll just rest my nib.", "Wake me if you need me.", "Taking a tiny ink break."],
  tap: ["Good choice!", "On it!", "Nice pick.", "Ooh, I like that one.", "Great, let's go!", "Excellent taste."],
  laugh: ["Hehe, that tickles!", "Stop it, I'm ticklish!", "Ha! Do that again.", "Careful, I might leak ink laughing."],
  love: ["Aww, you like me!", "Right back at you!", "You're making me blush. In blue ink."],
  dizzy: ["Whoa, I'm getting dizzy!", "Easy there, I just had lunch.", "The room is spinning... or is it me?"],
  sunOn: ["Too bright! Shades on.", "Sunny side up. Sunglasses on!", "Ooh, sunshine. Looking cool now."],
  sunOff: ["Shades off. Back to business.", "Sunglasses away."],
  rainOn: ["It's raining! Umbrella up.", "Good thing I packed an umbrella.", "Rain? Not on my ink!"],
  rainOff: ["Rain's stopped. Umbrella away.", "Dry again!"],
  time: {
    morning: ["Good morning! First coffee of the day.", "Morning! Fresh ink, fresh ideas.", "Rise and shine, let's get hiring."],
    day: ["Busy day at the office!", "Afternoon productivity mode: on."],
    evening: ["Golden hour at the office. Pretty!", "Evening already? Time flies when you're a pen.", "Sunset vibes. One more task?"],
    night: ["Working late? Me too. Coffee?", "The night shift crew, that's us.", "Shh, the office is asleep. Mostly."],
    late: ["It's past midnight! I've got my nightcap on.", "Yawn... burning the midnight ink."]
  },
  careers: {
    delivery: ["New role just in!", "Special delivery: a brand-new opening!", "Fresh off the press, a new role!"],
    jd: ["Let me write this one down for you...", "Here are the details. Full JD's on Code2Hire!", "Taking notes on this role..."],
    fitNone: ["No exact match yet. Send your resume anyway!", "Hmm, nothing yet. We add roles often!"],
    fitSome: ["Look! {n} role{s} match your skills.", "Ooh, {n} good fit{s}! Top pick: {best}."]
  },
  copy: ["Copying our stuff? Good taste.", "Take it, it's good stuff.", "Copy that!"],
  bottom: ["You read everything! Dance break!", "The end! Want to talk to us?", "You made it to the bottom. Respect."],
  back: ["Welcome back! I kept your seat warm.", "Hey, you're back!", "Missed you. Well, a little."],
  scroll: ["Wheee! Slow down, I want to read too.", "Whoa, speed reader!", "Hold on to your sticky notes!"],
  error: ["Hmm, I need your email to write back.", "Almost! Just need a valid email."],
  typing: ["Ooh, tell me more...", "I'm taking notes!", "Great story so far.", "Keep going, I'm all ears."],
  agents: {
    Hira: ["Psst! Meet Hira, our AI interviewer.", "Hira can run your first-round interviews.", "Hira screens applicants so you don't have to."],
    Isha: ["Look! Isha helps recruiters in live interviews.", "Isha suggests the next question for you.", "Interviewing live? Isha has your back."],
    Disha: ["Job hunting? Disha helps you grow.", "Disha runs practice interviews with you.", "Disha shows candidates what to improve."]
  },
  section: {
    products: ["These ads are products we built. Hover one to pause it.", "Our own products, on the big screen!"],
    agents: ["Meet our three AI agents. Each one has its own job in hiring.", "Hira, Isha and Disha. My favourite colleagues."],
    clients: ["These teams already work with us.", "Hover a logo to see it in colour."],
    services: ["Nine services, one team. Pick one on the left.", "Each service has a short clip. Have a look!"],
    how: ["Here's how AI fits in. A person always makes the final call.", "Four steps. I've ticked them all."],
    work: ["Real results live here.", "Ask us for the full case study."],
    about: ["Meet the people in charge.", "The humans behind the agents."],
    careers: ["Open roles! Tap your skills and I'll find your fit.", "Every JD lives on Code2Hire. I'll show you the highlights."],
    contact: ["Send us a message. I'll make sure it gets delivered.", "Just an email is enough to start."]
  }
};
function greeting() { const p = document.documentElement.dataset.time; if (p) return { morning: 'Good morning!', day: 'Good afternoon!', evening: 'Good evening!', night: 'Hello, night owl!' }[p]; const h = new Date().getHours(); return h < 12 ? 'Good morning!' : h < 17 ? 'Good afternoon!' : 'Good evening!'; }

/* ---------------- speech bubble ---------------- */
let bubbleTimer = null, bubbleSticky = false;
function say(text, opts = {}) {
  bMsg.textContent = text; bActs.innerHTML = '';
  (opts.actions || []).forEach((a, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.label; if (i === 0) b.className = 'pri'; b.addEventListener('click', () => { hideBubble(true); a.run(); }); bActs.appendChild(b); });
  bubbleSticky = !!(opts.actions && opts.actions.length);
  bubble.classList.add('show'); placeBubble();
  clearTimeout(bubbleTimer);
  if (!bubbleSticky) bubbleTimer = setTimeout(hideBubble, opts.ms || Math.max(2600, text.length * 60));
  st.eyeV += 6;
}
function hideBubble(force) { if (bubbleSticky && force !== true) return; bubble.classList.remove('show'); bubbleSticky = false; }
function placeBubble() {
  const bw = bubble.offsetWidth || 260, bh = bubble.offsetHeight || 120;
  let x = pos.x + S.w / 2 > innerWidth / 2 ? pos.x - bw + 30 : pos.x + S.w - 30;
  let y = pos.y - 10;
  x = Math.max(8, Math.min(innerWidth - bw - 8, x)); y = Math.max(8, Math.min(innerHeight - bh - 8, y));
  bubble.style.left = x + 'px'; bubble.style.top = y + 'px';
}
$('bubbleX').addEventListener('click', () => hideBubble(true));
addEventListener('keydown', e => { if (e.key === 'Escape') hideBubble(true); });

/* ---------------- moods ---------------- */
/* floating emotes above Acky's head */
function emote(chars, n = 1, cls = '') {
  if (reduceMotion || st.hidden) return;
  const list = Array.isArray(chars) ? chars : [chars];
  for (let i = 0; i < n; i++) setTimeout(() => {
    const e = document.createElement('span'); e.className = 'emote ' + cls; e.textContent = list[i % list.length];
    e.style.left = (pos.x + S.w / 2 + (Math.random() * 60 - 30)) + 'px'; e.style.top = (pos.y + S.h * 0.08) + 'px';
    e.style.setProperty('--dx', (Math.random() * 50 - 25) + 'px');
    document.body.appendChild(e); setTimeout(() => e.remove(), 1700);
  }, i * 180);
}
const MOOD_EMOTES = { love: [['♥'], 4, 'heart'], laugh: [['Ha!', 'Hee', 'Ha!'], 3, 'txt'], cheer: [['★', '✦', '★'], 3, 'star'], dance: [['♪', '♫', '♪'], 4, 'note-e'],
  think: [['?'], 1, 'q'], surprised: [['!'], 1, 'bang'], wink: [['✦'], 1, 'star'], dizzy: [['@', '✶', '@'], 3, 'q'], yawn: [['~'], 2, 'txt'] };
function setMood(m, ms = 2400) { if (st.sleeping && m !== 'sleep') { st.sleeping = false; clearInterval(zzTimer); }
  const em = MOOD_EMOTES[m]; if (em && m !== st.mood) emote(em[0], em[1], em[2]);
  st.mood = m; st.moodUntil = performance.now() + ms; st.lastAct = performance.now();
  if (m === 'surprised' || m === 'cheer') st.eyeV += 14;
  if (m === 'cheer') st.jump = 1;
  if (m === 'shy') st.eyeTarget = 0.15;
}
function react(text, mood = 'wave', ms) { if (st.hidden || st.presenting) return; setMood(mood, ms || 2600); say(text, { ms }); }

/* ---------------- travel ---------------- */
function pickVehicle(dist) {
  if (dist < 240) return null;
  if (st.ridePref !== 'auto') return st.ridePref;
  if (dist < 520) return Math.random() < 0.7 ? 'cycle' : 'bike';
  if (dist < 900) return Math.random() < 0.6 ? 'bike' : 'car';
  return Math.random() < 0.6 ? 'car' : 'bike';
}
function travelTo(x, y, opts = {}) {
  if ((st.hidden || st.presenting) && !opts.force) return Promise.resolve();
  if (st.travel) { const r = st.travel.res; st.travel = null; r(); }   // settle any trip in progress
  x = opts.free ? x : clampX(x); y = opts.free ? y : clampY(y);
  const dist = Math.hypot(x - pos.x, y - pos.y);
  if (dist < 8) return Promise.resolve();
  const veh = reduceMotion ? null : (opts.vehicle !== undefined ? opts.vehicle : pickVehicle(dist));
  const speed = veh === 'car' ? 950 : veh === 'bike' ? 720 : veh === 'cycle' ? 430 : 700;
  const dur = reduceMotion ? 0.01 : Math.min(3.2, Math.max(0.7, dist / speed));
  st.dir = x >= pos.x ? 1 : -1;
  if (veh && veh !== st.lastVeh) st.vScale = 0;
  st.vehicle = veh; if (veh) st.lastVeh = veh; st.busy = true; st.lastAct = performance.now();
  return new Promise(res => { st.travel = { fx: pos.x, fy: pos.y, tx: x, ty: y, t: 0, dur, hop: !veh, res }; });
}
function endTravel() { const r = st.travel.res; st.travel = null; st.busy = false; st.vehicle = null; st.jump = 0.6; r(); }
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
let lastPuff = 0;
function puff() {
  const p = document.createElement('div'); p.className = 'puff';
  p.style.left = (pos.x + S.w / 2 - st.dir * S.w * 0.42) + 'px'; p.style.top = (pos.y + S.h - 30) + 'px';
  document.body.appendChild(p); setTimeout(() => p.remove(), 820);
}

/* ---------------- animation (one pose, two renderers) ---------------- */
const lerp = (a, b, k) => a + (b - a) * k;
let lastT = performance.now(), lastDraw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; st.t += dt;

  // travel
  let speedPx = 0;
  if (st.travel) {
    const T = st.travel; T.t += dt / T.dur; const k = ease(Math.min(1, T.t));
    const px = pos.x, py = pos.y;
    pos.x = T.fx + (T.tx - T.fx) * k; pos.y = T.fy + (T.ty - T.fy) * k - (T.hop ? Math.sin(Math.PI * Math.min(1, T.t)) * 110 : 0);
    placeBuddy();
    speedPx = Math.hypot(pos.x - px, pos.y - py) / Math.max(dt, 1e-3);
    if (st.vehicle && now - lastPuff > (st.vehicle === 'cycle' ? 220 : 90) && speedPx > 80) { lastPuff = now; puff(); }
    if (T.t >= 1) endTravel();
  }
  if (st.mood !== 'idle' && now > st.moodUntil) { st.mood = 'idle'; st.eyeTarget = 1; }
  if (st.hidden && !st.travel) return;           // nothing to draw while docked

  const riding = !!st.vehicle;
  const showV = st.vehicle || st.lastVeh;
  st.vScale = lerp(st.vScale, riding ? 1 : 0, Math.min(1, dt * 9));
  if (showV) st.wheelAng -= (speedPx * dt) / (VEH[showV].r * unitPx());
  st.vDir = lerp(st.vDir, st.dir, Math.min(1, dt * 8));

  const seat = riding ? VEH[st.vehicle].seat : null;
  st.penOff.x = lerp(st.penOff.x, seat ? seat.x * st.dir : 0, Math.min(1, dt * 8));
  st.penOff.y = lerp(st.penOff.y, seat ? seat.y : -0.45, Math.min(1, dt * 8));
  if (st.jump > 0) st.jump = Math.max(0, st.jump - dt * 1.8);
  const jumpY = Math.abs(Math.sin(st.jump * Math.PI * 2)) * st.jump * 0.9;
  let bob = riding ? Math.sin(st.t * 18) * 0.03 : Math.sin(st.t * 2.2) * 0.07;
  let leanT = riding ? -0.12 * st.dir : (st.mood === 'shy' ? 0.1 : Math.sin(st.t * 1.3) * 0.04);
  let rotX = 0, yaw = 0, squint = 0, winkL = 1, winkR = 1;
  if (!riding) switch (st.mood) {
    case 'dance': bob = Math.abs(Math.sin(st.t * 7)) * 0.28; leanT = Math.sin(st.t * 3.5) * 0.3; yaw = Math.sin(st.t * 3.5) * 0.35; break;
    case 'sleep': bob = Math.sin(st.t * 1.1) * 0.04; leanT = 0.24; rotX = 0.18; squint = 0.9; break;
    case 'laugh': bob = Math.abs(Math.sin(st.t * 16)) * 0.12; yaw = Math.sin(st.t * 18) * 0.22; squint = 0.65; break;
    case 'nod': rotX = Math.sin(st.t * 12) * 0.25; break;
    case 'no': yaw = Math.sin(st.t * 14) * 0.6; break;
    case 'wink': winkR = 0.08; leanT = -0.08; break;
    case 'love': bob = Math.sin(st.t * 5) * 0.09; leanT = Math.sin(st.t * 2.5) * 0.12; break;
    case 'yawn': leanT = -0.1; rotX = -0.15; squint = 0.75; break;
    case 'think': leanT = 0.09; rotX = 0.1; break;
    case 'dizzy': leanT = Math.sin(st.t * 6) * 0.25; yaw = Math.sin(st.t * 3) * 0.3; break;
    case 'peek': leanT = -0.18; break;
  }
  st.lean = lerp(st.lean, leanT, Math.min(1, dt * 6));
  if (st.spin > 0) st.spin = Math.max(0, st.spin - dt * 1.3);
  const spinY = st.spin > 0 ? (1 - st.spin) * Math.PI * 4 : 0;
  if (st.knock > 0) st.knock = Math.max(0, st.knock - dt * 1.6);
  const knockZ = st.knock > 0 ? Math.abs(Math.sin(st.knock * Math.PI * 4)) : 0;

  // eyes (pop out of the pen on a spring)
  let eT = st.eyeTarget;
  if (st.mood === 'surprised' || st.mood === 'cheer') eT = 1.7;
  if (st.dragging) eT = 1.9;
  if (st.mood === 'sleep') eT = 0.3;
  if (st.mood === 'love' || st.mood === 'dizzy') eT = 1.45;
  if (st.mood === 'peek') eT = Math.sin(st.t * 3) > 0 ? 0.05 : 1.6;
  if (st.mood === 'idle' && !riding && Math.sin(st.t * 0.35) > 0.985) eT = 0.05;
  st.eyeV += ((eT - st.eyeP) * 160 - st.eyeV * 11) * dt; st.eyeP += st.eyeV * dt;
  const p = Math.max(0, st.eyeP), len = 0.04 + p * 0.42, sc = Math.min(1, p * 1.4);
  st.nextBlink -= dt; if (st.nextBlink <= 0) { st.blink = 1; st.nextBlink = 2.2 + Math.random() * 3.5; }
  st.blink = Math.max(0, st.blink - dt * 7); const blinkY = 1 - Math.sin(st.blink * Math.PI) * 0.9;
  const cx = pos.x + S.w / 2, cy = pos.y + S.h * 0.3;
  let lx = riding ? st.dir : (st.mouse.x - cx) / 400, ly = riding ? 0 : -(st.mouse.y - cy) / 400;
  lx = Math.max(-1, Math.min(1, lx)); ly = Math.max(-1, Math.min(1, ly));
  st.look.x = lerp(st.look.x, lx, Math.min(1, dt * 10)); st.look.y = lerp(st.look.y, ly, Math.min(1, dt * 10));

  // arms
  let L = -0.35, R = 0.35;
  if (riding) { L = st.dir > 0 ? 1.0 : -1.35; R = st.dir > 0 ? 1.35 : -1.0; }
  else switch (st.mood) {
    case 'wave': R = 2.6 + Math.sin(st.t * 14) * 0.35; break;
    case 'cheer': L = -2.7 + Math.sin(st.t * 16) * 0.2; R = 2.7 - Math.sin(st.t * 16) * 0.2; break;
    case 'point': if (st.pointDir >= 0) R = 1.55; else L = -1.55; break;
    case 'thumbs': R = 2.1; break;
    case 'write': R = 0.9 + Math.sin(st.t * 22) * 0.12; L = -0.2; break;
    case 'think': R = 2.35; L = -0.25; break;
    case 'shy': L = 0.5; R = -0.5; break;
    case 'surprised': L = -1.9; R = 1.9; break;
    case 'dance': L = -1.3 + Math.sin(st.t * 7) * 1.1; R = 1.3 + Math.sin(st.t * 7 + Math.PI) * 1.1; break;
    case 'sleep': L = -0.12; R = 0.12; break;
    case 'laugh': L = 0.55; R = -0.55; break;
    case 'love': L = 0.95; R = -0.95; break;
    case 'yawn': L = -2.9; R = 2.9; break;
    case 'wink': R = 2.1; break;
    case 'nod': R = 0.5; break;
    case 'no': L = -0.6; R = 0.6; break;
    case 'dizzy': L = -1.2 + Math.sin(st.t * 9) * 0.5; R = 1.2 + Math.cos(st.t * 9) * 0.5; break;
    case 'peek': L = 1.2; R = -1.2; break;
  }
  if (st.dragging) { L = -2.4 + Math.sin(st.t * 20) * 0.4; R = 2.4 - Math.sin(st.t * 20) * 0.4; }
  st.shades = lerp(st.shades, st.shadesT, Math.min(1, dt * 7));
  st.umb = lerp(st.umb, st.umbT, Math.min(1, dt * 5));
  if (st.umbT > 0.5 && !st.dragging) R = 2.35 + Math.sin(st.t * 2) * 0.05;   // hold the umbrella up
  st.mug = lerp(st.mug, st.mugT, Math.min(1, dt * 6)); st.cap = lerp(st.cap, st.capT, Math.min(1, dt * 6));
  if (st.mugT > 0.5 && !riding && !st.dragging && (st.mood === 'idle' || st.mood === 'sleep')) {
    const nowS = performance.now();
    if (nowS > st.sipAt + 9000) st.sipAt = nowS;                                 // take a sip every ~9 s
    const sip = nowS - st.sipAt < 1400;
    L = sip ? -2.05 : -0.95;
    if (sip && nowS - st.sipAt > 600 && nowS - st.sipAt < 700 && !st._sipped) { st._sipped = true; emote(['~'], 1, 'txt'); }
    if (!sip) st._sipped = false;
  }
  st.armL = lerp(st.armL, L, Math.min(1, dt * 10)); st.armR = lerp(st.armR, R, Math.min(1, dt * 10));

  shadowEl.style.opacity = st.travel && st.travel.hop ? 0.35 : 1;
  shadowEl.style.transform = `scaleX(${riding ? 1.3 : 0.8 - jumpY * 0.3})`;

  const pose = { showV, riding, penX: st.penOff.x, penY: st.penOff.y + bob + jumpY, spinY, knockZ, p, len, sc, blinkY, rotX, yaw, squint, winkL, winkR };
  if (now - lastDraw < 1000 / 50) return;          // cap drawing at ~50 fps
  lastDraw = now;
  if (glOK) { try { draw3D(pose); } catch (e) { console.warn('[' + NAME + '] 3D draw failed, switching to 2D.', e); useSvg(true); } }
  else drawSvg(pose);
}

function draw3D(P) {
  const { V, vRoot, penRoot, pen, eyes, bridge, armL, armR, world, tmp } = G;
  Object.entries(V).forEach(([k, v]) => { const on = k === P.showV && st.vScale > 0.01; v.g.visible = on;
    if (on) { v.g.scale.setScalar(Math.max(0.001, st.vScale)); v.wheels.forEach(w => w.rotation.z = st.wheelAng); if (v.crank) v.crank.rotation.z = st.wheelAng * 0.6; } });
  vRoot.rotation.y = (1 - st.vDir) / 2 * Math.PI;
  penRoot.position.set(P.penX, P.penY, 0);
  pen.rotation.z = st.lean; pen.rotation.y = P.spinY + P.yaw; pen.rotation.x = P.rotX;
  world.position.z = P.knockZ * 1.6;
  eyes.forEach((e, i) => {
    e.stalk.scale.set(1, 1, P.len); e.stalk.visible = P.p > 0.05;
    e.ball.position.set(e.sx * P.p * 0.05 + st.look.x * P.p * 0.08, st.look.y * P.p * 0.08 + Math.sin(st.t * 3 + i) * 0.01 * P.p, P.len);
    e.ball.scale.set(P.sc, Math.max(0.02, P.sc * P.blinkY * (1 - P.squint * 0.85) * (i ? P.winkR : P.winkL)), P.sc);
    e.pupil.position.set(st.look.x * 0.075, st.look.y * 0.075, 0.12 - Math.hypot(st.look.x, st.look.y) * 0.02);
  });
  eyes[0].ball.getWorldPosition(tmp); const a = pen.worldToLocal(tmp.clone());
  eyes[1].ball.getWorldPosition(tmp); const b = pen.worldToLocal(tmp.clone());
  bridge.visible = P.p > 0.5; bridge.position.copy(a).add(b).multiplyScalar(0.5); bridge.position.z += 0.06 * P.sc;
  bridge.scale.set(1, Math.max(0.01, a.distanceTo(b) - 0.36 * P.sc), 1);
  armL.rotation.z = st.armL; armR.rotation.z = st.armR;
  eyes.forEach(e => e.shade.scale.setScalar(Math.max(0.001, st.shades)));
  G.mug.scale.setScalar(Math.max(0.001, st.mug)); G.cap.scale.setScalar(Math.max(0.001, st.cap));
  G.cap.rotation.z = Math.sin(st.t * 1.4) * 0.06;
  const u = Math.max(0.001, st.umb); G.umbrella.scale.setScalar(Math.min(1, u * 1.4)); G.canopy.scale.set(u, Math.max(0.05, u * u), u);
  G.umbrella.rotation.z = 0.38 + Math.sin(st.t * 1.6) * 0.04 * u;
  G.renderer.render(G.scene, G.camera);
}

const deg = r => (r * 180 / Math.PI).toFixed(2);
const f = n => n.toFixed(3);
function drawSvg(P) {
  const k = 1 + P.knockZ * 0.12;
  SV.akRoot.setAttribute('transform', SV.rootBase + ` scale(${f(k)})`);
  const vs = Math.max(0.001, st.vScale);
  SV.akVeh.setAttribute('transform', `translate(0,-2.1) scale(${f(st.vDir * vs)},${f(vs)}) translate(0,2.1)`);
  SV.akCar.setAttribute('transform', `translate(0,-2.1) scale(${f(st.vDir * vs)},${f(vs)}) translate(0,2.1)`);
  SV.akCycle.style.display = P.showV === 'cycle' && st.vScale > 0.01 ? '' : 'none';
  SV.akBike.style.display = P.showV === 'bike' && st.vScale > 0.01 ? '' : 'none';
  SV.akCar.style.display = P.showV === 'car' && st.vScale > 0.01 ? '' : 'none';
  const wa = deg(st.wheelAng);
  [['akCw1', -0.95, -2.1], ['akCw2', 0.95, -2.1], ['akBw1', -1, -2.12], ['akBw2', 1, -2.12], ['akKw1', -0.95, -1.95], ['akKw2', 0.95, -1.95]]
    .forEach(([id, x, y]) => SV[id].setAttribute('transform', `translate(${x},${y}) rotate(${wa})`));
  SV.akPen.setAttribute('transform', `translate(${f(P.penX)},${f(P.penY - P.rotX * 0.35)}) rotate(${deg(st.lean)}) scale(${f(Math.max(0.15, Math.abs(Math.cos(P.spinY + P.yaw))))},1)`);
  SV.akArmL.setAttribute('transform', `translate(-.27,.62) rotate(${deg(st.armL)})`);
  SV.akArmR.setAttribute('transform', `translate(.27,.62) rotate(${deg(st.armR)})`);
  const pts = [];
  [0, 1].forEach(i => {
    const sx = i ? 1 : -1, rx = sx * 0.17, ry = 1.02;
    const bx = rx + sx * P.p * 0.16 + st.look.x * P.p * 0.05, by = ry + P.p * 0.22 + st.look.y * P.p * 0.04;
    pts.push([bx, by]);
    const stl = SV['akSt' + i]; stl.setAttribute('x1', f(rx)); stl.setAttribute('y1', f(ry)); stl.setAttribute('x2', f(bx)); stl.setAttribute('y2', f(by));
    stl.style.display = P.p > 0.05 ? '' : 'none';
    SV['akE' + i].setAttribute('transform', `translate(${f(bx)},${f(by)}) scale(${f(Math.max(0.001, P.sc))},${f(Math.max(0.02, P.sc * P.blinkY * (1 - P.squint * 0.85) * (i ? P.winkR : P.winkL)))})`);
    SV['akP' + i].setAttribute('cx', f(st.look.x * 0.07)); SV['akP' + i].setAttribute('cy', f(st.look.y * 0.07));
  });
  [SV.akS0, SV.akS1].forEach(s => { s.style.display = st.shades > 0.05 ? '' : 'none'; s.setAttribute('transform', `scale(${f(Math.max(0.001, st.shades))})`); });
  SV.akUmb.style.display = st.umb > 0.03 ? '' : 'none';
  SV.akMug.style.display = st.mug > 0.1 ? '' : 'none'; SV.akCap.style.display = st.cap > 0.1 ? '' : 'none';
  SV.akCan.setAttribute('transform', `translate(0,1.25) scale(${f(Math.max(0.001, st.umb))},${f(Math.max(0.001, st.umb * st.umb))})`);
  const br = SV.akBr; br.style.display = P.p > 0.5 ? '' : 'none';
  br.setAttribute('x1', f(pts[0][0] + 0.19 * P.sc)); br.setAttribute('y1', f(pts[0][1])); br.setAttribute('x2', f(pts[1][0] - 0.19 * P.sc)); br.setAttribute('y2', f(pts[1][1]));
}

/* ---------------- interactions ---------------- */
addEventListener('pointermove', e => { st.mouse.x = e.clientX; st.mouse.y = e.clientY; st.lastUser = performance.now();
  if (!st.dragging && !st.busy && !st.hidden && st.mood === 'idle') { const d = Math.hypot(e.clientX - (pos.x + S.w / 2), e.clientY - (pos.y + S.h * 0.35));
    if (d < 70) { st.eyeV += 5; st.eyeTarget = 1.35; } else st.eyeTarget = 1; } }, { passive: true });

let down = null;
hit.addEventListener('pointerdown', e => { if (e.button !== 0) return; down = { x: e.clientX, y: e.clientY, ox: e.clientX - pos.x, oy: e.clientY - pos.y }; hit.setPointerCapture(e.pointerId); });
hit.addEventListener('pointermove', e => {
  if (!down) return;
  if (!st.dragging && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) {
    st.dragging = true; if (st.travel) { const r = st.travel.res; st.travel = null; r(); } st.busy = false; st.vehicle = null; hideBubble(true); say('Whoa, where are we going?', { ms: 1500 }); }
  if (st.dragging) { pos.x = clampX(e.clientX - down.ox); pos.y = clampY(e.clientY - down.oy); placeBuddy(); }
});
hit.addEventListener('pointerup', e => {
  if (!down) return; try { hit.releasePointerCapture(e.pointerId); } catch (_) {}
  if (st.dragging) { st.dragging = false; st.spin = 1; setMood('dizzy', 1800); say(pick(['Wheee! I like it here.', 'Nice throw!', 'Dizzy... but happy.', 'Again! Again!']), { ms: 2200 }); }
  else { clicks++; clearTimeout(clickTimer);
    if (clicks >= 2) { clicks = 0; hideBubble(true); st.jump = 1; react(pick(LINES.laugh), 'laugh', 2200); }
    else clickTimer = setTimeout(() => { clicks = 0; openMenu(); }, 260); }
  down = null;
});
let clicks = 0, clickTimer = null;
hit.addEventListener('contextmenu', e => { e.preventDefault(); hideBubble(true); react(pick(LINES.love), 'love', 2600); });
hit.addEventListener('pointercancel', () => { down = null; st.dragging = false; });
hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMenu(); } });

function goTo(sel) { const el = document.querySelector(sel); if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
function openMenu() {
  setMood('wave', 1800);
  say('Hi! What can I help you with?', { actions: [
    { label: 'Book a call', run: () => { goTo('#contact'); setTimeout(() => { react('Fill in the form and we will call you back.', 'point'); document.querySelector('#form input[name="name"]').focus({ preventScroll: true }); }, 700); } },
    { label: 'Find a job', run: () => { goTo('#careers'); setTimeout(() => react("Tap your skills and I'll find your fit!", 'point'), 800); } },
    { label: 'Show products', run: () => { goTo('#products'); setTimeout(() => react('These play like ads. Hover to pause one.', 'point'), 700); } },
    { label: 'Take a tour', run: tour },
    { label: 'Change ride: ' + st.ridePref, run: () => { const o = ['auto', 'cycle', 'bike', 'car']; st.ridePref = o[(o.indexOf(st.ridePref) + 1) % 4]; react(st.ridePref === 'auto' ? "I'll pick my own ride." : 'Next trip by ' + st.ridePref + '!', 'cheer'); setTimeout(roam, 900); } },
    { label: 'Hide for now', run: hideBuddy }
  ] });
}

const tipSeen = new WeakMap();
document.addEventListener('pointerover', e => {
  const el = e.target.closest && e.target.closest('[data-tip]'); if (!el || st.hidden || st.dragging) return;
  const now = performance.now(); if ((tipSeen.get(el) || 0) > now - 5000) return; tipSeen.set(el, now);
  const r = el.getBoundingClientRect(); st.pointDir = (r.left + r.width / 2) >= (pos.x + S.w / 2) ? 1 : -1;
  react(el.dataset.tip, el.dataset.mood || 'point', 2400);
  const far = Math.hypot(r.left + r.width / 2 - (pos.x + S.w / 2), r.top + r.height / 2 - (pos.y + S.h / 2)) > 650;
  if (far && !st.busy && Math.random() < 0.3 && !small()) {
    const tx = r.right + 20 + S.w < innerWidth ? r.right + 20 : r.left - S.w - 20;
    travelTo(tx, r.top + r.height / 2 - S.h / 2).then(() => setMood('point', 1500));
  }
});
document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-say]'); if (el && !st.hidden) react(el.dataset.say, 'write', 2400); });
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-job]'); if (el) setTimeout(() => { const s = document.querySelector('#form select'); if (s) s.value = 'A job for myself'; }, 50); });
/* ---- local time of day: Acky's routine ---- */
function onTime(p) {
  st.period = p;
  const hr = new Date().getHours(), late = p === 'night' && (hr < 5 || /[?&]late=1/.test(location.search));   // preview with ?time=night&late=1
  st.mugT = (p === 'morning' || p === 'night') ? 1 : 0;
  st.capT = late ? 1 : 0;
  st.sleepAfter = p === 'night' ? 12000 : 20000;      // dozes off sooner at night
  setTimeout(() => { if (!st.hidden && !bubbleSticky && !st.busy) react(pick(late ? LINES.time.late : LINES.time[p]), p === 'night' ? 'yawn' : 'wave', 2800); }, 7000);
}
window.addEventListener('af:time', e => onTime(e.detail));
if (document.documentElement.dataset.time) onTime(document.documentElement.dataset.time);   // main.js may have set it before Acky loaded
/* ---- Acky presents the Code2Hire agent cards ---- */
window.Acky = {
  canPresent: () => !st.hidden && !st.dragging && !st.busy && !st.tour && !small() && buddy.style.visibility !== 'hidden'
    && pos.x > -20 && pos.x < innerWidth - S.w + 20,
  away: () => st.hidden || small(),
  present(on, side, name) {
    if (on) {
      if (st.sleeping) { st.sleeping = false; clearInterval(zzTimer); }
      hideBubble(true); st.presenting = true; st.pointDir = side === 'left' ? -1 : 1;
      st.mood = 'point'; st.moodUntil = performance.now() + 1e9; st.eyeV += 10; emote(['✦'], 1, 'star');
    } else { st.presenting = false; st.mood = 'idle'; st.moodUntil = 0; setMood('wave', 1200); }
  }
};
let weather = null;
window.addEventListener('af:weather', e => {
  const w = e.detail; if (w === weather) return; const prev = weather; weather = w;
  st.shadesT = w === 'sun' ? 1 : 0; st.umbT = w === 'rain' ? 1 : 0;
  if (st.hidden) return;
  if (st.sleeping) { st.sleeping = false; clearInterval(zzTimer); }
  setTimeout(() => {
    if (w === 'sun') react(pick(LINES.sunOn), 'wink', 2400);
    else if (w === 'rain') { react(pick(LINES.rainOn), 'surprised', 2400); }
    else if (prev === 'sun') react(pick(LINES.sunOff), 'nod', 1800);
    else if (prev === 'rain') react(pick(LINES.rainOff), 'cheer', 1800);
  }, 350);
});
window.addEventListener('buddy:delivery', e => {
  if (st.hidden || st.tour) return;
  const r = e.detail.el.getBoundingClientRect();
  const tx = r.right + 10 + S.w < innerWidth ? r.right + 10 : r.left - S.w - 10;
  travelTo(tx, r.top + r.height / 2 - S.h / 2, { vehicle: reduceMotion ? null : 'cycle' }).then(() => {
    st.pointDir = (r.left + r.width / 2) >= (pos.x + S.w / 2) ? 1 : -1;
    react(pick(LINES.careers.delivery) + ' ' + e.detail.title + '.', 'cheer', 3000);
  });
});
window.addEventListener('buddy:jd', e => { react(pick(LINES.careers.jd), 'write', 2400); });
window.addEventListener('buddy:fit', e => {
  const d = e.detail; if (d.count < 0) return;
  if (!d.count) react(pick(LINES.careers.fitNone), 'think', 2600);
  else react(pick(LINES.careers.fitSome).replace('{n}', d.count).replace(/\{s\}/g, d.count > 1 ? 's' : '').replace('{best}', d.best), d.count > 1 ? 'cheer' : 'thumbs', 2800);
});
let tickedOnce = false;
window.addEventListener('af:step', e => {
  const li = e.detail.el; if (!li) return;
  li.parentNode.querySelectorAll('li').forEach(x => x.classList.remove('ticked'));
  setTimeout(() => li.classList.add('ticked'), 600);
  const how = document.getElementById('how'); const r = how && how.getBoundingClientRect();
  if (!r || r.bottom < 0 || r.top > innerHeight || st.hidden || st.presenting || st.busy) return;
  if (st.mood === 'idle') { setMood('write', 1200); emote(['✓'], 1, 'q'); }
  if (!tickedOnce) { tickedOnce = true; setTimeout(() => react("I'll tick each step off as we go.", 'write', 2400), 700); }
});
window.addEventListener('buddy:ad', () => react('Ooh, good pick!', 'point', 1800));
window.addEventListener('buddy:agentad', e => {
  if (st.hidden || st.dragging || bubbleSticky) return;
  const r = e.detail.el.getBoundingClientRect();
  st.pointDir = (r.left + r.width / 2) >= (pos.x + S.w / 2) ? 1 : -1;
  if (e.detail.presented) return;
  setTimeout(() => { if (!st.busy && !st.sleeping && st.mood === 'idle' && !bubble.classList.contains('show')) react(pick(LINES.agents[e.detail.name] || ['Meet our AI agents!']), 'point', 2800); }, 700);
});

const toldSection = new Set();
const secObs = new IntersectionObserver(es => es.forEach(en => {
  if (!en.isIntersecting || st.tour || st.hidden) return;
  const id = en.target.id; if (toldSection.has(id)) return; toldSection.add(id);
  setTimeout(() => { if (st.busy || st.dragging || bubbleSticky) return;
    const r = en.target.getBoundingClientRect(); const right = toldSection.size % 2 === 0;
    const tx = right ? innerWidth - S.w - 18 : 18; const ty = Math.max(90, Math.min(innerHeight - S.h - 10, r.top + 60));
    travelTo(tx, ty).then(() => { st.pointDir = right ? -1 : 1; react(pick(LINES.section[id] || [en.target.dataset.buddy]), 'point', 3600); });
  }, 900);
}), { threshold: 0.35 });
document.querySelectorAll('[data-buddy]').forEach(s => secObs.observe(s));

async function tour() {
  st.tour = true;
  const stops = ['#top', '#products', '#services', '#how', '#work', '#careers', '#about', '#contact'];
  for (const sel of stops) {
    if (st.hidden) break;
    goTo(sel); await new Promise(r => setTimeout(r, 850));
    const el = document.querySelector(sel); const r = el.getBoundingClientRect();
    const right = stops.indexOf(sel) % 2 === 1;
    await travelTo(right ? innerWidth - S.w - 18 : 18, Math.max(110, r.top + 70));
    st.pointDir = right ? -1 : 1;
    react(el.dataset.buddy || 'Welcome! We build, staff, scale and protect businesses.', 'point', 3200);
    await new Promise(r => setTimeout(r, 3400));
  }
  st.tour = false; setMood('dance', 2600);
  say("That's the tour! Want to talk to someone?", { actions: [{ label: 'Book a call', run: () => goTo('#contact') }, { label: 'Maybe later', run: () => {} }] });
}

const form = $('form'), err = $('err');
form.addEventListener('submit', e => {
  e.preventDefault();
  const em = form.email.value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) { err.textContent = 'Please add a valid email so we can reply.'; setMood('no', 1600); say(pick(LINES.error), { ms: 2600 }); form.email.focus(); return; }
  err.textContent = '';
  // TODO: connect to your backend, e.g. fetch('/api/contact', { method: 'POST', body: new FormData(form) })
  form.classList.add('sent'); setTimeout(() => form.classList.remove('sent'), 1000);
  form.querySelector('.send').textContent = 'Sent. Thank you!';
  st.spin = 1; setMood('dance', 3200); say("Message sent! We'll reply within one business day.", { ms: 3600 });
  confetti();
});
function confetti() {
  if (reduceMotion) return; const cols = ['#FFE066', '#FFC9DE', '#BDE7FF', '#C8F2D4', '#1747D1'];
  for (let i = 0; i < 36; i++) { const c = document.createElement('div'); c.className = 'confetti';
    c.style.left = (pos.x + S.w / 2) + 'px'; c.style.top = (pos.y + 20) + 'px'; c.style.background = cols[i % 5];
    c.style.setProperty('--dx', (Math.random() * 600 - 300) + 'px'); c.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
    c.style.animationDelay = (Math.random() * 0.2) + 's'; document.body.appendChild(c); setTimeout(() => c.remove(), 2000); }
}

let lastY = scrollY, lastYt = performance.now(), lastWhee = 0;
addEventListener('scroll', () => { const now = performance.now(); const v = Math.abs(scrollY - lastY) / Math.max(1, now - lastYt) * 1000; lastY = scrollY; lastYt = now; st.lastUser = now;
  if (v > 2600 && now - lastWhee > 9000 && !st.busy && !st.hidden) { lastWhee = now; setMood('surprised', 1200); say(pick(LINES.scroll), { ms: 1800 }); } }, { passive: true });
addEventListener('keydown', () => st.lastUser = performance.now());

function hideBuddy() { st.hidden = true; hideBubble(true); travelTo(innerWidth + 40, pos.y, { free: true, force: true, vehicle: reduceMotion ? null : 'car' }).then(() => { buddy.style.visibility = 'hidden'; dock.classList.add('show'); }); }
dock.addEventListener('click', () => { dock.classList.remove('show'); st.hidden = false; buddy.style.visibility = 'visible'; pos.x = innerWidth + 40; placeBuddy();
  travelTo(innerWidth - S.w - 24, innerHeight - S.h - 16, { vehicle: 'bike' }).then(() => react("I'm back! Click me any time.", 'wave', 2600)); });

let knocked = false;
function roam() {
  if (st.presenting || st.sleeping || st.hidden || st.busy || st.dragging || bubbleSticky || st.tour) return;
  const spots = small()
    ? [[innerWidth - S.w - 12, innerHeight - S.h - 12], [12, innerHeight - S.h - 12]]
    : [[innerWidth - S.w - 20, innerHeight - S.h - 16], [20, innerHeight - S.h - 16], [innerWidth - S.w - 20, 120], [20, innerHeight * 0.45], [innerWidth * 0.5 - S.w / 2, innerHeight - S.h - 10], [innerWidth - S.w - 20, innerHeight * 0.5]];
  const s = spots[Math.floor(Math.random() * spots.length)];
  travelTo(s[0], s[1]).then(() => { if (Math.random() < 0.4) react(pick(LINES.idle), pick(['wave', 'wink', 'thumbs', 'dance', 'nod']), 2800); });
}
setInterval(() => {
  const now = performance.now();
  if (st.hidden || reduceMotion || document.hidden) return;
  if (!knocked && now - st.lastUser > 45000 && !st.busy) { knocked = true; if (st.sleeping) { st.sleeping = false; clearInterval(zzTimer); }
    travelTo(innerWidth / 2 - S.w / 2, innerHeight / 2 - S.h / 2).then(() => { st.knock = 1; setMood('wave', 2400); say('Knock knock! Still there? I can give you a quick tour.', { actions: [{ label: 'Sure, show me', run: tour }, { label: 'No thanks', run: () => roam() }] }); });
    return; }
  if (now - st.lastUser < 45000) knocked = false;
  if (now - st.lastAct > st.nextRoam && !small()) { st.nextRoam = 15000 + Math.random() * 12000; roam(); }
}, 1000);

/* ---- sleeping, waking and other little reactions ---- */
let zzTimer = null;
function fallAsleep() {
  if (st.presenting || st.sleeping || st.hidden || st.busy || bubbleSticky || st.tour) return;
  setMood('yawn', 1400); say(pick(LINES.sleep), { ms: 2200 });
  setTimeout(() => { if (performance.now() - st.lastUser < 15000) return; st.sleeping = true; setMood('sleep', 1e9);
    clearInterval(zzTimer); zzTimer = setInterval(() => emote(['z', 'Z'], 2, 'zz'), 1500); }, 1500);
}
function wake() { if (!st.sleeping) return; st.sleeping = false; clearInterval(zzTimer); st.jump = 0.8; setMood('surprised', 1400); say(pick(LINES.wake), { ms: 2200 }); }
['pointermove', 'scroll', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { st.lastUser = performance.now(); if (st.sleeping) wake(); }, { passive: true }));
setInterval(() => { if (!reduceMotion && !st.sleeping && performance.now() - st.lastUser > (st.sleepAfter || 20000) && st.mood === 'idle' && !document.hidden) fallAsleep(); }, 2000);

// mouse shaking near Acky makes him dizzy
let shake = { n: 0, lastDx: 0, t: 0 }, lastDizzy = 0;
addEventListener('pointermove', e => {
  if (st.hidden || st.dragging || st.busy) return;
  const near = Math.hypot(e.clientX - (pos.x + S.w / 2), e.clientY - (pos.y + S.h / 2)) < 160; if (!near) { shake.n = 0; return; }
  const dx = e.movementX || 0; const now = performance.now();
  if (Math.sign(dx) !== Math.sign(shake.lastDx) && Math.abs(dx) > 6) { shake.n = now - shake.t < 400 ? shake.n + 1 : 1; shake.t = now; }
  shake.lastDx = dx;
  if (shake.n >= 6 && now - lastDizzy > 8000) { lastDizzy = now; shake.n = 0; st.spin = 1; react(pick(LINES.dizzy), 'dizzy', 2000); }
}, { passive: true });

// welcome back, copy, typing "acky", bottom of page, exit intent
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = performance.now(); else if (hiddenAt && performance.now() - hiddenAt > 4000 && !st.hidden) setTimeout(() => react(pick(LINES.back), 'wave', 2400), 400); });
document.addEventListener('copy', () => react(pick(LINES.copy), 'wink', 2200));
let typed = '';
addEventListener('keydown', e => { if (e.target.closest && e.target.closest('input,textarea,select')) return; typed = (typed + (e.key || '')).slice(-4).toLowerCase();
  if (typed === 'acky') { typed = ''; if (st.hidden) dock.click(); else { react('You called? Dance party!', 'dance', 3200); } } });
const foot = document.querySelector('footer'); let saidBottom = false;
if (foot) new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting && !saidBottom && !st.tour) { saidBottom = true; setTimeout(() => react(pick(LINES.bottom), 'dance', 3000), 600); } }), { threshold: 0.6 }).observe(foot);
let exitShown = false; const bornAt = performance.now();
document.addEventListener('mouseout', e => {
  if (exitShown || e.relatedTarget || e.clientY > 4 || performance.now() - bornAt < 15000 || st.hidden || st.tour) return;
  exitShown = true; setMood('wave', 2600);
  say('Leaving already? Drop us a quick message first, we reply within a day.', { actions: [{ label: 'Send a message', run: () => { goTo('#contact'); setTimeout(() => document.querySelector('#form input[name="name"]').focus({ preventScroll: true }), 700); } }, { label: 'Maybe later', run: () => react('No worries. See you soon!', 'wink') }] });
});

// form: greet by name, react while typing
const nameIn = document.querySelector('#form input[name="name"]');
if (nameIn) nameIn.addEventListener('change', () => { const n = nameIn.value.trim().split(' ')[0]; if (n) react(`Nice to meet you, ${n.slice(0, 20)}!`, 'love', 2400); });
const msgIn = document.querySelector('#form textarea'); let lastTypeLine = 0;
if (msgIn) msgIn.addEventListener('input', () => { const now = performance.now(); if (now - lastTypeLine > 6000) { lastTypeLine = now; react(pick(LINES.typing), 'nod', 1800); } });

// services menu: Acky gives a one-liner for the picked service
window.addEventListener('buddy:service', e => { if (e.detail && e.detail.line) react(e.detail.line, 'point', 2600); });

addEventListener('resize', () => { applySize(); pos.x = clampX(pos.x); pos.y = clampY(pos.y); placeBuddy(); });

/* ---------------- start ---------------- */
applySize();
useSvg(true);                                   // 2D right away; upgrade to 3D if possible
if (boot3D()) useSvg(false);
placeBuddy();
requestAnimationFrame(frame);
setTimeout(() => {
  pos.x = -S.w - 40; pos.y = innerHeight - S.h - 16; placeBuddy();
  travelTo(innerWidth - S.w - 24, innerHeight - S.h - 16, { vehicle: reduceMotion ? null : 'car' }).then(() => {
    setMood('wave', 2600);
    say(`${greeting()} I'm ${NAME}, the Acknowledger First pen.${st.period === 'night' ? ' Working late too?' : ''} Want a 30-second tour?`, { actions: [{ label: 'Show me around', run: tour }, { label: 'Maybe later', run: () => react('No problem. Click me any time!', 'thumbs') }] });
  });
}, 900);

})();
