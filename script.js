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
  nudgeMessages: [
    'Oops, too slow! Try tapping Yes instead ♥',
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
  'screen-done': { step: 6, total: 6, label: 'All Done ♥' },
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
    noBtnReset.style.left = '';
    noBtnReset.style.top = '';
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

  document.title = `A Christmas Surprise for ${clean} ♥`;

  $('#welcomeEyebrow').textContent = `A little Christmas surprise for ${clean}`;
  $('#welcomeTitle').innerHTML = `Hi ${safe}! I made this little page<br /><em>just for you</em>.`;
  $('#welcomeCopy').textContent = `There are only a few short pages here, ${clean}, and I wrote something sweet that I wanted to ask you this Christmas.`;

  $('#previewEyebrow').textContent = `Just for you, ${clean}`;
  $('#noteTitle').innerHTML = `I kept dreaming about one <em>perfect</em> evening with you, ${safe}`;

  $('#askEyebrow').textContent = `One sweet question for ${clean}`;
  $('#askTitle').innerHTML = `${safe}, will you go on a <em>Christmas date</em> with me?`;

  $('#yayBadge').textContent = `Yay, ${clean}! You said Yes! ♥`;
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

function buildReplyText() {
  const ordered = getOrderedActivities();
  const planText = ordered.join(' → ');
  const toLine = state.partnerName ? `Hi ${state.partnerName}! ` : '';
  const nameLine = state.herName ? `\nFrom: ${state.herName}` : '';
  const noteLine = state.note ? `\nMessage: ${state.note}` : '';
  return `${toLine}YES! I would love to go on a Christmas date with you! ♥\n\nPlan: ${planText}\nDate: ${state.day}${noteLine}${nameLine}`;
}

function updateLiveCardPreview() {
  const card = $('#liveCard');
  if (card) {
    card.classList.remove('theme-rose', 'theme-midnight', 'theme-burgundy');
    card.classList.add(`theme-${state.cardTheme}`);
  }
  const toEl = $('#lcTo');
  if (toEl) toEl.textContent = state.partnerName ? `To: ${state.partnerName} ♥` : 'For You ♥';
  const planEl = $('#lcPlan');
  if (planEl) planEl.textContent = getOrderedActivities().join(' → ');
  const dateEl = $('#lcDate');
  if (dateEl) dateEl.textContent = state.day;
  const msgEl = $('#lcMessage');
  if (msgEl) {
    msgEl.textContent = state.note
      ? `“${state.note}”`
      : '“Can’t wait to spend Christmas with you!”';
  }
  const fromEl = $('#lcFrom');
  if (fromEl) fromEl.textContent = state.herName ? `— ${state.herName} ♥` : '— With love ♥';

  const waHref = `https://wa.me/?text=${encodeURIComponent(buildReplyText())}`;
  const builderWa = $('#builderWaBtn');
  if (builderWa) builderWa.href = waHref;
  const doneWa = $('#whatsappBtn');
  if (doneWa) doneWa.href = waHref;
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

/* ---------- Snowfall + Soft Ambient Hearts + Fireworks & Cupid Arrows ---------- */
const skyCanvas = (() => {
  const canvas = $('#snowCanvas');
  if (!canvas) return { burstHearts: () => {}, launchFireworks: () => {}, fireCupidArrow: () => {}, celebrateYes: () => {}, setMode: () => {} };
  const ctx = canvas.getContext('2d');

  let w = 0;
  let h = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let flakes = [];
  let ambientHearts = [];
  let bursts = [];
  let rockets = [];
  let arrows = [];
  let drift = 0;
  let targetDrift = 0;
  let mode = 'soft';

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      warm: Math.random() > 0.86,
    };
  }

  function makeAmbientHeart(randY = true) {
    return {
      x: Math.random() * w,
      y: randY ? Math.random() * h : h + 18,
      size: 6 + Math.random() * 7,
      vy: -0.25 - Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.09 + Math.random() * 0.14,
      color: Math.random() > 0.45 ? '#f49cb0' : '#f7d9aa',
    };
  }

  function rebuildFlakes() {
    const target = mode === 'off' ? 0 : Math.round((mode === 'heavy' ? 170 : 88) * Math.min(1.5, Math.max(0.7, (w * h) / (1280 * 720))));
    while (flakes.length < target) flakes.push(makeFlake(true));
    if (flakes.length > target) flakes.length = target;
    if (ambientHearts.length === 0) {
      for (let i = 0; i < 12; i++) ambientHearts.push(makeAmbientHeart(true));
    }
  }

  function drawHeart(x, y, size, color, alpha, rot = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    const s = size / 16;
    ctx.scale(s, s);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-12, -2, -16, -12, -7, -14);
    ctx.bezierCurveTo(-2, -15, 0, -10, 0, -8);
    ctx.bezierCurveTo(0, -10, 2, -15, 7, -14);
    ctx.bezierCurveTo(16, -12, 12, -2, 0, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawStar(x, y, r, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const b = a + Math.PI / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(Math.cos(b) * r * 0.34, Math.sin(b) * r * 0.34);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function burstHearts(cx = w / 2, cy = h / 2, count = 64) {
    const colors = ['#f58fa7', '#ffd6e0', '#f7d9aa', '#fff4ee', '#e36380'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.6 + Math.random() * 6.5;
      bursts.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.0,
        gravity: 0.05 + Math.random() * 0.04,
        drag: 0.978,
        size: 6 + Math.random() * 11,
        rot: (Math.random() - 0.5) * 0.8,
        rotV: (Math.random() - 0.5) * 0.05,
        alpha: 1,
        decay: 0.0075 + Math.random() * 0.009,
        color: colors[Math.floor(Math.random() * colors.length)],
        isHeart: Math.random() > 0.34,
      });
    }
  }

  function explodeFirework(x, y, colorScheme) {
    const count = 48 + Math.floor(Math.random() * 24);
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const speed = 2.0 + Math.random() * 5.2;
      bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.055,
        drag: 0.968,
        size: 3.4 + Math.random() * 4.4,
        rot: 0,
        rotV: 0,
        alpha: 1,
        decay: 0.011 + Math.random() * 0.01,
        color: colorScheme[i % colorScheme.length],
        isHeart: Math.random() > 0.84,
        trail: [],
      });
    }
    // Bright flash ring core
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 2.1;
      bursts.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        gravity: 0.02,
        drag: 0.95,
        size: 5 + Math.random() * 4,
        rot: 0,
        rotV: 0,
        alpha: 1,
        decay: 0.022,
        color: '#fff8ee',
        isHeart: false,
        trail: [],
      });
    }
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
    ctx.globalAlpha = Math.max(0, alpha);

    // Glowing shaft
    ctx.shadowColor = '#ffe4a8';
    ctx.shadowBlur = 16;
    ctx.strokeStyle = '#ffeed0';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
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

    // Heart-shaped glowing arrowhead
    ctx.translate(36, 0);
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#ff7d9e';
    ctx.shadowColor = '#ff7d9e';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-13, -3, -16, -15, -7, -17);
    ctx.bezierCurveTo(-2, -18, 0, -12, 0, -10);
    ctx.bezierCurveTo(0, -12, 2, -18, 7, -17);
    ctx.bezierCurveTo(16, -15, 13, -3, 0, 7);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  let fireworkLoopTimer = null;
  let yesBurstTimer = null;
  let yesStopTimer = null;

  function celebrateYes(durationMs = 8000) {
    // Clear any prior short celebration timer cleanly
    if (yesBurstTimer) {
      clearInterval(yesBurstTimer);
      yesBurstTimer = null;
    }
    if (yesStopTimer) {
      clearTimeout(yesStopTimer);
      yesStopTimer = null;
    }

    // Big opening burst right away
    burstHearts(w * 0.5, h * 0.45, 78);
    fireCupidArrow(true);
    setTimeout(() => fireCupidArrow(false), 620);
    launchFireworks(3);

    // Keep launching firecrackers & Cupid arrows for ~8 seconds (5–10s)
    yesBurstTimer = setInterval(() => {
      const count = Math.random() > 0.45 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        setTimeout(() => {
          const tx = w * (0.14 + Math.random() * 0.72);
          const ty = h * (0.14 + Math.random() * 0.36);
          launchRocket(tx, ty);
        }, i * 220);
      }
      if (Math.random() > 0.52) {
        fireCupidArrow(Math.random() > 0.5);
      }
    }, 680);

    yesStopTimer = setTimeout(() => {
      clearInterval(yesBurstTimer);
      yesBurstTimer = null;
      yesStopTimer = null;
    }, durationMs);
  }

  function startContinuousFireworks() {
    if (fireworkLoopTimer) return;
    celebrateYes();
    fireworkLoopTimer = setInterval(() => {
      const count = Math.random() > 0.45 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        setTimeout(() => {
          const tx = w * (0.14 + Math.random() * 0.72);
          const ty = h * (0.14 + Math.random() * 0.36);
          launchRocket(tx, ty);
        }, i * 260);
      }
      if (Math.random() > 0.65) {
        fireCupidArrow(Math.random() > 0.5);
      }
    }, 1350);
  }

  function stopContinuousFireworks() {
    if (fireworkLoopTimer) {
      clearInterval(fireworkLoopTimer);
      fireworkLoopTimer = null;
    }
  }

  function loop() {
    ctx.clearRect(0, 0, w, h);
    drift += (targetDrift - drift) * 0.04;

    for (let i = 0; i < ambientHearts.length; i++) {
      const ah = ambientHearts[i];
      ah.phase += 0.01;
      ah.y += ah.vy;
      ah.x += Math.sin(ah.phase) * 0.3;
      if (ah.y < -20) ambientHearts[i] = makeAmbientHeart(false);
      drawHeart(ah.x, ah.y, ah.size, ah.color, ah.alpha, Math.sin(ah.phase) * 0.2);
    }

    for (let i = 0; i < flakes.length; i++) {
      const f = flakes[i];
      f.phase += f.ps;
      f.x += Math.sin(f.phase) * f.amp + drift * f.size * 0.22;
      f.y += f.vy;
      if (f.y > h + 16) {
        flakes[i] = makeFlake(false);
        continue;
      }
      if (f.x > w + 18) f.x = -14;
      if (f.x < -18) f.x = w + 14;

      ctx.beginPath();
      ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2);
      const rgb = f.warm ? '255, 224, 188' : '255, 248, 246';
      if (f.size > 3.2) {
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.size);
        g.addColorStop(0, `rgba(${rgb}, ${f.alpha})`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = `rgba(${rgb}, ${f.alpha})`;
      }
      ctx.fill();
    }

    // Launching firework rockets
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push({ x: r.x, y: r.y });
      if (r.trail.length > 12) r.trail.shift();

      const dx = r.targetX - r.x;
      r.vx = dx * 0.04;
      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.09;

      // Draw rocket streak
      for (let j = 0; j < r.trail.length; j++) {
        const pt = r.trail[j];
        const ratio = (j + 1) / r.trail.length;
        ctx.save();
        ctx.globalAlpha = ratio * 0.85;
        ctx.fillStyle = '#ffe5b4';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 1.5 + ratio * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (r.y <= r.targetY || r.vy >= -0.8) {
        explodeFirework(r.x, r.y, r.scheme);
        rockets.splice(i, 1);
      }
    }

    // Cupid arrows flying into the heart!
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i];
      if (!a.hit) {
        a.x += a.vx;
        a.y += a.vy;
        a.remaining -= Math.hypot(a.vx, a.vy);
        a.trail.push({ x: a.x, y: a.y });
        if (a.trail.length > 18) a.trail.shift();

        // Emit subtle sparkle dust along arrow path
        if (Math.random() > 0.35) {
          bursts.push({
            x: a.x - Math.cos(a.angle) * 28,
            y: a.y - Math.sin(a.angle) * 28,
            vx: (Math.random() - 0.5) * 1.4,
            vy: (Math.random() - 0.5) * 1.4,
            gravity: 0.02,
            drag: 0.96,
            size: 3 + Math.random() * 4,
            rot: 0,
            rotV: 0,
            alpha: 0.95,
            decay: 0.026,
            color: Math.random() > 0.45 ? '#ffe7b3' : '#ff9eb5',
            isHeart: Math.random() > 0.6,
            trail: [],
          });
        }

        // Draw glowing golden tail behind arrow
        for (let j = 0; j < a.trail.length; j++) {
          const pt = a.trail[j];
          const t = (j + 1) / a.trail.length;
          ctx.save();
          ctx.globalAlpha = t * 0.6;
          ctx.fillStyle = '#ffe1a8';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 1.5 + t * 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        drawCupidArrow(a, 1);

        if (a.remaining <= 0) {
          a.hit = true;
          burstHearts(a.targetX, a.targetY, 54);
          explodeFirework(a.targetX, a.targetY, ['#ff85a7', '#ffd6e0', '#ffe6a7', '#ffffff']);
        }
      } else {
        a.fadeTimer++;
        const alpha = 1 - a.fadeTimer / 28;
        if (alpha <= 0) {
          arrows.splice(i, 1);
          continue;
        }
        drawCupidArrow(a, alpha);
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const p = bursts[i];
      if (p.trail) {
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) p.trail.shift();
        for (let j = 0; j < p.trail.length; j++) {
          const pt = p.trail[j];
          ctx.save();
          ctx.globalAlpha = p.alpha * ((j + 1) / p.trail.length) * 0.45;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, Math.max(1, p.size * 0.25), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      p.vx *= p.drag;
      p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.rotV;
      p.alpha -= p.decay;
      if (p.alpha <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      if (p.isHeart) drawHeart(p.x, p.y, p.size, p.color, p.alpha, p.rot);
      else drawStar(p.x, p.y, p.size * 0.55, p.color, p.alpha);
    }

    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e) => {
    targetDrift = (e.clientX / Math.max(1, w) - 0.5) * 1.25;
  }, { passive: true });
  document.addEventListener('click', (e) => {
    if (e.target.closest('button, a, input')) return;
    burstHearts(e.clientX, e.clientY, 10);
  });

  resize();
  requestAnimationFrame(loop);

  return {
    burstHearts,
    launchFireworks,
    fireCupidArrow,
    celebrateYes,
    startContinuousFireworks,
    stopContinuousFireworks,
    setMode(m) {
      mode = m;
      rebuildFlakes();
    },
  };
})();

