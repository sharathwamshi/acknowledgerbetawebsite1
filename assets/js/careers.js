/* =====================================================================
   Careers — A) job board wall  B) Acky's notepad JD preview  E) Find my fit
   Every role links to its full JD on Code2Hire.
   ===================================================================== */
(function () {
  var sec = document.getElementById('careers'); if (!sec) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var utm = function (url, medium) { var u = url || 'https://code2hire.ai/'; return u + (u.indexOf('?') < 0 ? '?' : '&') + 'utm_source=acknowledgerfirst&utm_medium=' + medium; };
  var TEAM = { BUILD: '#BDE7FF', PEOPLE: '#FFE066', SCALE: '#C8F2D4', PROTECT: '#FFC9DE' };
  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 13.5c2 1.5 4 3.6 5.6 6C11.5 13 15.8 7.4 21 3.5"/></svg>';
  var jobs = [], cur = 0, auto = null, userHold = 0, selected = {};

  function load(cb) {
    var feed = window.AF_JOBS_FEED, local = (window.AF_JOBS || []).slice();
    if (feed && /^https?:/.test(location.protocol)) {
      fetch(feed, { headers: { Accept: 'application/json' } }).then(function (r) { return r.json(); })
        .then(function (d) { cb(Array.isArray(d) && d.length ? d : local); }).catch(function () { cb(local); });
    } else cb(local);
  }

  /* ---------- A: the board ---------- */
  function card(j, i, dup) {
    var c = document.createElement('article');
    c.className = 'job' + (j.sample ? ' is-sample' : ''); c.dataset.idx = i;
    c.style.setProperty('--tab', TEAM[j.team] || '#FFE066'); c.style.setProperty('--r', ((i * 37) % 5 - 2) * 0.6 + 'deg');
    if (dup) c.setAttribute('aria-hidden', 'true'); else c.tabIndex = 0;
    c.innerHTML =
      '<div class="job-in">' +
        '<div class="job-face front"><i class="pin"></i>' + (j.sample ? '<span class="sample">SAMPLE</span>' : '') +
          '<span class="job-team">' + esc(j.team) + '</span><h3>' + esc(j.title) + '</h3>' +
          '<p class="job-meta">' + esc(j.location) + ' · ' + esc(j.type) + ' · ' + esc(j.experience) + '</p>' +
          '<div class="job-skills">' + (j.skills || []).slice(0, 3).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') + '</div>' +
          '<span class="job-stamp ' + (j.status === 'Interviewing' ? 'iv' : '') + '">' + esc(j.status || 'Hiring') + '</span></div>' +
        '<div class="job-face back"><i class="pin"></i><h4>' + esc(j.title) + '</h4><ul>' +
          (j.summary || []).slice(0, 3).map(function (s) { return '<li>' + TICK + esc(s) + '</li>'; }).join('') + '</ul>' +
          '<a class="job-jd" href="' + esc(utm(j.jdUrl, 'careers_card')) + '" target="_blank" rel="noopener"' + (dup ? ' tabindex="-1"' : '') + '>Read full JD on Code2Hire →</a>' +
          '<button type="button" class="job-preview"' + (dup ? ' tabindex="-1"' : '') + '>Preview with Acky</button></div>' +
      '</div>';
    c.querySelector('.job-preview').addEventListener('click', function (e) { e.stopPropagation(); show(i, true); $('#jdPad').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); });
    c.addEventListener('click', function (e) { if (e.target.closest('a,button')) return; if (matchMedia('(hover: none)').matches) c.classList.toggle('flip'); });
    c.addEventListener('keydown', function (e) { if (e.key === 'Enter') show(i, true); });
    c.dataset.tip = 'Hover to flip: ' + j.title; c.dataset.mood = 'point';
    if (dup) c.removeAttribute('data-tip');
    return c;
  }
  function buildBoard() {
    var lanes = sec.querySelectorAll('.board-lane .track'); var half = Math.ceil(jobs.length / 2);
    [jobs.slice(0, half), jobs.slice(half)].forEach(function (list, li) {
      var t = lanes[li]; t.innerHTML = ''; if (!list.length) list = jobs;
      var base = li === 0 ? 0 : half; var reps = Math.max(2, Math.ceil(8 / list.length));
      for (var r = 0; r < reps; r++) list.forEach(function (j, k) { var idx = jobs.indexOf(j); t.appendChild(card(j, idx < 0 ? base + k : idx, r > 0)); });
      t.style.setProperty('--dur', (list.length * reps * 7) + 's');
    });
  }

  /* ---------- B: Acky's notepad ---------- */
  var pad = $('#jdPad');
  function show(i, byUser) {
    if (!jobs.length) return; i = (i + jobs.length) % jobs.length;
    if (byUser) { userHold = performance.now(); stopAuto(); setTimeout(startAuto, 25000); }
    var j = jobs[i], first = !pad.dataset.ready;
    function write() {
      cur = i; pad.dataset.ready = '1';
      $('#padTitle').textContent = j.title;
      $('#padMeta').textContent = j.location + ' · ' + j.type + ' · ' + j.experience;
      $('#padList').innerHTML = (j.summary || []).slice(0, 3).map(function (s, k) { return '<li class="w" style="--i:' + (3 + k) + '">' + TICK + '<span>' + esc(s) + '</span></li>'; }).join('');
      $('#padSkills').textContent = 'Skills: ' + (j.skills || []).join(' · ');
      $('#padApply').href = utm(j.jdUrl, 'careers_notepad');
      $('#padCount').textContent = 'Role ' + (i + 1) + ' of ' + jobs.length;
      pad.classList.toggle('is-sample', !!j.sample);
      pad.classList.remove('writing', 'tearing'); void pad.offsetWidth; pad.classList.add('writing');
      sec.querySelectorAll('.job').forEach(function (c) { c.classList.toggle('is-current', +c.dataset.idx === i); });
      if (byUser) window.dispatchEvent(new CustomEvent('buddy:jd', { detail: { title: j.title } }));
    }
    if (first || reduce) write(); else { pad.classList.add('tearing'); setTimeout(write, 520); }
  }
  function startAuto() { stopAuto(); if (reduce) return; auto = setInterval(function () { if (performance.now() - userHold > 25000 && !Object.keys(selected).length) show(cur + 1); }, 11000); }
  function stopAuto() { clearInterval(auto); }
  $('#padPrev').addEventListener('click', function () { show(cur - 1, true); });
  $('#padNext').addEventListener('click', function () { show(cur + 1, true); });

  /* ---------- E: find my fit ---------- */
  function buildFit() {
    var count = {}; jobs.forEach(function (j) { (j.skills || []).forEach(function (s) { count[s] = (count[s] || 0) + 1; }); });
    var skills = Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b); }).slice(0, 12);
    var box = $('#fitChips'); box.innerHTML = '';
    var cols = ['n-y', 'n-p', 'n-b', 'n-g'];
    skills.forEach(function (s, k) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fit-chip ' + cols[k % 4]; b.textContent = s;
      b.style.setProperty('--r', ((k * 53) % 7 - 3) * 0.7 + 'deg'); b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { var on = !selected[s]; if (on) selected[s] = 1; else delete selected[s]; b.setAttribute('aria-pressed', on); match(); });
      box.appendChild(b);
    });
  }
  function match() {
    var keys = Object.keys(selected), res = $('#fitResult'), board = sec.querySelector('.board');
    if (!keys.length) { res.textContent = 'Tap the skills you have, and Acky will find matching roles.'; board.classList.remove('filtering'); sec.querySelectorAll('.job').forEach(function (c) { c.classList.remove('match'); }); window.dispatchEvent(new CustomEvent('buddy:fit', { detail: { count: -1 } })); return; }
    var scored = jobs.map(function (j, i) { var n = (j.skills || []).filter(function (s) { return selected[s]; }).length; return { i: i, n: n }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; });
    var set = {}; scored.forEach(function (x) { set[x.i] = 1; });
    board.classList.toggle('filtering', true);
    sec.querySelectorAll('.job').forEach(function (c) { c.classList.toggle('match', !!set[c.dataset.idx]); });
    if (scored.length) {
      res.innerHTML = '<b>' + scored.length + ' role' + (scored.length > 1 ? 's' : '') + ' match:</b> ' + scored.map(function (x) { return esc(jobs[x.i].title); }).join(', ');
      show(scored[0].i, true);
    } else res.innerHTML = 'No exact match right now. <a href="#contact">Send your resume</a> and we\'ll reach out when one opens.';
    window.dispatchEvent(new CustomEvent('buddy:fit', { detail: { count: scored.length, best: scored.length ? jobs[scored[0].i].title : '' } }));
  }

  /* ---------- Acky delivers the newest role when the board appears ---------- */
  var delivered = false;
  new IntersectionObserver(function (es) { es.forEach(function (en) {
    if (!en.isIntersecting || delivered) return; delivered = true;
    var k = jobs.findIndex ? jobs.findIndex(function (j) { return j.isNew; }) : -1; if (k < 0) k = 0;
    var c = sec.querySelector('.job[data-idx="' + k + '"]:not([aria-hidden])'); if (!c) return;
    c.classList.add('pinning'); setTimeout(function () { c.classList.remove('pinning'); }, 2400);
    window.dispatchEvent(new CustomEvent('buddy:delivery', { detail: { title: jobs[k].title, el: c } }));
  }); }, { threshold: 0.35 }).observe(sec.querySelector('.board'));

  load(function (list) {
    jobs = list.filter(function (j) { return j && j.title; });
    if (jobs.some(function (j) { return j.sample; })) console.info('[careers] Showing SAMPLE roles. Replace them in assets/data/jobs.js or set AF_JOBS_FEED.');
    $('#jobCount').textContent = jobs.length;
    buildBoard(); buildFit(); match(); show(0); startAuto();
  });
})();
