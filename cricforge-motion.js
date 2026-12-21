/* CricForge Motion & Micro-Interaction Engine
 * GPU-composited sliding indicators, fine-pointer spotlights, subtle 3D tilt,
 * cubic count-up numbers, scroll reveals, and Ctrl+K command palette.
 */

//cricforge-motion.js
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
    pill.style.background = '#B4431F';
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

  // No-op surface hook (Matchday Broadcast forbids tilt, magnetic pull & pointer glows)
  function bindInteractiveSurfaces() { }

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

  // Immediate visibility without entrance animations (Matchday Broadcast renders at once)
  function initScrollReveals(root) {
    const els = (root || document).querySelectorAll('.cf-scroll-reveal, .cf-seam-bridge');
    els.forEach((el) => el.classList.add('in-view'));
  }

  // Scroll Progress Rail, Dynamic Background Transformation & Parallax
  let _scrollBound = false;
  let _scrollProgress = 0;
  function ensureScrollChoreography() {
    const rootEl = document.documentElement;
    const isScrollable = rootEl && rootEl.scrollHeight > global.innerHeight * 1.15;
    if (isScrollable && !document.querySelector('.cf-scroll-rail')) {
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

  // No-op entrance choreography (Matchday Broadcast avoids entrance stagger animations)
  function initGsapChoreography() { }

  // Environment-Reactive Stadium Lighting & Surge Control
  function setMatchdayEnv(env) {
    const valid = ['powerplay', 'auction', 'death', 'mvp'];
    const targetEnv = valid.includes(env) ? env : 'powerplay';
    document.body.dataset.cfEnv = targetEnv;
  }

  function flashArenaSurge() {
    if (REDUCED()) return;
    const g = document.querySelector('.cf-grain');
    if (!g) return;
    g.classList.remove('surge');
    void g.offsetWidth;
    g.classList.add('surge');
  }

  function setLiveBallTelemetry() { }
  function setStoryPhase() { }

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
        try { cb(); } catch { }
      }
    };
    document.head.appendChild(sc);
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
        try { this._prevFocus.focus(); } catch { }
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
      ['U', 'Undo last ball'],
      ['Ctrl + K / /', 'Open Match Center command palette'],
      ['Esc', 'Close active dialog or sheet'],
      ['?', 'Toggle this shortcuts sheet']
    ] : [
      ['Ctrl + K / /', 'Open quick command and player jump'],
      ['Esc', 'Close active dialog or live broadcast view'],
      ['?', 'Toggle this shortcuts sheet']
    ];
    sh.innerHTML = `
      <div class="cf-key-panel" onclick="event.stopPropagation()">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.85rem">
          <div>
            <div style="font-family:'Outfit',sans-serif;font-size:14px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#FFB59F">Keyboard Controls</div>
            <div style="font-family:'Outfit',sans-serif;font-size:24px;font-weight:800;text-transform:uppercase;color:#FFFFFF;margin-top:2px">Active Shortcuts</div>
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
        try { _shortcutPrevFocus.focus(); } catch { }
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
      }
    });
  }

  // Global Accessible Escape Key Handler for Modals & Broadcast Overlays
  let _confirmResolver = null;
  let _confirmPrevFocus = null;
  function closeConfirmSheet(result) {
    const sheet = document.getElementById('cfConfirmSheet');
    if (sheet) sheet.classList.remove('open');
    const resolve = _confirmResolver;
    _confirmResolver = null;
    if (_confirmPrevFocus && typeof _confirmPrevFocus.focus === 'function') {
      try { _confirmPrevFocus.focus(); } catch { }
    }
    _confirmPrevFocus = null;
    if (resolve) resolve(!!result);
  }

  function ensureConfirmSheetDom() {
    let sheet = document.getElementById('cfConfirmSheet');
    if (sheet) return sheet;
    sheet = document.createElement('div');
    sheet.id = 'cfConfirmSheet';
    sheet.setAttribute('role', 'alertdialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-labelledby', 'cfConfirmTitle');
    sheet.setAttribute('aria-describedby', 'cfConfirmBody');
    sheet.innerHTML = `
      <div class="cf-confirm-panel" onclick="event.stopPropagation()">
        <div class="cf-confirm-head">
          <div class="cf-confirm-title" id="cfConfirmTitle">Confirm Action</div>
        </div>
        <p class="cf-confirm-msg" id="cfConfirmBody"></p>
        <textarea id="cfConfirmCopyBox" class="cf-confirm-copy-box" readonly rows="3" style="display:none" onclick="this.select()"></textarea>
        <div class="cf-confirm-actions">
          <button type="button" class="cf-confirm-btn cf-confirm-cancel" id="cfConfirmCancelBtn">Cancel</button>
          <button type="button" class="cf-confirm-btn cf-confirm-ok" id="cfConfirmOkBtn">Confirm</button>
        </div>
      </div>`;
    sheet.addEventListener('click', () => closeConfirmSheet(false));
    sheet.querySelector('#cfConfirmCancelBtn').addEventListener('click', () => closeConfirmSheet(false));
    sheet.querySelector('#cfConfirmOkBtn').addEventListener('click', () => {
      const box = document.getElementById('cfConfirmCopyBox');
      if (box && box.style.display !== 'none' && navigator.clipboard) {
        try { navigator.clipboard.writeText(box.value); } catch { }
      }
      closeConfirmSheet(true);
    });
    document.body.appendChild(sheet);
    return sheet;
  }

  function cfConfirm(opts) {
    const o = typeof opts === 'string' ? { message: opts } : (opts || {});
    return new Promise((resolve) => {
      if (_confirmResolver) closeConfirmSheet(false);
      _confirmResolver = resolve;
      _confirmPrevFocus = document.activeElement;
      const sheet = ensureConfirmSheetDom();
      const titleEl = document.getElementById('cfConfirmTitle');
      const bodyEl = document.getElementById('cfConfirmBody');
      const copyBox = document.getElementById('cfConfirmCopyBox');
      const okBtn = document.getElementById('cfConfirmOkBtn');
      const cancelBtn = document.getElementById('cfConfirmCancelBtn');
      if (copyBox) copyBox.style.display = 'none';
      if (titleEl) titleEl.textContent = o.title || (o.danger ? 'Confirm Deletion' : 'Confirm Action');
      if (bodyEl) bodyEl.textContent = o.message || 'Proceed with this action?';
      if (okBtn) {
        okBtn.textContent = o.confirmText || 'Confirm';
        okBtn.classList.toggle('is-danger', !!o.danger);
      }
      if (cancelBtn) cancelBtn.textContent = o.cancelText || 'Cancel';
      sheet.classList.add('open');
      requestAnimationFrame(() => {
        if (o.danger && cancelBtn) cancelBtn.focus();
        else if (okBtn) okBtn.focus();
      });
    });
  }

  function cfCopyPrompt(title, value) {
    return new Promise((resolve) => {
      if (_confirmResolver) closeConfirmSheet(false);
      _confirmResolver = resolve;
      _confirmPrevFocus = document.activeElement;
      const sheet = ensureConfirmSheetDom();
      const titleEl = document.getElementById('cfConfirmTitle');
      const bodyEl = document.getElementById('cfConfirmBody');
      const copyBox = document.getElementById('cfConfirmCopyBox');
      const okBtn = document.getElementById('cfConfirmOkBtn');
      const cancelBtn = document.getElementById('cfConfirmCancelBtn');
      if (titleEl) titleEl.textContent = title || 'Copy Details';
      if (bodyEl) bodyEl.textContent = 'Select or copy the text below:';
      if (copyBox) {
        copyBox.value = String(value || '');
        copyBox.style.display = 'block';
      }
      if (okBtn) {
        okBtn.textContent = 'Copy Text';
        okBtn.classList.remove('is-danger');
      }
      if (cancelBtn) cancelBtn.textContent = 'Close';
      sheet.classList.add('open');
      requestAnimationFrame(() => {
        if (copyBox) { copyBox.focus(); copyBox.select(); }
      });
    });
  }

  function bindGlobalEscape() {
    if (document._cfEscBound) return;
    document._cfEscBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const confirmSh = document.getElementById('cfConfirmSheet');
      if (confirmSh && confirmSh.classList.contains('open')) {
        closeConfirmSheet(false);
        return;
      }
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
    crowdHeadMesh: null,
    crowdHairMesh: null,
    crowdMeta: [],
    crowdDummy: null,
    stageClerks: [],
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

  // Single unified team brand palette shared across Three.js, 2D fallback & index.html
  const TEAM_BRANDS = [
    { hex: 0x2563eb, css: '#3B82F6', bg: '#091B3D', gold: '#F5C451', soft: 'rgba(59, 130, 246, 0.18)' }, // Royal Blue
    { hex: 0xf5c451, css: '#F5C451', bg: '#1B1A26', gold: '#FFFFFF', soft: 'rgba(245, 196, 81, 0.16)' }, // Metallic Gold
    { hex: 0xa855f7, css: '#A855F7', bg: '#190E36', gold: '#F5C451', soft: 'rgba(168, 85, 247, 0.18)' }, // Velvet Purple
    { hex: 0xe11d48, css: '#F43F5E', bg: '#260E24', gold: '#F5C451', soft: 'rgba(244, 63, 94, 0.18)' },  // Crimson Strike
    { hex: 0x06b6d4, css: '#22D3EE', bg: '#072038', gold: '#F5C451', soft: 'rgba(34, 211, 238, 0.16)' }, // Electric Cyan
    { hex: 0xf97316, css: '#FB923C', bg: '#211328', gold: '#F5C451', soft: 'rgba(251, 146, 60, 0.18)' }, // Ember Orange
    { hex: 0xec4899, css: '#F472B6', bg: '#210F2E', gold: '#F5C451', soft: 'rgba(244, 114, 182, 0.18)' },// Magenta Regal
    { hex: 0x10b981, css: '#34D399', bg: '#07222B', gold: '#F5C451', soft: 'rgba(52, 211, 153, 0.16)' }  // Stadium Emerald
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
    ctx.font = '800 44px "Outfit", sans-serif';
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
    bluePool.addColorStop(0, 'rgba(59, 130, 246, 0.34)');
    bluePool.addColorStop(0.5, 'rgba(37, 99, 235, 0.16)');
    bluePool.addColorStop(1, 'rgba(4, 9, 21, 0)');
    ctx.fillStyle = bluePool;
    ctx.fillRect(0, 0, 1024, 1024);

    const purplePool = ctx.createRadialGradient(cx + 120, cy - 30, 20, cx + 80, cy, 420);
    purplePool.addColorStop(0, 'rgba(139, 92, 246, 0.30)');
    purplePool.addColorStop(0.55, 'rgba(124, 58, 237, 0.14)');
    purplePool.addColorStop(1, 'rgba(4, 9, 21, 0)');
    ctx.fillStyle = purplePool;
    ctx.fillRect(0, 0, 1024, 1024);

    // Baked metallic gold flank pools along franchise desk arc
    [320, 704].forEach(lx => {
      const gSide = ctx.createRadialGradient(lx, cy + 120, 10, lx, cy + 120, 200);
      gSide.addColorStop(0, 'rgba(212, 175, 55, 0.2)');
      gSide.addColorStop(1, 'rgba(212, 175, 55, 0)');
      ctx.fillStyle = gSide;
      ctx.fillRect(0, 0, 1024, 1024);
    });

    // Deep navy auditorium slab grid lines
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.16)';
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
      ctx.strokeStyle = idx === 1 ? 'rgba(212, 175, 55, 0.44)' : (idx === 0 ? 'rgba(59, 130, 246, 0.36)' : 'rgba(168, 85, 247, 0.32)');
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
    const shirtMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const trimMat = new THREE.MeshLambertMaterial({ color: trimHex, emissive: trimHex, emissiveIntensity: 0.3 });
    const skinMat = new THREE.MeshLambertMaterial({ color: skinHex });
    const hairMat = new THREE.MeshLambertMaterial({ color: hairHex });
    const leatherMat = new THREE.MeshLambertMaterial({ color: 0x0a131c });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const eyeDarkMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
    const lipMat = new THREE.MeshLambertMaterial({ color: o.lipColor != null ? o.lipColor : 0x9d5349 });

    // Executive Low-Back Chair behind Seated Humans (kept lower than shoulders so head/hair/arms show cleanly)
    if (o.withChair) {
      const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.54, 0.08), leatherMat);
      chairBack.position.set(0, 0.27, -0.19);
      chairBack.rotation.x = -0.07;
      group.add(chairBack);
      const chairTrim = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.1), trimMat);
      chairTrim.position.set(0, 0.53, -0.19);
      group.add(chairTrim);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.09, 0.42), leatherMat);
      seat.position.set(0, 0.02, -0.02);
      group.add(seat);
    }

    // Anatomical Tailored Torso + Shoulders + Crisp Collar/Lapels/Tie
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.205, 0.22, 10), suitMat);
    waist.position.y = 0.14;
    group.add(waist);

    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.195, 0.32, 12), suitMat);
    chest.scale.set(1.06, 1, 0.66);
    chest.position.y = 0.38;
    group.add(chest);

    [-0.24, 0.24].forEach(sx => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), suitMat);
      sh.scale.set(1.08, 0.84, 0.88);
      sh.position.set(sx, 0.5, 0);
      group.add(sh);
    });

    // Dress Shirt V-Front + Shirt Collar + Tailored Lapels + Tie Knot & Blade + Pocket Square
    const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.27, 0.055), shirtMat);
    shirt.position.set(0, 0.4, 0.13);
    group.add(shirt);
    [-0.045, 0.045].forEach((cx, ci) => {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.045, 0.03), shirtMat);
      collar.position.set(cx, 0.535, 0.115);
      collar.rotation.z = ci === 0 ? -0.35 : 0.35;
      group.add(collar);
    });
    [-0.08, 0.08].forEach((lx, li) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.27, 0.028), suitMat);
      lapel.position.set(lx, 0.39, 0.158);
      lapel.rotation.z = li === 0 ? -0.22 : 0.22;
      group.add(lapel);
    });
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.032), trimMat);
    tieKnot.position.set(0, 0.505, 0.165);
    group.add(tieKnot);
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.23, 0.022), trimMat);
    tie.position.set(0, 0.36, 0.165);
    group.add(tie);
    const pocketSq = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.02), shirtMat);
    pocketSq.position.set(-0.14, 0.42, 0.158);
    group.add(pocketSq);

    // Human Neck + Contoured Head + Facial Features (Eyes, Brows, Nose, Mouth, Beard/Hair)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.1, 10), skinMat);
    neck.position.y = 0.57;
    group.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.y = 0.725;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.136, 16, 14), skinMat);
    head.scale.set(0.9, 1.07, 0.94);
    headPivot.add(head);

    // Subtle Jaw Chin
    const chin = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), skinMat);
    chin.scale.set(0.92, 0.75, 0.88);
    chin.position.set(0, -0.095, 0.045);
    headPivot.add(chin);

    // Ears
    [-0.124, 0.124].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.029, 8, 8), skinMat);
      ear.scale.set(0.5, 1, 0.72);
      ear.position.set(ex, -0.01, -0.005);
      headPivot.add(ear);
    });

    // Human Eyes + Pupils + Eyebrows + Nose Bridge + Mouth
    [-0.044, 0.044].forEach(ex => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 6), eyeWhiteMat);
      sclera.scale.set(1.2, 0.82, 0.55);
      sclera.position.set(ex, 0.018, 0.121);
      headPivot.add(sclera);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 6), eyeDarkMat);
      pupil.scale.set(1, 1, 0.65);
      pupil.position.set(ex, 0.018, 0.128);
      headPivot.add(pupil);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.012), hairMat);
      brow.position.set(ex, 0.044, 0.122);
      brow.rotation.z = ex < 0 ? 0.08 : -0.08;
      headPivot.add(brow);
    });

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.042, 0.026), skinMat);
    nose.position.set(0, -0.006, 0.13);
    nose.rotation.x = -0.18;
    headPivot.add(nose);

    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.012, 0.012), lipMat);
    mouth.position.set(0, -0.056, 0.118);
    headPivot.add(mouth);

    if (o.facialHair) {
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.4), hairMat);
      beard.scale.set(0.92, 0.92, 0.88);
      beard.position.set(0, -0.038, 0.026);
      headPivot.add(beard);
    }

    // Layered Human Hair (Full Crown + Back Hair + Front Swoop / Optional Bun)
    const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.143, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCrown.position.set(0, 0.024, -0.016);
    hairCrown.rotation.x = -0.22;
    headPivot.add(hairCrown);
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.11), hairMat);
    backHair.position.set(0, -0.015, -0.082);
    headPivot.add(backHair);
    const hairFront = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.045, 0.06), hairMat);
    hairFront.position.set(o.hairStyle === 1 ? -0.02 : 0.015, 0.115, 0.045);
    hairFront.rotation.z = o.hairStyle === 1 ? 0.14 : -0.12;
    headPivot.add(hairFront);
    if (o.hairStyle === 2) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairMat);
      bun.position.set(0, 0.01, -0.15);
      headPivot.add(bun);
    }

    if (o.glasses) {
      const frameMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
      [-0.044, 0.044].forEach(gx => {
        const rim = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.032, 0.01), frameMat);
        rim.position.set(gx, 0.018, 0.135);
        headPivot.add(rim);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.01), trimMat);
      bridge.position.set(0, 0.021, 0.136);
      headPivot.add(bridge);
    }

    if (o.withGavel) {
      // Auctioneer headset earcup & slender boom mic
      const earCup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 10), leatherMat);
      earCup.rotation.z = Math.PI / 2;
      earCup.position.set(0.135, 0.0, -0.005);
      headPivot.add(earCup);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.01, 0.01), new THREE.MeshLambertMaterial({ color: 0x94a3b8 }));
      boom.position.set(0.095, -0.045, 0.088);
      boom.rotation.y = 0.65;
      headPivot.add(boom);
      const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), trimMat);
      micTip.position.set(0.048, -0.05, 0.135);
      headPivot.add(micTip);
    }
    group.add(headPivot);

    // Jointed Left Arm (Shoulder -> Upper Arm -> Elbow -> Forearm + Crisp Shirt Cuff + Hand)
    const armL = new THREE.Group();
    armL.position.set(-0.295, 0.49, 0);
    const upperL = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.23, 10), suitMat);
    upperL.position.y = -0.11;
    armL.add(upperL);
    const elbowL = new THREE.Group();
    elbowL.position.y = -0.22;
    elbowL.rotation.x = o.withChair ? -0.85 : -0.35;
    const foreL = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.21, 10), suitMat);
    foreL.position.y = -0.095;
    elbowL.add(foreL);
    const cuffL = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.037, 0.028, 10), shirtMat);
    cuffL.position.y = -0.2;
    elbowL.add(cuffL);
    const handL = new THREE.Mesh(new THREE.SphereGeometry(0.039, 8, 8), skinMat);
    handL.scale.set(0.9, 1.12, 0.72);
    handL.position.y = -0.23;
    elbowL.add(handL);
    armL.add(elbowL);
    group.add(armL);

    // Jointed Right Arm (Shoulder -> Upper Arm -> Elbow -> Forearm + Shirt Cuff + Hand + Gavel/Paddle)
    const armR = new THREE.Group();
    armR.position.set(0.295, 0.49, 0);
    const upperR = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.23, 10), suitMat);
    upperR.position.y = -0.11;
    armR.add(upperR);
    const elbowR = new THREE.Group();
    elbowR.position.y = -0.22;
    elbowR.rotation.x = o.withPaddle ? -0.35 : -0.5;
    const foreR = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.038, 0.21, 10), suitMat);
    foreR.position.y = -0.095;
    elbowR.add(foreR);
    const cuffR = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.037, 0.028, 10), shirtMat);
    cuffR.position.y = -0.2;
    elbowR.add(cuffR);
    const handR = new THREE.Mesh(new THREE.SphereGeometry(0.041, 8, 8), skinMat);
    handR.scale.set(0.9, 1.12, 0.75);
    handR.position.y = -0.23;
    elbowR.add(handR);

    let paddleHaloMat = null;
    if (o.withGavel) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), new THREE.MeshLambertMaterial({ color: 0xb45309 }));
      handle.rotation.x = Math.PI / 2;
      handle.position.set(0, -0.23, 0.14);
      const malHead = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.21, 10), new THREE.MeshLambertMaterial({ color: 0xd97706 }));
      malHead.rotation.z = Math.PI / 2;
      malHead.position.set(0, -0.23, 0.29);
      elbowR.add(handle);
      elbowR.add(malHead);
    } else if (o.withPaddle) {
      const pStick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.03), new THREE.MeshLambertMaterial({ color: 0xffb59f }));
      pStick.position.set(0, -0.37, 0.06);
      const pFaceMat = o.paddleTex
        ? new THREE.MeshBasicMaterial({ map: o.paddleTex })
        : new THREE.MeshLambertMaterial({ color: 0x80d5cb, emissive: 0x80d5cb, emissiveIntensity: 0.35 });
      const pFace = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.055, 12), pFaceMat);
      pFace.rotation.x = Math.PI / 2;
      pFace.position.set(0, -0.67, 0.06);
      paddleHaloMat = new THREE.MeshLambertMaterial({ color: 0xffb59f, emissive: 0xffb59f, emissiveIntensity: 0.35 });
      const pHalo = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.038, 8, 22), paddleHaloMat);
      pHalo.position.set(0, -0.67, 0.06);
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
    ctx.fillStyle = '#091B3A';
    ctx.fillRect(px, py, pw, ph);
    // Crisp stadium jersey bust silhouette clear of the bottom Lot ribbon
    ctx.fillStyle = roleCol || '#F5C451';
    ctx.beginPath();
    ctx.arc(cx, py + 114, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0C254F';
    ctx.beginPath();
    ctx.moveTo(px + 34, py + ph - 44);
    ctx.quadraticCurveTo(cx, py + 158, px + pw - 34, py + ph - 44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = roleCol || '#F5C451';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 28, py + 178);
    ctx.lineTo(cx, py + 216);
    ctx.lineTo(cx + 28, py + 178);
    ctx.stroke();
    ctx.fillStyle = '#07142B';
    ctx.beginPath();
    ctx.arc(cx, py + 112, 40, 0, Math.PI * 2);
    ctx.fill();
    const parts = String(name || 'CF').trim().split(/\s+/);
    const ini = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : String(name || 'CF').slice(0, 2).toUpperCase();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 36px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ini, cx, py + 125);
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
    ctx.fillStyle = '#071026';
    ctx.fillRect(0, 0, W, H);

    // Architectural Deep Navy / Blue / Purple LED Backdrop Glow
    const mood = o.mood || 'idle';
    const bgGlow = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.45, W * 0.58);
    if (mood === 'sold') {
      bgGlow.addColorStop(0, 'rgba(245, 196, 81, 0.24)');
      bgGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.16)');
      bgGlow.addColorStop(1, 'rgba(7, 16, 38, 0)');
    } else if (mood === 'unsold') {
      bgGlow.addColorStop(0, 'rgba(239, 68, 68, 0.24)');
      bgGlow.addColorStop(0.6, 'rgba(76, 29, 149, 0.16)');
      bgGlow.addColorStop(1, 'rgba(7, 16, 38, 0)');
    } else {
      bgGlow.addColorStop(0, 'rgba(59, 130, 246, 0.22)');
      bgGlow.addColorStop(0.55, 'rgba(139, 92, 246, 0.14)');
      bgGlow.addColorStop(1, 'rgba(7, 16, 38, 0)');
    }
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, W, H);

    // Subtle Grid Lines
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.20)';
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 54) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    // Top Tournament Broadcast Marquee Band
    const stripCol = mood === 'sold' ? '#F5C451' : (mood === 'unsold' ? '#EF4444' : '#3B82F6');
    ctx.fillStyle = '#0D1B3E';
    ctx.fillRect(0, 0, W, 94);
    ctx.fillStyle = mood === 'bid' || mood === 'sold' ? '#F5C451' : stripCol;
    ctx.fillRect(0, 88, W, 6);

    ctx.fillStyle = '#F5C451';
    ctx.font = '800 32px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((o.tournName || 'CRICFORGE PREMIER AUCTION').toUpperCase(), W / 2, 56);

    if (mood === 'idle' || !o.playerName) {
      ctx.fillStyle = '#0B1633';
      ctx.fillRect(140, 148, W - 280, 280);
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = 4;
      ctx.strokeRect(140, 148, W - 280, 280);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 84px "Outfit", sans-serif';
      ctx.fillText('AUCTION ROOM STANDBY', W / 2, 276);
      ctx.fillStyle = '#93C5FD';
      ctx.font = '700 28px "Outfit", sans-serif';
      ctx.fillText(`${o.teamsCount || 0} FRANCHISES SEATED · BROADCAST READY`, W / 2, 356);
    } else {
      // Broadcast Two-Column Jumbotron Layout: Framed Portrait + Condensed Name + Oversized Tabular Bid
      const px = 64, py = 124, pw = 286, ph = 358;
      ctx.save();
      ctx.fillStyle = '#091834';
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
        drawBackdropPortraitFallback(ctx, px + 4, py + 4, pw - 8, ph - 8, o.playerName, '#F5C451');
      }
      st.screenDrewPhoto = drewPhoto;
      ctx.restore();
      ctx.strokeStyle = '#F5C451';
      ctx.lineWidth = 4;
      ctx.strokeRect(px, py, pw, ph);
      // Lot ribbon directly underneath the player photo
      ctx.fillStyle = '#071026';
      ctx.fillRect(px + 4, py + ph - 44, pw - 8, 40);
      ctx.strokeStyle = '#F5C451';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + 4, py + ph - 44);
      ctx.lineTo(px + pw - 4, py + ph - 44);
      ctx.stroke();
      ctx.fillStyle = '#F5C451';
      ctx.font = '800 22px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`LOT #${o.playerId || '—'}${o.playerIcon ? ' · ICON' : ''}`, px + pw / 2, py + ph - 16);

      // Right Dossier Column: Large Condensed Name + Oversized High-Contrast Bid Bug
      const rx = 394;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(rx, 128, 300, 34);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 22px "Outfit", sans-serif';
      ctx.fillText(`${String(o.playerRole || 'PLAYER').toUpperCase()} · BASE ${o.playerBase || '—'}`, rx + 12, 152);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 78px "Outfit", sans-serif';
      ctx.fillText(String(o.playerName || '').toUpperCase().slice(0, 18), rx, 238);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 22px "Public Sans", sans-serif';
      ctx.fillText(o.playerStatsTxt || `Age ${o.playerAge || '—'} · Verified entry`, rx, 280);

      // Oversized High-Contrast Bid Amount Box
      ctx.fillStyle = '#0A1633';
      ctx.fillRect(rx, 308, 820, 114);
      ctx.strokeStyle = mood === 'unsold' ? '#EF4444' : (mood === 'sold' ? '#34D399' : '#F5C451');
      ctx.lineWidth = 4;
      ctx.strokeRect(rx, 308, 820, 114);

      ctx.fillStyle = mood === 'unsold' ? '#EF4444' : (mood === 'sold' ? '#34D399' : '#F5C451');
      ctx.font = '800 78px "Outfit", sans-serif';
      ctx.fillText(o.bidStr || o.playerBase || '—', rx + 28, 390);

      ctx.fillStyle = o.leadTeam ? '#F5C451' : '#94A3B8';
      ctx.font = '800 32px "Outfit", sans-serif';
      const subTxt = o.stampType === 'sold'
        ? `SOLD TO ${String(o.leadTeam || '').toUpperCase()}`
        : (o.stampType === 'unsold' ? 'LOT PASSED — UNSOLD' : (o.leadTeam ? `LEADING: ${String(o.leadTeam).toUpperCase()}` : 'OPENING BIDS INVITED'));
      ctx.fillText(subTxt, rx, 474);
    }
    st.screenTex.needsUpdate = true;
  }

  function makeDeskFasciaTexture(THREE, team, abbr, accentStr, bgHexStr) {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 160;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = bgHexStr || '#0A152C';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accentStr || '#D4AF37';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 504, 152);
    // Team crest block
    ctx.fillStyle = '#060E21';
    ctx.fillRect(18, 22, 104, 116);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 22, 104, 116);
    ctx.fillStyle = accentStr || '#F5C451';
    ctx.font = '800 42px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(abbr, 70, 82);
    // Team name & Owner
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px "Outfit", sans-serif';
    ctx.fillText(String((team && team.name) || 'FRANCHISE').toUpperCase().slice(0, 20), 140, 48);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 18px "Public Sans", sans-serif';
    ctx.fillText(`Owner: ${String((team && team.owner) || 'Desk').slice(0, 22)}`, 140, 82);
    // Purse meter bar
    const total = Math.max(1, Number((team && team.budget) || 1));
    const rem = Number(team && team.rem != null ? team.rem : total);
    const pct = Math.max(0, Math.min(1, rem / total));
    ctx.fillStyle = '#050B18';
    ctx.fillRect(140, 110, 210, 14);
    ctx.fillStyle = accentStr || '#3B82F6';
    ctx.fillRect(140, 110, Math.round(210 * pct), 14);
    ctx.fillStyle = '#F5C451';
    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.fillText((team && team.remFormatted) || '', 362, 123);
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

      // Per-pod individual team-branded materials
      const deskMat = new THREE.MeshLambertMaterial({ color: 0x071128, emissive: accentHex, emissiveIntensity: 0 });
      const trimMat = new THREE.MeshLambertMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.45 });
      const focusRingMat = new THREE.MeshBasicMaterial({ color: 0xf5c451, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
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

      // Desk Tabletop Microphones & Glowing Open Strategy Laptops
      [-0.4, 0.4].forEach(mx => {
        const micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 5), micMat);
        micStem.position.set(mx, 0.92, 0.22);
        root.add(micStem);
        const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.22), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
        laptopBase.position.set(mx, 0.84, 0.04);
        root.add(laptopBase);
        const laptopScr = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.018), new THREE.MeshBasicMaterial({ color: 0x1e3a8a }));
        laptopScr.position.set(mx, 0.94, 0.14);
        laptopScr.rotation.x = -0.25;
        root.add(laptopScr);
      });

      // Illuminated Front Desk Fascia (Individual Team Branding, Owner, Live Budget Bar!)
      const fasciaTex = makeDeskFasciaTexture(THREE, t, abbr, accentStr, brand.bg);
      const fasciaPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 0.62), new THREE.MeshBasicMaterial({ map: fasciaTex }));
      fasciaPlane.position.set(0, 0.4, 0.425);
      root.add(fasciaPlane);

      const plaqueTex = makeTeamBadgeTexture(THREE, abbr, accentStr, brand.bg);

      // Team Owner NPC #1 (Paddle Holder) + NPC #2 (Franchise Strategist) with varied human styles
      const skinTones = [0xe8b48a, 0xcf9468, 0xf2c8a2, 0xb87a52, 0xdba074];
      const hairTones = [0x141b24, 0x261d17, 0x1a1a22, 0x3b2820];
      const npc1 = build3DNpc(THREE, {
        suitColor: 0x0e3854,
        trimColor: accentHex,
        skinColor: skinTones[idx % skinTones.length],
        hairColor: hairTones[idx % hairTones.length],
        hairStyle: idx % 3,
        facialHair: idx % 2 === 0,
        glasses: idx % 3 === 1,
        withChair: true,
        withPaddle: true,
        paddleTex: plaqueTex
      });
      npc1.group.position.set(0.46, 0.46, -0.32);
      npc1.armR.rotation.x = -0.35;
      root.add(npc1.group);

      const npc2 = build3DNpc(THREE, {
        suitColor: 0x0b2c42,
        trimColor: 0xf8fafc,
        skinColor: skinTones[(idx + 2) % skinTones.length],
        hairColor: hairTones[(idx + 1) % hairTones.length],
        hairStyle: (idx + 1) % 3,
        facialHair: idx % 3 === 2,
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
    const compact = w < 480;
    const accent = mood === 'sold' ? '#F5C451' : (mood === 'unsold' ? '#EF4444' : (mood === 'enter' ? '#8B5CF6' : '#3B82F6'));
    ctx.fillStyle = '#050B18';
    ctx.fillRect(0, 0, w, h);

    // Subtle deep navy auditorium blue/purple grid
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.22)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Main LED Screen Backdrop behind Auctioneer
    const sw = compact ? Math.max(240, w - 24) : Math.min(440, w * 0.68);
    const sh = compact ? 92 : Math.min(118, h * 0.36);
    const sx = (w - sw) / 2;
    const sy = compact ? 38 : 20;
    ctx.fillStyle = '#0A1633';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = '#11224D';
    ctx.fillRect(sx, sy, sw, 24);
    ctx.fillStyle = '#F5C451';
    ctx.textAlign = 'center';
    ctx.font = compact ? '800 12px "Outfit", sans-serif' : '800 14px "Outfit", sans-serif';
    ctx.fillText((o.tournName || 'CRICFORGE AUCTION').toUpperCase(), w / 2, sy + 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = compact ? '800 20px "Outfit", sans-serif' : '800 26px "Outfit", sans-serif';
    ctx.fillText(o.playerName ? String(o.playerName).toUpperCase().slice(0, 22) : 'AUCTION ROOM STANDBY', w / 2, sy + (compact ? 52 : 60));
    if (o.bidStr) {
      ctx.fillStyle = mood === 'unsold' ? '#EF4444' : (mood === 'sold' ? '#34D399' : '#F5C451');
      ctx.font = compact ? '800 18px "Outfit", sans-serif' : '800 22px "Outfit", sans-serif';
      ctx.fillText(`${o.bidStr}${o.leadTeam ? ' · ' + String(o.leadTeam).toUpperCase() : ''}`, w / 2, sy + (compact ? 78 : 94));
    }

    // Center Podium + Human Auctioneer
    const px = w / 2, py = sy + sh + (compact ? 30 : 48);
    ctx.strokeStyle = '#3B82F6';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py + 12, compact ? 54 : 74, 14, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0F254A';
    ctx.beginPath(); ctx.roundRect(px - 15, py - 14, 30, 22, 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.moveTo(px - 5, py - 14); ctx.lineTo(px, py - 4); ctx.lineTo(px + 5, py - 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#E8B88A';
    ctx.beginPath(); ctx.arc(px, py - 24, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(px, py - 27, 9, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(px - 4.5, py - 25, 2, 2); ctx.fillRect(px + 2.5, py - 25, 2, 2);
    ctx.fillStyle = '#09152E'; ctx.strokeStyle = '#D4AF37';
    ctx.fillRect(px - 26, py - 2, 52, 16); ctx.strokeRect(px - 26, py - 2, 52, 16);

    // Semicircle of Franchise Owner Desks + Raised Paddles
    const teams = (o.teams || []).slice(0, 8);
    const cnt = teams.length;
    const skins = ['#E8B48A', '#CF9468', '#F2C8A2', '#B87A52'];
    const deskW = cnt > 0 ? (compact ? Math.max(38, Math.floor((w - 28) / cnt) - 4) : 64) : 64;
    const spread = compact ? (w / 2 - deskW / 2 - 10) : Math.min(w * 0.36, 260);
    for (let i = 0; i < cnt; i++) {
      const u = cnt === 1 ? 0 : (i / (cnt - 1)) * 2 - 1;
      const dx = w / 2 + u * spread;
      const dy = h - 32 + Math.abs(u) * -8;
      const isLead = o.leadTeamId != null && String(teams[i].id) === String(o.leadTeamId);
      const brand = TEAM_BRANDS[i % TEAM_BRANDS.length];
      ctx.fillStyle = isLead ? '#122B56' : '#0A1732';
      ctx.strokeStyle = isLead ? '#F5C451' : brand.css;
      ctx.lineWidth = isLead ? 2.5 : 1.5;
      ctx.fillRect(dx - deskW / 2, dy - 12, deskW, 24);
      ctx.strokeRect(dx - deskW / 2, dy - 12, deskW, 24);
      [-8, 8].forEach((ox, oi) => {
        ctx.fillStyle = '#0F254A';
        ctx.fillRect(dx + ox - 6, dy - 18, 12, 8);
        ctx.fillStyle = skins[(i + oi) % skins.length];
        ctx.beginPath(); ctx.arc(dx + ox, dy - 22, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111827';
        ctx.beginPath(); ctx.arc(dx + ox, dy - 24, 4.8, Math.PI, Math.PI * 2); ctx.fill();
      });
      if (isLead) {
        ctx.fillStyle = mood === 'sold' ? '#34D399' : '#F5C451';
        ctx.fillRect(dx + deskW / 2 - 16, dy - 42, 16, 17);
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4; ctx.strokeRect(dx + deskW / 2 - 16, dy - 42, 16, 17);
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
    const isPhone = cw < 640;
    const aspect = cw / ch;
    const targetFov = isPhone ? 68 : (aspect < 1.38 ? Math.min(72, Math.max(56, Math.round(56 + (1.38 - aspect) * 28))) : 56);
    const dpr = Math.min(global.devicePixelRatio || 1, isPhone ? 1.25 : 1.5);
    if (canvas.width !== Math.round(cw * dpr) || Math.abs(st.camera.fov - targetFov) > 0.5) {
      st.renderer.setPixelRatio(dpr);
      st.renderer.setSize(cw, ch, false);
      st.camera.fov = targetFov;
      st.camera.aspect = aspect;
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

    // Cinematic Camera Angle Presets & Adaptive Mobile Framing per Mood
    st.camYaw += (st.targetYaw - st.camYaw) * (immediate ? 1 : 0.06);
    st.camPitch += (st.targetPitch - st.camPitch) * (immediate ? 1 : 0.06);
    const sway = immediate ? 0 : Math.sin(t * 0.34);
    const mobPull = isPhone ? 2.4 : 0;
    let tx = 0, ty = 4.1, tz = 15.1 + mobPull, lx = 0, ly = 2.8, lz = -3.4;
    if (mood === 'enter') {
      tx = isPhone ? sway * 0.35 : (0.35 + sway * 0.55);
      ty = isPhone ? 3.55 : 2.55;
      tz = 11.4 + (isPhone ? 3.2 : 0);
      lx = 0; ly = isPhone ? 3.05 : 3.35; lz = isPhone ? -3.2 : -5.1;
    } else if (mood === 'bid') {
      const bias = activePod ? activePod.x : sway * 1.4;
      const biasZ = activePod ? activePod.z : 5.2;
      tx = isPhone ? (-bias * 0.14 + sway * 0.16) : (-bias * 0.52 + sway * 0.32);
      ty = isPhone ? 4.35 : 3.35;
      tz = isPhone ? Math.max(15.8, biasZ + 9.2) : Math.max(12.2, biasZ + 7.1);
      lx = bias * (isPhone ? 0.18 : 0.58);
      ly = isPhone ? 2.65 : 2.05;
      lz = isPhone ? -2.2 : (biasZ * 0.34 - 1.05);
    } else if (mood === 'sold') {
      tx = sway * (isPhone ? 1.05 : 3.1); ty = 4.35; tz = 13.3 + mobPull;
      lx = activePod ? activePod.x * (isPhone ? 0.18 : 0.28) : 0; ly = 2.95; lz = isPhone ? -2.8 : -3.4;
    } else if (mood === 'unsold') {
      tx = sway * 0.45; ty = 4.55; tz = 15.8 + mobPull;
      lx = 0; ly = 3.1; lz = isPhone ? -3.4 : -4.5;
    } else {
      tx = sway * (isPhone ? 0.75 : 1.65); ty = 4.15; tz = 15.2 + mobPull;
      lx = 0; ly = 2.75; lz = isPhone ? -2.8 : -3.2;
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

    // Dynamic Auditorium Lighting, Backdrop Mood & Spotlight Transitions
    const cLerp = immediate ? 1 : 0.14;
    if (st.scene && st.scene.background) {
      st.scene.background.lerp(new global.THREE.Color(cfg.bg), cLerp);
    }
    if (st.scene && st.scene.fog && st.scene.fog.color) {
      st.scene.fog.color.lerp(new global.THREE.Color(cfg.bg), cLerp);
    }
    if (st.dirLight) {
      st.dirLight.color.lerp(new global.THREE.Color(cfg.key), cLerp);
      st.dirLight.intensity += (Math.min(1.85, cfg.keyInt * 0.72) - st.dirLight.intensity) * cLerp;
    }
    if (st.hemiLight) {
      st.hemiLight.color.lerp(new global.THREE.Color(cfg.left), cLerp);
      st.hemiLight.groundColor.lerp(new global.THREE.Color(cfg.bg), cLerp);
      st.hemiLight.intensity += (Math.min(1.45, cfg.sideInt * 0.52) - st.hemiLight.intensity) * cLerp;
    }
    if (st.screenBorderMat) {
      st.screenBorderMat.color.lerp(new global.THREE.Color(cfg.screenBorder), cLerp);
      st.screenBorderMat.emissive.lerp(new global.THREE.Color(cfg.left), cLerp);
    }
    if (st.podiumRingMat) {
      st.podiumRingMat.color.lerp(new global.THREE.Color(cfg.rim), cLerp);
      st.podiumRingMat.emissive.lerp(new global.THREE.Color(cfg.rim), cLerp);
    }
    if (st.archMat) {
      st.archMat.color.lerp(new global.THREE.Color(cfg.right), cLerp);
      st.archMat.emissive.lerp(new global.THREE.Color(cfg.left), cLerp);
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
      const spotOp = mood === 'unsold' ? 0.34 : (mood === 'sold' ? 0.62 : (mood === 'bid' ? 0.48 : 0.38));
      st.spotDecalMat.opacity += (spotOp - st.spotDecalMat.opacity) * cLerp;
    }

    // Organic Multi-Part Human Audience Sway & Applause (3 lightweight InstancedMesh calls)
    if (st.crowdMesh && st.crowdMeta.length && !immediate) {
      const dummy = st.crowdDummy;
      const excitement = mood === 'sold' ? 0.14 : (mood === 'bid' ? 0.06 : 0.025);
      const speed = mood === 'sold' ? 6.5 : 2.2;
      for (let i = 0; i < st.crowdMeta.length; i++) {
        const m = st.crowdMeta[i];
        const bob = Math.max(0, Math.sin(t * speed + m.phase) * excitement);
        dummy.position.set(m.x, m.y + bob, m.z);
        dummy.rotation.y = m.ry;
        dummy.scale.set(1.22, 1.02, 0.65);
        dummy.updateMatrix();
        st.crowdMesh.setMatrixAt(i, dummy.matrix);

        if (st.crowdHeadMesh) {
          dummy.position.set(m.x, m.y + 0.31 + bob, m.z);
          dummy.rotation.y = m.ry;
          dummy.scale.set(0.95, 1.08, 0.95);
          dummy.updateMatrix();
          st.crowdHeadMesh.setMatrixAt(i, dummy.matrix);
        }
        if (st.crowdHairMesh) {
          dummy.position.set(m.x, m.y + 0.345 + bob, m.z);
          dummy.rotation.y = m.ry;
          dummy.scale.set(1.02, 0.72, 1.02);
          dummy.updateMatrix();
          st.crowdHairMesh.setMatrixAt(i, dummy.matrix);
        }
      }
      st.crowdMesh.instanceMatrix.needsUpdate = true;
      if (st.crowdHeadMesh) st.crowdHeadMesh.instanceMatrix.needsUpdate = true;
      if (st.crowdHairMesh) st.crowdHairMesh.instanceMatrix.needsUpdate = true;
    }

    // Animate Stage Auction Clerks / Spotters
    if (st.stageClerks && st.stageClerks.length) {
      st.stageClerks.forEach((ck, ci) => {
        ck.headPivot.rotation.y = activePod
          ? Math.atan2(activePod.x - (ci === 0 ? -2.35 : 2.35), 4.5) * 0.55
          : (immediate ? 0 : Math.sin(t * 0.7 + ci * 1.4) * 0.25);
        ck.armL.rotation.x = -0.55 + (immediate ? 0 : Math.sin(t * 2.4 + ci) * 0.08);
        ck.armR.rotation.x = -0.55 + (immediate ? 0 : Math.cos(t * 2.2 + ci) * 0.08);
      });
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
      const hiHex = mood === 'sold' ? 0xf5c451 : (pod.brandHex || 0x3b82f6);
      if (pod.deskMat) {
        if (isLead) pod.deskMat.emissive.setHex(hiHex);
        const targetDeskEm = isLead ? (immediate ? 0.55 : 0.48 + Math.sin(t * 7) * 0.12) : 0;
        pod.deskMat.emissiveIntensity += (targetDeskEm - pod.deskMat.emissiveIntensity) * paddleEase;
      }
      if (isLead) pod.trimMat.emissive.setHex(hiHex);
      pod.trimMat.emissiveIntensity = isLead ? (immediate ? 1.55 : 1.45 + Math.sin(t * 8) * 0.3) : 0.38;
      if (pod.focusRingMat) {
        pod.focusRingMat.color.setHex(0xf5c451);
        const targetRingOp = isLead ? (immediate ? 0.88 : 0.72 + Math.sin(t * 8) * 0.2) : 0;
        pod.focusRingMat.opacity += (targetRingOp - pod.focusRingMat.opacity) * paddleEase;
      }
      if (pod.podBeamMat) {
        pod.podBeamMat.color.setHex(hiHex);
        const targetBeamOp = isLead ? 0.30 : 0;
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

      // Lightweight Two-Light Rig in Deep Navy + Electric Blue
      const hemiLight = new THREE.HemisphereLight(0x3b82f6, 0x050b18, 1.0);
      scene.add(hemiLight);
      const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
      dirLight.position.set(3, 14, 7);
      scene.add(dirLight);

      // Moving Floor Spotlight Decal tracking active bid / showcase
      const spotDecalMat = new THREE.MeshBasicMaterial({
        map: makeSpotPoolTexture(THREE),
        color: 0x6366f1,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const spotDecal = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), spotDecalMat);
      spotDecal.rotation.x = -Math.PI / 2;
      spotDecal.position.set(0, 0.025, -1.6);
      scene.add(spotDecal);

      // Overhead Moving Spotlight Cones (Electric Blue & Velvet Purple)
      const coneGeo = new THREE.ConeGeometry(2.3, 14.5, 16, 1, true);
      coneGeo.translate(0, -7.25, 0);
      coneGeo.rotateX(Math.PI / 2);
      const beamLeftMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamRightMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.20, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const beamGroupL = new THREE.Group();
      beamGroupL.position.set(-6.4, 7.4, -1.4);
      beamGroupL.add(new THREE.Mesh(coneGeo, beamLeftMat));
      scene.add(beamGroupL);

      const beamGroupR = new THREE.Group();
      beamGroupR.position.set(6.4, 7.4, -1.4);
      beamGroupR.add(new THREE.Mesh(coneGeo, beamRightMat));
      scene.add(beamGroupR);

      // ── Enclosed Deep Navy Architectural Auditorium Hall ──
      const floorTex = makeArenaFloorTexture(THREE);
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 58),
        new THREE.MeshLambertMaterial({ map: floorTex })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = 0;
      scene.add(floor);

      // Left & Right Deep Navy Auditorium Walls + Mezzanine Boxes
      const wallMat = new THREE.MeshLambertMaterial({ color: 0x071024 });
      const blueLedMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.65 });
      const purpleLedMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 0.6 });
      const goldRibbonMat = new THREE.MeshLambertMaterial({ color: 0xd4af37, emissive: 0xd4af37, emissiveIntensity: 0.55 });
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
      const darkBeamMat = new THREE.MeshLambertMaterial({ color: 0x050b18 });
      for (let bz = -7; bz <= 10; bz += 3.4) {
        const roofBeam = new THREE.Mesh(new THREE.BoxGeometry(31, 0.35, 0.45), darkBeamMat);
        roofBeam.position.set(0, 10.6, bz);
        scene.add(roofBeam);
      }

      // Twin Suspended Concentric Gold & Blue Halo Rings Above Center Stage
      const haloRing1 = new THREE.Mesh(
        new THREE.TorusGeometry(4.4, 0.14, 8, 40),
        new THREE.MeshLambertMaterial({ color: 0xf5c451, emissive: 0xf5c451, emissiveIntensity: 0.65 })
      );
      haloRing1.rotation.x = Math.PI / 2 - 0.16;
      haloRing1.position.set(0, 8.5, -1.6);
      scene.add(haloRing1);

      const haloRing2 = new THREE.Mesh(
        new THREE.TorusGeometry(3.2, 0.11, 8, 36),
        new THREE.MeshLambertMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.72 })
      );
      haloRing2.rotation.x = Math.PI / 2 + 0.12;
      haloRing2.position.set(0, 8.9, -1.6);
      scene.add(haloRing2);

      // Illuminated Central Navy Runway Carpet + Blue & Gold Trim
      const runway = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.025, 15.5), new THREE.MeshLambertMaterial({ color: 0x0a1632 }));
      runway.position.set(0, 0.015, 6.0); scene.add(runway);
      const railGlowMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.65 });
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

      // Instanced Human Audience in Balconies & Side Wings (96 suited spectators with human heads & hair)
      const crowdCount = 96;
      const crowdGeo = new THREE.CylinderGeometry(0.18, 0.15, 0.44, 8);
      const crowdMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
      const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
      const headGeo = new THREE.SphereGeometry(0.105, 10, 8);
      const crowdHeadMesh = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), crowdCount);
      const hairGeo = new THREE.SphereGeometry(0.112, 10, 8);
      const crowdHairMesh = new THREE.InstancedMesh(hairGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), crowdCount);
      const crowdDummy = new THREE.Object3D();
      const crowdMeta = [];
      const suitPalette = [0x1e3a8a, 0x334155, 0x4c1d95, 0x0f172a, 0x1d4ed8, 0x64748b];
      const skinPalette = [0xe8b48a, 0xcf9468, 0xf2c8a2, 0xb87a52, 0x9c6443];
      const hairPalette = [0x111827, 0x261d17, 0x1f2937, 0x4b5563];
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
        crowdDummy.scale.set(1.22, 1.02, 0.65);
        crowdDummy.updateMatrix();
        crowdMesh.setMatrixAt(i, crowdDummy.matrix);
        cTmp.setHex(suitPalette[i % suitPalette.length]);
        if (crowdMesh.setColorAt) crowdMesh.setColorAt(i, cTmp);

        crowdDummy.position.set(cx, cy + 0.31, cz);
        crowdDummy.rotation.y = ry;
        crowdDummy.scale.set(0.95, 1.08, 0.95);
        crowdDummy.updateMatrix();
        crowdHeadMesh.setMatrixAt(i, crowdDummy.matrix);
        cTmp.setHex(skinPalette[i % skinPalette.length]);
        if (crowdHeadMesh.setColorAt) crowdHeadMesh.setColorAt(i, cTmp);

        crowdDummy.position.set(cx, cy + 0.345, cz);
        crowdDummy.rotation.y = ry;
        crowdDummy.scale.set(1.02, 0.72, 1.02);
        crowdDummy.updateMatrix();
        crowdHairMesh.setMatrixAt(i, crowdDummy.matrix);
        cTmp.setHex(hairPalette[i % hairPalette.length]);
        if (crowdHairMesh.setColorAt) crowdHairMesh.setColorAt(i, cTmp);

        crowdMeta.push({ x: cx, y: cy, z: cz, ry, phase: i * 0.47 });
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
      crowdHeadMesh.instanceMatrix.needsUpdate = true;
      crowdHairMesh.instanceMatrix.needsUpdate = true;
      if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
      if (crowdHeadMesh.instanceColor) crowdHeadMesh.instanceColor.needsUpdate = true;
      if (crowdHairMesh.instanceColor) crowdHairMesh.instanceColor.needsUpdate = true;
      scene.add(crowdMesh);
      scene.add(crowdHeadMesh);
      scene.add(crowdHairMesh);

      // Angular Deep Navy Illuminated Stage with Blue, Purple & Gold LED Step Rim
      const stepMat = new THREE.MeshLambertMaterial({ color: 0x071128 });
      const podiumRingMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.65, side: THREE.DoubleSide });
      const purpleLipMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x8b5cf6, emissiveIntensity: 0.55, side: THREE.DoubleSide });
      const goldLipMat = new THREE.MeshLambertMaterial({ color: 0xf5c451, emissive: 0xf5c451, emissiveIntensity: 0.68, side: THREE.DoubleSide });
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

      // Elevated Central Stage Auctioneer Console Desk
      const aucDesk = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.74, 0.84), new THREE.MeshLambertMaterial({ color: 0x0a1936 }));
      aucDesk.position.set(0, 1.35, -1.9); scene.add(aucDesk);
      const aucTrim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.09, 0.88), goldRibbonMat);
      aucTrim.position.set(0, 1.7, -1.9); scene.add(aucTrim);
      const aucBaseTrim = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.08, 0.88), purpleLipMat);
      aucBaseTrim.position.set(0, 1.02, -1.9); scene.add(aucBaseTrim);

      // Flanking Stage Lecterns Staffed with Live Human Bid Spotters & Tally Clerks
      const stageClerks = [];
      [-2.35, 2.35].forEach((sx, si) => {
        const sideLectern = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.74, 0.6), stepMat);
        sideLectern.position.set(sx, 1.35, -2.15); scene.add(sideLectern);
        const sTrim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.06, 0.62), podiumRingMat);
        sTrim.position.set(sx, 1.7, -2.15); scene.add(sTrim);
        const clerk = build3DNpc(THREE, {
          suitColor: 0x0f172a,
          trimColor: si === 0 ? 0x3b82f6 : 0xf5c451,
          skinColor: si === 0 ? 0xd89f72 : 0xf2c8a2,
          hairColor: 0x1a1e28,
          hairStyle: si + 1,
          glasses: si === 1
        });
        clerk.group.position.set(sx, 1.44, -2.6);
        clerk.group.scale.setScalar(1.36);
        scene.add(clerk.group);
        stageClerks.push(clerk);
      });

      // Auctioneer Wooden Gavel Sound-Block & Table Mic on Center Podium
      const gavelBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.06, 12), new THREE.MeshLambertMaterial({ color: 0xb45309 }));
      gavelBlock.position.set(0.38, 1.77, -1.72); scene.add(gavelBlock);

      // Towering Vertical Illuminated Pylon Towers Flanking Curved Stage LED Wall
      [-7.75, 7.75].forEach(px => {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.68, 8.6, 0.68), darkBeamMat);
        pylon.position.set(px, 4.3, -4.55); scene.add(pylon);
        const pyTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 8.4, 0.74), goldRibbonMat);
        pyTrim.position.set(px, 4.3, -4.55); scene.add(pyTrim);
      });

      // Articulated Human Auctioneer Behind Console (Deep Navy Tux + Gold Tie + Real Face)
      const auctioneer = build3DNpc(THREE, {
        suitColor: 0x0f172a,
        trimColor: 0xf5c451,
        skinColor: 0xebb888,
        hairColor: 0x161d26,
        hairStyle: 1,
        facialHair: true,
        glasses: false,
        withGavel: true
      });
      auctioneer.group.position.set(0, 1.48, -2.52);
      auctioneer.group.scale.setScalar(1.56);
      scene.add(auctioneer.group);

      // Cathedral Portal Stage Rib Arch Framing Main Jumbotron (Blue & Purple LED)
      const archMat = new THREE.MeshLambertMaterial({ color: 0x8b5cf6, emissive: 0x3b82f6, emissiveIntensity: 0.55 });
      [
        { r: 9.8, z: -5.8, y: 1.5 },
        { r: 11.2, z: -1.2, y: 1.5 }
      ].forEach(rb => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(rb.r, 0.14, 8, 42, Math.PI), archMat);
        rib.position.set(0, rb.y, rb.z);
        scene.add(rib);
      });

      // Curved Center LED Jumbotron Screen + Metallic Gold Bezel
      const screenCanvas = document.createElement('canvas');
      screenCanvas.width = 1280; screenCanvas.height = 540;
      const screenCtx = screenCanvas.getContext('2d');
      const screenTex = new THREE.CanvasTexture(screenCanvas);
      const screenBorderMat = new THREE.MeshLambertMaterial({ color: 0xd4af37, emissive: 0x3b82f6, emissiveIntensity: 0.48 });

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
      st.archMat = archMat;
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
      st.crowdHeadMesh = crowdHeadMesh;
      st.crowdHairMesh = crowdHairMesh;
      st.crowdMeta = crowdMeta;
      st.crowdDummy = crowdDummy;
      st.stageClerks = stageClerks;
      st.auctioneer = auctioneer;
      st.sparkParticles = sparkParticles;
      st.sparkVel = sparkVel;

      updateArenaBackdropTexture(st.opts);
      rebuild3DOwnerPods(THREE, (st.opts && st.opts.teams) || []);
    } catch (err3d) {
      st.fallback2d = true;
      let targetCanvas = canvas;
      if (canvas && canvas.parentNode) {
        const clone = canvas.cloneNode(false);
        canvas.parentNode.replaceChild(clone, canvas);
        targetCanvas = clone;
      }
      render2DFallbackArena(targetCanvas, st.opts);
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
          stepAuction3DFrame(REDUCED());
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
      lastErr: _arena3d.lastErr || '',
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
    const isAuthOrReg = /\/?(login|register)\.html$/i.test(global.location.pathname || '');
    if (!isAuthOrReg) {
      ensureGrain();
      ensureCursorOrb();
      ensureScrollChoreography();
      setMatchdayEnv(document.body.dataset.cfEnv || 'powerplay');
      initAuctionBidCounterObserver();
      initCricketShortcuts();
      initGsapChoreography();
    }
    bindInteractiveSurfaces(document);
    initScrollReveals(document);
    bindGlobalEscape();

    if (document.querySelector('.cf-mobile-dock')) document.body.classList.add('cf-has-dock');
    document.querySelectorAll('#mainNav').forEach((el) => registerGlide(el, 'nav'));
    document.querySelectorAll('.role-tabs, .mode-switch, .tabtab').forEach((el) => registerGlide(el, 'sub'));
    global.addEventListener('resize', () => requestAnimationFrame(refreshAllGlides), { passive: true });
    global.addEventListener('load', () => { initGsapChoreography(); refreshAllGlides(); }, { once: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => requestAnimationFrame(refreshAllGlides));
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  global.CricForgeUI = {
    TEAM_BRANDS,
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
    confirm: cfConfirm,
    copyPrompt: cfCopyPrompt,
    mountCmd: (fn) => CmdPalette.mount(fn),
    openCmd: () => CmdPalette.open(),
    closeCmd: () => CmdPalette.close()
  };
})(window);

