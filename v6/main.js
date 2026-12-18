'use strict';

(() => {
  document.documentElement.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Off-canvas menu (slides in from the right)
  const btn = document.getElementById('menu-toggle');
  const menu = document.getElementById('menu');
  const scrim = document.getElementById('menu-scrim');
  const setOpen = (open) => {
    document.body.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
    menu.setAttribute('aria-hidden', String(!open));
  };
  btn.addEventListener('click', () => setOpen(!document.body.classList.contains('menu-open')));
  scrim.addEventListener('click', () => setOpen(false));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setOpen(false); btn.focus(); }
  });

  // Hero background slideshow: slide-left transition, 5s per slide, 0.5s move
  const slides = Array.from(document.querySelectorAll('.hero-slides .slide'));
  if (slides.length > 1 && !reduce) {
    let i = 0;
    setInterval(() => {
      if (document.hidden) return;
      const cur = slides[i];
      const nextIdx = (i + 1) % slides.length;
      const next = slides[nextIdx];
      // park the incoming slide on the right without animating
      next.classList.add('no-anim');
      next.classList.remove('is-leaving', 'is-active');
      void next.offsetWidth;
      next.classList.remove('no-anim');
      cur.classList.remove('is-active');
      cur.classList.add('is-leaving');
      next.classList.add('is-active');
      i = nextIdx;
    }, 5000);
  }

  // Entrance animations (fadeInUp with per-element delay)
  const nodes = document.querySelectorAll('.anim');
  nodes.forEach((n) => { if (n.dataset.delay) n.style.setProperty('--d', n.dataset.delay + 'ms'); });
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    nodes.forEach((n) => io.observe(n));
  } else {
    nodes.forEach((n) => n.classList.add('is-in'));
  }

  // Count-up for plain integer stats
  const counters = document.querySelectorAll('[data-count]');
  if ('IntersectionObserver' in window && !reduce) {
    const co = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const target = parseInt(el.textContent, 10);
        const t0 = performance.now();
        const dur = 1400;
        const tick = (t) => {
          const p = Math.min(1, (t - t0) / dur);
          el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(tick);
        };
        el.textContent = '0';
        requestAnimationFrame(tick);
        co.unobserve(el);
      });
    }, { threshold: 0.6 });
    counters.forEach((c) => co.observe(c));
  }

  // Motion effects: vertical scroll parallax on images (viewport range)
  const par = Array.from(document.querySelectorAll('[data-parallax]'));
  if (par.length && !reduce) {
    let ticking = false;
    const update = () => {
      const vh = window.innerHeight;
      par.forEach((img) => {
        const box = img.parentElement.getBoundingClientRect();
        if (box.bottom < 0 || box.top > vh) return;
        const progress = (box.top + box.height / 2 - vh / 2) / vh; // -1..1
        const speed = parseFloat(img.dataset.parallax) || 0.1;
        img.style.transform = `translate3d(0, ${(-progress * speed * 100).toFixed(2)}%, 0)`;
      });
      ticking = false;
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }
})();
