(() => {
  const root = document.documentElement;
  const base = new URL('.', document.currentScript.src).href; // the site's own folder
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Menu overlay ---------- */
  const menu = document.getElementById('menu');
  const openBtn = document.getElementById('menu-toggle');
  const closeBtn = document.getElementById('menu-close');

  // While the menu is open, Tab stays in it; the search dialog opens from the menu, so it is left alone
  const behind = Array.from(document.body.children).filter((el) => el !== menu && !el.matches('script, dialog'));
  const setMenu = (open) => {
    behind.forEach((el) => { el.inert = open; });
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

  /* ---------- Contact form: three steps, hints next to the fields ---------- */
  if (brief) {
    // Nothing is sent yet. To switch the form on, put the address that takes the form into data-send
    const sendTo = brief.dataset.send;
    const mail = 'adv@wecom.agency';
    const roles = Array.from(brief.querySelectorAll('[data-who]'));
    const pick = (btn) => roles.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    roles.forEach((b) => b.addEventListener('click', () => pick(b)));
    const asked = roles.find((b) => b.dataset.who === new URLSearchParams(window.location.search).get('who'));
    if (asked) pick(asked);

    const { name, company, phone, email, market, task, consent } = brief.elements;
    brief.noValidate = true;
    const wrong = new Map([
      [phone, () => {
        if (!phone.value.trim()) return 'Укажите телефон, чтобы мы могли ответить';
        return phone.value.replace(/\D/g, '').length < 9 ? 'Проверьте номер: не хватает цифр' : '';
      }],
      [email, () => (email.value.trim() && !/^\S+@\S+\.\S{2,}$/.test(email.value.trim()) ? 'Проверьте адрес, пример: name@company.com' : '')],
      [consent, () => (consent.checked ? '' : 'Отметьте согласие, без него заявку принять нельзя')],
    ]);
    const check = (field) => {
      const text = wrong.get(field)();
      const label = field.closest('label');
      let hint = label.querySelector('.hint');
      if (text && !hint) {
        hint = document.createElement('small');
        hint.className = 'hint';
        hint.id = `hint-${field.name}`;
        label.append(hint);
      }
      if (hint) hint.textContent = text;
      label.classList.toggle('is-wrong', Boolean(text));
      if (text) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', hint.id); }
      else { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); }
      return !text;
    };
    // A hint moves everything below it, so during a press it waits: the press must land where it was aimed
    let pressed = false;
    const late = new Set();
    document.addEventListener('mousedown', () => { pressed = true; }, true);
    document.addEventListener('mouseup', () => {
      pressed = false;
      setTimeout(() => { late.forEach(check); late.clear(); }, 50); // after the click
    }, true);
    wrong.forEach((_, field) => {
      // Speak up only after the person has left a filled field; clear the hint as soon as it is right
      field.addEventListener('blur', () => {
        if (field === consent || !field.value.trim()) return;
        if (pressed) late.add(field); else check(field);
      });
      field.addEventListener(field === consent ? 'change' : 'input', () => { if (field.hasAttribute('aria-invalid')) check(field); });
    });

    const steps = Array.from(brief.querySelectorAll('.step'));
    const marks = Array.from(brief.querySelectorAll('.step-bar i'));
    const back = brief.querySelector('.step-back');
    const next = brief.querySelector('.step-next');
    const send = brief.querySelector('.send[type="submit"]');
    steps.forEach((el, i) => el.querySelector('legend').insertAdjacentHTML('beforeend', `<span>Шаг ${i + 1} из ${steps.length}</span>`));
    let at = 0;
    const go = (to, focus = true) => {
      at = to;
      steps.forEach((el, i) => el.classList.toggle('is-on', i === at));
      marks.forEach((el, i) => el.classList.toggle('is-on', i <= at));
      back.hidden = at === 0;
      const last = at === steps.length - 1;
      next.hidden = last;
      send.hidden = !last;
      if (!focus) return;
      const legend = steps[at].querySelector('legend');
      legend.tabIndex = -1;
      legend.focus({ preventScroll: true });
      if (brief.getBoundingClientRect().top < 0) brief.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    };
    go(0, false);
    back.addEventListener('click', () => go(at - 1));
    next.addEventListener('click', () => go(at + 1));

    const letter = () => {
      const rows = [
        ['Я', roles.find((b) => b.getAttribute('aria-pressed') === 'true').textContent], ['Компания', company.value],
        ['Рынки', market.selectedOptions[0].textContent], ['Задача', task.value],
        ['Имя', name.value], ['Телефон', phone.value], ['Email', email.value],
      ].filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v.trim()}`);
      return `mailto:${mail}?subject=${encodeURIComponent('Заявка с сайта WE Media Group')}&body=${encodeURIComponent(rows.join('\r\n'))}`;
    };
    const say = (html) => {
      let note = brief.querySelector('.sent');
      if (!note) {
        note = document.createElement('p');
        note.className = 'sent';
        note.setAttribute('role', 'status');
        brief.append(note);
      }
      note.innerHTML = html;
    };
    const done = (text) => { send.textContent = text; send.classList.add('is-done'); };
    const undo = () => {
      if (!send.classList.contains('is-done')) return;
      send.textContent = 'Отправить';
      send.classList.remove('is-done');
      brief.querySelector('.sent')?.remove();
    };
    brief.addEventListener('input', undo);
    roles.forEach((b) => b.addEventListener('click', undo));

    brief.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (at < steps.length - 1) { go(at + 1); return; } // Enter in a field
      const bad = [...wrong.keys()].filter((field) => !check(field));
      if (bad.length) { bad[0].focus(); return; }
      if (send.classList.contains('is-done') || send.disabled) return;
      if (!sendTo) {
        done('Заявка собрана');
        say(`Форма пока не отправляет заявки сама. <a href="${letter().replace(/"/g, '&quot;')}">Откройте готовое письмо</a> или напишите на <a href="mailto:${mail}">${mail}</a>.`);
        return;
      }
      send.disabled = true;
      send.textContent = 'Отправляем';
      const data = new FormData(brief);
      data.set('who', roles.find((b) => b.getAttribute('aria-pressed') === 'true').dataset.who);
      try {
        const res = await fetch(sendTo, { method: 'POST', body: data });
        if (!res.ok) throw new Error(res.status);
        done('Готово');
        say('Спасибо! Мы получили заявку.');
      } catch {
        send.textContent = 'Отправить';
        say(`Не получилось отправить. Попробуйте ещё раз или напишите на <a href="mailto:${mail}">${mail}</a>.`);
      }
      send.disabled = false;
    });
  }

  /* ---------- Email: a click copies the address ---------- */
  document.addEventListener('click', async (e) => {
    const a = e.target.closest('a[href^="mailto:"], a[href^="tel:"]');
    if (!a || a.href.includes('?') || !navigator.clipboard) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(decodeURIComponent(a.getAttribute('href').replace(/^\w+:/, '')));
    } catch { window.location.href = a.href; return; }
    document.querySelector('.copied')?.remove();
    const tip = document.createElement('span');
    tip.className = 'copied';
    tip.setAttribute('role', 'status');
    document.body.append(tip);
    tip.textContent = 'Скопировано';
    const r = a.getClientRects()[0];
    tip.style.left = `${Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
    tip.style.top = `${r.top > 48 ? r.top - tip.offsetHeight - 6 : r.bottom + 6}px`;
    setTimeout(() => tip.remove(), 1400);
  });

  /* ---------- Post: how much is left to read ---------- */
  const reading = document.querySelector('.at-body');
  if (reading) {
    const line = document.createElement('div');
    line.className = 'reading';
    line.setAttribute('aria-hidden', 'true');
    document.body.append(line);
    const read = () => {
      const way = reading.getBoundingClientRect().bottom + window.scrollY - window.innerHeight;
      line.hidden = way < window.innerHeight * 0.4; // a short post needs no line
      line.style.transform = `scaleX(${Math.min(1, Math.max(0, window.scrollY / Math.max(1, way)))})`;
    };
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('resize', read, { passive: true });
    window.addEventListener('load', read);
    read();
  }

  /* ---------- News card to post: the cover grows into its new place ---------- */
  if ('onpageswap' in window && !reduce) {
    let card = null;
    const cover = document.querySelector('.cover');
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href]');
      const item = a && /\/news\/[^/]+\/$/.test(a.href) && a.closest('li');
      const img = item && item.querySelector('.shot:not(.shot--logo) img');
      card = img ? { img, href: a.href } : null;
    });
    window.addEventListener('pageswap', (e) => {
      if (!e.viewTransition) return;
      const box = card && card.img.getBoundingClientRect();
      const seen = box && box.bottom > 0 && box.top < window.innerHeight;
      if (!seen || !e.activation || e.activation.entry.url !== card.href) { e.viewTransition.skipTransition(); return; }
      if (cover) cover.style.viewTransitionName = 'none';
      card.img.style.viewTransitionName = 'cover';
    });
    window.addEventListener('pageshow', () => {
      if (card) card.img.style.viewTransitionName = '';
      if (cover) cover.style.viewTransitionName = '';
      card = null;
    });
  }

  /* ---------- Geography: the capital next to the pointer ---------- */
  const geo = document.querySelector('.geo');
  if (geo && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const peek = document.createElement('div');
    peek.className = 'peek';
    peek.setAttribute('aria-hidden', 'true');
    document.body.append(peek);
    const shots = new Map();
    geo.querySelectorAll('a').forEach((a) => {
      const slug = a.href.split('/').at(-2);
      const show = (e) => {
        if (e.pointerType !== 'mouse') return;
        if (!shots.has(slug)) {
          const img = new Image();
          img.alt = '';
          img.sizes = '300px';
          img.srcset = `${base}img/photo/city-${slug}-360.webp 360w, ${base}img/photo/city-${slug}-900.webp 900w`;
          peek.append(img);
          shots.set(slug, img);
        }
        shots.forEach((img, key) => img.classList.toggle('is-on', key === slug));
        peek.classList.add('is-on');
      };
      a.addEventListener('pointerenter', show);
      a.addEventListener('pointerleave', () => peek.classList.remove('is-on'));
      a.addEventListener('pointermove', (e) => {
        // Above the pointer, so that the names below stay readable
        const x = Math.min(window.innerWidth - 300 - 90, e.clientX + 18);
        const y = e.clientY - 169 - 18;
        peek.style.transform = `translate(${x}px, ${y < 60 ? e.clientY + 28 : y}px)`;
      });
    });
    window.addEventListener('scroll', () => peek.classList.remove('is-on'), { passive: true });
  }

  /* ---------- Media page on phones: the block in the middle takes its colour ---------- */
  const brands = document.querySelectorAll('.mb');
  if (brands.length && window.matchMedia('(hover: none)').matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle('is-now', e.isIntersecting)), { rootMargin: '-45% 0px -45% 0px' });
    brands.forEach((el) => io.observe(el));
  }

  /* ---------- Search ---------- */
  const find = document.getElementById('find');
  if (find && find.showModal) {
    const input = document.getElementById('find-input');
    const list = document.getElementById('find-list');
    const note = document.getElementById('find-note');
    const tidy = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/\u00a0/g, ' ');
    // Russian endings change: compare words without them
    const stem = (w) => (w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w);
    const starts = (text, w) => text.startsWith(w) || new RegExp(`[^a-zа-я0-9]${w}`).test(text);
    let data = null;
    let active = -1;
    const load = () => {
      if (!data) {
        data = fetch(`${base}search.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then((rows) => rows.map(([t, u, k, d, x, p]) => ({ t, u, k, d, p, lt: tidy(t), ld: tidy(d), lx: tidy(x) })));
        data.catch(() => { data = null; });
      }
      return data;
    };
    const mark = (el, text, words) => {
      const re = words.length ? new RegExp(`(^|[^a-zа-яё0-9])((?:${words.map((w) => w.replace(/е/g, '[её]')).join('|')})[a-zа-яё0-9]*)`, 'gi') : null;
      let from = 0;
      if (re) {
        for (const m of text.matchAll(re)) {
          const a = m.index + m[1].length;
          el.append(text.slice(from, a));
          const b = document.createElement('mark');
          b.textContent = m[2];
          el.append(b);
          from = a + m[2].length;
        }
      }
      el.append(text.slice(from));
    };
    const choose = (i) => {
      const items = Array.from(list.children);
      active = items.length ? (i + items.length) % items.length : -1;
      items.forEach((li, n) => li.setAttribute('aria-selected', String(n === active)));
      if (active < 0) { input.removeAttribute('aria-activedescendant'); return; }
      input.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    };
    let turn = 0;
    const search = async () => {
      const mine = ++turn;
      const words = (tidy(input.value).match(/[a-zа-я0-9]+/g) || []).map(stem);
      if (!words.length || words.join('').length < 2) {
        list.replaceChildren(); note.textContent = ''; input.setAttribute('aria-expanded', 'false'); choose(0);
        return;
      }
      let rows;
      try { rows = await load(); } catch { note.textContent = 'Поиск не загрузился. Проверьте интернет и попробуйте ещё раз.'; return; }
      if (mine !== turn) return;
      const order = { Страница: 5, Медиа: 5, Услуга: 5, Страна: 5, Команда: 4, Тема: 3, Новость: 0 };
      const found = [];
      rows.forEach((r, i) => {
        let score = 0;
        for (const w of words) {
          const s = starts(r.lt, w) ? 20 : starts(r.ld, w) ? 6 : starts(r.lx, w) ? 1 : 0;
          if (!s) return;
          score += s;
        }
        found.push({ r, i, score: score + order[r.k] });
      });
      found.sort((a, b) => b.score - a.score || a.i - b.i);
      list.replaceChildren(...found.slice(0, 8).map(({ r }, i) => {
        const li = document.createElement('li');
        li.id = `find-${i}`;
        li.setAttribute('role', 'option');
        const a = document.createElement('a');
        a.href = base + r.u;
        a.tabIndex = -1;
        const [k, b, d] = ['small', 'b', 'span'].map((t) => document.createElement(t));
        k.textContent = r.k;
        mark(b, r.t, words);
        mark(d, r.d, words);
        a.append(k, b, d);
        if (r.p) {
          const img = new Image(168, 168);
          img.alt = '';
          img.decoding = 'async';
          img.src = `${base}img/find/${r.p}.webp`;
          a.append(img);
        }
        li.append(a);
        return li;
      }));
      input.setAttribute('aria-expanded', String(found.length > 0));
      note.textContent = found.length ? (found.length > 8 ? `Найдено: ${found.length}. Показаны первые 8` : `Найдено: ${found.length}`) : 'Ничего не нашлось. Попробуйте другое слово.';
      choose(0);
    };
    const openers = document.querySelectorAll('[data-find]');
    openers.forEach((b) => {
      b.addEventListener('pointerenter', () => load().catch(() => {}), { once: true });
      b.addEventListener('click', () => { find.showModal(); input.focus(); input.select(); load().catch(() => {}); });
    });
    find.querySelector('.find-close').addEventListener('click', () => find.close());
    find.addEventListener('click', (e) => {
      if (e.target === find) find.close(); // the dim area
      if (e.target.closest('.find-list a')) { find.close(); if (menu.classList.contains('is-open')) setMenu(false); }
    });
    input.addEventListener('input', search);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); choose(active + (e.key === 'ArrowDown' ? 1 : -1)); }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); find.close(); }
    });
    find.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.stopPropagation(); }); // the menu behind stays
    find.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      list.children[active]?.querySelector('a').click();
    });
  }

  /* ---------- 404: every press tells where else the page may be ---------- */
  const lost = document.querySelector('.lost');
  if (lost) {
    const more = lost.querySelector('.lost-more');
    const sets = [lost.querySelectorAll('.lost-joke'), lost.querySelectorAll('.lost-pic')];
    let n = 0;
    more.hidden = false;
    more.addEventListener('click', () => {
      n = (n + 1) % sets[0].length;
      sets.forEach((set) => set.forEach((e, k) => e.classList.toggle('is-on', k === n)));
      sets[1].forEach((e, k) => e.classList.toggle('is-hop', k === n));
    });
  }
})();
