'use strict';

(() => {
  /* Mobile drawer */
  const btn = document.getElementById('menu-toggle');
  const drawer = document.getElementById('drawer');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    btn.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
  };
  btn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); btn.focus(); }
  });

  /* Sticky compact header once the main nav leaves the viewport (idea-mag #shead) */
  const shead = document.getElementById('shead');
  const gnavi = document.getElementById('gnavi');
  if ('IntersectionObserver' in window && shead && gnavi) {
    const links = shead.querySelectorAll('a');
    new IntersectionObserver(([en]) => {
      const on = !en.isIntersecting && en.boundingClientRect.top < 0;
      shead.classList.toggle('is-on', on);
      shead.setAttribute('aria-hidden', String(!on));
      links.forEach((a) => a.tabIndex = on ? 0 : -1);
    }).observe(gnavi);
  }
})();
