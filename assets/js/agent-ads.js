/* =====================================================================
   Code2Hire agent ads — Acky presents a small card next to himself:
   Hira (3D diamond), Isha (3D lantern), Disha (3D compass).
   Countdown, then he tucks it away. If Acky is hidden, busy or on a
   phone, the same card shows briefly in the bottom-left corner instead.
   ===================================================================== */
(function () {
  var SHOW_SECONDS = 8;    // how long the card stays
  var GAP_SECONDS  = 25;   // pause between cards
  var FIRST_DELAY  = 16;   // first card after page load

  var AGENTS = [
    { key: 'hira', name: 'Hira', obj: 'diamond', color: '#1747D1', meta: 'AI interviewer',
      line: 'Finds the diamond in every applicant pile.' },
    { key: 'isha', name: 'Isha', obj: 'lantern', color: '#B45309', meta: 'Live interview copilot',
      line: 'Lights the way through every live interview.' },
    { key: 'disha', name: 'Disha', obj: 'compass', color: '#0F766E', meta: 'Candidate guide',
      line: 'Points every candidate in the right direction.' }
  ];

  var el = document.getElementById('agentAd'); if (!el) return;
  var muted = false; try { muted = sessionStorage.getItem('c2hAdsHidden') === '1'; } catch (e) {}
  if (muted) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var arc = $('adArc'), C = 2 * Math.PI * 19; arc.style.strokeDasharray = C;
  var t1 = 0, t2 = 0, idx = 0, left = SHOW_SECONDS, tick = null, next = null, hovering = false, live = false, mode = 'corner', side = 'right', follow = 0, tries = 0;
  var buddy = document.getElementById('buddy');

  function fill(a) {
    el.style.setProperty('--c', a.color);
    $('adName').textContent = a.name; $('adMeta').textContent = a.meta; $('adLine').textContent = a.line;
    $('adCta').href = 'https://code2hire.ai/?utm_source=acknowledgerfirst&utm_medium=acky_presents&utm_campaign=' + a.key;
    $('adCta').textContent = 'Meet ' + a.name + ' at code2hire.ai →';
    $('adFallback').innerHTML = FALLBACK[a.obj];
  }
  function ackyFree() { return window.Acky && window.Acky.canPresent(); }
  function place() {
    if (mode !== 'acky') return;
    var r = buddy.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
    side = (r.left + r.width / 2) > innerWidth / 2 ? 'left' : 'right';
    var x = side === 'left' ? r.left + r.width * 0.25 - w : r.right - r.width * 0.25;
    var y = r.top + r.height * 0.28 - 40;
    x = Math.max(10, Math.min(innerWidth - w - 10, x)); y = Math.max(10, Math.min(innerHeight - h - 10, y));
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.classList.toggle('side-left', side === 'left'); el.classList.toggle('side-right', side === 'right');
  }
  function followLoop() { place(); follow = requestAnimationFrame(followLoop); }

  function show() {
    if (muted) return;
    if (document.hidden) { next = setTimeout(show, 4000); return; }
    // wait (briefly) for Acky to be free so he can present it himself
    if (!ackyFree() && tries < 4 && window.Acky && !window.Acky.away()) { tries++; next = setTimeout(show, 1500); return; }
    tries = 0;
    var a = AGENTS[idx % AGENTS.length];
    fill(a);
    mode = ackyFree() ? 'acky' : 'corner';
    el.hidden = false; live = true;
    el.className = 'acky-ad mode-' + mode + (has3D() ? '' : ' no3d');
    if (mode === 'acky') { place(); el.classList.add('in'); window.Acky.present(true, side, a.name); cancelAnimationFrame(follow); followLoop(); }
    else { el.style.left = ''; el.style.top = ''; el.classList.add('in'); }
    start3D(a.obj);
    left = SHOW_SECONDS; draw();
    // diary: cover opens → page writes itself → countdown
    clearTimeout(t1); clearTimeout(t2);
    t1 = setTimeout(function () { el.classList.add('open'); }, reduce ? 0 : 420);
    t2 = setTimeout(function () { el.classList.add('writing');
      clearInterval(tick); tick = setInterval(function () { if (hovering) return; left -= 0.1; draw(); if (left <= 0) close(); }, 100); }, reduce ? 0 : 1000);
    window.dispatchEvent(new CustomEvent('buddy:agentad', { detail: { name: a.name, el: el, presented: mode === 'acky' } }));
  }
  function draw() { var s = Math.max(0, left); $('adCount').textContent = Math.ceil(s); arc.style.strokeDashoffset = C * (1 - s / SHOW_SECONDS); }
  function close() {
    if (!live) return; live = false; clearInterval(tick); clearTimeout(t1); clearTimeout(t2);
    el.classList.remove('open'); el.classList.add('closing');                     // cover closes
    setTimeout(function () { el.classList.remove('in'); el.classList.add('out'); }, reduce ? 0 : 520);   // then tucked away
    setTimeout(function () { el.hidden = true; el.className = 'acky-ad'; stop3D(); cancelAnimationFrame(follow); if (mode === 'acky' && window.Acky) window.Acky.present(false); }, reduce ? 10 : 960);
    idx++; clearTimeout(next); if (!muted) next = setTimeout(show, GAP_SECONDS * 1000);
  }
  el.addEventListener('mouseenter', function () { hovering = true; });
  el.addEventListener('mouseleave', function () { hovering = false; });
  el.addEventListener('focusin', function () { hovering = true; });
  el.addEventListener('focusout', function () { hovering = false; });
  $('adClose').addEventListener('click', close);
  $('adMute').addEventListener('click', function () { muted = true; try { sessionStorage.setItem('c2hAdsHidden', '1'); } catch (e) {} close(); clearTimeout(next); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && live) close(); });
  window.addEventListener('acky:moved', function () { if (live && mode === 'acky') place(); });
  next = setTimeout(show, FIRST_DELAY * 1000);

  /* ================= 3D objects (Three.js, already on the page for Acky) ================= */
  var R = null, failed = false, raf = 0, active = null, t0 = 0;
  function has3D() { return !failed && !!window.THREE; }
  function init3D() {
    if (R || failed) return !!R;
    var T = window.THREE; if (!T) { failed = true; return false; }
    var canvas = $('adCanvas');
    var ctx = null, attrs = { alpha: true, antialias: true, premultipliedAlpha: true };
    try { ctx = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs); } catch (e) {}
    if (!ctx) { failed = true; return false; }
    try {
      var renderer = new T.WebGLRenderer({ canvas: canvas, context: ctx, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(92, 92, false);
      renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping;
      var scene = new T.Scene();
      if (T.RoomEnvironment) { var pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(renderer), 0.04).texture; pm.dispose(); }
      var cam = new T.PerspectiveCamera(32, 1, 0.1, 50); cam.position.set(0, 0.1, 6.4); cam.lookAt(0, 0, 0);
      var key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 5); scene.add(key);
      scene.add(new T.AmbientLight(0xffffff, 0.35));
      R = { T: T, renderer: renderer, scene: scene, cam: cam, objs: { diamond: makeDiamond(T), lantern: makeLantern(T), compass: makeCompass(T) } };
      Object.keys(R.objs).forEach(function (k) { R.objs[k].group.visible = false; scene.add(R.objs[k].group); });
      canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); failed = true; el.classList.add('no3d'); cancelAnimationFrame(raf); });
      return true;
    } catch (e) { console.warn('[agent ads] 3D unavailable, using drawings.', e); failed = true; return false; }
  }
  function start3D(name) {
    if (!init3D()) { el.classList.add('no3d'); return; }
    Object.keys(R.objs).forEach(function (k) { R.objs[k].group.visible = k === name; });
    active = R.objs[name]; t0 = performance.now(); cancelAnimationFrame(raf); loop();
  }
  function stop3D() { cancelAnimationFrame(raf); active = null; }
  function loop() {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    var t = (performance.now() - t0) / 1000;
    // pop in with a little overshoot, then idle animation
    var s = Math.min(1, t / 0.7); var pop = s < 1 ? 1 - Math.pow(1 - s, 3) * Math.cos(s * 7) : 1;
    active.group.scale.setScalar(Math.max(0.001, pop));
    active.update(t);
    R.renderer.render(R.scene, R.cam);
  }

  // Hira — brilliant-cut diamond
  function makeDiamond(T) {
    var g = new T.Group();
    var pts = [[0, -1.0], [0.92, 0.12], [0.98, 0.2], [0.62, 0.52], [0, 0.52]].map(function (p) { return new T.Vector2(p[0], p[1]); });
    var geo = new T.LatheGeometry(pts, 10);
    var mat = new T.MeshPhysicalMaterial({ color: 0xCFE6FF, metalness: 0.05, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0, flatShading: true, envMapIntensity: 2.6, iridescence: 0.6, iridescenceIOR: 1.6, transparent: true, opacity: 0.92 });
    var gem = new T.Mesh(geo, mat); g.add(gem);
    var edges = new T.LineSegments(new T.EdgesGeometry(geo, 1), new T.LineBasicMaterial({ color: 0x9CC8FF, transparent: true, opacity: 0.55 })); g.add(edges);
    g.rotation.x = 0.25;
    return { group: g, update: function (t) { g.rotation.y = t * 0.9; g.position.y = Math.sin(t * 2) * 0.08; mat.iridescenceThicknessRange = [100, 400 + Math.sin(t * 2) * 200]; } };
  }
  // Isha — glowing lantern
  function makeLantern(T) {
    var g = new T.Group();
    var metal = new T.MeshStandardMaterial({ color: 0x2B2F36, metalness: 0.9, roughness: 0.35 });
    var brass = new T.MeshStandardMaterial({ color: 0xC9A227, metalness: 1, roughness: 0.3 });
    var base = new T.Mesh(new T.CylinderGeometry(0.62, 0.7, 0.18, 24), metal); base.position.y = -0.8; g.add(base);
    var roof = new T.Mesh(new T.ConeGeometry(0.72, 0.5, 24), metal); roof.position.y = 0.82; g.add(roof);
    var rim = new T.Mesh(new T.CylinderGeometry(0.66, 0.66, 0.08, 24), brass); rim.position.y = 0.55; g.add(rim);
    for (var i = 0; i < 4; i++) { var post = new T.Mesh(new T.BoxGeometry(0.06, 1.3, 0.06), metal); var a = i * Math.PI / 2 + Math.PI / 4; post.position.set(Math.cos(a) * 0.55, -0.1, Math.sin(a) * 0.55); g.add(post); }
    var glass = new T.Mesh(new T.CylinderGeometry(0.52, 0.52, 1.25, 24, 1, true), new T.MeshStandardMaterial({ color: 0xFFE2A8, emissive: 0xFFB347, emissiveIntensity: 0.55, transparent: true, opacity: 0.38, side: T.DoubleSide })); glass.position.y = -0.1; g.add(glass);
    var flameMat = new T.MeshStandardMaterial({ color: 0xFFF1C1, emissive: 0xFFA53D, emissiveIntensity: 2.2 });
    var flame = new T.Mesh(new T.SphereGeometry(0.16, 16, 12), flameMat); flame.scale.set(1, 1.7, 1); flame.position.y = -0.1; g.add(flame);
    var wick = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.18, 8), metal); wick.position.y = -0.38; g.add(wick);
    var handle = new T.Mesh(new T.TorusGeometry(0.32, 0.04, 8, 24, Math.PI), brass); handle.position.y = 1.08; g.add(handle);
    var light = new T.PointLight(0xFFB347, 3, 6, 2); light.position.y = -0.1; g.add(light);
    g.position.y = -0.05;
    return { group: g, update: function (t) {
      var fl = 1 + Math.sin(t * 17) * 0.06 + Math.sin(t * 29) * 0.04;
      flame.scale.set(fl, 1.7 * fl, fl); flameMat.emissiveIntensity = 1.9 + Math.sin(t * 23) * 0.4; light.intensity = 2.6 + Math.sin(t * 19) * 0.6;
      g.rotation.z = Math.sin(t * 1.6) * 0.12; g.rotation.y = t * 0.5; } };
  }
  // Disha — brass compass with a settling needle
  function makeCompass(T) {
    var g = new T.Group(); var face = new T.Group(); g.add(face);
    var brass = new T.MeshStandardMaterial({ color: 0xC9A227, metalness: 1, roughness: 0.28 });
    var body = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, 0.24, 48), brass); face.add(body);
    var ring = new T.Mesh(new T.TorusGeometry(1.0, 0.07, 12, 48), brass); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; face.add(ring);
    var loop = new T.Mesh(new T.TorusGeometry(0.16, 0.05, 8, 20), brass); loop.position.set(0, 0, -1.12); loop.rotation.y = Math.PI / 2; face.add(loop);
    // dial texture
    var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d');
    x.fillStyle = '#FBF6E9'; x.beginPath(); x.arc(256, 256, 256, 0, Math.PI * 2); x.fill();
    x.strokeStyle = '#1E3A8A'; x.lineWidth = 4; x.beginPath(); x.arc(256, 256, 228, 0, Math.PI * 2); x.stroke();
    for (var i = 0; i < 72; i++) { var a = i / 72 * Math.PI * 2, l = i % 9 === 0 ? 30 : 14; x.lineWidth = i % 9 === 0 ? 4 : 2;
      x.beginPath(); x.moveTo(256 + Math.sin(a) * 226, 256 - Math.cos(a) * 226); x.lineTo(256 + Math.sin(a) * (226 - l), 256 - Math.cos(a) * (226 - l)); x.stroke(); }
    x.fillStyle = '#1E3A8A'; x.font = '700 64px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(function (d) { var a = d[1] * Math.PI / 180; x.fillStyle = d[0] === 'N' ? '#C2410C' : '#1E3A8A'; x.fillText(d[0], 256 + Math.sin(a) * 150, 256 - Math.cos(a) * 150); });
    var tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    var dial = new T.Mesh(new T.CircleGeometry(0.88, 48), new T.MeshStandardMaterial({ map: tex, roughness: 0.6 })); dial.rotation.x = -Math.PI / 2; dial.position.y = 0.125; face.add(dial);
    var needle = new T.Group(); needle.position.y = 0.17; face.add(needle);
    var north = new T.Mesh(new T.ConeGeometry(0.09, 0.72, 4), new T.MeshStandardMaterial({ color: 0xDC2626, metalness: 0.3, roughness: 0.3 })); north.rotation.x = -Math.PI / 2; north.position.z = -0.36; north.scale.y = 1; needle.add(north);
    var south = new T.Mesh(new T.ConeGeometry(0.09, 0.72, 4), new T.MeshStandardMaterial({ color: 0xE5E7EB, metalness: 0.3, roughness: 0.3 })); south.rotation.x = Math.PI / 2; south.position.z = 0.36; needle.add(south);
    var pin = new T.Mesh(new T.SphereGeometry(0.07, 12, 10), brass); pin.position.y = 0.02; needle.add(pin);
    var glass = new T.Mesh(new T.CircleGeometry(0.9, 48), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, roughness: 0, metalness: 0.2 })); glass.rotation.x = -Math.PI / 2; glass.position.y = 0.2; face.add(glass);
    face.rotation.x = 1.05; g.position.y = -0.05;
    return { group: g, update: function (t) {
      // needle swings wildly, then settles to north with a little wobble
      needle.rotation.y = Math.sin(t * 6) * 2.4 * Math.exp(-t * 0.9) + Math.sin(t * 2.3) * 0.06;
      face.rotation.z = Math.sin(t * 1.2) * 0.18; g.position.y = -0.05 + Math.sin(t * 1.8) * 0.05; } };
  }

  /* drawings used when WebGL isn't available */
  var FALLBACK = {
    diamond: '<svg width="60" height="60" viewBox="0 0 100 100" style="animation:fbSpin 3s ease-in-out infinite"><polygon points="20,35 35,18 65,18 80,35 50,88" fill="#DCEEFF" stroke="#4E86D9" stroke-width="2"/><polyline points="20,35 80,35" fill="none" stroke="#4E86D9" stroke-width="1.6"/><polyline points="35,18 42,35 50,18 58,35 65,18" fill="none" stroke="#4E86D9" stroke-width="1.4"/><polyline points="42,35 50,88 58,35" fill="none" stroke="#4E86D9" stroke-width="1.4"/><polygon points="35,18 42,35 20,35" fill="#fff" opacity=".7"/></svg>',
    lantern: '<svg width="56" height="64" viewBox="0 0 100 120"><defs><radialGradient id="lg"><stop offset="0" stop-color="#FFE7A8"/><stop offset="1" stop-color="#FFB347" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="66" r="44" fill="url(#lg)" style="animation:fbGlow 1.2s ease-in-out infinite"/><path d="M38 10a12 12 0 0 1 24 0" fill="none" stroke="#C9A227" stroke-width="4"/><polygon points="30,26 70,26 62,14 38,14" fill="#2B2F36"/><rect x="32" y="28" width="36" height="64" rx="4" fill="#FFE9B8" stroke="#2B2F36" stroke-width="4"/><ellipse cx="50" cy="62" rx="7" ry="13" fill="#FFA53D" style="animation:fbGlow .5s ease-in-out infinite"/><rect x="28" y="92" width="44" height="8" rx="2" fill="#2B2F36"/></svg>',
    compass: '<svg width="60" height="60" viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="#C9A227"/><circle cx="50" cy="50" r="37" fill="#FBF6E9" stroke="#1E3A8A" stroke-width="2"/><text x="50" y="24" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="11" fill="#C2410C">N</text><text x="50" y="84" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="11" fill="#1E3A8A">S</text><text x="80" y="54" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="11" fill="#1E3A8A">E</text><text x="20" y="54" text-anchor="middle" font-family="Georgia" font-weight="700" font-size="11" fill="#1E3A8A">W</text><g style="transform-origin:50px 50px;animation:fbNeedle 3s ease-out infinite"><polygon points="50,20 55,50 45,50" fill="#DC2626"/><polygon points="50,80 55,50 45,50" fill="#CBD5E1"/></g><circle cx="50" cy="50" r="3.5" fill="#C9A227"/></svg>'
  };
  var st = document.createElement('style');
  st.textContent = '@keyframes fbSpin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.55)}}@keyframes fbGlow{0%,100%{opacity:.85}50%{opacity:1;transform:scale(1.03)}}@keyframes fbNeedle{0%{transform:rotate(120deg)}25%{transform:rotate(-60deg)}45%{transform:rotate(30deg)}65%{transform:rotate(-10deg)}100%{transform:rotate(0)}}';
  document.head.appendChild(st);
})();
