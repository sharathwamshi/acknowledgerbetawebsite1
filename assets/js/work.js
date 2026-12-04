/* Acknowledger First — Recent work cards
   Real footage (Mixkit Free License) + the real local time of the city + a running workflow feed.
   Override a clip by adding assets/video/work/<name>.mp4. Edit feed steps in the data-feed attribute. */
(function(){
  'use strict';
  var FEED_MS = 2800;                       // time between workflow steps
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = navigator.connection && navigator.connection.saveData;
  var cards = [].slice.call(document.querySelectorAll('.live-case'));
  if (!cards.length) return;

  function timeIn(tz){
    try { return new Intl.DateTimeFormat('en-GB', { hour:'2-digit', minute:'2-digit', hour12:false, timeZone:tz }).format(new Date()); }
    catch(e){ var d=new Date(); return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2); }
  }

  function load(ph, v){
    if (reduce || saveData || v.dataset.state) return;
    v.dataset.state = 'loading';
    var list = [v.dataset.src].concat(JSON.parse(v.dataset.remote || '[]')), i = 0;
    (function next(){
      if (i >= list.length) { v.dataset.state = 'none'; return; }
      var src = list[i++], done = false;
      v.onerror = function(){ if (done) return; done = true; next(); };
      v.onloadeddata = function(){ if (done) return; done = true; v.dataset.state = 'ok'; ph.classList.add('has-video'); if (ph._on) v.play().catch(function(){}); };
      v.src = src; v.load();
      setTimeout(function(){ if (!done && v.readyState < 2) { done = true; next(); } }, 10000);
    })();
  }

  cards.forEach(function(card, n){
    var ph = card.querySelector('.lv'), v = ph.querySelector('video'), clock = ph.querySelector('.lv-clock'),
        feed = ph.querySelector('.lv-feed'), steps = JSON.parse(feed.dataset.feed || '[]'), k = 0, timer = null, tz = card.dataset.tz;

    function tick(){ clock.textContent = timeIn(tz); }
    function push(){
      if (!steps.length) return;
      var li = document.createElement('li');
      li.innerHTML = steps[k % steps.length].replace(/</g,'&lt;') + '<span>' + timeIn(tz) + '</span>';
      k++;
      feed.appendChild(li);
      var items = feed.children;
      for (var j = 0; j < items.length - 1; j++) items[j].classList.add('old');
      if (items.length > 2) { var g = items[0]; g.classList.add('gone'); setTimeout(function(){ g.remove(); }, 420); }
    }
    function start(){
      ph._on = true; tick();
      if (!feed.children.length) push();
      if (v.dataset.state === 'ok') v.play().catch(function(){}); else load(ph, v);
      if (!reduce && !timer) timer = setInterval(function(){ tick(); push(); }, FEED_MS + n * 350);  // offset so cards don't update in sync
    }
    function stop(){ ph._on = false; clearInterval(timer); timer = null; if (!v.paused) v.pause(); }

    tick();
    new IntersectionObserver(function(es){ es.forEach(function(en){ en.isIntersecting ? start() : stop(); }); }, { rootMargin:'120px 0px' }).observe(ph);
  });
})();
