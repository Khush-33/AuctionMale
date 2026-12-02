/* CricForge Motion & Micro-Interaction Engine
 * GPU-composited sliding indicators, fine-pointer spotlights, subtle 3D tilt,
 * cubic count-up numbers, scroll reveals, and Ctrl+K command palette.
 */
(function (global) {
  'use strict';

  const REDUCED = () => global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE_POINTER = () => global.matchMedia && global.matchMedia('(hover: hover) and (pointer: fine)').matches;

  function ensureGrain() {
    if (document.querySelector('.cf-grain')) return;
    const g = document.createElement('div');
    g.className = 'cf-grain';
    g.setAttribute('aria-hidden', 'true');
    document.body.prepend(g);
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
      pill.style.background = 'var(--gold, #d6b87a)';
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
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(start + (end - start) * eased);
      if (p < 1) {
        el._cfAnimId = requestAnimationFrame(step);
      } else {
        el._cfAnimId = 0;
        el.textContent = fmt(end);
      }
    };
    el._cfAnimId = requestAnimationFrame(step);
  }

  // IntersectionObserver scroll reveal
  let _scrollObs = null;
  function initScrollReveals(root) {
    const els = (root || document).querySelectorAll('.cf-scroll-reveal');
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

  // Ctrl+K / Cmd+K Command Palette
  const CmdPalette = {
    _provider: null,
    _items: [],
    _sel: 0,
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

  function boot() {
    ensureGrain();
    ensureCursorOrb();
    bindInteractiveSurfaces(document);
    initScrollReveals(document);

    document.querySelectorAll('#mainNav').forEach((el) => registerGlide(el, 'nav'));
    document.querySelectorAll('.role-tabs, .mode-switch, .tabtab').forEach((el) => registerGlide(el, 'sub'));
    global.addEventListener('resize', () => requestAnimationFrame(refreshAllGlides));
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
    mountCmd: (fn) => CmdPalette.mount(fn),
    openCmd: () => CmdPalette.open(),
    closeCmd: () => CmdPalette.close()
  };
})(window);

