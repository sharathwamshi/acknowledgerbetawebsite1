/* Acknowledger First — services: menu + stage
   Left: nine services grouped Build / People / Scale / Protect.
   Right: a looping stock clip, the pitch, three "what you get" points and a call to action.
   Auto-advances while visible; stops once a visitor picks a service.
   Small screens: the stage opens under the picked item (accordion).
   Clips: Mixkit Stock Video Free License (commercial use). Put your own files in
   assets/video/services/<key>.mp4 to override any clip. */
(function(){
  'use strict';

  var AUTO_MS = 7000;          // time on each service while auto-playing
  var MX = function(id){ return ['https://assets.mixkit.co/videos/'+id+'/'+id+'-720.mp4','https://assets.mixkit.co/videos/'+id+'/'+id+'-360.mp4']; };

  var GROUPS = { BUILD:'Build', PEOPLE:'People', SCALE:'Scale', PROTECT:'Protect' };

  var SERVICES = [
    { key:'software', g:'BUILD', t:'Software development',
      lead:'Product engineering for web, mobile and AI, from the first sprint to production support. One accountable team, weekly demos and code you own.',
      pts:['Web, mobile and AI applications on modern, maintainable stacks','Weekly demos and a shared backlog, so progress is always visible','QA, DevOps and post-launch support under the same roof'],
      best:'New products · Rebuilds · AI features', need:'Software or AI product',
      acky:'Software? I write code too. Well… mostly ink.', clip:MX(41654) },
    { key:'hrtech', g:'BUILD', t:'HR-tech products',
      lead:'Hiring and training software we run ourselves: Code2Hire.ai for AI-led interviews, a Campus Screening App and a Training AI App. Deploy as-is or tailor it to your workflow.',
      pts:['Code2Hire.ai with its AI agents Hira, Isha and Disha','White-label, or connect to your ATS and HRMS','Set-up, admin training and ongoing support included'],
      best:'Talent teams · Campuses · Training academies', need:'Software or AI product',
      acky:'These are our own products. I\'m biased, but they\'re good.', clip:MX(4835) },
    { key:'assess', g:'BUILD', t:'Tests & assessments',
      lead:'Role-specific tests that measure what the job actually needs, whether coding, aptitude, domain or communication, with proctoring and explainable scores.',
      pts:['Question banks built for the role, not generic quizzes','Webcam and browser proctoring for remote drives','Scorecards a hiring manager can read in a minute'],
      best:'Bulk hiring · Campus drives · Upskilling', need:'Hiring / staffing',
      acky:'Fair tests, clear scores. No trick questions, promise.', clip:MX(1728) },
    { key:'marketing', g:'BUILD', t:'Digital marketing',
      lead:'Campaigns, content and paid media that launch products and build an employer brand people want to join.',
      pts:['Performance campaigns across search, social and LinkedIn','Employer-branding content for hiring drives','Monthly reports tied to leads and applications, not vanity metrics'],
      best:'Product launches · Employer brand · Lead generation', need:'Software or AI product',
      acky:'Marketing! I\'m practically a brand mascot already.', clip:MX(41278) },
    { key:'recruit', g:'PEOPLE', t:'IT recruitment & staffing',
      lead:'Permanent, contract and contract-to-hire tech talent. AI screens the pipeline quickly; experienced recruiters make every shortlist call.',
      pts:['Niche and senior roles across development, data, cloud and security','AI-assisted screening with recruiter-reviewed shortlists','Contract staffing with payroll and compliance handled'],
      best:'Hard-to-fill roles · Team scale-ups · Contract needs', need:'Hiring / staffing',
      acky:'AI sorts, people decide. That\'s our rule.', clip:MX(4844) },
    { key:'deploy', g:'PEOPLE', t:'Workforce deployment',
      lead:'Bulk, campus and walk-in hiring drives run end to end: sourcing, assessment, offers and day-one onboarding.',
      pts:['Campus and walk-in drives planned and staffed on the ground','Hire | Train | Deploy: people are trained before day one','A live view of every stage of the drive'],
      best:'Volume hiring · New centres · Seasonal ramps', need:'Hiring / staffing',
      acky:'Hire, train, deploy. Try saying it three times fast.', clip:MX(918) },
    { key:'gcc', g:'SCALE', t:'GCC support',
      lead:'Set up and run your Global Capability Centre in India, covering entity, workspace, hiring and operations, with one partner from day one.',
      pts:['Location, entity and compliance advisory','Leadership and core-team hiring','Build-operate-transfer when you are ready to own it'],
      best:'Global companies entering India', need:'GCC or finance operations',
      acky:'Opening a centre in India? Bengaluru says hello.',
      clip:['https://assets.mixkit.co/active_storage/video_items/100328/1722991554/100328-video-720.mp4'].concat(MX(100328)) },
    { key:'finance', g:'SCALE', t:'Accounting & finance at scale',
      lead:'Finance operations that keep pace with growth: bookkeeping, reconciliations, month-end close and payroll, delivered by trained teams.',
      pts:['Bookkeeping and reconciliations on your accounting system','Month-end close and management reporting','Payroll processing with statutory compliance'],
      best:'Growing companies · Shared-service centres', need:'GCC or finance operations',
      acky:'Numbers that add up. Every single month.', clip:MX(18302) },
    { key:'cyber', g:'PROTECT', t:'Cybersecurity',
      lead:'Practical security for growing teams: find the gaps, fix what matters most and stay compliant.',
      pts:['Vulnerability assessments and penetration testing','Monitoring and incident-response support','Readiness for ISO 27001, SOC 2 and data-protection rules'],
      best:'Scale-ups · Regulated industries · Audits', need:'Cybersecurity',
      acky:'Security check! Don\'t worry, my cap stays on.', clip:MX(50734) }
  ];

  var ui = document.getElementById('svcUI'); if (!ui) return;
  var menu = document.getElementById('svcMenu'), stage = document.getElementById('svcStage');
  var media = document.getElementById('stMedia'), vid = document.getElementById('stVideo');
  var $ = function(id){ return document.getElementById(id); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var mobile = matchMedia('(max-width: 900px)');
  var cur = -1, auto = !reduce, timer = null, visible = false, hovering = false, token = 0;

  ui.style.setProperty('--auto-ms', AUTO_MS + 'ms');

  /* ---- menu ---- */
  var items = [], lastG = '';
  SERVICES.forEach(function(s, i){
    if (s.g !== lastG) { var h = document.createElement('p'); h.className = 'svc-grp'; h.textContent = GROUPS[s.g]; menu.appendChild(h); lastG = s.g; }
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'svc-item'; b.id = 'svc-tab-' + s.key;
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false'); b.setAttribute('aria-controls', 'svcStage');
    b.dataset.g = s.g;
    b.innerHTML = '<span class="si-ico" aria-hidden="true"><img src="assets/img/sections/icon-' + s.g.toLowerCase() + '.svg" alt=""></span>' +
      '<span class="si-num" aria-hidden="true">' + ('0' + (i + 1)).slice(-2) + '</span>' +
      '<span class="si-t">' + s.t + '</span><span class="si-arr" aria-hidden="true">→</span><span class="si-bar" aria-hidden="true"></span>';
    b.addEventListener('click', function(){ pick(i, true); });
    b.addEventListener('keydown', function(e){
      var k = e.key, n = null;
      if (k === 'ArrowDown' || k === 'ArrowRight') n = (i + 1) % items.length;
      else if (k === 'ArrowUp' || k === 'ArrowLeft') n = (i - 1 + items.length) % items.length;
      else if (k === 'Home') n = 0; else if (k === 'End') n = items.length - 1;
      if (n !== null) { e.preventDefault(); pick(n, true); items[n].focus(); }
    });
    menu.appendChild(b); items.push(b);
  });

  /* ---- video ---- */
  function localSrc(s){ return 'assets/video/services/' + s.key + '.mp4'; }
  function playClip(s){
    var my = ++token;
    media.classList.remove('has-video');
    if (reduce || saveData) { vid.removeAttribute('src'); return; }
    var list = [localSrc(s)].concat(s.clip), i = 0;
    function tryNext(){
      if (my !== token) return;
      if (i >= list.length) { vid.removeAttribute('src'); return; }
      var src = list[i++], done = false;
      vid.onerror = function(){ if (done || my !== token) return; done = true; tryNext(); };
      vid.onloadeddata = function(){ if (done || my !== token) return; done = true; media.classList.add('has-video'); if (visible) vid.play().catch(function(){}); };
      vid.src = src; vid.load();
      setTimeout(function(){ if (!done && my === token && vid.readyState < 2) { done = true; tryNext(); } }, 9000);
    }
    tryNext();
  }

  /* ---- stage ---- */
  function render(s, i){
    $('stChip').textContent = GROUPS[s.g].toUpperCase() + ' · ' + ('0' + (i + 1)).slice(-2) + ' / ' + ('0' + SERVICES.length).slice(-2);
    $('stTitle').textContent = s.t;
    $('stLead').textContent = s.lead;
    $('stBest').innerHTML = '<b>Best for</b> ' + s.best;
    $('stIcon').src = 'assets/img/sections/icon-' + s.g.toLowerCase() + '.svg';
    var ul = $('stPoints'); ul.innerHTML = '';
    s.pts.forEach(function(p, k){ var li = document.createElement('li'); li.textContent = p; li.style.setProperty('--d', (120 + k * 90) + 'ms'); ul.appendChild(li); });
    stage.dataset.g = s.g;
    stage.setAttribute('aria-labelledby', 'svc-tab-' + s.key);
    $('stCta').dataset.need = s.need; $('stCta').dataset.svc = s.t;
  }

  function pick(i, byUser){
    if (byUser) { auto = false; clearTimeout(timer); ui.classList.add('manual'); }
    if (i === cur) { if (byUser && mobile.matches) { ui.classList.toggle('collapsed'); } return; }
    ui.classList.remove('collapsed');
    cur = i; var s = SERVICES[i];
    items.forEach(function(b, j){ b.setAttribute('aria-selected', j === i ? 'true' : 'false'); b.tabIndex = j === i ? 0 : -1; b.classList.remove('run'); });
    if (mobile.matches) items[i].after(stage); else if (stage.parentNode !== ui) ui.appendChild(stage);
    stage.classList.remove('swap'); void stage.offsetWidth; stage.classList.add('swap');
    render(s, i); playClip(s);
    if (byUser) window.dispatchEvent(new CustomEvent('buddy:service', { detail: { key: s.key, title: s.t, line: s.acky } }));
    schedule();
  }

  function schedule(){
    clearTimeout(timer);
    var b = items[cur]; if (!b) return;
    b.classList.remove('run');
    if (!auto || !visible || hovering) return;
    void b.offsetWidth; b.classList.add('run');
    timer = setTimeout(function(){ pick((cur + 1) % SERVICES.length, false); }, AUTO_MS);
  }

  ui.addEventListener('mouseenter', function(){ hovering = true; schedule(); });
  ui.addEventListener('mouseleave', function(){ hovering = false; schedule(); });
  ui.addEventListener('focusin', function(){ hovering = true; schedule(); });
  ui.addEventListener('focusout', function(e){ if (!ui.contains(e.relatedTarget)) { hovering = false; schedule(); } });

  new IntersectionObserver(function(es){ es.forEach(function(en){
    visible = en.isIntersecting;
    if (visible) { if (cur < 0) pick(0, false); else { if (media.classList.contains('has-video')) vid.play().catch(function(){}); schedule(); } }
    else { if (!vid.paused) vid.pause(); clearTimeout(timer); if (items[cur]) items[cur].classList.remove('run'); }
  }); }, { threshold: .25 }).observe(ui);

  // show the first service straight away (video starts once the section is on screen)
  render(SERVICES[0], 0); items[0].tabIndex = 0;
  items.slice(1).forEach(function(b){ b.tabIndex = -1; });

  mobile.addEventListener && mobile.addEventListener('change', function(){ if (cur < 0) return; if (mobile.matches) items[cur].after(stage); else ui.appendChild(stage); });

  // call to action: pre-select the matching need in the contact form
  $('stCta').addEventListener('click', function(){
    var sel = document.querySelector('#form select[name="need"]'), msg = document.querySelector('#form textarea[name="msg"]');
    if (sel) [].forEach.call(sel.options, function(o){ if (o.text === this.dataset.need) sel.value = o.value; }, this);
    if (msg && !msg.value.trim()) msg.value = 'I\'d like to talk about ' + this.dataset.svc + '.';
  });
})();
