/* =========================================================
   BKT Runners — interactions & motion (vanilla JS, no deps)
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;

  /* ---------- 1. Split text into masked words ---------- */
  function splitNode(el) {
    var idx = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var i = document.createElement('i'); i.textContent = p; i.style.setProperty('--i', idx++);
            w.appendChild(i); frag.appendChild(w);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') { walk(n); }
      });
    })(el);
    el.classList.add('is-split');
  }
  $$('[data-split]').forEach(splitNode);

  /* ---------- 2. Scroll-lit paragraphs ---------- */
  var lits = $$('[data-lit]').map(function (el) {
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var s = document.createElement('span'); s.className = 'lw'; s.textContent = p; frag.appendChild(s);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) { walk(n); }
      });
    })(el);
    return { el: el, words: $$('.lw', el) };
  });
  function updateLit() {
    var vh = window.innerHeight;
    lits.forEach(function (L) {
      var r = L.el.getBoundingClientRect();
      var p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.25), 0, 1);
      var n = Math.round(p * L.words.length * 1.05);
      L.words.forEach(function (w, i) { w.classList.toggle('on', reduced || i < n); });
    });
  }

  /* ---------- 3. Reveal on scroll ---------- */
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; el.classList.add('in'); io.unobserve(el);
      if (el.hasAttribute('data-reveal')) setTimeout(function () { el.classList.add('done'); }, 1500);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  // clipped images have zero visible area, so watch their parent instead
  var clipKids = new Map();
  var cpio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      (clipKids.get(e.target) || []).forEach(function (k, i) { setTimeout(function () { k.classList.add('in'); }, i * 140); });
      cpio.unobserve(e.target);
    });
  }, { threshold: 0.15 });
  $$('[data-split],[data-reveal]').forEach(function (el) {
    if (el.getAttribute('data-reveal') === 'clip') {
      var par = el.parentElement; if (!clipKids.has(par)) { clipKids.set(par, []); cpio.observe(par); }
      clipKids.get(par).push(el);
    } else io.observe(el);
  });

  /* ---------- 4. Counters ---------- */
  var cio = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; cio.unobserve(el);
      var to = parseFloat(el.dataset.count), suf = el.dataset.suffix || '', pre = el.dataset.prefix || '', plain = el.hasAttribute('data-nocomma');
      var t0 = performance.now(), dur = reduced ? 1 : 2200;
      (function tick(t) {
        var k = clamp((t - t0) / dur, 0, 1), v = to * (k === 1 ? 1 : 1 - Math.pow(2, -10 * k));
        var dec = parseInt(el.dataset.decimals || '0', 10);
        var n = dec ? v.toFixed(dec) : Math.round(v);
        el.textContent = pre + (plain ? String(n) : Number(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })) + suf;
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach(function (el) { cio.observe(el); });

  /* ---------- 5. Marquees (react to scroll speed & direction) ---------- */
  var marquees = $$('[data-marquee]').map(function (track) {
    var base = track.firstElementChild;
    var m = { track: track, base: base, speed: parseFloat(track.dataset.speed || 1), pos: 0, w: 0 };
    return m;
  });
  function measureMarquees() {
    marquees.forEach(function (m) {
      $$('[data-clone]', m.track).forEach(function (c) { c.remove(); });
      m.w = m.base.getBoundingClientRect().width;
      var need = Math.ceil((window.innerWidth * 2) / Math.max(m.w, 1)) + 1;
      for (var i = 0; i < need; i++) {
        var c = m.base.cloneNode(true); c.setAttribute('data-clone', ''); c.setAttribute('aria-hidden', 'true');
        m.track.appendChild(c);
      }
    });
  }

  /* ---------- 6. Horizontal gallery ---------- */
  var hg = $('#hgallery'), hTrack = $('#hTrack'), hBar = $('#hBar'), hMax = 0;
  function sizeGallery() {
    if (!hg || reduced) return;
    hMax = Math.max(0, hTrack.scrollWidth - window.innerWidth);
    hg.style.height = (hMax + window.innerHeight) + 'px';
  }
  function updateGallery() {
    if (!hg || reduced) return;
    var r = hg.getBoundingClientRect();
    var p = clamp(-r.top / Math.max(1, hg.offsetHeight - window.innerHeight), 0, 1);
    hTrack.style.transform = 'translate3d(' + (-p * hMax).toFixed(1) + 'px,0,0)';
    hBar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  }

  /* ---------- 7. Parallax + progress + nav + loop ---------- */
  var par = $$('[data-parallax]').map(function (img) { return { el: img, k: parseFloat(img.dataset.parallax), box: img.parentElement }; });
  var heroBg = $('#heroBg'), hero = $('#home');
  var progBar = $('#progBar'), progRunner = $('#progRunner'), nav = $('#nav');
  var mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  var lastY = window.scrollY, vel = 0, lastNavY = lastY;

  function onScrollFrame() {
    var y = window.scrollY, vh = window.innerHeight;
    var dy = y - lastY; lastY = y;
    vel = lerp(vel, dy, 0.18);

    // progress runner
    var max = document.documentElement.scrollHeight - vh;
    var pct = max > 0 ? clamp(y / max, 0, 1) : 0;
    progBar.style.transform = 'scaleX(' + pct + ')';
    progRunner.style.left = (pct * 100) + '%';

    // nav
    nav.classList.toggle('solid', y > 60);
    if (!nav.classList.contains('open')) {
      if (y > lastNavY + 6 && y > 240) nav.classList.add('hide');
      else if (y < lastNavY - 6 || y < 240) nav.classList.remove('hide');
    }
    lastNavY = y;

    if (reduced) return;

    // hero parallax (scroll + mouse)
    if (y < vh * 1.2) {
      mouse.x = lerp(mouse.x, mouse.tx, 0.06); mouse.y = lerp(mouse.y, mouse.ty, 0.06);
      heroBg.style.transform = 'translate3d(' + (mouse.x * -18).toFixed(1) + 'px,' + (y * 0.28 + mouse.y * -12).toFixed(1) + 'px,0)';
    }
    // image parallax
    par.forEach(function (p) {
      var r = p.box.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var off = (r.top + r.height / 2 - vh / 2) * p.k;
      var mission = p.box.classList.contains('mission__bg');
      p.el.style.transform = 'translate3d(0,' + (mission ? off : off - r.height * 0.05).toFixed(1) + 'px,0)';
    });
    updateLit();
    updateGallery();
  }

  var lastT = performance.now();
  function frame(t) {
    var dt = Math.min(2.5, (t - lastT) / 16.67); lastT = t;
    onScrollFrame();
    if (!reduced) {
      marquees.forEach(function (m) {
        var dir = m.speed < 0 ? -1 : 1;
        // moving the page faster speeds the band up; scrolling up flips it
        var boost = clamp(vel, -60, 60) * 0.55;
        m.pos += (m.speed * 1.6 + dir * Math.abs(boost) * (boost < 0 ? -1 : 1)) * dt;
        var x = ((m.pos % m.w) + m.w) % m.w;
        m.track.style.transform = 'translate3d(' + (-x).toFixed(2) + 'px,0,0)';
      });
    }
    requestAnimationFrame(frame);
  }

  /* ---------- 8. Cursor, magnetic buttons, tilt ---------- */
  if (finePointer && !reduced) {
    var cur = $('#cursor'), curLabel = $('#cursorLabel');
    var cx = 0, cy = 0, tx = 0, ty = 0;
    window.addEventListener('mousemove', function (e) {
      tx = e.clientX; ty = e.clientY; cur.classList.add('show');
      mouse.tx = e.clientX / window.innerWidth - 0.5; mouse.ty = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
    document.addEventListener('mouseleave', function () { cur.classList.remove('show'); });
    (function loop() { cx = lerp(cx, tx, 0.22); cy = lerp(cy, ty, 0.22); cur.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)'; requestAnimationFrame(loop); })();
    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest ? e.target.closest('[data-cursor],a,button') : null;
      cur.classList.remove('big', 'link');
      if (!t) return;
      if (t.hasAttribute('data-cursor')) { curLabel.textContent = t.getAttribute('data-cursor'); cur.classList.add('big'); }
      else cur.classList.add('link');
    });

    $$('[data-magnetic]').forEach(function (b) {
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.28).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.35).toFixed(1) + 'px)';
      });
      b.addEventListener('mouseleave', function () { b.style.transform = ''; });
    });

    $$('[data-tilt]').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        c.style.transform = 'perspective(900px) rotateY(' + (px * 9).toFixed(2) + 'deg) rotateX(' + (-py * 9).toFixed(2) + 'deg) translateZ(0)';
      });
      c.addEventListener('mouseleave', function () { c.style.transform = ''; });
    });
  }

  /* ---------- 9. Mobile menu ---------- */
  var burger = $('#burger');
  function closeMenu() { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); document.body.classList.remove('menu-open'); document.body.style.overflow = ''; }
  burger.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
    nav.classList.remove('hide');
  });
  $$('#navLinks a').forEach(function (a) { a.addEventListener('click', closeMenu); });

  /* ---------- 10. Preloader ---------- */
  var count = $('#count'), preBar = $('#preBar'), preRunner = $('#preRunner'), pre = $('.preloader');
  var start = performance.now(), minTime = reduced ? 0 : 1900, pageLoaded = document.readyState === 'complete';
  window.addEventListener('load', function () { pageLoaded = true; });
  function finishLoad() {
    pre.classList.add('done');
    document.body.classList.remove('is-loading');
    document.body.classList.add('loaded');
    setTimeout(function () { pre.style.display = 'none'; }, 1500);
  }
  (function preTick(t) {
    var k = clamp((t - start) / (minTime || 1), 0, 1);
    var eased = 1 - Math.pow(1 - k, 3);
    var shown = (!pageLoaded && eased > 0.9) ? 0.9 : eased;          // hold at 90% until assets are ready
    var n = Math.round(shown * 100);
    count.textContent = n; preBar.style.width = n + '%'; preRunner.style.left = n + '%';
    if (shown >= 1) { setTimeout(finishLoad, 250); return; }
    requestAnimationFrame(preTick);
  })(start);

  /* ---------- 11. Boot ---------- */
  function boot() { measureMarquees(); sizeGallery(); }
  boot();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot);
  window.addEventListener('load', boot);
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(boot, 150); });
  requestAnimationFrame(frame);
})();
