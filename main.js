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

  /* ---------- Platforms: list of accounts under each name ---------- */
  const plats = Array.from(document.querySelectorAll('.plat'));
  let platTimer = 0;
  // Keep every list inside the content column, also while hidden: it would widen the page
  const pops = plats.map((el) => el.querySelector('.plat-pop'));
  const placePlats = () => {
    if (!pops.length) return;
    // All writes, then all reads, then all writes: one layout pass instead of eight
    pops.forEach((pop) => { pop.style.marginLeft = ''; });
    const shift = pops.map((pop) => {
      const col = pop.closest('section');
      const box = col.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(col).paddingRight);
      const r = pop.getBoundingClientRect();
      const over = r.right - (box.right - pad);
      return Math.max(0, over > 1 ? Math.ceil(over) : 0) || Math.min(0, r.left - 16);
    });
    pops.forEach((pop, i) => { if (shift[i]) pop.style.marginLeft = `${-shift[i]}px`; });
  };
  window.addEventListener('resize', placePlats);
  if (document.fonts) document.fonts.ready.then(placePlats);
  const openPlat = (target) => {
    clearTimeout(platTimer);
    plats.forEach((el) => {
      const on = el === target;
      if (on && !el.classList.contains('is-open')) {
        // Open upwards when there is no room below
        const pop = el.querySelector('.plat-pop');
        const box = el.querySelector('button').getBoundingClientRect();
        const below = window.innerHeight - box.bottom;
        const list = pop.querySelector('ul');
        list.style.maxHeight = '';
        const up = pop.offsetHeight > below && box.top > below;
        el.classList.toggle('is-up', up);
        list.style.maxHeight = `${Math.max(140, (up ? box.top : below) - 14)}px`; // a long list scrolls inside
      }
      el.classList.toggle('is-open', on);
      el.querySelector('button').setAttribute('aria-expanded', String(on));
    });
  };
  plats.forEach((el) => {
    const isMouse = (e) => e.pointerType === 'mouse';
    el.addEventListener('pointerenter', (e) => { if (isMouse(e)) openPlat(el); });
    el.addEventListener('pointerleave', (e) => { if (isMouse(e)) platTimer = setTimeout(openPlat, 180, null); });
    el.querySelector('button').addEventListener('click', (e) => {
      // With a mouse the list is already open from hovering; touch and keyboard toggle it
      const hovering = e.detail > 0 && window.matchMedia('(hover: hover)').matches;
      openPlat(!hovering && el.classList.contains('is-open') ? null : el);
    });
    el.addEventListener('focusout', (e) => {
      if (e.relatedTarget && !el.contains(e.relatedTarget) && el.classList.contains('is-open')) openPlat(null);
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.plat')) openPlat(null); });
  document.addEventListener('keydown', (e) => {
    const open = e.key === 'Escape' && plats.find((el) => el.classList.contains('is-open'));
    if (open) { if (open.contains(document.activeElement)) open.querySelector('button').focus(); openPlat(null); }
  });

  /* ---------- Timeline thumb + media slides ---------- */
  const thumb = document.getElementById('thumb');
  const timeline = thumb.parentElement;
  const thumbHead = 73; // dotted start of the line, the pill never enters it
  const sections = Array.from(document.querySelectorAll('[data-label]'));
  const slides = Array.from(document.querySelectorAll('.slide'));

  const mediaHead = document.querySelector('.media-head');
  const headText = mediaHead ? mediaHead.querySelectorAll('.h, .head-note') : [];
  let headTravel = 1; // how far the heading scrolls before it is a bar

  // Distance from each text's own place to the middle of the bar
  const measure = () => {
    if (!mediaHead) return;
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
  // Phones: the row of sections scrolls sideways, start it at the current one
  const topnav = topbar.querySelector('.topnav');
  const current = topnav && topnav.querySelector('[aria-current]');
  const showCurrent = () => {
    if (current) topnav.scrollLeft = current.offsetLeft - (topnav.clientWidth - current.offsetWidth) / 2;
  };
  showCurrent();
  // Phones: the menu button belongs to the bar, it comes and goes with it
  const burger = document.getElementById('menu-toggle');
  const photoTop = !document.body.classList.contains('inner') || document.body.classList.contains('has-photo');
  const updateBurger = () => {
    const atTop = window.scrollY < 24 && !topbar.classList.contains('is-fixed');
    const head = mediaHead && mediaHead.getBoundingClientRect();
    const inMedia = head && -head.top >= headTravel - 1 && head.bottom > 40; // «Наши медиа» is pinned
    burger.classList.toggle('at-top', atTop);
    burger.classList.toggle('on-photo', atTop && photoTop);
    burger.classList.toggle('is-off', !(atTop || inMedia || topbar.classList.contains('is-shown')));
  };
  let lastY = window.scrollY;
  const updateTopbar = () => {
    const y = Math.max(0, window.scrollY);
    if (y === 0) {
      if (topbar.classList.contains('is-fixed')) {
        topbar.classList.remove('is-fixed', 'is-shown'); // home: over the photo again
        showCurrent();
      }
    } else if (Math.abs(y - lastY) < 6) {
      return; // ignore jitter, keep adding up small steps
    } else if (y > lastY) {
      topbar.classList.remove('is-shown');
    } else if (topbar.classList.contains('is-fixed')) {
      topbar.classList.add('is-shown');
    } else if (y > 100) { // the resting header is off screen: swap it unseen, then slide in
      topbar.style.transition = 'none';
      topbar.classList.add('is-fixed');
      showCurrent();
      topbar.getBoundingClientRect();
      topbar.style.transition = '';
      topbar.classList.add('is-shown');
    }
    lastY = y;
  };

  /* ---------- Main actions: shown once the originals are above the screen ---------- */
  const cta = document.getElementById('cta'); // only on the pages that sell
  const heroActions = document.getElementById('hero-actions');
  const foot = document.getElementById('foot');
  const band = document.getElementById('band');
  const brief = document.getElementById('brief');
  const updateCta = () => {
    if (!cta) return;
    // Inner pages have no actions at the top; there the bar steps aside for the closing call
    const on = heroActions ? heroActions.getBoundingClientRect().bottom < 0 : window.scrollY > 240;
    const box = band && band.getBoundingClientRect();
    cta.classList.toggle('is-on', on && !(box && box.top < window.innerHeight - 80 && box.bottom > 80));
    cta.classList.toggle('on-dark', foot.getBoundingClientRect().top < window.innerHeight - 26);
  };

  let ticking = false;

  const update = () => {
    ticking = false;
    updateTopbar();
    updateBurger();
    updateCta();
    const vh = window.innerHeight;
    const max = Math.max(1, root.scrollHeight - vh);
    const progress = Math.min(1, Math.max(0, window.scrollY / max));

    // Pill travels down the solid part of the line (starts after the dotted head)
    const track = Math.max(0, timeline.clientHeight - thumbHead);
    thumb.style.top = `${thumbHead + progress * track}px`;

    // Active section = last one whose top passed 40% of the viewport
    let active = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= vh * 0.4) active = sec;
    }
    const label = active.dataset.label;
    if (thumb.textContent !== label) {
      thumb.textContent = label;
      // The pill hangs left of the line; a long label moves further, to stay clear of the edge
      const half = thumb.offsetWidth / 2;
      const room = timeline.parentElement.clientWidth / 2 - 5;
      thumb.style.setProperty('--shift', `${Math.min(-12, room - half)}px`);
    }
    thumb.setAttribute('href', `#${active.id}`);

    // Heading of the media section: full size to slim bar
    if (mediaHead) {
      const p = Math.min(1, Math.max(0, -mediaHead.getBoundingClientRect().top / headTravel));
      mediaHead.style.setProperty('--p', p.toFixed(3));
    }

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
  // Drag the pill to scroll the page, like a scrollbar. A plain click still goes to the section
  let drag = null;
  let dragged = false;
  thumb.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    dragged = false;
    drag = { startY: e.clientY, grab: e.clientY - timeline.getBoundingClientRect().top - parseFloat(thumb.style.top) };
    thumb.setPointerCapture(e.pointerId);
  });
  thumb.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (!dragged && Math.abs(e.clientY - drag.startY) < 4) return;
    dragged = true;
    thumb.classList.add('is-drag');
    document.documentElement.classList.add('is-dragging');
    const track = Math.max(1, timeline.clientHeight - thumbHead);
    const pos = (e.clientY - drag.grab - timeline.getBoundingClientRect().top - thumbHead) / track;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: Math.min(1, Math.max(0, pos)) * max, behavior: 'instant' });
  });
  const endDrag = () => {
    drag = null;
    thumb.classList.remove('is-drag');
    document.documentElement.classList.remove('is-dragging');
  };
  thumb.addEventListener('pointerup', endDrag);
  thumb.addEventListener('pointercancel', endDrag);
  thumb.addEventListener('lostpointercapture', endDrag);

  thumb.addEventListener('click', (e) => {
    if (dragged) { e.preventDefault(); dragged = false; return; }
    e.preventDefault();
    const id = thumb.getAttribute('href').slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  /* ---------- News page: older posts on request ---------- */
  const moreBtn = document.getElementById('more-news');
  if (moreBtn) {
    const items = Array.from(document.querySelectorAll('#company-list li'));
    const step = window.matchMedia('(max-width: 860px)').matches ? 6 : 9;
    let shown = step;
    const paint = () => {
      items.forEach((li, i) => { li.hidden = i >= shown; });
      moreBtn.hidden = shown >= items.length;
      schedule();
    };
    moreBtn.addEventListener('click', () => {
      const first = items[shown];
      shown += step;
      paint();
      first.querySelector('a').focus({ preventScroll: true });
    });
    paint();
  }

  /* ---------- Contact form: a placeholder, nothing is sent anywhere yet ---------- */
  if (brief) {
    const roles = Array.from(brief.querySelectorAll('[data-who]'));
    const pick = (btn) => roles.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    roles.forEach((b) => b.addEventListener('click', () => pick(b)));
    const asked = roles.find((b) => b.dataset.who === new URLSearchParams(window.location.search).get('who'));
    if (asked) pick(asked);
    brief.addEventListener('submit', (e) => {
      e.preventDefault();
      let note = brief.querySelector('.sent');
      if (!note) {
        note = document.createElement('p');
        note.className = 'sent';
        note.setAttribute('role', 'status');
        brief.append(note);
      }
      note.textContent = 'Форма пока не отправляет заявки. Напишите на adv@wecom.agency.';
    });
  }
})();
