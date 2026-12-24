/* =========================================================
   Easy Personalization
   ========================================================= */
const CONFIG = {
  ownerName: 'Surjeet',
  // Ordered strictly: Dinner -> Coffee -> Night Walk
  activityOrder: ['Dinner', 'Coffee', 'Night Walk'],
  days: [
    'Sat, Dec 26',
    'Sun, Dec 27',
    'Tue, Dec 29',
    'You pick the day',
  ],
  dayIsoMap: {
    'Sat, Dec 26': '2026-12-26',
    'Sun, Dec 27': '2026-12-27',
    'Tue, Dec 29': '2026-12-29',
  },
  times: [
    '5:00 PM',
    '6:30 PM',
    '8:00 PM',
    'Flexible',
  ],
  nudgeMessages: [
    'Oops, too slow! Try tapping Yes instead ✨',
    'Nice try—the “No” button doesn’t want to be clicked!',
    'Come on… Dinner → Coffee → Night Walk sounds pretty sweet!',
    'Even the button knows you should say Yes 😉',
  ],
};

/* ---------- App State ---------- */
const state = {
  herName: '',
  partnerName: '',
  cardTheme: 'rose', // 'rose' | 'midnight' | 'burgundy'
  currentScreen: 'screen-name',
  history: [],
  activities: new Set(CONFIG.activityOrder), // Dinner, Coffee, Night Walk all on by default
  day: CONFIG.days[0],
  dayIso: '2026-12-26',
  time: '6:30 PM',
  note: '',
  nudgeCount: 0,
  snowMode: 'soft', // 'soft' | 'heavy' | 'off'
  musicPlaying: false,
};

const SCREEN_META = {
  'screen-name': { step: 1, total: 6, label: 'Page 1 of 6' },
  'screen-welcome': { step: 2, total: 6, label: 'Page 2 of 6' },
  'screen-plan-preview': { step: 3, total: 6, label: 'Page 3 of 6' },
  'screen-ask': { step: 4, total: 6, label: 'Page 4 of 6' },
  'screen-choose': { step: 5, total: 6, label: 'Page 5 of 6' },
  'screen-card-builder': { step: 6, total: 6, label: 'Page 6 of 6' },
  'screen-done': { step: 6, total: 6, label: 'All Done ✨' },
  'screen-later': { step: 4, total: 6, label: 'Thank You' },
};

const $ = (sel, parent = document) => parent.querySelector(sel);
const $$ = (sel, parent = document) => Array.from(parent.querySelectorAll(sel));

let toastTimer = null;
function showToast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 3000);
}

const SCREEN_BG = {
  'screen-name': { photo: 'street', wash: '' },
  'screen-welcome': { photo: 'street', wash: '' },
  'screen-plan-preview': { photo: 'dinner', wash: 'is-warm' },
  'screen-ask': { photo: 'walk', wash: 'is-golden' },
  'screen-choose': { photo: 'coffee', wash: 'is-warm' },
  'screen-card-builder': { photo: 'walk', wash: 'is-golden' },
  'screen-done': { photo: 'street', wash: 'is-golden' },
  'screen-later': { photo: 'coffee', wash: '' },
};

const BG_SCROLL_CYCLE = [
  { photo: 'dinner', wash: 'is-warm' },
  { photo: 'coffee', wash: 'is-warm' },
  { photo: 'walk', wash: 'is-golden' },
];

function setBackground(photoKey, washClass = '') {
  $$('.bg-photo').forEach((img) => {
    img.classList.toggle('is-active', img.dataset.bg === photoKey);
  });
  const wash = $('#bgWash');
  if (wash) {
    wash.classList.remove('is-warm', 'is-golden');
    if (washClass) wash.classList.add(washClass);
  }
}

function initScrollBackground() {
  const backdrop = $('#bgBackdrop');
  if (!backdrop) return;
  let ticking = false;

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const scrollY = window.scrollY;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      // Gentle vertical parallax drift on the active background image
      const py = Math.min(28, scrollY * 0.06);
      backdrop.style.setProperty('--bg-py', `${-py.toFixed(1)}px`);

      // When a page is taller than the viewport and the user scrolls, crossfade backgrounds smoothly
      if (maxScroll > 120) {
        const progress = scrollY / maxScroll;
        if (state.currentScreen === 'screen-plan-preview' || state.currentScreen === 'screen-choose') {
          const idx = progress < 0.33 ? 0 : progress < 0.68 ? 1 : 2;
          const pick = BG_SCROLL_CYCLE[idx];
          setBackground(pick.photo, pick.wash);
        } else if (progress > 0.45) {
          setBackground('walk', 'is-golden');
        } else {
          const base = SCREEN_BG[state.currentScreen] || { photo: 'street', wash: '' };
          setBackground(base.photo, base.wash);
        }
      }
      ticking = false;
    });
  }, { passive: true });
}

/* ---------- Screen Navigation (One Simple Page at a Time) ---------- */
function goToScreen(targetId, pushHistory = true) {
  if (pushHistory && state.currentScreen !== targetId) {
    state.history.push(state.currentScreen);
  }
  state.currentScreen = targetId;

  $$('.screen').forEach((sec) => {
    const isMatch = sec.id === targetId;
    sec.hidden = !isMatch;
    sec.classList.toggle('is-active', isMatch);
  });

  // Update top back button & step indicator
  const backBtn = $('#topBackBtn');
  if (backBtn) backBtn.hidden = state.history.length === 0;

  const meta = SCREEN_META[targetId] || { step: 1, total: 6, label: 'Page 1 of 6' };
  const stepLabel = $('#stepLabel');
  if (stepLabel) stepLabel.textContent = meta.label;

  $$('.sdot').forEach((dot, idx) => {
    dot.classList.toggle('is-active', idx + 1 === meta.step);
    dot.classList.toggle('is-done', idx + 1 < meta.step);
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });

  // Crossfade background photo & romantic color wash for this page
  const bg = SCREEN_BG[targetId] || { photo: 'street', wash: '' };
  setBackground(bg.photo, bg.wash);

  // Reset runaway No button whenever navigating away from Page 4
  const noBtnReset = $('#noBtn');
  if (noBtnReset && targetId !== 'screen-ask') {
    noBtnReset.classList.remove('is-runaway');
    noBtnReset.style.transform = '';
  }

  // Keep continuous firecrackers going while on the final completed screen
  if (typeof skyCanvas !== 'undefined') {
    if (targetId === 'screen-done') {
      skyCanvas.startContinuousFireworks();
    } else {
      skyCanvas.stopContinuousFireworks();
    }
  }
}

