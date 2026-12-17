'use strict';

(() => {
  // Mobile navigation toggle
  const toggleBtn = document.getElementById('menu-toggle');
  const nav = document.getElementById('nav');
  if (toggleBtn && nav) {
    toggleBtn.addEventListener('click', () => {
      const isOpen = nav.classList.toggle('open');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
    });
  }

  // Subtle editorial scroll reveal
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
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    revealNodes.forEach((node) => revealObserver.observe(node));
  } else {
    revealNodes.forEach((node) => node.classList.add('is-in'));
  }

  // Active section highlight on left architectural rail pills
  const sections = document.querySelectorAll('section[data-section]');
  if ('IntersectionObserver' in window && sections.length) {
    const sectionObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const pill = entry.target.querySelector('.rail-pill');
          if (!pill) return;
          if (entry.isIntersecting) {
            document.querySelectorAll('.rail-pill.is-active').forEach((p) => p.classList.remove('is-active'));
            pill.classList.add('is-active');
          }
        });
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: 0 }
    );
    sections.forEach((sec) => sectionObserver.observe(sec));
  }

  // Floating CTA dock visibility (matches original behavior)
  const dock = document.getElementById('cta-dock');
  const ctaRows = document.querySelectorAll('[data-cta-row]');
  if (dock) {
    const visibleCtas = new Set();
    let scrolledPast = false;

    const updateDock = () => {
      const shouldShow = scrolledPast && visibleCtas.size === 0;
      dock.classList.toggle('is-visible', shouldShow);
      dock.setAttribute('aria-hidden', String(!shouldShow));
    };

    if ('IntersectionObserver' in window && ctaRows.length) {
      const ctaObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            visibleCtas.add(entry.target);
          } else {
            visibleCtas.delete(entry.target);
          }
        });
        updateDock();
      });
      ctaRows.forEach((row) => ctaObserver.observe(row));
    }

    const onScroll = () => {
      scrolledPast = window.scrollY > window.innerHeight * 0.6;
      updateDock();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();
