/* CricForge Motion & Micro-Interaction Engine
 * GPU-composited sliding indicators, fine-pointer spotlights, subtle 3D tilt,
 * cubic count-up numbers, scroll reveals, and Ctrl+K command palette.
 */
(function (global) {
  'use strict';

  const REDUCED = () => global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE_POINTER = () => global.matchMedia && global.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function ensureGrain() {
    if (!document.querySelector('.cf-grain')) {
      const g = document.createElement('div');
      g.className = 'cf-grain';
      g.setAttribute('aria-hidden', 'true');
      document.body.prepend(g);
    }
  }

  function ensureClouds() {
    if (document.querySelector('.cf-clouds')) return;
    const layer = document.createElement('div');
    layer.className = 'cf-clouds';
    layer.setAttribute('aria-hidden', 'true');
    const cloudSvg = '<svg viewBox="0 0 260 92" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M44 76h174c18.8 0 34-13.9 34-31 0-15.6-12.5-28.5-28.9-30.7C216.2 6.1 200.6 0 183 0c-19.7 0-36.7 10.6-44.8 25.8-5.1-3.1-11.2-4.8-17.8-4.8-17.6 0-32.1 12.6-34.5 28.9C81.2 47.4 75.5 46 69.4 46 53.2 46 40 57.6 40 72c0 1.4.1 2.7.4 4H44z" fill="currentColor"/></svg>';
    const specs = [
      'cf-cloud cf-c1',
      'cf-cloud cf-c2',
      'cf-cloud cf-c3',
      'cf-cloud cf-c4'
    ];
    specs.forEach((cls) => {
      const d = document.createElement('div');
      d.className = cls;
      d.innerHTML = cloudSvg;
      layer.appendChild(d);
    });
    document.body.prepend(layer);
  }

  // Sliding pill / underline synced with `.active` child
  const _glideRegistry = [];

  function syncGlide(host) {
    const pill = host._cfPill;
    if (!pill) return;
    const active = host.querySelector('.active');
    if (!active || active.offsetWidth === 0 || active.style.display === 'none') {
      pill.style.opacity = '0';
      return;
    }
    const hostRect = host.getBoundingClientRect();
    const actRect = active.getBoundingClientRect();
    const left = (actRect.left - hostRect.left) + host.scrollLeft;
    const top = (actRect.top - hostRect.top);
    pill.style.width = actRect.width + 'px';
    pill.style.height = actRect.height + 'px';
    pill.style.top = top + 'px';
    pill.style.transform = `translate3d(${left}px, 0, 0)`;
    pill.style.opacity = '1';

    if (host.dataset.glideStyle === 'pill') {
      pill.style.background = 'var(--gold, #FFFFFF)';
    }
  }

  function registerGlide(host, styleKind) {
    if (!host || host._cfGlideInit) {
      if (host && host._cfGlideInit) syncGlide(host);
      return;
    }
    host._cfGlideInit = true;
    host.classList.add('cf-glide-host', 'cf-glide-ready');
    host.dataset.glideStyle = styleKind || 'pill';

    const pill = document.createElement('span');
    pill.className = 'cf-glide-pill' + (styleKind === 'nav' ? ' nav-style' : styleKind === 'sub' ? ' sub-tab' : '');
    pill.setAttribute('aria-hidden', 'true');
    host.prepend(pill);
    host._cfPill = pill;

    const mo = new MutationObserver(() => syncGlide(host));
    mo.observe(host, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    host.addEventListener('click', (e) => {
      requestAnimationFrame(() => {
        syncGlide(host);
        const btn = e.target && e.target.closest('button, .tt');
        if (btn && host.scrollWidth > host.clientWidth + 4 && typeof btn.scrollIntoView === 'function') {
          btn.scrollIntoView({ behavior: REDUCED() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
        }
      });
    });
    _glideRegistry.push(host);
    requestAnimationFrame(() => syncGlide(host));
  }

  function refreshAllGlides() {
    _glideRegistry.forEach(syncGlide);
  }

  // Fine-pointer radial spotlight + 3D perspective tilt
  function bindInteractiveSurfaces(root) {
    if (!FINE_POINTER() || REDUCED()) return;
    const scope = root || document;

    scope.querySelectorAll('[data-spotlight]').forEach((el) => {
      if (el._cfSpotBound) return;
      el._cfSpotBound = true;
      let raf = 0;
      el.addEventListener('mousemove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = el.getBoundingClientRect();
          el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
          el.style.setProperty('--my', (e.clientY - r.top) + 'px');
          el.style.setProperty('--spot-op', '1');
        });
      });
      el.addEventListener('mouseleave', () => {
        el.style.setProperty('--spot-op', '0');
      });
    });

    scope.querySelectorAll('[data-tilt]').forEach((el) => {
      if (el._cfTiltBound) return;
      el._cfTiltBound = true;
      let raf = 0;
      const maxDeg = parseFloat(el.dataset.tilt || '2.4');
      el.addEventListener('mousemove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = el.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          const rx = (-py * maxDeg * 2).toFixed(2);
          const ry = (px * maxDeg * 2).toFixed(2);
          el.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
        });
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });

    scope.querySelectorAll('[data-magnetic]').forEach((el) => {
      if (el._cfMagBound) return;
      el._cfMagBound = true;
      let raf = 0;
      const pull = parseFloat(el.dataset.magnetic || '5');
      el.addEventListener('mousemove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const r = el.getBoundingClientRect();
          const dx = ((e.clientX - r.left) / r.width - 0.5) * 2 * pull;
          const dy = ((e.clientY - r.top) / r.height - 0.5) * 2 * (pull * 0.65);
          el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        });
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  function ensureCursorOrb() {
    return;
    if (!FINE_POINTER() || REDUCED() || global.innerWidth < 900) return;
    if (document.querySelector('.cf-cursor-orb')) return;
    const orb = document.createElement('div');
    orb.className = 'cf-cursor-orb';
    orb.setAttribute('aria-hidden', 'true');
    document.body.prepend(orb);
    let raf = 0, mx = -500, my = -500;
    document.addEventListener('mousemove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        orb.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
        orb.style.opacity = '1';
      });
    }, { passive: true });
    document.addEventListener('mouseleave', () => { orb.style.opacity = '0'; });
  }

  function pulseValue(el) {
    if (!el || REDUCED()) return;
    el.classList.remove('cf-pulse-pop');
    void el.offsetWidth;
    el.classList.add('cf-pulse-pop');
  }

  // Smooth quartic ease-out number counter
  function animateCounter(el, target, formatFn, duration) {
    if (!el) return;
    const end = Number(target) || 0;
    const fmt = typeof formatFn === 'function' ? formatFn : (n) => String(Math.round(n));
    if (REDUCED() || duration === 0) {
      el.textContent = fmt(end);
      return;
    }
    const prev = parseFloat(el.dataset.cfVal);
    const start = isNaN(prev) ? 0 : prev;
    el.dataset.cfVal = String(end);
    if (start === end) {
      el.textContent = fmt(end);
      return;
    }
    const dur = duration || 420;
    const t0 = performance.now();
    if (el._cfAnimId) cancelAnimationFrame(el._cfAnimId);
    if (el._cfAnimTimer) clearTimeout(el._cfAnimTimer);
    const finish = () => {
      if (el._cfAnimId) cancelAnimationFrame(el._cfAnimId);
      el._cfAnimId = 0;
      el._cfAnimTimer = 0;
      el.textContent = fmt(end);
    };
    el._cfAnimTimer = setTimeout(finish, dur + 80);
    const step = (now) => {
      const p = Math.max(0, Math.min((now - t0) / dur, 1));
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(start + (end - start) * eased);
      if (p < 1) {
        el._cfAnimId = requestAnimationFrame(step);
      } else {
        finish();
      }
    };
    el._cfAnimId = requestAnimationFrame(step);
  }

  // IntersectionObserver scroll reveal (supports .cf-scroll-reveal and .cf-seam-bridge)
  let _scrollObs = null;
  function initScrollReveals(root) {
    const els = (root || document).querySelectorAll('.cf-scroll-reveal, .cf-seam-bridge');
    if (!els.length) return;
    if (REDUCED() || !('IntersectionObserver' in global)) {
      els.forEach((el) => el.classList.add('in-view'));
      return;
    }
    if (!_scrollObs) {
      _scrollObs = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in-view');
            _scrollObs.unobserve(en.target);
          }
        });
      }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
    }
    els.forEach((el) => _scrollObs.observe(el));
  }

  // Scroll Progress Rail, Dynamic Background Transformation & Parallax
  let _scrollBound = false;
  let _scrollProgress = 0;
  function ensureScrollChoreography() {
    if (!document.querySelector('.cf-scroll-rail')) {
      const rail = document.createElement('div');
      rail.className = 'cf-scroll-rail';
      rail.setAttribute('aria-hidden', 'true');
      document.body.prepend(rail);
    }
    if (_scrollBound) return;
    _scrollBound = true;

    let raf = 0;
    const grainEl = document.querySelector('.cf-grain');
    const cloudsEl = document.querySelector('.cf-clouds');
    const railEl = document.querySelector('.cf-scroll-rail');
    const syncScrollVars = () => {
      raf = 0;
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - global.innerHeight);
      const y = Math.max(0, global.scrollY || docEl.scrollTop || 0);
      const p = Math.min(1, Math.max(0, y / maxScroll));
      _scrollProgress = p;
      const pStr = p.toFixed(4);
      if (grainEl) grainEl.style.setProperty('--scroll-p', pStr);
      if (cloudsEl) cloudsEl.style.setProperty('--scroll-p', pStr);
      if (railEl) railEl.style.transform = `scaleX(${pStr})`;

      const stadium = document.getElementById('viewerStadiumStage');
      if (stadium && stadium.style.display !== 'none' && !REDUCED()) {
        const shiftY = Math.min(54, y * 0.14);
        stadium.style.transform = `translate3d(0, ${shiftY.toFixed(1)}px, 0)`;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(syncScrollVars);
    };
    global.addEventListener('scroll', onScroll, { passive: true });
    global.addEventListener('resize', onScroll, { passive: true });
    syncScrollVars();
  }

  // GSAP + ScrollTrigger Seamless Experience Layer (graceful if offline)
  let _gsapReady = false;
  function initGsapChoreography() {
    if (_gsapReady || REDUCED()) return;
    const g = global.gsap;
    const ST = global.ScrollTrigger;
    if (!g) return;
    _gsapReady = true;
    try {
      if (ST) g.registerPlugin(ST);
      const heroTargets = document.querySelectorAll('#viewerShowcase .hero-kicker, #viewerShowcase .hero-h1, #viewerShowcase .hero-p, #viewerShowcase .hero-cta');
      if (heroTargets.length) {
        g.from(heroTargets, {
          y: 16,
          duration: 0.72,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform'
        });
      }
      if (ST) {
        const caps = document.querySelectorAll('#viewerShowcase .cap-row');
        if (caps.length) {
          g.from(caps, {
            y: 22,
            duration: 0.65,
            stagger: 0.1,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: '#viewerShowcase .cap-list', start: 'top 86%', once: true }
          });
        }
        const plans = document.querySelectorAll('#saasPlansSection .plan-card');
        if (plans.length) {
          g.from(plans, {
            y: 20,
            duration: 0.6,
            stagger: 0.1,
            ease: 'power2.out',
            clearProps: 'transform',
            scrollTrigger: { trigger: '#saasPlansSection', start: 'top 86%', once: true }
          });
        }
        document.querySelectorAll('.cf-story-step').forEach((step, idx) => {
          ST.create({
            trigger: step,
            start: 'top 62%',
            end: 'bottom 42%',
            onEnter: () => setStoryPhase(idx),
            onEnterBack: () => setStoryPhase(idx)
          });
        });
      }
    } catch {}
  }

  // Environment-Reactive Stadium Lighting & Surge Control
  function setMatchdayEnv(env) {
    const valid = ['powerplay', 'auction', 'death', 'mvp'];
    const targetEnv = valid.includes(env) ? env : 'powerplay';
    document.body.dataset.cfEnv = targetEnv;
    document.querySelectorAll('.cf-env-chip[data-env]').forEach((c) => {
      const on = c.dataset.env === targetEnv;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function flashArenaSurge() {
    if (REDUCED()) return;
    const g = document.querySelector('.cf-grain');
    if (!g) return;
    g.classList.remove('surge');
    void g.offsetWidth;
    g.classList.add('surge');
  }

  // Interactive 3D Cricket Ball + Live Data Orbital Telemetry Engine
  const STORY_PHASES = [
    { label: 'Powerplay Swing', env: 'powerplay', rpm: '1,850 RPM', swing: '14.2° In', seam: '22° Upright', speedX: 0.011, speedY: 0.016, tilt: 0.36, bars: [0.46, 0.72, 0.88, 0.58, 0.76, 0.64, 0.82, 0.54, 0.69, 0.91, 0.62, 0.74] },
    { label: 'Auction Floor Spin', env: 'auction', rpm: '2,420 RPM', swing: '08.5° Drift', seam: '38° Scramble', speedX: 0.018, speedY: 0.025, tilt: 0.68, bars: [0.68, 0.85, 0.95, 0.78, 0.61, 0.92, 0.74, 0.88, 0.53, 0.79, 0.94, 0.71] },
    { label: 'Death Yorker Pace', env: 'death', rpm: '2,890 RPM', swing: '04.1° Reverse', seam: '12° Skiddy', speedX: 0.026, speedY: 0.036, tilt: 0.21, bars: [0.92, 0.84, 0.98, 0.76, 0.95, 0.89, 0.67, 0.96, 0.88, 0.99, 0.78, 0.91] }
  ];
  let _activePhase = 0;
  let _customTelemetryBars = null;
  let _ball3dState = { targetRx: 0.4, targetRy: 0.6, rx: 0.4, ry: 0.6, rz: 0.25, hoverBoost: 1 };

  function setLiveBallTelemetry(opts) {
    if (!opts) return;
    const rpmEl = document.getElementById('cf3dRpmVal');
    const swgEl = document.getElementById('cf3dSwingVal');
    const seamEl = document.getElementById('cf3dSeamVal');
    const modeEl = document.getElementById('cf3dPhaseBadge');
    if (opts.rpm && rpmEl) { rpmEl.textContent = opts.rpm; pulseValue(rpmEl); }
    if (opts.swing && swgEl) { swgEl.textContent = opts.swing; }
    if (opts.seam && seamEl) { seamEl.textContent = opts.seam; }
    if (opts.label && modeEl) { modeEl.textContent = opts.label; }
    if (Array.isArray(opts.bars) && opts.bars.length) {
      _customTelemetryBars = opts.bars.slice(0, 12);
    }
  }

  function setStoryPhase(idx) {
    const safeIdx = Math.max(0, Math.min(STORY_PHASES.length - 1, Number(idx) || 0));
    _activePhase = safeIdx;
    _customTelemetryBars = null;
    const ph = STORY_PHASES[safeIdx];
    const storyWrap = document.getElementById('cfStorySection');
    if (storyWrap) storyWrap.dataset.phase = String(safeIdx);
    const steps = document.querySelectorAll('.cf-story-step');
    steps.forEach((s, i) => {
      const active = i === safeIdx;
      s.classList.toggle('active', active);
      s.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    const rpmEl = document.getElementById('cf3dRpmVal');
    const swgEl = document.getElementById('cf3dSwingVal');
    const seamEl = document.getElementById('cf3dSeamVal');
    const modeEl = document.getElementById('cf3dPhaseBadge');
    if (rpmEl) rpmEl.textContent = ph.rpm;
    if (swgEl) swgEl.textContent = ph.swing;
    if (seamEl) seamEl.textContent = ph.seam;
    if (modeEl) modeEl.textContent = ph.label;
    _ball3dState.rz = ph.tilt;
    if (ph.env) setMatchdayEnv(ph.env);
  }

  let _threeRequested = false;
  const _threeWaiters = [];
  function loadThreeLazy(onReady) {
    if (global.THREE) { onReady(); return; }
    if (typeof onReady === 'function') _threeWaiters.push(onReady);
    if (_threeRequested) return;
    _threeRequested = true;
    const sc = document.createElement('script');
    sc.async = true;
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    sc.onload = () => {
      if (!global.THREE) return;
      while (_threeWaiters.length) {
        const cb = _threeWaiters.shift();
        try { cb(); } catch {}
      }
    };
    document.head.appendChild(sc);
  }

  function initCricketBall3D() {
    let canvas = document.getElementById('cf3dBallCanvas');
    const stage = document.getElementById('cf3dBallStage');
    if (!canvas || !stage || stage._cf3dBound) return;
    stage._cf3dBound = true;

    let stageVisible = true;
    let activeLoopMode = 'none';
    let rafHandle = 0;
    let drawOnceFn = null;

    const scheduleFrame = () => {
      if (rafHandle || !stageVisible || document.hidden) return;
      if (REDUCED() && activeLoopMode !== 'none') {
        if (drawOnceFn) drawOnceFn(false);
        return;
      }
      if (drawOnceFn) rafHandle = requestAnimationFrame(() => drawOnceFn(true));
    };

    const stopLoop = () => {
      if (rafHandle) {
        cancelAnimationFrame(rafHandle);
        rafHandle = 0;
      }
    };

    const pointerHandler = (clientX, clientY) => {
      const r = stage.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = (clientX - r.left) / r.width - 0.5;
      const ny = (clientY - r.top) / r.height - 0.5;
      _ball3dState.targetRy = nx * 2.8;
      _ball3dState.targetRx = ny * 2.2;
      _ball3dState.hoverBoost = 2.1;
      if (REDUCED() && drawOnceFn) drawOnceFn(false);
    };
    stage.addEventListener('mousemove', (e) => pointerHandler(e.clientX, e.clientY), { passive: true });
    stage.addEventListener('mouseleave', () => { _ball3dState.hoverBoost = 1; });
    stage.addEventListener('touchmove', (e) => {
      if (e.touches && e.touches[0]) pointerHandler(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    // Accessible keyboard rotation & phase cycling for 3D ball stage
    stage.setAttribute('tabindex', '0');
    stage.setAttribute('role', 'region');
    stage.setAttribute('aria-label', 'Interactive 3D cricket ball. Use arrow keys to rotate seam angle or Enter to switch delivery phase.');
    stage.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); _ball3dState.targetRy += 0.35; _ball3dState.hoverBoost = 1.6; }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); _ball3dState.targetRy -= 0.35; _ball3dState.hoverBoost = 1.6; }
      else if (e.key === 'ArrowUp') { e.preventDefault(); _ball3dState.targetRx -= 0.25; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); _ball3dState.targetRx += 0.25; }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStoryPhase((_activePhase + 1) % STORY_PHASES.length); }
      if (REDUCED() && drawOnceFn) drawOnceFn(false);
    });

    // Click + arrow key + ScrollTrigger/Intersection handler for cricket storytelling chapters
    const stepEls = Array.from(document.querySelectorAll('.cf-story-step'));
    stepEls.forEach((step, idx) => {
      step.addEventListener('click', () => { setStoryPhase(idx); if (REDUCED() && drawOnceFn) drawOnceFn(false); });
      step.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          const next = stepEls[(idx + 1) % stepEls.length];
          setStoryPhase((idx + 1) % stepEls.length);
          next.focus();
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const prevIdx = (idx - 1 + stepEls.length) % stepEls.length;
          setStoryPhase(prevIdx);
          stepEls[prevIdx].focus();
        }
      });
    });
    if (stepEls.length && 'IntersectionObserver' in global) {
      const mountTs = performance.now();
      const stepObs = new IntersectionObserver((entries) => {
        if (performance.now() - mountTs < 450 && (global.scrollY || 0) < 120) return;
        entries.forEach((en) => {
          if (en.isIntersecting) {
            const i = Number(en.target.dataset.phase || '0');
            setStoryPhase(i);
          }
        });
      }, { threshold: 0.65, rootMargin: '-22% 0px -30% 0px' });
      stepEls.forEach((s) => stepObs.observe(s));
    }
    setStoryPhase(0);

    const startThreeRenderer = () => {
      const T = global.THREE;
      if (!T || activeLoopMode === 'webgl') return false;
      try {
        // Fresh canvas avoids WebGL context failure if 2D context was previously bound
        if (activeLoopMode === '2d') {
          stopLoop();
          const fresh = document.createElement('canvas');
          fresh.id = 'cf3dBallCanvas';
          canvas.replaceWith(fresh);
          canvas = fresh;
        }
        const w = Math.max(240, stage.clientWidth || 340);
        const h = Math.max(220, stage.clientHeight || 250);
        const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
        renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);

        const scene = new T.Scene();
        const camera = new T.PerspectiveCamera(34, w / h, 0.1, 100);
        camera.position.set(0, 0, 5.2);

        const ambient = new T.AmbientLight('#FFFFFF', 0.65);
        scene.add(ambient);
        const keyLight = new T.DirectionalLight('#FFFFFF', 1.2);
        keyLight.position.set(3.5, 4, 4);
        scene.add(keyLight);
        const rimLight = new T.DirectionalLight('#FF7A2F', 0.9);
        rimLight.position.set(-4, -2.5, 2.5);
        scene.add(rimLight);

        const ballGroup = new T.Group();
        scene.add(ballGroup);

        const texCanvas = document.createElement('canvas');
        texCanvas.width = 512; texCanvas.height = 256;
        const tctx = texCanvas.getContext('2d');
        tctx.fillStyle = '#082436';
        tctx.fillRect(0, 0, 512, 256);
        tctx.fillStyle = '#FFFFFF';
        tctx.globalAlpha = 0.08;
        for (let i = 0; i < 60; i++) tctx.fillRect((i * 19) % 512, (i * 37) % 256, 4, 2);
        tctx.globalAlpha = 1;
        tctx.fillStyle = '#10B981';
        tctx.fillRect(0, 121, 512, 14);
        tctx.fillStyle = '#FFFFFF';
        for (let x = 4; x < 512; x += 14) {
          tctx.fillRect(x, 117, 6, 3);
          tctx.fillRect(x + 4, 136, 6, 3);
        }
        const tex = new T.CanvasTexture(texCanvas);

        const sphereGeo = new T.SphereGeometry(1.32, 42, 42);
        const sphereMat = new T.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.14 });
        const sphere = new T.Mesh(sphereGeo, sphereMat);
        ballGroup.add(sphere);

        const seamGeo = new T.TorusGeometry(1.335, 0.038, 12, 72);
        const seamMat = new T.MeshStandardMaterial({ color: '#10B981', emissive: '#10B981', emissiveIntensity: 0.32, roughness: 0.35 });
        const seam = new T.Mesh(seamGeo, seamMat);
        seam.rotation.x = Math.PI / 2;
        ballGroup.add(seam);

        const orbitGeo = new T.TorusGeometry(1.78, 0.014, 8, 72);
        const orbitMat = new T.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.32 });
        const orbit = new T.Mesh(orbitGeo, orbitMat);
        orbit.rotation.x = 1.15;
        orbit.rotation.y = 0.42;
        scene.add(orbit);

        // Live 3D Orbital Data Telemetry Bars around the ball
        const barGroup = new T.Group();
        const barMeshes = [];
        const barGeo = new T.BoxGeometry(0.055, 1, 0.055);
        for (let bi = 0; bi < 12; bi++) {
          const ang = (bi / 12) * Math.PI * 2;
          const bMat = new T.MeshBasicMaterial({
            color: bi % 3 === 0 ? '#FF7A2F' : '#10B981',
            transparent: true,
            opacity: bi % 3 === 0 ? 0.92 : 0.48
          });
          const bm = new T.Mesh(barGeo, bMat);
          bm.position.set(Math.cos(ang) * 1.78, 0, Math.sin(ang) * 1.78);
          bm.lookAt(0, 0, 0);
          barGroup.add(bm);
          barMeshes.push(bm);
        }
        orbit.add(barGroup);

        global.addEventListener('resize', () => {
          const nw = Math.max(240, stage.clientWidth || 340);
          const nh = Math.max(220, stage.clientHeight || 250);
          camera.aspect = nw / nh;
          camera.updateProjectionMatrix();
          renderer.setSize(nw, nh, false);
        }, { passive: true });

        activeLoopMode = 'webgl';
        drawOnceFn = (cont) => {
          rafHandle = 0;
          const ph = STORY_PHASES[_activePhase];
          const bars = _customTelemetryBars || ph.bars;
          const scrollBias = _scrollProgress * 3.14;
          if (!REDUCED()) {
            _ball3dState.rx += (_ball3dState.targetRx - _ball3dState.rx) * 0.06;
            _ball3dState.ry += (_ball3dState.targetRy - _ball3dState.ry) * 0.06;
            ballGroup.rotation.y += ph.speedY * _ball3dState.hoverBoost;
            ballGroup.rotation.x = _ball3dState.rx + Math.sin(performance.now() * 0.0012) * 0.12;
            ballGroup.rotation.z = ph.tilt + (_ball3dState.ry * 0.25);
            orbit.rotation.z = scrollBias * 0.55;
            orbit.rotation.x = 1.1 + _ball3dState.rx * 0.25;
            barGroup.rotation.y += ph.speedY * 0.45;
          }
          for (let bi = 0; bi < barMeshes.length; bi++) {
            const targetH = 0.16 + ((bars[bi % bars.length] || 0.5) * 0.42);
            barMeshes[bi].scale.y += (targetH - barMeshes[bi].scale.y) * 0.14;
          }
          renderer.render(scene, camera);
          if (cont && stageVisible && !document.hidden && !REDUCED()) scheduleFrame();
        };
        drawOnceFn(true);
        return true;
      } catch {
        return false;
      }
    };

    const start2DFallback = () => {
      if (activeLoopMode === 'webgl' || activeLoopMode === '2d') return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      activeLoopMode = '2d';
      let angleY = 0.4;
      drawOnceFn = (cont) => {
        rafHandle = 0;
        const cw = Math.max(240, stage.clientWidth || 340);
        const ch = Math.max(220, stage.clientHeight || 250);
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
        ctx.clearRect(0, 0, cw, ch);

        const cx = cw / 2, cy = ch / 2, rad = Math.min(cw, ch) * 0.34;
        const ph = STORY_PHASES[_activePhase];
        if (!REDUCED()) {
          _ball3dState.rx += (_ball3dState.targetRx - _ball3dState.rx) * 0.08;
          _ball3dState.ry += (_ball3dState.targetRy - _ball3dState.ry) * 0.08;
          angleY += ph.speedY * _ball3dState.hoverBoost;
        }

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ph.tilt + _ball3dState.ry * 0.2);
        ctx.beginPath();
        ctx.ellipse(0, 0, rad * 1.38, rad * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Live 3D projected data bars orbiting the match ball
        const bars = _customTelemetryBars || ph.bars || [];
        for (let bi = 0; bi < 12; bi++) {
          const ang = angleY * 0.65 + (bi / 12) * Math.PI * 2;
          const bx = Math.cos(ang) * rad * 1.38;
          const by = Math.sin(ang) * rad * 0.42;
          const val = bars[bi % bars.length] || 0.55;
          const bh = 8 + val * 18;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx, by - bh);
          ctx.strokeStyle = bi % 3 === 0 ? '#FF7A2F' : 'rgba(16, 185, 129, 0.72)';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        ctx.restore();

        const grad = ctx.createRadialGradient(cx - rad * 0.34, cy - rad * 0.34, rad * 0.12, cx, cy, rad);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.24, '#082436');
        grad.addColorStop(1, '#082436');
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.stroke();

        const tiltX = _ball3dState.rx + 0.45;
        const drawSeamRing = (offsetZ, color, width, dash) => {
          ctx.beginPath();
          let started = false;
          for (let i = 0; i <= 64; i++) {
            const t = (i / 64) * Math.PI * 2;
            const x = Math.cos(t) * rad * 0.99;
            const y = offsetZ * rad * 0.08;
            const z = Math.sin(t) * rad * 0.99;
            const x1 = x * Math.cos(angleY) - z * Math.sin(angleY);
            const z1 = x * Math.sin(angleY) + z * Math.cos(angleY);
            const y2 = y * Math.cos(tiltX) - z1 * Math.sin(tiltX);
            const z2 = y * Math.sin(tiltX) + z1 * Math.cos(tiltX);
            if (z2 >= -rad * 0.08) {
              if (!started) { ctx.moveTo(cx + x1, cy + y2); started = true; }
              else ctx.lineTo(cx + x1, cy + y2);
            } else {
              started = false;
            }
          }
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          ctx.setLineDash(dash);
          ctx.stroke();
        };
        drawSeamRing(0, '#10B981', 4.5, []);
        drawSeamRing(-1, '#FFFFFF', 1.4, [4, 4]);
        drawSeamRing(1, '#FFFFFF', 1.4, [4, 4]);
        ctx.setLineDash([]);

        if (cont && stageVisible && !document.hidden && !REDUCED()) scheduleFrame();
      };
      drawOnceFn(true);
    };

    // Pause animation completely when scrolled offscreen or tab hidden
    if ('IntersectionObserver' in global) {
      stageVisible = false;
      const visObs = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          stageVisible = en.isIntersecting;
          if (stageVisible) {
            if (!startThreeRenderer()) {
              start2DFallback();
              loadThreeLazy(() => startThreeRenderer());
            }
            scheduleFrame();
          } else {
            stopLoop();
          }
        });
      }, { rootMargin: '180px 0px', threshold: 0.01 });
      visObs.observe(stage);
    } else {
      if (!startThreeRenderer()) start2DFallback();
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopLoop();
      else if (stageVisible) scheduleFrame();
    });
  }

  // Ctrl+K / Cmd+K Command Palette
  const CmdPalette = {
    _provider: null,
    _items: [],
    _sel: 0,
    _prevFocus: null,
    mount(providerFn) {
      this._provider = providerFn;
      if (document.getElementById('cfCmdPalette')) return;
      const ov = document.createElement('div');
      ov.id = 'cfCmdPalette';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-modal', 'true');
      ov.setAttribute('aria-label', 'Quick Navigation & Search');
      ov.innerHTML = `
        <div class="cf-cmd-panel" onclick="event.stopPropagation()">
          <div class="cf-cmd-input-row">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--cf-gold-hi)" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input id="cfCmdInput" type="text" placeholder="Jump to section, switch division, or find player..." autocomplete="off">
            <button type="button" class="cf-kbd" style="cursor:pointer" onclick="CricForgeUI.closeCmd()">ESC</button>
          </div>
          <div class="cf-cmd-list" id="cfCmdList"></div>
          <div class="cf-cmd-foot">
            <span>Navigate with &uarr; &darr; &middot; Open with &crarr;</span>
            <span>CricForge Command</span>
          </div>
        </div>
      `;
      ov.addEventListener('click', () => this.close());
      document.body.appendChild(ov);

      const inp = document.getElementById('cfCmdInput');
      inp.addEventListener('input', () => this.render(inp.value));
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          this._sel = Math.min(this._sel + 1, Math.max(0, this._items.length - 1));
          this._highlight();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          this._sel = Math.max(0, this._sel - 1);
          this._highlight();
        } else if (e.key === 'Enter' && this._items[this._sel]) {
          e.preventDefault();
          const chosen = this._items[this._sel];
          this.close();
          if (chosen.run) chosen.run();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this.close();
        }
      });

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          if (ov.classList.contains('open')) this.close();
          else this.open();
        }
      });
    },
    open() {
      const ov = document.getElementById('cfCmdPalette');
      if (!ov) return;
      this._prevFocus = document.activeElement;
      ov.classList.add('open');
      const inp = document.getElementById('cfCmdInput');
      inp.value = '';
      this._sel = 0;
      this.render('');
      requestAnimationFrame(() => inp.focus());
    },
    close() {
      const ov = document.getElementById('cfCmdPalette');
      if (ov) ov.classList.remove('open');
      if (this._prevFocus && typeof this._prevFocus.focus === 'function') {
        try { this._prevFocus.focus(); } catch {}
      }
      this._prevFocus = null;
    },
    render(q) {
      const listEl = document.getElementById('cfCmdList');
      if (!listEl || !this._provider) return;
      const needle = (q || '').trim().toLowerCase();
      const raw = this._provider(needle) || [];
      this._items = needle
        ? raw.filter((it) => (it.label + ' ' + (it.sub || '') + ' ' + (it.group || '')).toLowerCase().includes(needle))
        : raw;
      this._sel = 0;
      if (!this._items.length) {
        listEl.innerHTML = `<div style="padding:1.5rem;text-align:center;font-size:13px;color:var(--cf-muted)">No matching commands or players found.</div>`;
        return;
      }
      let lastGroup = null;
      listEl.innerHTML = this._items.slice(0, 14).map((it, idx) => {
        const hdr = it.group && it.group !== lastGroup
          ? `<div class="cf-cmd-group-lbl">${it.group}</div>`
          : '';
        lastGroup = it.group;
        return `${hdr}<button type="button" class="cf-cmd-item${idx === 0 ? ' sel' : ''}" data-cmd-idx="${idx}">
          <span>${it.label}</span>
          <span class="cf-cmd-item-sub">${it.sub || ''}</span>
        </button>`;
      }).join('');
      listEl.querySelectorAll('.cf-cmd-item').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.cmdIdx);
          const item = this._items[idx];
          this.close();
          if (item && item.run) item.run();
        });
      });
    },
    _highlight() {
      const listEl = document.getElementById('cfCmdList');
      if (!listEl) return;
      listEl.querySelectorAll('.cf-cmd-item').forEach((el, idx) => {
        el.classList.toggle('sel', idx === this._sel);
        if (idx === this._sel) el.scrollIntoView({ block: 'nearest' });
      });
    }
  };

  // Custom Cricket Wagon-Wheel & Story Worm Chart Interactive Engine
  const ZONE_STORIES = {
    pp: { k: 'Powerplay Overs 1-6 · 64% Gaps Pierced', v: 'Covers & extra-cover drives drive early strike rate (148.6 SR) inside the 30-yard restriction ring.', env: 'powerplay' },
    mid: { k: 'Middle Overs 7-15 · Purse Reserve Corridor', v: 'Cow Corner boundary spikes track bid escalation discipline while keeping reserve budgets intact.', env: 'auction' },
    stump: { k: 'Straight Corridor · 3-Step Dismissal Guard', v: 'Straight bat trajectory vectors pair directly with wicket dismissal type & fielder credit attribution.', env: 'death' },
    fine: { k: 'Death Crunch 16-20 · Pressure MVP Multiplier', v: 'Fine-leg scoops & yorker counters trigger high-leverage MVP impact weights automatically.', env: 'mvp' }
  };

  const WORM_STORIES = {
    '3': { x: 86, y: 158, k: 'Over 03 · 28/0 · Early Seam Control', v: 'Opening bowlers hold upright 22° seam until batsman pierces wide cover point.', env: 'powerplay' },
    '6': { x: 146, y: 128, k: 'Over 06 · 58/1 · Powerplay Surge Peak', v: 'Batting team finishes powerplay +14 ahead of par; fielding captain pulls point back.', env: 'powerplay' },
    '13': { x: 238, y: 84, k: 'Over 13 · 118/3 · Dual Spin Squeeze', v: 'Scrambled-seam spinners take 2 quick scalps; auction/bench depth stabilizes run rate.', env: 'auction' },
    '19': { x: 326, y: 34, k: 'Over 19 · 184/5 · Death Acceleration', v: '22-run penultimate over sends MVP leverage index surging with Neon Lime momentum.', env: 'death' }
  };

  function initWagonWheelRadar() {
    const band = document.getElementById('cfRadarSection');
    if (!band || band._cfRadarInit) return;
    band._cfRadarInit = true;
    const btns = Array.from(band.querySelectorAll('.cf-zone-btn[data-zone]'));
    const shots = band.querySelectorAll('.cf-radar-shot[data-zone]');
    const storyK = document.getElementById('cfZoneStoryK');
    const storyV = document.getElementById('cfZoneStoryV');

    const setZone = (zone) => {
      btns.forEach((b) => {
        const active = b.dataset.zone === zone;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      shots.forEach((s) => s.classList.toggle('active', s.dataset.zone === zone));
      const meta = ZONE_STORIES[zone];
      if (meta) {
        if (storyK) storyK.textContent = meta.k;
        if (storyV) storyV.textContent = meta.v;
        setMatchdayEnv(meta.env);
      }
    };

    btns.forEach((b, idx) => {
      b.addEventListener('click', () => setZone(b.dataset.zone));
      if (FINE_POINTER()) b.addEventListener('mouseenter', () => setZone(b.dataset.zone));
      b.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          const next = btns[(idx + 1) % btns.length];
          setZone(next.dataset.zone);
          next.focus();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          const prev = btns[(idx - 1 + btns.length) % btns.length];
          setZone(prev.dataset.zone);
          prev.focus();
        }
      });
    });
    setZone('pp');

    // Interactive Chart Mode Switcher (Wagon Wheel <-> Innings Worm Story)
    const chartTabs = Array.from(band.querySelectorAll('.cf-chart-tab[data-chart]'));
    const radarBox = document.getElementById('cfRadarSvgBox');
    const wormBox = document.getElementById('cfWormSvgBox');
    const switchChart = (mode) => {
      chartTabs.forEach((t) => {
        const on = t.dataset.chart === mode;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (radarBox) radarBox.style.display = mode === 'radar' ? '' : 'none';
      if (wormBox) wormBox.style.display = mode === 'worm' ? '' : 'none';
    };
    chartTabs.forEach((t) => t.addEventListener('click', () => switchChart(t.dataset.chart)));

    // Story Worm Over Milestone Interactions
    const pins = Array.from(band.querySelectorAll('.cf-worm-pin[data-over]'));
    const ring = document.getElementById('cfWormFocusRing');
    const setOverPin = (over) => {
      const m = WORM_STORIES[over];
      if (!m) return;
      pins.forEach((p) => p.classList.toggle('active', p.dataset.over === over));
      if (ring) {
        ring.setAttribute('cx', String(m.x));
        ring.setAttribute('cy', String(m.y));
      }
      if (storyK) storyK.textContent = m.k;
      if (storyV) storyV.textContent = m.v;
      setMatchdayEnv(m.env);
    };
    pins.forEach((p, idx) => {
      p.addEventListener('click', () => setOverPin(p.dataset.over));
      p.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const nxt = pins[(idx + (e.key === 'ArrowRight' ? 1 : pins.length - 1)) % pins.length];
          setOverPin(nxt.dataset.over);
          nxt.focus();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setOverPin(p.dataset.over);
        }
      });
    });
  }

  // Zero-Refresh Live Telemetry Stream (Benchmark Public Feed; pauses when hidden)
  function initLiveTelemetryStream() {
    const pulseEl = document.getElementById('cfLivePulseTxt');
    const balls = Array.from(document.querySelectorAll('#viewerShowcase .hero-over-balls .hero-ball'));
    const showcase = document.getElementById('viewerShowcase');
    if (showcase && showcase.querySelector('.hero-cta') && !document.getElementById('cfChalkArc')) {
      const chalk = document.createElement('div');
      chalk.id = 'cfChalkArc';
      chalk.className = 'cf-chalk-arc';
      chalk.setAttribute('aria-hidden', 'true');
      showcase.appendChild(chalk);

      const cta = showcase.querySelector('.hero-cta');
      if (cta && !document.getElementById('cfStadiumCrowdBar')) {
        const bar = document.createElement('div');
        bar.id = 'cfStadiumCrowdBar';
        bar.className = 'cf-stadium-crowd-bar';
        bar.innerHTML = `<span class="cf-crowd-dot" aria-hidden="true"></span><span>FLOODLIGHTS ON · PITCH PACE 142 km/h</span><span style="color:#10B981;font-weight:700" id="cfCrowdStatus">CROWD: PACKED HOUSE</span>`;
        cta.insertAdjacentElement('afterend', bar);
      }
    }
    if (!pulseEl && !balls.length) return;
    if (document._cfLiveStreamStarted) return;
    document._cfLiveStreamStarted = true;

    const frames = [
      { txt: 'Live Sync · Over 16.4 · 148/4 (CR 8.88)', ballIdx: 4, crowd: 'CROWD: 94 dB · DEATH OVERS' },
      { txt: 'Live Sync · Purse Guard Active · 22ms', ballIdx: 2, crowd: 'AUCTION ROOM: BIDDING LIVE' },
      { txt: 'Live Sync · Yorker 141 km/h · Seam 18°', ballIdx: 5, crowd: 'BOWLER AT THE MARK' },
      { txt: 'Live Sync · Isolated Partitions Healthy', ballIdx: 1, crowd: 'CROWD: PACKED HOUSE' }
    ];
    let step = 0;
    setInterval(() => {
      if (document.hidden || REDUCED()) return;
      const sc = document.getElementById('viewerShowcase');
      if (!sc || sc.style.display === 'none') return;
      const f = frames[step % frames.length];
      step++;
      if (pulseEl) pulseEl.textContent = f.txt;
      const crowdEl = document.getElementById('cfCrowdStatus');
      if (crowdEl) crowdEl.textContent = f.crowd;
      if (balls.length) {
        balls.forEach((b, i) => b.classList.toggle('boundary', i === f.ballIdx));
      }
    }, 3400);
  }

  // Dugout Keyboard Shortcuts Modal & Cricket Hotkey Engine
  function ensureShortcutSheet() {
    if (document.getElementById('cfKeySheet')) return;
    const isScorer = /scoring\.html/i.test(global.location.pathname || '');
    const sh = document.createElement('div');
    sh.id = 'cfKeySheet';
    sh.setAttribute('role', 'dialog');
    sh.setAttribute('aria-modal', 'true');
    sh.setAttribute('aria-label', 'Cricket Keyboard Shortcuts');
    const rows = isScorer ? [
      ['0 – 6 (except 5)', 'Record runs on live crease scorer'],
      ['W', 'Open 3-step dismissal wicket dialog'],
      ['U', 'Undo last ball cleanly'],
      ['Ctrl + K  /  /', 'Open Match Center Command Jump'],
      ['Esc', 'Close active dialog or sheet']
    ] : [
      ['1 – 4', 'Switch Floodlight Arena Phase'],
      ['J  /  K', 'Step Next / Previous Over Section'],
      ['P  /  M  /  Y  /  F', 'Switch Wagon-Wheel Field Zones'],
      ['W', 'Toggle 360° Radar & Over Story Chart'],
      ['Ctrl + K  /  /', 'Open Quick Command & Player Jump'],
      ['?  /  Esc', 'Toggle or Close Shortcut Dugout']
    ];
    sh.innerHTML = `
      <div class="cf-key-panel" onclick="event.stopPropagation()">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.85rem">
          <div>
            <div style="font-family:'JetBrains Mono',monospace;font-size:10px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#10B981">Dugout Command Keys</div>
            <div style="font-family:'Syne',sans-serif;font-size:1.15rem;font-weight:700;color:#FFFFFF;margin-top:2px">Keyboard Match Shortcuts</div>
          </div>
          <button type="button" class="cf-kbd" style="cursor:pointer;padding:4px 9px" onclick="CricForgeUI.toggleShortcuts(false)">ESC</button>
        </div>
        <div>
          ${rows.map(([k, d]) => `<div class="cf-key-row"><span>${d}</span><span class="cf-key-caps"><span class="cf-kbd">${k}</span></span></div>`).join('')}
        </div>
      </div>
    `;
    sh.addEventListener('click', () => toggleShortcuts(false));
    document.body.appendChild(sh);
  }

  let _shortcutPrevFocus = null;
  function toggleShortcuts(force) {
    ensureShortcutSheet();
    const sh = document.getElementById('cfKeySheet');
    if (!sh) return;
    const nextState = typeof force === 'boolean' ? force : !sh.classList.contains('open');
    if (nextState) {
      _shortcutPrevFocus = document.activeElement;
      sh.classList.add('open');
      const btn = sh.querySelector('button');
      if (btn) btn.focus();
    } else {
      sh.classList.remove('open');
      if (_shortcutPrevFocus && typeof _shortcutPrevFocus.focus === 'function') {
        try { _shortcutPrevFocus.focus(); } catch {}
      }
      _shortcutPrevFocus = null;
    }
  }

  function initCricketShortcuts() {
    if (document._cfKeysBound) return;
    document._cfKeysBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      if (document.querySelector('#cfCmdPalette.open') || document.querySelector('.ov.open')) return;

      const sheetOpen = !!document.getElementById('cfKeySheet')?.classList.contains('open');
      if (e.key === '?') {
        e.preventDefault();
        toggleShortcuts();
        return;
      }
      if (sheetOpen) return;

      if (e.key === '/') {
        if (document.getElementById('cfCmdPalette') || typeof global.CricForgeUI?.openCmd === 'function') {
          e.preventDefault();
          CmdPalette.open();
        }
        return;
      }

      if (/scoring\.html/i.test(global.location.pathname || '')) return;

      if (e.key === '1') { setMatchdayEnv('auction'); return; }
      if (e.key === '2') { setMatchdayEnv('powerplay'); return; }
      if (e.key === '3') { setMatchdayEnv('mvp'); return; }
      if (e.key === '4') { setMatchdayEnv('death'); return; }

      const k = e.key.toLowerCase();
      if (k === 'w') {
        const tabs = Array.from(document.querySelectorAll('#cfRadarSection .cf-chart-tab'));
        const curIdx = tabs.findIndex((t) => t.classList.contains('active'));
        if (tabs.length >= 2) tabs[(curIdx + 1) % tabs.length].click();
        return;
      }
      const zoneMap = { p: 'pp', m: 'mid', y: 'stump', f: 'fine' };
      if (zoneMap[k]) {
        const zb = document.querySelector(`#cfRadarSection .cf-zone-btn[data-zone="${zoneMap[k]}"]`);
        if (zb) zb.click();
        return;
      }
      if (k === 'j' || k === 'k') {
        const dots = Array.from(document.querySelectorAll('#cfOverNav .cf-over-dot[data-jump]'));
        if (!dots.length) return;
        const cur = Math.max(0, dots.findIndex((d) => d.classList.contains('active')));
        const nxtIdx = k === 'j' ? Math.min(dots.length - 1, cur + 1) : Math.max(0, cur - 1);
        dots[nxtIdx].click();
      }
    });
  }

  // Unexpected Right-Edge Over-Marker Navigation Spine
  function initOverSpineNav() {
    const rail = document.getElementById('cfOverNav');
    if (!rail || rail._cfOverInit) return;
    rail._cfOverInit = true;
    const dots = Array.from(rail.querySelectorAll('.cf-over-dot[data-jump]'));
    const setActiveDot = (targetDot) => {
      dots.forEach((d) => {
        const on = d === targetDot;
        d.classList.toggle('active', on);
        if (on) d.setAttribute('aria-current', 'location');
        else d.removeAttribute('aria-current');
      });
    };
    dots.forEach((btn) => {
      btn.addEventListener('click', () => {
        const tgt = document.getElementById(btn.dataset.jump);
        if (tgt && typeof tgt.scrollIntoView === 'function') {
          tgt.scrollIntoView({ behavior: REDUCED() ? 'auto' : 'smooth', block: 'start' });
        }
        setActiveDot(btn);
      });
    });
    if ('IntersectionObserver' in global && dots.length) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            const id = en.target.id;
            const match = dots.find((d) => d.dataset.jump === id);
            if (match) setActiveDot(match);
          }
        });
      }, { threshold: 0.3, rootMargin: '-15% 0px -35% 0px' });
      dots.forEach((d) => {
        const el = document.getElementById(d.dataset.jump);
        if (el) obs.observe(el);
      });
    }
  }

  // Global Accessible Escape Key Handler for Modals & Broadcast Overlays
  function bindGlobalEscape() {
    if (document._cfEscBound) return;
    document._cfEscBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const keySh = document.getElementById('cfKeySheet');
      if (keySh && keySh.classList.contains('open')) {
        toggleShortcuts(false);
        return;
      }
      const palette = document.getElementById('cfCmdPalette');
      if (palette && palette.classList.contains('open')) {
        CmdPalette.close();
        return;
      }
      const openOvs = Array.from(document.querySelectorAll('.ov.open'));
      if (openOvs.length) {
        const topOv = openOvs[openOvs.length - 1];
        if (typeof global.closeModal === 'function' && topOv.id) global.closeModal(topOv.id);
        else topOv.classList.remove('open');
        return;
      }
      if (typeof global.closePlayerCard === 'function' && document.getElementById('playerCardModal')?.classList.contains('open')) {
        global.closePlayerCard();
        return;
      }
      if (typeof global.closeSpotlight === 'function' && document.getElementById('spotlight')?.classList.contains('on')) {
        global.closeSpotlight();
        return;
      }
      if (typeof global.closeLiveView === 'function' && document.getElementById('liveView')?.classList.contains('on')) {
        global.closeLiveView();
      }
    });
  }

  function escTxt(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function emptyStateHtml(opts) {
    const o = opts || {};
    const title = escTxt(o.title || 'Clean Scorebook');
    const body = escTxt(o.body || 'Nothing recorded here yet.');
    const cta = o.ctaHtml ? `<div style="margin-top:0.55rem">${o.ctaHtml}</div>` : '';
    return `<div class="cf-empty-state">
      <div class="cf-empty-crest" aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <line x1="7" y1="6" x2="7" y2="20"/><line x1="12" y1="6" x2="12" y2="20"/><line x1="17" y1="6" x2="17" y2="20"/>
          <line x1="6" y1="4.5" x2="11.3" y2="4.5"/><line x1="12.7" y1="4.5" x2="18" y2="4.5"/>
        </svg>
      </div>
      <div class="cf-empty-title">${title}</div>
      <div class="cf-empty-body">${body}</div>
      ${cta}
    </div>`;
  }

  function initAuctionBidCounterObserver() {
    const container = document.getElementById('auctionContent');
    if (!container || container._cfBidObs || typeof MutationObserver === 'undefined') return;
    let prevPid = null;
    let prevBid = null;
    const syncBid = () => {
      const bEl = container.querySelector('[data-cf-bid]');
      if (!bEl) { prevPid = null; prevBid = null; return; }
      const nextPid = bEl.getAttribute('data-cf-pid');
      const nextBid = Number(bEl.getAttribute('data-cf-bid')) || 0;
      if (prevPid === nextPid && prevBid !== null && prevBid !== nextBid) {
        bEl.dataset.cfVal = String(prevBid);
        animateCounter(bEl, nextBid, (n) => '₹' + Math.round(n).toLocaleString('en-IN'), 280);
        pulseValue(bEl);
      } else {
        bEl.dataset.cfVal = String(nextBid);
      }
      prevPid = nextPid;
      prevBid = nextBid;
    };
    const obs = new MutationObserver(syncBid);
    obs.observe(container, { childList: true });
    container._cfBidObs = obs;
  }

  // ═══════════════════════════════════════════════════════
  // 3D IPL-STYLE AUCTION AUDITORIUM ENGINE (Three.js + Reactive Lights + NPCs)
  // ═══════════════════════════════════════════════════════
  const _arena3d = {
    active: false,
    opts: null,
    rafId: 0,
    booting: false,
    renderer: null,
    scene: null,
    camera: null,
    fallback2d: false,
    camYaw: 0,
    camPitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    camPosCur: null,
    camLookCur: null,
    screenTex: null,
    screenCtx: null,
    screenCanvas: null,
    screenBorderMat: null,
    podiumRingMat: null,
    beamLeftMat: null,
    beamRightMat: null,
    hemiLight: null,
    dirLight: null,
    spotDecal: null,
    spotDecalMat: null,
    beamGroupL: null,
    beamGroupR: null,
    beamTargetX: 0,
    beamTargetZ: 0.4,
    crowdMesh: null,
    crowdMeta: [],
    crowdDummy: null,
    auctioneer: null,
    pods: [],
    podKey: '',
    lastMoodKey: '',
    gavelSlamUntil: 0,
    sparkParticles: null,
    sparkVel: [],
    photoCache: {},
    screenSignature: ''
  };

  const ARENA_MOODS = {
    idle: {
      bg: 0x050b18, key: 0xeef2ff, left: 0x3b82f6, right: 0x8b5cf6,
      floor: 0x6366f1, rim: 0x8b5cf6, screenBorder: 0x3b82f6,
      keyInt: 1.5, sideInt: 1.4, beamOp: 0.16
    },
    enter: {
      bg: 0x050b18, key: 0xffffff, left: 0x3b82f6, right: 0xa855f7,
      floor: 0x8b5cf6, rim: 0xd4af37, screenBorder: 0x60a5fa,
      keyInt: 2.1, sideInt: 1.85, beamOp: 0.24
    },
    bid: {
      bg: 0x050b18, key: 0xffffff, left: 0x2563eb, right: 0xa855f7,
      floor: 0x8b5cf6, rim: 0xd4af37, screenBorder: 0xd4af37,
      keyInt: 2.25, sideInt: 2.35, beamOp: 0.28
    },
    sold: {
      bg: 0x070e22, key: 0xfff8dc, left: 0xd4af37, right: 0x8b5cf6,
      floor: 0xd4af37, rim: 0xf5c451, screenBorder: 0xf5c451,
      keyInt: 2.7, sideInt: 2.9, beamOp: 0.34
    },
    unsold: {
      bg: 0x0b0b1a, key: 0xfecaca, left: 0xef4444, right: 0x4c1d95,
      floor: 0xef4444, rim: 0xef4444, screenBorder: 0xef4444,
      keyInt: 1.0, sideInt: 1.55, beamOp: 0.12
    }
  };

  const TEAM_BRANDS = [
    { hex: 0x2563eb, css: '#3B82F6', bg: '#091B3D', gold: '#F5C451' }, // Royal Blue
    { hex: 0xf5c451, css: '#F5C451', bg: '#1B1A26', gold: '#FFFFFF' }, // Metallic Gold
    { hex: 0xa855f7, css: '#A855F7', bg: '#190E36', gold: '#F5C451' }, // Velvet Purple
    { hex: 0xe11d48, css: '#F43F5E', bg: '#260E24', gold: '#F5C451' }, // Crimson Strike
    { hex: 0x06b6d4, css: '#22D3EE', bg: '#072038', gold: '#F5C451' }, // Electric Cyan
    { hex: 0xf97316, css: '#FB923C', bg: '#211328', gold: '#F5C451' }, // Ember Orange
    { hex: 0xec4899, css: '#F472B6', bg: '#210F2E', gold: '#F5C451' }, // Magenta Regal
    { hex: 0x10b981, css: '#34D399', bg: '#07222B', gold: '#F5C451' }  // Stadium Emerald
  ];

  function makeTeamBadgeTexture(THREE, abbr, accentHex, activeBgHex) {
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = activeBgHex || '#082436';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = accentHex || '#10B981';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 44px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((abbr || 'TM').slice(0, 3), 64, 66);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function makeSpotPoolTexture(THREE) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.38, 'rgba(255,255,255,0.42)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function makeArenaFloorTexture(THREE) {
    const cv = document.createElement('canvas');
    cv.width = 1024; cv.height = 1024;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#040915';
    ctx.fillRect(0, 0, 1024, 1024);

    // Baked central auditorium Blue & Purple LED illumination pools
    const cx = 512, cy = 480;
    const bluePool = ctx.createRadialGradient(cx - 120, cy - 40, 20, cx - 80, cy, 420);
    bluePool.addColorStop(0, 'rgba(59, 130, 246, 0.32)');
    bluePool.addColorStop(0.5, 'rgba(37, 99, 235, 0.16)');
    bluePool.addColorStop(1, 'rgba(4, 9, 21, 0)');
    ctx.fillStyle = bluePool;
    ctx.fillRect(0, 0, 1024, 1024);

    const purplePool = ctx.createRadialGradient(cx + 120, cy - 30, 20, cx + 80, cy, 420);
    purplePool.addColorStop(0, 'rgba(139, 92, 246, 0.28)');
    purplePool.addColorStop(0.55, 'rgba(124, 58, 237, 0.14)');
    purplePool.addColorStop(1, 'rgba(4, 9, 21, 0)');
    ctx.fillStyle = purplePool;
    ctx.fillRect(0, 0, 1024, 1024);

    // Baked metallic gold flank pools along franchise desk arc
    [320, 704].forEach(lx => {
      const gSide = ctx.createRadialGradient(lx, cy + 120, 10, lx, cy + 120, 200);
      gSide.addColorStop(0, 'rgba(212, 175, 55, 0.18)');
      gSide.addColorStop(1, 'rgba(212, 175, 55, 0)');
      ctx.fillStyle = gSide;
      ctx.fillRect(0, 0, 1024, 1024);
    });

    // Deep navy auditorium slab grid lines
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.13)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 1024; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 1024); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(1024, i); ctx.stroke();
    }
    // Geometric Metallic Gold & Blue/Purple mandala inlays
    [160, 260, 360].forEach((r, idx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(idx % 2 === 0 ? 0 : Math.PI / 8);
      ctx.strokeStyle = idx === 1 ? 'rgba(212, 175, 55, 0.42)' : (idx === 0 ? 'rgba(59, 130, 246, 0.34)' : 'rgba(168, 85, 247, 0.3)');
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    });
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function build3DNpc(THREE, opts) {
    const o = opts || {};
    const suitHex = o.suitColor != null ? o.suitColor : 0x0c344d;
    const trimHex = o.trimColor != null ? o.trimColor : 0x10b981;
    const skinHex = o.skinColor != null ? o.skinColor : 0xebb888;
    const hairHex = o.hairColor != null ? o.hairColor : 0x141b24;
    const group = new THREE.Group();

    const suitMat = new THREE.MeshLambertMaterial({ color: suitHex });
    const shirtMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const trimMat = new THREE.MeshLambertMaterial({ color: trimHex, emissive: trimHex, emissiveIntensity: 0.3 });
    const skinMat = new THREE.MeshLambertMaterial({ color: skinHex });
    const hairMat = new THREE.MeshLambertMaterial({ color: hairHex });
    const leatherMat = new THREE.MeshLambertMaterial({ color: 0x0a131c });

    // Optional Luxury Executive Swivel Chair behind Seated Owners
    if (o.withChair) {
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.72, 0.1), leatherMat);
      chairBack.position.set(0, 0.36, -0.18);
      chairBack.rotation.x = -0.08;
      group.add(chairBack);
      const chairTop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.11), leatherMat);
      chairTop.position.set(0, 0.78, -0.2);
      group.add(chairTop);
      const chairTrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.04, 0.12), trimMat);
      chairTrim.position.set(0, 0.68, -0.18);
      group.add(chairTrim);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.44), leatherMat);
      seat.position.set(0, 0.02, -0.02);
      group.add(seat);
    }

    // Anatomical Jacket Torso + Shoulders + Tailored V-Lapels & Tie
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.22, 10), suitMat);
    waist.position.y = 0.14;
    group.add(waist);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.32, 10), suitMat);
    chest.scale.set(1.05, 1, 0.68);
    chest.position.y = 0.38;
    group.add(chest);

    // Shoulder pads for sharp tailored suit silhouette
    [-0.24, 0.24].forEach(sx => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), suitMat);
      sh.scale.set(1.1, 0.85, 0.9);
      sh.position.set(sx, 0.5, 0);
      group.add(sh);
    });

    // Inner dress shirt V + Lapels + Pocket square + Tie
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.06), shirtMat);
    shirt.position.set(0, 0.4, 0.13);
    group.add(shirt);
    [-0.08, 0.08].forEach((lx, li) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.28, 0.03), suitMat);
      lapel.position.set(lx, 0.39, 0.16);
      lapel.rotation.z = li === 0 ? -0.22 : 0.22;
      group.add(lapel);
    });
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.025), trimMat);
    tie.position.set(0, 0.36, 0.17);
    group.add(tie);
    const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.02), trimMat);
    pocketSq.position.set(-0.14, 0.42, 0.16);
    group.add(pocketSq);

    // Neck + Detailed Head + Sculpted Hair + Optional Glasses/Headset
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), skinMat);
    neck.position.y = 0.57;
    group.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), skinMat);
    head.scale.set(0.92, 1.08, 0.96);
    headPivot.add(head);

    // Ears
    [-0.13, 0.13].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
      ear.scale.set(0.55, 1, 0.75);
      ear.position.set(ex, -0.01, -0.01);
      headPivot.add(ear);
    });

    // Sculpted Hair Swoop + Back Hair
    const topHair = new THREE.Mesh(new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    topHair.position.set(0, 0.025, -0.015);
    topHair.rotation.x = -0.18;
    headPivot.add(topHair);

    if (o.glasses) {
      const glassMat = new THREE.MeshLambertMaterial({ color: 0x0f172a });
      [-0.048, 0.048].forEach(gx => {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.036, 0.02), glassMat);
        lens.position.set(gx, 0.01, 0.13);
        headPivot.add(lens);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.018), trimMat);
      bridge.position.set(0, 0.012, 0.132);
      headPivot.add(bridge);
    }

    if (o.withGavel) {
      // Auctioneer headset boom mic
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.014, 0.014), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
      boom.position.set(0.1, -0.045, 0.09);
      boom.rotation.y = 0.65;
      headPivot.add(boom);
      const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), trimMat);
      micTip.position.set(0.055, -0.05, 0.14);
      headPivot.add(micTip);
    }
    group.add(headPivot);

    // Jointed Left Arm (Shoulder -> Upper Arm -> Elbow -> Forearm + Hand)
    const armL = new THREE.Group();
    armL.position.set(-0.3, 0.49, 0);
    const upperL = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.24, 10), suitMat);
    upperL.position.y = -0.11;
    armL.add(upperL);
    const elbowL = new THREE.Group();
    elbowL.position.y = -0.22;
    elbowL.rotation.x = o.withChair ? -0.85 : -0.35;
    const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.22, 10), suitMat);
    foreL.position.y = -0.1;
    elbowL.add(foreL);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    handL.position.y = -0.22;
    elbowL.add(handL);
    armL.add(elbowL);
    group.add(armL);

    // Jointed Right Arm (Shoulder -> Upper Arm -> Elbow -> Forearm + Hand + Gavel/Paddle)
    const armR = new THREE.Group();
    armR.position.set(0.3, 0.49, 0);
    const upperR = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.05, 0.24, 10), suitMat);
    upperR.position.y = -0.11;
    armR.add(upperR);
    const elbowR = new THREE.Group();
    elbowR.position.y = -0.22;
    elbowR.rotation.x = o.withPaddle ? -0.35 : -0.5;
    const foreR = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.22, 10), suitMat);
    foreR.position.y = -0.1;
    elbowR.add(foreR);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 8), skinMat);
    handR.position.y = -0.22;
    elbowR.add(handR);

    let paddleHaloMat = null;
    if (o.withGavel) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6), new THREE.MeshLambertMaterial({ color: 0xd97706 }));
      handle.rotation.x = Math.PI / 2;
      handle.position.set(0, -0.22, 0.14);
      const malHead = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.22, 8), new THREE.MeshLambertMaterial({ color: 0xff7a2f }));
      malHead.rotation.z = Math.PI / 2;
      malHead.position.set(0, -0.22, 0.29);
      elbowR.add(handle);
      elbowR.add(malHead);
    } else if (o.withPaddle) {
      const pStick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.03), new THREE.MeshLambertMaterial({ color: 0xff7a2f }));
      pStick.position.set(0, -0.36, 0.06);
      const pFaceMat = o.paddleTex
        ? new THREE.MeshBasicMaterial({ map: o.paddleTex })
        : new THREE.MeshLambertMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.4 });
      const pFace = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.055, 10), pFaceMat);
      pFace.rotation.x = Math.PI / 2;
      pFace.position.set(0, -0.66, 0.06);
      paddleHaloMat = new THREE.MeshLambertMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.4 });
      const pHalo = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.038, 8, 22), paddleHaloMat);
      pHalo.position.set(0, -0.66, 0.06);
      elbowR.add(pStick);
      elbowR.add(pFace);
      elbowR.add(pHalo);
    }
    armR.add(elbowR);
    group.add(armR);

    return { group, torso: chest, headPivot, armL, armR, elbowR, trimMat, paddleHaloMat };
  }

  function drawBackdropPortraitFallback(ctx, px, py, pw, ph, name, roleCol) {
    const cx = px + pw / 2;
    const gr = ctx.createLinearGradient(px, py, px, py + ph);
    gr.addColorStop(0, '#0c3552');
    gr.addColorStop(1, '#04121d');
    ctx.fillStyle = gr;
    ctx.fillRect(px, py, pw, ph);
    // Crisp stadium jersey bust silhouette well clear of the bottom Lot ribbon
    ctx.fillStyle = roleCol || '#10B981';
    ctx.beginPath();
    ctx.arc(cx, py + 114, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#082c44';
    ctx.beginPath();
    ctx.moveTo(px + 34, py + ph - 44);
    ctx.quadraticCurveTo(cx, py + 158, px + pw - 34, py + ph - 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = roleCol || '#10B981';
    ctx.lineWidth = 4;
    ctx.stroke();
    // V-collar jersey trim
    ctx.strokeStyle = '#FF7A2F';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 28, py + 178);
    ctx.lineTo(cx, py + 216);
    ctx.lineTo(cx + 28, py + 178);
    ctx.stroke();
    ctx.fillStyle = '#051927';
    ctx.beginPath();
    ctx.arc(cx, py + 112, 40, 0, Math.PI * 2);
    ctx.fill();
    const parts = String(name || 'CF').trim().split(/\s+/);
    const ini = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : String(name || 'CF').slice(0, 2).toUpperCase();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ini, cx, py + 124);
  }

  function updateArenaBackdropTexture(opts, forceRedraw) {
    const st = _arena3d;
    if (!st.screenCanvas || !st.screenCtx || !st.screenTex) return;
    const o = opts || {};
    const sig = JSON.stringify([o.mood, o.tournName, o.playerName, o.playerId, o.playerRole, o.playerBase, o.playerStatsTxt, o.playerPhoto, o.bidStr, o.leadTeam, o.stampType]);
    if (!forceRedraw && sig === st.screenSignature) return;
    st.screenSignature = sig;

    const cv = st.screenCanvas;
    const ctx = st.screenCtx;
    const W = cv.width, H = cv.height;
    ctx.fillStyle = '#050B18';
    ctx.fillRect(0, 0, W, H);

    // Subtle deep navy Blue & Purple LED panel grid
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.08)';
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 54) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Top Tournament Marquee Band with Metallic Gold Highlight & Purple/Blue LED bar
    const mood = o.mood || 'idle';
    const stripCol = mood === 'sold' ? '#F5C451' : (mood === 'unsold' ? '#EF4444' : '#8B5CF6');
    ctx.fillStyle = '#071124';
    ctx.fillRect(0, 0, W, 94);
    ctx.fillStyle = mood === 'bid' || mood === 'sold' ? '#D4AF37' : stripCol;
    ctx.fillRect(0, 88, W, 6);

    ctx.fillStyle = '#F5C451';
    ctx.font = '800 30px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText((o.tournName || 'CRICFORGE PREMIER AUCTION').toUpperCase(), W / 2, 56);

    if (mood === 'idle' || !o.playerName) {
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.strokeRect(140, 148, W - 280, 280);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'italic 800 76px "Playfair Display", Georgia, serif';
      ctx.fillText('LIVE AUCTION HALL', W / 2, 272);
      ctx.fillStyle = '#A78BFA';
      ctx.font = '700 28px "JetBrains Mono", monospace';
      ctx.fillText(`${o.teamsCount || 0} FRANCHISES SEATED · AUDITORIUM READY`, W / 2, 354);
    } else {
      // Broadcast Two-Column Curved Jumbotron Layout: Left Framed Portrait + Right Editorial Name & High-Contrast Bid
      const px = 64, py = 124, pw = 286, ph = 358;
      ctx.save();
      ctx.fillStyle = '#071226';
      ctx.fillRect(px, py, pw, ph);
      let photoUrl = String(o.playerPhoto || '').trim();
      if (photoUrl === 'stored') photoUrl = '';
      const rawUrl = photoUrl;
      const driveM = photoUrl.match(/drive\.google\.com\/(?:uc|file\/d\/|open\?id=)[^]*?(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
      if (driveM) photoUrl = `https://lh3.googleusercontent.com/d/${driveM[1]}=w480`;
      let drewPhoto = false;
      const imgPh = ph - 48;
      if (photoUrl) {
        let entry = st.photoCache[photoUrl];
        if (!entry) {
          const img = new Image();
          if (/^https?:\/\//i.test(photoUrl)) img.crossOrigin = 'anonymous';
          entry = { img, loaded: false, err: false, retried: false };
          st.photoCache[photoUrl] = entry;
          img.onload = () => {
            entry.loaded = true;
            updateArenaBackdropTexture(_arena3d.opts, true);
            stepAuction3DFrame(true);
          };
          img.onerror = () => {
            if (rawUrl !== photoUrl && !entry.retried) {
              entry.retried = true;
              img.crossOrigin = 'anonymous';
              img.src = rawUrl;
              return;
            }
            entry.err = true;
          };
          img.src = photoUrl;
        }
        if (entry.loaded && !entry.err && entry.img.naturalWidth > 0) {
          try {
            const iw = entry.img.naturalWidth, ih = entry.img.naturalHeight;
            const scale = Math.max((pw - 8) / iw, imgPh / ih);
            const dw = iw * scale, dh = ih * scale;
            ctx.beginPath();
            ctx.rect(px + 4, py + 4, pw - 8, imgPh);
            ctx.clip();
            ctx.drawImage(entry.img, px + 4 + ((pw - 8) - dw) / 2, py + 4 + (imgPh - dh) * 0.22, dw, dh);
            drewPhoto = true;
          } catch { drewPhoto = false; }
        }
      }
      if (!drewPhoto) {
        drawBackdropPortraitFallback(ctx, px + 4, py + 4, pw - 8, ph - 8, o.playerName, '#D4AF37');
      }
      st.screenDrewPhoto = drewPhoto;
      ctx.restore();
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.strokeRect(px, py, pw, ph);
      // Lot ribbon directly underneath the player photo
      ctx.fillStyle = '#050B18';
      ctx.fillRect(px + 4, py + ph - 44, pw - 8, 40);
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + ph - 44);
      ctx.lineTo(px + pw - 4, py + ph - 44);
      ctx.stroke();
      ctx.fillStyle = '#F5C451';
      ctx.font = '800 21px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`LOT #${o.playerId || '—'}${o.playerIcon ? ' · ★ ICON' : ''}`, px + pw / 2, py + ph - 17);

      // Right Dossier Column: Large Editorial Typography Player Name + Oversized High-Contrast Gold Bid
      const rx = 394;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#93C5FD';
      ctx.font = '700 23px "JetBrains Mono", monospace';
      ctx.fillText(`${String(o.playerRole || 'PLAYER').toUpperCase()}  ·  BASE ${o.playerBase || '—'}`, rx, 156);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'italic 800 76px "Playfair Display", Georgia, serif';
      ctx.fillText(String(o.playerName || '').slice(0, 18), rx, 238);

      ctx.fillStyle = '#C4B5FD';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText(o.playerStatsTxt || `AGE ${o.playerAge || '—'} · VERIFIED CONTENDER`, rx, 282);

      // Oversized High-Contrast Bid Amount Box
      ctx.fillStyle = '#040915';
      ctx.fillRect(rx, 308, 820, 114);
      ctx.strokeStyle = mood === 'unsold' ? '#EF4444' : '#D4AF37';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, 308, 820, 114);

      ctx.fillStyle = mood === 'unsold' ? '#EF4444' : '#F5C451';
      ctx.font = '800 76px "JetBrains Mono", monospace';
      ctx.fillText(o.bidStr || o.playerBase || '—', rx + 28, 390);

      ctx.fillStyle = o.leadTeam ? '#F5C451' : '#93C5FD';
      ctx.font = '800 30px "Plus Jakarta Sans", sans-serif';
      const subTxt = o.stampType === 'sold'
        ? `🔨 SOLD TO ${String(o.leadTeam || '').toUpperCase()}`
        : (o.stampType === 'unsold' ? 'LOT PASSED — UNSOLD' : (o.leadTeam ? `LEADING BIDDER: ${String(o.leadTeam).toUpperCase()}` : 'OPENING BIDS INVITED'));
      ctx.fillText(subTxt, rx, 474);
    }
    st.screenTex.needsUpdate = true;
  }

  function makeDeskFasciaTexture(THREE, team, abbr, accentStr, bgHexStr) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 160;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = bgHexStr || '#071124';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accentStr || '#3B82F6';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 152);
    // Individual team crest badge
    ctx.fillStyle = '#050B18';
    ctx.fillRect(18, 22, 104, 116);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 22, 104, 116);
    ctx.fillStyle = accentStr || '#F5C451';
    ctx.font = '800 38px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(abbr, 70, 82);
    // Team name & Owner
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 30px "Playfair Display", Georgia, serif';
    ctx.fillText(String((team && team.name) || 'FRANCHISE').slice(0, 20), 140, 48);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`OWNER: ${String((team && team.owner) || 'DESK').slice(0, 22).toUpperCase()}`, 140, 84);
    // Purse meter bar
    const total = Math.max(1, Number((team && team.budget) || 1));
    const rem = Number(team && team.rem != null ? team.rem : total);
    const pct = Math.max(0, Math.min(1, rem / total));
    ctx.fillStyle = '#040915';
    ctx.fillRect(140, 110, 210, 14);
    ctx.fillStyle = accentStr || '#F5C451';
    ctx.fillRect(140, 110, Math.round(210 * pct), 14);
    ctx.fillStyle = '#F5C451';
    ctx.font = '700 19px "JetBrains Mono", monospace';
    ctx.fillText((team && team.remFormatted) || '', 362, 122);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  }

  function rebuild3DOwnerPods(THREE, teams) {
    const st = _arena3d;
    if (!st.scene) return;
    const key = (teams || []).map(t => `${t.id}:${t.name}:${t.owner || ''}:${t.rem != null ? t.rem : t.budget}`).join('|');
    if (key === st.podKey) return;
    st.podKey = key;

    st.pods.forEach(p => {
      st.scene.remove(p.root);
    });
    st.pods = [];

    const list = (teams || []).slice(0, 12);
    if (!list.length) return;
    const count = list.length;
    const radius = count <= 5 ? 6.95 : (count > 8 ? 8.3 : 7.35);
    const maxAngle = Math.min(Math.PI * 0.44, 0.28 * Math.max(1, count - 1));

    const micMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const focusRingGeo = new THREE.RingGeometry(1.38, 1.72, 24);
    const podBeamGeo = new THREE.CylinderGeometry(0.45, 1.55, 6.2, 16, 1, true);
    list.forEach((t, idx) => {
      const u = count === 1 ? 0 : (idx / (count - 1)) * 2 - 1;
      const theta = u * maxAngle;
      const px = Math.sin(theta) * radius;
      const pz = Math.cos(theta) * radius + 0.55;

      const root = new THREE.Group();
      root.position.set(px, 0, pz);
      root.scale.setScalar(1.16);
      root.rotation.y = Math.atan2(-px, -2.0 - pz);

      const brand = TEAM_BRANDS[idx % TEAM_BRANDS.length];
      const accentHex = brand.hex;
      const accentStr = brand.css;
      const words = String(t.name || 'TM').trim().split(/\s+/);
      const abbr = words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : String(t.name || 'TM').slice(0, 3).toUpperCase();

      // Per-pod individual team-branded materials so each table illuminates cleanly in its franchise colors
      const deskMat = new THREE.MeshLambertMaterial({ color: 0x071228, emissive: accentHex, emissiveIntensity: 0 });
      const trimMat = new THREE.MeshLambertMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 });
      const focusRingMat = new THREE.MeshBasicMaterial({ color: 0xd4af37, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const focusRing = new THREE.Mesh(focusRingGeo, focusRingMat);
      focusRing.rotation.x = -Math.PI / 2;
      focusRing.position.set(0, 0.03, -0.05);
      root.add(focusRing);

      const podBeamMat = new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const podBeam = new THREE.Mesh(podBeamGeo, podBeamMat);
      podBeam.position.set(0, 3.1, -0.05);
      root.add(podBeam);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.08, 0.84), trimMat);
      plinth.position.set(0, 0.04, 0.06);
      root.add(plinth);
      const deskBody = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.72, 0.14), deskMat);
      deskBody.position.set(0, 0.4, 0.34);
      root.add(deskBody);
      const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.1, 0.76), deskMat);
      deskTop.position.set(0, 0.78, 0.08);
      root.add(deskTop);
      const deskBezel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.06, 0.16), trimMat);
      deskBezel.position.set(0, 0.74, 0.39);
      root.add(deskBezel);

      // Desk Tabletop Microphones & Laptops
      [-0.4, 0.4].forEach(mx => {
        const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5), micMat);
        micStem.position.set(mx, 0.92, 0.22);
        root.add(micStem);
      });

      // Illuminated Front Desk Fascia (Individual Team Branding, Owner, Live Budget Bar!)
      const fasciaTex = makeDeskFasciaTexture(THREE, t, abbr, accentStr, brand.bg);
      const fasciaPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 0.62), new THREE.MeshBasicMaterial({ map: fasciaTex }));
      fasciaPlane.position.set(0, 0.4, 0.425);
      root.add(fasciaPlane);

      const plaqueTex = makeTeamBadgeTexture(THREE, abbr, accentStr, brand.bg);

      // Team Owner NPC #1 (Paddle Holder) + NPC #2 (Franchise Strategist) seated in executive chairs
      const skinTones = [0xebb888, 0xd89f72, 0xf2c8a2, 0xc7895e];
      const npc1 = build3DNpc(THREE, {
        suitColor: 0x0e3854,
        trimColor: accentHex,
        skinColor: skinTones[idx % skinTones.length],
        hairColor: idx % 2 === 0 ? 0x141b24 : 0x262626,
        glasses: idx % 2 === 1,
        withChair: true,
        withPaddle: true,
        paddleTex: plaqueTex
      });
      npc1.group.position.set(0.46, 0.46, -0.32);
      npc1.armR.rotation.x = -0.35;
      root.add(npc1.group);

      const npc2 = build3DNpc(THREE, {
        suitColor: 0x0b2c42,
        trimColor: 0xffffff,
        skinColor: skinTones[(idx + 2) % skinTones.length],
        hairColor: 0x181c22,
        glasses: idx % 2 === 0,
        withChair: true,
        withPaddle: false
      });
      npc2.group.position.set(-0.44, 0.46, -0.34);
      root.add(npc2.group);

      st.scene.add(root);
      st.pods.push({
        id: t.id,
        name: t.name,
        root,
        x: px,
        z: pz,
        brandHex: accentHex,
        deskMat,
        trimMat,
        focusRingMat,
        podBeamMat,
        npc1,
        npc2,
        raiseLerp: 0,
        phase: idx * 1.1
      });
    });
  }

  function render2DFallbackArena(canvas, opts) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(global.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 720;
    const h = canvas.clientHeight || 320;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.save();
    ctx.scale(dpr, dpr);
    const o = opts || {};
    const mood = o.mood || 'idle';
    const accent = mood === 'sold' ? '#FF7A2F' : (mood === 'unsold' ? '#EF4444' : (mood === 'enter' ? '#38BDF8' : '#10B981'));
    ctx.fillStyle = '#051927';
    ctx.fillRect(0, 0, w, h);

    // Overhead volumetric spotlight cones
    ctx.fillStyle = accent;
    ctx.globalAlpha = mood === 'unsold' ? 0.08 : 0.16;
    ctx.beginPath(); ctx.moveTo(w * 0.22, 0); ctx.lineTo(w * 0.56, h * 0.68); ctx.lineTo(w * 0.44, h * 0.68); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w * 0.78, 0); ctx.lineTo(w * 0.56, h * 0.68); ctx.lineTo(w * 0.44, h * 0.68); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;

    // 3D Giant Screen Backdrop behind Auctioneer NPC
    const sw = Math.min(380, w * 0.66);
    const sh = Math.min(110, h * 0.36);
    const sx = (w - sw) / 2;
    const sy = 18;
    ctx.fillStyle = '#082436';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = '#FF7A2F';
    ctx.textAlign = 'center';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText((o.tournName || 'CRICFORGE AUCTION').toUpperCase(), w / 2, sy + 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 20px "Playfair Display", serif';
    ctx.fillText(o.playerName ? o.playerName : 'AUCTION FLOOR READY', w / 2, sy + 56);
    if (o.bidStr) {
      ctx.fillStyle = '#10B981';
      ctx.font = '700 14px "JetBrains Mono", monospace';
      ctx.fillText(`${o.bidStr}${o.leadTeam ? ' · ' + o.leadTeam : ''}`, w / 2, sy + 84);
    }

    // Center Stepped Podium + Auctioneer NPC Silhouette
    const px = w / 2, py = sy + sh + 52;
    ctx.strokeStyle = '#FF7A2F';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py + 12, 74, 16, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(px, py - 24, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0c344d';
    ctx.fillRect(px - 14, py - 14, 28, 22);
    ctx.fillStyle = '#082436'; ctx.strokeStyle = '#FF7A2F';
    ctx.fillRect(px - 24, py - 2, 48, 16); ctx.strokeRect(px - 24, py - 2, 48, 16);

    // Semicircle of Franchise Owner NPC Desks + Paddles
    const teams = (o.teams || []).slice(0, 8);
    const cnt = teams.length;
    for (let i = 0; i < cnt; i++) {
      const u = cnt === 1 ? 0 : (i / (cnt - 1)) * 2 - 1;
      const dx = w / 2 + u * Math.min(w * 0.36, 260);
      const dy = h - 38 + Math.abs(u) * -10;
      const isLead = o.leadTeamId != null && String(teams[i].id) === String(o.leadTeamId);
      ctx.fillStyle = '#0a293f';
      ctx.strokeStyle = isLead ? '#10B981' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isLead ? 2 : 1;
      ctx.fillRect(dx - 32, dy - 12, 64, 24);
      ctx.strokeRect(dx - 32, dy - 12, 64, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(dx - 10, dy - 20, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(dx + 10, dy - 20, 5, 0, Math.PI * 2); ctx.fill();
      if (isLead) {
        ctx.fillStyle = mood === 'sold' ? '#FF7A2F' : '#10B981';
        ctx.fillRect(dx + 18, dy - 42, 16, 16);
      }
    }
    ctx.restore();
  }

  function stepAuction3DFrame(snap) {
    const st = _arena3d;
    const canvas = document.getElementById('lv3dCanvas');
    if (!canvas || !st.active) return;
    if (st.fallback2d) {
      render2DFallbackArena(canvas, st.opts);
      return;
    }
    if (!st.renderer || !st.scene || !st.camera) return;

    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(240, Math.round(rect.width));
    const ch = Math.max(180, Math.round(rect.height));
    const dpr = Math.min(global.devicePixelRatio || 1, 1.5);
    if (canvas.width !== Math.round(cw * dpr)) {
      st.renderer.setSize(cw, ch, false);
      st.camera.aspect = cw / ch;
      st.camera.updateProjectionMatrix();
    }

    if (!st.clockStart) st.clockStart = performance.now();
    const t = (performance.now() - st.clockStart) * 0.001;
    const mood = (st.opts && st.opts.mood) || 'idle';
    const cfg = ARENA_MOODS[mood] || ARENA_MOODS.idle;
    const immediate = !!(snap || REDUCED());

    // Resolve leading team pod early so camera & lights track the active bidder cleanly
    const leadId = st.opts && st.opts.leadTeamId != null ? String(st.opts.leadTeamId) : null;
    const activePod = leadId ? st.pods.find(p => String(p.id) === leadId) : null;

    // Cinematic Camera Angle Presets & Smooth Exponential Transitions per Mood
    st.camYaw += (st.targetYaw - st.camYaw) * (immediate ? 1 : 0.06);
    st.camPitch += (st.targetPitch - st.camPitch) * (immediate ? 1 : 0.06);
    const sway = immediate ? 0 : Math.sin(t * 0.34);
    let tx = 0, ty = 4.1, tz = 15.1, lx = 0, ly = 2.8, lz = -3.4;
    if (mood === 'enter') {
      tx = 0.35 + sway * 0.55; ty = 2.45; tz = 11.4;
      lx = 0; ly = 3.35; lz = -5.1;
    } else if (mood === 'bid') {
      const bias = activePod ? activePod.x : sway * 1.4;
      const biasZ = activePod ? activePod.z : 5.2;
      tx = -bias * 0.52 + sway * 0.32; ty = 3.35; tz = Math.max(12.2, biasZ + 7.1);
      lx = bias * 0.58; ly = 2.05; lz = biasZ * 0.34 - 1.05;
    } else if (mood === 'sold') {
      tx = sway * 3.1; ty = 4.35; tz = 13.3;
      lx = activePod ? activePod.x * 0.22 : 0; ly = 2.95; lz = -3.4;
    } else if (mood === 'unsold') {
      tx = sway * 0.45; ty = 4.55; tz = 15.8;
      lx = 0; ly = 3.1; lz = -4.5;
    } else {
      tx = sway * 1.65; ty = 4.15; tz = 15.2;
      lx = 0; ly = 2.75; lz = -3.2;
    }
    if (!st.camPosCur) st.camPosCur = new global.THREE.Vector3(tx, ty, tz);
    if (!st.camLookCur) st.camLookCur = new global.THREE.Vector3(lx, ly, lz);
    const camEase = immediate ? 1 : 0.065;
    st.camPosCur.x += (tx + st.camYaw * 1.55 - st.camPosCur.x) * camEase;
    st.camPosCur.y += (ty + st.camPitch * 0.65 - st.camPosCur.y) * camEase;
    st.camPosCur.z += (tz - st.camPosCur.z) * camEase;
    st.camLookCur.x += (lx - st.camLookCur.x) * (immediate ? 1 : 0.08);
    st.camLookCur.y += (ly - st.camLookCur.y) * (immediate ? 1 : 0.08);
    st.camLookCur.z += (lz - st.camLookCur.z) * (immediate ? 1 : 0.08);
    st.camera.position.copy(st.camPosCur);
    st.camera.lookAt(st.camLookCur);

    // Lightweight Stage & Spotlight Transitions
    const cLerp = immediate ? 1 : 0.14;
    if (st.dirLight) {
      st.dirLight.color.lerp(new global.THREE.Color(cfg.key), cLerp);
      st.dirLight.intensity += (Math.min(1.45, cfg.keyInt * 0.62) - st.dirLight.intensity) * cLerp;
    }
    if (st.hemiLight) {
      st.hemiLight.color.lerp(new global.THREE.Color(cfg.left), cLerp);
    }
    if (st.screenBorderMat) {
      st.screenBorderMat.color.lerp(new global.THREE.Color(cfg.screenBorder), cLerp);
      st.screenBorderMat.emissive.lerp(new global.THREE.Color(cfg.screenBorder), cLerp);
    }
    if (st.podiumRingMat) {
      st.podiumRingMat.color.lerp(new global.THREE.Color(cfg.rim), cLerp);
      st.podiumRingMat.emissive.lerp(new global.THREE.Color(cfg.rim), cLerp);
    }
    if (st.beamLeftMat) {
      st.beamLeftMat.color.lerp(new global.THREE.Color(cfg.left), cLerp);
      st.beamLeftMat.opacity += (cfg.beamOp - st.beamLeftMat.opacity) * cLerp;
    }
    if (st.beamRightMat) {
      st.beamRightMat.color.lerp(new global.THREE.Color(cfg.right), cLerp);
      st.beamRightMat.opacity += (cfg.beamOp - st.beamRightMat.opacity) * cLerp;
    }

    // Beam & Baked Floor Spot Decal lock smoothly onto leading desk or stage
    let aimX = 0, aimZ = -2.0;
    if (activePod && (mood === 'bid' || mood === 'sold')) {
      aimX = activePod.x;
      aimZ = activePod.z;
    } else if (mood === 'idle') {
      aimX = immediate ? 0 : Math.sin(t * 0.65) * 4.2;
      aimZ = 0.5;
    }
    const aimEase = immediate ? 1 : 0.1;
    st.beamTargetX += (aimX - st.beamTargetX) * aimEase;
    st.beamTargetZ += (aimZ - st.beamTargetZ) * aimEase;
    if (st.beamGroupL) st.beamGroupL.lookAt(st.beamTargetX, 0.7, st.beamTargetZ);
    if (st.beamGroupR) st.beamGroupR.lookAt(st.beamTargetX, 0.7, st.beamTargetZ);
    if (st.spotDecal && st.spotDecalMat) {
      st.spotDecal.position.set(st.beamTargetX, 0.025, st.beamTargetZ);
      st.spotDecalMat.color.lerp(new global.THREE.Color(cfg.floor), cLerp);
      const spotOp = mood === 'unsold' ? 0.14 : (mood === 'sold' ? 0.38 : 0.24);
      st.spotDecalMat.opacity += (spotOp - st.spotDecalMat.opacity) * cLerp;
    }

    // Subtle InstancedMesh Background Audience Sway (1 draw call)
    if (st.crowdMesh && st.crowdMeta.length && !immediate) {
      const dummy = st.crowdDummy;
      const excitement = mood === 'sold' ? 0.14 : (mood === 'bid' ? 0.06 : 0.025);
      const speed = mood === 'sold' ? 6.5 : 2.2;
      for (let i = 0; i < st.crowdMeta.length; i++) {
        const m = st.crowdMeta[i];
        const bob = Math.sin(t * speed + m.phase) * excitement;
        dummy.position.set(m.x, m.y + Math.max(0, bob), m.z);
        dummy.rotation.y = m.ry;
        dummy.scale.set(1.0, 1.35, 0.72);
        dummy.updateMatrix();
        st.crowdMesh.setMatrixAt(i, dummy.matrix);
      }
      st.crowdMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate Auctioneer NPC
    if (st.auctioneer) {
      const auc = st.auctioneer;
      const slamRemain = st.gavelSlamUntil - performance.now();
      if (slamRemain > 0) {
        const k = 1 - slamRemain / 550;
        auc.armR.rotation.x = k < 0.45 ? -1.15 * (k / 0.45) : -1.15 + 1.85 * ((k - 0.45) / 0.55);
      } else if (mood === 'bid') {
        auc.armR.rotation.x = -0.55 + (immediate ? 0 : Math.sin(t * 4.5) * 0.15);
        auc.armL.rotation.x = -0.45 + (immediate ? 0 : Math.cos(t * 3.2) * 0.12);
      } else {
        auc.armR.rotation.x = 0.15 + (immediate ? 0 : Math.sin(t * 1.4) * 0.08);
        auc.armL.rotation.x = 0.12 + (immediate ? 0 : Math.cos(t * 1.1) * 0.06);
      }
      auc.headPivot.rotation.y = activePod ? Math.atan2(activePod.x, 4.5) * 0.7 : (immediate ? 0 : Math.sin(t * 0.8) * 0.35);
    }

    // Kinetic Overhead Ceiling Light Halos
    if (st.haloRing1) st.haloRing1.rotation.z = t * (mood === 'sold' ? 0.55 : 0.14);
    if (st.haloRing2) st.haloRing2.rotation.z = -t * (mood === 'sold' ? 0.42 : 0.1);

    // Animate Team Owner NPCs + Physical Overhead Paddle Raise + Whole-Table Illumination
    const paddleEase = immediate ? 1 : 0.18;
    st.pods.forEach(pod => {
      const isLead = !!(activePod && String(pod.id) === String(activePod.id) && (mood === 'bid' || mood === 'sold'));
      const targetRaise = isLead ? 1 : 0;
      pod.raiseLerp += (targetRaise - pod.raiseLerp) * paddleEase;
      // Rotate from -0.35 (resting forward over desktop) straight skyward (-2.73 rad) high over owner's head!
      const wave = (isLead && !immediate && pod.raiseLerp > 0.7) ? Math.sin(t * 7.5) * 0.08 : 0;
      pod.npc1.armR.rotation.x = -0.35 - pod.raiseLerp * 2.38 + wave;
      if (pod.npc1.elbowR) pod.npc1.elbowR.rotation.x = -0.35 + pod.raiseLerp * 0.25;
      pod.npc1.group.position.y = 0.46 + (mood === 'sold' && isLead && !immediate ? Math.abs(Math.sin(t * 7)) * 0.14 : 0);
      pod.npc1.headPivot.rotation.y = immediate ? 0 : Math.sin(t * 0.9 + pod.phase) * 0.16;
      pod.npc2.headPivot.rotation.y = immediate ? 0 : Math.cos(t * 0.8 + pod.phase) * 0.14;
      const hiHex = mood === 'sold' ? 0xf5c451 : (pod.brandHex || 0xd4af37);
      if (pod.deskMat) {
        if (isLead) pod.deskMat.emissive.setHex(hiHex);
        const targetDeskEm = isLead ? (immediate ? 0.55 : 0.48 + Math.sin(t * 7) * 0.12) : 0;
        pod.deskMat.emissiveIntensity += (targetDeskEm - pod.deskMat.emissiveIntensity) * paddleEase;
      }
      if (isLead) pod.trimMat.emissive.setHex(hiHex);
      pod.trimMat.emissiveIntensity = isLead ? (immediate ? 1.55 : 1.45 + Math.sin(t * 8) * 0.3) : 0.34;
      if (pod.focusRingMat) {
        pod.focusRingMat.color.setHex(0xf5c451);
        const targetRingOp = isLead ? (immediate ? 0.88 : 0.72 + Math.sin(t * 8) * 0.2) : 0;
        pod.focusRingMat.opacity += (targetRingOp - pod.focusRingMat.opacity) * paddleEase;
      }
      if (pod.podBeamMat) {
        pod.podBeamMat.color.setHex(hiHex);
        const targetBeamOp = isLead ? 0.28 : 0;
        pod.podBeamMat.opacity += (targetBeamOp - pod.podBeamMat.opacity) * paddleEase;
      }
      if (pod.npc1.paddleHaloMat) {
        pod.npc1.paddleHaloMat.color.setHex(0xf5c451);
        pod.npc1.paddleHaloMat.emissive.setHex(0xf5c451);
        pod.npc1.paddleHaloMat.emissiveIntensity = isLead ? (immediate ? 1.65 : 1.55 + Math.sin(t * 8) * 0.35) : 0.32;
      }
    });

    // Celebratory gold/emerald spark burst during SOLD
    if (st.sparkParticles) {
      st.sparkParticles.visible = (mood === 'sold');
      if (mood === 'sold' && !immediate) {
        const posArr = st.sparkParticles.geometry.attributes.position.array;
        for (let i = 0; i < st.sparkVel.length; i++) {
          const i3 = i * 3;
          posArr[i3] += st.sparkVel[i][0];
          posArr[i3 + 1] += st.sparkVel[i][1];
          posArr[i3 + 2] += st.sparkVel[i][2];
          if (posArr[i3 + 1] > 5.2 || posArr[i3 + 1] < 0.2) {
            posArr[i3] = (Math.random() - 0.5) * 7.5;
            posArr[i3 + 1] = 0.4 + Math.random() * 1.2;
            posArr[i3 + 2] = (Math.random() - 0.5) * 5.0;
          }
        }
        st.sparkParticles.geometry.attributes.position.needsUpdate = true;
      }
    }

    st.renderer.render(st.scene, st.camera);
  }

  function startAuction3DLoop() {
    const st = _arena3d;
    if (!st.active) return;
    if (REDUCED()) {
      stepAuction3DFrame(true);
      return;
    }
    if (st.rafId) return;
    const tick = () => {
      st.rafId = 0;
      if (!st.active) return;
      stepAuction3DFrame(false);
      if (!REDUCED() && !document.hidden) {
        st.rafId = requestAnimationFrame(tick);
      }
    };
    st.rafId = requestAnimationFrame(tick);
  }

  function initAuction3DScene() {
    const st = _arena3d;
    const canvas = document.getElementById('lv3dCanvas');
    if (!canvas || st.renderer || st.fallback2d) return;
    const THREE = global.THREE;
    if (!THREE) return;

    try {
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
      renderer.shadowMap.enabled = false;
      const rect = canvas.getBoundingClientRect();
      renderer.setSize(Math.max(240, rect.width || 800), Math.max(180, rect.height || 360), false);
      if (THREE.sRGBEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x050b18);
      scene.fog = new THREE.FogExp2(0x050b18, 0.015);

      const camera = new THREE.PerspectiveCamera(56, Math.max(1, (rect.width || 800) / (rect.height || 360)), 0.1, 110);
      camera.position.set(0, 4.15, 15.2);
      camera.lookAt(0, 2.75, -3.2);

      // Lightweight Two-Light Rig + Baked Blue/Purple Floor Pools
      const hemiLight = new THREE.HemisphereLight(0x8b5cf6, 0x050b18, 0.96);
      scene.add(hemiLight);
      const dirLight = new THREE.DirectionalLight(0xeef2ff, 1.15);
      dirLight.position.set(3, 14, 7);
      scene.add(dirLight);

      // Moving Baked Floor Spotlight Decal Pool tracking active bid / showcase
      const spotDecalMat = new THREE.MeshBasicMaterial({
        map: makeSpotPoolTexture(THREE),
        color: 0x6366f1,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const spotDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), spotDecalMat);
      spotDecal.rotation.x = -Math.PI / 2;
      spotDecal.position.set(0, 0.025, -1.6);
      scene.add(spotDecal);

      // Overhead Moving Volumetric Blue & Purple LED Spotlight Cones
      const coneGeo = new THREE.ConeGeometry(2.3, 14.5, 16, 1, true);
      coneGeo.translate(0, -7.25, 0);
      coneGeo.rotateX(Math.PI / 2);
      const beamLeftMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamRightMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamGroupL = new THREE.Group();
      beamGroupL.position.set(-6.4, 7.4, -1.4);
      beamGroupL.add(new THREE.Mesh(coneGeo, beamLeftMat));
      scene.add(beamGroupL);

      const beamGroupR = new THREE.Group();
      beamGroupR.position.set(6.4, 7.4, -1.4);
      beamGroupR.add(new THREE.Mesh(coneGeo, beamRightMat));
      scene.add(beamGroupR);

      // ── Enclosed Obsidian Architectural Broadcast Auditorium Hall ──
      const floorTex = makeArenaFloorTexture(THREE);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 58),
        new THREE.MeshLambertMaterial({ map: floorTex })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0;
      scene.add(floor);

      // Left & Right Deep Navy Auditorium Walls + Mezzanine VIP Boxes + Blue/Purple LED Pillars
      const wallMat = new THREE.MeshLambertMaterial({ color: 0x060f22 });
      const blueLedMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.55 });
      const purpleLedMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 0.55 });
      const goldRibbonMat = new THREE.MeshLambertMaterial({ color: 0xd4af37, emissive: 0xd4af37, emissiveIntensity: 0.52 });
      [-15.2, 15.2].forEach(wx => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 11.5, 36), wallMat);
        wall.position.set(wx, 5.75, 1);
        scene.add(wall);
        const mezz = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 34), wallMat);
        mezz.position.set(wx > 0 ? wx - 1.3 : wx + 1.3, 4.4, 1);
        scene.add(mezz);
        const mezzEdge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 34), goldRibbonMat);
        mezzEdge.position.set(wx > 0 ? wx - 2.55 : wx + 2.55, 4.55, 1);
        scene.add(mezzEdge);
        let pi = 0;
        for (let wz = -9; wz <= 12; wz += 4.2) {
          const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 9.6, 0.24), (pi % 2 === 0 ? blueLedMat : purpleLedMat));
          pilaster.position.set(wx > 0 ? wx - 0.3 : wx + 0.3, 4.8, wz);
          scene.add(pilaster);
          pi++;
        }
      });

      // Architectural Auditorium Overhead Ceiling Truss Deck + Acoustic Roof Beams
      const darkBeamMat = new THREE.MeshLambertMaterial({ color: 0x071124 });
      for (let bz = -7; bz <= 10; bz += 3.4) {
        const roofBeam = new THREE.Mesh(new THREE.BoxGeometry(31, 0.35, 0.45), darkBeamMat);
        roofBeam.position.set(0, 10.6, bz);
        scene.add(roofBeam);
      }

      // Twin Suspended Concentric Metallic Gold & Purple Halo Chandeliers Above Center Stage
      const haloRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.14, 8, 40),
        new THREE.MeshLambertMaterial({ color: 0xf5c451, emissive: 0xd4af37, emissiveIntensity: 0.65 })
      );
      haloRing1.rotation.x = Math.PI / 2 - 0.16;
      haloRing1.position.set(0, 8.5, -1.6);
      scene.add(haloRing1);

      const haloRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.11, 8, 36),
        new THREE.MeshLambertMaterial({ color: 0xa855f7, emissive: 0x8b5cf6, emissiveIntensity: 0.72 })
      );
      haloRing2.rotation.x = Math.PI / 2 + 0.12;
      haloRing2.position.set(0, 8.9, -1.6);
      scene.add(haloRing2);

      // Illuminated Central Navy Runway Carpet + Blue/Purple LED Strips & Metallic Gold Stanchions
      const runway = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.025, 15.5), new THREE.MeshLambertMaterial({ color: 0x091630 }));
      runway.position.set(0, 0.015, 6.0); scene.add(runway);
      const railGlowMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x3b82f6, emissiveIntensity: 0.6 });
      const railMetalMat = new THREE.MeshLambertMaterial({ color: 0xd4af37 });
      [-1.65, 1.65].forEach(rx => {
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 15.5), railGlowMat);
        edge.position.set(rx, 0.025, 6.0); scene.add(edge);
        const handRail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 9.0), railMetalMat);
        handRail.position.set(rx * 1.45, 0.72, 6.8); scene.add(handRail);
        for (let pz = 2.6; pz <= 11.0; pz += 2.8) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.74, 6), darkBeamMat);
          post.position.set(rx * 1.45, 0.37, pz); scene.add(post);
        }
      });

      // Single-Draw-Call InstancedMesh Background Audience (96 animated balcony & side bleachers fans)
      const crowdCount = 96;
      const crowdGeo = new THREE.CylinderGeometry(0.14, 0.24, 0.56, 6);
      const crowdMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
      const crowdDummy = new THREE.Object3D();
      const crowdMeta = [];
      const palette = [0x3b82f6, 0x8b5cf6, 0xd4af37, 0xe2e8f0];
      const cTmp = new THREE.Color();
      for (let i = 0; i < crowdCount; i++) {
        const zone = i % 3;
        let cx = 0, cy = 4.9, cz = 0;
        if (zone === 0) {
          // Left mezzanine gallery visible along the hall flank
          const r = Math.floor(i / 3) % 16;
          const row = Math.floor(i / 48);
          cx = -13.1 - row * 0.9;
          cy = 4.88 + row * 0.55;
          cz = -6.5 + r * 1.1;
        } else if (zone === 1) {
          // Right mezzanine gallery visible along the hall flank
          const r = Math.floor(i / 3) % 16;
          const row = Math.floor(i / 48);
          cx = 13.1 + row * 0.9;
          cy = 4.88 + row * 0.55;
          cz = -6.5 + r * 1.1;
        } else {
          // Side lower VIP gallery flanking the stage wings
          const lr = i % 2 === 0 ? -1 : 1;
          const col = (Math.floor(i / 6)) % 8;
          cx = lr * (9.2 + (i % 4) * 0.75);
          cy = 0.75 + (i % 3) * 0.45;
          cz = -3.6 + col * 1.25;
        }
        const ry = Math.atan2(-cx, -2.0 - cz);
        crowdDummy.position.set(cx, cy, cz);
        crowdDummy.rotation.y = ry;
        crowdDummy.scale.set(1.0, 1.35, 0.72);
        crowdDummy.updateMatrix();
        crowdMesh.setMatrixAt(i, crowdDummy.matrix);
        cTmp.setHex(palette[i % palette.length]);
        if (crowdMesh.setColorAt) crowdMesh.setColorAt(i, cTmp);
        crowdMeta.push({ x: cx, y: cy, z: cz, ry, phase: i * 0.47 });
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
      if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
      scene.add(crowdMesh);

      // Angular IPL Chevron Deep Navy Stage with Alternate Blue & Purple LED + Metallic Gold Top Trim
      const stepMat = new THREE.MeshLambertMaterial({ color: 0x081326 });
      const podiumRingMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.5, side: THREE.DoubleSide });
      const purpleLipMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 0.52, side: THREE.DoubleSide });
      const goldLipMat = new THREE.MeshLambertMaterial({ color: 0xd4af37, emissive: 0xf5c451, emissiveIntensity: 0.52, side: THREE.DoubleSide });
      [
        { d: 8.6, h: 0.24, y: 0.12, z: -2.6 },
        { d: 7.2, h: 0.24, y: 0.36, z: -2.75 },
        { d: 5.8, h: 0.24, y: 0.60, z: -2.9 },
        { d: 4.5, h: 0.26, y: 0.85, z: -3.05 }
      ].forEach((t, ti) => {
        const blk = new THREE.Mesh(new THREE.CylinderGeometry(t.d, t.d + 0.22, t.h, 4), stepMat);
        blk.rotation.y = Math.PI / 4;
        blk.scale.set(1.25, 1, 0.9);
        blk.position.set(0, t.y, t.z);
        scene.add(blk);
        const strip = new THREE.Mesh(
          new THREE.CylinderGeometry(t.d + 0.04, t.d + 0.04, 0.055, 4, 1, true),
          ti === 3 ? goldLipMat : (ti % 2 === 0 ? podiumRingMat : purpleLipMat)
        );
        strip.rotation.y = Math.PI / 4;
        strip.scale.set(1.25, 1, 0.9);
        strip.position.set(0, t.y + t.h * 0.45, t.z);
        scene.add(strip);
      });

      // Elevated Central Stage Auctioneer Console Desk (Deep Navy + Metallic Gold)
      const aucDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.74, 0.84), new THREE.MeshLambertMaterial({ color: 0x0a1733 }));
      aucDesk.position.set(0, 1.35, -1.9); scene.add(aucDesk);
      const aucTrim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.09, 0.88), goldRibbonMat);
      aucTrim.position.set(0, 1.7, -1.9); scene.add(aucTrim);
      const aucBaseTrim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.08, 0.88), purpleLipMat);
      aucBaseTrim.position.set(0, 1.02, -1.9); scene.add(aucBaseTrim);

      [-2.35, 2.35].forEach(sx => {
        const sideLectern = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.74, 0.6), stepMat);
        sideLectern.position.set(sx, 1.35, -2.15); scene.add(sideLectern);
        const sTrim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.06, 0.62), podiumRingMat);
        sTrim.position.set(sx, 1.7, -2.15); scene.add(sTrim);
      });

      // Towering Vertical Illuminated Pylon Towers Flanking Curved Stage LED Wall
      [-7.75, 7.75].forEach(px => {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 8.6, 0.68), darkBeamMat);
        pylon.position.set(px, 4.3, -4.55); scene.add(pylon);
        const pyTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 8.4, 0.74), goldRibbonMat);
        pyTrim.position.set(px, 4.3, -4.55); scene.add(pyTrim);
      });

      // Articulated Broadcast-Grade Auctioneer NPC Behind Console (Deep Navy Tux + Metallic Gold Tie/Trim)
      const auctioneer = build3DNpc(THREE, {
        suitColor: 0x0b1a38,
        trimColor: 0xd4af37,
        skinColor: 0xebb888,
        hairColor: 0x161d26,
        glasses: false,
        withGavel: true
      });
      auctioneer.group.position.set(0, 1.48, -2.55);
      auctioneer.group.scale.setScalar(1.54);
      scene.add(auctioneer.group);

      // Cathedral Portal Stage Rib Arch Framing Main Jumbotron (Blue & Purple LED)
      const archMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x3b82f6, emissiveIntensity: 0.48 });
      [
        { r: 9.8, z: -5.8, y: 1.5 },
        { r: 11.2, z: -1.2, y: 1.5 }
      ].forEach(rb => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(rb.r, 0.14, 8, 42, Math.PI), archMat);
        rib.position.set(0, rb.y, rb.z);
        scene.add(rib);
      });

      // ENORMOUS CURVED Concave Center LED Jumbotron Screen + Metallic Gold Bezel
      const screenCanvas = document.createElement('canvas');
      screenCanvas.width = 1280; screenCanvas.height = 540;
      const screenCtx = screenCanvas.getContext('2d');
      const screenTex = new THREE.CanvasTexture(screenCanvas);
      const screenBorderMat = new THREE.MeshLambertMaterial({ color: 0xd4af37, emissive: 0x3b82f6, emissiveIntensity: 0.45 });

      const bendConcave = (geo, halfW, depth) => {
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          pos.setZ(i, pos.getZ(i) + Math.pow(x / halfW, 2) * depth);
        }
        geo.computeVertexNormals();
        return geo;
      };
      const frameGeo = bendConcave(new THREE.PlaneGeometry(14.8, 6.45, 24, 1), 7.4, 1.68);
      const screenFrame = new THREE.Mesh(frameGeo, screenBorderMat);
      screenFrame.position.set(0, 5.2, -6.25);
      scene.add(screenFrame);

      const ledGeo = bendConcave(new THREE.PlaneGeometry(14.1, 5.8, 24, 1), 7.05, 1.62);
      const screenPlane = new THREE.Mesh(ledGeo, new THREE.MeshBasicMaterial({ map: screenTex }));
      screenPlane.position.set(0, 5.2, -6.12);
      scene.add(screenPlane);

      // Left & Right Angled Wing LED Screens
      const wingMat = new THREE.MeshBasicMaterial({ map: screenTex });
      [-1, 1].forEach(dir => {
        const wingFrame = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.1, 0.16), screenBorderMat);
        wingFrame.position.set(dir * 10.2, 4.25, -3.75);
        wingFrame.rotation.y = -dir * 0.45;
        scene.add(wingFrame);
        const wingFace = new THREE.Mesh(new THREE.PlaneGeometry(4.78, 2.86), wingMat);
        wingFace.position.set(dir * 10.2 - dir * 0.04, 4.25, -3.75 + 0.1);
        wingFace.rotation.y = -dir * 0.45;
        scene.add(wingFace);
      });

      // Victory Spark Particles for SOLD moment
      const sparkCount = 130;
      const sparkGeo = new THREE.BufferGeometry();
      const sparkPos = new Float32Array(sparkCount * 3);
      const sparkVel = [];
      for (let i = 0; i < sparkCount; i++) {
        sparkPos[i * 3] = (Math.random() - 0.5) * 14.0;
        sparkPos[i * 3 + 1] = 1.0 + Math.random() * 7.0;
        sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 9.0;
        sparkVel.push([(Math.random() - 0.5) * 0.03, 0.035 + Math.random() * 0.05, (Math.random() - 0.5) * 0.03]);
      }
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkParticles = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xfbbf24, size: 0.11, transparent: true, opacity: 0.9 }));
      sparkParticles.visible = false;
      scene.add(sparkParticles);

      // Subtle mouse/touch orbital look-around
      const wrap = canvas.parentElement;
      if (wrap && !wrap._cf3dMouseBound) {
        wrap._cf3dMouseBound = true;
        wrap.addEventListener('mousemove', (e) => {
          const r = wrap.getBoundingClientRect();
          if (!r.width || !r.height) return;
          st.targetYaw = ((e.clientX - r.left) / r.width - 0.5) * 2.2;
          st.targetPitch = ((e.clientY - r.top) / r.height - 0.5) * -1.1;
        }, { passive: true });
        wrap.addEventListener('mouseleave', () => { st.targetYaw = 0; st.targetPitch = 0; });
        wrap.addEventListener('touchmove', (e) => {
          if (!e.touches || !e.touches[0]) return;
          const r = wrap.getBoundingClientRect();
          if (!r.width || !r.height) return;
          st.targetYaw = ((e.touches[0].clientX - r.left) / r.width - 0.5) * 2.0;
          st.targetPitch = ((e.touches[0].clientY - r.top) / r.height - 0.5) * -0.9;
        }, { passive: true });
      }

      st.renderer = renderer;
      st.scene = scene;
      st.camera = camera;
      st.camPosCur = null;
      st.camLookCur = null;
      st.screenCanvas = screenCanvas;
      st.screenCtx = screenCtx;
      st.screenTex = screenTex;
      st.screenBorderMat = screenBorderMat;
      st.podiumRingMat = podiumRingMat;
      st.beamLeftMat = beamLeftMat;
      st.beamRightMat = beamRightMat;
      st.hemiLight = hemiLight;
      st.dirLight = dirLight;
      st.spotDecal = spotDecal;
      st.spotDecalMat = spotDecalMat;
      st.haloRing1 = haloRing1;
      st.haloRing2 = haloRing2;
      st.beamGroupL = beamGroupL;
      st.beamGroupR = beamGroupR;
      st.screenPlane = screenPlane;
      st.crowdMesh = crowdMesh;
      st.crowdMeta = crowdMeta;
      st.crowdDummy = crowdDummy;
      st.auctioneer = auctioneer;
      st.sparkParticles = sparkParticles;
      st.sparkVel = sparkVel;

      updateArenaBackdropTexture(st.opts);
      rebuild3DOwnerPods(THREE, (st.opts && st.opts.teams) || []);
    } catch {
      st.fallback2d = true;
      render2DFallbackArena(canvas, st.opts);
    }
  }

  function syncAuction3DArena(opts) {
    const o = opts || {};
    _arena3d.opts = o;
    const moodKey = `${o.mood || 'idle'}:${o.stampType || ''}`;
    if ((o.mood === 'sold' || o.mood === 'unsold') && moodKey !== _arena3d.lastMoodKey) {
      _arena3d.gavelSlamUntil = performance.now() + 550;
    }
    _arena3d.lastMoodKey = moodKey;

    const lvEl = document.getElementById('liveView');
    const isVisible = !!(lvEl && lvEl.classList.contains('on'));
    _arena3d.active = isVisible;
    if (!isVisible) {
      if (_arena3d.rafId) { cancelAnimationFrame(_arena3d.rafId); _arena3d.rafId = 0; }
      return;
    }

    if (global.THREE) {
      initAuction3DScene();
      if (_arena3d.fallback2d) {
        render2DFallbackArena(document.getElementById('lv3dCanvas'), o);
      } else {
        updateArenaBackdropTexture(o);
        rebuild3DOwnerPods(global.THREE, o.teams || []);
        stepAuction3DFrame(REDUCED());
        startAuction3DLoop();
      }
    } else {
      // Do NOT touch canvas.getContext('2d') before Three.js loads, or WebGL context creation will fail!
      loadThreeLazy(() => {
        if (!_arena3d.active) return;
        initAuction3DScene();
        if (_arena3d.fallback2d) {
          render2DFallbackArena(document.getElementById('lv3dCanvas'), _arena3d.opts);
        } else if (_arena3d.opts) {
          updateArenaBackdropTexture(_arena3d.opts);
          rebuild3DOwnerPods(global.THREE, _arena3d.opts.teams || []);
          startAuction3DLoop();
        }
      });
    }
  }

  function getAuction3DMetrics() {
    const st = _arena3d;
    const lights = st.scene ? st.scene.children.filter(c => c && c.isLight).length : 0;
    let screenBend = 0;
    if (st.screenPlane && st.screenPlane.geometry && st.screenPlane.geometry.attributes.position) {
      const pos = st.screenPlane.geometry.attributes.position;
      let minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i);
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      screenBend = +(maxZ - minZ).toFixed(2);
    }
    return {
      fallback2d: !!st.fallback2d,
      podsCount: st.pods.length,
      crowdCount: st.crowdMesh ? st.crowdMesh.count : 0,
      lightsCount: lights,
      hasSpotDecal: !!st.spotDecal,
      screenBend,
      pixelRatio: st.renderer ? st.renderer.getPixelRatio() : 0,
      camZ: st.camera ? +st.camera.position.z.toFixed(2) : 0,
      camY: st.camera ? +st.camera.position.y.toFixed(2) : 0,
      camX: st.camera ? +st.camera.position.x.toFixed(2) : 0,
      camLookX: st.camLookCur ? +st.camLookCur.x.toFixed(2) : 0,
      maxRaiseLerp: st.pods.reduce((m, p) => Math.max(m, p.raiseLerp || 0), 0),
      maxDeskEmissive: +st.pods.reduce((m, p) => Math.max(m, p.deskMat ? p.deskMat.emissiveIntensity : 0), 0).toFixed(2),
      maxRingOpacity: +st.pods.reduce((m, p) => Math.max(m, p.focusRingMat ? p.focusRingMat.opacity : 0), 0).toFixed(2),
      screenHasPhoto: !!st.screenDrewPhoto
    };
  }

  function stopAuction3DArena() {
    _arena3d.active = false;
    if (_arena3d.rafId) {
      cancelAnimationFrame(_arena3d.rafId);
      _arena3d.rafId = 0;
    }
  }

  function boot() {
    ensureGrain();
    ensureCursorOrb();
    ensureScrollChoreography();
    setMatchdayEnv(document.body.dataset.cfEnv || 'powerplay');
    bindInteractiveSurfaces(document);
    initScrollReveals(document);
    initCricketBall3D();
    initWagonWheelRadar();
    initOverSpineNav();
    initLiveTelemetryStream();
    initAuctionBidCounterObserver();
    initCricketShortcuts();
    bindGlobalEscape();
    initGsapChoreography();

    if (document.querySelector('.cf-mobile-dock')) document.body.classList.add('cf-has-dock');
    document.querySelectorAll('#mainNav').forEach((el) => registerGlide(el, 'nav'));
    document.querySelectorAll('.role-tabs, .mode-switch, .tabtab').forEach((el) => registerGlide(el, 'sub'));
    global.addEventListener('resize', () => requestAnimationFrame(refreshAllGlides), { passive: true });
    global.addEventListener('load', () => { initGsapChoreography(); }, { once: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  global.CricForgeUI = {
    refreshGlides: refreshAllGlides,
    registerGlide,
    bindSurfaces: bindInteractiveSurfaces,
    animateCounter,
    pulseValue,
    initScrollReveals,
    setStoryPhase,
    setLiveBallTelemetry,
    setMatchdayEnv,
    flashArenaSurge,
    syncAuction3DArena,
    stopAuction3DArena,
    getAuction3DMetrics,
    toggleShortcuts,
    emptyState: emptyStateHtml,
    mountCmd: (fn) => CmdPalette.mount(fn),
    openCmd: () => CmdPalette.open(),
    closeCmd: () => CmdPalette.close()
  };
})(window);

