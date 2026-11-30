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
*/
(function () {
  const root = document.documentElement;
  root.classList.add('js');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const hasGsap = typeof window.gsap !== 'undefined';
  const queue = [];
  const Kit = (window.Kit = {
    reduce, fine, lenis: null,
    ready(fn) { Kit._booted ? fn(window.gsap, Kit) : queue.push(fn); },
  });

  function showAll() { root.classList.add('kit-static'); }
  if (!hasGsap || reduce) { showAll(); Kit._booted = true; document.addEventListener('DOMContentLoaded', () => queue.forEach(f => { try { f(window.gsap, Kit); } catch (e) { console.error(e); } })); return; }

  const { gsap } = window;
  gsap.registerPlugin(ScrollTrigger, SplitText);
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

  function boot() {
    smooth();
    const run = () => {
      splits(); reveals(); parallax(); marquees(); counters(); draws(); skew(); horizontal(); pointer(); progress();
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
