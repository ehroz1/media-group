/* WE Media Group — v2. Motion after zimo-media.com:
   preloader → hero, sticky cream panel with dark wipe, line-by-line text fill,
   pinned kinetic statement that assembles itself, fades, marquee, menu. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var body = document.body;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Menu ---------- */
  var toggle = document.getElementById('menu-toggle');
  var menu = document.getElementById('menu');
  function setMenu(open) {
    body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
    menu.setAttribute('aria-hidden', String(!open));
  }
  toggle.addEventListener('click', function () { setMenu(!body.classList.contains('menu-open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && body.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
  });

  /* ---------- Header theme probe ---------- */
  var hdr = document.getElementById('top');
  var themed = Array.prototype.slice.call(document.querySelectorAll('[data-theme]'));
  var ticking = false;
  function probe() {
    ticking = false;
    var y = 44, on = 'light';
    for (var i = 0; i < themed.length; i++) {
      var el = themed[i];
      var r = el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) {
        // the dark wipe panel only counts once it covers the left edge
        if (el.id === 'wipe') {
          var cp = getComputedStyle(el).clipPath || '';
          var m = cp.match(/inset\(\s*[\d.]+(?:px|%)?\s+([\d.]+)%/);
          if (m && parseFloat(m[1]) > 92) continue;
        }
        on = el.getAttribute('data-theme');
      }
    }
    if (hdr.dataset.on !== on) hdr.dataset.on = on;
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(probe); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  probe();

  /* ---------- Marquee: duplicate items for a seamless loop ---------- */
  document.querySelectorAll('.marquee-track').forEach(function (track) {
    Array.prototype.slice.call(track.children).forEach(function (li) {
      var c = li.cloneNode(true);
      c.setAttribute('aria-hidden', 'true');
      track.appendChild(c);
    });
  });

  /* ---------- Without GSAP: show everything ---------- */
  var preloader = document.getElementById('preloader');
  if (!window.gsap || !window.ScrollTrigger || reduced) {
    doc.classList.remove('js');
    if (preloader) preloader.remove();
    return;
  }

  var gsap = window.gsap;
  var ST = window.ScrollTrigger;
  gsap.registerPlugin(ST);

  /* ---------- Preloader ---------- */
  if (preloader) {
    var mark = preloader.querySelector('.preloader-mark');
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    body.style.overflow = 'hidden';
    gsap.timeline({ defaults: { ease: 'power3.inOut' } })
      .from(mark, { scale: .6, opacity: 0, duration: .7, ease: 'power3.out' })
      .to(mark, { scale: 1.35, duration: .9 }, '+=.25')
      .to(preloader, { yPercent: -100, duration: 1, ease: 'power4.inOut' }, '-=.2')
      .from('#hero-img', { scale: 1.25, duration: 1.8, ease: 'power3.out' }, '<')
      .from('.hero-bottom > *, .hdr-bar > *, .burger', { y: 30, opacity: 0, duration: .9, stagger: .08, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=1.1')
      .add(function () {
        preloader.remove();
        body.style.overflow = '';
        ST.refresh();
      });
  }

  /* hero image drifts as you leave */
  gsap.to('.hero-bg', {
    yPercent: 14, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
  });

  /* ---------- Sticky statement: dark panel wipes in left → right ---------- */
  gsap.timeline({
    scrollTrigger: { trigger: '.sticky-wrap', start: 'top top', end: 'bottom bottom', scrub: 1 },
    onUpdate: onScroll
  })
    .fromTo('.panel--cream .panel-title', { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: .3, ease: 'power2.out' })
    .to({}, { duration: .1 })
    .fromTo('#wipe', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: .5, ease: 'power2.inOut' })
    .from('#wipe .panel-title', { xPercent: -8, duration: .5, ease: 'power2.out' }, '<')
    .to({}, { duration: .25 });

  /* ---------- Split lines: each line fills in as it crosses the screen ---------- */
  var splits = [];
  function buildSplits() {
    splits.forEach(function (s) { s.st.forEach(function (t) { t.kill(); }); s.split.revert(); });
    splits = [];
    if (!window.SplitType) return;
    document.querySelectorAll('.split-lines').forEach(function (el) {
      var target = el.querySelector('strong') || el;
      var split = new window.SplitType(target, { types: 'lines' });
      var triggers = [];
      (split.lines || []).forEach(function (line) {
        var mask = document.createElement('span');
        mask.className = 'line-mask';
        line.appendChild(mask);
        var tw = gsap.to(mask, {
          width: '0%', ease: 'none',
          scrollTrigger: { trigger: line, start: 'top 78%', end: 'bottom 48%', scrub: 1 }
        });
        triggers.push(tw.scrollTrigger);
      });
      splits.push({ split: split, st: triggers });
    });
  }
  buildSplits();
  var lastW = window.innerWidth, rt;
  window.addEventListener('resize', function () {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rt);
    rt = setTimeout(function () { buildSplits(); ST.refresh(); }, 250);
  });

  /* ---------- Kinetic statement: scattered words assemble while pinned ---------- */
  var kin = document.querySelector('.kinetic-pin');
  if (kin) {
    var seed = 7;
    var rnd = function () { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    var ktl = gsap.timeline({
      scrollTrigger: { trigger: kin, start: 'top top', end: '+=140%', pin: true, scrub: 1, anticipatePin: 1 }
    });
    kin.querySelectorAll('.k-it').forEach(function (it) {
      var isImg = it.classList.contains('k-img');
      var fx = rnd() - .5, fy = rnd() - .5, fr = rnd() - .5;
      ktl.from(it, {
        x: function () { return fx * window.innerWidth * .8; },
        y: function () { return fy * window.innerHeight * .8; },
        rotation: isImg ? fr * 24 : 0,
        scale: isImg ? 1.8 : 1,
        opacity: isImg ? 1 : .12,
        duration: 1, ease: 'power2.out'
      }, 0);
    });
    ktl.to({}, { duration: .25 });
  }

  /* ---------- Fades ---------- */
  ST.batch('.fade', {
    start: 'top 90%', once: true,
    onEnter: function (els) {
      gsap.to(els, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .08, overwrite: true });
    }
  });

  /* headings rise in */
  gsap.utils.toArray('.h2, .contact-title, .regions').forEach(function (el) {
    gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
  });

  /* work tiles reveal from the bottom */
  gsap.utils.toArray('.work-tile').forEach(function (el) {
    gsap.fromTo(el, { clipPath: 'inset(100% 0 0 0)' }, {
      clipPath: 'inset(0% 0 0 0)', duration: 1.2, ease: 'power4.inOut',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true }
    });
    var logo = el.querySelector('.wl');
    if (logo) gsap.from(logo, { scale: 1.3, duration: 1.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });

  window.addEventListener('load', function () { ST.refresh(); });
})();