/* ---------- Personalize Every Page with Her Name ---------- */
function safeEscape(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function applyHerName(rawName) {
  const clean = rawName.trim().replace(/\s+/g, ' ');
  state.herName = clean;
  const safe = safeEscape(clean);

  document.title = `A Christmas Surprise for ${clean} ✨`;

  $('#welcomeEyebrow').textContent = `A little Christmas surprise for ${clean}`;
  $('#welcomeTitle').innerHTML = `Hi ${safe}! I made this little page<br /><em>just for you</em>.`;
  $('#welcomeCopy').textContent = `There are only a few short pages here, ${clean}, and I wrote something sweet that I wanted to ask you this Christmas.`;

  $('#previewEyebrow').textContent = `Just for you, ${clean}`;
  $('#noteTitle').innerHTML = `I kept dreaming about one <em>perfect</em> evening with you, ${safe}`;

  $('#askEyebrow').textContent = `One sweet question for ${clean}`;
  $('#askTitle').innerHTML = `${safe}, will you go on a <em>Christmas date</em> with me?`;

  $('#yayBadge').textContent = `Yay, ${clean}! You said Yes! 🎆`;
  $('#chooseTitle').innerHTML = `Pick what you want &amp; choose our <em>date</em>, ${safe}`;

  $('#doneEyebrow').textContent = `Thank you so much, ${clean}`;
  $('#doneTitle').innerHTML = `You just made my <em>whole Christmas</em>, ${safe}!`;
  $('#laterTitle').textContent = `Thank you for reading this, ${clean}!`;
}

/* ---------- Format Helpers ---------- */
function getOrderedActivities() {
  return CONFIG.activityOrder.filter((item) => state.activities.has(item));
}

function formatReadableDate(isoValue) {
  if (!isoValue) return '';
  const parts = isoValue.split('-').map(Number);
  if (parts.length !== 3) return isoValue;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function getDateTimeLabel() {
  if (!state.time || state.time === 'Flexible') return state.day;
  return `${state.day} · ${state.time}`;
}

function getCountdownLabel() {
  if (!state.dayIso) return '';
  const parts = state.dayIso.split('-').map(Number);
  if (parts.length !== 3) return '';
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'Our date is today! ✨';
  if (diffDays === 1) return 'Tomorrow is our date! ✨';
  if (diffDays > 1) return `${diffDays} days until our date ✨`;
  return '';
}

function buildReplyText() {
  const ordered = getOrderedActivities();
  const planText = ordered.join(' → ');
  const toLine = state.partnerName ? `Hi ${state.partnerName}! ` : '';
  const nameLine = state.herName ? `\nFrom: ${state.herName}` : '';
  const noteLine = state.note ? `\nMessage: ${state.note}` : '';
  return `${toLine}YES! I would love to go on a Christmas date with you! ✨\n\nPlan: ${planText}\nWhen: ${getDateTimeLabel()}${noteLine}${nameLine}`;
}

function updateLiveCardPreview() {
  const card = $('#liveCard');
  if (card) {
    card.classList.remove('theme-rose', 'theme-midnight', 'theme-burgundy');
    card.classList.add(`theme-${state.cardTheme}`);
  }
  const toEl = $('#lcTo');
  if (toEl) toEl.textContent = state.partnerName ? `To: ${state.partnerName} ✨` : 'For You ✨';
  const planEl = $('#lcPlan');
  if (planEl) planEl.textContent = getOrderedActivities().join(' → ');
  const dateEl = $('#lcDate');
  if (dateEl) dateEl.textContent = getDateTimeLabel();
  const msgEl = $('#lcMessage');
  if (msgEl) {
    msgEl.textContent = state.note
      ? `“${state.note}”`
      : '“Can’t wait to spend Christmas with you!”';
  }
  const fromEl = $('#lcFrom');
  if (fromEl) fromEl.textContent = state.herName ? `— ${state.herName} ✨` : '— Warmly ✨';

  const waBtn = $('#builderWaBtn');
  if (waBtn && waBtn.tagName === 'A') {
    waBtn.href = '#';
  }
}

/* ---------- Day Chips & Custom Calendar ---------- */
function renderDayChips() {
  const wrap = $('#dayChips');
  if (!wrap) return;
  wrap.innerHTML = '';

  CONFIG.days.forEach((label) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (state.day === label ? ' is-active' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(state.day === label));
    btn.textContent = label;
    btn.addEventListener('click', () => {
      state.day = label;
      state.dayIso = CONFIG.dayIsoMap[label] || '';
      const custom = $('#customDateInput');
      if (custom) custom.value = '';
      syncDayChips();
    });
    wrap.appendChild(btn);
  });
}

function syncDayChips() {
  $$('#dayChips .chip').forEach((c) => {
    const active = c.textContent === state.day;
    c.classList.toggle('is-active', active);
    c.setAttribute('aria-checked', String(active));
  });
}

function renderTimeChips() {
  const wrap = $('#timeChips');
  if (!wrap) return;
  wrap.innerHTML = '';

  CONFIG.times.forEach((label) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (state.time === label ? ' is-active' : '');
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(state.time === label));
    btn.textContent = label;
    btn.addEventListener('click', () => {
      state.time = label;
      $$('#timeChips .chip').forEach((c) => {
        const active = c.textContent === state.time;
        c.classList.toggle('is-active', active);
        c.setAttribute('aria-checked', String(active));
      });
    });
    wrap.appendChild(btn);
  });
}

