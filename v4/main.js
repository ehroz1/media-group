(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Menu overlay ---------- */
  const menu = document.getElementById('menu');
  const openBtn = document.getElementById('menu-toggle');
  const closeBtn = document.getElementById('menu-close');

  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    openBtn.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('is-locked', open);
    if (open) closeBtn.focus();
    else openBtn.focus();
  };
  openBtn.addEventListener('click', () => setMenu(true));
  closeBtn.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false);
  });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));

  /* ---------- Reveal on scroll ---------- */
  const rv = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rv.forEach((el) => io.observe(el));
  } else {
    rv.forEach((el) => el.classList.add('in'));
  }

  /* ---------- Timeline thumb + panel motion ---------- */
  const thumb = document.getElementById('thumb');
  const timeline = thumb.parentElement;
  const sections = Array.from(document.querySelectorAll('[data-label]'));
  const panels = Array.from(document.querySelectorAll('.panel')).map((panel) => ({
    panel,
    media: panel.querySelector('.panel-media'),
    next: panel.nextElementSibling,
  }));

  let ticking = false;

  const update = () => {
    ticking = false;
    const vh = window.innerHeight;
    const max = Math.max(1, root.scrollHeight - vh);
    const progress = Math.min(1, Math.max(0, window.scrollY / max));

    // Pill travels down the solid part of the line (starts after the dotted head)
    const head = 73;
    const track = Math.max(0, timeline.clientHeight - head);
    thumb.style.top = `${head + progress * track}px`;

    // Active section = last one whose top passed 40% of the viewport
    let active = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= vh * 0.4) active = sec;
    }
    const label = active.dataset.label;
    if (thumb.textContent !== label) {
      thumb.textContent = label;
      // Keep a long label inside the rail: shift it left of the line if needed
      const half = thumb.offsetWidth / 2;
      const room = timeline.parentElement.clientWidth / 2 - 8;
      thumb.style.setProperty('--shift', `${Math.min(0, room - half)}px`);
    }
    thumb.setAttribute('href', `#${active.id}`);

    if (reduce) return;

    // Stuck panel: image settles from 1.06 → 1 as it arrives,
    // then dims slightly while the next sheet slides over it.
    for (const { panel, media, next } of panels) {
      const r = panel.getBoundingClientRect();
      const enter = Math.min(1, Math.max(0, 1 - r.top / vh));       // 0 → 1 while arriving
      let cover = 0;
      if (next) {
        const nr = next.getBoundingClientRect();
        cover = Math.min(1, Math.max(0, 1 - nr.top / vh));          // 0 → 1 while covered
      }
      media.style.setProperty('--s', (1.06 - 0.06 * enter + 0.04 * cover).toFixed(4));
      media.style.setProperty('--dim', (0.35 * cover).toFixed(3));
    }
  };

  const schedule = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  update();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { thumb.textContent = ''; update(); });
  }

  // Thumb: jump to the start of the current section
  thumb.addEventListener('click', (e) => {
    e.preventDefault();
    const id = thumb.getAttribute('href').slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
})();
