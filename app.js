(() => {
  'use strict';

  const INPUT_IDS = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3'];
  const RING_CIRCUMFERENCE = 2 * Math.PI * 52; // 326.73

  const PRESETS = {
    cyber: {
      nameA: 'Utkarsh',
      nameB: 'Partner',
      colors: { a1: '#FF2A85', a2: '#7928CA', a3: '#FF8A00', b1: '#00F5D4', b2: '#00BBF9', b3: '#3A0CA3' }
    },
    nature: {
      nameA: 'Matcha',
      nameB: 'Ocean',
      colors: { a1: '#80ED99', a2: '#57CC99', a3: '#C7F9CC', b1: '#0077B6', b2: '#00B4D8', b3: '#03045E' }
    },
    royal: {
      nameA: 'Velvet',
      nameB: 'Gold',
      colors: { a1: '#7209B7', a2: '#B5179E', a3: '#F72585', b1: '#FFD166', b2: '#FCA311', b3: '#14213D' }
    },
    tokyo: {
      nameA: 'Sakura',
      nameB: 'Cobalt',
      colors: { a1: '#FF4D6D', a2: '#FF758F', a3: '#FFB3C1', b1: '#4361EE', b2: '#4CC9F0', b3: '#240046' }
    }
  };

  const BLEND_SPECS = [
    { a: 'a1', b: 'b1', role: 'Primary', token: 'primary' },
    { a: 'a2', b: 'b2', role: 'Secondary', token: 'secondary' },
    { a: 'a3', b: 'b3', role: 'Accent', token: 'accent' },
    { a: 'a1', b: 'b2', role: 'Surface', token: 'surface' },
    { a: 'a2', b: 'b3', role: 'Glow', token: 'glow' },
    { a: 'a3', b: 'b1', role: 'Highlight', token: 'highlight' }
  ];

  // DOM Elements
  const mixSlider = document.getElementById('mixRatio');
  const ratioText = document.getElementById('ratioText');
  const swatchGrid = document.getElementById('swatchGrid');
  const cssCodeBlock = document.getElementById('cssCodeBlock');
  const harmonyScoreEl = document.getElementById('harmonyScore');
  const harmonyArc = document.getElementById('harmonyArc');
  const vibeNameEl = document.getElementById('vibeName');
  const copyToast = document.getElementById('copyToast');
  const toastText = document.getElementById('toastText');
  const artStyleSelect = document.getElementById('artStyle');
  const nameAInput = document.getElementById('nameA');
  const nameBInput = document.getElementById('nameB');
  const livePreviewCard = document.getElementById('livePreviewCard');
  const previewContrast = document.getElementById('previewContrast');
  const toggleAnimBtn = document.getElementById('toggleAnimBtn');
  const pauseIcon = document.getElementById('pauseIcon');
  const playIcon = document.getElementById('playIcon');
  const toggleWatermarkBtn = document.getElementById('toggleWatermarkBtn');
  const canvas = document.getElementById('artCanvas');
  const ctx = canvas.getContext('2d');

  // Mobile Wallpaper Modal DOM
  const wallpaperModal = document.getElementById('wallpaperModal');
  const openMobileModalBtn = document.getElementById('openMobileModalBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const deviceMockup = document.getElementById('deviceMockup');
  const devicePreviewFrame = document.getElementById('devicePreviewFrame');
  const deviceModelName = document.getElementById('deviceModelName');
  const deviceModelRes = document.getElementById('deviceModelRes');
  const mobilePreviewCanvas = document.getElementById('mobilePreviewCanvas');
  const mobilePreviewCtx = mobilePreviewCanvas.getContext('2d');
  const lockOverlay = document.getElementById('lockOverlay');
  const lockDate = document.getElementById('lockDate');
  const lockTime = document.getElementById('lockTime');
  const lockPreviewToggle = document.getElementById('lockPreviewToggle');
  const modalWatermarkToggle = document.getElementById('modalWatermarkToggle');
  const downloadMobileBtn = document.getElementById('downloadMobileBtn');
  const resGrid = document.getElementById('resGrid');
  const customResBox = document.getElementById('customResBox');
  const customWInput = document.getElementById('customW');
  const customHInput = document.getElementById('customH');
  const swapDimBtn = document.getElementById('swapDimBtn');

  // Application State
  const state = {
    blendMode: 'oklab',
    displayFormat: 'hex',
    exportFormat: 'css',
    isAnimating: true,
    showWatermark: true,
    modalOpen: false,
    deviceCategory: 'phones',
    exportWidth: 1320,
    exportHeight: 2868,
    exportTag: 'iPhone',
    exportLabel: 'iPhone 16 Pro Max',
    exportShell: 'iphone',
    imageFormat: 'png',
    modalWatermark: true,
    currentBlends: [],
    displayColors: [],
    tick: 0,
    lastFrameTime: 0,
    toastTimer: null
  };

  /* --------------------------------------------------
   * Color Space Conversions & Perceptual Math
   * -------------------------------------------------- */

  function normalizeHex(raw) {
    if (!raw) return null;
    let clean = raw.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      clean = clean.split('').map(c => c + c).join('');
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      return '#' + clean.toUpperCase();
    }
    return null;
  }

  function hexToRgb(hex) {
    const num = parseInt(hex.slice(1), 16);
    return {
      r: (num >> 16) & 255,
      g: (num >> 8) & 255,
      b: num & 255
    };
  }

  function rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase()
    );
  }

  function hexToRgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function srgbToLinear(c) {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(v) {
    const clamped = Math.max(0, Math.min(1, v));
    const s = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(s * 255);
  }

  function rgbToOklab({ r, g, b }) {
    const lr = srgbToLinear(r);
    const lg = srgbToLinear(g);
    const lb = srgbToLinear(b);

    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

    return {
      L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    };
  }

  function oklabToRgb({ L, a, b }) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    return {
      r: linearToSrgb(+4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      g: linearToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      b: linearToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
    };
  }

  function rgbToHsl({ r, g, b }) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    const l = (max + min) / 2;
    const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));

    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
      else if (max === gn) h = ((bn - rn) / d + 2) * 60;
      else h = ((rn - gn) / d + 4) * 60;
    }

    return { h, s: s * 100, l: l * 100 };
  }

  function hslToRgb(h, s, l) {
    const sn = s / 100;
    const ln = l / 100;
    const c = (1 - Math.abs(2 * ln - 1)) * sn;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = ln - c / 2;
    let r = 0, g = 0, b = 0;

    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }

    return {
      r: Math.round((r + m) * 255),
      g: Math.round((g + m) * 255),
      b: Math.round((b + m) * 255)
    };
  }

  function blendHex(hexA, hexB, weightB = 0.5, mode = state.blendMode) {
    const c1 = hexToRgb(hexA);
    const c2 = hexToRgb(hexB);
    const wA = 1 - weightB;

    if (mode === 'oklab') {
      const lab1 = rgbToOklab(c1);
      const lab2 = rgbToOklab(c2);
      const mixed = oklabToRgb({
        L: lab1.L * wA + lab2.L * weightB,
        a: lab1.a * wA + lab2.a * weightB,
        b: lab1.b * wA + lab2.b * weightB
      });
      return rgbToHex(mixed.r, mixed.g, mixed.b);
    }

    if (mode === 'hsl') {
      const hsl1 = rgbToHsl(c1);
      const hsl2 = rgbToHsl(c2);
      let diff = hsl2.h - hsl1.h;
      if (diff > 180) diff -= 360;
      if (diff < -180) diff += 360;
      const h = (hsl1.h + diff * weightB + 360) % 360;
      const s = hsl1.s * wA + hsl2.s * weightB;
      const l = hsl1.l * wA + hsl2.l * weightB;
      const rgb = hslToRgb(h, s, l);
      return rgbToHex(rgb.r, rgb.g, rgb.b);
    }

    // Gamma-weighted RGB blend
    return rgbToHex(
      Math.sqrt(wA * (c1.r ** 2) + weightB * (c2.r ** 2)),
      Math.sqrt(wA * (c1.g ** 2) + weightB * (c2.g ** 2)),
      Math.sqrt(wA * (c1.b ** 2) + weightB * (c2.b ** 2))
    );
  }

  function relativeLuminance(rgb) {
    const r = srgbToLinear(rgb.r);
    const g = srgbToLinear(rgb.g);
    const b = srgbToLinear(rgb.b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  function contrastRatio(rgb1, rgb2) {
    const l1 = relativeLuminance(rgb1);
    const l2 = relativeLuminance(rgb2);
    const bright = Math.max(l1, l2);
    const dark = Math.min(l1, l2);
    return (bright + 0.05) / (dark + 0.05);
  }

  function getContrastMeta(hex) {
    const rgb = hexToRgb(hex);
    const whiteContrast = contrastRatio(rgb, { r: 255, g: 255, b: 255 });
    const darkContrast = contrastRatio(rgb, { r: 11, g: 15, b: 23 });
    const useLightInk = darkContrast > whiteContrast;
    const best = Math.max(whiteContrast, darkContrast);
    const rating = best >= 7 ? 'AAA' : best >= 4.5 ? 'AA' : 'AA+';
    return {
      isLight: useLightInk,
      ratio: best.toFixed(1),
      rating
    };
  }

  function formatColorValue(hex, format = state.displayFormat) {
    if (format === 'rgb') {
      const { r, g, b } = hexToRgb(hex);
      return `rgb(${r}, ${g}, ${b})`;
    }
    if (format === 'hsl') {
      const { h, s, l } = rgbToHsl(hexToRgb(hex));
      return `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
    }
    return hex;
  }

  /* --------------------------------------------------
   * Harmony Score & Vibe Engine
   * -------------------------------------------------- */

  function computeVibeAndHarmony(colorsA, colorsB, blends) {
    const hslA = colorsA.map(c => rgbToHsl(hexToRgb(c)));
    const hslB = colorsB.map(c => rgbToHsl(hexToRgb(c)));

    // Measure primary hue angle relationship (rewards complementary ~180, triadic ~120, analogous ~30)
    let hueDiff = Math.abs(hslA[0].h - hslB[0].h);
    if (hueDiff > 180) hueDiff = 360 - hueDiff;

    const idealAngles = [30, 120, 150, 180];
    const minAngleErr = Math.min(...idealAngles.map(a => Math.abs(hueDiff - a)));
    const angleScore = 100 - minAngleErr * 0.45;

    // Saturation & lightness balance
    const avgSat = [...hslA, ...hslB].reduce((acc, c) => acc + c.s, 0) / 6;
    const avgLight = [...hslA, ...hslB].reduce((acc, c) => acc + c.l, 0) / 6;
    const satBalance = 100 - Math.abs(hslA[0].s - hslB[0].s) * 0.3;

    const rawHarmony = Math.round(0.65 * angleScore + 0.35 * satBalance);
    const score = Math.min(99, Math.max(68, rawHarmony));

    harmonyScoreEl.textContent = `${score}%`;
    const dashOffset = RING_CIRCUMFERENCE * (1 - score / 100);
    harmonyArc.style.strokeDashoffset = dashOffset.toFixed(2);

    // Update SVG ring stops dynamically
    document.getElementById('ringStop1').setAttribute('stop-color', colorsA[0]);
    document.getElementById('ringStop2').setAttribute('stop-color', blends[0].hex);
    document.getElementById('ringStop3').setAttribute('stop-color', colorsB[0]);

    // Determine poetic vibe label from blended HSL centroid
    const leadHsl = rgbToHsl(hexToRgb(blends[0].hex));
    let vibe = 'Velvet Prism Alchemy';
    if (avgLight > 72 && avgSat < 65) vibe = 'Pastel Cloud Drift';
    else if (avgLight < 30) vibe = 'Obsidian Ember Glow';
    else if (leadHsl.h >= 270 || leadHsl.h < 20) vibe = avgSat > 65 ? 'Neon Nebula Fusion' : 'Rose Quartz Mirage';
    else if (leadHsl.h >= 20 && leadHsl.h < 65) vibe = 'Golden Hour Solstice';
    else if (leadHsl.h >= 65 && leadHsl.h < 165) vibe = 'Botanical Mist Synthesis';
    else if (leadHsl.h >= 165 && leadHsl.h < 215) vibe = 'Bioluminescent Tide';
    else if (leadHsl.h >= 215 && leadHsl.h < 270) vibe = 'Deep Astral Horizon';

    vibeNameEl.textContent = vibe;
  }

  /* --------------------------------------------------
   * Token Formatting & Syntax Highlighting
   * -------------------------------------------------- */

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function buildTokenString(blends, nameA, nameB, format) {
    const safeA = nameA.replace(/\*\//g, '');
    const safeB = nameB.replace(/\*\//g, '');

    if (format === 'tailwind') {
      return [
        `// Shared Blend: ${safeA} × ${safeB}`,
        `colors: {`,
        `  blend: {`,
        ...blends.map(b => `    ${b.token}: '${b.hex}',`),
        `  },`,
        `}`
      ].join('\n');
    }

    if (format === 'json') {
      const obj = {
        meta: { pair: `${safeA} × ${safeB}`, mode: state.blendMode },
        tokens: Object.fromEntries(blends.map(b => [b.token, b.hex]))
      };
      return JSON.stringify(obj, null, 2);
    }

    if (format === 'scss') {
      return [
        `// Shared Blend: ${safeA} × ${safeB}`,
        ...blends.map(b => `$blend-${b.token}: ${b.hex};`),
        `$blend-gradient: linear-gradient(135deg, ${blends[0].hex}, ${blends[1].hex}, ${blends[2].hex});`
      ].join('\n');
    }

    return [
      `:root {`,
      `  /* Shared Blend: ${safeA} × ${safeB} */`,
      ...blends.map(b => `  --blend-${b.token}: ${b.hex};`),
      `  --blend-gradient: linear-gradient(135deg, ${blends[0].hex}, ${blends[1].hex}, ${blends[2].hex});`,
      `}`
    ].join('\n');
  }

  function renderHighlightedTokens(codeText) {
    const escaped = escapeHtml(codeText);
    return escaped
      .replace(/(\/\*[\s\S]*?\*\/|\/\/.*$)/gm, '<span class="tok-comment">$1</span>')
      .replace(/(#[0-9A-Fa-f]{6})/g, '<span class="tok-swatch" style="background:$1"></span><span class="tok-val">$1</span>')
      .replace(/(--blend-[a-z-]+|\$blend-[a-z-]+|"[a-z]+":)/g, '<span class="tok-prop">$1</span>');
  }

  /* --------------------------------------------------
   * Main Update Pipeline
   * -------------------------------------------------- */

  function getPaletteValues() {
    const vals = {};
    INPUT_IDS.forEach(id => {
      vals[id] = document.getElementById(id).value.toUpperCase();
    });
    return vals;
  }

  function syncPickerVisuals(vals) {
    INPUT_IDS.forEach(id => {
      const hex = vals[id];
      document.documentElement.style.setProperty(`--${id}`, hex);
      const well = document.getElementById(`well-${id}`);
      const hexInput = document.getElementById(`hex-${id}`);
      if (well) {
        well.style.backgroundColor = hex;
        well.style.boxShadow = `0 10px 22px -8px ${hexToRgba(hex, 0.38)}`;
      }
      if (hexInput && document.activeElement !== hexInput) {
        hexInput.value = hex;
      }
    });
  }

  function updateBlend() {
    const ratioVal = parseInt(mixSlider.value, 10);
    const weightB = ratioVal / 100;
    const weightA = 100 - ratioVal;
    ratioText.textContent = `${weightA} / ${ratioVal}`;

    const vals = getPaletteValues();
    syncPickerVisuals(vals);

    state.currentBlends = BLEND_SPECS.map(spec => ({
      hex: blendHex(vals[spec.a], vals[spec.b], weightB, state.blendMode),
      role: spec.role,
      token: spec.token
    }));

    state.currentBlends.forEach((item, index) => {
      document.documentElement.style.setProperty(`--blend-${index + 1}`, item.hex);
    });

    computeVibeAndHarmony(
      [vals.a1, vals.a2, vals.a3],
      [vals.b1, vals.b2, vals.b3],
      state.currentBlends
    );

    renderSwatches();
    renderTokensAndPreview();
    syncUrlHash(vals, ratioVal);

    if (!state.isAnimating) {
      syncCanvasColors(1);
      drawFrame();
    }
  }

  function renderSwatches() {
    swatchGrid.innerHTML = '';
    state.currentBlends.forEach(item => {
      const meta = getContrastMeta(item.hex);
      const formatted = formatColorValue(item.hex);

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `swatch-item ${meta.isLight ? 'is-light' : 'is-dark'}`;
      card.style.backgroundColor = item.hex;
      card.setAttribute('aria-label', `${item.role}: ${formatted}. Click to copy.`);

      card.innerHTML = `
        <div class="swatch-top">
          <span class="swatch-role">${item.role}</span>
          <span class="swatch-wcag">${meta.rating}</span>
        </div>
        <div class="swatch-bottom">
          <span class="swatch-code">${formatted}</span>
          <span class="swatch-copy-hint">Copy</span>
        </div>
      `;

      card.addEventListener('click', () => copyToClipboard(formatted, `Copied ${formatted}`));
      swatchGrid.appendChild(card);
    });
  }

  function renderTokensAndPreview() {
    const nameA = nameAInput.value.trim() || 'Person A';
    const nameB = nameBInput.value.trim() || 'Person B';
    const rawCode = buildTokenString(state.currentBlends, nameA, nameB, state.exportFormat);
    cssCodeBlock.innerHTML = renderHighlightedTokens(rawCode);
    cssCodeBlock.dataset.raw = rawCode;

    // Contrast check on live preview card (gradient anchored on blend-1 & blend-4)
    const previewMeta = getContrastMeta(state.currentBlends[0].hex);
    livePreviewCard.classList.toggle('is-light', previewMeta.isLight);
    previewContrast.textContent = `${previewMeta.rating} · ${previewMeta.ratio}:1`;
  }

  /* --------------------------------------------------
   * Clipboard & URL State Persistence
   * -------------------------------------------------- */

  function copyToClipboard(text, message) {
    const finish = () => showToast(message);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(finish).catch(() => fallbackCopy(text, finish));
    } else {
      fallbackCopy(text, finish);
    }
  }

  function fallbackCopy(text, callback) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      callback();
    } finally {
      document.body.removeChild(ta);
    }
  }

  function showToast(message) {
    toastText.textContent = message;
    copyToast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => copyToast.classList.remove('show'), 1900);
  }

  function syncUrlHash(vals, ratio) {
    const params = new URLSearchParams({
      a: [vals.a1, vals.a2, vals.a3].map(h => h.slice(1)).join(','),
      b: [vals.b1, vals.b2, vals.b3].map(h => h.slice(1)).join(','),
      r: String(ratio),
      m: state.blendMode,
      na: nameAInput.value.trim() || "Utkarsh's Vibe",
      nb: nameBInput.value.trim() || "Partner's Vibe"
    });
    try {
      history.replaceState(null, '', '#' + params.toString());
    } catch {
      // Ignore if running in a restricted origin
    }
  }

  function loadFromUrlHash() {
    if (!window.location.hash || window.location.hash.length < 2) return;
    try {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const aColors = (params.get('a') || '').split(',');
      const bColors = (params.get('b') || '').split(',');
      if (aColors.length === 3 && bColors.length === 3) {
        aColors.forEach((c, i) => {
          const hex = normalizeHex(c);
          if (hex) document.getElementById(`a${i + 1}`).value = hex;
        });
        bColors.forEach((c, i) => {
          const hex = normalizeHex(c);
          if (hex) document.getElementById(`b${i + 1}`).value = hex;
        });
      }
      const r = parseInt(params.get('r'), 10);
      if (!Number.isNaN(r) && r >= 10 && r <= 90) {
        mixSlider.value = String(r);
      }
      const m = params.get('m');
      if (['oklab', 'hsl', 'rgb'].includes(m)) {
        state.blendMode = m;
        document.querySelectorAll('[data-mode]').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.mode === m);
        });
      }
      if (params.get('na')) nameAInput.value = params.get('na');
      if (params.get('nb')) nameBInput.value = params.get('nb');
      clearPresetActive();
    } catch {
      // Ignore malformed URL hash
    }
  }

  /* --------------------------------------------------
   * Harmonious Palette Generator
   * -------------------------------------------------- */

  function generateHarmoniousTriad(baseHue) {
    const h1 = baseHue % 360;
    const h2 = (h1 + 28 + Math.random() * 24) % 360;
    const h3 = (h1 + 315 + Math.random() * 25) % 360;
    const colors = [
      hslToRgb(h1, 78 + Math.random() * 18, 52 + Math.random() * 12),
      hslToRgb(h2, 70 + Math.random() * 20, 44 + Math.random() * 16),
      hslToRgb(h3, 75 + Math.random() * 20, 58 + Math.random() * 14)
    ];
    return colors.map(c => rgbToHex(c.r, c.g, c.b));
  }

  function clearPresetActive() {
    document.querySelectorAll('[data-preset]').forEach(b => b.classList.remove('active'));
  }

  /* --------------------------------------------------
   * Generative 60fps HTML5 Canvas Artwork Engine
   * -------------------------------------------------- */

  function syncCanvasColors(dt = 1) {
    const targets = state.currentBlends.map(b => hexToRgb(b.hex));
    if (!targets.length) return;
    if (state.displayColors.length !== targets.length || dt >= 1) {
      state.displayColors = targets.map(c => ({ ...c }));
      return;
    }
    const ease = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < targets.length; i++) {
      state.displayColors[i].r += (targets[i].r - state.displayColors[i].r) * ease;
      state.displayColors[i].g += (targets[i].g - state.displayColors[i].g) * ease;
      state.displayColors[i].b += (targets[i].b - state.displayColors[i].b) * ease;
    }
  }

  function rgbaStr(rgb, alpha = 1) {
    return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`;
  }

  function traceSmoothPoints(c, points) {
    if (points.length < 2) return;
    c.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) * 0.5;
      const my = (points[i].y + points[i + 1].y) * 0.5;
      c.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    c.lineTo(last.x, last.y);
  }

  function drawRoundedRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function fillBackdrop(c, w, h, alpha = 0.35) {
    c.fillStyle = `rgba(6, 7, 12, ${alpha})`;
    c.fillRect(0, 0, w, h);
  }

  const CANVAS_RENDERERS = {
    mesh(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.24);
      const maxDim = Math.max(w, h);
      for (let i = 0; i < 7; i++) {
        const col = colors[i % 6];
        const phase = i * 1.18;
        const x = w * (0.5 + 0.38 * Math.sin(t * (0.42 + i * 0.06) + phase));
        const y = h * (0.5 + 0.36 * Math.cos(t * (0.35 + i * 0.05) + phase * 0.8));
        const radius = maxDim * (0.36 + 0.08 * Math.sin(t * 0.6 + i));
        const grad = c.createRadialGradient(x, y, 0, x, y, radius);
        grad.addColorStop(0, rgbaStr(col, 0.85));
        grad.addColorStop(0.45, rgbaStr(col, 0.38));
        grad.addColorStop(1, rgbaStr(col, 0));
        c.globalCompositeOperation = i % 2 === 0 ? 'screen' : 'source-over';
        c.fillStyle = grad;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },

    aurora(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.4);
      c.globalCompositeOperation = 'screen';
      const amp = h * 0.13;
      for (let i = 0; i < 6; i++) {
        const yBase = h * (0.16 + i * 0.13);
        const grad = c.createLinearGradient(0, yBase - amp * 2, w, yBase + amp * 2);
        grad.addColorStop(0, rgbaStr(colors[i], 0.04));
        grad.addColorStop(0.5, rgbaStr(colors[(i + 2) % 6], 0.62));
        grad.addColorStop(1, rgbaStr(colors[(i + 4) % 6], 0.08));

        const pts = [];
        const step = Math.max(24, Math.round(w / 24));
        for (let x = -40; x <= w + 40; x += step) {
          const wave1 = Math.sin(x * 0.0024 + t * (0.75 + i * 0.1) + i * 1.15) * amp;
          const wave2 = Math.cos(x * 0.0046 - t * 0.5 + i) * (amp * 0.42);
          pts.push({ x, y: yBase + wave1 + wave2 });
        }

        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-40, h + 40);
        traceSmoothPoints(c, pts);
        c.lineTo(w + 40, h + 40);
        c.closePath();
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },

    ribbons(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.32);
      const scale = w / 1600;
      for (let i = 0; i < 6; i++) {
        const xCenter = w * (0.14 + i * 0.145) + Math.sin(t * 0.55 + i * 1.2) * (70 * scale);
        const ribbonW = (240 + 55 * Math.cos(t * 0.45 + i)) * Math.max(0.7, scale);
        const grad = c.createLinearGradient(xCenter - ribbonW, 0, xCenter + ribbonW, h);
        grad.addColorStop(0, rgbaStr(colors[i], 0.08));
        grad.addColorStop(0.5, rgbaStr(colors[(i + 1) % 6], 0.72));
        grad.addColorStop(1, rgbaStr(colors[(i + 3) % 6], 0.12));

        const leftPts = [];
        const rightPts = [];
        const step = Math.max(30, Math.round(h / 16));
        for (let y = -40; y <= h + 40; y += step) {
          const sway = Math.sin(y * 0.0032 + t * 0.8 + i * 0.9) * (w * 0.085);
          leftPts.push({ x: xCenter + sway - ribbonW * 0.5, y });
          rightPts.unshift({ x: xCenter + sway + ribbonW * 0.5, y });
        }

        c.globalCompositeOperation = i % 2 === 0 ? 'screen' : 'lighter';
        c.fillStyle = grad;
        c.beginPath();
        traceSmoothPoints(c, leftPts);
        traceSmoothPoints(c, rightPts);
        c.closePath();
        c.fill();

        c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        c.lineWidth = 1.5;
        c.beginPath();
        traceSmoothPoints(c, leftPts);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },

    silk(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.48);
      c.globalCompositeOperation = 'screen';
      const strands = 26;
      const strokeBase = Math.max(6, Math.min(w, h) * 0.014);
      for (let i = 0; i < strands; i++) {
        const col = colors[i % 6];
        const ratio = i / strands;
        const yStart = h * (0.1 + ratio * 0.8);
        const cp1x = w * 0.32 + Math.sin(t * 0.55 + i * 0.25) * (w * 0.14);
        const cp1y = yStart + Math.cos(t * 0.7 + i * 0.32) * (h * 0.22);
        const cp2x = w * 0.68 + Math.cos(t * 0.48 + i * 0.28) * (w * 0.14);
        const cp2y = h - yStart + Math.sin(t * 0.62 + i * 0.3) * (h * 0.22);

        const grad = c.createLinearGradient(0, yStart, w, h - yStart);
        grad.addColorStop(0, rgbaStr(col, 0.06));
        grad.addColorStop(0.5, rgbaStr(colors[(i + 2) % 6], 0.45));
        grad.addColorStop(1, rgbaStr(col, 0.06));

        c.strokeStyle = grad;
        c.lineWidth = strokeBase + Math.sin(t + i * 0.4) * (strokeBase * 0.4);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-40, yStart);
        c.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, w + 40, h * (0.9 - ratio * 0.8));
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },

    waves(c, w, h, t, colors) {
      const step = Math.max(24, Math.round(w / 28));
      colors.forEach((col, i) => {
        const baseHeight = h * (0.2 + i * 0.13);
        const grad = c.createLinearGradient(0, baseHeight - 90, 0, h);
        grad.addColorStop(0, rgbaStr(col, 0.9));
        grad.addColorStop(1, rgbaStr(colors[(i + 1) % 6], 0.55));
        c.fillStyle = grad;

        const pts = [];
        const amp = h * 0.068;
        for (let x = -40; x <= w + 40; x += step) {
          const y = baseHeight + Math.sin(x * 0.0038 + t * (0.85 + i * 0.14) + i * 0.95) * amp
            + Math.cos(x * 0.0019 - t * 0.4 + i) * (amp * 0.35);
          pts.push({ x, y });
        }

        c.beginPath();
        c.moveTo(-40, h + 40);
        traceSmoothPoints(c, pts);
        c.lineTo(w + 40, h + 40);
        c.closePath();
        c.fill();

        c.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        c.lineWidth = 2;
        c.beginPath();
        traceSmoothPoints(c, pts);
        c.stroke();
      });
    },

    zen(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.62);
      c.globalCompositeOperation = 'screen';
      const maxDim = Math.max(w, h);
      const sources = w >= h
        ? [
            { x: w * 0.36 + Math.sin(t * 0.35) * 70, y: h * 0.5 + Math.cos(t * 0.28) * 50, offset: 0 },
            { x: w * 0.64 - Math.sin(t * 0.35) * 70, y: h * 0.5 - Math.cos(t * 0.28) * 50, offset: 3 }
          ]
        : [
            { x: w * 0.5 + Math.cos(t * 0.28) * 50, y: h * 0.36 + Math.sin(t * 0.35) * 70, offset: 0 },
            { x: w * 0.5 - Math.cos(t * 0.28) * 50, y: h * 0.64 - Math.sin(t * 0.35) * 70, offset: 3 }
          ];

      sources.forEach(src => {
        for (let i = 0; i < 8; i++) {
          const phase = (t * 0.32 + i / 8) % 1;
          const radius = phase * maxDim * 0.56;
          const alpha = Math.sin(phase * Math.PI) * 0.45;
          const col = colors[(i + src.offset) % 6];

          c.strokeStyle = rgbaStr(col, alpha);
          c.lineWidth = 2.5 + (1 - phase) * 5;
          c.beginPath();
          c.arc(src.x, src.y, radius, 0, Math.PI * 2);
          c.stroke();
        }
      });
      c.globalCompositeOperation = 'source-over';
    },

    nebula(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.72);
      c.globalCompositeOperation = 'screen';
      const scale = Math.max(w, h) / 1600;

      for (let i = 0; i < 10; i++) {
        const col = colors[i % 6];
        const x = w * (0.5 + 0.4 * Math.sin(t * 0.22 + i * 1.4));
        const y = h * (0.5 + 0.36 * Math.cos(t * 0.19 + i * 1.1));
        const r = (260 + (i % 4) * 130 + Math.sin(t * 0.5 + i) * 45) * scale;
        const cloud = c.createRadialGradient(x, y, 0, x, y, r);
        cloud.addColorStop(0, rgbaStr(col, 0.48));
        cloud.addColorStop(0.55, rgbaStr(colors[(i + 2) % 6], 0.16));
        cloud.addColorStop(1, rgbaStr(col, 0));
        c.fillStyle = cloud;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }

      for (let s = 0; s < 48; s++) {
        const sx = (((s * 347 + 91) % 1000) / 1000) * w + Math.sin(t * 0.3 + s) * 14;
        const sy = (((s * 613 + 47) % 1000) / 1000) * h + Math.cos(t * 0.25 + s) * 10;
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s * 1.7));
        const starR = (1.4 + (s % 3) * 1.1) * Math.max(0.85, scale);
        c.fillStyle = s % 4 === 0 ? rgbaStr(colors[s % 6], twinkle) : `rgba(255, 255, 255, ${twinkle * 0.85})`;
        c.beginPath();
        c.arc(sx, sy, starR, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },

    rings(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.52);
      const scale = Math.min(w, h) / 900;
      const cx = w * 0.5 + Math.sin(t * 0.35) * (90 * scale);
      const cy = h * 0.5 + Math.cos(t * 0.28) * (55 * scale);

      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < 9; i++) {
        const col = colors[i % 6];
        const radius = (110 + i * 70 + Math.sin(t * 0.9 + i * 0.7) * 20) * scale;
        const ox = cx + Math.cos(t * 0.5 + i * 0.8) * (18 + i * 4) * scale;
        const oy = cy + Math.sin(t * 0.45 + i * 0.8) * (14 + i * 3) * scale;
        const halo = 50 * scale;

        const glow = c.createRadialGradient(ox, oy, Math.max(4, radius - halo), ox, oy, radius + halo);
        glow.addColorStop(0, rgbaStr(col, 0));
        glow.addColorStop(0.5, rgbaStr(col, 0.36));
        glow.addColorStop(1, rgbaStr(col, 0));
        c.fillStyle = glow;
        c.beginPath();
        c.arc(ox, oy, radius + halo, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = rgbaStr(col, 0.55);
        c.lineWidth = Math.max(1.5, 2.5 * scale);
        c.beginPath();
        c.arc(ox, oy, radius, t * 0.25 + i, t * 0.25 + i + Math.PI * 1.45);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },

    prism(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.38);
      c.globalCompositeOperation = 'screen';
      const maxDim = Math.max(w, h);
      for (let i = 0; i < 8; i++) {
        const col = colors[i % 6];
        const angle = -0.45 + Math.sin(t * 0.3 + i * 0.7) * 0.22;
        const px = w * (0.1 + i * 0.12) + Math.cos(t * 0.4 + i) * (w * 0.06);
        const beamW = w * 0.14 + Math.sin(t * 0.6 + i) * (w * 0.04);

        c.save();
        c.translate(px, h * 0.5);
        c.rotate(angle);
        const grad = c.createLinearGradient(-beamW, 0, beamW, 0);
        grad.addColorStop(0, rgbaStr(col, 0));
        grad.addColorStop(0.5, rgbaStr(col, 0.58));
        grad.addColorStop(1, rgbaStr(col, 0));
        c.fillStyle = grad;
        c.fillRect(-beamW, -maxDim, beamW * 2, maxDim * 2);
        c.restore();
      }
      c.globalCompositeOperation = 'source-over';
    },

    spotlight(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.76);
      c.globalCompositeOperation = 'screen';
      const spreadA = Math.min(w, h) * 0.46;
      const spreadB = Math.min(w, h) * 0.4;

      const cones = [
        { ox: -80, oy: -60, tx: w * (0.62 + 0.16 * Math.sin(t * 0.5)), ty: h * 0.95, spread: spreadA, c: colors[0] },
        { ox: w + 80, oy: -60, tx: w * (0.38 - 0.16 * Math.sin(t * 0.45)), ty: h * 0.95, spread: spreadA, c: colors[1] },
        { ox: w * 0.5, oy: h + 100, tx: w * (0.5 + 0.22 * Math.cos(t * 0.38)), ty: -40, spread: spreadB, c: colors[2] }
      ];

      cones.forEach((cone, idx) => {
        const grad = c.createLinearGradient(cone.ox, cone.oy, cone.tx, cone.ty);
        grad.addColorStop(0, rgbaStr(cone.c, 0.78));
        grad.addColorStop(0.6, rgbaStr(colors[(idx + 3) % 6], 0.25));
        grad.addColorStop(1, rgbaStr(cone.c, 0));
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(cone.ox, cone.oy);
        c.lineTo(cone.tx - cone.spread, cone.ty);
        c.lineTo(cone.tx + cone.spread, cone.ty);
        c.closePath();
        c.fill();
      });

      const coreR = Math.min(w, h) * 0.5;
      const coreGlow = c.createRadialGradient(w * 0.5, h * 0.52, 20, w * 0.5, h * 0.52, coreR);
      coreGlow.addColorStop(0, rgbaStr(colors[5], 0.42));
      coreGlow.addColorStop(1, rgbaStr(colors[5], 0));
      c.fillStyle = coreGlow;
      c.beginPath();
      c.arc(w * 0.5, h * 0.52, coreR, 0, Math.PI * 2);
      c.fill();

      c.globalCompositeOperation = 'source-over';
    },

    particles(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.45);
      c.globalCompositeOperation = 'screen';
      const scale = Math.max(w, h) / 1400;
      for (let i = 0; i < 28; i++) {
        const col = colors[i % 6];
        const depth = 0.4 + (i % 5) * 0.22;
        const x = w * (0.5 + 0.46 * Math.sin(t * 0.28 * depth + i * 2.13));
        const y = h * (0.5 + 0.44 * Math.cos(t * 0.24 * depth + i * 1.47));
        const radius = ((38 + (i % 6) * 28) * depth + Math.sin(t * 0.9 + i) * 10) * scale;

        const bokeh = c.createRadialGradient(x, y, radius * 0.1, x, y, radius);
        bokeh.addColorStop(0, rgbaStr(col, 0.55));
        bokeh.addColorStop(0.65, rgbaStr(col, 0.24));
        bokeh.addColorStop(0.88, rgbaStr(col, 0.32));
        bokeh.addColorStop(1, rgbaStr(col, 0));

        c.fillStyle = bokeh;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },

    horizon(c, w, h, t, colors) {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.62);
      sky.addColorStop(0, 'rgba(8, 9, 14, 0.92)');
      sky.addColorStop(0.65, rgbaStr(colors[4], 0.72));
      sky.addColorStop(1, rgbaStr(colors[0], 0.85));
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      const sunX = w * 0.5 + Math.sin(t * 0.25) * (w * 0.04);
      const sunY = h * 0.46 + Math.cos(t * 0.3) * (h * 0.02);
      const sunR = Math.min(w, h) * 0.19;
      const sunGrad = c.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunGrad.addColorStop(0, rgbaStr(colors[5], 0.95));
      sunGrad.addColorStop(0.55, rgbaStr(colors[2], 0.9));
      sunGrad.addColorStop(1, rgbaStr(colors[0], 0.45));

      c.save();
      c.shadowColor = rgbaStr(colors[2], 0.6);
      c.shadowBlur = sunR * 0.4;
      c.fillStyle = sunGrad;
      c.beginPath();
      c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      c.fill();
      c.restore();

      const step = Math.max(20, Math.round(w / 28));
      for (let i = 0; i < 6; i++) {
        const yBase = h * (0.52 + i * 0.085);
        const amp = (14 + i * 8) * (h / 900);
        const pts = [];
        for (let x = -40; x <= w + 40; x += step) {
          const y = yBase + Math.sin(x * (0.005 - i * 0.0004) + t * (0.7 + i * 0.15) + i) * amp;
          pts.push({ x, y });
        }
        const waveGrad = c.createLinearGradient(0, yBase - amp, 0, h);
        waveGrad.addColorStop(0, rgbaStr(colors[(i + 1) % 6], 0.88));
        waveGrad.addColorStop(1, 'rgba(6, 7, 12, 0.95)');
        c.fillStyle = waveGrad;
        c.beginPath();
        c.moveTo(-40, h + 40);
        traceSmoothPoints(c, pts);
        c.lineTo(w + 40, h + 40);
        c.closePath();
        c.fill();
      }
    },

    mosaic(c, w, h, t, colors) {
      const cols = w >= h ? 8 : 4;
      const rows = w >= h ? 4 : 8;
      const cellW = w / cols;
      const cellH = h / rows;
      const minCell = Math.min(cellW, cellH);

      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const idx = (r * cols + col) % 6;
          const alt = (idx + 2) % 6;
          const accent = (idx + 4) % 6;
          const cx = col * cellW;
          const cy = r * cellH;
          const pulse = Math.sin(t * 1.2 + r * 0.7 + col * 0.5);

          c.fillStyle = rgbaStr(colors[idx], 1);
          c.fillRect(cx, cy, cellW + 1, cellH + 1);

          const pattern = (r + col) % 4;
          c.fillStyle = rgbaStr(colors[alt], 1);

          if (pattern === 0) {
            c.beginPath();
            c.arc(cx + cellW / 2, cy + cellH / 2, minCell * 0.36 + pulse * (minCell * 0.04), 0, Math.PI * 2);
            c.fill();
            c.fillStyle = rgbaStr(colors[accent], 1);
            c.beginPath();
            c.arc(cx + cellW / 2, cy + cellH / 2, minCell * 0.14, 0, Math.PI * 2);
            c.fill();
          } else if (pattern === 1) {
            c.beginPath();
            c.moveTo(cx, cy);
            c.arc(cx, cy, minCell * 0.95, 0, Math.PI / 2);
            c.closePath();
            c.fill();
          } else if (pattern === 2) {
            c.beginPath();
            c.moveTo(cx, cy + cellH);
            c.lineTo(cx + cellW, cy);
            c.lineTo(cx + cellW, cy + cellH);
            c.closePath();
            c.fill();
          } else {
            c.beginPath();
            c.arc(cx + cellW, cy + cellH, minCell * 0.85, Math.PI, Math.PI * 1.5);
            c.lineTo(cx + cellW, cy + cellH);
            c.closePath();
            c.fill();
          }
        }
      }
    },

    topo(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.64);
      const layers = 14;
      for (let i = 0; i < layers; i++) {
        const col = colors[i % 6];
        const rx = w * (0.62 - i * 0.036);
        const ry = h * (0.62 - i * 0.036);
        const cx = w * 0.5 + Math.sin(t * 0.35 + i * 0.25) * (w * 0.03);
        const cy = h * 0.5 + Math.cos(t * 0.3 + i * 0.22) * (h * 0.03);

        const pts = [];
        const steps = 40;
        for (let s = 0; s <= steps; s++) {
          const ang = (s / steps) * Math.PI * 2;
          const wobble = 1 + 0.14 * Math.sin(ang * 3 + t * 0.6 + i * 0.35)
            + 0.08 * Math.cos(ang * 5 - t * 0.45 + i * 0.2);
          pts.push({
            x: cx + Math.cos(ang) * rx * wobble,
            y: cy + Math.sin(ang) * ry * wobble
          });
        }

        c.fillStyle = rgbaStr(col, 0.14);
        c.strokeStyle = rgbaStr(col, 0.55);
        c.lineWidth = 2;
        c.beginPath();
        traceSmoothPoints(c, pts);
        c.closePath();
        c.fill();
        c.stroke();
      }
    },

    kaleido(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.58);
      c.globalCompositeOperation = 'screen';
      const cx = w * 0.5;
      const cy = h * 0.5;
      const petals = 12;
      const scale = Math.min(w, h) / 900;

      for (let layer = 0; layer < 4; layer++) {
        const col = colors[layer % 6];
        const radius = (210 + layer * 115 + Math.sin(t * 0.7 + layer) * 30) * scale;
        const spin = t * (layer % 2 === 0 ? 0.18 : -0.14) + layer * 0.4;

        c.save();
        c.translate(cx, cy);
        c.rotate(spin);

        for (let p = 0; p < petals; p++) {
          c.save();
          c.rotate((p / petals) * Math.PI * 2);
          const grad = c.createRadialGradient(0, radius * 0.45, 8 * scale, 0, radius * 0.45, radius * 0.65);
          grad.addColorStop(0, rgbaStr(col, 0.5));
          grad.addColorStop(1, rgbaStr(colors[(layer + 2) % 6], 0));
          c.fillStyle = grad;
          c.beginPath();
          c.ellipse(0, radius * 0.46, radius * 0.22, radius * 0.48, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        c.restore();
      }
      c.globalCompositeOperation = 'source-over';
    },

    cells(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.35);
      const scale = Math.min(w, h) / 900;
      for (let i = 0; i < 14; i++) {
        const col = colors[i % 6];
        const x = w * (0.5 + 0.42 * Math.sin(t * (0.28 + (i % 4) * 0.08) + i * 1.65));
        const y = h * (0.5 + 0.4 * Math.cos(t * (0.24 + (i % 3) * 0.09) + i * 1.15));
        const r = (85 + (i % 5) * 42 + Math.sin(t * 0.8 + i) * 14) * scale;

        const body = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.08, x, y, r);
        body.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
        body.addColorStop(0.35, rgbaStr(col, 0.58));
        body.addColorStop(0.85, rgbaStr(colors[(i + 2) % 6], 0.32));
        body.addColorStop(1, rgbaStr(col, 0.05));

        c.fillStyle = body;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        c.lineWidth = Math.max(1.2, 1.8 * scale);
        c.beginPath();
        c.arc(x, y, Math.max(4, r - 2), -Math.PI * 0.8, -Math.PI * 0.2);
        c.stroke();
      }
    },

    chevron(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.3);
      const count = 16;
      const bandW = w / 7;
      const offset = (t * (w * 0.056)) % (bandW * 2);

      for (let i = -3; i < count; i++) {
        const col = colors[((i % 6) + 6) % 6];
        const x = i * bandW + offset;
        const midX = x + bandW * 0.85;

        const grad = c.createLinearGradient(x, 0, midX, h);
        grad.addColorStop(0, rgbaStr(col, 0.78));
        grad.addColorStop(1, rgbaStr(colors[(((i + 2) % 6) + 6) % 6], 0.58));

        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + bandW, 0);
        c.lineTo(midX + bandW, h * 0.5);
        c.lineTo(x + bandW, h);
        c.lineTo(x, h);
        c.lineTo(midX, h * 0.5);
        c.closePath();
        c.fill();
      }
    },

    warp(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.72);
      c.globalCompositeOperation = 'screen';
      const cx = w * 0.5 + Math.sin(t * 0.32) * (w * 0.05);
      const cy = h * 0.5 + Math.cos(t * 0.27) * (h * 0.05);
      const frames = 14;

      for (let i = 0; i < frames; i++) {
        const progress = (i / frames + t * 0.14) % 1;
        const scale = Math.pow(progress, 1.55);
        const rw = w * 1.15 * scale;
        const rh = h * 1.15 * scale;
        const col = colors[i % 6];
        const alpha = Math.sin(progress * Math.PI) * 0.72;

        drawRoundedRect(c, cx - rw * 0.5, cy - rh * 0.5, rw, rh, Math.max(8, Math.min(w, h) * 0.13 * scale));
        c.strokeStyle = rgbaStr(col, alpha);
        c.lineWidth = 2 + scale * (Math.min(w, h) * 0.009);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },

    velvet(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.35);
      const folds = 9;
      const step = Math.max(24, Math.round(h / 18));
      for (let i = 0; i < folds; i++) {
        const col = colors[i % 6];
        const nextCol = colors[(i + 1) % 6];
        const xBase = w * (i / (folds - 1));
        const pts = [];
        for (let y = -40; y <= h + 40; y += step) {
          const sway = Math.sin(y * 0.003 + t * 0.65 + i * 0.85) * (w * 0.08);
          pts.push({ x: xBase + sway, y });
        }
        const grad = c.createLinearGradient(xBase - w * 0.12, 0, xBase + w * 0.16, 0);
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.45)');
        grad.addColorStop(0.35, rgbaStr(col, 0.88));
        grad.addColorStop(0.7, rgbaStr(nextCol, 0.72));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
        c.fillStyle = grad;
        c.beginPath();
        traceSmoothPoints(c, pts);
        c.lineTo(w + w * 0.2, h + 40);
        c.lineTo(w + w * 0.2, -40);
        c.closePath();
        c.fill();
      }
    },

    plasma(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.52);
      c.globalCompositeOperation = 'screen';
      const maxDim = Math.max(w, h);
      for (let i = 0; i < 12; i++) {
        const col = colors[i % 6];
        const freqA = 0.34 + (i % 4) * 0.09;
        const freqB = 0.29 + (i % 3) * 0.11;
        const x = w * (0.5 + 0.45 * Math.sin(t * freqA + i * 1.35) * Math.cos(t * 0.15 + i));
        const y = h * (0.5 + 0.45 * Math.cos(t * freqB + i * 0.95));
        const r = maxDim * (0.28 + 0.1 * Math.sin(t * 0.55 + i));
        const grad = c.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, rgbaStr(col, 0.7));
        grad.addColorStop(0.5, rgbaStr(colors[(i + 3) % 6], 0.28));
        grad.addColorStop(1, rgbaStr(col, 0));
        c.fillStyle = grad;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },

    dune(c, w, h, t, colors) {
      const sky = c.createLinearGradient(0, 0, 0, h * 0.55);
      sky.addColorStop(0, rgbaStr(colors[4], 0.9));
      sky.addColorStop(1, rgbaStr(colors[5], 0.8));
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);

      const step = Math.max(24, Math.round(w / 26));
      for (let i = 0; i < 7; i++) {
        const yBase = h * (0.28 + i * 0.105);
        const amp = h * (0.045 + i * 0.008);
        const pts = [];
        for (let x = -40; x <= w + 40; x += step) {
          const ridge = Math.sin(x * 0.0026 + t * (0.25 + i * 0.04) + i * 1.4) * amp
            + Math.sin(x * 0.0052 - t * 0.15 + i) * (amp * 0.3);
          pts.push({ x, y: yBase + ridge });
        }
        const grad = c.createLinearGradient(0, yBase - amp, 0, yBase + h * 0.35);
        grad.addColorStop(0, rgbaStr(colors[i % 6], 0.95));
        grad.addColorStop(0.45, rgbaStr(colors[(i + 1) % 6], 0.85));
        grad.addColorStop(1, 'rgba(6, 7, 12, 0.78)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-40, h + 40);
        traceSmoothPoints(c, pts);
        c.lineTo(w + 40, h + 40);
        c.closePath();
        c.fill();
      }
    },

    eclipse(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.84);
      const cx = w * 0.5 + Math.sin(t * 0.25) * (w * 0.03);
      const cy = h * 0.5 + Math.cos(t * 0.22) * (h * 0.02);
      const r = Math.min(w, h) * 0.22;

      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        const col = colors[i];
        const ox = cx + Math.cos(t * 0.7 + i * 1.57) * (r * 0.12);
        const oy = cy + Math.sin(t * 0.7 + i * 1.57) * (r * 0.12);
        const corona = c.createRadialGradient(ox, oy, r * 0.82, ox, oy, r * (2.2 + 0.25 * Math.sin(t + i)));
        corona.addColorStop(0, rgbaStr(col, 0.85));
        corona.addColorStop(0.4, rgbaStr(colors[(i + 2) % 6], 0.32));
        corona.addColorStop(1, rgbaStr(col, 0));
        c.fillStyle = corona;
        c.beginPath();
        c.arc(ox, oy, r * 2.5, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';

      c.fillStyle = '#05060A';
      c.beginPath();
      c.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = rgbaStr(colors[5], 0.7);
      c.lineWidth = Math.max(1.5, r * 0.025);
      c.beginPath();
      c.arc(cx, cy, r * 0.93, t * 0.4, t * 0.4 + Math.PI * 1.15);
      c.stroke();
    },

    beams(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.78);
      c.globalCompositeOperation = 'screen';
      const emitters = [
        { x: 0, y: h * 0.2, dir: 1, offset: 0 },
        { x: w, y: h * 0.8, dir: -1, offset: 3 }
      ];
      const len = Math.hypot(w, h) * 1.15;

      emitters.forEach(em => {
        for (let i = 0; i < 7; i++) {
          const col = colors[(i + em.offset) % 6];
          const baseAngle = em.dir > 0 ? 0.32 : Math.PI + 0.32;
          const angle = baseAngle + (i - 3) * 0.14 + Math.sin(t * 0.55 + i * 0.7) * 0.08;
          const spread = 0.045 + Math.sin(t * 0.8 + i) * 0.015;
          const x1 = em.x + Math.cos(angle - spread) * len;
          const y1 = em.y + Math.sin(angle - spread) * len;
          const x2 = em.x + Math.cos(angle + spread) * len;
          const y2 = em.y + Math.sin(angle + spread) * len;

          const grad = c.createLinearGradient(em.x, em.y, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
          grad.addColorStop(0, rgbaStr(col, 0.65));
          grad.addColorStop(0.7, rgbaStr(col, 0.12));
          grad.addColorStop(1, rgbaStr(col, 0));

          c.fillStyle = grad;
          c.beginPath();
          c.moveTo(em.x, em.y);
          c.lineTo(x1, y1);
          c.lineTo(x2, y2);
          c.closePath();
          c.fill();
        }
      });
      c.globalCompositeOperation = 'source-over';
    },

    constellation(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.76);
      const count = 34;
      const maxDist = Math.min(w, h) * 0.28;
      const nodes = [];

      for (let i = 0; i < count; i++) {
        nodes.push({
          x: w * (0.5 + 0.44 * Math.sin(t * (0.18 + (i % 5) * 0.04) + i * 1.91)),
          y: h * (0.5 + 0.44 * Math.cos(t * (0.16 + (i % 4) * 0.05) + i * 1.37)),
          c: colors[i % 6],
          r: 2.5 + (i % 4) * 1.2
        });
      }

      c.globalCompositeOperation = 'screen';
      for (let i = 0; i < count; i++) {
        for (let j = i + 1; j < count; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.45;
            c.strokeStyle = rgbaStr(nodes[i].c, alpha);
            c.lineWidth = 1.4;
            c.beginPath();
            c.moveTo(nodes[i].x, nodes[i].y);
            c.lineTo(nodes[j].x, nodes[j].y);
            c.stroke();
          }
        }
      }

      nodes.forEach(n => {
        const glow = c.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r * 5);
        glow.addColorStop(0, rgbaStr(n.c, 0.95));
        glow.addColorStop(1, rgbaStr(n.c, 0));
        c.fillStyle = glow;
        c.beginPath();
        c.arc(n.x, n.y, n.r * 5, 0, Math.PI * 2);
        c.fill();
      });
      c.globalCompositeOperation = 'source-over';
    },

    matrix(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.78);
      c.globalCompositeOperation = 'screen';
      const cols = Math.max(18, Math.round(w / 48));
      const colW = w / cols;

      for (let i = 0; i < cols; i++) {
        const col = colors[i % 6];
        const speed = 0.22 + (i % 5) * 0.065;
        const dropLen = h * (0.24 + (i % 4) * 0.08);
        const yHead = ((t * speed + (i * 0.37) % 1) % 1.35) * h - 40;
        const x = (i + 0.5) * colW;

        const grad = c.createLinearGradient(x, yHead - dropLen, x, yHead);
        grad.addColorStop(0, rgbaStr(col, 0));
        grad.addColorStop(0.75, rgbaStr(col, 0.48));
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.88)');

        c.strokeStyle = grad;
        c.lineWidth = Math.max(2, colW * 0.12);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x, yHead - dropLen);
        c.lineTo(x, yHead);
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    },

    checkers(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.58);
      const cols = w >= h ? 10 : 5;
      const rows = w >= h ? 6 : 10;
      const cellW = w / cols;
      const cellH = h / rows;
      const pad = Math.min(cellW, cellH) * 0.1;

      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const wave = 0.5 + 0.5 * Math.sin(t * 1.4 - (r + col) * 0.45);
          const colorIdx = (r + col) % 6;
          const rw = (cellW - pad * 2) * (0.58 + 0.42 * wave);
          const rh = (cellH - pad * 2) * (0.58 + 0.42 * wave);
          const x = col * cellW + (cellW - rw) * 0.5;
          const y = r * cellH + (cellH - rh) * 0.5;
          const radius = Math.min(rw, rh) * (0.12 + 0.36 * (1 - wave));

          drawRoundedRect(c, x, y, rw, rh, radius);
          c.fillStyle = rgbaStr(colors[colorIdx], 0.45 + wave * 0.5);
          c.fill();
        }
      }
    },

    spiral(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.72);
      c.globalCompositeOperation = 'screen';
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.hypot(w, h) * 0.46;
      const count = 90;
      const goldenAngle = 2.39996323;

      for (let i = 1; i <= count; i++) {
        const frac = i / count;
        const r = Math.sqrt(frac) * maxR;
        const ang = i * goldenAngle + t * 0.28;
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r;
        const orbR = Math.max(4, Math.min(w, h) * (0.012 + frac * 0.032) * (0.85 + 0.25 * Math.sin(t * 1.5 + i * 0.3)));
        const col = colors[i % 6];

        const grad = c.createRadialGradient(x, y, 0, x, y, orbR * 2);
        grad.addColorStop(0, rgbaStr(col, 0.85));
        grad.addColorStop(0.5, rgbaStr(col, 0.28));
        grad.addColorStop(1, rgbaStr(col, 0));

        c.fillStyle = grad;
        c.beginPath();
        c.arc(x, y, orbR * 2, 0, Math.PI * 2);
        c.fill();
      }
      c.globalCompositeOperation = 'source-over';
    },

    origami(c, w, h, t, colors) {
      fillBackdrop(c, w, h, 0.32);
      const cols = w >= h ? 6 : 4;
      const rows = w >= h ? 4 : 6;
      const cellW = w / cols;
      const cellH = h / rows;
      const pts = [];

      for (let r = 0; r <= rows; r++) {
        pts[r] = [];
        for (let col = 0; col <= cols; col++) {
          const edgeX = col === 0 || col === cols;
          const edgeY = r === 0 || r === rows;
          const dx = edgeX ? 0 : Math.sin(t * 0.8 + r * 1.7 + col * 2.1) * (cellW * 0.34);
          const dy = edgeY ? 0 : Math.cos(t * 0.72 + col * 1.9 + r * 1.3) * (cellH * 0.34);
          pts[r][col] = { x: col * cellW + dx, y: r * cellH + dy };
        }
      }

      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          const p00 = pts[r][col];
          const p10 = pts[r][col + 1];
          const p01 = pts[r + 1][col];
          const p11 = pts[r + 1][col + 1];

          const c1 = colors[(r * cols + col) % 6];
          const c2 = colors[(r * cols + col + 2) % 6];

          c.fillStyle = rgbaStr(c1, 0.78);
          c.beginPath();
          c.moveTo(p00.x, p00.y);
          c.lineTo(p10.x, p10.y);
          c.lineTo(p11.x, p11.y);
          c.closePath();
          c.fill();

          c.fillStyle = rgbaStr(c2, 0.78);
          c.beginPath();
          c.moveTo(p00.x, p00.y);
          c.lineTo(p11.x, p11.y);
          c.lineTo(p01.x, p01.y);
          c.closePath();
          c.fill();

          c.strokeStyle = 'rgba(255, 255, 255, 0.12)';
          c.lineWidth = 1.2;
          c.stroke();
        }
      }
    }
  };

  function renderScene(targetCtx, w, h, showSignature) {
    if (!state.displayColors.length) syncCanvasColors(1);
    const colors = state.displayColors;
    if (colors.length < 6) return;

    const t = state.tick;
    const style = artStyleSelect.value;

    targetCtx.save();
    targetCtx.imageSmoothingEnabled = true;
    targetCtx.imageSmoothingQuality = 'high';

    const baseGrad = targetCtx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, rgbaStr(colors[4], 1));
    baseGrad.addColorStop(0.5, rgbaStr(colors[1], 1));
    baseGrad.addColorStop(1, rgbaStr(colors[0], 1));
    targetCtx.fillStyle = baseGrad;
    targetCtx.fillRect(0, 0, w, h);

    const renderer = CANVAS_RENDERERS[style] || CANVAS_RENDERERS.mesh;
    renderer(targetCtx, w, h, t, colors);

    // Subtle soft vignette
    const maxDim = Math.max(w, h);
    const vignette = targetCtx.createRadialGradient(w / 2, h / 2, maxDim * 0.2, w / 2, h / 2, maxDim * 0.75);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    targetCtx.fillStyle = vignette;
    targetCtx.fillRect(0, 0, w, h);

    if (showSignature) {
      const sigScale = Math.max(0.7, Math.min(1.35, Math.min(w, h) / 900));
      const labelA = nameAInput.value.trim() || 'Palette A';
      const labelB = nameBInput.value.trim() || 'Palette B';
      const caption = `${labelA} × ${labelB}`;
      targetCtx.font = `500 ${Math.round(18 * sigScale)}px "Plus Jakarta Sans", Inter, sans-serif`;
      const textWidth = targetCtx.measureText(caption).width;
      const padX = Math.round(18 * sigScale);
      const pillW = textWidth + padX * 2;
      const pillH = Math.round(38 * sigScale);
      const px = w >= h ? Math.round(32 * sigScale) : Math.round((w - pillW) / 2);
      const py = h - pillH - Math.round((w >= h ? 28 : 54) * sigScale);

      drawRoundedRect(targetCtx, px, py, pillW, pillH, pillH / 2);
      targetCtx.fillStyle = 'rgba(8, 9, 13, 0.36)';
      targetCtx.fill();

      targetCtx.fillStyle = 'rgba(248, 250, 252, 0.9)';
      targetCtx.textBaseline = 'middle';
      targetCtx.fillText(caption, px + padX, py + pillH / 2 + 1);
    }

    targetCtx.restore();
  }

  function drawFrame() {
    renderScene(ctx, canvas.width, canvas.height, state.showWatermark);
    if (state.modalOpen) {
      renderScene(mobilePreviewCtx, mobilePreviewCanvas.width, mobilePreviewCanvas.height, state.modalWatermark);
    }
  }

  function animateArtwork(now) {
    const dt = state.lastFrameTime ? Math.min(0.05, (now - state.lastFrameTime) / 1000) : 0.016;
    state.lastFrameTime = now;

    if (state.isAnimating) {
      state.tick += dt * 0.75;
      syncCanvasColors(dt);
      drawFrame();
    }
    requestAnimationFrame(animateArtwork);
  }

  /* --------------------------------------------------
   * Event Bindings
   * -------------------------------------------------- */

  INPUT_IDS.forEach(id => {
    const colorInput = document.getElementById(id);
    const hexInput = document.getElementById(`hex-${id}`);

    colorInput.addEventListener('input', () => {
      clearPresetActive();
      updateBlend();
    });

    hexInput.addEventListener('input', () => {
      const normalized = normalizeHex(hexInput.value);
      if (normalized && normalized.length === 7 && /^#[0-9A-F]{6}$/.test(hexInput.value.trim().replace(/^([^#])/, '#$1').toUpperCase())) {
        colorInput.value = normalized;
        clearPresetActive();
        updateBlend();
      }
    });

    hexInput.addEventListener('blur', () => {
      const normalized = normalizeHex(hexInput.value);
      if (normalized) {
        colorInput.value = normalized;
        hexInput.value = normalized;
        clearPresetActive();
        updateBlend();
      } else {
        hexInput.value = colorInput.value.toUpperCase();
      }
    });

    hexInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') hexInput.blur();
    });
  });

  mixSlider.addEventListener('input', updateBlend);
  nameAInput.addEventListener('input', updateBlend);
  nameBInput.addEventListener('input', updateBlend);
  artStyleSelect.addEventListener('change', () => {
    if (!state.isAnimating) drawFrame();
  });

  ratioText.addEventListener('click', () => {
    mixSlider.value = '50';
    updateBlend();
  });

  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.blendMode = btn.dataset.mode;
      document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
      updateBlend();
    });
  });

  document.querySelectorAll('[data-fmt]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.displayFormat = btn.dataset.fmt;
      document.querySelectorAll('[data-fmt]').forEach(b => b.classList.toggle('active', b === btn));
      renderSwatches();
    });
  });

  document.querySelectorAll('[data-export]').forEach(tab => {
    tab.addEventListener('click', () => {
      state.exportFormat = tab.dataset.export;
      document.querySelectorAll('[data-export]').forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      renderTokensAndPreview();
    });
  });

  document.querySelectorAll('[data-preset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const preset = PRESETS[btn.dataset.preset];
      if (!preset) return;
      nameAInput.value = preset.nameA;
      nameBInput.value = preset.nameB;
      Object.entries(preset.colors).forEach(([k, val]) => {
        document.getElementById(k).value = val;
      });
      document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('active', b === btn));
      updateBlend();
    });
  });

  document.getElementById('shuffleABtn').addEventListener('click', () => {
    const triad = generateHarmoniousTriad(Math.random() * 360);
    ['a1', 'a2', 'a3'].forEach((id, i) => {
      document.getElementById(id).value = triad[i];
    });
    clearPresetActive();
    updateBlend();
  });

  document.getElementById('shuffleBBtn').addEventListener('click', () => {
    const triad = generateHarmoniousTriad(Math.random() * 360);
    ['b1', 'b2', 'b3'].forEach((id, i) => {
      document.getElementById(id).value = triad[i];
    });
    clearPresetActive();
    updateBlend();
  });

  document.getElementById('randomBtn').addEventListener('click', () => {
    const baseHue = Math.random() * 360;
    const triadA = generateHarmoniousTriad(baseHue);
    const triadB = generateHarmoniousTriad(baseHue + 135 + Math.random() * 90);
    ['a1', 'a2', 'a3'].forEach((id, i) => { document.getElementById(id).value = triadA[i]; });
    ['b1', 'b2', 'b3'].forEach((id, i) => { document.getElementById(id).value = triadB[i]; });
    clearPresetActive();
    updateBlend();
  });

  document.getElementById('swapBtn').addEventListener('click', () => {
    const tempName = nameAInput.value;
    nameAInput.value = nameBInput.value;
    nameBInput.value = tempName;

    [1, 2, 3].forEach(i => {
      const elA = document.getElementById(`a${i}`);
      const elB = document.getElementById(`b${i}`);
      const tmp = elA.value;
      elA.value = elB.value;
      elB.value = tmp;
    });
    clearPresetActive();
    updateBlend();
    showToast('Swapped Palette A & B');
  });

  document.getElementById('shareBtn').addEventListener('click', () => {
    copyToClipboard(window.location.href, 'Copied shareable blend link');
  });

  document.getElementById('copyAllSwatchesBtn').addEventListener('click', () => {
    const list = state.currentBlends.map(b => formatColorValue(b.hex)).join(', ');
    copyToClipboard(list, `Copied all 6 ${state.displayFormat.toUpperCase()} values`);
  });

  document.getElementById('copyCssBtn').addEventListener('click', () => {
    const labelMap = { css: 'CSS :root', tailwind: 'Tailwind config', json: 'JSON tokens', scss: 'SCSS variables' };
    copyToClipboard(cssCodeBlock.dataset.raw || cssCodeBlock.textContent, `Copied ${labelMap[state.exportFormat]}`);
  });

  document.getElementById('previewActionBtn').addEventListener('click', () => {
    const nextIdx = (artStyleSelect.selectedIndex + 1) % artStyleSelect.options.length;
    artStyleSelect.selectedIndex = nextIdx;
    if (!state.isAnimating) {
      syncCanvasColors(1);
      drawFrame();
    }
  });

  toggleAnimBtn.addEventListener('click', () => {
    state.isAnimating = !state.isAnimating;
    state.lastFrameTime = 0;
    pauseIcon.hidden = !state.isAnimating;
    playIcon.hidden = state.isAnimating;
    toggleAnimBtn.setAttribute('aria-label', state.isAnimating ? 'Pause animation' : 'Play animation');
  });

  toggleWatermarkBtn.addEventListener('click', () => {
    state.showWatermark = !state.showWatermark;
    toggleWatermarkBtn.classList.toggle('active', state.showWatermark);
    if (!state.isAnimating) {
      syncCanvasColors(1);
      drawFrame();
    }
  });

  document.getElementById('downloadArtBtn').addEventListener('click', () => {
    syncCanvasColors(1);
    drawFrame();
    const link = document.createElement('a');
    const safeA = (nameAInput.value.trim() || 'PaletteA').replace(/[^a-z0-9]/gi, '_');
    const safeB = (nameBInput.value.trim() || 'PaletteB').replace(/[^a-z0-9]/gi, '_');
    link.download = `ChromaSync-${safeA}x${safeB}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('Downloaded 1600×900 PNG wallpaper');
  });

  /* --------------------------------------------------
   * Mobile & Device Wallpaper Studio Window
   * -------------------------------------------------- */

  const DEVICE_PRESETS = {
    phones: [
      { label: 'iPhone 16 Pro Max', w: 1320, h: 2868, tag: 'iPhone', shell: 'iphone' },
      { label: 'iPhone 16 / Pro', w: 1179, h: 2556, tag: 'iPhone', shell: 'iphone' },
      { label: 'Galaxy S Ultra', w: 1440, h: 3120, tag: 'Galaxy', shell: 'punch' },
      { label: 'Pixel / Android FHD+', w: 1080, h: 2400, tag: 'Android', shell: 'punch' },
      { label: 'Foldable Cover (21:9)', w: 1080, h: 2520, tag: 'Foldable', shell: 'punch' },
      { label: 'Classic Mobile (9:16)', w: 1080, h: 1920, tag: 'Mobile', shell: 'classic' }
    ],
    tablets: [
      { label: 'iPad Pro 13"', w: 2064, h: 2752, tag: 'iPadPro', shell: 'ipad' },
      { label: 'iPad Air / 11"', w: 1668, h: 2388, tag: 'iPad', shell: 'ipad' },
      { label: 'Tablet Landscape', w: 2560, h: 1600, tag: 'Tablet', shell: 'ipad' },
      { label: 'Square Social (1:1)', w: 1440, h: 1440, tag: 'Square', shell: 'square' }
    ],
    desktop: [
      { label: 'MacBook Pro 16"', w: 3456, h: 2234, tag: 'MacBook', shell: 'laptop' },
      { label: 'Desktop FHD (16:9)', w: 1920, h: 1080, tag: 'Desktop', shell: 'monitor' },
      { label: 'Desktop 4K UHD', w: 3840, h: 2160, tag: 'Desktop4K', shell: 'monitor' },
      { label: 'Ultrawide (21:9)', w: 3440, h: 1440, tag: 'Ultrawide', shell: 'monitor' }
    ]
  };

  const SHELL_CLASSES = ['shell-iphone', 'shell-punch', 'shell-classic', 'shell-ipad', 'shell-laptop', 'shell-monitor', 'shell-square'];

  function inferShell(w, h) {
    const ratio = w / h;
    if (Math.abs(ratio - 1) < 0.08) return 'square';
    if (ratio < 0.65) return 'punch';
    if (ratio <= 1.15) return 'ipad';
    return 'monitor';
  }

  function formatAspectLabel(w, h) {
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
    const g = gcd(w, h);
    const rw = Math.round(w / g);
    const rh = Math.round(h / g);
    if (rw <= 21 && rh <= 21) return `${rw}:${rh}`;
    return w > h ? `${(w / h).toFixed(2)}:1` : `1:${(h / w).toFixed(2)}`;
  }

  function updateLockClock() {
    const now = new Date();
    const hours = String(now.getHours()).padStart(2, '0');
    const mins = String(now.getMinutes()).padStart(2, '0');
    lockTime.textContent = `${hours}:${mins}`;
    lockDate.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  }

  function updateDownloadLabel() {
    downloadMobileBtn.textContent = `Download ${state.exportWidth} × ${state.exportHeight} ${state.imageFormat.toUpperCase()}`;
  }

  function applyDeviceAspect(w, h, shell = state.exportShell, label = state.exportLabel) {
    const hasStand = shell === 'laptop' || shell === 'monitor';
    const maxW = 286;
    const maxH = hasStand ? 332 : 362;
    const aspect = w / h;
    let frameW;
    let frameH;

    if (maxW / aspect <= maxH) {
      frameW = maxW;
      frameH = Math.round(maxW / aspect);
    } else {
      frameH = maxH;
      frameW = Math.round(maxH * aspect);
    }

    devicePreviewFrame.style.width = `${frameW}px`;
    devicePreviewFrame.style.height = `${frameH}px`;

    deviceMockup.classList.remove(...SHELL_CLASSES);
    deviceMockup.classList.add(`shell-${shell}`);

    devicePreviewFrame.classList.remove('is-phone', 'is-tablet', 'is-desktop');
    if (w > h) {
      devicePreviewFrame.classList.add('is-desktop');
    } else if (aspect >= 0.68) {
      devicePreviewFrame.classList.add('is-tablet');
    } else {
      devicePreviewFrame.classList.add('is-phone');
    }

    deviceModelName.textContent = label;
    deviceModelRes.textContent = `${w} × ${h} · ${formatAspectLabel(w, h)}`;

    mobilePreviewCanvas.width = Math.max(320, Math.round(frameW * 2.4));
    mobilePreviewCanvas.height = Math.max(320, Math.round(frameH * 2.4));

    if (state.modalOpen) {
      syncCanvasColors(1);
      renderScene(mobilePreviewCtx, mobilePreviewCanvas.width, mobilePreviewCanvas.height, state.modalWatermark);
    }
  }

  function setTargetResolution(w, h, tag, label, shell) {
    state.exportWidth = w;
    state.exportHeight = h;
    state.exportTag = tag;
    state.exportLabel = label || `${w} × ${h}`;
    state.exportShell = shell || inferShell(w, h);
    customWInput.value = String(w);
    customHInput.value = String(h);
    applyDeviceAspect(w, h, state.exportShell, state.exportLabel);
    updateDownloadLabel();
  }

  function renderDevicePresets() {
    const isCustom = state.deviceCategory === 'custom';
    resGrid.hidden = isCustom;
    customResBox.hidden = !isCustom;
    if (isCustom) return;

    const list = DEVICE_PRESETS[state.deviceCategory] || DEVICE_PRESETS.phones;
    resGrid.innerHTML = '';

    list.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = item.w === state.exportWidth && item.h === state.exportHeight && item.label === state.exportLabel;
      btn.className = `res-btn${isSelected ? ' active' : ''}`;
      btn.innerHTML = `<strong>${item.label}</strong><span>${item.w} &times; ${item.h}</span>`;
      btn.addEventListener('click', () => {
        setTargetResolution(item.w, item.h, item.tag, item.label, item.shell);
        resGrid.querySelectorAll('.res-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
      resGrid.appendChild(btn);
    });
  }

  function openWallpaperModal() {
    updateLockClock();
    renderDevicePresets();
    applyDeviceAspect(state.exportWidth, state.exportHeight, state.exportShell, state.exportLabel);
    updateDownloadLabel();
    state.modalOpen = true;
    wallpaperModal.hidden = false;
    syncCanvasColors(1);
    renderScene(mobilePreviewCtx, mobilePreviewCanvas.width, mobilePreviewCanvas.height, state.modalWatermark);
  }

  function closeWallpaperModal() {
    state.modalOpen = false;
    wallpaperModal.hidden = true;
  }

  openMobileModalBtn.addEventListener('click', openWallpaperModal);
  closeModalBtn.addEventListener('click', closeWallpaperModal);
  wallpaperModal.addEventListener('click', e => {
    if (e.target === wallpaperModal) closeWallpaperModal();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.modalOpen) closeWallpaperModal();
  });

  document.querySelectorAll('[data-devcat]').forEach(tab => {
    tab.addEventListener('click', () => {
      state.deviceCategory = tab.dataset.devcat;
      document.querySelectorAll('[data-devcat]').forEach(t => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });

      if (state.deviceCategory !== 'custom') {
        const list = DEVICE_PRESETS[state.deviceCategory];
        const match = list.find(item => item.w === state.exportWidth && item.h === state.exportHeight);
        if (match) {
          setTargetResolution(match.w, match.h, match.tag, match.label, match.shell);
        } else if (list.length) {
          setTargetResolution(list[0].w, list[0].h, list[0].tag, list[0].label, list[0].shell);
        }
      } else {
        setTargetResolution(
          Math.max(320, Math.min(5120, parseInt(customWInput.value, 10) || state.exportWidth)),
          Math.max(320, Math.min(5120, parseInt(customHInput.value, 10) || state.exportHeight)),
          'Custom',
          'Custom Size'
        );
      }
      renderDevicePresets();
    });
  });

  function applyCustomDims() {
    const cw = Math.max(320, Math.min(5120, parseInt(customWInput.value, 10) || 1290));
    const ch = Math.max(320, Math.min(5120, parseInt(customHInput.value, 10) || 2796));
    setTargetResolution(cw, ch, 'Custom', 'Custom Size');
  }

  customWInput.addEventListener('change', applyCustomDims);
  customHInput.addEventListener('change', applyCustomDims);
  swapDimBtn.addEventListener('click', () => {
    const oldW = customWInput.value;
    customWInput.value = customHInput.value;
    customHInput.value = oldW;
    applyCustomDims();
  });

  lockPreviewToggle.addEventListener('change', () => {
    lockOverlay.classList.toggle('hidden', !lockPreviewToggle.checked);
  });

  modalWatermarkToggle.addEventListener('change', () => {
    state.modalWatermark = modalWatermarkToggle.checked;
    if (state.modalOpen && !state.isAnimating) {
      syncCanvasColors(1);
      renderScene(mobilePreviewCtx, mobilePreviewCanvas.width, mobilePreviewCanvas.height, state.modalWatermark);
    }
  });

  document.querySelectorAll('[data-imgfmt]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.imageFormat = btn.dataset.imgfmt;
      document.querySelectorAll('[data-imgfmt]').forEach(b => b.classList.toggle('active', b === btn));
      updateDownloadLabel();
    });
  });

  downloadMobileBtn.addEventListener('click', () => {
    if (state.deviceCategory === 'custom') applyCustomDims();
    const offscreen = document.createElement('canvas');
    offscreen.width = state.exportWidth;
    offscreen.height = state.exportHeight;
    const offCtx = offscreen.getContext('2d');

    syncCanvasColors(1);
    renderScene(offCtx, offscreen.width, offscreen.height, state.modalWatermark);

    const mime = state.imageFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
    const ext = state.imageFormat === 'jpeg' ? 'jpg' : 'png';
    const safeA = (nameAInput.value.trim() || 'PaletteA').replace(/[^a-z0-9]/gi, '_');
    const safeB = (nameBInput.value.trim() || 'PaletteB').replace(/[^a-z0-9]/gi, '_');

    const link = document.createElement('a');
    link.download = `ChromaSync-${state.exportTag}-${state.exportWidth}x${state.exportHeight}-${safeA}x${safeB}.${ext}`;
    link.href = offscreen.toDataURL(mime, 0.95);
    link.click();
    showToast(`Downloaded ${state.exportWidth}×${state.exportHeight} ${state.imageFormat.toUpperCase()}`);
  });

  // Boot
  loadFromUrlHash();
  updateBlend();
  syncCanvasColors(1);
  drawFrame();
  requestAnimationFrame(animateArtwork);
})();
