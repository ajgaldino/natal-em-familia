(function () {
  'use strict';

  var audioCtx = null;

  function ensureCtx() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch (e) {
      return null;
    }
  }

  function createNoiseBuffer(ctx, seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function playDrumroll() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var hits = 28;
    var t = 0;
    for (var i = 0; i < hits; i++) {
      var progress = i / hits;
      var step = 0.11 - progress * 0.068;
      var src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.06);
      var filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800 + progress * 900;
      filter.Q.value = 1.4;
      var gain = ctx.createGain();
      var vol = 0.06 + progress * 0.18;
      gain.gain.setValueAtTime(vol, now + t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t + 0.055);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now + t);
      t += step;
    }
    // Prato final
    var crash = ctx.createBufferSource();
    crash.buffer = createNoiseBuffer(ctx, 0.85);
    var hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    var cg = ctx.createGain();
    cg.gain.setValueAtTime(0.28, now + t);
    cg.gain.exponentialRampToValueAtTime(0.001, now + t + 0.82);
    crash.connect(hp);
    hp.connect(cg);
    cg.connect(ctx.destination);
    crash.start(now + t);
  }

  function playApplause() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var claps = 34;
    for (var i = 0; i < claps; i++) {
      var offset = (i / claps) * 1.9 + Math.random() * 0.14;
      var src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.11);
      var bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950 + Math.random() * 1400;
      bp.Q.value = 1.1;
      var env = (i < 6 ? i / 6 : (i > 24 ? (claps - i) / 10 : 1));
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.08 * Math.max(0.25, env), now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.1);
      src.connect(bp);
      bp.connect(g);
      g.connect(ctx.destination);
      src.start(now + offset);
    }
  }

  function playBuzzer() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    [220, 232].forEach(function (freq) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.58, now + 0.55);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  function playWin() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach(function (freq, idx) {
      var t = now + idx * 0.095;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  function playSuspense() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    [92, 96].forEach(function (f) {
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 1.12, now + 2.4);
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.6);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.5);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 2.55);
    });
    [440, 466.16, 493.88].forEach(function (f, idx) {
      var t = now + idx * 0.72;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  function playAirhorn() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var bursts = [
      { start: 0, dur: 0.14 },
      { start: 0.19, dur: 0.14 },
      { start: 0.38, dur: 0.62 }
    ];
    bursts.forEach(function (b) {
      [440, 554.37, 659.25].forEach(function (f) {
        var osc = ctx.createOscillator();
        var lp = ctx.createBiquadFilter();
        var g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        lp.type = 'lowpass';
        lp.frequency.value = 2100;
        g.gain.setValueAtTime(0.11, now + b.start);
        g.gain.exponentialRampToValueAtTime(0.001, now + b.start + b.dur);
        osc.connect(lp);
        lp.connect(g);
        g.connect(ctx.destination);
        osc.start(now + b.start);
        osc.stop(now + b.start + b.dur + 0.02);
      });
    });
  }

  function playHeartbeat() {
    var ctx = ensureCtx();
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function play(name) {
    if (name === 'drumroll') playDrumroll();
    else if (name === 'applause') playApplause();
    else if (name === 'buzzer') playBuzzer();
    else if (name === 'win') playWin();
    else if (name === 'suspense') playSuspense();
    else if (name === 'airhorn') playAirhorn();
    else if (name === 'heartbeat') playHeartbeat();
  }

  window.PartySFX = { play: play };

  // =========================================================
  // CONTAGEM REGRESSIVA DE ANO NOVO + FOGOS
  // =========================================================
  var cdState = {
    open: false,
    mode: 'midnight', // 'midnight' | 'custom' | 'test'
    targetTs: 0,
    celebrating: false,
    lastBeepSec: -1,
    lastSyncBucket: -1,
    tickId: null,
    fwRafId: null,
    fwBurstAt: 0,
    particles: []
  };

  function computeTargetTs(mode) {
    var now = new Date();
    if (mode === 'test') {
      return Date.now() + 15200;
    }
    if (mode === 'custom') {
      var inp = document.getElementById('cd-custom-time');
      var raw = inp && inp.value ? inp.value : '00:00';
      var parts = raw.split(':');
      var hh = Number(parts[0]) || 0;
      var mm = Number(parts[1]) || 0;
      var t = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
      if (t.getTime() <= Date.now()) {
        t.setDate(t.getDate() + 1);
      }
      return t.getTime();
    }
    var midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
    return midnight.getTime();
  }

  function stopFireworks() {
    if (cdState.fwRafId) cancelAnimationFrame(cdState.fwRafId);
    cdState.fwRafId = null;
    cdState.particles = [];
    var canvas = document.getElementById('countdown-fireworks-canvas');
    if (canvas) {
      var ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  function spawnFireworkBurst(w, h) {
    var colors = ['#facc15', '#f43f5e', '#38bdf8', '#34d399', '#c084fc', '#ffffff'];
    var cx = w * (0.15 + Math.random() * 0.7);
    var cy = h * (0.14 + Math.random() * 0.45);
    var color = colors[Math.floor(Math.random() * colors.length)];
    for (var i = 0; i < 36; i++) {
      var angle = (Math.PI * 2 * i) / 36 + (Math.random() - 0.5) * 0.15;
      var speed = 1.8 + Math.random() * 4.4;
      cdState.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        alpha: 1,
        size: 2 + Math.random() * 2.5,
        color: color
      });
    }
  }

  function startFireworks() {
    stopFireworks();
    var canvas = document.getElementById('countdown-fireworks-canvas');
    if (!canvas) return;
    var card = canvas.parentElement;
    canvas.width = card ? card.clientWidth : 800;
    canvas.height = card ? card.clientHeight : 520;
    var ctx = canvas.getContext('2d');
    cdState.fwBurstAt = 0;

    function frame(ts) {
      if (!cdState.open || !cdState.celebrating) return;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (ts - cdState.fwBurstAt > 560) {
        cdState.fwBurstAt = ts;
        spawnFireworkBurst(canvas.width, canvas.height);
      }

      for (var i = cdState.particles.length - 1; i >= 0; i--) {
        var p = cdState.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.055;
        p.alpha -= 0.015;
        if (p.alpha <= 0) {
          cdState.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      cdState.fwRafId = requestAnimationFrame(frame);
    }

    cdState.fwRafId = requestAnimationFrame(frame);
  }

  function triggerCelebration() {
    if (cdState.celebrating) return;
    cdState.celebrating = true;
    var clockEl = document.getElementById('cd-clock');
    var statusEl = document.getElementById('cd-status');
    var yearEl = document.getElementById('cd-year-badge');
    var nextYear = new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);
    if (clockEl) {
      clockEl.classList.remove('cd-final-ten');
      clockEl.classList.add('cd-celebrate-title');
      clockEl.textContent = 'FELIZ ANO NOVO!';
    }
    if (yearEl) yearEl.textContent = String(nextYear);
    if (statusEl) statusEl.textContent = 'Muita paz, alegria e celebração para toda a família!';
    play('airhorn');
    setTimeout(function () { play('win'); }, 450);
    startFireworks();
    if (window.NatalPanelAPI && window.NatalPanelAPI.launchConfetti) {
      window.NatalPanelAPI.launchConfetti();
    }
    if (window.NatalSyncHost) {
      window.NatalSyncHost.setActiveGame({
        type: 'countdown-tv',
        phase: 'celebrate',
        label: 'FELIZ ' + nextYear + '!',
        roundKey: 'cd-celebrate'
      });
    }
  }

  function formatHMS(totalSec) {
    var s = Math.max(0, totalSec);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var rem = s % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(rem).padStart(2, '0');
  }

  function updateCountdownFrame() {
    if (!cdState.open || cdState.celebrating) return;
    var diffMs = cdState.targetTs - Date.now();
    var sec = Math.ceil(diffMs / 1000);
    var clockEl = document.getElementById('cd-clock');
    var statusEl = document.getElementById('cd-status');
    if (!clockEl) return;

    if (sec <= 0) {
      triggerCelebration();
      return;
    }

    if (sec <= 10) {
      clockEl.classList.add('cd-final-ten');
      clockEl.classList.remove('cd-celebrate-title');
      clockEl.textContent = String(sec);
      if (statusEl) statusEl.textContent = 'Contagem final!';
      if (cdState.lastBeepSec !== sec) {
        cdState.lastBeepSec = sec;
        play('heartbeat');
      }
    } else {
      clockEl.classList.remove('cd-final-ten', 'cd-celebrate-title');
      clockEl.textContent = formatHMS(sec);
      if (statusEl) {
        statusEl.textContent = cdState.mode === 'test'
          ? 'Contagem de ensaio (15s) ao vivo'
          : 'Contagem regressiva sincronizada com a virada';
      }
    }

    var syncBucket = sec <= 15 ? sec : Math.floor(sec / 10);
    if (cdState.lastSyncBucket !== syncBucket && window.NatalSyncHost) {
      cdState.lastSyncBucket = syncBucket;
      window.NatalSyncHost.setActiveGame({
        type: 'countdown-tv',
        phase: 'counting',
        targetTs: cdState.targetTs,
        remainingSec: sec,
        label: cdState.mode === 'test' ? 'Ensaio da Virada' : 'Contagem da Virada',
        roundKey: 'cd-counting'
      });
    }
  }

  function setMode(mode) {
    cdState.mode = mode;
    cdState.celebrating = false;
    cdState.lastBeepSec = -1;
    cdState.lastSyncBucket = -1;
    stopFireworks();
    cdState.targetTs = computeTargetTs(mode);

    document.querySelectorAll('[data-cd-mode]').forEach(function (btn) {
      var act = btn.getAttribute('data-cd-mode') === mode;
      btn.classList.toggle('btn-gold', act);
      btn.classList.toggle('btn-ghost', !act);
    });
    var customInp = document.getElementById('cd-custom-time');
    if (customInp) customInp.classList.toggle('hidden', mode !== 'custom');

    var nowYear = new Date().getFullYear();
    var yearBadge = document.getElementById('cd-year-badge');
    if (yearBadge) yearBadge.textContent = nowYear + ' → ' + (nowYear + 1);

    updateCountdownFrame();
  }

  function openCountdownModal() {
    cdState.open = true;
    setMode('midnight');
    if (cdState.tickId) clearInterval(cdState.tickId);
    cdState.tickId = setInterval(updateCountdownFrame, 100);
    if (window.NatalPanelAPI && window.NatalPanelAPI.openModal) {
      window.NatalPanelAPI.openModal('modal-countdown');
    }
  }

  function closeCountdownCleanup() {
    if (!cdState.open) return;
    cdState.open = false;
    cdState.celebrating = false;
    if (cdState.tickId) {
      clearInterval(cdState.tickId);
      cdState.tickId = null;
    }
    stopFireworks();
    if (window.NatalSyncHost) {
      window.NatalSyncHost.clearActiveGame();
    }
  }

  function initExtras() {
    var sbBtn = document.getElementById('btn-soundboard');
    var sbDock = document.getElementById('soundboard-dock');
    var sbClose = document.getElementById('btn-close-soundboard');
    if (sbBtn && sbDock) {
      sbBtn.addEventListener('click', function () {
        sbDock.classList.toggle('hidden');
      });
    }
    if (sbClose && sbDock) {
      sbClose.addEventListener('click', function () {
        sbDock.classList.add('hidden');
      });
    }
    document.querySelectorAll('[data-sfx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.getAttribute('data-sfx');
        play(name);
        btn.classList.add('sfx-playing');
        setTimeout(function () { btn.classList.remove('sfx-playing'); }, 320);
      });
    });

    var cdBtn = document.getElementById('btn-countdown');
    if (cdBtn) cdBtn.addEventListener('click', openCountdownModal);

    document.querySelectorAll('[data-cd-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setMode(btn.getAttribute('data-cd-mode'));
      });
    });

    var customInp = document.getElementById('cd-custom-time');
    if (customInp) {
      customInp.addEventListener('change', function () {
        if (cdState.mode === 'custom') setMode('custom');
      });
    }

    var fsBtn = document.getElementById('cd-fullscreen-btn');
    if (fsBtn) {
      fsBtn.addEventListener('click', function () {
        var modal = document.getElementById('modal-countdown');
        if (!document.fullscreenElement && modal && modal.requestFullscreen) {
          modal.requestFullscreen().catch(function () {});
        } else if (document.exitFullscreen && document.fullscreenElement) {
          document.exitFullscreen().catch(function () {});
        }
      });
    }

    var celBtn = document.getElementById('cd-celebrate-btn');
    if (celBtn) {
      celBtn.addEventListener('click', function () {
        cdState.celebrating = false;
        triggerCelebration();
      });
    }

    var cdModal = document.getElementById('modal-countdown');
    if (cdModal) {
      var obs = new MutationObserver(function () {
        if (!cdModal.classList.contains('open') && cdState.open) {
          closeCountdownCleanup();
        }
      });
      obs.observe(cdModal, { attributes: true, attributeFilter: ['class'] });
    }
  }

  window.PartyCountdown = {
    open: openCountdownModal,
    close: closeCountdownCleanup
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initExtras);
  } else {
    initExtras();
  }
})();
