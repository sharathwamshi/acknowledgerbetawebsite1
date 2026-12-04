/* Acknowledger First — page interactions: header, menu, reveal, product billboard, logo lanes */
(function(){
  document.getElementById('yr').textContent = new Date().getFullYear();
  var hdr = document.getElementById('hdr');
  addEventListener('scroll', function(){ hdr.classList.toggle('scrolled', scrollY > 8); }, {passive:true});

  // mobile menu
  var nav = document.getElementById('nav'), mb = document.getElementById('menuBtn');
  mb.addEventListener('click', function(){ var o = nav.classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
  nav.addEventListener('click', function(e){ if(e.target.tagName==='A'){ nav.classList.remove('open'); mb.setAttribute('aria-expanded','false'); } });

  // active nav link
  var links = [].slice.call(nav.querySelectorAll('a'));
  var spy = new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting){ links.forEach(function(a){ a.classList.toggle('active', a.getAttribute('href')==='#'+en.target.id); }); } }); }, {rootMargin:'-45% 0px -50% 0px'});
  ['services','products','work','about','contact'].forEach(function(id){ var s=document.getElementById(id); if(s) spy.observe(s); });

  // reveal
  var rv = new IntersectionObserver(function(es){ es.forEach(function(en){ if(en.isIntersecting){ en.target.classList.add('in'); rv.unobserve(en.target); } }); }, {threshold:.12});
  document.querySelectorAll('.rv').forEach(function(el){ rv.observe(el); });

  // pillars expand
  document.querySelectorAll('.pillar').forEach(function(p){ p.addEventListener('click', function(){ p.setAttribute('aria-expanded', p.getAttribute('aria-expanded')!=='true'); }); });

  // services: see services.js (menu + stage)

  // ad billboard
  var AD_MS = 5000;
  var bb = document.getElementById('billboard'), ads=[].slice.call(bb.querySelectorAll('.ad')), dots=document.getElementById('dots'), cur=0, timer=null, paused=false;
  bb.style.setProperty('--ad-ms', AD_MS+'ms');
  ads.forEach(function(a,i){ var d=document.createElement('button'); d.setAttribute('role','tab'); d.setAttribute('aria-label','Show product '+(i+1)); d.addEventListener('click',function(){ show(i); restart(); window.dispatchEvent(new CustomEvent('buddy:ad',{detail:i})); }); dots.appendChild(d); });
  function show(i){ cur=(i+ads.length)%ads.length; ads.forEach(function(a,j){ a.classList.toggle('on', j===cur); a.classList.toggle('prev', j!==cur && j===(cur-1+ads.length)%ads.length); var bar=a.querySelector('.bar-p'); if(j===cur){ bar.style.animation='none'; void bar.offsetWidth; bar.style.animation=''; } a.setAttribute('aria-hidden', j!==cur); }); [].forEach.call(dots.children,function(d,j){ d.setAttribute('aria-current', j===cur); }); }
  function restart(){ clearInterval(timer); timer=setInterval(function(){ if(!paused) show(cur+1); }, AD_MS); }
  bb.addEventListener('mouseenter',function(){ paused=true; }); bb.addEventListener('mouseleave',function(){ paused=false; });
  bb.addEventListener('focusin',function(){ paused=true; }); bb.addEventListener('focusout',function(){ paused=false; });
  show(0); restart();

  // duplicate logo lanes in JS for a seamless loop (keeps the HTML light)
  document.querySelectorAll('.lane .track').forEach(function(t){
    [].slice.call(t.children).forEach(function(c){ var d=c.cloneNode(true); d.setAttribute('aria-hidden','true'); d.removeAttribute('data-tip'); t.appendChild(d); });
  });

  // ---- live video backgrounds ----
  // Order tried: your own file in assets/video/ → Mixkit clip (720p → 360p). The hero picks a clip for the time of day.
  // Falls back to the photo/illustration if nothing loads. Skipped for "reduce motion" and data-saver users.
  var reduceBg = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  function bgPeriod(){ var p=document.documentElement.dataset.time||'day'; return p==='morning'?'day':p; }
  function videoList(v){
    if (v.dataset.byTime){ try{ var t=JSON.parse(v.dataset.byTime); return t[bgPeriod()]||t.day||[]; }catch(e){ return []; } }
    var list=[v.dataset.src]; try{ list=list.concat(JSON.parse(v.dataset.remote||'[]')); }catch(e){} return list;
  }
  function loadVideo(box, v, list, i){
    if (i>=list.length){ box.dataset.novideo='1'; return; }
    var done=false;
    function fail(){ if(done) return; done=true; loadVideo(box, v, list, i+1); }
    v.onerror=fail;
    v.onloadeddata=function(){ if(done) return; done=true; box.classList.add('has-video'); v.play().catch(function(){}); };
    v.src=list[i]; v.load();
    setTimeout(function(){ if(!done && v.readyState<2) fail(); }, 12000);   // slow or blocked: try the next source
  }
  var bgObs = new IntersectionObserver(function(es){ es.forEach(function(en){
    var box=en.target, v=box.querySelector('video');
    box.classList.toggle('off', !en.isIntersecting);
    if (!v || reduceBg || saveData) return;
    if (en.isIntersecting) {
      if (!v.getAttribute('src') && !box.dataset.novideo) loadVideo(box, v, videoList(v), 0);
      else if (box.classList.contains('has-video')) v.play().catch(function(){});
    } else if (!v.paused) v.pause();
  }); }, { rootMargin:'250px 0px' });
  document.querySelectorAll('.bg-live').forEach(function(b){ bgObs.observe(b); });
  // hero keeps one fixed morning background (no time-of-day swap)

  // ---- rain on the "How AI fits in" window ----
  document.querySelectorAll('canvas.fx-rain').forEach(function(cv){
    if (reduceBg) return;
    var box=cv.parentNode, ctx=cv.getContext('2d'), drops=[], beads=[], raf=0, on=false, W=0, H=0, dpr=Math.min(window.devicePixelRatio||1,1.5);
    function size(){ W=box.clientWidth; H=box.clientHeight; cv.width=W*dpr; cv.height=H*dpr; ctx.setTransform(dpr,0,0,dpr,0,0);
      drops=[]; for(var i=0;i<Math.round(W*H/9000);i++) drops.push({x:Math.random()*W,y:Math.random()*H,l:10+Math.random()*22,v:9+Math.random()*9,a:.15+Math.random()*.3});
      beads=[]; for(var j=0;j<Math.round(W*H/26000);j++) beads.push({x:Math.random()*W,y:Math.random()*H,r:1.5+Math.random()*3.5,v:Math.random()<.25?(.4+Math.random()*1.6):0}); }
    function draw(){
      raf=requestAnimationFrame(draw); ctx.clearRect(0,0,W,H);
      ctx.strokeStyle='rgba(200,215,255,1)'; ctx.lineCap='round';
      drops.forEach(function(d){ ctx.globalAlpha=d.a; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(d.x,d.y); ctx.lineTo(d.x-d.l*.18,d.y+d.l); ctx.stroke();
        d.y+=d.v; d.x-=d.v*.18; if(d.y>H){ d.y=-30; d.x=Math.random()*W*1.1; } });
      beads.forEach(function(b){ ctx.globalAlpha=.55; var g=ctx.createRadialGradient(b.x-b.r*.3,b.y-b.r*.3,0,b.x,b.y,b.r);
        g.addColorStop(0,'rgba(255,255,255,.95)'); g.addColorStop(1,'rgba(160,185,230,.15)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,Math.PI*2); ctx.fill();
        if(b.v){ b.y+=b.v; if(b.v>0 && b.y>H+10){ b.y=-10; b.x=Math.random()*W; } } });
      ctx.globalAlpha=1; }
    new IntersectionObserver(function(es){ es.forEach(function(en){ on=en.isIntersecting; cancelAnimationFrame(raf); if(on){ size(); draw(); } }); }).observe(box);
    addEventListener('resize', function(){ if(on) size(); });
  });

  // ---- weather in view (Acky reacts: sunglasses in the sun, umbrella in the rain) ----
  var lastWeather=null, wTick=false, bgs=[].slice.call(document.querySelectorAll('.bg-live'));
  function checkWeather(){
    wTick=false; var mid=innerHeight*0.55, w=null;
    bgs.forEach(function(b){ var r=b.getBoundingClientRect(); if(r.top<mid && r.bottom>mid){ var t=b.dataset.weather; w = t==='sun'?'sun':t==='rain'?'rain':null; } });
    if (w!==lastWeather){ lastWeather=w; window.dispatchEvent(new CustomEvent('af:weather',{detail:w})); }
  }
  addEventListener('scroll', function(){ if(!wTick){ wTick=true; requestAnimationFrame(checkWeather); } }, {passive:true});
  addEventListener('load', function(){ setTimeout(checkWeather, 2500); });

  // ---- local time of day: leadership lighting and Acky's routine (the hero stays on its morning look) ----
  // Preview any period with ?time=morning | day | evening | night
  function period(){
    var q=(location.search.match(/[?&]time=(morning|day|evening|night)/)||[])[1]; if(q) return q;
    var h=new Date().getHours(); return h>=5&&h<11?'morning':h>=11&&h<16?'day':h>=16&&h<19?'evening':'night';
  }
  var lastPeriod=null;
  function applyTime(){
    var p=period();
    ['.bg-about'].forEach(function(s){ var b=document.querySelector(s); if(!b) return;
      b.classList.remove('t-morning','t-day','t-evening','t-night'); b.classList.add('t-'+p);
      b.dataset.weather = (p==='morning'||p==='day') ? 'sun' : p; });
    document.documentElement.dataset.time=p;
    if(p!==lastPeriod){ lastPeriod=p; window.dispatchEvent(new CustomEvent('af:time',{detail:p})); lastWeather='__'; checkWeather(); }
  }
  applyTime(); setInterval(applyTime, 60000);

  // ---- depth: the hero scene follows the mouse a little ----
  if(!reduceBg){
    var hb=document.querySelector('.bg-hero'), hs=document.getElementById('top'), pr=false, mx=0, my=0;
    if(hb&&hs) hs.addEventListener('pointermove',function(e){ var r=hs.getBoundingClientRect(); mx=(e.clientX-r.left)/r.width*2-1; my=(e.clientY-r.top)/r.height*2-1;
      if(!pr){ pr=true; requestAnimationFrame(function(){ pr=false; hb.style.setProperty('--px',mx.toFixed(3)); hb.style.setProperty('--py',my.toFixed(3)); }); } });
  }
})();