/* ---------- Max Smooth Festive Canvas: Snow, Twinkling Stars, Firecrackers & Shooting Comets ---------- */
const skyCanvas = (() => {
  const canvas = $('#snowCanvas');
  if (!canvas) return { burstSparkles: () => {}, burstHearts: () => {}, launchFireworks: () => {}, fireCupidArrow: () => {}, confettiShower: () => {}, triggerCelebrateClick: () => '', celebrateYes: () => {}, startContinuousFireworks: () => {}, stopContinuousFireworks: () => {}, setMode: () => {} };
  const ctx = canvas.getContext('2d');

  let w = 0;
  let h = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  let flakes = [];
  let ambientOrbs = [];
  let comets = [];
  let nextCometAt = performance.now() + 2600;
  let bursts = [];
  let rockets = [];
  let arrows = [];
  let drift = 0;
  let targetDrift = 0;
  let mode = 'soft';
  let lastTime = performance.now();
  const MAX_BURSTS = 220;

  // Pre-rendered offscreen bokeh sprites (zero per-frame gradient allocation!)
  function makeGlowSprite(rgb, innerStop = 0.45) {
    const s = 40;
    const sc = document.createElement('canvas');
    sc.width = s;
    sc.height = s;
    const gctx = sc.getContext('2d');
    const grad = gctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `rgba(${rgb}, 1)`);
    grad.addColorStop(innerStop, `rgba(${rgb}, 0.55)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, s, s);
    return sc;
  }
  const whiteFlakeSprite = makeGlowSprite('255, 248, 246');
  const warmFlakeSprite = makeGlowSprite('255, 224, 188');
  const goldOrbSprite = makeGlowSprite('255, 228, 152', 0.35);
  const roseOrbSprite = makeGlowSprite('255, 168, 204', 0.35);

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildFlakes();
  }

  function makeFlake(randY = true) {
    const layer = Math.random();
    const size = layer < 0.55 ? 1 + Math.random() * 1.4 : layer < 0.88 ? 2.2 + Math.random() * 1.9 : 3.8 + Math.random() * 2.2;
    return {
      x: Math.random() * w,
      y: randY ? Math.random() * h : -14,
      size,
      vy: (layer < 0.55 ? 0.35 : layer < 0.88 ? 0.72 : 1.15) * (mode === 'heavy' ? 1.45 : 1) + Math.random() * 0.4,
      amp: 0.28 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      ps: 0.008 + Math.random() * 0.015,
      alpha: layer < 0.55 ? 0.28 + Math.random() * 0.24 : layer < 0.88 ? 0.46 + Math.random() * 0.3 : 0.64 + Math.random() * 0.26,
      warm: Math.random() > 0.82,
      petal: layer > 0.88 && Math.random() > 0.52,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.035,
    };
  }

  function makeAmbientOrb(randY = true) {
    return {
      x: Math.random() * w,
      y: randY ? Math.random() * h : h + 22,
      size: 16 + Math.random() * 22,
      vy: -0.22 - Math.random() * 0.32,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.18,
      warm: Math.random() > 0.4,
      twinkle: Math.random() > 0.55,
    };
  }

  function rebuildFlakes() {
    const target = mode === 'off' ? 0 : Math.round((mode === 'heavy' ? 115 : 68) * Math.min(1.4, Math.max(0.7, (w * h) / (1280 * 720))));
    while (flakes.length < target) flakes.push(makeFlake(true));
    if (flakes.length > target) flakes.length = target;
    if (ambientOrbs.length === 0) {
      for (let i = 0; i < 16; i++) ambientOrbs.push(makeAmbientOrb(true));
    }
  }

  function drawStar(x, y, r, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const b = a + Math.PI / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(b) * r * 0.28, Math.sin(b) * r * 0.28);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawRibbon(x, y, size, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.fillRect(-size * 0.6, -size * 0.22, size * 1.2, size * 0.44);
    ctx.restore();
  }

  function pushBurst(p) {
    if (bursts.length >= MAX_BURSTS) {
      bursts.shift();
    }
    bursts.push(p);
  }

  function burstHearts(cx = w / 2, cy = h / 2, count = 24) {
    // Sparkler star burst (replaces all heart bursts!)
    const colors = ['#ffe7b3', '#ffadc8', '#fff8ee', '#f7d9aa', '#ffcb9e'];
    const n = Math.min(count, 36);
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.2;
      const speed = 1.6 + Math.random() * 5.2;
      pushBurst({
        x: cx,
        y: cy,
        px: cx,
        py: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.9,
        gravity: 0.045,
        drag: 0.972,
        size: 4 + Math.random() * 5.5,
        rot: Math.random() * Math.PI,
        rotV: (Math.random() - 0.5) * 0.08,
        alpha: 1,
        decay: 0.014 + Math.random() * 0.01,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: 'star',
        streak: true,
        twinkle: Math.random() > 0.5,
      });
    }
  }

  function explodeFirework(x, y, colorScheme, style = 'peony') {
    const count = style === 'ring' ? 28 : style === 'willow' ? 26 : 30;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (style === 'ring' ? 0 : (Math.random() - 0.5) * 0.14);
      const speed = style === 'ring' ? 4.1 : style === 'willow' ? 2.4 + Math.random() * 2.2 : 1.9 + Math.random() * 4.4;
      pushBurst({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: style === 'willow' ? 0.075 : 0.048,
        drag: style === 'willow' ? 0.98 : 0.968,
        size: style === 'willow' ? 4.2 + Math.random() * 2.5 : 3.8 + Math.random() * 3.8,
        rot: Math.random() * Math.PI,
        rotV: (Math.random() - 0.5) * 0.06,
        alpha: 1,
        decay: style === 'willow' ? 0.009 + Math.random() * 0.006 : 0.013 + Math.random() * 0.009,
        color: colorScheme[i % colorScheme.length],
        shape: style === 'willow' ? 'spark' : 'star',
        streak: true,
        twinkle: Math.random() > 0.45,
      });
    }
    // Bright flash core
    pushBurst({
      x,
      y,
      px: x,
      py: y,
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 1,
      size: 28,
      rot: 0,
      rotV: 0,
      alpha: 0.92,
      decay: 0.065,
      color: '#fff8ee',
      shape: 'flash',
    });
  }

  function launchRocket(targetX, targetY) {
    const schemes = [
      ['#ff9eb5', '#ffd6e0', '#fff4e6', '#f7d9aa'],
      ['#ffe5a8', '#f7c978', '#fff8ee', '#ffadc2'],
      ['#f5829f', '#ffbed0', '#ffecc9', '#ffffff'],
    ];
    const vyBase = Math.max(8.5, Math.min(13.5, h * 0.0155));
    rockets.push({
      x: targetX + (Math.random() - 0.5) * Math.min(90, w * 0.14),
      y: h + 16,
      targetX,
      targetY,
      vx: 0,
      vy: -(vyBase + Math.random() * 2.8),
      trail: [],
      scheme: schemes[Math.floor(Math.random() * schemes.length)],
    });
  }

  function launchFireworks(waves = 5) {
    for (let i = 0; i < waves; i++) {
      setTimeout(() => {
        const tx = w * (0.16 + Math.random() * 0.68);
        const ty = h * (0.16 + Math.random() * 0.34);
        launchRocket(tx, ty);
      }, i * 380);
    }
  }

  function fireCupidArrow(fromLeft = true) {
    const scale = Math.min(1, Math.max(0.66, w / 900));
    const startX = fromLeft ? -110 * scale : w + 110 * scale;
    const startY = h * (fromLeft ? 0.68 : 0.62);
    const endX = w * 0.5;
    const endY = h * 0.42;
    const dx = endX - startX;
    const dy = endY - startY;
    const dist = Math.hypot(dx, dy);
    const speed = Math.max(11, 17.5 * scale);
    arrows.push({
      x: startX,
      y: startY,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      angle: Math.atan2(dy, dx),
      scale,
      targetX: endX,
      targetY: endY,
      remaining: dist,
      trail: [],
      hit: false,
      fadeTimer: 0,
    });
  }

  function drawCupidArrow(a, alpha = 1) {
    const s = a.scale || 1;
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);
    ctx.scale(s, s);
    ctx.lineCap = 'round';

    // Lightweight soft outer halo (replaces slow CPU shadowBlur!)
    ctx.globalAlpha = Math.max(0, alpha * 0.28);
    ctx.strokeStyle = '#ffe4a8';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();

    // Crisp glowing shaft
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.strokeStyle = '#ffeed0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-64, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();

    // Feathered fletching at back
    ctx.strokeStyle = '#ff9eb5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-56, 0);
    ctx.lineTo(-70, -11);
    ctx.moveTo(-50, 0);
    ctx.lineTo(-64, -10);
    ctx.moveTo(-56, 0);
    ctx.lineTo(-70, 11);
    ctx.moveTo(-50, 0);
    ctx.lineTo(-64, 10);
    ctx.stroke();

    // Diamond-tipped golden comet arrow (no heart tip!)
    ctx.translate(34, 0);
    ctx.globalAlpha = Math.max(0, alpha * 0.35);
    ctx.fillStyle = '#ffe29f';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = '#fff4d4';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(0, -9);
    ctx.lineTo(-6, 0);
    ctx.lineTo(0, 9);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  let fireworkLoopTimer = null;
  let yesBurstTimer = null;
  let yesStopTimer = null;

  function confettiShower(count = 32) {
    const colors = ['#ffe599', '#ffadc8', '#f7d9aa', '#fff4e6', '#ffd18a', '#e8c4ff'];
    const n = Math.min(count, 38);
    for (let i = 0; i < n; i++) {
      pushBurst({
        x: w * (0.06 + Math.random() * 0.88),
        y: -14 - Math.random() * 44,
        vx: (Math.random() - 0.5) * 2.5,
        vy: 1.9 + Math.random() * 2.9,
        gravity: 0.042,
        drag: 0.99,
        size: 7 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        rotV: (Math.random() - 0.5) * 0.1,
        alpha: 0.95,
        decay: 0.0065 + Math.random() * 0.004,
        color: colors[Math.floor(Math.random() * colors.length)],
        shape: Math.random() > 0.45 ? 'ribbon' : 'star',
      });
    }
  }

  let celebrateLoopTimer = null;
  let celebrateLevel = 0;

  function stopCelebrateLoop() {
    if (celebrateLoopTimer) {
      clearInterval(celebrateLoopTimer);
      celebrateLoopTimer = null;
    }
    celebrateLevel = 0;
  }

  function triggerCelebrateClick() {
    celebrateLevel = Math.min(3, celebrateLevel + 1);

    // Immediate lively firecracker volley on every click
    const styles = ['peony', 'ring', 'willow'];
    launchRocket(w * (0.2 + Math.random() * 0.24), h * (0.16 + Math.random() * 0.16));
    setTimeout(() => launchRocket(w * (0.56 + Math.random() * 0.24), h * (0.18 + Math.random() * 0.16)), 220);
    if (celebrateLevel >= 2) {
      fireCupidArrow(Math.random() > 0.5);
    }
    if (celebrateLevel >= 3) {
      confettiShower(24);
    }

    // Restart continuous firecracker loop at the current festive intensity
    if (celebrateLoopTimer) clearInterval(celebrateLoopTimer);
    const intervalMs = celebrateLevel === 1 ? 1300 : celebrateLevel === 2 ? 950 : 720;
    celebrateLoopTimer = setInterval(() => {
      const tx = w * (0.16 + Math.random() * 0.68);
      const ty = h * (0.14 + Math.random() * 0.3);
      launchRocket(tx, ty);
      if (celebrateLevel >= 2 && Math.random() > 0.45) {
        setTimeout(() => launchRocket(w * (0.16 + Math.random() * 0.68), h * (0.16 + Math.random() * 0.26)), 240);
      }
      if (celebrateLevel >= 3 && Math.random() > 0.62) {
        fireCupidArrow(Math.random() > 0.5);
      }
      if (Math.random() > 0.72) {
        explodeFirework(w * (0.22 + Math.random() * 0.56), h * (0.2 + Math.random() * 0.2), ['#ffe5a8', '#ffadc8', '#fff8ee'], styles[Math.floor(Math.random() * styles.length)]);
      }
    }, intervalMs);

    return celebrateLevel === 1
      ? 'Firecrackers non-stop! 🎆 (tap again for more!)'
      : celebrateLevel === 2
      ? 'Festival Mode ON! 🌠 (tap again for MAX!)'
      : 'MAX Celebration Mode! 🌟✨';
  }

  function celebrateYes(durationMs = 7000) {
    if (yesBurstTimer) {
      clearInterval(yesBurstTimer);
      yesBurstTimer = null;
    }
    if (yesStopTimer) {
      clearTimeout(yesStopTimer);
      yesStopTimer = null;
    }

    // Gentle, smooth opening celebration
    burstHearts(w * 0.5, h * 0.45, 26);
    fireCupidArrow(true);
    launchFireworks(2);

    // Calm rhythmic single firework every 1.65s for 7 seconds (smooth & not overwhelming)
    yesBurstTimer = setInterval(() => {
      const tx = w * (0.18 + Math.random() * 0.64);
      const ty = h * (0.16 + Math.random() * 0.30);
      launchRocket(tx, ty);
      if (Math.random() > 0.72) {
        fireCupidArrow(Math.random() > 0.5);
      }
    }, 1650);

    yesStopTimer = setTimeout(() => {
      clearInterval(yesBurstTimer);
      yesBurstTimer = null;
      yesStopTimer = null;
    }, durationMs);
  }

  function startContinuousFireworks() {
    if (fireworkLoopTimer) return;
    fireCupidArrow(true);
    launchRocket(w * 0.35, h * 0.24);
    setTimeout(() => launchRocket(w * 0.68, h * 0.28), 650);
    fireworkLoopTimer = setInterval(() => {
      const tx = w * (0.18 + Math.random() * 0.64);
      const ty = h * (0.16 + Math.random() * 0.32);
      launchRocket(tx, ty);
    }, 2600);
  }

  function stopContinuousFireworks() {
    if (fireworkLoopTimer) {
      clearInterval(fireworkLoopTimer);
      fireworkLoopTimer = null;
    }
    stopCelebrateLoop();
  }

  // Iconic Makoto Shinkai anime shooting comet across twilight sky
  function spawnSkyComet() {
    const startX = w * (0.1 + Math.random() * 0.45);
    const startY = -24;
    const speed = 7.2 + Math.random() * 2.8;
    const angle = Math.PI * (0.18 + Math.random() * 0.08);
    comets.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: 120 + Math.random() * 70,
      alpha: 0.92,
      life: 0,
      maxLife: 110 + Math.random() * 40,
      hue: Math.random() > 0.45 ? 'cyan' : 'sakura',
    });
  }

  function loop(now = performance.now()) {
    // Delta-time normalized to 60fps for silky-even speed on 60Hz, 90Hz & 120Hz screens
    const dt = Math.min(2.2, Math.max(0.25, (now - lastTime) / 16.667));
    lastTime = now;

    ctx.clearRect(0, 0, w, h);
    drift += (targetDrift - drift) * (1 - Math.pow(0.96, dt));

    // Periodic anime sky comets
    if (now >= nextCometAt) {
      spawnSkyComet();
      nextCometAt = now + 5200 + Math.random() * 4200;
    }
    for (let i = comets.length - 1; i >= 0; i--) {
      const cm = comets[i];
      cm.x += cm.vx * dt;
      cm.y += cm.vy * dt;
      cm.life += dt;
      const fade = Math.max(0, 1 - cm.life / cm.maxLife);
      const ang = Math.atan2(cm.vy, cm.vx);
      const tailX = cm.x - Math.cos(ang) * cm.len;
      const tailY = cm.y - Math.sin(ang) * cm.len;

      const cg = ctx.createLinearGradient(cm.x, cm.y, tailX, tailY);
      if (cm.hue === 'cyan') {
        cg.addColorStop(0, `rgba(255, 255, 255, ${0.95 * fade})`);
        cg.addColorStop(0.25, `rgba(168, 224, 255, ${0.72 * fade})`);
        cg.addColorStop(0.65, `rgba(255, 180, 214, ${0.28 * fade})`);
        cg.addColorStop(1, 'rgba(255, 180, 214, 0)');
      } else {
        cg.addColorStop(0, `rgba(255, 252, 236, ${0.95 * fade})`);
        cg.addColorStop(0.3, `rgba(255, 198, 218, ${0.68 * fade})`);
        cg.addColorStop(0.7, `rgba(255, 220, 152, ${0.24 * fade})`);
        cg.addColorStop(1, 'rgba(255, 220, 152, 0)');
      }

      ctx.strokeStyle = cg;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cm.x, cm.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.9;
      ctx.drawImage(whiteFlakeSprite, cm.x - 10, cm.y - 10, 20, 20);
      ctx.globalAlpha = 1;

      if (cm.life >= cm.maxLife || cm.x > w + 180 || cm.y > h + 180) {
        comets.splice(i, 1);
      }
    }

    for (let i = 0; i < ambientOrbs.length; i++) {
      const ao = ambientOrbs[i];
      ao.phase += 0.012 * dt;
      ao.y += ao.vy * dt;
      ao.x += Math.sin(ao.phase) * 0.32 * dt;
      if (ao.y < -30) ambientOrbs[i] = makeAmbientOrb(false);
      const pulse = ao.twinkle ? (0.7 + 0.3 * Math.sin(ao.phase * 2.5)) : 1;
      ctx.globalAlpha = ao.alpha * pulse;
      ctx.drawImage(ao.warm ? goldOrbSprite : roseOrbSprite, ao.x - ao.size / 2, ao.y - ao.size / 2, ao.size, ao.size);
    }
    ctx.globalAlpha = 1;

    // Fast sprite-based falling snow (zero per-frame gradient allocation!)
    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.phase += f.ps * dt;
      f.x += (Math.sin(f.phase) * f.amp + drift * f.size * 0.22) * dt;
      f.y += f.vy * dt;
      if (f.y > h + 16) {
        flakes[i] = makeFlake(false);
        continue;
      }
      if (f.x > w + 18) f.x = -14;
      if (f.x < -18) f.x = w + 14;

      if (f.petal) {
        f.rot += f.rotSpeed * dt;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(0.55 + 0.45 * Math.abs(Math.cos(f.rot)), 1);
        ctx.globalAlpha = f.alpha * 0.9;
        ctx.fillStyle = f.warm ? '#ffdbe6' : '#f2f7ff';
        ctx.beginPath();
        ctx.ellipse(0, 0, f.size * 1.15, f.size * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (f.size > 3.0) {
        const d = f.size * 2.4;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(f.warm ? warmFlakeSprite : whiteFlakeSprite, f.x - d / 2, f.y - d / 2, d, d);
      } else {
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.warm ? '#ffe0bc' : '#fff8f6';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Launching firework rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 10) r.trail.shift();

      const dx = r.targetX - r.x;
      r.vx = dx * 0.04;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 0.09 * dt;

      if (r.trail.length > 1) {
        ctx.strokeStyle = '#ffe5b4';
        ctx.lineCap = 'round';
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.72;
        ctx.beginPath();
        ctx.moveTo(r.trail[0].x, r.trail[0].y);
        for (let j = 1; j < r.trail.length; j++) {
          ctx.lineTo(r.trail[j].x, r.trail[j].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      if (r.y <= r.targetY || r.vy >= -0.8) {
        const styles = ['peony', 'ring', 'willow'];
        explodeFirework(r.x, r.y, r.scheme, styles[Math.floor(Math.random() * styles.length)]);
        rockets.splice(i, 1);
      }
    }

    // Cupid arrows flying into the heart!
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      if (!a.hit) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.remaining -= Math.hypot(a.vx, a.vy) * dt;
        a.trail.push({ x: a.x, y: a.y });
        if (a.trail.length > 14) a.trail.shift();

        if (Math.random() > 0.45) {
          pushBurst({
            x: a.x - Math.cos(a.angle) * 28,
            y: a.y - Math.sin(a.angle) * 28,
            vx: (Math.random() - 0.5) * 1.4,
            vy: (Math.random() - 0.5) * 1.4,
            gravity: 0.02,
            drag: 0.96,
            size: 3 + Math.random() * 3.8,
            rot: 0,
            rotV: 0,
            alpha: 0.92,
            decay: 0.028,
            color: Math.random() > 0.45 ? '#ffe7b3' : '#ff9eb5',
            shape: 'star',
          });
        }

        if (a.trail.length > 1) {
          ctx.strokeStyle = '#ffe1a8';
          ctx.lineCap = 'round';
          ctx.lineWidth = 5;
          ctx.globalAlpha = 0.42;
          ctx.beginPath();
          ctx.moveTo(a.trail[0].x, a.trail[0].y);
          for (let j = 1; j < a.trail.length; j++) {
            ctx.lineTo(a.trail[j].x, a.trail[j].y);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        drawCupidArrow(a, 1);

        if (a.remaining <= 0) {
          a.hit = true;
          burstHearts(a.targetX, a.targetY, 30);
          explodeFirework(a.targetX, a.targetY, ['#ff85a7', '#ffd6e0', '#ffe6a7', '#ffffff'], 'ring');
        }
      } else {
        a.fadeTimer += dt;
        const alpha = 1 - a.fadeTimer / 28;
        if (alpha <= 0) {
          arrows.splice(i, 1);
          continue;
        }
        drawCupidArrow(a, alpha);
      }
    }

    // Fast burst particles with single-segment streak line (no nested save/restore!)
    for (let i = bursts.length - 1; i >= 0; i--) {
      const p = bursts[i];
      p.px = p.x;
      p.py = p.y;
      const dragPow = Math.pow(p.drag, dt);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.rotV * dt;
      p.alpha -= p.decay * dt;
      if (p.alpha <= 0) {
        bursts.splice(i, 1);
        continue;
      }

      if (p.shape === 'flash') {
        const r = p.size * (1.8 - p.alpha);
        ctx.globalAlpha = p.alpha * 0.55;
        ctx.drawImage(warmFlakeSprite, p.x - r, p.y - r, r * 2, r * 2);
        continue;
      }

      const drawAlpha = p.twinkle ? p.alpha * (0.65 + 0.35 * Math.sin(now * 0.02 + p.x)) : p.alpha;
      if (p.streak) {
        ctx.globalAlpha = drawAlpha * 0.68;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.6, p.size * 0.48);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      if (p.shape === 'ribbon') {
        drawRibbon(p.x, p.y, p.size, p.color, drawAlpha, p.rot);
      } else if (p.shape === 'spark') {
        ctx.globalAlpha = drawAlpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawStar(p.x, p.y, p.size * 0.72, p.color, drawAlpha, p.rot);
      }
    }
    ctx.globalAlpha = 1;

    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  let lastTrailAt = 0;
  window.addEventListener('pointermove', (e) => {
    targetDrift = (e.clientX / Math.max(1, w) - 0.5) * 1.25;
    // Gentle desktop golden sparkler trail (throttled for silky 60/120fps)
    const now = performance.now();
    if (now - lastTrailAt > 48 && e.pointerType === 'mouse') {
      lastTrailAt = now;
      pushBurst({
        x: e.clientX,
        y: e.clientY,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.4 - Math.random() * 0.7,
        gravity: 0.02,
        drag: 0.96,
        size: 3.4 + Math.random() * 3.2,
        rot: Math.random() * Math.PI,
        rotV: 0.05,
        alpha: 0.75,
        decay: 0.032,
        color: Math.random() > 0.45 ? '#ffe7b3' : '#ffadc8',
        shape: 'star',
      });
    }
  }, { passive: true });
  document.addEventListener('click', (e) => {
    // Crisp expanding golden ripple ring on every tap/click
    const rip = document.createElement('span');
    rip.className = 'click-ripple';
    rip.style.left = `${e.clientX}px`;
    rip.style.top = `${e.clientY}px`;
    document.body.appendChild(rip);
    setTimeout(() => rip.remove(), 680);

    if (e.target.closest('button, a, input, textarea')) return;
    burstHearts(e.clientX, e.clientY, 12);
  });

  resize();
  requestAnimationFrame(loop);

  return {
    burstHearts,
    launchFireworks,
    fireCupidArrow,
    confettiShower,
    triggerCelebrateClick,
    celebrateYes,
    startContinuousFireworks,
    stopContinuousFireworks,
    setMode(m) {
      mode = m;
      rebuildFlakes();
    },
  };
})();

/* ---------- Warmer Romantic Music Box (Melody + Soft Chords) ---------- */
const musicBox = (() => {
  let ctx = null;
  let master = null;
  let timer = null;
  let step = 0;

  // Dreamy F-major winter music-box melody (Hz)
  const notes = [
    523.25, 659.25, 783.99, 698.46,
    659.25, 587.33, 523.25, 440.0,
    523.25, 659.25, 880.0, 783.99,
    659.25, 587.33, 523.25, 392.0,
  ];
  // Warm sustained chords played every 4 notes (Cmaj7 -> Am7 -> Fmaj7 -> G6 feel)
  const chords = [
    [261.63, 329.63, 392.0],
    [220.0, 261.63, 329.63],
    [174.61, 261.63, 329.63],
    [196.0, 246.94, 293.66],
  ];

  function ensureMaster() {
    if (!master && ctx) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, ctx.currentTime);
      master = ctx.createGain();
      master.gain.setValueAtTime(0.85, ctx.currentTime);
      lp.connect(master);
      master.connect(ctx.destination);
      master._input = lp;
    }
    return master?._input || ctx.destination;
  }

  function chime(freq) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const dest = ensureMaster();

    const osc = ctx.createOscillator();
    const bell = ctx.createOscillator();
    const g = ctx.createGain();
    const bellG = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    bell.type = 'triangle';
    bell.frequency.setValueAtTime(freq * 2, t);
    bellG.gain.setValueAtTime(0.14, t);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.065, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);

    osc.connect(g);
    bell.connect(bellG);
    bellG.connect(g);
    g.connect(dest);

    osc.start(t);
    bell.start(t);
    osc.stop(t + 2.6);
    bell.stop(t + 2.6);
  }

  function playChordPad(freqs) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const dest = ensureMaster();

    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.018, t + 0.65);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.8);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + 3.9);
    });
  }

  function tick() {
    if (step % 4 === 0) {
      playChordPad(chords[(step / 4) % chords.length]);
    }
    chime(notes[step % notes.length]);
    step++;
  }

  return {
    start() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      tick();
      timer = setInterval(tick, 900);
      return true;
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
})();

/* ---------- Generate Romantic Keepsake Card Canvas (Shared by Save & WhatsApp!) ---------- */
function renderCardCanvas() {
  const w = 1080;
  const h = 720;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const palettes = {
    rose: { c1: '#150c20', c2: '#2d1536', c3: '#180d22', glow: 'rgba(242, 150, 171, 0.34)', accent: '#ffdce5', gold: '#f7d9aa' },
    midnight: { c1: '#081224', c2: '#13284a', c3: '#091529', glow: 'rgba(240, 207, 160, 0.28)', accent: '#f8e6c8', gold: '#f0cfa0' },
    burgundy: { c1: '#1d0911', c2: '#421426', c3: '#1f0a13', glow: 'rgba(245, 180, 140, 0.30)', accent: '#ffd9c7', gold: '#f7d1a8' },
  };
  const pal = palettes[state.cardTheme] || palettes.rose;

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, pal.c1);
  bg.addColorStop(0.55, pal.c2);
  bg.addColorStop(1, pal.c3);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const glow = ctx.createRadialGradient(w / 2, 120, 20, w / 2, 120, 560);
  glow.addColorStop(0, pal.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = pal.gold;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.setLineDash([9, 9]);
  ctx.strokeStyle = pal.accent;
  ctx.globalAlpha = 0.38;
  ctx.strokeRect(52, 52, w - 104, h - 104);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  for (let i = 0; i < 55; i++) {
    ctx.fillStyle = `rgba(255, 244, 242, ${0.14 + Math.random() * 0.32})`;
    ctx.beginPath();
    ctx.arc(68 + Math.random() * (w - 136), 68 + Math.random() * (h - 136), 1.2 + Math.random() * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';

  // Corner sparkle bursts on the saved card PNG (no hearts!)
  const drawCardBurst = (bx, by, r, col) => {
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12;
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a) * (r * 0.25), by + Math.sin(a) * (r * 0.25));
      ctx.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  drawCardBurst(138, 138, 38, pal.gold);
  drawCardBurst(w - 138, 138, 38, pal.accent);

  const toLabel = state.partnerName ? `TO: ${state.partnerName.toUpperCase()}   ✦` : 'FOR YOU   ✦';
  ctx.fillStyle = pal.gold;
  ctx.font = '700 22px "Quicksand", sans-serif';
  ctx.fillText(toLabel, w / 2, 126);

  ctx.fillStyle = '#fff8f4';
  ctx.font = 'italic 500 72px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('It’s a Christmas Date!', w / 2, 224);

  ctx.fillStyle = pal.accent;
  ctx.font = '700 32px "Quicksand", sans-serif';
  ctx.fillText(getOrderedActivities().join('   →   '), w / 2, 314, w - 150);

  ctx.fillStyle = pal.gold;
  ctx.font = '600 30px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(getDateTimeLabel(), w / 2, 376);

  const msgText = state.note || 'Can’t wait to spend Christmas with you!';
  ctx.fillStyle = '#fff7f2';
  ctx.font = 'italic 32px "Cormorant Garamond", Georgia, serif';
  const words = (`“${msgText}”`).split(' ');
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > w - 210 && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((ln, idx) => {
    ctx.fillText(ln, w / 2, 460 + idx * 42);
  });

  ctx.fillStyle = pal.gold;
  ctx.font = '600 24px "Quicksand", sans-serif';
  const fromLabel = state.herName ? `— From ${state.herName}  ✦` : '— Warmly  ✦';
  ctx.fillText(fromLabel, w / 2, 626);

  ctx.fillStyle = 'rgba(255, 240, 232, 0.56)';
  ctx.font = '500 15px "Quicksand", sans-serif';
  ctx.fillText('Christmas 2026  ·  With warm lights & falling snow', w / 2, 662);

  return c;
}

function getCardBlob() {
  return new Promise((resolve) => {
    renderCardCanvas().toBlob((blob) => resolve(blob), 'image/png');
  });
}

function triggerCardDownload(blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.download = 'our-christmas-date-card.png';
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function saveKeepsakePNG() {
  const blob = await getCardBlob();
  if (!blob) return;
  triggerCardDownload(blob);
  showToast('Card saved! ✨');
}

/* Directly creates the PNG card and shares/sends the IMAGE CARD to WhatsApp or Instagram */
async function shareCardToApp(appName, webUrl) {
  const blob = await getCardBlob();
  if (!blob) {
    showToast('Could not create card. Please try Save Card.');
    return;
  }

  const file = new File([blob], 'our-christmas-date-card.png', { type: 'image/png' });

  // Phones (iOS / Android): native Share Sheet attaches the actual PNG card image directly!
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      showToast('Card shared! ✨');
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  // Laptops / desktop browsers: download the card + copy image + open WhatsApp Web or Instagram DM
  triggerCardDownload(blob);
  let copiedImage = false;
  if (navigator.clipboard && window.ClipboardItem) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      copiedImage = true;
    } catch {
      copiedImage = false;
    }
  }

  window.open(webUrl, '_blank', 'noopener,noreferrer');
  showToast(
    copiedImage
      ? `Card copied & saved! Press Ctrl+V in ${appName} to send the card ✨`
      : `Card saved! Attach our-christmas-date-card.png in ${appName} ✨`
  );
}

function sendCardOnWhatsApp() {
  return shareCardToApp('WhatsApp', 'https://web.whatsapp.com/');
}

function sendCardOnInstagram() {
  return shareCardToApp('Instagram', 'https://www.instagram.com/direct/inbox/');
}

/* ---------- Wire All Interactions ---------- */
function initApp() {
  renderDayChips();
  renderTimeChips();
  initScrollBackground();

  // Page 1: Ask her name first, then personalize every page
  const nameForm = $('#nameForm');
  const nameInput = $('#herNameInput');
  const nameError = $('#nameError');
  nameInput?.addEventListener('input', () => {
    if (nameError) nameError.textContent = '';
  });
  nameForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (nameInput?.value || '').trim();
    if (!val) {
      if (nameError) nameError.textContent = 'Please type your name first ✨';
      nameInput?.focus();
      return;
    }
    applyHerName(val);
    skyCanvas.burstHearts(window.innerWidth / 2, window.innerHeight * 0.48, 36);
    goToScreen('screen-welcome');
    showToast(`Welcome, ${state.herName}! ✨`);
  });

  // Back button
  $('#topBackBtn')?.addEventListener('click', () => {
    const prev = state.history.pop();
    if (prev) goToScreen(prev, false);
  });

  // Generic Next-Page links
  $$('[data-go]').forEach((btn) => {
    btn.addEventListener('click', () => goToScreen(btn.dataset.go));
  });

  // Snow & Music toggles
  $('#snowToggleBtn')?.addEventListener('click', () => {
    const order = ['soft', 'heavy', 'off'];
    const next = order[(order.indexOf(state.snowMode) + 1) % order.length];
    state.snowMode = next;
    skyCanvas.setMode(next);
    $('#snowLabel').textContent = next === 'soft' ? 'Snow' : next === 'heavy' ? 'Heavy' : 'Still';
  });

  const musicBtn = $('#musicToggleBtn');
  musicBtn?.addEventListener('click', () => {
    if (!state.musicPlaying) {
      if (musicBox.start()) {
        state.musicPlaying = true;
        musicBtn.setAttribute('aria-pressed', 'true');
        $('#musicLabel').textContent = 'Playing';
      }
    } else {
      musicBox.stop();
      state.musicPlaying = false;
      musicBtn.setAttribute('aria-pressed', 'false');
      $('#musicLabel').textContent = 'Music';
    }
  });

  // Page 4: Playful runaway "No" button (moves away whenever she tries to hover/tap/click it!)
  const yesBtn = $('#yesBtn');
  const noBtn = $('#noBtn');
  let lastMoveAt = 0;

  function moveNoButton(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const now = Date.now();
    if (now - lastMoveAt < 120) return;
    lastMoveAt = now;

    if (!noBtn) return;
    noBtn.classList.add('is-runaway');

    const btnW = Math.max(96, noBtn.offsetWidth || 100);
    const btnH = Math.max(46, noBtn.offsetHeight || 48);
    const pad = 20;
    const minX = pad;
    const minY = Math.max(76, pad);
    const maxX = Math.max(minX + 10, window.innerWidth - btnW - pad);
    const maxY = Math.max(minY + 10, window.innerHeight - btnH - pad);

    // Pick a spot away from the current pointer/Yes button
    const yesRect = yesBtn?.getBoundingClientRect();
    let nx = minX;
    let ny = minY;
    for (let tries = 0; tries < 14; tries++) {
      nx = minX + Math.random() * (maxX - minX);
      ny = minY + Math.random() * (maxY - minY);
      const overlapsYes = yesRect &&
        nx + btnW > yesRect.left - 18 &&
        nx < yesRect.right + 18 &&
        ny + btnH > yesRect.top - 18 &&
        ny < yesRect.bottom + 18;
      if (!overlapsYes) break;
    }

    noBtn.style.transform = `translate3d(${Math.round(nx)}px, ${Math.round(ny)}px, 0)`;

    const rawMsg = CONFIG.nudgeMessages[state.nudgeCount % CONFIG.nudgeMessages.length];
    $('#nudgeMsg').textContent = state.herName && state.nudgeCount === 0
      ? `${state.herName}, ${rawMsg.charAt(0).toLowerCase()}${rawMsg.slice(1)}`
      : rawMsg;
    state.nudgeCount++;

    if (yesBtn) {
      yesBtn.style.transform = `scale(${Math.min(1.18, 1 + state.nudgeCount * 0.035)})`;
    }
  }

  noBtn?.addEventListener('pointerenter', moveNoButton);
  noBtn?.addEventListener('mouseenter', moveNoButton);
  noBtn?.addEventListener('touchstart', moveNoButton, { passive: false });
  noBtn?.addEventListener('pointerdown', moveNoButton);
  noBtn?.addEventListener('click', moveNoButton);
  noBtn?.addEventListener('focus', moveNoButton);

  // Page 4: YES -> Fireworks + Cupid Arrow celebration -> go to Page 5
  yesBtn?.addEventListener('click', () => {
    if (noBtn) {
      noBtn.classList.remove('is-runaway');
      noBtn.style.transform = '';
    }
    skyCanvas.celebrateYes();
    goToScreen('screen-choose');
    showToast('Yay! Now pick your date on this page 🎆');
  });

  // Page 4: Maybe later
  $('#laterBtn')?.addEventListener('click', () => {
    goToScreen('screen-later');
  });

  // Page 4: Toggle Dinner / Coffee / Night Walk
  $$('.activity-card').forEach((card) => {
    card.addEventListener('click', () => {
      const name = card.dataset.activity;
      if (state.activities.has(name)) {
        if (state.activities.size === 1) {
          showToast('Please keep at least one chosen ✨');
          return;
        }
        state.activities.delete(name);
        card.classList.remove('is-selected');
        card.setAttribute('aria-pressed', 'false');
      } else {
        state.activities.add(name);
        card.classList.add('is-selected');
        card.setAttribute('aria-pressed', 'true');
        const r = card.getBoundingClientRect();
        skyCanvas.burstHearts(r.left + r.width / 2, r.top + r.height / 2, 14);
      }
    });
  });

  // Page 5: Custom date picker input
  $('#customDateInput')?.addEventListener('change', (e) => {
    if (e.target.value) {
      state.dayIso = e.target.value;
      state.day = formatReadableDate(e.target.value);
      syncDayChips();
      showToast(`Date set to ${state.day}`);
    }
  });

  // Page 5 -> Page 6: Create Partner Card & Write Message
  $('#goToCardBtn')?.addEventListener('click', () => {
    updateLiveCardPreview();
    goToScreen('screen-card-builder');
  });

  // Page 6: Partner Name, Message, Theme live updates
  $('#partnerNameInput')?.addEventListener('input', (e) => {
    state.partnerName = e.target.value.trim();
    updateLiveCardPreview();
  });

  $('#sweetNoteInput')?.addEventListener('input', (e) => {
    state.note = e.target.value.trim();
    const countEl = $('#charCount');
    if (countEl) countEl.textContent = `${e.target.value.length} / 180`;
    updateLiveCardPreview();
  });

  $$('.theme-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.cardTheme = pill.dataset.theme;
      $$('.theme-pill').forEach((p) => {
        const active = p === pill;
        p.classList.toggle('is-active', active);
        p.setAttribute('aria-checked', String(active));
      });
      updateLiveCardPreview();
    });
  });

  $('#builderSaveBtn')?.addEventListener('click', () => {
    saveKeepsakePNG();
  });

  $('#builderWaBtn')?.addEventListener('click', () => {
    sendCardOnWhatsApp();
  });

  $('#builderIgBtn')?.addEventListener('click', () => {
    sendCardOnInstagram();
  });

  // Page 6 -> Final Simple Thank You & Good Note page (no WhatsApp/share clutter)
  $('#finishBtn')?.addEventListener('click', () => {
    const ordered = getOrderedActivities();
    $('#doneActivities').textContent = ordered.join(' → ');
    $('#doneDate').textContent = getDateTimeLabel();

    const countdownEl = $('#countdownPill');
    const countdownText = getCountdownLabel();
    if (countdownEl) {
      countdownEl.textContent = countdownText;
      countdownEl.hidden = !countdownText;
    }

    const namePart = state.herName ? `, ${state.herName}` : '';
    const planPhrase = ordered.length === 3
      ? 'starting with Dinner, then Coffee, and ending with a Night Walk under the lights'
      : `enjoying ${ordered.join(' and ')}`;
    $('#goodNoteText').textContent =
      `Thank you so much for saying yes${namePart}. I promise to make it a really warm, happy, and unforgettable evening—${planPhrase}. Keep smiling, stay warm, and I can’t wait to see you on ${getDateTimeLabel()}! ✨`;

    goToScreen('screen-done');
  });

  // Page 5 actions
  $('#copyReplyBtn')?.addEventListener('click', async () => {
    const text = buildReplyText();
    try {
      await navigator.clipboard.writeText(text);
      showToast('Message copied! Now paste it to send 💌');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Message copied! Now paste it to send 💌');
    }
  });

  $('#saveCardBtn')?.addEventListener('click', saveKeepsakePNG);
  $('#celebrateBtn')?.addEventListener('click', (e) => {
    const label = skyCanvas.triggerCelebrateClick();
    const hint = $('#celebrateHint');
    if (hint) hint.textContent = label;
    const btn = e.currentTarget;
    btn.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
      { duration: 240, easing: 'ease-out' }
    );
  });
  $('#changeChoiceBtn')?.addEventListener('click', () => {
    updateLiveCardPreview();
    goToScreen('screen-card-builder');
  });
  // Smooth Global 3D Tilt & Specular Light Tracking on Desktop
  function init3DCards() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const tiltTargets = $$('.card, .welcome-box');
    tiltTargets.forEach((el) => {
      const isWide = el.classList.contains('card--wide');
      const maxTilt = isWide ? 3.5 : 7.0;
      let rafId = null;
      let tx = 0;
      let ty = 0;
      let gx = 50;
      let gy = 20;

      el.addEventListener('pointermove', (e) => {
        // Avoid wobbling while actively typing inside inputs
        if (e.target.closest('input, textarea')) return;
        const r = el.getBoundingClientRect();
        const nx = (e.clientX - r.left) / Math.max(1, r.width) - 0.5;
        const ny = (e.clientY - r.top) / Math.max(1, r.height) - 0.5;
        ty = nx * maxTilt * 2;
        tx = -ny * maxTilt * 2;
        gx = (nx + 0.5) * 100;
        gy = (ny + 0.5) * 100;

        if (!rafId) {
          rafId = requestAnimationFrame(() => {
            el.style.setProperty('--tilt-x', `${tx.toFixed(2)}deg`);
            el.style.setProperty('--tilt-y', `${ty.toFixed(2)}deg`);
            el.style.setProperty('--glow-x', `${gx.toFixed(1)}%`);
            el.style.setProperty('--glow-y', `${gy.toFixed(1)}%`);
            rafId = null;
          });
        }
      }, { passive: true });

      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--tilt-x', '0deg');
        el.style.setProperty('--tilt-y', '0deg');
        el.style.setProperty('--glow-x', '50%');
        el.style.setProperty('--glow-y', '18%');
      });
    });
  }

  init3DCards();
}

document.addEventListener('DOMContentLoaded', initApp);