/* ---------- Gentle Music-Box Chimes ---------- */
const musicBox = (() => {
  let ctx = null;
  let timer = null;
  let step = 0;
  const notes = [523.25, 659.25, 783.99, 698.46, 659.25, 587.33, 523.25, 440.0, 523.25, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 392.0];

  function chime(freq) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 2.4);
  }

  return {
    start() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      if (!ctx) ctx = new AC();
      if (ctx.state === 'suspended') ctx.resume();
      chime(notes[step++ % notes.length]);
      timer = setInterval(() => chime(notes[step++ % notes.length]), 920);
      return true;
    },
    stop() {
      clearInterval(timer);
      timer = null;
    },
  };
})();

/* ---------- Downloadable Romantic Keepsake Card PNG (Matches Selected Theme!) ---------- */
function saveKeepsakePNG() {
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

  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(255, 244, 242, ${0.14 + Math.random() * 0.36})`;
    ctx.beginPath();
    ctx.arc(68 + Math.random() * (w - 136), 68 + Math.random() * (h - 136), 1.2 + Math.random() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';

  const toLabel = state.partnerName ? `TO: ${state.partnerName.toUpperCase()}   ♥` : 'FOR YOU   ♥';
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
  ctx.fillText(`Date: ${state.day}`, w / 2, 376);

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
  const fromLabel = state.herName ? `— From ${state.herName}  ♥` : '— With love  ♥';
  ctx.fillText(fromLabel, w / 2, 626);

  ctx.fillStyle = 'rgba(255, 240, 232, 0.56)';
  ctx.font = '500 15px "Quicksand", sans-serif';
  ctx.fillText('Christmas 2026  ·  With warm lights & falling snow', w / 2, 662);

  const a = document.createElement('a');
  a.download = 'our-christmas-date-card.png';
  a.href = c.toDataURL('image/png');
  a.click();
  showToast('Card saved! Now send it on WhatsApp ♥');
}

/* ---------- Wire All Interactions ---------- */
function initApp() {
  renderDayChips();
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
      if (nameError) nameError.textContent = 'Please type your name first ♡';
      nameInput?.focus();
      return;
    }
    applyHerName(val);
    skyCanvas.burstHearts(window.innerWidth / 2, window.innerHeight * 0.48, 36);
    goToScreen('screen-welcome');
    showToast(`Welcome, ${state.herName}! ♥`);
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

    noBtn.style.left = `${Math.round(nx)}px`;
    noBtn.style.top = `${Math.round(ny)}px`;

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
      noBtn.style.left = '';
      noBtn.style.top = '';
    }
    skyCanvas.celebrateYes();
    goToScreen('screen-choose');
    showToast('Yay! Now pick your date on this page ♥');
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
          showToast('Please keep at least one chosen ♡');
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

  // Page 4: Custom date picker input
  $('#customDateInput')?.addEventListener('change', (e) => {
    if (e.target.value) {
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
    skyCanvas.burstHearts(window.innerWidth / 2, window.innerHeight * 0.45, 28);
  });

  // Page 6 -> Final Thank You & Good Note page
  $('#finishBtn')?.addEventListener('click', () => {
    const ordered = getOrderedActivities();
    const orderedText = ordered.join(' → ');
    $('#doneActivities').textContent = orderedText;
    $('#doneDate').textContent = state.day;

    const noteWrap = $('#doneNoteWrap');
    if (state.note) {
      noteWrap.hidden = false;
      $('#doneNote').textContent = `“${state.note}”`;
    } else {
      noteWrap.hidden = true;
    }

    const namePart = state.herName ? `, ${state.herName}` : '';
    const planPhrase = ordered.length === 3
      ? 'starting with Dinner, then Coffee, and ending with a Night Walk under the lights'
      : `enjoying ${ordered.join(' and ')}`;
    $('#goodNoteText').textContent =
      `Thank you so much for saying yes${namePart}. I promise to make it a really warm, happy, and unforgettable evening—${planPhrase}. Keep smiling, stay warm, and I can’t wait to see you on ${state.day}! ♥`;

    updateLiveCardPreview();
    goToScreen('screen-done');
    showToast('Save the card & send it on WhatsApp! ♥');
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
  $('#moreHeartsBtn')?.addEventListener('click', () => {
    skyCanvas.celebrateYes();
  });
  $('#changeChoiceBtn')?.addEventListener('click', () => {
    updateLiveCardPreview();
    goToScreen('screen-card-builder');
  });
}

document.addEventListener('DOMContentLoaded', initApp);
