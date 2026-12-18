'use strict';

(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Menu */
  const btn = document.getElementById('menu-toggle');
  const menu = document.getElementById('menu');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
  };
  btn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); btn.focus(); }
  });

  /* Split statement text into masked words */
  document.querySelectorAll('.split').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map((w, i) =>
      `<span class="w" aria-hidden="true"><span style="transition-delay:${i * 70}ms">${w}</span></span>`
    ).join(' ');
  });

  /* Reveal on scroll */
  const revealables = document.querySelectorAll('.reveal, .split');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealables.forEach((n) => io.observe(n));
  } else {
    revealables.forEach((n) => n.classList.add('is-in'));
  }

  /* Header colour follows the section under it; hero parallax; kinetic lines */
  const hdr = document.getElementById('top');
  const themed = Array.from(document.querySelectorAll('[data-theme]'));
  const heroImg = document.getElementById('hero-img');
  const kinetic = document.querySelector('.kinetic');
  const lines = kinetic ? Array.from(kinetic.querySelectorAll('.k-line')) : [];

  let ticking = false;
  const update = () => {
    ticking = false;
    const probe = 44;
    let theme = 'light';
    for (const s of themed) {
      const r = s.getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) { theme = s.dataset.theme; break; }
    }
    hdr.dataset.on = theme;

    if (reduce) return;
    const vh = window.innerHeight;
    if (heroImg && window.scrollY < vh * 1.2) {
      const p = window.scrollY / vh;
      heroImg.style.transform = `scale(${1.08 + p * 0.12}) translateY(${p * 8}%)`;
    }
    if (kinetic) {
      const r = kinetic.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const p = (vh - r.top) / (vh + r.height) - 0.5; // -0.5 … 0.5
        lines.forEach((l, i) => {
          const dir = Number(l.dataset.dir) || 1;
          l.style.transform = `translate3d(${dir * p * (14 + i * 2)}vw,0,0)`;
        });
      }
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
})();
