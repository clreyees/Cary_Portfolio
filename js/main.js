/* ==========================================================================
   Cary Reyes, portfolio motion and interaction
   --------------------------------------------------------------------------
   Content lives in the HTML files. You should only need to touch SETTINGS.
   Libraries (loaded from a CDN in each HTML file): GSAP, ScrollTrigger,
   SplitText and Lenis. If they fail to load, the site still works: it just
   doesn't move.
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     SETTINGS: safe to edit
     ------------------------------------------------------------------------ */
  const SETTINGS = {
    // Smooth scroll: lower is smoother and slower (0 to 1)
    lenisLerp: 0.08,

    // How long the hero stays pinned, in viewport heights
    heroPinLength: 1.5,

    // Parallax speed for images (1 = normal scroll speed)
    parallaxSpeed: 0.85,

    // Optional scroll-scrubbed image sequence in the hero, like a video you
    // scroll through. Export frames as sequence/001.webp, 002.webp ... then
    // set enabled: true and frameCount to the number of frames.
    heroSequence: {
      enabled: false,
      path: 'sequence/',
      frameCount: 120,
      extension: 'webp',
      padLength: 3,
    },

    // Clock in the header
    timeZone: 'Europe/London',
  };

  // Forms: your Google Apps Script web app URL (it ends in /exec). The
  // contact form and the free email audit form both save to your private
  // Google Sheet through it, and email you a copy. See "Forms" in README.md.
  // Until it's set, the forms open the visitor's own email app instead.
  const FORMS_ENDPOINT = 'YOUR_APPS_SCRIPT_URL';
  const formsEndpoint = /^https:\/\//.test(FORMS_ENDPOINT) ? FORMS_ENDPOINT : '';


  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  const html = document.documentElement;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerMQ = window.matchMedia('(hover: hover) and (pointer: fine)');

  let lenis = null;


  /* ------------------------------------------------------------------------
     Works without any library
     ------------------------------------------------------------------------ */

  // London clock: "LONDON 14:32 GMT" (switches to BST in summer)
  function initClock() {
    const clocks = $$('[data-clock]');
    if (!clocks.length) return;
    const zones = $$('[data-clock-zone]');
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone: SETTINGS.timeZone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZoneName: 'short',
      });
    } catch (e) {
      return;
    }
    const tick = () => {
      const parts = fmt.formatToParts(new Date());
      const get = (type) => (parts.find((p) => p.type === type) || {}).value || '';
      const time = `${get('hour')}:${get('minute')}`;
      clocks.forEach((el) => {
        el.textContent = time;
        if (el.tagName === 'TIME') el.setAttribute('datetime', time);
      });
      zones.forEach((el) => { el.textContent = get('timeZoneName'); });
    };
    tick();
    // Align to the start of the next minute, then tick every minute
    setTimeout(() => { tick(); setInterval(tick, 60000); }, (60 - new Date().getSeconds()) * 1000);
  }

  function initYear() {
    $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
  }

  // Header: hides on scroll down, returns on scroll up
  function initHeader() {
    const header = $('[data-header]');
    if (!header) return;
    let lastY = window.scrollY;
    let ticking = false;
    const update = () => {
      const y = window.scrollY;
      header.classList.toggle('is-scrolled', y > 8);
      if (Math.abs(y - lastY) > 6) {
        const goingDown = y > lastY && y > header.offsetHeight * 2;
        header.classList.toggle('is-hidden', goingDown && !header.contains(document.activeElement));
        lastY = y;
      }
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
    update();
  }

  // Marquee: fills the row and duplicates it for a seamless loop
  function initMarquee() {
    $$('[data-marquee]').forEach((marquee) => {
      const track = $('.marquee__track', marquee);
      const group = $('.marquee__group', marquee);
      const toggle = $('[data-marquee-toggle]', marquee.closest('section') || document);
      if (!track || !group || reduceMQ.matches) return;

      const originals = Array.from(group.children);
      let guard = 0;
      while (group.scrollWidth < window.innerWidth * 1.1 && guard < 8) {
        originals.forEach((item) => {
          const copy = item.cloneNode(true);
          copy.setAttribute('aria-hidden', 'true');
          $$('a', copy).forEach((link) => { link.tabIndex = -1; });
          group.appendChild(copy);
        });
        guard += 1;
      }
      const clone = group.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      $$('a', clone).forEach((link) => { link.tabIndex = -1; });
      track.appendChild(clone);
      marquee.classList.add('is-ready');

      // Movement: a slow drift, plus drag (mouse, pen or touch), either
      // wheel while the pointer is over the strip (including the Logitech MX
      // thumb wheel and trackpad swipes), and page scrolling elsewhere.
      const seconds = parseFloat(getComputedStyle(marquee).getPropertyValue('--marquee-duration')) || 28;
      let loop = track.scrollWidth / 2;
      let x = 0;
      let pending = 0;      // wheel distance still to glide through
      let fling = 0;        // px per second left over from a drag
      let hover = false;
      let paused = false;
      let visible = false;
      let drag = null;
      let suppressClick = false;
      let lastTime = 0;
      let lastScroll = window.scrollY;
      let frame = 0;

      const wrap = (value) => (loop > 0 ? -(((-value % loop) + loop) % loop) : 0);
      const render = () => { x = wrap(x); track.style.transform = `translate3d(${x}px, 0, 0)`; };

      const tick = (time) => {
        const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.05) : 0;
        lastTime = time;
        const scrollY = window.scrollY;
        const scrolled = scrollY - lastScroll;
        lastScroll = scrollY;
        if (!drag) {
          if (!paused && !hover) x -= (loop / seconds) * dt;
          x -= scrolled * 0.6;
          const step = pending * Math.min(1, dt * 12);
          x += step;
          pending -= step;
          x += fling * dt;
          fling *= Math.pow(0.01, dt);
          if (Math.abs(fling) < 4) fling = 0;
        }
        render();
        frame = visible ? requestAnimationFrame(tick) : 0;
      };
      const start = () => {
        if (frame) return;
        lastTime = 0;
        lastScroll = window.scrollY;
        frame = requestAnimationFrame(tick);
      };

      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) start();
      }).observe(marquee);
      new ResizeObserver(() => { loop = track.scrollWidth / 2; render(); }).observe(group);

      marquee.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') hover = true; });
      marquee.addEventListener('pointerleave', () => { hover = false; });

      // Over the strip, both wheels move the strip and not the page
      marquee.addEventListener('wheel', (event) => {
        if (event.ctrlKey) return; // pinch to zoom
        const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        if (!delta) return;
        event.preventDefault();
        event.stopPropagation();
        pending -= delta * (event.deltaMode === 1 ? 32 : 1);
        fling = 0;
      }, { passive: false });

      marquee.addEventListener('pointerdown', (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        drag = { id: event.pointerId, startX: event.clientX, startOffset: x, lastX: event.clientX, lastT: event.timeStamp, v: 0, moved: false };
        pending = 0;
        fling = 0;
      });
      marquee.addEventListener('pointermove', (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        const dx = event.clientX - drag.startX;
        if (!drag.moved && Math.abs(dx) > 4) {
          drag.moved = true;
          marquee.classList.add('is-dragging');
          try { marquee.setPointerCapture(event.pointerId); } catch (e) { /* pointer already gone */ }
        }
        if (!drag.moved) return;
        const dt = Math.max(event.timeStamp - drag.lastT, 1) / 1000;
        drag.v = drag.v * 0.6 + ((event.clientX - drag.lastX) / dt) * 0.4;
        drag.lastX = event.clientX;
        drag.lastT = event.timeStamp;
        x = drag.startOffset + dx;
        render();
      });
      const endDrag = (event) => {
        if (!drag || event.pointerId !== drag.id) return;
        if (drag.moved) {
          suppressClick = true;
          setTimeout(() => { suppressClick = false; }, 0);
          fling = event.timeStamp - drag.lastT < 80 ? Math.max(-4000, Math.min(4000, drag.v)) : 0;
        }
        marquee.classList.remove('is-dragging');
        drag = null;
      };
      marquee.addEventListener('pointerup', endDrag);
      marquee.addEventListener('pointercancel', endDrag);
      // A drag should not open the link it started on
      marquee.addEventListener('click', (event) => {
        if (suppressClick) { event.preventDefault(); event.stopPropagation(); }
      }, true);
      marquee.addEventListener('dragstart', (event) => event.preventDefault());

      if (toggle) {
        toggle.hidden = false;
        toggle.addEventListener('click', () => {
          paused = marquee.classList.toggle('is-paused');
          toggle.setAttribute('aria-pressed', String(paused));
          toggle.textContent = paused ? 'Play' : 'Pause';
        });
      }
    });
  }

  // In-page links scroll smoothly with Lenis, then move focus for keyboard users
  function initAnchors() {
    document.addEventListener('click', (event) => {
      const link = event.target.closest('a[href*="#"]');
      if (!link || !lenis || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
      const url = new URL(link.href, window.location.href);
      if (url.pathname !== window.location.pathname || !url.hash) return;
      const target = url.hash === '#top' ? document.body : document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(target === document.body ? 0 : target, {
        duration: 1.6,
        easing: (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
        onComplete: () => focusTarget(target === document.body ? $('#main') : target),
      });
      try { window.history.pushState(null, '', url.hash); } catch (e) { /* sandboxed frames */ }
    });
  }

  function focusTarget(el) {
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  // Contact form: a panel opened by any link or button with data-enquiry-open.
  // Sends through Web3Forms once an access key is set in index.html. Until
  // then, it opens the visitor's email app with their details filled in.
  function initEnquiry() {
    const dialog = $('[data-enquiry]');
    if (!dialog || typeof dialog.showModal !== 'function') return; // links fall back to #contact
    const form = $('[data-enquiry-form]', dialog);
    const submit = $('[data-enquiry-submit]', dialog);
    const status = $('[data-enquiry-status]', dialog);
    const done = $('[data-enquiry-done]', dialog);
    const doneTitle = $('[data-enquiry-done-title]', dialog);
    const doneText = $('[data-enquiry-done-text]', dialog);
    const required = $$('.field__input[required]', form);
    const fallbackEmail = form.dataset.fallbackEmail || '';
    const defaultDoneText = doneText.textContent;
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let closing = false;
    let busy = false;

    const emailLink = () => {
      const a = document.createElement('a');
      a.href = `mailto:${fallbackEmail}`;
      a.textContent = fallbackEmail;
      return a;
    };

    const setStatus = (text, isError = false, withEmail = false) => {
      status.textContent = text;
      if (withEmail && fallbackEmail) status.append(emailLink(), '.');
      status.classList.toggle('is-error', isError);
    };

    const setBusy = (on) => {
      busy = on;
      submit.setAttribute('aria-disabled', String(on));
    };

    // Marks a field valid or not and writes its message. Returns true if invalid.
    const check = (input) => {
      const value = input.value.trim();
      const invalid = !value || (input.type === 'email' && !emailPattern.test(value));
      const field = input.closest('.field');
      field.classList.toggle('is-invalid', invalid);
      if (invalid) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      $('.field__error', field).textContent = invalid ? input.dataset.error : '';
      return invalid;
    };

    const reset = () => {
      form.reset();
      required.forEach((input) => {
        input.closest('.field').classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
        $('.field__error', input.closest('.field')).textContent = '';
      });
      setStatus('');
      form.hidden = false;
      done.hidden = true;
    };

    const showDone = (name, viaEmailApp) => {
      const first = name.split(/\s+/)[0];
      doneTitle.textContent = first ? `Thank you, ${first}.` : 'Thank you.';
      if (viaEmailApp) {
        doneText.textContent = 'Your email app should open with your message ready to send. If it doesn’t, email me at ';
        doneText.append(emailLink(), '.');
      } else {
        doneText.textContent = defaultDoneText;
      }
      form.hidden = true;
      done.hidden = false;
      done.focus();
    };

    const open = () => {
      if (dialog.open) return;
      if (!done.hidden) reset(); // start fresh after a sent message
      dialog.showModal();
      html.classList.add('is-enquiry-open');
      if (lenis) lenis.stop();
    };

    const close = () => {
      if (!dialog.open || closing) return;
      closing = true;
      dialog.classList.add('is-closing');
      const finish = () => {
        clearTimeout(fallback);
        dialog.removeEventListener('animationend', onEnd);
        if (dialog.open) dialog.close();
      };
      const onEnd = (e) => { if (e.target === dialog) finish(); };
      const fallback = setTimeout(finish, 700); // in case animations are off
      dialog.addEventListener('animationend', onEnd);
    };

    dialog.addEventListener('close', () => {
      closing = false;
      dialog.classList.remove('is-closing');
      html.classList.remove('is-enquiry-open');
      if (lenis) lenis.start();
    });

    // Escape and clicks on the dimmed page close the panel with its slide-out
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    let downOnBackdrop = false;
    dialog.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === dialog; });
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog && downOnBackdrop) close();
    });

    $$('[data-enquiry-open]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        open();
      });
    });
    $$('[data-enquiry-close]', dialog).forEach((el) => el.addEventListener('click', close));

    // Errors appear on submit, then clear as soon as the field is fixed
    required.forEach((input) => {
      input.addEventListener('input', () => {
        if (input.closest('.field').classList.contains('is-invalid')) check(input);
      });
      input.addEventListener('blur', () => { if (input.value.trim()) check(input); });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const invalid = required.filter(check);
      if (invalid.length) {
        setStatus('');
        invalid[0].focus();
        return;
      }

      const data = new FormData(form);
      const name = String(data.get('name')).trim();
      const email = String(data.get('email')).trim();
      const message = String(data.get('message') || '').trim();
      data.set('name', name);
      data.set('email', email);
      data.set('message', message);
      data.set('page', window.location.pathname);

      // No web app yet: hand over to the visitor's email app
      if (!formsEndpoint) {
        const body = [`Name: ${name}`, `Email: ${email}`].concat(message ? ['', message] : []).join('\r\n');
        window.location.href = `mailto:${fallbackEmail}?subject=${encodeURIComponent('New message from your portfolio')}&body=${encodeURIComponent(body)}`;
        showDone(name, true);
        return;
      }

      setBusy(true);
      setStatus('Sending…');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      try {
        // Form-encoded, so the browser sends it without a CORS preflight
        const res = await fetch(formsEndpoint, {
          method: 'POST',
          body: new URLSearchParams(data),
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.ok !== true) throw new Error(json.error || `HTTP ${res.status}`);
        setStatus('');
        showDone(name, false);
      } catch (err) {
        setStatus('Sorry, that didn’t send. Please try again, or email me at ', true, true);
      } finally {
        clearTimeout(timer);
        setBusy(false);
      }
    });
  }


  // Testimonials: Previous/Next buttons and arrow keys move one quote at a
  // time through the native scroller; the counter follows the scroll position
  function initQuotes() {
    $$('[data-quotes]').forEach((root) => {
      const track = $('[data-quotes-track]', root);
      const slides = $$('.quotes__slide', track);
      const prev = $('[data-quotes-prev]', root);
      const next = $('[data-quotes-next]', root);
      const current = $('[data-quotes-current]', root);
      if (!track || !slides.length) return;

      const index = () => {
        const left = track.scrollLeft;
        let best = 0;
        slides.forEach((s, i) => {
          if (Math.abs(s.offsetLeft - track.offsetLeft - left) < Math.abs(slides[best].offsetLeft - track.offsetLeft - left)) best = i;
        });
        return best;
      };
      const go = (i) => {
        const target = slides[Math.max(0, Math.min(slides.length - 1, i))];
        track.scrollTo({ left: target.offsetLeft - track.offsetLeft, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
      };
      const update = () => {
        const i = index();
        const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
        if (current) current.textContent = String((atEnd ? slides.length - 1 : i) + 1).padStart(2, '0');
        if (prev) prev.disabled = track.scrollLeft <= 2;
        if (next) next.disabled = atEnd;
      };

      prev?.addEventListener('click', () => go(index() - 1));
      next?.addEventListener('click', () => go(index() + 1));
      track.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); go(index() + 1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(index() - 1); }
      });
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      update();
    });
  }

  // Free email audit form (free-email-audit.html). Posts to the Google Apps
  // Script web app in FORMS_ENDPOINT, which saves each request to your
  // Google Sheet and emails a copy (see README). Until it's set, it opens
  // the visitor's email app with their details filled in.
  function initAuditForm() {
    const form = $('[data-audit-form]');
    if (!form) return;
    const submit = $('[data-audit-submit]', form);
    const status = $('[data-audit-status]', form);
    const done = $('[data-audit-done]');
    const doneTitle = $('[data-audit-done-title]');
    const doneText = $('[data-audit-done-text]');
    const required = $$('.field__input[required]', form);
    const fallbackEmail = form.dataset.fallbackEmail || '';
    const endpoint = formsEndpoint;
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    let busy = false;

    const emailLink = () => {
      const a = document.createElement('a');
      a.href = `mailto:${fallbackEmail}`;
      a.textContent = fallbackEmail;
      return a;
    };

    const setStatus = (text, isError = false) => {
      status.textContent = text;
      if (isError && fallbackEmail) status.append(emailLink(), '.');
      status.classList.toggle('is-error', isError);
    };

    const check = (input) => {
      const value = input.value.trim();
      const invalid = !value || (input.type === 'email' && !emailPattern.test(value));
      const field = input.closest('.field');
      field.classList.toggle('is-invalid', invalid);
      if (invalid) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
      $('.field__error', field).textContent = invalid ? input.dataset.error : '';
      return invalid;
    };

    const showDone = (name, viaEmailApp) => {
      const first = name.split(/\s+/)[0];
      doneTitle.textContent = first ? `Thank you, ${first}.` : 'Thank you.';
      if (viaEmailApp) {
        doneText.textContent = 'Your email app should open with your request ready to send. If it doesn’t, email me at ';
        doneText.append(emailLink(), '.');
      }
      form.hidden = true;
      done.hidden = false;
      done.focus();
    };

    required.forEach((input) => {
      input.addEventListener('input', () => {
        if (input.closest('.field').classList.contains('is-invalid')) check(input);
      });
      input.addEventListener('blur', () => { if (input.value.trim()) check(input); });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      const invalid = required.filter(check);
      if (invalid.length) {
        setStatus('');
        invalid[0].focus();
        return;
      }

      const data = new FormData(form);
      ['name', 'business', 'email'].forEach((key) => data.set(key, String(data.get(key) || '').trim()));
      const name = data.get('name');

      // No web app yet: hand over to the visitor's email app
      if (!/^https:\/\//.test(endpoint)) {
        const body = [`Name: ${name}`, `Business: ${data.get('business')}`, `Email: ${data.get('email')}`].join('\r\n');
        window.location.href = `mailto:${fallbackEmail}?subject=${encodeURIComponent('Free email audit request')}&body=${encodeURIComponent(body)}`;
        showDone(name, true);
        return;
      }

      busy = true;
      submit.setAttribute('aria-disabled', 'true');
      setStatus('Sending…');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        // Form-encoded, so the browser sends it without a CORS preflight
        const res = await fetch(endpoint, {
          method: 'POST',
          body: new URLSearchParams(data),
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.ok !== true) throw new Error(json.error || `HTTP ${res.status}`);
        setStatus('');
        showDone(name, false);
      } catch (err) {
        setStatus('Sorry, that didn’t send. Please try again, or email me at ', true);
      } finally {
        clearTimeout(timer);
        busy = false;
        submit.setAttribute('aria-disabled', 'false');
      }
    });
  }


  /* ------------------------------------------------------------------------
     Motion (needs GSAP)
     ------------------------------------------------------------------------ */

  function startLenis() {
    if (typeof window.Lenis !== 'function') return () => {};
    lenis = new window.Lenis({ lerp: SETTINGS.lenisLerp, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenis = null;
    };
  }

  // Hero: pinned while the image grows to full bleed and the headline parts
  function initHero(motion) {
    const stage = $('[data-hero]');
    if (!stage || !motion) return;

    const slot = $('[data-hero-slot]', stage);
    const media = $('[data-hero-media]', stage);
    const inner = $('[data-hero-media-inner]', stage);
    const lines = $$('[data-hero-line]', stage);
    const fades = $$('[data-hero-fade]', stage);
    const cue = $('.scroll-cue', stage);
    const sequence = initHeroSequence(inner);

    // Distance from each edge of the image slot to the edge of the stage
    const edge = (side) => {
      const s = stage.getBoundingClientRect();
      const r = slot.getBoundingClientRect();
      if (side === 'top') return s.top - r.top;
      if (side === 'left') return s.left - r.left;
      if (side === 'right') return r.right - s.right;
      return r.bottom - s.bottom;
    };

    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: stage,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * SETTINGS.heroPinLength)}`,
        pin: true,
        // Pin inside a wrapper that's already in the HTML, so the hero is
        // never moved in the page (moving it would re-time the image's paint)
        pinSpacer: $('[data-hero-spacer]') || undefined,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: sequence ? (self) => sequence.update(self.progress) : undefined,
      },
    });

    tl.fromTo(media,
      { top: 0, right: 0, bottom: 0, left: 0 },
      {
        top: () => edge('top'),
        right: () => edge('right'),
        bottom: () => edge('bottom'),
        left: () => edge('left'),
        ease: 'power2.inOut',
        duration: 1,
      }, 0.12)
      .fromTo(inner, { scale: 1.15 }, { scale: 1, duration: 1.12 }, 0);

    // Headline splits apart, line by line, in alternating directions,
    // clearing the frame just ahead of the image
    lines.forEach((line, i) => {
      const dir = i % 2 === 0 ? -1 : 1;
      tl.to(line, {
        x: () => dir * window.innerWidth * 0.22,
        yPercent: dir * 18,
        opacity: 0,
        ease: 'power2.in',
        duration: 0.5,
      }, i * 0.04);
    });
    tl.to(fades, { opacity: 0, y: -24, ease: 'power1.in', duration: 0.3 }, 0);
    if (cue) tl.to(cue, { opacity: 0, duration: 0.1 }, 0);
    tl.to({}, { duration: 0.2 }); // a short hold on the full-bleed image
  }

  // Optional image sequence drawn to a canvas and scrubbed by scroll
  function initHeroSequence(inner) {
    const cfg = SETTINGS.heroSequence;
    if (!cfg.enabled || !inner) return null;

    const canvas = document.createElement('canvas');
    canvas.className = 'hero__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    inner.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    const frames = new Array(cfg.frameCount);
    const src = (i) => `${cfg.path}${String(i + 1).padStart(cfg.padLength, '0')}.${cfg.extension}`;
    let wanted = 0;

    const draw = (i) => {
      const img = frames[i];
      if (!img || !img.complete || !img.naturalWidth) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const scale = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
    };
    const load = (i) => {
      if (frames[i]) return;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { if (i === wanted) draw(i); };
      img.src = src(i);
      frames[i] = img;
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(inner.offsetWidth * dpr);
      canvas.height = Math.round(inner.offsetHeight * dpr);
      draw(wanted);
    };

    load(0);
    resize();
    window.addEventListener('resize', resize);
    // Preload the rest in order, a few at a time
    let next = 1;
    const preload = () => {
      for (let n = 0; n < 6 && next < cfg.frameCount; n += 1, next += 1) load(next);
      if (next < cfg.frameCount) setTimeout(preload, 60);
    };
    setTimeout(preload, 400);

    return {
      update(progress) {
        wanted = Math.min(cfg.frameCount - 1, Math.round(progress * (cfg.frameCount - 1)));
        load(wanted);
        draw(wanted);
      },
    };
  }

  // Headlines: lines slide up from behind a mask
  function initSplits(motion) {
    const canSplit = typeof window.SplitText !== 'undefined';
    $$('[data-split]').forEach((el) => {
      if (!motion || !canSplit) {
        fadeIn(el, motion);
        return;
      }
      SplitText.create(el, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'split-line',
        tag: 'span',
        aria: 'none',
        autoSplit: true,
        onSplit(self) {
          return gsap.from(self.lines, {
            yPercent: 105,
            duration: 0.9,
            ease: 'expo.out',
            stagger: 0.08,
            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
          });
        },
      });
    });
  }

  function fadeIn(el, motion, delay = 0) {
    gsap.from(el, {
      opacity: 0,
      y: motion ? 28 : 0,
      duration: motion ? 1.1 : 0.6,
      delay,
      ease: motion ? 'expo.out' : 'power1.out',
      scrollTrigger: { trigger: el, start: 'top 95%', once: true },
    });
  }

  // Text blocks fade up; lists stagger in
  function initFades(motion) {
    $$('[data-fade]').forEach((el) => fadeIn(el, motion));
    $$('[data-stagger]').forEach((list) => {
      gsap.from(list.children, {
        opacity: 0,
        y: motion ? 32 : 0,
        duration: motion ? 1.1 : 0.6,
        ease: motion ? 'expo.out' : 'power1.out',
        stagger: 0.08,
        scrollTrigger: { trigger: list, start: 'top 88%', once: true },
      });
    });
  }

  // Images: clip-path wipe from the bottom, then parallax at 0.85x
  function initImageReveals(motion) {
    $$('[data-reveal]').forEach((frame) => {
      const img = $('img, video', frame);
      if (!motion) {
        fadeIn(frame, false);
        return;
      }
      const tl = gsap.timeline({ scrollTrigger: { trigger: frame, start: 'top 90%', once: true } });
      tl.fromTo(frame, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.out' });
      if (img) tl.fromTo(img, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0);
    });
  }

  function initParallax() {
    const items = $$('[data-parallax]').map((inner) => ({ inner, frame: inner.parentElement }));
    if (!items.length) return () => {};
    const extra = (frame) => (window.innerHeight + frame.offsetHeight) * (1 - SETTINGS.parallaxSpeed);
    const size = () => items.forEach(({ inner, frame }) => {
      const e = extra(frame) / 2;
      inner.style.top = `${-e}px`;
      inner.style.bottom = `${-e}px`;
    });
    size();
    ScrollTrigger.addEventListener('refreshInit', size);
    items.forEach(({ inner, frame }) => {
      gsap.fromTo(inner,
        { y: () => -extra(frame) / 2 },
        {
          y: () => extra(frame) / 2,
          ease: 'none',
          scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
        });
    });
    return () => {
      ScrollTrigger.removeEventListener('refreshInit', size);
      items.forEach(({ inner }) => { inner.style.top = ''; inner.style.bottom = ''; });
    };
  }

  // Selected work: pinned horizontal scroll on desktop, a stack elsewhere
  function initWork(horizontal, motion) {
    const section = $('#work');
    if (!section) return () => {};
    const pin = $('[data-work-pin]', section);
    const track = $('[data-work-track]', section);
    const cards = $$('.card', section);
    const fill = $('[data-work-fill]', section);
    const count = $('[data-work-count]', section);
    const total = cards.length;
    const pad = (n) => String(n).padStart(2, '0');

    if (!horizontal) {
      cards.forEach((card) => {
        const media = $('[data-card-media]', card);
        if (motion) {
          gsap.timeline({ scrollTrigger: { trigger: card, start: 'top 88%', once: true } })
            .fromTo(media, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.out' })
            .fromTo($('img, video', media), { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0)
            .from($('.card__body', card), { opacity: 0, y: 24, duration: 1, ease: 'expo.out' }, 0.2);
        } else {
          fadeIn(card, false);
        }
      });
      return () => {};
    }

    section.classList.add('is-horizontal');
    const distance = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth);

    const tween = gsap.to(track, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate(self) {
          if (fill) fill.style.transform = `scaleX(${self.progress})`;
          if (count) count.textContent = `${pad(Math.min(total, Math.floor(self.progress * total) + 1))} / ${pad(total)}`;
        },
      },
    });

    cards.forEach((card) => {
      const media = $('[data-card-media]', card);
      const img = $('img, video', media);
      const inner = $('.media__inner', media);
      const body = $('.card__body', card);
      const visibleAtStart = card.getBoundingClientRect().left < window.innerWidth;
      const trigger = visibleAtStart
        ? { trigger: section, start: 'top 55%', once: true }
        : { trigger: card, containerAnimation: tween, start: 'left 92%', once: true };

      gsap.timeline({ scrollTrigger: trigger })
        .fromTo(media, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: 'expo.out' })
        .fromTo(img, { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out' }, 0)
        .from(body, { opacity: 0, y: 24, duration: 1, ease: 'expo.out' }, 0.2);

      // Images drift slightly against the sideways movement
      gsap.fromTo(inner, { xPercent: -4 }, {
        xPercent: 4,
        ease: 'none',
        scrollTrigger: { trigger: card, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true },
      });
    });

    // Keyboard: tabbing to a card scrolls it into view
    const onFocus = (event) => {
      const card = event.target.closest('.card');
      const st = tween.scrollTrigger;
      if (!card || !st) return;
      const offset = card.getBoundingClientRect().left - track.getBoundingClientRect().left;
      const gutter = parseFloat(getComputedStyle(track).paddingLeft) || 0;
      const max = distance() || 1;
      const progress = gsap.utils.clamp(0, 1, (offset - gutter) / max);
      const y = st.start + progress * (st.end - st.start);
      if (lenis) lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    };
    track.addEventListener('focusin', onFocus);

    return () => {
      track.removeEventListener('focusin', onFocus);
      section.classList.remove('is-horizontal');
      if (fill) fill.style.transform = '';
    };
  }

  // Numbers count up from zero once they come into view
  function initCountUps(motion) {
    if (!motion) return;
    $$('[data-countup]').forEach((el) => {
      const text = el.textContent.trim();
      // Whole numbers, decimals, and numbers with thousands commas (10,000)
      const match = text.match(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/);
      if (!match || el.getBoundingClientRect().top < window.innerHeight) return;
      const end = parseFloat(match[0].replace(/,/g, ''));
      const decimals = (match[0].split('.')[1] || '').length;
      const commas = match[0].includes(',');
      const format = (v) => (commas
        ? v.toLocaleString('en-GB', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
        : v.toFixed(decimals));
      const before = text.slice(0, match.index);
      const after = text.slice(match.index + match[0].length);
      const counter = { value: 0 };
      el.textContent = `${before}${format(0)}${after}`;
      gsap.to(counter, {
        value: end,
        duration: 1.8,
        ease: 'expo.out',
        scrollTrigger: { trigger: el, start: 'top 92%', once: true },
        onUpdate: () => { el.textContent = `${before}${format(counter.value)}${after}`; },
        onComplete: () => { el.textContent = text; },
      });
    });
  }

  // Section hairlines draw in from the left
  function initRules(motion) {
    if (!motion) return;
    $$('.section-head').forEach((head) => {
      ScrollTrigger.create({
        trigger: head,
        start: 'top 92%',
        once: true,
        onEnter: () => head.classList.add('is-in'),
      });
    });
  }

  // Active nav item follows the section in view
  function initActiveNav() {
    $$('[data-nav]').forEach((link) => {
      const section = document.getElementById(link.dataset.nav);
      if (!section) return;
      ScrollTrigger.create({
        trigger: section,
        start: 'top 55%',
        end: 'bottom 55%',
        onToggle(self) {
          link.classList.toggle('is-active', self.isActive);
          if (self.isActive) link.setAttribute('aria-current', 'true');
          else link.removeAttribute('aria-current');
        },
      });
    });
  }

  // Cursor dot that grows into a "View" circle over project cards
  function initCursor() {
    if (!finePointerMQ.matches || reduceMQ.matches) return;
    const cursor = document.createElement('div');
    cursor.className = 'cursor is-hidden';
    cursor.setAttribute('aria-hidden', 'true');
    cursor.innerHTML = '<div class="cursor__dot"><span class="cursor__label label">View</span></div>';
    document.body.appendChild(cursor);
    html.classList.add('has-cursor');

    const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3.out' });
    const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3.out' });
    let shown = false;

    window.addEventListener('mousemove', (e) => {
      if (!shown) {
        gsap.set(cursor, { x: e.clientX, y: e.clientY });
        cursor.classList.remove('is-hidden');
        shown = true;
      }
      xTo(e.clientX);
      yTo(e.clientY);
    }, { passive: true });

    document.addEventListener('mouseover', (e) => {
      const t = e.target;
      cursor.classList.toggle('is-view', !!t.closest('[data-cursor="view"]'));
      cursor.classList.toggle('is-link', !!t.closest('a, button') && !t.closest('[data-cursor="view"]'));
      cursor.classList.toggle('is-invert', !!t.closest('[data-cursor-invert]'));
    });
    document.documentElement.addEventListener('mouseleave', () => {
      cursor.classList.add('is-hidden');
      shown = false;
    });
  }

  // Arriving from another page with a #hash: jump there once pins exist
  function honourHash() {
    if (!window.location.hash) return;
    const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (!target) return;
    const y = target.getBoundingClientRect().top + window.scrollY;
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else window.scrollTo(0, y);
  }


  /* ------------------------------------------------------------------------
     Lead video (case pages)
     Plays muted on a loop with Unmute and Pause buttons. While muted it
     rests when scrolled out of view, to save battery; once the sound is on
     it keeps playing. With reduced motion it waits for Play.
     ------------------------------------------------------------------------ */
  // Videos with Pause and Unmute buttons: the case-study lead video and the
  // short-form clips. Each plays muted while on screen; only one has sound at a time.
  function initVideos() {
    const frames = $$('[data-lead-video], [data-clip]');
    const videos = [];
    frames.forEach((frame) => {
      const video = $('video', frame);
      const soundBtn = $('[data-video-sound]', frame);
      const playBtn = $('[data-video-play]', frame);
      if (!video || !soundBtn || !playBtn) return;
      videos.push(video);
      let held = reduceMQ.matches; // paused by the visitor (or by reduced motion)

      const sync = () => {
        soundBtn.textContent = video.muted ? 'Unmute' : 'Mute';
        playBtn.textContent = video.paused ? 'Play' : 'Pause';
      };
      const play = () => {
        const started = video.play();
        if (started && started.catch) started.catch(sync);
      };

      if (held) {
        video.removeAttribute('autoplay');
        video.pause();
      }
      ['play', 'pause', 'volumechange'].forEach((type) => video.addEventListener(type, sync));

      soundBtn.addEventListener('click', () => {
        video.muted = !video.muted;
        if (!video.muted) {
          videos.forEach((other) => { if (other !== video) other.muted = true; });
          if (video.paused) { held = false; play(); }
        }
      });
      playBtn.addEventListener('click', () => {
        if (video.paused) { held = false; play(); }
        else { held = true; video.pause(); }
      });

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          if (held) return;
          if (entry.isIntersecting) { if (video.paused) play(); }
          else if (video.muted) video.pause();
        }, { threshold: 0.25 }).observe(frame);
      }
      sync();
    });
  }

  // Card thumbnail videos: silent loops that play only while on screen,
  // and stay on their poster when the visitor prefers reduced motion
  function initCardVideos() {
    $$('video[data-card-video]').forEach((video) => {
      if (reduceMQ.matches) {
        video.removeAttribute('autoplay');
        video.pause();
        // Wide screens get the sharper still while the video stays paused.
        if (video.dataset.posterLarge && window.innerWidth >= 900) video.poster = video.dataset.posterLarge;
        return;
      }
      if (!('IntersectionObserver' in window)) return;
      new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
          const started = video.play();
          if (started && started.catch) started.catch(() => {});
        } else {
          video.pause();
        }
      }).observe(video);
    });
  }

  // YouTube embeds (the testimonial): the same Unmute and Pause buttons as the
  // other videos, sent to the player as commands. Plays only while on screen,
  // and only one video on the page has sound at a time.
  function initYouTube() {
    $$('[data-yt-clip]').forEach((frame) => {
      const iframe = $('iframe', frame);
      const soundBtn = $('[data-yt-sound]', frame);
      const playBtn = $('[data-yt-play]', frame);
      if (!iframe || !soundBtn || !playBtn) return;
      let muted = true;
      let paused = reduceMQ.matches;
      let held = paused; // paused by the visitor (or by reduced motion)

      const send = (func) => {
        if (iframe.contentWindow) {
          iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*');
        }
      };
      const sync = () => {
        soundBtn.textContent = muted ? 'Unmute' : 'Mute';
        playBtn.textContent = paused ? 'Play' : 'Pause';
      };
      const setPlaying = (on) => { paused = !on; send(on ? 'playVideo' : 'pauseVideo'); sync(); };
      const setMuted = (on) => { muted = on; send(on ? 'mute' : 'unMute'); sync(); };

      iframe.addEventListener('load', () => {
        send(muted ? 'mute' : 'unMute');
        if (paused) send('pauseVideo');
      });
      soundBtn.addEventListener('click', () => {
        setMuted(!muted);
        if (!muted) {
          $$('video').forEach((v) => { v.muted = true; });
          if (paused) { held = false; setPlaying(true); }
        }
      });
      playBtn.addEventListener('click', () => {
        held = !paused;
        setPlaying(paused);
      });
      // Another video getting sound mutes this one
      $$('video').forEach((v) => v.addEventListener('volumechange', () => {
        if (!v.muted && !muted) setMuted(true);
      }));

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
          if (held) return;
          if (entry.isIntersecting) { if (paused) setPlaying(true); }
          else if (muted && !paused) setPlaying(false);
        }, { threshold: 0.25 }).observe(frame);
      }
      sync();
    });
  }

  // Lead video on scroll: the frame opens out to full width as it rises,
  // and the picture drifts a little inside it
  function initVideoDrift() {
    const frame = $('[data-lead-video]');
    const inner = frame && $('[data-video-drift]', frame);
    if (!inner) return;
    // --inset narrows the frame and keeps the buttons inside its edge
    gsap.fromTo(frame,
      { '--inset': '7%' },
      { '--inset': '0%', ease: 'none', scrollTrigger: { trigger: frame, start: 'top 85%', end: 'top 15%', scrub: true } });
    gsap.fromTo(inner,
      { yPercent: -2.5, scale: 1.06 },
      { yPercent: 2.5, scale: 1.06, ease: 'none', scrollTrigger: { trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  initClock();
  initYear();
  initHeader();
  initAnchors();
  initEnquiry();
  initAuditForm();
  initQuotes();
  initVideos();
  initYouTube();
  initCardVideos();

  const fontsReady = (document.fonts && document.fonts.ready)
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))])
    : Promise.resolve();

  fontsReady.then(() => {
    initMarquee();

    if (typeof window.gsap === 'undefined' || typeof window.ScrollTrigger === 'undefined') {
      html.classList.add('no-motion-lib');
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    if (typeof window.SplitText !== 'undefined') gsap.registerPlugin(SplitText);
    ScrollTrigger.config({ ignoreMobileResize: true });

    const mm = gsap.matchMedia();
    mm.add({
      motion: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 900px)',
    }, (context) => {
      const { motion, desktop } = context.conditions;
      const cleanups = [];

      if (motion) {
        cleanups.push(startLenis());
        html.classList.add('is-motion');
        cleanups.push(() => html.classList.remove('is-motion'));
      }

      initHero(motion);
      cleanups.push(initWork(desktop && motion, motion));
      initSplits(motion);
      initFades(motion);
      initImageReveals(motion);
      if (motion) cleanups.push(initParallax());
      if (motion) initVideoDrift();
      initCountUps(motion);
      initRules(motion);

      return () => cleanups.forEach((fn) => fn && fn());
    });

    initActiveNav();
    initCursor();

    // Web fonts can arrive after this runs and change line lengths:
    // re-measure every trigger once they have
    let refreshTimer;
    const refreshSoon = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 150);
    };
    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', refreshSoon);
    }

    ScrollTrigger.refresh();
    honourHash();
    window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  });
})();
