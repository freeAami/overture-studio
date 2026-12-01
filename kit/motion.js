/* Overture Motion Kit v1
   Data-attribute driven animation layer on GSAP + ScrollTrigger + SplitText + Lenis.
   Load order: gsap.min.js, ScrollTrigger.min.js, SplitText.min.js, lenis.min.js, motion.js
   Everything degrades to static, fully visible content when JS fails or the visitor
   prefers reduced motion.

   Attributes
   data-split="lines|words|chars"   masked text reveal on scroll (data-split-delay, data-split-stagger)
   data-split-load                  same, but plays on page load instead of scroll
   data-reveal="up|fade|scale|left|right"  element entrance (data-reveal-delay)
   data-load                        on a data-reveal / data-stagger element: play on page load, not on scroll
   data-stagger                     children of this element enter in sequence
   data-clip="up|left|circle"       clip-path wipe reveal (great on images / panels)
   data-parallax="0.2"              scroll parallax, value = strength (negative = opposite)
   data-magnetic="0.35"             element is pulled toward the cursor
   data-marquee="40"                infinite marquee, value = seconds per loop; data-marquee-dir="-1"
   data-count="250"                 count up to value (data-count-prefix / -suffix / -decimals)
   data-draw                        SVG paths inside draw their stroke on scroll
   data-skew                        skews with scroll velocity
   data-pin-horizontal              section whose [data-track] child scrolls sideways while pinned
   data-tilt="8"                    3D tilt toward pointer, value = max degrees
   data-spotlight                   sets --mx / --my CSS vars to pointer position inside element
   data-progress                    width scales with page scroll progress
   data-scramble                    short text-only heading resolves once on entry
   data-mask="up|left|right"        one-time image wipe after entering the viewport
   data-perspective="10"            scroll-scrubbed rotation in degrees
   data-cursor-trail                decorative pointer trail inside a clipped region
   data-blob                        animate a decorative CSS shape
   data-marquee-velocity            scroll-driven ticker (no unattended looping)
   data-stack                       staggered depth for [data-stack-card] children
*/
(function () {
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const hasGsap = window.gsap && window.ScrollTrigger;
  const queue = [];
  const Kit = (window.Kit = {
    reduce, fine, lenis: null,
    ready(fn) { Kit._booted ? fn(window.gsap, Kit) : queue.push(fn); },
  });

  function showAll() { root.classList.add('kit-static'); }
  if (!hasGsap || reduce) { showAll(); Kit._booted = true; document.addEventListener('DOMContentLoaded', () => queue.forEach(f => { try { f(window.gsap, Kit); } catch (e) { console.error(e); } })); return; }

  const { gsap } = window;
  gsap.registerPlugin(ScrollTrigger);
  if (window.SplitText) gsap.registerPlugin(window.SplitText);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const num = (v, d) => (v === undefined || v === '' || isNaN(parseFloat(v)) ? d : parseFloat(v));
  const st = (el, extra = {}) => ({ trigger: el, start: 'top 85%', once: true, ...extra });

  function smooth() {
    if (typeof window.Lenis === 'undefined' || root.hasAttribute('data-no-smooth')) return;
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9 });
    Kit.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      lenis.scrollTo(t, { offset: -num(a.dataset.offset, 0), duration: 1.4 });
      history.replaceState(null, '', id);
    }));
  }

  function splits() {
    if (!window.SplitText) return;
    $$('[data-split],[data-split-load]').forEach(el => {
      const type = el.dataset.split || el.dataset.splitLoad || 'lines';
      const onLoad = el.hasAttribute('data-split-load');
      const s = SplitText.create(el, { type: type === 'lines' ? 'lines' : 'lines,' + type, mask: 'lines', linesClass: 'k-line', autoSplit: true,
        onSplit(self) {
          const parts = type === 'chars' ? self.chars : type === 'words' ? self.words : self.lines;
          return gsap.from(parts, {
            yPercent: 115, rotate: type === 'chars' ? 6 : 0, duration: num(el.dataset.splitDuration, type === 'chars' ? 0.9 : 1.1),
            ease: 'expo.out', stagger: num(el.dataset.splitStagger, type === 'chars' ? 0.025 : type === 'words' ? 0.05 : 0.1),
            delay: num(el.dataset.splitDelay, 0),
            scrollTrigger: onLoad ? undefined : st(el, { start: 'top 88%' }),
          });
        } });
      el.classList.add('k-split-ready');
      Kit._splits = (Kit._splits || []).concat(s);
    });
  }

  function reveals() {
    const from = { up: { y: 48, autoAlpha: 0 }, fade: { autoAlpha: 0 }, scale: { scale: 0.92, autoAlpha: 0 }, left: { x: -60, autoAlpha: 0 }, right: { x: 60, autoAlpha: 0 } };
    $$('[data-reveal]').forEach(el => {
      gsap.from(el, { ...(from[el.dataset.reveal] || from.up), duration: 1.1, ease: 'expo.out', delay: num(el.dataset.revealDelay, 0), scrollTrigger: el.hasAttribute('data-load') ? undefined : st(el) });
    });
    $$('[data-stagger]').forEach(el => {
      gsap.from(el.children, { y: 40, autoAlpha: 0, duration: 1, ease: 'expo.out', stagger: num(el.dataset.stagger, 0.08), delay: num(el.dataset.staggerDelay, 0), scrollTrigger: el.hasAttribute('data-load') ? undefined : st(el) });
    });
    $$('[data-clip]').forEach(el => {
      const m = { up: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)'], left: ['inset(0% 100% 0% 0%)', 'inset(0% 0% 0% 0%)'], circle: ['circle(0% at 50% 50%)', 'circle(75% at 50% 50%)'] }[el.dataset.clip || 'up'];
      gsap.fromTo(el, { clipPath: m[0] }, { clipPath: m[1], duration: 1.4, ease: 'expo.inOut', scrollTrigger: st(el, { start: 'top 80%' }) });
      const img = el.querySelector('img,svg,.k-media');
      if (img) gsap.from(img, { scale: 1.25, duration: 1.8, ease: 'expo.out', scrollTrigger: st(el, { start: 'top 80%' }) });
    });
  }

  function parallax() {
    $$('[data-parallax]').forEach(el => {
      const p = num(el.dataset.parallax, 0.2);
      gsap.fromTo(el, { yPercent: -p * 50 }, { yPercent: p * 50, ease: 'none', scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  }

  function marquees() {
    $$('[data-marquee]').forEach(el => {
      const track = el.firstElementChild;
      if (!track) return;
      track.innerHTML += track.innerHTML; // duplicate for a seamless loop
      const dir = num(el.dataset.marqueeDir, 1);
      const tw = gsap.to(track, { xPercent: -50 * dir, duration: num(el.dataset.marquee, 30), ease: 'none', repeat: -1 });
      if (dir < 0) gsap.set(track, { xPercent: -50 });
      ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onUpdate(self) {
        const v = Math.min(Math.abs(self.getVelocity()) / 400, 4);
        gsap.to(tw, { timeScale: (1 + v) * (self.direction === -1 ? -1 : 1), duration: 0.3, overwrite: true });
        gsap.to(tw, { timeScale: self.direction === -1 ? -1 : 1, duration: 1.2, delay: 0.3, overwrite: false });
      } });
    });
  }

  function counters() {
    $$('[data-count]').forEach(el => {
      const end = num(el.dataset.count, 0), dec = num(el.dataset.countDecimals, 0), pre = el.dataset.countPrefix || '', suf = el.dataset.countSuffix || '';
      const o = { v: 0 };
      const fmt = v => pre + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
      el.textContent = fmt(0);
      gsap.to(o, { v: end, duration: 2, ease: 'power3.out', scrollTrigger: st(el), onUpdate: () => (el.textContent = fmt(o.v)) });
    });
  }

  function draws() {
    $$('[data-draw]').forEach(svg => {
      const paths = $$('path,line,polyline,circle,rect', svg).filter(p => typeof p.getTotalLength === 'function');
      paths.forEach(p => { const l = p.getTotalLength(); gsap.set(p, { strokeDasharray: l, strokeDashoffset: l }); });
      gsap.to(paths, { strokeDashoffset: 0, duration: 2.2, ease: 'power2.inOut', stagger: 0.06, scrollTrigger: st(svg, { start: 'top 80%' }) });
    });
  }

  function skew() {
    const els = $$('[data-skew]');
    if (!els.length) return;
    const set = els.map(el => gsap.quickTo(el, 'skewY', { duration: 0.5, ease: 'power3' }));
    ScrollTrigger.create({ onUpdate(self) { const s = gsap.utils.clamp(-6, 6, self.getVelocity() / -300); set.forEach(f => f(s)); } });
  }

  function horizontal() {
    gsap.matchMedia().add('(min-width: 860px)', () => {
      $$('[data-pin-horizontal]').forEach(sec => {
        const track = sec.querySelector('[data-track]');
        if (!track) return;
        const dist = () => track.scrollWidth - sec.clientWidth;
        const tween = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1 } });
        Kit.horizontalTween = tween;
        $$('[data-h-parallax]', track).forEach(el => gsap.fromTo(el, { xPercent: -12 }, { xPercent: 12, ease: 'none', scrollTrigger: { trigger: el, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
      });
    });
  }

  function pointer() {
    if (!fine) return;
    $$('[data-magnetic]').forEach(el => {
      const s = num(el.dataset.magnetic, 0.35);
      const xT = gsap.quickTo(el, 'x', { duration: 0.6, ease: 'elastic.out(1,0.4)' }), yT = gsap.quickTo(el, 'y', { duration: 0.6, ease: 'elastic.out(1,0.4)' });
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); xT((e.clientX - r.left - r.width / 2) * s); yT((e.clientY - r.top - r.height / 2) * s); });
      el.addEventListener('pointerleave', () => { xT(0); yT(0); });
    });
    $$('[data-tilt]').forEach(el => {
      const m = num(el.dataset.tilt, 8);
      gsap.set(el, { transformPerspective: 900 });
      const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3' }), ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3' });
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * m * 2); rx(-((e.clientY - r.top) / r.height - 0.5) * m * 2); });
      el.addEventListener('pointerleave', () => { rx(0); ry(0); });
    });
    $$('[data-spotlight]').forEach(el => {
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', (e.clientX - r.left) + 'px'); el.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
    });
  }

  function progress() {
    $$('[data-progress]').forEach(el => gsap.fromTo(el, { scaleX: 0 }, { scaleX: 1, ease: 'none', transformOrigin: 'left', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } }));
  }

  function scramble() {
    $$('[data-scramble]').forEach(el => {
      if (el.children.length || !el.textContent.trim()) return;
      const original = el.textContent;
      const chars = Array.from(original);
      if (chars.length > 70) return;
      ScrollTrigger.create(st(el, { start: 'top 95%', onEnter() {
        const ghost = document.createElement('span');
        const wrap = document.createElement('span');
        const label = document.createElement('span');
        wrap.style.cssText = 'position:relative;display:inline-block';
        ghost.style.cssText = 'position:absolute;inset:0;overflow:clip;pointer-events:none';
        label.style.opacity = '0';
        ghost.setAttribute('aria-hidden', 'true');
        label.textContent = ghost.textContent = original;
        wrap.append(label, ghost);
        el.replaceChildren(wrap);
        const frame = { progress: 0 };
        const glyphs = 'ABCDEFGH0123456789+*';
        gsap.to(frame, { progress: 1, duration: .64, ease: 'none', onUpdate() {
          ghost.textContent = chars.map((char, i) => /\s/.test(char) || i < frame.progress * chars.length
            ? char : glyphs[(i * 13 + Math.floor(frame.progress * 20) * 7) % glyphs.length]).join('');
        }, onComplete() { el.textContent = original; } });
      } }));
    });
  }

  function showcase() {
    const mask = {
      up: 'inset(100% 0 0 0)', left: 'inset(0 100% 0 0)', right: 'inset(0 0 0 100%)'
    };
    $$('[data-mask]').forEach(el => ScrollTrigger.create(st(el, { start: 'top 94%', onEnter() {
      gsap.fromTo(el, { clipPath: mask[el.dataset.mask] || mask.up },
        { clipPath: 'inset(0% 0% 0% 0%)', duration: .76, ease: 'power3.out', clearProps: 'clipPath' });
    } })));
    $$('[data-perspective]').forEach(el => {
      const angle = gsap.utils.clamp(-18, 18, num(el.dataset.perspective, 10));
      const parent = el.parentElement.closest('picture')?.parentElement || el.parentElement;
      gsap.fromTo(el, { transformPerspective: 1000, rotationX: angle, scale: .94 },
        { rotationX: -angle, scale: 1, ease: 'none',
          scrollTrigger: { trigger: parent, start: 'top bottom', end: 'bottom top', scrub: .35 } });
    });
    $$('[data-stack]').forEach(el => {
      $$(':scope > [data-stack-card]', el).slice(0, 6).forEach((card, i) => {
        gsap.fromTo(card, { y: Math.min(i * 24 + 20, 88), scale: .96 },
          { y: 0, scale: 1, ease: 'none',
            scrollTrigger: { trigger: card, start: 'top 98%', end: 'top 54%', scrub: .3 } });
      });
    });
    $$('[data-blob][aria-hidden="true"]').forEach(el => {
      const tween = gsap.fromTo(el, { borderRadius: '48% 52% 58% 42%', scale: .9 },
        { borderRadius: '63% 37% 36% 64%', scale: 1, duration: 2,
          ease: 'sine.inOut', repeat: 1, yoyo: true, paused: true });
      ScrollTrigger.create(st(el, { onEnter: () => tween.play() }));
    });
    $$('[data-marquee-velocity]').forEach(el => {
      const track = el.firstElementChild;
      if (!track) return;
      const shift = gsap.quickTo(track, 'x', { duration: .42, ease: 'power3.out' });
      let settle;
      ScrollTrigger.create({ trigger: el, start: 'top bottom', end: 'bottom top', onLeave: rest, onLeaveBack: rest,
        onUpdate(self) {
          if (!self.isActive) return;
          shift(gsap.utils.clamp(-100, 100, self.getVelocity() / -24));
          clearTimeout(settle);
          settle = setTimeout(rest, 90);
        } });
      function rest() { shift(0); }
    });
  }

  function trails() {
    if (!fine) return;
    $$('[data-cursor-trail]').forEach(el => {
      let index = 0, previous = 0;
      const dots = [];
      el.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse' || e.timeStamp - previous < 42) return;
        previous = e.timeStamp;
        const rect = el.getBoundingClientRect();
        const i = index++ % 7;
        if (!dots[i]) {
          const dot = document.createElement('span');
          dot.setAttribute('aria-hidden', 'true');
          dot.style.cssText = 'position:absolute;top:0;left:0;width:10px;height:10px;border-radius:50%;background:var(--trail-color,currentColor);pointer-events:none;z-index:2';
          dots[i] = dot;
          el.append(dot);
        }
        gsap.fromTo(dots[i], { x: e.clientX - rect.left - 5, y: e.clientY - rect.top - 5, scale: 1, opacity: .65 },
          { y: '+=14', scale: .2, opacity: 0, duration: .35, overwrite: true });
      });
    });
  }

  function boot() {
    smooth();
    const run = () => {
      splits(); reveals(); parallax(); marquees(); counters(); draws(); skew(); horizontal(); pointer(); progress();
      scramble(); showcase(); trails();
      Kit._booted = true;
      queue.forEach(f => { try { f(gsap, Kit); } catch (e) { console.error(e); } });
      root.classList.add('kit-ready');
      ScrollTrigger.refresh();
    };
    let ran = false;
    const once = () => { if (!ran) { ran = true; run(); } };
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(once);
    setTimeout(once, 2500); // never leave content hidden if a font stalls
    window.addEventListener('load', () => ScrollTrigger.refresh());
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', boot) : boot();
})();
