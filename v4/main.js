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

  menu.querySelectorAll('.menu-nav a').forEach((a, i) => a.style.setProperty('--i', i));

  /* ---------- Section hairlines: drawn once ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    root.classList.add('js');
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-seen');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px' });
    document.querySelectorAll('.head').forEach((el) => io.observe(el));
  }

  /* ---------- Accordion: height eases open and shut ---------- */
  if (!reduce && Element.prototype.animate) {
    document.querySelectorAll('.acc details').forEach((d) => {
      const summary = d.querySelector('summary');
      let anim = null;
      summary.addEventListener('click', (e) => {
        e.preventDefault();
        const from = d.offsetHeight;
        const opening = !d.open || d.classList.contains('is-closing');
        if (anim) anim.cancel();
        d.classList.toggle('is-closing', !opening);
        d.open = true;
        const edges = d.offsetHeight - d.clientHeight; // borders
        const to = opening ? d.offsetHeight : summary.offsetHeight + edges;
        d.style.overflow = 'hidden';
        anim = d.animate({ height: [`${from}px`, `${to}px`] }, { duration: 300, easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)' });
        anim.onfinish = () => {
          anim = null;
          d.open = opening;
          d.classList.remove('is-closing');
          d.style.overflow = '';
        };
      });
    });
  }

  /* ---------- Timeline thumb + media slides ---------- */
  const thumb = document.getElementById('thumb');
  const timeline = thumb.parentElement;
  const sections = Array.from(document.querySelectorAll('[data-label]'));
  const slides = Array.from(document.querySelectorAll('.slide'));

  const mediaHead = document.querySelector('.media-head');
  const headText = mediaHead.querySelectorAll('.h, .head-note');
  let headTravel = 1; // how far the heading scrolls before it is a bar

  // Distance from each text's own place to the middle of the bar
  const measure = () => {
    const mh = mediaHead.offsetHeight;
    const bar = mh + parseFloat(getComputedStyle(mediaHead).top);
    headTravel = Math.max(1, mh - bar);
    headText.forEach((el) => {
      let y = el.offsetHeight / 2;
      for (let n = el; n && n !== mediaHead; n = n.offsetParent) y += n.offsetTop;
      el.style.setProperty('--dy', `${mh - bar / 2 - y}px`);
    });
  };

  /* ---------- Header: back on the way up ---------- */
  const topbar = document.getElementById('topbar');
  let lastY = window.scrollY;
  const updateTopbar = () => {
    const y = Math.max(0, window.scrollY);
    if (y === 0) {
      topbar.classList.remove('is-fixed', 'is-shown'); // home: over the photo again
    } else if (Math.abs(y - lastY) < 6) {
      return; // ignore jitter, keep adding up small steps
    } else if (y > lastY) {
      topbar.classList.remove('is-shown');
    } else if (topbar.classList.contains('is-fixed')) {
      topbar.classList.add('is-shown');
    } else if (y > 100) { // the resting header is off screen: swap it unseen, then slide in
      topbar.style.transition = 'none';
      topbar.classList.add('is-fixed');
      topbar.getBoundingClientRect();
      topbar.style.transition = '';
      topbar.classList.add('is-shown');
    }
    lastY = y;
  };

  let ticking = false;

  const update = () => {
    ticking = false;
    updateTopbar();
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

    // Heading of the media section: full size to slim bar
    const p = Math.min(1, Math.max(0, -mediaHead.getBoundingClientRect().top / headTravel));
    mediaHead.style.setProperty('--p', p.toFixed(3));

    if (reduce) return;

    // A stuck slide steps back slightly while the next one slides over it
    slides.forEach((slide, i) => {
      const next = slides[i + 1];
      if (!next) return;
      const h = slide.offsetHeight; // the rest of the screen is the pinned heading
      const cover = Math.min(1, Math.max(0, (vh - next.getBoundingClientRect().top) / h));
      slide.firstElementChild.style.setProperty('--s', (1 - 0.08 * cover).toFixed(4));
    });
  };

  const schedule = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { measure(); schedule(); }, { passive: true });
  measure();
  update();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { thumb.textContent = ''; measure(); update(); });
  }

  // Thumb: jump to the start of the current section
  thumb.addEventListener('click', (e) => {
    e.preventDefault();
    const id = thumb.getAttribute('href').slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });
})();
