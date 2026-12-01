/* Antigravity IDE Custom Video Background. All media and preferences stay on this device. */
(() => {
  'use strict';
  if (window.self !== window.top) return;
  if (window.__agyIdeVideoBgInstalled) return;
  window.__agyIdeVideoBgInstalled = true;

  const KEY = 'agyIdeVideoBgPreferences.v1';
  const IDB_NAME = 'agy-ide-wallpapers', IDB_STORE = 'media', IDB_KEY = 'customVideo';

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbGetVideo() {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbSaveVideo(file) {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const req = tx.objectStore(IDB_STORE).put({ blob: file, name: file.name || 'Custom Video', type: file.type || 'video/mp4' }, IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      req.onerror = () => reject(req.error);
    });
  }
  async function idbDeleteVideo() {
    const db = await idbOpen();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let prefs = { enabled: true, intensity: 100, paused: false, recolor: true };
  let alive = true, suspended = false, open = false;
  let shell, videoEl, videoUrl = '', videoName = '';
  let host, shadow, style, triggerStyle, triggerBtn, observer, resizeObserver;
  let layoutTimer = 0, resizeRaf = 0;
  const cleanups = [];

  function validate(p) {
    return {
      enabled: p?.enabled !== false,
      intensity: Number.isFinite(p?.intensity) ? Math.min(100, Math.max(15, p.intensity)) : 100,
      paused: false,
      recolor: p?.recolor !== false
    };
  }

  const make = (tag, attrs = {}, text = '') => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text) e.textContent = text;
    return e;
  };
  const svgEl = (tag, attrs = {}) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  function makeVideoIcon() {
    const s = svgEl('svg', { viewBox: '0 0 24 24', width: '15', height: '15', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'aria-hidden': 'true' });
    s.append(
      svgEl('rect', { x: '3', y: '5', width: '18', height: '14', rx: '3' }),
      svgEl('polygon', { points: '10,9 16,12 10,15', fill: 'currentColor', stroke: 'none' })
    );
    return s;
  }
  function makeCloseIcon() {
    const s = svgEl('svg', { viewBox: '0 0 16 16', width: '14', height: '14', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'aria-hidden': 'true' });
    s.append(svgEl('path', { d: 'm4 4 8 8M12 4l-8 8' }));
    return s;
  }
  function listen(e, name, fn, options) {
    e.addEventListener(name, fn, options);
    cleanups.push(() => e.removeEventListener(name, fn, options));
  }

  const isMac = typeof navigator !== 'undefined' && (/(Mac|iPhone|iPad|iPod)/i.test(navigator.platform || '') || /Mac/i.test(navigator.userAgent || ''));
  const triggerTitle = 'Video Background · ' + (isMac ? '⌥⌘W' : 'Ctrl+Alt+W');

  function save() {
    const err = shadow?.querySelector('.save-error');
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
      if (err) { err.hidden = true; err.textContent = ''; }
      if (triggerBtn) { triggerBtn.removeAttribute('data-save-error'); triggerBtn.title = triggerTitle; }
    } catch {
      const msg = 'Could not save preferences.';
      if (err) { err.textContent = msg; err.hidden = false; }
      if (triggerBtn) { triggerBtn.setAttribute('data-save-error', ''); triggerBtn.title = msg; }
    }
  }

  function hostIsLight() {
    return document.body.classList.contains('vs') || !!document.querySelector('.monaco-workbench.vs');
  }
  function palette() {
    return hostIsLight()
      ? { light: true, chrome: '#e4e4e7', panel: '#ffffff', card: '#f4f4f5', fg: '#18181b', muted: '#52525b', border: '#d4d4d8', accent: '#2563eb' }
      : { light: false, chrome: '#141418', panel: '#121216', card: '#1e1e24', fg: '#f4f4f5', muted: '#a1a1aa', border: '#3f3f46', accent: '#60a5fa' };
  }

  function build() {
    host = make('div', { id: 'agy-ascii-controls' });
    host.style.visibility = 'hidden';
    document.body.append(host);
    shadow = host.attachShadow({ mode: 'open' });

    const css = make('style');
    css.textContent = `
      :host{all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483000;pointer-events:none;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:var(--aw-fg,#f4f4f5);--aw-panel:#121216;--aw-card:#1e1e24;--aw-fg:#f4f4f5;--aw-muted:#a1a1aa;--aw-border:#3f3f46;--aw-accent:#60a5fa}
      *{box-sizing:border-box}button,input{font:inherit}button{cursor:pointer}button:focus-visible,input:focus-visible{outline:2px solid var(--aw-accent);outline-offset:2px}button:disabled{opacity:.45;cursor:default}[hidden]{display:none!important}
      .panel{position:fixed;top:38px;right:8px;width:min(330px,calc(100vw - 24px));display:flex;flex-direction:column;gap:12px;pointer-events:auto;-webkit-app-region:no-drag;padding:14px;border:1px solid var(--aw-border);border-radius:10px;background:var(--aw-panel);color:var(--aw-fg);box-shadow:0 12px 40px #00000060}
      .panel:not([hidden]){animation:aw-in .16s ease-out}@keyframes aw-in{from{opacity:0;transform:translateY(-6px)}}
      .header{display:flex;align-items:center;gap:8px;height:24px;font-size:13px;white-space:nowrap}.header strong{font-weight:600}.spacer{flex:1}
      .tools{display:flex;gap:2px}.tool{display:flex;align-items:center;justify-content:center;height:24px;padding:0 8px;border:0;border-radius:5px;color:var(--aw-muted);background:none;font-size:11px}.tool:hover{color:var(--aw-fg);background:color-mix(in srgb,var(--aw-fg) 8%,transparent)}.tool[aria-pressed=true]{color:var(--aw-fg);background:color-mix(in srgb,var(--aw-accent) 18%,transparent)}
      .dropzone{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:18px 12px;border:1px dashed var(--aw-border);border-radius:8px;background:color-mix(in srgb,var(--aw-card) 75%,transparent);text-align:center;transition:border-color .15s,background .15s}
      .dropzone.drag{border-color:var(--aw-accent);background:color-mix(in srgb,var(--aw-accent) 12%,var(--aw-card))}
      .video-name{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:500;color:var(--aw-fg)}
      .video-hint{font-size:11px;color:var(--aw-muted)}
      .video-actions{display:flex;gap:8px;margin-top:2px}
      .btn{height:28px;padding:0 12px;border:1px solid var(--aw-border);border-radius:6px;background:var(--aw-panel);color:var(--aw-fg);font-size:11px;font-weight:500}.btn:hover{border-color:var(--aw-accent)}
      .btn.primary{border-color:var(--aw-accent);background:color-mix(in srgb,var(--aw-accent) 22%,var(--aw-panel))}
      .btn.danger{color:#ff7b7b;border-color:color-mix(in srgb,#ff5f5f 45%,transparent)}
      .settings{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding-top:10px;border-top:1px solid color-mix(in srgb,var(--aw-border) 60%,transparent);font-size:11px;color:var(--aw-muted)}
      .settings label{display:flex;align-items:center;gap:6px;white-space:nowrap}
      .settings input[type=range]{width:120px;accent-color:var(--aw-accent)}
      .settings input[type=checkbox]{margin:0;accent-color:var(--aw-accent)}
      .value{font-variant-numeric:tabular-nums;min-width:30px;color:var(--aw-fg)}
      .credit{display:flex;justify-content:flex-end;font-size:10px;color:var(--aw-muted);opacity:.85;margin-top:-4px}
      .save-error{padding:6px 8px;border:1px solid color-mix(in srgb,#ff5f5f 55%,transparent);border-radius:6px;background:color-mix(in srgb,#ff5f5f 14%,transparent);color:var(--aw-fg);font-size:11px}
    `;
    shadow.append(css);

    triggerBtn = make('button', {
      id: 'agy-ascii-trigger',
      class: 'agy-ascii-trigger',
      type: 'button',
      'aria-label': 'Video Background',
      'aria-expanded': 'false',
      'aria-controls': 'video-bg-panel',
      title: triggerTitle
    });
    triggerBtn.append(makeVideoIcon(), make('span', {}, 'Video BG'));

    triggerStyle = make('style', { id: 'agy-ascii-trigger-style' });
    triggerStyle.textContent = `
      #agy-ascii-trigger {
        order: -1;
        flex-shrink: 0;
        position: relative;
        z-index: 10;
        -webkit-app-region: no-drag !important;
        pointer-events: auto !important;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 24px;
        margin: 0 4px 0 0;
        padding: 0 8px;
        border: 1px solid transparent;
        border-radius: 5px;
        color: var(--vscode-titleBar-activeForeground, var(--vscode-foreground, #cccccc));
        background: transparent;
        font-family: system-ui, -apple-system, Segoe UI, sans-serif;
        font-size: 11px;
        line-height: 1;
        cursor: pointer;
      }
      #agy-ascii-trigger:hover, #agy-ascii-trigger[aria-expanded=true] {
        background: rgba(128, 128, 128, 0.22);
      }
      #agy-ascii-trigger[data-save-error] { color: #ff5f5f; }
      @media (max-width: 720px) { #agy-ascii-trigger span { display: none; } }
    `;
    document.head.append(triggerStyle);

    const panel = make('aside', { class: 'panel', id: 'video-bg-panel', 'aria-label': 'Video background settings', hidden: '' });
    const header = make('div', { class: 'header' });
    const tools = make('div', { class: 'tools' });
    const pause = make('button', { class: 'tool pause', type: 'button', 'aria-pressed': 'false' }, 'Pause');
    const toggleOn = make('button', { class: 'tool toggle-on', type: 'button', 'aria-pressed': 'true' }, 'On');
    const close = make('button', { class: 'tool close', type: 'button', 'aria-label': 'Close' });
    close.append(makeCloseIcon());
    tools.append(pause, toggleOn, close);
    header.append(make('strong', {}, 'Video Background'), make('span', { class: 'spacer' }), tools);

    const dropzone = make('div', { class: 'dropzone' });
    const videoInput = make('input', { class: 'video-input', type: 'file', accept: 'video/*', hidden: '' });
    const vName = make('div', { class: 'video-name' }, 'No video selected');
    const vHint = make('div', { class: 'video-hint' }, 'MP4 (H.264), WebM, MOV — click or drag & drop');
    const vActions = make('div', { class: 'video-actions' });
    const pickBtn = make('button', { class: 'btn primary video-pick', type: 'button' }, 'Upload Video');
    const delBtn = make('button', { class: 'btn danger video-del', type: 'button', hidden: '' }, 'Remove');
    vActions.append(pickBtn, delBtn);
    dropzone.append(videoInput, vName, vHint, vActions);

    const settings = make('div', { class: 'settings' });
    const intensity = make('label', {}, 'Intensity');
    const range = make('input', { type: 'range', min: '15', max: '100', step: '1', 'aria-label': 'Video opacity' });
    intensity.append(range);
    const recolor = make('label', { title: 'Keep IDE chrome translucent for better video visibility' }, 'Translucent UI');
    const recolorBox = make('input', { type: 'checkbox', class: 'recolor' });
    recolor.prepend(recolorBox);
    settings.append(intensity, make('span', { class: 'value' }), make('span', { class: 'spacer' }), recolor);

    const errBox = make('div', { class: 'save-error', role: 'alert', hidden: '' });
    const credit = make('div', { class: 'credit' }, 'by nhutkhoi24');
    panel.append(header, dropzone, settings, errBox, credit);
    shadow.append(panel);

    const handleVideoFile = async file => {
      if (!file) return;
      try {
        await idbSaveVideo(file);
        if (videoUrl) URL.revokeObjectURL(videoUrl);
        videoUrl = URL.createObjectURL(file);
        videoName = file.name || 'Custom Video';
        prefs.enabled = true;
        errBox.hidden = true;
        errBox.textContent = '';
        apply();
        save();
      } catch {
        errBox.textContent = 'Could not save video file.';
        errBox.hidden = false;
      }
    };

    listen(triggerBtn, 'click', e => { e.stopPropagation(); toggle(!open); });
    listen(close, 'click', () => toggle(false));
    listen(pickBtn, 'click', () => videoInput.click());
    listen(videoInput, 'change', () => {
      const file = videoInput.files?.[0];
      videoInput.value = '';
      handleVideoFile(file);
    });
    listen(delBtn, 'click', async () => {
      try { await idbDeleteVideo(); } catch {}
      if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
      videoName = '';
      if (videoEl) { videoEl.removeAttribute('src'); videoEl.load(); }
      apply();
    });
    listen(pause, 'click', () => { prefs.paused = !prefs.paused; apply(); save(); });
    listen(toggleOn, 'click', () => { prefs.enabled = !prefs.enabled; apply(); save(); });
    listen(range, 'input', () => {
      prefs.intensity = Number(range.value);
      shadow.querySelector('.value').textContent = prefs.intensity + '%';
      if (videoEl && !videoEl.hidden) videoEl.style.opacity = String(0.2 + 0.8 * prefs.intensity / 100);
    });
    listen(range, 'change', save);
    listen(recolorBox, 'change', () => { prefs.recolor = recolorBox.checked; apply(); save(); });

    listen(dropzone, 'dragover', e => {
      if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); dropzone.classList.add('drag'); }
    });
    listen(dropzone, 'dragleave', () => dropzone.classList.remove('drag'));
    listen(dropzone, 'drop', e => {
      dropzone.classList.remove('drag');
      const file = [...(e.dataTransfer?.files || [])].find(f => f.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|mkv)$/i.test(f.name));
      if (file) { e.preventDefault(); handleVideoFile(file); }
    });

    listen(document, 'pointerdown', e => {
      const path = e.composedPath();
      if (path.includes(host) || (triggerBtn && path.includes(triggerBtn))) return;
      if (open) toggle(false, false);
    });
    listen(window, 'keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.code === 'KeyW') {
        e.preventDefault();
        e.stopPropagation();
        toggle(!open);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        e.stopPropagation();
        toggle(false);
      }
    }, true);
  }

  function toggle(value, focus = true) {
    open = value;
    shadow.querySelector('.panel').hidden = !open;
    if (triggerBtn) triggerBtn.setAttribute('aria-expanded', String(open));
    syncLayout();
    if (!open && focus) triggerBtn?.focus();
  }

  function positionTrigger() {
    if (!triggerBtn) return;
    const rightBar = document.querySelector('.monaco-workbench .part.titlebar .titlebar-right');
    if (rightBar) {
      if (triggerBtn.parentElement !== rightBar || rightBar.firstElementChild !== triggerBtn) {
        rightBar.prepend(triggerBtn);
      }
    } else if (!triggerBtn.isConnected) {
      document.body.append(triggerBtn);
    }
  }

  function syncLayout() {
    if (!shadow) return;
    positionTrigger();
    const titlebar = document.querySelector('.monaco-workbench .part.titlebar');
    const topH = Math.round(titlebar?.getBoundingClientRect().height || 35);
    const panel = shadow.querySelector('.panel');
    if (panel) panel.style.top = (topH + 4) + 'px';
  }

  function appearance(active) {
    const p = palette();
    if (!active) {
      delete document.body.dataset.awTheme;
      style.textContent = '';
      host.style.colorScheme = p.light ? 'light' : 'dark';
    } else {
      document.body.dataset.awTheme = 'custom-video';
      host.style.colorScheme = p.light ? 'light' : 'dark';
      const edBg = p.light ? 'rgba(255,255,255,0.65)' : 'rgba(18,18,22,0.58)';
      const barBg = p.light ? 'rgba(244,244,245,0.68)' : 'rgba(16,16,20,0.64)';
      const tabBg = p.light ? 'rgba(255,255,255,0.78)' : 'rgba(28,28,34,0.76)';
      style.textContent = `
        body[data-aw-theme] .monaco-workbench { position: relative !important; background: transparent !important; }
        body[data-aw-theme] .monaco-workbench > .part:not(.titlebar) { z-index: 1 !important; }
        body[data-aw-theme] .monaco-workbench > .part.titlebar { z-index: 2500 !important; }
        body[data-aw-theme] .context-view,
        body[data-aw-theme] .monaco-menu-container,
        body[data-aw-theme] .monaco-menu,
        body[data-aw-theme] .monaco-hover,
        body[data-aw-theme] .suggest-widget,
        body[data-aw-theme] .quick-input-widget,
        body[data-aw-theme] .notifications-toasts,
        body[data-aw-theme] .notifications-center { z-index: 2600 !important; }
        body[data-aw-theme] .monaco-menu-container,
        body[data-aw-theme] .monaco-menu,
        body[data-aw-theme] .monaco-menu .monaco-action-bar.vertical,
        body[data-aw-theme] .monaco-menu .monaco-scrollable-element,
        body[data-aw-theme] .monaco-hover,
        body[data-aw-theme] .suggest-widget,
        body[data-aw-theme] .quick-input-widget,
        body[data-aw-theme] .notifications-center,
        body[data-aw-theme] .notifications-toasts .notification-toast {
          background-color: ${p.panel} !important;
          background: ${p.panel} !important;
        }
        body[data-aw-theme] .monaco-workbench .monaco-grid-view,
        body[data-aw-theme] .monaco-workbench .monaco-split-view2,
        body[data-aw-theme] .monaco-workbench .split-view-container,
        body[data-aw-theme] .monaco-workbench .split-view-view,
        body[data-aw-theme] .monaco-workbench .part > .content,
        body[data-aw-theme] .monaco-workbench .part > .title,
        body[data-aw-theme] .monaco-workbench .composite,
        body[data-aw-theme] .monaco-workbench .pane-composite-part,
        body[data-aw-theme] .monaco-workbench .part.editor,
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container,
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .antigravity-welcome-container,
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container.empty,
        body[data-aw-theme] .monaco-workbench .monaco-pane-view,
        body[data-aw-theme] .monaco-workbench .monaco-pane-view .pane,
        body[data-aw-theme] .monaco-workbench .monaco-pane-view .pane > .pane-header,
        body[data-aw-theme] .monaco-workbench .monaco-pane-view .pane > .pane-body,
        body[data-aw-theme] .monaco-workbench .monaco-list,
        body[data-aw-theme] .monaco-workbench .monaco-list .monaco-list-rows,
        body[data-aw-theme] .monaco-workbench .part.sidebar .monaco-scrollable-element,
        body[data-aw-theme] .monaco-workbench .part.editor .monaco-scrollable-element,
        body[data-aw-theme] .monaco-workbench .part.panel .monaco-scrollable-element,
        body[data-aw-theme] .monaco-workbench .part.auxiliarybar .monaco-scrollable-element,
        body[data-aw-theme] .monaco-workbench .breadcrumbs-control,
        body[data-aw-theme] .monaco-workbench .monaco-breadcrumbs,
        body[data-aw-theme] .monaco-workbench .terminal-outer-container,
        body[data-aw-theme] .monaco-workbench .xterm,
        body[data-aw-theme] .monaco-workbench .xterm-viewport,
        body[data-aw-theme] .monaco-workbench .xterm-screen,
        body[data-aw-theme] .monaco-workbench .minimap,
        body[data-aw-theme] .monaco-workbench .decorationsOverviewRuler,
        body[data-aw-theme] .monaco-workbench .sticky-widget { background: transparent !important; background-color: transparent !important; }
        body[data-aw-theme] .monaco-editor,
        body[data-aw-theme] .monaco-editor-background,
        body[data-aw-theme] .monaco-editor .margin,
        body[data-aw-theme] .monaco-editor .inputarea.ime-input,
        body[data-aw-theme] .monaco-editor .overflow-guard { background-color: transparent !important; text-shadow: none !important; }
        body[data-aw-theme] .monaco-editor * { text-shadow: none !important; }
        body[data-aw-theme] iframe, body[data-aw-theme] webview { isolation: isolate; }
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .editor-container {
          background-color: ${prefs.recolor ? edBg : 'color-mix(in srgb, var(--vscode-editor-background, #1e1e1e) 66%, transparent)'} !important;
        }
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .title,
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .title .tabs-and-actions-container,
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .title .tabs-container {
          background-color: ${barBg} !important;
        }
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .title .tab:not(.active) {
          background-color: transparent !important;
        }
        body[data-aw-theme] .monaco-workbench .part.editor > .content .editor-group-container > .title .tab.active {
          background-color: ${tabBg} !important;
        }
        body[data-aw-theme] .monaco-workbench .part.sidebar,
        body[data-aw-theme] .monaco-workbench .part.auxiliarybar,
        body[data-aw-theme] .monaco-workbench .part.activitybar,
        body[data-aw-theme] .monaco-workbench .part.titlebar,
        body[data-aw-theme] .monaco-workbench .part.statusbar,
        body[data-aw-theme] .monaco-workbench .part.panel {
          background-color: ${barBg} !important;
        }
        body[data-aw-theme] .monaco-workbench .part.auxiliarybar {
          --background: transparent !important;
          --color-background: transparent !important;
          --sidebar: transparent !important;
        }
      `;
    }
    for (const k of ['panel', 'card', 'fg', 'muted', 'border', 'accent']) {
      host.style.setProperty('--aw-' + k, p[k]);
    }
  }

  function apply() {
    if (!shadow) return;
    const hasVideo = !!videoUrl;
    const active = hasVideo && prefs.enabled;
    appearance(active);

    if (videoEl) {
      videoEl.muted = true;
      videoEl.loop = true;
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      videoEl.hidden = !active;
      if (active) {
        if (videoEl.getAttribute('src') !== videoUrl) {
          videoEl.src = videoUrl;
          videoEl.load();
        }
        videoEl.style.opacity = String(0.2 + 0.8 * prefs.intensity / 100);
        if (prefs.paused || document.hidden) videoEl.pause();
        else videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
    }

    shadow.querySelector('.video-name').textContent = hasVideo ? videoName : 'No video selected';
    shadow.querySelector('.video-pick').textContent = hasVideo ? 'Change Video' : 'Upload Video';
    shadow.querySelector('.video-del').hidden = !hasVideo;

    const pause = shadow.querySelector('.pause');
    pause.textContent = prefs.paused ? 'Play' : 'Pause';
    pause.setAttribute('aria-pressed', String(prefs.paused));
    pause.disabled = !active;

    const toggleOn = shadow.querySelector('.toggle-on');
    toggleOn.textContent = prefs.enabled ? 'On' : 'Off';
    toggleOn.setAttribute('aria-pressed', String(prefs.enabled));
    toggleOn.disabled = !hasVideo;

    const range = shadow.querySelector('input[type=range]');
    range.value = String(prefs.intensity);
    range.disabled = !active;
    shadow.querySelector('.value').textContent = prefs.intensity + '%';

    const recolorBox = shadow.querySelector('.recolor');
    recolorBox.checked = prefs.recolor;
    recolorBox.disabled = !active;

    syncLayout();
  }

  function mount() {
    const target = document.querySelector('.monaco-workbench') || document.body;
    if (!target) return;
    host.style.visibility = 'visible';
    if (shell !== target || !videoEl?.isConnected) {
      resizeObserver?.disconnect();
      cancelAnimationFrame(resizeRaf);
      resizeRaf = 0;
      videoEl?.remove();
      shell = target;
      videoEl = make('video', { id: 'agy-custom-video', 'aria-hidden': 'true', autoplay: '', loop: '', muted: '', playsinline: '', preload: 'auto', hidden: '' });
      videoEl.muted = true;
      videoEl.loop = true;
      videoEl.autoplay = true;
      videoEl.playsInline = true;
      Object.assign(videoEl.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', objectFit: 'cover', zIndex: '0', pointerEvents: 'none', background: '#000' });
      const ensurePlay = () => {
        if (alive && !suspended && videoUrl && prefs.enabled && !prefs.paused && !document.hidden && videoEl.paused) {
          videoEl.muted = true;
          videoEl.play().catch(() => {});
        }
      };
      videoEl.onloadeddata = ensurePlay;
      videoEl.oncanplay = ensurePlay;
      videoEl.onerror = () => {
        const err = shadow?.querySelector('.save-error');
        if (err) { err.textContent = 'Video format not supported by Electron (use MP4 H.264 or WebM).'; err.hidden = false; }
      };
      shell.prepend(videoEl);
      resizeObserver = new ResizeObserver(() => {
        if (!resizeRaf) resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          if (alive) syncLayout();
        });
      });
      resizeObserver.observe(shell);
      apply();
    } else {
      syncLayout();
    }
  }

  function dispose() {
    alive = false;
    cancelAnimationFrame(resizeRaf);
    clearTimeout(layoutTimer);
    observer?.disconnect();
    resizeObserver?.disconnect();
    cleanups.forEach(f => f());
    delete document.body.dataset.awTheme;
    if (videoUrl) { URL.revokeObjectURL(videoUrl); videoUrl = ''; }
    videoEl?.remove();
    triggerBtn?.remove();
    triggerStyle?.remove();
    host?.remove();
    style?.remove();
    window.__agyIdeVideoBgInstalled = false;
  }

  async function start() {
    window.__agyIdeVideoBgDispose = dispose;
    listen(window, 'pagehide', e => { if (!e?.persisted) dispose(); else suspended = true; });
    listen(window, 'pageshow', e => { if (e?.persisted && alive && suspended) { suspended = false; apply(); } });
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) prefs = validate(JSON.parse(raw));
    } catch {}
    if (!alive) return;
    style = make('style', { id: 'agy-ascii-style' });
    document.head.append(style);
    build();
    mount();
    try {
      const rec = await idbGetVideo();
      if (alive && rec?.blob) {
        videoUrl = URL.createObjectURL(rec.blob);
        videoName = rec.name || 'Custom Video';
        apply();
      }
    } catch {}
    if (!alive) return;
    observer = new MutationObserver(() => {
      if (!layoutTimer) layoutTimer = setTimeout(() => { layoutTimer = 0; mount(); }, 150);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    listen(window, 'resize', syncLayout);
    listen(window, 'focus', () => {
      if (videoEl && !videoEl.hidden && prefs.enabled && !prefs.paused && videoEl.paused) {
        videoEl.muted = true;
        videoEl.play().catch(() => {});
      }
    });
    listen(document, 'visibilitychange', () => {
      if (!videoEl || videoEl.hidden) return;
      if (document.hidden || prefs.paused) videoEl.pause();
      else { videoEl.muted = true; videoEl.play().catch(() => {}); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
