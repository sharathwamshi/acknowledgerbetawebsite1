/* =====================================================================
   Section 3D scenes (drag to spin, auto-rotate, pause when off-screen)
   - Hero: globe with Bengaluru ↔ Kuala Lumpur, four service satellites
   - How AI fits in: process cube synced with the notepad steps
   Falls back to an image (data-fallback) when WebGL isn't available.
   ===================================================================== */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fallback(box) {
    box.classList.add('no3d');
    var src = box.getAttribute('data-fallback');
    if (src && !box.querySelector('img.fb')) { var im = new Image(); im.className = 'fb'; im.alt = box.getAttribute('aria-label') || ''; im.src = src; box.appendChild(im); }
  }

  /* generic draggable scene */
  function Scene(box, opts) {
    var T = window.THREE, self = this;
    var canvas = document.createElement('canvas'); box.insertBefore(canvas, box.firstChild);
    var ctx = null, attrs = { alpha: true, antialias: true, premultipliedAlpha: true };
    try { ctx = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs); } catch (e) {}
    if (!ctx) { canvas.remove(); fallback(box); return; }
    var renderer = new T.WebGLRenderer({ canvas: canvas, context: ctx, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping;
    var scene = new T.Scene();
    if (T.RoomEnvironment) { var pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(renderer), 0.04).texture; pm.dispose(); }
    var cam = new T.PerspectiveCamera(opts.fov || 35, 1, 0.1, 100); cam.position.set(0, 0, opts.dist || 7);
    var key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(4, 5, 6); scene.add(key);
    scene.add(new T.AmbientLight(0xffffff, 0.35));
    var pivot = new T.Group(); scene.add(pivot);

    this.T = T; this.scene = scene; this.pivot = pivot; this.cam = cam; this.box = box; this.renderer = renderer;
    this.target = null;                    // quaternion to ease toward (auto mode)
    var vel = { x: 0, y: 0 }, drag = null, lastDrag = 0, visible = false, raf = 0, t0 = performance.now();

    function resize() { var w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    resize(); addEventListener('resize', resize);

    var qx = new T.Quaternion(), qy = new T.Quaternion(), ax = new T.Vector3(1, 0, 0), ay = new T.Vector3(0, 1, 0);
    function spin(dx, dy) { qy.setFromAxisAngle(ay, dx); qx.setFromAxisAngle(ax, dy); pivot.quaternion.premultiply(qy).premultiply(qx); }

    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); box.classList.add('dragging'); self.target = null; if (opts.onGrab) opts.onGrab(); });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag) return; var dx = (e.clientX - drag.x) * 0.008, dy = (e.clientY - drag.y) * 0.008;
      drag = { x: e.clientX, y: e.clientY }; vel.x = dx; vel.y = dy; spin(dx, dy); lastDrag = performance.now(); });
    function up() { if (!drag) return; drag = null; box.classList.remove('dragging'); lastDrag = performance.now(); if (opts.onRelease) opts.onRelease(); }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); canvas.remove(); fallback(box); });

    function loop() {
      raf = requestAnimationFrame(loop);
      var now = performance.now(), t = (now - t0) / 1000;
      if (!drag) {
        if (Math.abs(vel.x) + Math.abs(vel.y) > 0.0005) { spin(vel.x, vel.y); vel.x *= 0.94; vel.y *= 0.94; }
        else if (self.target) pivot.quaternion.slerp(self.target, 0.08);
        else if (!reduce && now - lastDrag > 1800 && opts.autoSpin) spin(opts.autoSpin, 0);
      }
      if (opts.update) opts.update(t, self);
      renderer.render(scene, cam);
    }
    new IntersectionObserver(function (es) { es.forEach(function (en) { visible = en.isIntersecting; cancelAnimationFrame(raf); if (visible) { resize(); loop(); } }); }, { threshold: 0.05 }).observe(box);
  }

  /* text sprite helper */
  function label(T, text, bg, fg, scale) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); x.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
    var w = Math.ceil(x.measureText(text).width) + 48; c.width = w; c.height = 76;
    x.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
    x.fillStyle = bg; x.beginPath(); if (x.roundRect) x.roundRect(0, 0, w, 76, 38); else x.rect(0, 0, w, 76); x.fill();
    x.fillStyle = fg; x.textBaseline = 'middle'; x.fillText(text, 24, 40);
    var tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    var s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    s.scale.set(w / 76 * (scale || 0.32), scale || 0.32, 1); return s;
  }
  function ll(T, lat, lon, r) { var a = lat * Math.PI / 180, o = lon * Math.PI / 180; return new T.Vector3(r * Math.cos(a) * Math.sin(o), r * Math.sin(a), r * Math.cos(a) * Math.cos(o)); }

  /* ---------------- Hero globe ---------------- */
  function heroGlobe(box) {
    var T = window.THREE, R = 1.35, sats = [];
    var S = new Scene(box, { dist: 7.9, autoSpin: 0.0035, update: function (t) {
      sats.forEach(function (s, i) { var a = t * 0.45 + i * Math.PI / 2; s.position.set(Math.cos(a) * 1.95, 0.55 + Math.sin(a * 2) * 0.12, Math.sin(a) * 1.95); });
      pulse.forEach(function (p, i) { var k = (t * 0.8 + i * 0.5) % 1; p.scale.setScalar(0.4 + k * 1.6); p.material.opacity = 0.7 * (1 - k); });
      if (arcDot) { var k = (t * 0.35) % 1; arcDot.position.copy(curve.getPoint(k)); }
    } });
    if (!S.scene) return;
    var g = new T.Group(); S.pivot.add(g);
    g.add(new T.Mesh(new T.SphereGeometry(R, 64, 48), new T.MeshStandardMaterial({ color: 0x14306B, roughness: 0.45, metalness: 0.3, emissive: 0x0A1A3D, emissiveIntensity: 0.6 })));
    g.add(new T.Mesh(new T.SphereGeometry(R * 1.12, 48, 32), new T.MeshBasicMaterial({ color: 0x3D6BFF, transparent: true, opacity: 0.05, side: T.BackSide })));
    // dotted "land" pattern
    var pts = [], N = 2600;
    for (var i = 0; i < N; i++) {
      var y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      var x = Math.cos(th) * r, z = Math.sin(th) * r;
      var n = Math.sin(x * 3.1 + 1.3) + Math.sin(y * 4.2 - 0.6) * 0.9 + Math.cos(z * 3.6 + 0.4) + Math.sin((x + z) * 5.1) * 0.35;
      if (n > 0.55) pts.push(x * R * 1.005, y * R * 1.005, z * R * 1.005);
    }
    var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    g.add(new T.Points(pg, new T.PointsMaterial({ color: 0xCFE0FF, size: 0.05, sizeAttenuation: true })));
    // offices + arc
    var blr = ll(T, 12.97, 77.59, R), kl = ll(T, 3.14, 101.69, R), pulse = [];
    [[blr, 'Bengaluru'], [kl, 'Kuala Lumpur']].forEach(function (o) {
      var pin = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), new T.MeshStandardMaterial({ color: 0xFFE066, emissive: 0xFFC107, emissiveIntensity: 0.8 })); pin.position.copy(o[0]); g.add(pin);
      var ring = new T.Mesh(new T.RingGeometry(0.07, 0.1, 32), new T.MeshBasicMaterial({ color: 0xFFE066, transparent: true, side: T.DoubleSide }));
      ring.position.copy(o[0]).multiplyScalar(1.002); ring.lookAt(o[0].clone().multiplyScalar(2)); g.add(ring); pulse.push(ring);
      var lb = label(T, o[1], '#FFE066', '#0B1B33', 0.22); lb.position.copy(o[0]).multiplyScalar(1.22); lb.position.y += (o[1] === 'Bengaluru' ? 0.2 : -0.2); g.add(lb);
    });
    var mid = blr.clone().add(kl).multiplyScalar(0.5).normalize().multiplyScalar(R * 1.45);
    var curve = new T.QuadraticBezierCurve3(blr, mid, kl);
    g.add(new T.Mesh(new T.TubeGeometry(curve, 48, 0.012, 8, false), new T.MeshBasicMaterial({ color: 0xFFE066 })));
    var arcDot = new T.Mesh(new T.SphereGeometry(0.035, 12, 10), new T.MeshBasicMaterial({ color: 0xffffff })); g.add(arcDot);
    // orbit ring + service satellites
    var orbit = new T.Mesh(new T.TorusGeometry(1.95, 0.006, 8, 128), new T.MeshBasicMaterial({ color: 0x9DB5FF, transparent: true, opacity: 0.35 })); orbit.rotation.x = Math.PI / 2; orbit.position.y = 0.55; S.pivot.add(orbit);
    [['BUILD', '#BDE7FF'], ['PEOPLE', '#FFE066'], ['SCALE', '#C8F2D4'], ['PROTECT', '#FFC9DE']].forEach(function (d) {
      var s = new T.Group(); var b = new T.Mesh(new T.SphereGeometry(0.09, 16, 12), new T.MeshStandardMaterial({ color: new T.Color(d[1]), roughness: 0.4 })); s.add(b);
      var lb = label(T, d[0], d[1], '#0B1B33', 0.26); lb.position.y = 0.26; s.add(lb); S.pivot.add(s); sats.push(s);
    });
    // face India / South-East Asia first
    g.rotation.y = -88 * Math.PI / 180; g.rotation.x = 0.12;
    S.pivot.rotation.x = 0.18;
  }

  /* ---------------- How AI fits in: process cube ---------------- */
  function processCube(box) {
    var T = window.THREE;
    var items = [].slice.call(document.querySelectorAll('#how .hand-list li'));
    var step = 0, auto = true, timer = null;
    var S = new Scene(box, { dist: 6.2, fov: 32,
      onGrab: function () { auto = false; clearInterval(timer); },
      onRelease: function () { setTimeout(function () { auto = true; startAuto(); }, 2500); } });
    if (!S.scene) return;
    function face(n, title, sub, color) {
      var c = document.createElement('canvas'); c.width = c.height = 512; var x = c.getContext('2d');
      x.fillStyle = '#FFFEF6'; x.fillRect(0, 0, 512, 512);
      x.strokeStyle = '#CFE0F5'; x.lineWidth = 3; for (var y = 120; y < 512; y += 56) { x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); }
      x.strokeStyle = '#F2A3A3'; x.beginPath(); x.moveTo(70, 0); x.lineTo(70, 512); x.stroke();
      x.fillStyle = color; x.font = '700 150px Caveat, cursive'; x.textAlign = 'center'; x.fillText(n, 290, 210);
      x.fillStyle = '#1E3A8A'; x.font = '700 92px Caveat, cursive'; x.fillText(title, 290, 330);
      x.font = '600 52px Caveat, cursive'; x.fillStyle = '#475569'; x.fillText(sub, 290, 410);
      var tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
      return new T.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    }
    // box face order: +x, -x, +y, -y, +z, -z
    var mats = [face('2', 'Plan', 'scope & measures', '#C2410C'), face('4', 'Verify', 'weekly report', '#C2410C'), face('AI', 'legwork', 'agents do the work', '#1747D1'),
                face('✓', 'People', 'make the calls', '#16A34A'), face('1', 'Understand', 'AI drafts the brief', '#C2410C'), face('3', 'Deliver', 'agents + specialists', '#C2410C')];
    var cube = new T.Mesh(new T.BoxGeometry(2, 2, 2), mats); S.pivot.add(cube);
    var edges = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2.01, 2.01, 2.01)), new T.LineBasicMaterial({ color: 0x0B1B33 })); S.pivot.add(edges);
    // target orientation for each step (front face = that step)
    var E = function (x, y) { return new T.Quaternion().setFromEuler(new T.Euler(x, y, 0)); };
    var targets = [E(0.32, -0.45), E(0.32, -Math.PI / 2 - 0.45), E(0.32, -Math.PI - 0.45), E(0.32, Math.PI / 2 - 0.45)];
    function go(i) { step = i; S.target = targets[i]; items.forEach(function (li, j) { li.classList.toggle('hl', j === i); }); window.dispatchEvent(new CustomEvent('af:step', { detail: { i: i, el: items[i] } })); }
    function startAuto() { clearInterval(timer); if (reduce) return; timer = setInterval(function () { if (auto) go((step + 1) % 4); }, 3200); }
    items.forEach(function (li, i) { li.addEventListener('mouseenter', function () { auto = false; go(i); }); li.addEventListener('mouseleave', function () { auto = true; }); });
    S.pivot.quaternion.copy(targets[0]); go(0); startAuto();
  }

  function boot() {
    var hero = document.getElementById('heroGlobe'), how = document.getElementById('howCube');
    if (!window.THREE) { if (hero) fallback(hero); if (how) fallback(how); return; }
    try { if (hero) heroGlobe(hero); } catch (e) { console.warn('[3D] globe', e); fallback(hero); }
    try { if (how) processCube(how); } catch (e) { console.warn('[3D] cube', e); fallback(how); }
  }
  // wait for the brand fonts so labels and the cube use them
  var ready = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('800 44px "Plus Jakarta Sans"'), document.fonts.load('700 92px Caveat')]) : Promise.resolve();
  ready.then(boot, boot);
})();
