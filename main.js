'use strict';

(() => {
  // Full-screen NDC-style menu overlay
  const menuBtn = document.getElementById('menu-toggle');
  const overlay = document.getElementById('menu-overlay');

  const setMenuOpen = (open) => {
    document.body.classList.toggle('menu-open', open);
    if (menuBtn) menuBtn.setAttribute('aria-expanded', String(open));
    if (overlay) overlay.setAttribute('aria-hidden', String(!open));
  };

  if (menuBtn && overlay) {
    menuBtn.addEventListener('click', () => {
      setMenuOpen(!document.body.classList.contains('menu-open'));
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('menu-open')) {
        setMenuOpen(false);
        menuBtn.focus();
      }
    });
  }

  // Gentle monograph scroll reveal
  const revealNodes = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.06, rootMargin: '0px 0px -24px 0px' }
    );
    revealNodes.forEach((node) => revealObserver.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add('is-in'));
  }

  // Kinetic left single-hair architectural rail (tracks scroll progress + section label + dark band inversion)
  const rail = document.getElementById('index-rail');
  const pill = document.getElementById('index-pill');
  const sections = Array.from(document.querySelectorAll('section[data-label]'));

  if (rail && pill && sections.length) {
    let rafId = null;

    const syncRail = () => {
      rafId = null;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(1, Math.max(0, window.scrollY / docHeight)) : 0;

      // Move pill gently along the vertical 1px line
      const trackHeight = Math.max(0, rail.clientHeight - pill.offsetHeight);
      pill.style.top = `${Math.round(progress * trackHeight)}px`;

      // Determine active section at upper-third viewport line
      const probeY = window.scrollY + window.innerHeight * 0.34;
      let active = sections[0];
      for (const sec of sections) {
        if (sec.offsetTop <= probeY) {
          active = sec;
        }
      }

      const label = active.getAttribute('data-label') || 'Главная';
      if (pill.textContent !== label) {
        pill.textContent = label;
      }
      pill.setAttribute('href', `#${active.id}`);

      // Adapt rail colors cleanly over the dark "Наши медиа" band
      const isDark = active.getAttribute('data-theme') === 'dark';
      rail.classList.toggle('is-dark', isDark);
    };

    const scheduleSync = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(syncRail);
      }
    };

    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('resize', scheduleSync, { passive: true });
    syncRail();
  }
})();
