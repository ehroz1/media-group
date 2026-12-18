/* WE Media Group — v5 interactions
   GSAP + ScrollTrigger + Lenis. */
(() => {
  'use strict';

  const gsap = window.gsap;
  const ST = window.ScrollTrigger;
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!gsap || !ST) { root.classList.remove('js'); return; }
  gsap.registerPlugin(ST);

  const ALPHA = 'power1.out';          // cubic-bezier(.25,.46,.45,.94)
  const STAG = 0.03125;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const rem = (v) => v * parseFloat(getComputedStyle(root).fontSize);
  const isDesk = () => window.innerWidth >= 1200;
  const isTouch = window.matchMedia('(hover: none)').matches;

  /* ---------------------------------------------------------
     Smooth scroll
     --------------------------------------------------------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ST.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  const stopScroll = () => { lenis ? lenis.stop() : (document.body.style.overflow = 'hidden'); };
  const startScroll = () => { lenis ? lenis.start() : (document.body.style.overflow = ''); };

  /* ---------------------------------------------------------
     Text splitting (chars inside words; or lines)
     --------------------------------------------------------- */
  function splitChars(el) {
    if (el._chars) return el._chars;
    const chars = [];
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span');
            w.className = 'w';
            Array.from(part).forEach((ch) => {
              const c = document.createElement('span');
              c.className = 'c';
              c.textContent = ch;
              w.appendChild(c);
              chars.push(c);
            });
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('b10')) {
          walk(n);
        }
      });
    };
    walk(el);
    el._chars = chars;
    return chars;
  }

  function splitLines(el) {
    if (!el._raw) el._raw = el.textContent.replace(/\s+/g, ' ').trim();
    el.textContent = '';
    const words = el._raw.split(' ').map((t) => {
      const s = document.createElement('span');
      s.textContent = t + ' ';
      el.appendChild(s);
      return s;
    });
    const lines = [];
    let top = null;
    words.forEach((w) => {
      const t = w.offsetTop;
      if (top === null || Math.abs(t - top) > 2) { lines.push([]); top = t; }
      lines[lines.length - 1].push(w.textContent);
    });
    el.textContent = '';
    return lines.map((ws) => {
      const l = document.createElement('span');
      l.className = 'l';
      l.textContent = ws.join('').trimEnd();
      el.appendChild(l);
      return l;
    });
  }

  /* flip-in: chars rotateX 90 -> 0 from the baseline */
  const hideChars = (chars) => gsap.set(chars, { autoAlpha: 0, rotateX: 90, transformOrigin: '50% 100%' });
  const flipIn = (chars, opts = {}) => {
    const tl = gsap.timeline(opts);
    tl.to(chars, { autoAlpha: 1, duration: 0.4, ease: ALPHA, stagger: STAG }, 0)
      .to(chars, { rotateX: 0, duration: 0.8, ease: 'expo.out', stagger: STAG }, 0);
    return tl;
  };

  /* fit giant one-liners to their container width */
  const fitEls = $$('[data-fit]');
  const fitText = () => fitEls.forEach((el) => {
    el.style.fontSize = '';
    const avail = el.parentElement.clientWidth;
    const cs = getComputedStyle(el);
    const r = document.createRange(); r.selectNodeContents(el);
    const w = r.getBoundingClientRect().width;
    if (w > 0) el.style.fontSize = (parseFloat(cs.fontSize) * avail / w * 0.995) + 'px';
  });

  /* ---------------------------------------------------------
     Woven links: bar slides between alternating letters
     --------------------------------------------------------- */
  $$('.lnk').forEach((el) => {
    const label = el.textContent.trim();
    el.textContent = '';
    const bg = document.createElement('span');
    bg.className = 'lnk__bg';
    const t = document.createElement('span');
    t.className = 'lnk__t';
    t.textContent = label;
    el.append(bg, t);
    const chars = splitChars(t);
    chars.forEach((c, i) => { if (i % 2 === 0) c.classList.add('even'); });
    el._chars = chars;

    const cc = el.classList.contains('lnk--cc');
    let busy = false, inside = false, timer = null;
    const enter = () => {
      inside = true; clearTimeout(timer);
      if (busy || isTouch) return;
      busy = true;
      gsap.killTweensOf(bg);
      gsap.timeline({ onComplete: () => { busy = false; if (!inside) leave(); } })
        .set(bg, { transformOrigin: 'left' })
        .to(bg, { scaleX: 1, duration: 0.6, ease: 'power3.inOut' })
        .call(() => { if (cc) t.style.color = 'var(--cc, var(--gray))'; }, null, 0.1);
    };
    const leave = () => {
      inside = false;
      if (busy || isTouch) return;
      timer = setTimeout(() => {
        busy = true;
        gsap.timeline({ onComplete: () => { busy = false; if (inside) enter(); } })
          .set(bg, { transformOrigin: 'right' })
          .to(bg, { scaleX: 0, duration: 0.6, ease: 'power3.inOut' })
          .call(() => { if (cc) t.style.color = ''; }, null, 0.3);
      }, 200);
    };
    el.addEventListener('mouseenter', enter);
    el.addEventListener('mouseleave', leave);
  });

  /* ---------------------------------------------------------
     3D rolling buttons
     --------------------------------------------------------- */
  $$('.btn').forEach((el) => {
    const label = el.textContent.trim();
    el.innerHTML = '';
    const mk = (cls) => { const s = document.createElement('span'); s.className = cls; s.textContent = label; return s; };
    el.append(mk('btn__side btn__side--b'), mk('btn__face'), mk('btn__side btn__side--a'));
    const before = el.children[0], after = el.children[2];
    const setH = () => el.style.setProperty('--h', el.offsetHeight + 'px');
    setH();
    window.addEventListener('resize', setH);
    gsap.set(el, { transformPerspective: 800 });
    let dir = 0;
    const swap = () => {
      if (dir < 0) { gsap.set(after, { autoAlpha: 0 }); gsap.set(before, { autoAlpha: 1 }); }
      else { gsap.set(after, { autoAlpha: 1 }); gsap.set(before, { autoAlpha: 0 }); }
    };
    el.addEventListener('mouseenter', (e) => {
      if (isTouch) return;
      const r = el.getBoundingClientRect();
      dir = e.clientY < r.top + r.height / 2 ? -90 : 90;
      swap();
      gsap.killTweensOf(el, 'rotateX');
      gsap.to(el, { rotateX: dir, duration: 0.6, ease: 'expo.out' });
    });
    el.addEventListener('mouseleave', () => {
      if (isTouch) return;
      swap();
      gsap.killTweensOf(el, 'rotateX');
      gsap.to(el, { rotateX: 0, duration: 0.8, ease: 'expo.inOut' });
    });
  });

  /* ---------------------------------------------------------
     Generic scroll titles + paragraphs
     --------------------------------------------------------- */
  const specialTitles = new Set([$('.cover__h1')]);
  $$('.title').forEach((el) => {
    if (specialTitles.has(el)) return;
    const chars = splitChars(el);
    if (reduce) return;
    hideChars(chars);
    ST.create({ trigger: el, start: 'top 88%', once: true, onEnter: () => flipIn(chars) });
  });

  const paras = $$('[data-para]');
  const initParas = () => {
    paras.forEach((el) => {
      const lines = splitLines(el);
      el._lines = lines;
      if (reduce || el._shown) return;
      gsap.set(lines, { alpha: 0 });
      if (el._st) el._st.kill();
      el._st = ST.create({
        trigger: el, start: 'top 90%', once: true,
        onEnter: () => { el._shown = true; gsap.to(lines, { alpha: 1, duration: 0.8, ease: ALPHA, stagger: { amount: 0.2 } }); }
      });
    });
  };
  initParas();

  /* ---------------------------------------------------------
     Parallax media
     --------------------------------------------------------- */
  $$('.parallax').forEach((el) => {
    const img = el.querySelector('img');
    if (!img || reduce) return;
    const strength = parseFloat(el.dataset.strength || 8);
    const off = () => el.getBoundingClientRect().height / strength * (Math.min(window.innerWidth, 1440) / 1440);
    const apply = () => {
      const o = off();
      img.style.height = `calc(100% + ${o}px)`;
      img.style.marginTop = `-${o / 2}px`;
      img.style.position = img.style.position || '';
      return o;
    };
    apply();
    gsap.fromTo(img, { y: () => -off() / 2 }, {
      y: () => off() / 2, ease: 'none',
      scrollTrigger: { trigger: el, scrub: true, invalidateOnRefresh: true, start: 'top bottom', end: 'bottom top', onRefresh: apply }
    });
  });

  /* ---------------------------------------------------------
     COVER
     --------------------------------------------------------- */
  const cover = $('.cover');
  const coverImg = $('.cover__media img');
  const linesWrap = $('.cover__lines');
  const h1 = $('.cover__h1');
  const h1Chars = splitChars(h1);
  const setFirstH = () => root.style.setProperty('--first-h', ($('.cover__first').offsetHeight + rem(2)) + 'px');
  setFirstH();

  if (!reduce) {
    gsap.to(coverImg, {
      y: () => window.innerHeight / 4 * (Math.min(window.innerWidth, 1440) / 1440), ease: 'none',
      scrollTrigger: { trigger: '.cover__media', start: 'top top', end: 'bottom top', scrub: true, invalidateOnRefresh: true }
    });
  }

  // sticky stacked lines with flanking images
  const lines = $$('.cover__line').map((el) => {
    const text = $('.cover__text', el);
    return { el, chars: splitChars(text), imgs: $$('.cover__imgs i', el) };
  });
  let active = -1;
  const lineTargets = (l) => [...l.imgs.slice(0, l.imgs.length / 2), ...l.chars, ...l.imgs.slice(l.imgs.length / 2)];
  const showLine = (i) => {
    const prev = lines[active];
    if (prev && prev.imgs.length) { gsap.killTweensOf(prev.imgs, 'autoAlpha'); gsap.to(prev.imgs, { autoAlpha: 0, duration: 0.2, ease: ALPHA }); }
    active = i;
    const t = lineTargets(lines[i]);
    gsap.killTweensOf(t, 'autoAlpha,rotateX');
    gsap.timeline()
      .set(t, { autoAlpha: 0, rotateX: 90, transformOrigin: '50% 100%' })
      .to(t, { autoAlpha: 1, duration: 0.4, ease: ALPHA, stagger: STAG }, 0)
      .to(t, { rotateX: 0, duration: 0.8, ease: 'expo.out', stagger: STAG }, 0);
  };
  const hideLine = (i) => {
    const t = lineTargets(lines[i]);
    gsap.killTweensOf(t, 'autoAlpha');
    gsap.to(t, { autoAlpha: 0, duration: 0.2, ease: ALPHA });
    active = i - 1;
    const prev = lines[active];
    if (prev && prev.imgs.length) gsap.to(prev.imgs, { autoAlpha: 1, duration: 0.3, ease: ALPHA });
  };

  if (!reduce) {
    lines.forEach((l) => hideChars(lineTargets(l)));
    ST.matchMedia({
      '(min-width: 1200px)': () => {
        const track = $('.cover__track');
        const n = lines.length;
        const st = ST.create({
          trigger: track, start: 'top 55%', end: 'bottom bottom',
          onUpdate: (self) => {
            const idx = Math.min(n - 1, Math.floor(self.progress * (n + 0.35)));
            while (active < idx) showLine(active + 1);
            while (active > idx && active >= 0) hideLine(active);
          },
          onLeaveBack: () => { while (active >= 0) hideLine(active); }
        });
        return () => st.kill();
      },
      '(max-width: 1199px)': () => {
        const sts = lines.map((l) => ST.create({ trigger: l.el, start: 'top 85%', once: true, onEnter: () => flipIn(l.chars) }));
        return () => sts.forEach((s) => s.kill());
      }
    });
    gsap.set(['.cover__buttons'], { autoAlpha: 0 });
    ST.create({ trigger: '.cover__buttons', start: 'top 85%', onEnter: () => gsap.to('.cover__buttons', { autoAlpha: 1, duration: 0.4, ease: ALPHA }), onLeaveBack: () => gsap.to('.cover__buttons', { autoAlpha: 0, duration: 0.2, ease: ALPHA }) });
  }

  const coverAppear = () => {
    const tl = gsap.timeline({ onComplete: () => ST.refresh() });
    tl.to(linesWrap, { y: 0, duration: 1, ease: 'expo.inOut' })
      .add(flipIn(h1Chars), '-=0.25');
    $$('[data-appear]').forEach((el) => {
      const d = parseFloat(el.dataset.appear) || 0;
      tl.add(flipIn(el._chars), d);
    });
    return tl;
  };

  /* ---------------------------------------------------------
     LOADER — "WE [medias] MEDIA / GROUP"
     --------------------------------------------------------- */
  const loader = $('.loader');
  const fade = $('.fade');

  function runLoader() {
    root.classList.add('is-loading');
    stopScroll();
    window.scrollTo(0, 0);

    const W = window.innerWidth, H = window.innerHeight;
    const desk = isDesk();
    const ph = (desk ? $('.loader__ph--desktop') : $('.loader__ph--mobile')).getBoundingClientRect();
    const wrap = $('.loader__medias');
    const medias = $$('.loader__media', loader);
    const last = medias[medias.length - 1];
    const others = medias.slice(0, -1);
    const titles = $$('.loader__title', loader).map((el) => ({ el, b: el.getBoundingClientRect(), chars: splitChars(el) }));

    // place medias inside the placeholder
    others.forEach((m) => gsap.set(m, { top: ph.top, left: ph.left, width: ph.width, height: ph.height }));
    const scale = Math.max(ph.height / H, ph.width / W) + 0.25;
    gsap.set(last, { x: ph.left + ph.width / 2 - W / 2, y: ph.top + ph.height / 2 - H / 2 });
    gsap.set($('img', last), { scale });
    const phInset = `inset(${ph.top}px ${W - ph.right}px ${H - ph.bottom}px ${ph.left}px round 1rem)`;
    gsap.set(wrap, {
      autoAlpha: 0,
      clipPath: desk
        ? `inset(${ph.top}px ${W / 2}px ${H - ph.bottom}px ${W / 2}px round 1rem)`
        : `inset(${ph.top + ph.height / 2}px ${W - ph.right}px ${H - ph.top - ph.height / 2}px ${ph.left}px round 1rem)`
    });

    titles.forEach((t) => hideChars(t.chars));
    if (desk) {
      const a = titles[0].b.width + titles[1].b.width;
      const g = rem(2.5);
      gsap.set(titles[0].el, { x: W / 2 - titles[0].b.left - a / 2 - g });
      gsap.set(titles[1].el, { x: W / 2 - titles[1].b.right + a / 2 + g });
    } else {
      gsap.set([titles[0].el, titles[1].el], { y: ph.height / 2 });
      gsap.set(titles[2].el, { y: -ph.height / 2 });
    }

    // lines wrapper waits below for the reveal
    gsap.set(linesWrap, { y: $('.cover__first').offsetHeight + rem(2) });
    hideChars(h1Chars);
    $$('[data-appear]').forEach((el) => hideChars(el._chars));

    const tl = gsap.timeline({ delay: 0.2 });
    tl.to(fade, { autoAlpha: 0, duration: 0.4, ease: ALPHA }, 0);
    titles.forEach((t, i) => tl.add(flipIn(t.chars), i * 0.2));

    // flicker through the medias over ~2s
    const flick = gsap.timeline();
    const step = 2 / medias.length;
    medias.forEach((m, i) => {
      flick.set(medias, { autoAlpha: 0 }, i * step);
      flick.set(m, { autoAlpha: 1 }, i * step);
    });
    tl.add(flick, 0.5);
    tl.to(wrap, { clipPath: phInset, duration: 1.4, ease: 'expo.inOut' }, 0.5)
      .to(wrap, { autoAlpha: 1, duration: 0.4, ease: ALPHA }, 0.9)
      .to(titles.map((t) => t.el), { x: 0, y: 0, duration: 1.4, ease: 'expo.inOut' }, 0.5);

    // expand the last frame into the cover
    tl.to(wrap, { clipPath: 'inset(0px 0px 0px 0px round 0rem)', duration: 1.4, ease: 'expo.inOut' }, '+=0.4')
      .to(last, { x: 0, y: 0, duration: 1.4, ease: 'expo.inOut' }, '<')
      .to($('img', last), { scale: 1, duration: 1.4, ease: 'expo.inOut' }, '<')
      .call(() => {
        loader.remove();
        root.classList.remove('is-loading');
        coverAppear().eventCallback('onComplete', () => { startScroll(); ST.refresh(); });
      });
  }

  /* ---------------------------------------------------------
     Roles — hover services with clip-path reveal
     --------------------------------------------------------- */
  ST.matchMedia({
    '(min-width: 1200px)': () => {
      const titles = $$('.svc__title');
      const panels = titles.map((t) => $(`.svc__panel[data-i="${t.dataset.i}"]`));
      const items = titles.map((title, i) => {
        const panel = panels[i];
        const p = $('.svc__p', panel);
        const pl = splitLines(p);
        return { title, panel, clip: $('.svc__clip', panel), img: $('.svc__clip img', panel), media: $('.svc__media', panel), p, pl };
      });
      let cur = -1, tl = null;
      const activate = (idx, instant = false) => {
        if (cur === idx) return;
        cur = idx;
        if (tl) tl.kill();
        tl = gsap.timeline();
        items.forEach((it, i) => {
          it.title.classList.toggle('is-active', i === idx);
          if (i === idx) {
            const b = it.media.getBoundingClientRect();
            if (!instant) {
              tl.set(it.panel, { autoAlpha: 1, pointerEvents: 'auto' }, 0)
                .set(it.clip, { clipPath: `inset(${b.height / 2}px ${b.width / 2}px round 1rem)` }, 0)
                .set(it.img, { scale: 0.75 }, 0)
                .set(it.pl, { alpha: 0 }, 0);
            } else {
              tl.set(it.panel, { autoAlpha: 1, pointerEvents: 'auto' }, 0);
            }
            tl.to(it.clip, { clipPath: 'inset(0px 0px round 1rem)', duration: instant ? 0 : 1, ease: 'expo.inOut' }, 0)
              .to(it.img, { scale: 1, duration: instant ? 0 : 1, ease: 'expo.inOut' }, 0)
              .to(it.pl, { alpha: 1, duration: instant ? 0 : 0.8, ease: ALPHA, stagger: { amount: instant ? 0 : 0.2 } }, instant ? 0 : 0.6)
              .to(it.title, { autoAlpha: 1, duration: instant ? 0 : 0.4, ease: ALPHA }, 0);
          } else {
            tl.set(it.panel, { pointerEvents: 'none' }, 0)
              .to(it.panel, { autoAlpha: 0, duration: instant ? 0 : 0.2, ease: ALPHA }, 0)
              .to(it.title, { autoAlpha: 0.1, duration: instant ? 0 : 0.4, ease: ALPHA }, 0);
          }
        });
      };
      items.forEach((it, i) => it.title.addEventListener('mouseenter', () => activate(i)));
      activate(0, true);
      // first reveal of the block
      const chars = titles.map((t) => splitChars(t));
      if (!reduce) {
        chars.forEach((c) => hideChars(c));
        ST.create({ trigger: '.svc__desk', start: 'top 75%', once: true, onEnter: () => chars.forEach((c, i) => flipIn(c, { delay: i * 0.12 })) });
      }
      return () => { if (tl) tl.kill(); };
    }
  });

  /* ---------------------------------------------------------
     Works — sticky media stack (scale in / scale out)
     --------------------------------------------------------- */
  const works = $('.works');
  const wTitle = $('.works__title');
  const wl = $('.works__l'), wr = $('.works__r');
  const wlChars = splitChars(wl);
  const wrWords = (() => { splitChars(wr); return $$('.w', wr); })();
  if (!reduce) {
    hideChars(wlChars);
    gsap.set(wrWords, { autoAlpha: 0, rotateX: 90, transformOrigin: '50% 100%' });
    gsap.set($$('.c', wr), { clearProps: 'all' });
    ST.create({
      trigger: works, start: () => (isDesk() ? 'top top' : 'top 70%'), once: true,
      onEnter: () => {
        flipIn(wlChars);
        wrWords.forEach((w, i) => gsap.timeline({ delay: i * 0.1 + 0.2 })
          .to(w, { autoAlpha: 1, duration: 0.4, ease: ALPHA }, 0)
          .to(w, { rotateX: 0, duration: 0.8, ease: 'expo.out' }, 0));
      }
    });
  }
  ST.matchMedia({
    '(min-width: 1200px) and (min-height: 600px)': () => {
      if (reduce) return;
      const items = $$('.work', works);
      const tH = () => wTitle.offsetHeight;
      const wH = () => items[0].offsetHeight;
      const anims = [];
      anims.push(gsap.to(wTitle, {
        autoAlpha: 0, ease: 'none',
        scrollTrigger: { trigger: works, scrub: true, invalidateOnRefresh: true, start: () => `${tH()}px bottom`, end: () => `${tH()}px center` }
      }));
      items.forEach((w, i) => {
        const inner = $('.work__in', w);
        anims.push(gsap.fromTo(inner, { scale: 1.25 }, {
          scale: 1, ease: 'none',
          scrollTrigger: { trigger: works, scrub: true, invalidateOnRefresh: true, start: () => `${tH() + i * wH()}px bottom`, end: () => `${tH() + i * wH()}px top` }
        }));
        if (i < items.length - 1) {
          anims.push(gsap.fromTo(inner, { scale: 1, autoAlpha: 1 }, {
            scale: 0.75, autoAlpha: 0, ease: 'none', immediateRender: false,
            scrollTrigger: { trigger: works, scrub: true, invalidateOnRefresh: true, start: () => `${tH() + i * wH()}px top`, end: () => `${tH() + (i + 1) * wH()}px top` }
          }));
        }
      });
      return () => anims.forEach((a) => { a.scrollTrigger && a.scrollTrigger.kill(); a.kill(); gsap.set($$('.work__in'), { clearProps: 'all' }); gsap.set(wTitle, { clearProps: 'all' }); });
    }
  });

  /* ---------------------------------------------------------
     Trust — infinite draggable logo tracks
     --------------------------------------------------------- */
  const slider = $('.slider');
  if (slider) {
    const tracks = $$('.slider__track', slider).map((t) => {
      const items = Array.from(t.children);
      items.forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t.appendChild(c); });
      items.forEach((li) => { const c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); t.appendChild(c); });
      return { el: t, dir: parseFloat(t.dataset.dir), x: 0, w: 0, hover: false };
    });
    const measure = () => tracks.forEach((t) => { t.w = t.el.scrollWidth / 3; });
    measure();
    window.addEventListener('resize', measure);
    tracks.forEach((t) => {
      t.el.addEventListener('mouseenter', () => { t.hover = true; });
      t.el.addEventListener('mouseleave', () => { t.hover = false; });
    });
    let drag = false, lastX = 0, vel = 0, inView = false;
    ST.create({ trigger: slider, start: 'top bottom', end: 'bottom top', onToggle: (s) => { inView = s.isActive; } });
    const down = (x) => { drag = true; lastX = x; slider.classList.add('is-drag'); };
    const move = (x) => { if (!drag) return; vel = (x - lastX); lastX = x; tracks.forEach((t) => { t.x += vel; }); };
    const up = () => { drag = false; slider.classList.remove('is-drag'); };
    slider.addEventListener('mousedown', (e) => down(e.clientX));
    window.addEventListener('mousemove', (e) => move(e.clientX));
    window.addEventListener('mouseup', up);
    slider.addEventListener('touchstart', (e) => down(e.touches[0].clientX), { passive: true });
    slider.addEventListener('touchmove', (e) => move(e.touches[0].clientX), { passive: true });
    slider.addEventListener('touchend', up);
    gsap.ticker.add((time, dt) => {
      if (!inView || reduce) return;
      const k = dt / 16.67;
      if (!drag) vel *= 0.92;
      tracks.forEach((t) => {
        const speed = t.hover ? 0.15 : 0.6;
        if (!drag) t.x += (t.dir * speed + vel) * k;
        if (t.x <= -t.w) t.x += t.w;
        if (t.x > 0) t.x -= t.w;
        t.el.style.transform = `translate3d(${t.x}px,0,0)`;
      });
    });
  }

  /* ---------------------------------------------------------
     Footer — parallax inner + lines slide out from the centre
     --------------------------------------------------------- */
  const footer = $('.footer');
  if (footer && !reduce) {
    const inner = $('.footer__inner', footer);
    const left = $('.footer__left', footer), right = $('.footer__right', footer);
    const mediaWrap = $('.footer__media', footer), mediaImg = $('.footer__media img', footer);
    const btn = $('.footer__btn', footer);
    const lc = splitChars(left), rc = splitChars(right);

    ST.matchMedia({
      '(min-width: 1200px) and (min-height: 700px)': () => {
        const a = gsap.from(inner, { yPercent: -50, ease: 'none', scrollTrigger: { trigger: footer, scrub: true, start: 'top bottom', end: 'bottom bottom' } });
        return () => { a.scrollTrigger.kill(); a.kill(); gsap.set(inner, { clearProps: 'all' }); };
      }
    });

    hideChars([...lc, ...rc]);
    const b = () => mediaWrap.getBoundingClientRect();
    gsap.set(mediaWrap, { clipPath: `inset(${b().height / 2}px ${b().width / 2}px round 1rem)` });
    gsap.set(mediaImg, { scale: 0.75 });
    gsap.set(btn, { autoAlpha: 0, y: rem(4) });

    ST.create({
      trigger: footer, start: 'top 50%', once: true,
      onEnter: () => {
        const fb = footer.getBoundingClientRect();
        const cx = fb.width / 2;
        const tl = gsap.timeline();
        if (isDesk()) {
          const lb = left.getBoundingClientRect(), rb = right.getBoundingClientRect();
          gsap.set(left, { x: cx - (lb.left + lb.width) - rem(2.5) + (lb.width - lb.width) });
          gsap.set(right, { x: cx - rb.left + rem(2.5) });
          tl.to([left, right], { x: 0, duration: 1.4, ease: 'expo.inOut', stagger: 0.0625 }, 0);
        }
        tl.add(flipIn(lc), 0).add(flipIn(rc), 0)
          .fromTo(mediaWrap, { clipPath: `inset(${b().height / 2}px ${b().width / 2}px round 1rem)` }, { clipPath: 'inset(0px 0px round 1rem)', duration: 1.4, ease: 'expo.inOut' }, 0.1)
          .to(mediaImg, { scale: 1, duration: 1.4, ease: 'expo.inOut' }, '<')
          .to(btn, { autoAlpha: 1, duration: 0.4, ease: ALPHA }, 0.3)
          .to(btn, { y: 0, duration: 1.4, ease: 'expo.inOut' }, 0.3);
      }
    });
  }

  /* ---------------------------------------------------------
     Menu
     --------------------------------------------------------- */
  const menu = $('#menu');
  const openBtn = $('#menu-open');
  const closeBtn = $('#menu-close');
  const navLinks = $$('.menu__nav .lnk');
  let menuOpen = false, menuTl = null;
  const setMenu = (open) => {
    if (open === menuOpen) return;
    menuOpen = open;
    openBtn.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    if (menuTl) menuTl.kill();
    menuTl = gsap.timeline();
    if (open) {
      stopScroll();
      const chars = navLinks.map((l) => l._chars);
      menuTl.set(menu, { visibility: 'visible' })
        .fromTo(menu, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut' })
        .add(() => { chars.forEach((c) => hideChars(c)); }, 0)
        .add(() => { chars.forEach((c, i) => flipIn(c, { delay: i * 0.05 })); }, 0.45)
        .fromTo('.menu__cols', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, ease: ALPHA }, 0.8);
    } else {
      menuTl.to(menu, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'expo.inOut' })
        .set(menu, { visibility: 'hidden' });
      startScroll();
    }
  };
  openBtn.addEventListener('click', () => setMenu(true));
  closeBtn.addEventListener('click', () => setMenu(false));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) { setMenu(false); openBtn.focus(); } });

  /* ---------------------------------------------------------
     Resize — re-split paragraph lines
     --------------------------------------------------------- */
  let lastW = window.innerWidth;
  let rt = null;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      setFirstH();
      fitText();
      if (window.innerWidth !== lastW) {
        lastW = window.innerWidth;
        paras.forEach((el) => { const ls = splitLines(el); if (!reduce && !el._shown) gsap.set(ls, { alpha: 0 }); });
      }
      ST.refresh();
    }, 200);
  });

  /* ---------------------------------------------------------
     Boot
     --------------------------------------------------------- */
  const boot = () => {
    if (reduce) {
      loader && loader.remove();
      fade && fade.remove();
      return;
    }
    runLoader();
  };
  const ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  const imgs = $$('.loader img').map((i) => (i.complete ? Promise.resolve() : new Promise((r) => { i.onload = i.onerror = r; })));
  Promise.race([Promise.all([ready, ...imgs]), new Promise((r) => setTimeout(r, 4000))]).then(() => {
    fitText();
    setFirstH();
    initParas();
    boot();
  });
})();
