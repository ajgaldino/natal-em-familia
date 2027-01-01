(function () {
  'use strict';

  var activeCleanup = null;
  var audioCtx = null;

  function getAPI() {
    return window.NatalPanelAPI;
  }

  function loadGP(gameId) {
    var api = getAPI();
    return api && api.loadGameProgress ? api.loadGameProgress(gameId) : null;
  }

  function saveGP(gameId, data) {
    var api = getAPI();
    if (api && api.saveGameProgress) api.saveGameProgress(gameId, data);
  }

  function syncGame(payload) {
    if (window.NatalSyncHost) {
      window.NatalSyncHost.setActiveGame(payload);
    }
  }

  function onPhoneAction(fn) {
    if (window.NatalSyncHost) {
      window.NatalSyncHost.onPlayerAction(fn);
    }
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function getCoupleMembers(couple) {
    if (couple && Array.isArray(couple.members) && couple.members.length) {
      var cleaned = couple.members.map(function (m) { return String(m || '').trim(); }).filter(Boolean);
      if (cleaned.length) return cleaned;
    }
    var name = String((couple && couple.name) || '').trim();
    var parts = name.split(/\s*(?:&|\/|,|\be\b|\+)\s*/i).map(function (s) { return s.trim(); }).filter(Boolean);
    if (parts.length >= 2) {
      return parts;
    }
    return [name || 'Jogador'];
  }

  function parseMemberIdx(slotKey) {
    var parts = String(slotKey || '').split(':');
    return parts.length > 1 ? (Number(parts[1]) || 0) : 0;
  }

  function buildRoundRobinPairs(count) {
    var pairs = [];
    for (var i = 0; i < count; i++) {
      for (var j = i + 1; j < count; j++) {
        pairs.push([i, j]);
      }
    }
    return pairs;
  }

  function buildTurnSlots(couples, mode) {
    var slots = [];
    couples.forEach(function (c) {
      if (mode === 'individual') {
        var members = getCoupleMembers(c);
        members.forEach(function (mName, mIdx) {
          slots.push({ key: c.id + ':' + mIdx, couple: c, memberName: mName, memberIdx: mIdx });
        });
      } else {
        slots.push({ key: c.id, couple: c, memberName: c.name, memberIdx: 0 });
      }
    });
    return slots;
  }

  function ic(name, size) {
    return window.NatalIcons ? window.NatalIcons.svg(name, size || 16) : '';
  }

  function coupleEmblem(c, size) {
    var val = c && c.emoji ? c.emoji : 'star';
    return window.NatalIcons ? window.NatalIcons.couple(val, size || 'md') : escapeHtml(val);
  }

  function medalBadge(rank) {
    return window.NatalIcons ? window.NatalIcons.medal(rank, true) : String(rank) + 'º';
  }

  function renderTurnBanner(opts) {
    var couple = opts.couple || { emoji: 'star', name: 'Casal' };
    var personName = opts.personName && opts.personName !== couple.name ? opts.personName : '';
    var headline = personName || couple.name;
    var eyebrowHtml = opts.eyebrow
      ? '<div class="turn-spotlight-eyebrow">' + escapeHtml(opts.eyebrow) + '</div>'
      : '';
    var coupleHtml = personName
      ? '<div class="turn-spotlight-couple"><span class="turn-spotlight-couple-label">Casal:</span> ' + coupleEmblem(couple, 'sm') + ' <span>' + escapeHtml(couple.name) + '</span></div>'
      : '<div class="turn-spotlight-couple">' + (opts.coupleBadgeHtml || (ic('users', 14) + ' ' + escapeHtml(opts.coupleBadge || 'Turno do Casal'))) + '</div>';
    var rolesHtml = '';
    if (opts.roles && opts.roles.length) {
      rolesHtml = '<div class="turn-spotlight-roles">' + opts.roles.map(function (r) {
        return '<span class="turn-role-chip ' + (r.primary ? 'primary' : '') + '">' + (r.icon ? ic(r.icon, 14) + ' ' : '') + escapeHtml(r.text) + '</span>';
      }).join('') + '</div>';
    }
    return (
      '<div class="turn-spotlight' + (opts.compact ? ' compact' : '') + '">' +
        eyebrowHtml +
        '<div class="turn-spotlight-main">' +
          coupleEmblem(couple, 'lg') +
          '<span class="turn-spotlight-person">' + escapeHtml(headline) + '</span>' +
        '</div>' +
        coupleHtml +
        rolesHtml +
      '</div>'
    );
  }

  // ---------- Som Web Audio ----------
  function ensureAudio() {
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

  function playTone(freq, duration, type) {
    var ctx = ensureAudio();
    if (!ctx) return;
    try {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration + 0.02);
    } catch (e) {}
  }

  function playSuccess() {
    playTone(523.25, 0.12, 'triangle');
    setTimeout(function () { playTone(659.25, 0.16, 'triangle'); }, 90);
  }

  function playError() {
    playTone(190, 0.25, 'sawtooth');
  }

  function playTick() {
    playTone(950, 0.03, 'square');
  }

  function playFanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f, idx) {
      setTimeout(function () { playTone(f, 0.22, 'triangle'); }, idx * 110);
    });
  }

  function cleanup() {
    if (typeof activeCleanup === 'function') {
      activeCleanup();
      activeCleanup = null;
    }
  }

  function applyRankedPodium(gameId, rankedList, defaultPreset) {
    var api = getAPI();
    if (!api || !rankedList.length) return;
    var game = api.getGameById(gameId);
    var preset = (game && Array.isArray(game.pointsPreset) && game.pointsPreset.length === 3)
      ? game.pointsPreset
      : (defaultPreset || [30, 20, 10]);

    var couples = api.getCouples();
    var scoreMap = {};
    couples.forEach(function (c) { scoreMap[c.id] = 0; });

    for (var i = 0; i < rankedList.length; i++) {
      if (i > 0 && rankedList[i].tieKey === rankedList[i - 1].tieKey) {
        scoreMap[rankedList[i].couple.id] = scoreMap[rankedList[i - 1].couple.id];
      } else {
        scoreMap[rankedList[i].couple.id] = preset[i] || 0;
      }
    }
    api.applyGameScores(gameId, scoreMap, true);
  }

  // =========================================================
  // 1. CRAVE OS 10 SEGUNDOS (CRONÔMETRO INVISÍVEL — CASAL OU INTEGRANTE)
  // =========================================================
  function mountTenSeconds(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var game = api.getGameById(gameId);
    var gp = loadGP(gameId) || {};
    var state = {
      phase: gp.phase === 'compare' ? 'compare' : 'turn', // 'turn' | 'compare'
      mode: gp.mode || ((game && game.timerMode === 'individual') ? 'individual' : 'couple'),
      slotIdx: Number(gp.slotIdx) || 0,
      targetSec: Number(gp.targetSec) || 10,
      running: false,
      startedAt: 0,
      rafId: null,
      results: gp.results || {} // { slotKey: { time, diff, signedDiff } }
    };

    function getSlots() {
      return buildTurnSlots(couples, state.mode);
    }

    function getNextPendingIdx(slots) {
      for (var i = 1; i <= slots.length; i++) {
        var idx = (state.slotIdx + i) % slots.length;
        if (!state.results[slots[idx].key]) return idx;
      }
      return -1;
    }

    function allPlayed(slots) {
      return slots.every(function (s) { return Boolean(state.results[s.key]); });
    }

    function getRankedResults(slots) {
      var list = [];
      couples.forEach(function (c) {
        var cSlots = slots.filter(function (s) { return s.couple.id === c.id; });
        var recorded = cSlots.filter(function (s) { return Boolean(state.results[s.key]); });
        if (!recorded.length) return;
        var totalDiff = 0;
        var details = [];
        recorded.forEach(function (s) {
          var r = state.results[s.key];
          totalDiff += r.diff;
          var sign = r.signedDiff >= 0 ? '+' : '-';
          details.push(s.memberName + ': ' + r.time.toFixed(2) + 's (' + sign + r.diff.toFixed(2) + 's)');
        });
        list.push({
          couple: c,
          totalDiff: totalDiff,
          mainDisplay: recorded.length === 1 ? state.results[recorded[0].key].time.toFixed(2) + 's' : 'Erro total: ' + totalDiff.toFixed(2) + 's',
          details: details,
          tieKey: totalDiff.toFixed(2)
        });
      });
      list.sort(function (a, b) { return a.totalDiff - b.totalDiff; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      saveGP(gameId, { phase: state.phase, mode: state.mode, slotIdx: state.slotIdx, targetSec: state.targetSec, results: state.results });
      var slots = getSlots();
      if (state.slotIdx >= slots.length) state.slotIdx = 0;
      var currentSlot = slots[state.slotIdx];
      var currentRes = state.results[currentSlot.key];
      var nextIdx = getNextPendingIdx(slots);
      var doneAll = allPlayed(slots);

      var colsCount = slots.length + 1;
      var stepperHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(' + Math.min(colsCount, 4) + ',minmax(0,1fr));">';
      slots.forEach(function (s, idx) {
        var r = state.results[s.key];
        var cls = '';
        if (state.phase === 'turn' && idx === state.slotIdx) cls = r ? 'cleared' : 'current';
        else if (r) cls = 'cleared';
        stepperHtml += (
          '<button class="cm-step-pill ' + cls + '" type="button" data-ts-goto="' + idx + '" style="cursor:pointer;">' +
            '<strong>' + escapeHtml(s.memberName) + '</strong>' +
            (r ? r.time.toFixed(2) + 's ✓' : 'Aguardando') +
          '</button>'
        );
      });
      stepperHtml += (
        '<button class="cm-step-pill ' + (state.phase === 'compare' ? 'current' : '') + '" type="button" data-ts-compare="1" style="cursor:pointer;">' +
          '<strong>' + ic('trophy', 14) + ' Comparar</strong>' +
          (doneAll ? 'Pronto!' : 'Placar') +
        '</button>'
      );
      stepperHtml += '</div>';

      var stageHtml = '';
      if (state.phase === 'compare') {
        var ranked = getRankedResults(slots);
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhum participante cravou o tempo ainda!</p>' +
              '<button id="ts-back-turn" class="btn btn-gold" type="button">' + ic('arrow-left', 14) + ' Voltar aos Turnos</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var bannerTitle = tied.length > 1
            ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
            : ic('trophy', 16) + ' Melhor Pontaria: ' + escapeHtml(winner.couple.name) + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                '<div class="podium-pts">' + escapeHtml(item.mainDisplay) + '</div>' +
                '<div class="couple-wins">' + item.details.map(escapeHtml).join('<br />') + '<br /><strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + bannerTitle + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="ts-apply" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="ts-reset-round" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Nova Rodada</button>' +
              '</div>' +
              '<div id="ts-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else {
        var clockText = '0.00s';
        var clockClass = 'ts-clock';
        if (state.running) {
          clockText = '??.?? s';
          clockClass += ' is-hidden-mode';
        } else if (currentRes) {
          clockText = currentRes.time.toFixed(2) + 's';
        }

        var actionBtns = '';
        if (state.running) {
          actionBtns = '<button id="ts-btn-toggle" class="btn btn-red" type="button">' + ic('stop', 15) + ' PARAR AGORA (Espaço)</button>';
        } else if (currentRes) {
          actionBtns = (
            (nextIdx !== -1
              ? '<button id="ts-next-couple" class="btn btn-gold" type="button" data-next="' + nextIdx + '">' + ic('arrow-right', 15) + ' Próximo Turno (' + escapeHtml(slots[nextIdx].memberName) + ')</button>'
              : '<button id="ts-go-compare" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Comparar Resultados &amp; Ver Vencedor!</button>') +
            ' <button id="ts-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer tentativa</button>'
          );
        } else {
          actionBtns = '<button id="ts-btn-toggle" class="btn btn-gold" type="button">' + ic('play', 15) + ' INICIAR (Espaço)</button>';
        }

        var diffText = '';
        if (!state.running && currentRes) {
          var sign = currentRes.signedDiff >= 0 ? '+' : '-';
          diffText = '<div class="milestone-note">Meta: ' + state.targetSec + '.00s • Diferença: <strong>' + sign + currentRes.diff.toFixed(2) + 's</strong> ' + (currentRes.diff <= 0.25 ? '• Precisão incrível!' : '') + '</div>';
        }

        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Vez de agora • Turno ' + (state.slotIdx + 1) + ' de ' + slots.length,
              personName: state.mode === 'individual' ? currentSlot.memberName : '',
              couple: currentSlot.couple
            }) +
            '<div class="milestone-note">' + (state.running ? ic('eye-off', 14) + ' Visor oculto! Conte na cabeça e pare perto de ' + state.targetSec + ',00s!' : (currentRes ? 'Tempo registrado!' : 'Aperte Iniciar — o visor some após 3 segundos!')) + '</div>' +
            '<div id="ts-clock-el" class="' + clockClass + '">' + clockText + '</div>' +
            diffText +
            '<div class="taboo-controls" style="margin-top:14px;">' + actionBtns + '</div>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Modo da disputa</label><select id="ts-mode" class="form-control">' +
              '<option value="couple" ' + (state.mode === 'couple' ? 'selected' : '') + '>Casal junto (1 turno/casal)</option>' +
              '<option value="individual" ' + (state.mode === 'individual' ? 'selected' : '') + '>Cada integrante (2 turnos/casal)</option>' +
            '</select></div>' +
            '<div class="form-group"><label>Meta do desafio</label><select id="ts-target" class="form-control">' +
              '<option value="5" ' + (state.targetSec === 5 ? 'selected' : '') + '>5 segundos</option>' +
              '<option value="10" ' + (state.targetSec === 10 ? 'selected' : '') + '>10 segundos</option>' +
              '<option value="15" ' + (state.targetSec === 15 ? 'selected' : '') + '>15 segundos</option>' +
            '</select></div>' +
          '</div>' +
          '<div class="milestone-note">Atalho no turno: tecla <strong>Espaço</strong> inicia e para!</div>' +
        '</div>' +
        stepperHtml +
        stageHtml
      );

      document.getElementById('ts-mode').addEventListener('change', function () {
        if (state.running) return;
        state.mode = this.value;
        state.results = {};
        state.slotIdx = 0;
        state.phase = 'turn';
        render();
      });

      document.getElementById('ts-target').addEventListener('change', function () {
        if (state.running) return;
        state.targetSec = Number(this.value) || 10;
        state.results = {};
        state.slotIdx = 0;
        state.phase = 'turn';
        render();
      });

      body.querySelectorAll('[data-ts-goto]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (state.running) return;
          state.slotIdx = Number(this.getAttribute('data-ts-goto')) || 0;
          state.phase = 'turn';
          render();
        });
      });

      var cmpBtn = body.querySelector('[data-ts-compare]');
      if (cmpBtn) {
        cmpBtn.addEventListener('click', function () {
          if (state.running) return;
          state.phase = 'compare';
          render();
          if (allPlayed(slots) && api.launchConfetti) api.launchConfetti();
        });
      }

      var toggleBtn = document.getElementById('ts-btn-toggle');
      if (toggleBtn) toggleBtn.addEventListener('click', toggle);

      syncGame({
        type: 'ten-seconds',
        gameId: gameId,
        phase: state.phase,
        running: state.running,
        mode: state.mode,
        targetSec: state.targetSec,
        coupleId: currentSlot.couple.id,
        memberIdx: parseMemberIdx(currentSlot.key),
        memberName: currentSlot.memberName,
        hasResult: Boolean(currentRes),
        resultTime: currentRes ? currentRes.time : null,
        roundKey: 'ts-' + state.mode + '-' + currentSlot.key
      });

      var nextBtn = document.getElementById('ts-next-couple');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          state.slotIdx = Number(this.getAttribute('data-next')) || 0;
          state.phase = 'turn';
          render();
        });
      }

      var goCmpBtn = document.getElementById('ts-go-compare');
      if (goCmpBtn) {
        goCmpBtn.addEventListener('click', function () {
          state.phase = 'compare';
          playFanfare();
          render();
          if (api.launchConfetti) api.launchConfetti();
        });
      }

      var retryBtn = document.getElementById('ts-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          delete state.results[currentSlot.key];
          render();
        });
      }

      var backTurnBtn = document.getElementById('ts-back-turn');
      if (backTurnBtn) {
        backTurnBtn.addEventListener('click', function () {
          state.phase = 'turn';
          render();
        });
      }

      var resetRoundBtn = document.getElementById('ts-reset-round');
      if (resetRoundBtn) {
        resetRoundBtn.addEventListener('click', function () {
          state.results = {};
          state.slotIdx = 0;
          state.phase = 'turn';
          render();
        });
      }

      var applyBtn = document.getElementById('ts-apply');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          var ranked = getRankedResults(slots);
          if (!ranked.length) return;
          applyRankedPodium(gameId, ranked);
          var fb = document.getElementById('ts-fb');
          fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }
    }

    function loop() {
      if (!state.running) return;
      var elapsed = (performance.now() - state.startedAt) / 1000;
      var el = document.getElementById('ts-clock-el');
      if (el) {
        if (elapsed < 3) {
          el.textContent = elapsed.toFixed(2) + 's';
          el.classList.remove('is-hidden-mode');
        } else {
          el.textContent = '??.?? s';
          el.classList.add('is-hidden-mode');
        }
      }
      state.rafId = requestAnimationFrame(loop);
    }

    function toggle() {
      if (state.phase !== 'turn') return;
      var slots = getSlots();
      var currentSlot = slots[state.slotIdx];
      if (!state.running) {
        if (state.results[currentSlot.key]) return;
        state.running = true;
        state.startedAt = performance.now();
        playTone(660, 0.1, 'sine');
        render();
        state.rafId = requestAnimationFrame(loop);
      } else {
        state.running = false;
        if (state.rafId) cancelAnimationFrame(state.rafId);
        var elapsed = (performance.now() - state.startedAt) / 1000;
        var signedDiff = elapsed - state.targetSec;
        var diff = Math.abs(signedDiff);
        state.results[currentSlot.key] = { time: elapsed, diff: diff, signedDiff: signedDiff };
        if (diff <= 0.25) {
          playFanfare();
          if (api.launchConfetti) api.launchConfetti();
        } else {
          playSuccess();
        }
        render();
      }
    }

    function onKey(e) {
      if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
        e.preventDefault();
        toggle();
      }
    }
    onPhoneAction(function (act) {
      if (act.actionType !== 'ten_seconds_toggle') return;
      var slots = getSlots();
      var cur = slots[state.slotIdx];
      if (!cur) return;
      var mIdx = parseMemberIdx(cur.key);
      if (act.coupleId === cur.couple.id && (state.mode === 'couple' || act.memberIdx === mIdx)) {
        toggle();
      }
    });
    document.addEventListener('keydown', onKey);
    activeCleanup = function () {
      state.running = false;
      if (state.rafId) cancelAnimationFrame(state.rafId);
      document.removeEventListener('keydown', onKey);
    };
    render();
  }

  // =========================================================
  // FILA PERSISTENTE COM PRIORIDADE PARA NOVAS PALAVRAS
  // =========================================================
  function createPriorityDeckQueue(storageKey, priorityItems, classicItems, getItemId) {
    var byId = {};
    var priorityIds = [];
    var classicIds = [];

    function normKey(item) {
      return String(getItemId(item) || '').trim().toLowerCase();
    }

    priorityItems.forEach(function (item) {
      var id = normKey(item);
      if (id && !byId[id]) {
        byId[id] = item;
        priorityIds.push(id);
      }
    });
    classicItems.forEach(function (item) {
      var id = normKey(item);
      if (id && !byId[id]) {
        byId[id] = item;
        classicIds.push(id);
      }
    });

    var allIds = priorityIds.concat(classicIds);

    function buildFreshOrder() {
      return shuffle(priorityIds).concat(shuffle(classicIds));
    }

    function load() {
      var queue = buildFreshOrder();
      var cursor = 0;
      try {
        var raw = localStorage.getItem(storageKey);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.queue)) {
            var seen = {};
            var valid = [];
            parsed.queue.forEach(function (id) {
              if (byId[id] && !seen[id]) {
                seen[id] = true;
                valid.push(id);
              }
            });
            var cur = Math.max(0, Math.min(Number(parsed.cursor) || 0, valid.length));
            var missingPrio = shuffle(priorityIds.filter(function (id) { return !seen[id]; }));
            var missingClassic = shuffle(classicIds.filter(function (id) { return !seen[id]; }));
            if (missingPrio.length) {
              valid = valid.slice(0, cur).concat(missingPrio).concat(valid.slice(cur));
            }
            if (missingClassic.length) {
              valid = valid.concat(missingClassic);
            }
            queue = valid;
            cursor = cur;
          }
        }
      } catch (e) {}
      return { queue: queue, cursor: cursor };
    }

    var state = load();

    function save() {
      try {
        localStorage.setItem(storageKey, JSON.stringify(state));
      } catch (e) {}
    }

    function drawNext() {
      if (!state.queue.length || state.cursor >= state.queue.length) {
        state.queue = shuffle(allIds);
        state.cursor = 0;
      }
      var id = state.queue[state.cursor];
      state.cursor += 1;
      save();
      return byId[id] || priorityItems[0] || classicItems[0];
    }

    function getStats() {
      return { used: state.cursor, total: state.queue.length };
    }

    function resetQueue() {
      state.queue = buildFreshOrder();
      state.cursor = 0;
      save();
    }

    return {
      drawNext: drawNext,
      getStats: getStats,
      resetQueue: resetQueue
    };
  }

  // =========================================================
  // 2. SENHA / TABU EM FAMÍLIA (+100 NOVAS PRIORITÁRIAS)
  // =========================================================
  var TABOO_PRIORITY_DECK = [
    // Comidas & Bebidas (20)
    { word: 'AÇAÍ', forbid: ['Roxo', 'Tigela', 'Gelado'] },
    { word: 'FEIJOADA', forbid: ['Preto', 'Sábado', 'Porco'] },
    { word: 'PÃO DE QUEIJO', forbid: ['Minas', 'Forno', 'Polvilho'] },
    { word: 'COXINHA', forbid: ['Frango', 'Frito', 'Catupiry'] },
    { word: 'LASANHA', forbid: ['Camada', 'Massa', 'Forno'] },
    { word: 'SUSHI', forbid: ['Japão', 'Peixe', 'Arroz'] },
    { word: 'PASTEL', forbid: ['Feira', 'Caldo de cana', 'Frito'] },
    { word: 'TAPIOCA', forbid: ['Frigideira', 'Goma', 'Nordeste'] },
    { word: 'CUSCUZ', forbid: ['Milho', 'Amarelo', 'Manteiga'] },
    { word: 'PUDIM', forbid: ['Calda', 'Leite condensado', 'Sobremesa'] },
    { word: 'GUARANÁ', forbid: ['Refrigerante', 'Lata', 'Brasil'] },
    { word: 'MELANCIA', forbid: ['Vermelha', 'Semente', 'Fruta'] },
    { word: 'ABACAXI', forbid: ['Coroa', 'Amarelo', 'Ácido'] },
    { word: 'MORANGO', forbid: ['Vermelho', 'Chantilly', 'Fruta'] },
    { word: 'MILHO VERDE', forbid: ['Espiga', 'Pamonha', 'Junina'] },
    { word: 'BOLO DE CENOURA', forbid: ['Cobertura', 'Laranja', 'Chocolate'] },
    { word: 'PANETONE', forbid: ['Fruta', 'Natal', 'Caixa'] },
    { word: 'STROGONOFF', forbid: ['Batata palha', 'Creme de leite', 'Arroz'] },
    { word: 'EMPADA', forbid: ['Massa podre', 'Frango', 'Forminha'] },
    { word: 'MILKSHAKE', forbid: ['Sorvete', 'Canudo', 'Gelado'] },
    // Lugares & Passeios (20)
    { word: 'AEROPORTO', forbid: ['Avião', 'Mala', 'Voo'] },
    { word: 'PADARIA', forbid: ['Pão', 'Café', 'Manhã'] },
    { word: 'FARMÁCIA', forbid: ['Remédio', 'Receita', 'Dor'] },
    { word: 'SHOPPING', forbid: ['Loja', 'Praça de alimentação', 'Escada rolante'] },
    { word: 'ESTÁDIO', forbid: ['Futebol', 'Torcida', 'Campo'] },
    { word: 'FAZENDA', forbid: ['Vaca', 'Roça', 'Cavalo'] },
    { word: 'CACHOEIRA', forbid: ['Água', 'Pedra', 'Queda'] },
    { word: 'PARQUE DE DIVERSÕES', forbid: ['Roda-gigante', 'Montanha-russa', 'Ingresso'] },
    { word: 'ZOOLÓGICO', forbid: ['Animal', 'Jaula', 'Macaco'] },
    { word: 'MUSEU', forbid: ['Quadro', 'Antigo', 'Arte'] },
    { word: 'TEATRO', forbid: ['Palco', 'Peça', 'Ator'] },
    { word: 'CIRCO', forbid: ['Palhaço', 'Lona', 'Malabarista'] },
    { word: 'RODOVIÁRIA', forbid: ['Ônibus', 'Viagem', 'Passagem'] },
    { word: 'POSTO DE GASOLINA', forbid: ['Carro', 'Combustível', 'Bomba'] },
    { word: 'BARBEARIA', forbid: ['Cabelo', 'Navalha', 'Tesoura'] },
    { word: 'SALÃO DE BELEZA', forbid: ['Unha', 'Secador', 'Escova'] },
    { word: 'HOTEL', forbid: ['Quarto', 'Recepção', 'Hóspede'] },
    { word: 'ACAMPAMENTO', forbid: ['Barraca', 'Fogueira', 'Mato'] },
    { word: 'FEIRA LIVRE', forbid: ['Barraca', 'Fruta', 'Pastel'] },
    { word: 'IGREJA', forbid: ['Culto', 'Altar', 'Banco'] },
    // Objetos & Casa (20)
    { word: 'VASSOURA', forbid: ['Varrer', 'Chão', 'Poeira'] },
    { word: 'LIQUIDIFICADOR', forbid: ['Bater', 'Suco', 'Copo'] },
    { word: 'AIR FRYER', forbid: ['Fritar', 'Óleo', 'Batata'] },
    { word: 'CAFETEIRA', forbid: ['Pó', 'Passar', 'Xícara'] },
    { word: 'TORRADEIRA', forbid: ['Pão', 'Quente', 'Fatia'] },
    { word: 'FERRO DE PASSAR', forbid: ['Roupa', 'Amassado', 'Quente'] },
    { word: 'ASPIRADOR DE PÓ', forbid: ['Chão', 'Sugar', 'Tapete'] },
    { word: 'CHUVEIRO', forbid: ['Banho', 'Água', 'Quente'] },
    { word: 'TOALHA', forbid: ['Secar', 'Banho', 'Pano'] },
    { word: 'COBERTOR', forbid: ['Frio', 'Cama', 'Dormir'] },
    { word: 'REDE DE DORMIR', forbid: ['Balançar', 'Varanda', 'Gancho'] },
    { word: 'CADERNO', forbid: ['Folha', 'Escrever', 'Espiral'] },
    { word: 'CANETA', forbid: ['Tinta', 'Escrever', 'Papel'] },
    { word: 'BORRACHA', forbid: ['Apagar', 'Lápis', 'Erro'] },
    { word: 'GRAMPEADOR', forbid: ['Papel', 'Juntar', 'Escritório'] },
    { word: 'MARTELO', forbid: ['Prego', 'Bater', 'Ferramenta'] },
    { word: 'VELA', forbid: ['Fogo', 'Cera', 'Escuro'] },
    { word: 'MALA DE VIAGEM', forbid: ['Rodinha', 'Roupa', 'Aeroporto'] },
    { word: 'CADEADO', forbid: ['Chave', 'Trancar', 'Portão'] },
    { word: 'EXTINTOR', forbid: ['Fogo', 'Incêndio', 'Vermelho'] },
    // Tecnologia, Cultura & Música (20)
    { word: 'WI-FI', forbid: ['Internet', 'Senha', 'Roteador'] },
    { word: 'PIX', forbid: ['Banco', 'Transferir', 'Chave'] },
    { word: 'SELFIE', forbid: ['Foto', 'Celular', 'Frente'] },
    { word: 'MEME', forbid: ['Engraçado', 'Internet', 'Figurinha'] },
    { word: 'PODCAST', forbid: ['Áudio', 'Conversa', 'Episódio'] },
    { word: 'VIDEOGAME', forbid: ['Controle', 'Jogar', 'Console'] },
    { word: 'STREAMING', forbid: ['Série', 'Filme', 'Assinatura'] },
    { word: 'GPS', forbid: ['Mapa', 'Caminho', 'Waze'] },
    { word: 'BLUETOOTH', forbid: ['Sem fio', 'Conectar', 'Parear'] },
    { word: 'DRONE', forbid: ['Voar', 'Câmera', 'Hélice'] },
    { word: 'NOVELA', forbid: ['Capítulo', 'Televisão', 'Atriz'] },
    { word: 'DESENHO ANIMADO', forbid: ['Criança', 'Personagem', 'TV'] },
    { word: 'GIBI', forbid: ['Turma da Mônica', 'Quadrinho', 'Ler'] },
    { word: 'SHOW DE MÚSICA', forbid: ['Palco', 'Cantor', 'Ingresso'] },
    { word: 'BATERIA MUSICAL', forbid: ['Baqueta', 'Prato', 'Ritmo'] },
    { word: 'PIANO', forbid: ['Tecla', 'Branco', 'Preto'] },
    { word: 'SAXOFONE', forbid: ['Sopro', 'Jazz', 'Dourado'] },
    { word: 'MICROFONE', forbid: ['Voz', 'Cantar', 'Alto'] },
    { word: 'IMPRESSORA', forbid: ['Papel', 'Tinta', 'Folha'] },
    { word: 'PEN DRIVE', forbid: ['Arquivo', 'USB', 'Computador'] },
    // Natureza, Esportes & Profissões (20)
    { word: 'ARCO-ÍRIS', forbid: ['Cores', 'Chuva', 'Sol'] },
    { word: 'RELÂMPAGO', forbid: ['Raio', 'Trovão', 'Tempestade'] },
    { word: 'TERREMOTO', forbid: ['Tremer', 'Chão', 'Abalo'] },
    { word: 'VULCÃO', forbid: ['Lava', 'Cratera', 'Erupção'] },
    { word: 'DESERTO', forbid: ['Areia', 'Calor', 'Camelo'] },
    { word: 'FLORESTA', forbid: ['Árvore', 'Verde', 'Mata'] },
    { word: 'PINGUIM', forbid: ['Gelo', 'Ave', 'Frio'] },
    { word: 'GOLFINHO', forbid: ['Mar', 'Saltar', 'Inteligente'] },
    { word: 'BORBOLETA', forbid: ['Asa', 'Lagarta', 'Flor'] },
    { word: 'ELEFANTE', forbid: ['Tromba', 'Orelha', 'Grande'] },
    { word: 'VÔLEI', forbid: ['Rede', 'Saque', 'Praia'] },
    { word: 'BASQUETE', forbid: ['Cesta', 'Quicar', 'Altura'] },
    { word: 'NATAÇÃO', forbid: ['Piscina', 'Braçada', 'Touca'] },
    { word: 'CORRIDA', forbid: ['Tênis', 'Maratona', 'Rápido'] },
    { word: 'SURF', forbid: ['Prancha', 'Onda', 'Mar'] },
    { word: 'BOMBEIRO', forbid: ['Fogo', 'Mangueira', 'Resgate'] },
    { word: 'COZINHEIRO', forbid: ['Panela', 'Tempero', 'Chef'] },
    { word: 'FOTÓGRAFO', forbid: ['Câmera', 'Lente', 'Flash'] },
    { word: 'PILOTO DE AVIÃO', forbid: ['Cabine', 'Voar', 'Comandante'] },
    { word: 'ASTRONAUTA', forbid: ['Espaço', 'Foguete', 'Lua'] }
  ];

  var TABOO_CLASSIC_DECK = [
    { word: 'FOGOS DE ARTIFÍCIO', forbid: ['Céu', 'Barulho', 'Brilho'] },
    { word: 'CONTAGEM REGRESSIVA', forbid: ['Dez', 'Meia-noite', 'Relógio'] },
    { word: 'MEIA-NOITE', forbid: ['Relógio', 'Doze', 'Abraço'] },
    { word: 'BRINDE', forbid: ['Taça', 'Champanhe', 'Saúde'] },
    { word: 'AMIGO OCULTO', forbid: ['Presente', 'Sorteio', 'Secreto'] },
    { word: 'CHURRASCO', forbid: ['Carne', 'Grelha', 'Domingo'] },
    { word: 'SOFÁ', forbid: ['Sala', 'Sentar', 'TV'] },
    { word: 'FESTA SURPRESA', forbid: ['Aniversário', 'Esconder', 'Convidado'] },
    { word: 'BRIGADEIRO', forbid: ['Chocolate', 'Leite condensado', 'Festa'] },
    { word: 'PRAIA', forbid: ['Mar', 'Areia', 'Sol'] },
    { word: 'CAFÉ', forbid: ['Xícara', 'Quente', 'Acordar'] },
    { word: 'PIZZA', forbid: ['Queijo', 'Fatia', 'Forno'] },
    { word: 'FUTEBOL', forbid: ['Bola', 'Gol', 'Campo'] },
    { word: 'ELEVADOR', forbid: ['Prédio', 'Subir', 'Botão'] },
    { word: 'DENTISTA', forbid: ['Dente', 'Boca', 'Consultório'] },
    { word: 'CARNAVAL', forbid: ['Folia', 'Samba', 'Feriado'] },
    { word: 'GUARDA-CHUVA', forbid: ['Chuva', 'Molhar', 'Abrir'] },
    { word: 'BICICLETA', forbid: ['Pedal', 'Duas rodas', 'Guidão'] },
    { word: 'TELEVISÃO', forbid: ['Tela', 'Canal', 'Controle'] },
    { word: 'GELADEIRA', forbid: ['Frio', 'Cozinha', 'Comida'] },
    { word: 'CELULAR', forbid: ['Telefone', 'WhatsApp', 'Tela'] },
    { word: 'AVIÃO', forbid: ['Voar', 'Aeroporto', 'Asas'] },
    { word: 'HOSPITAL', forbid: ['Médico', 'Doente', 'Remédio'] },
    { word: 'ESCOLA', forbid: ['Professor', 'Aluno', 'Aula'] },
    { word: 'SORVETE', forbid: ['Gelado', 'Casquinha', 'Calor'] },
    { word: 'PIPOCA', forbid: ['Cinema', 'Milho', 'Manteiga'] },
    { word: 'VIOLÃO', forbid: ['Corda', 'Música', 'Tocar'] },
    { word: 'CACHORRO', forbid: ['Latir', 'Amigo', 'Osso'] },
    { word: 'GATO', forbid: ['Miar', 'Bigode', 'Felino'] },
    { word: 'DINHEIRO', forbid: ['Carteira', 'Pagar', 'Banco'] },
    { word: 'CASAMENTO', forbid: ['Noiva', 'Aliança', 'Festa'] },
    { word: 'FÉRIAS', forbid: ['Viajar', 'Descansar', 'Trabalho'] },
    { word: 'CAMISETA', forbid: ['Roupa', 'Vestir', 'Manga'] },
    { word: 'ÓCULOS', forbid: ['Olhos', 'Enxergar', 'Lente'] },
    { word: 'RELÓGIO', forbid: ['Hora', 'Pulso', 'Tempo'] },
    { word: 'ESPELHO', forbid: ['Reflexo', 'Vidro', 'Olhar'] },
    { word: 'CHAVE', forbid: ['Porta', 'Abrir', 'Fechadura'] },
    { word: 'TRAVESSEIRO', forbid: ['Cama', 'Dormir', 'Cabeça'] },
    { word: 'ESCOVA DE DENTES', forbid: ['Pasta', 'Boca', 'Banheiro'] },
    { word: 'SUPERMERCADO', forbid: ['Carrinho', 'Compras', 'Caixa'] },
    { word: 'RESTAURANTE', forbid: ['Garçom', 'Cardápio', 'Comer'] },
    { word: 'CINEMA', forbid: ['Filme', 'Pipoca', 'Tela'] },
    { word: 'ACADEMIA', forbid: ['Treinar', 'Peso', 'Músculo'] },
    { word: 'PISCINA', forbid: ['Nadar', 'Água', 'Verão'] },
    { word: 'BIBLIOTECA', forbid: ['Livro', 'Silêncio', 'Ler'] },
    { word: 'CHOCOLATE', forbid: ['Doce', 'Cacau', 'Barra'] },
    { word: 'HAMBÚRGUER', forbid: ['Pão', 'Carne', 'Lanche'] },
    { word: 'FOTO EM FAMÍLIA', forbid: ['Celular', 'Sorrir', 'Câmera'] },
    { word: 'KARAOKÊ', forbid: ['Cantar', 'Microfone', 'Música'] },
    { word: 'BARALHO', forbid: ['Carta', 'Jogo', 'Truco'] },
    { word: 'DOMINÓ', forbid: ['Peça', 'Bolinha', 'Mesa'] },
    { word: 'MICROONDAS', forbid: ['Esquentar', 'Cozinha', 'Minuto'] },
    { word: 'VENTILADOR', forbid: ['Vento', 'Calor', 'Hélice'] },
    { word: 'MOCHILA', forbid: ['Costas', 'Viagem', 'Zíper'] },
    { word: 'PANELA DE PRESSÃO', forbid: ['Feijão', 'Cozinhar', 'Chiado'] },
    { word: 'CHINELO', forbid: ['Pé', 'Dedo', 'Havaianas'] },
    { word: 'SEMÁFORO', forbid: ['Verde', 'Vermelho', 'Trânsito'] },
    { word: 'PASSAPORTE', forbid: ['Viagem', 'Carimbo', 'Aeroporto'] },
    { word: 'BOLO DE ANIVERSÁRIO', forbid: ['Vela', 'Parabéns', 'Festa'] },
    { word: 'DESPERTADOR', forbid: ['Acordar', 'Manhã', 'Barulho'] },
    { word: 'TAPETE', forbid: ['Chão', 'Sala', 'Pisar'] },
    { word: 'CADEIRA', forbid: ['Sentar', 'Mesa', 'Quatro pés'] },
    { word: 'TESOURA', forbid: ['Cortar', 'Papel', 'Dedo'] },
    { word: 'BALÃO DE FESTA', forbid: ['Bexiga', 'Encher', 'Estourar'] },
    { word: 'GUARDA-ROUPA', forbid: ['Armário', 'Cabide', 'Quarto'] },
    { word: 'CONTROLE REMOTO', forbid: ['Pilha', 'Canal', 'Televisão'] },
    { word: 'FONE DE OUVIDO', forbid: ['Música', 'Escutar', 'Bluetooth'] },
    { word: 'CARREGADOR', forbid: ['Bateria', 'Tomada', 'Cabo'] },
    { word: 'CALENDÁRIO', forbid: ['Mês', 'Dia', 'Ano'] },
    { word: 'LANTERNA', forbid: ['Escuro', 'Luz', 'Pilha'] },
    { word: 'MÁQUINA DE LAVAR', forbid: ['Roupa', 'Sabão', 'Água'] },
    { word: 'PISTA DE DANÇA', forbid: ['Música', 'DJ', 'Festa'] },
    { word: 'CAMPEÃO', forbid: ['Primeiro', 'Troféu', 'Vencer'] },
    { word: 'MEDALHA', forbid: ['Ouro', 'Pescoço', 'Pódio'] }
  ];

  var TABOO_DECK = TABOO_PRIORITY_DECK.concat(TABOO_CLASSIC_DECK);

  function mountTaboo(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var deckQueue = createPriorityDeckQueue('natal_v2_taboo_queue_v2', TABOO_PRIORITY_DECK, TABOO_CLASSIC_DECK, function (item) {
      return item.word;
    });
    var gp = loadGP(gameId) || {};
    var state = {
      roundsPerCouple: Number(gp.roundsPerCouple) || 2,
      turnIdx: Number(gp.turnIdx) || 0,
      duration: Number(gp.duration) || 60,
      remaining: Number(gp.duration) || 60,
      phase: gp.phase === 'podium' ? 'podium' : 'idle', // idle | running | turn-done | podium
      privateTv: Boolean(gp.privateTv),
      timerId: null,
      currentCard: null,
      turnScore: 0,
      results: gp.results || {} // { 'coupleId:roundIdx': score }
    };

    function getTurns() {
      var list = [];
      for (var r = 0; r < state.roundsPerCouple; r++) {
        for (var c = 0; c < couples.length; c++) {
          var cp = couples[c];
          var members = getCoupleMembers(cp);
          var guesser = members[r % members.length];
          var giver = members.length === 1 ? 'Todos (Sala)' : members[(r + 1) % members.length];
          list.push({
            key: cp.id + ':' + r,
            roundIdx: r,
            couple: cp,
            guesserName: guesser,
            giverName: giver
          });
        }
      }
      return list;
    }

    function nextCard() {
      state.currentCard = deckQueue.drawNext();
    }

    function stopTimer() {
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = null;
    }

    function finishCurrentTurn() {
      stopTimer();
      var turns = getTurns();
      var cur = turns[state.turnIdx];
      if (cur) state.results[cur.key] = state.turnScore;
      state.phase = 'turn-done';
    }

    function getNextPendingTurnIdx(turns) {
      for (var i = 1; i <= turns.length; i++) {
        var idx = (state.turnIdx + i) % turns.length;
        if (state.results[turns[idx].key] === undefined) return idx;
      }
      return -1;
    }

    function getCoupleBreakdown(cp) {
      var scores = [];
      var sum = 0;
      var playedAny = false;
      for (var r = 0; r < state.roundsPerCouple; r++) {
        var val = state.results[cp.id + ':' + r];
        if (val !== undefined) {
          playedAny = true;
          sum += val;
        }
        scores.push(val);
      }
      return { scores: scores, sum: sum, playedAny: playedAny };
    }

    function getRankedResults() {
      var list = couples.map(function (cp) {
        var bd = getCoupleBreakdown(cp);
        return { couple: cp, sum: bd.sum, scores: bd.scores, playedAny: bd.playedAny, tieKey: String(bd.sum) };
      }).filter(function (x) { return x.playedAny; });

      list.sort(function (a, b) { return b.sum - a.sum; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      if (state.phase !== 'running') {
        saveGP(gameId, { roundsPerCouple: state.roundsPerCouple, turnIdx: state.turnIdx, duration: state.duration, phase: state.phase, privateTv: state.privateTv, results: state.results });
      }
      var turns = getTurns();
      if (state.turnIdx >= turns.length) state.turnIdx = 0;
      var cur = turns[state.turnIdx];
      var card = state.currentCard || TABOO_DECK[0];
      var qStats = deckQueue.getStats();
      var doneCount = turns.filter(function (t) { return state.results[t.key] !== undefined; }).length;
      var nextIdx = getNextPendingTurnIdx(turns);
      var allDone = doneCount === turns.length;

      var pills = couples.map(function (c) {
        var bd = getCoupleBreakdown(c);
        var parts = bd.scores.map(function (v, idx) {
          return 'R' + (idx + 1) + ': ' + (v === undefined ? '—' : v);
        }).join(' • ');
        var isCurrent = state.phase !== 'podium' && cur.couple.id === c.id;
        return (
          '<div class="tv-couple-pill ' + (isCurrent ? 'has-val' : '') + '">' +
            '<strong>' + escapeHtml(c.emoji + ' ' + c.name) + '</strong> (' + bd.sum + ' acertos)<br />' +
            '<span style="font-size:0.78rem;color:var(--text-muted);">' + parts + '</span>' +
          '</div>'
        );
      }).join('');

      var stageHtml = '';
      if (state.phase === 'podium') {
        var ranked = getRankedResults();
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhum turno jogado ainda!</p>' +
              '<button id="tb-back" class="btn btn-gold" type="button">◀ Voltar aos Turnos</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var banner = tied.length > 1
            ? '🤝 Empate no Topo: ' + tied.map(function (t) { return t.couple.emoji + ' ' + t.couple.name; }).join(' & ')
            : '🏆 Campeão do Tabu: ' + winner.couple.emoji + ' ' + winner.couple.name + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var medal = item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : '🥉';
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            var breakdown = item.scores.map(function (v, i) { return 'R' + (i + 1) + ': ' + (v === undefined ? '—' : v); }).join(' • ');
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medal + '</div>' +
                '<div class="podium-name">' + escapeHtml(item.couple.emoji + ' ' + item.couple.name) + '</div>' +
                '<div class="podium-pts">' + item.sum + ' acertos</div>' +
                '<div class="couple-wins">' + breakdown + '<br /><strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + escapeHtml(banner) + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="tb-apply" class="btn btn-gold" type="button">🏆 Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="tb-reset-all" class="btn btn-ghost" type="button">🔁 Nova Disputa</button>' +
              '</div>' +
              '<div id="tb-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else if (state.phase === 'running') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Rodada ' + (cur.roundIdx + 1) + ' de ' + state.roundsPerCouple + ' • Turno ' + (state.turnIdx + 1) + ' de ' + turns.length,
              personName: cur.guesserName,
              couple: cur.couple,
              roles: [
                { icon: 'eye-off', text: 'De costas pra TV: ' + cur.guesserName, primary: true },
                { icon: 'megaphone', text: 'Dá as dicas: ' + cur.giverName }
              ]
            }) +
            '<div class="taboo-card">' +
              (state.privateTv
                ? '<div class="taboo-word" style="font-size:1.35rem;">' + ic('eye-off', 18) + ' Modo Privado: Carta enviada para o celular de ' + escapeHtml(cur.giverName) + '!</div>'
                : '<div class="taboo-word">' + escapeHtml(card.word) + '</div><div class="milestone-note" style="margin-bottom:8px;">PROIBIDO FALAR:</div><div class="taboo-forbid-list">' +
                    card.forbid.map(function (f) { return '<span class="taboo-forbid">' + ic('ban', 12) + ' ' + escapeHtml(f) + '</span>'; }).join('') +
                  '</div>') +
            '</div>' +
            '<div class="taboo-controls">' +
              '<button id="tb-ok" class="btn btn-gold" type="button">' + ic('check', 15) + ' Acertou (+1) →</button>' +
              '<button id="tb-pass" class="btn" type="button">' + ic('skip-forward', 14) + ' Passar ↓</button>' +
              '<button id="tb-foul" class="btn btn-red" type="button">' + ic('ban', 14) + ' Proibida (-1)</button>' +
              '<button id="tb-stop" class="btn btn-ghost" type="button">' + ic('stop', 14) + ' Encerrar Turno</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.phase === 'turn-done') {
        var scoreVal = state.results[cur.key] || 0;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box" style="margin-bottom:10px;">' + ic('clock', 16) + ' Fim do turno de ' + escapeHtml(cur.guesserName) + ' (' + escapeHtml(cur.couple.name) + ')</div>' +
            '<div class="sintonia-question">Placar do turno: <strong>' + scoreVal + (scoreVal === 1 ? ' acerto' : ' acertos') + '</strong>!</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              (nextIdx !== -1
                ? '<button id="tb-next" class="btn btn-gold" type="button" data-next="' + nextIdx + '">' + ic('arrow-right', 15) + ' Próximo Turno (R' + (turns[nextIdx].roundIdx + 1) + ' • ' + escapeHtml(turns[nextIdx].guesserName) + ')</button>'
                : '<button id="tb-go-podium" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Ver Pódio Final!</button>') +
              '<button id="tb-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer este turno</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Rodada ' + (cur.roundIdx + 1) + ' de ' + state.roundsPerCouple + ' • Turno ' + (state.turnIdx + 1) + ' de ' + turns.length,
              personName: cur.guesserName,
              couple: cur.couple,
              roles: [
                { icon: 'eye-off', text: 'De costas pra TV: ' + cur.guesserName, primary: true },
                { icon: 'megaphone', text: 'Dá as dicas: ' + cur.giverName }
              ]
            }) +
            '<p class="game-desc">Quando estiver posicionado de costas para a televisão, clique em Valendo!</p>' +
            '<button id="tb-start" class="btn btn-gold" type="button">' + ic('play', 15) + ' Valendo! (' + state.duration + 's)</button>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Turnos por casal</label><select id="tb-rounds" class="form-control">' +
              '<option value="2" ' + (state.roundsPerCouple === 2 ? 'selected' : '') + '>2 turnos/casal (cada um vai 1x)</option>' +
              '<option value="1" ' + (state.roundsPerCouple === 1 ? 'selected' : '') + '>1 turno/casal (rápido)</option>' +
            '</select></div>' +
            '<div class="form-group"><label>Tempo</label><select id="tb-dur" class="form-control">' +
              '<option value="45" ' + (state.duration === 45 ? 'selected' : '') + '>45s</option>' +
              '<option value="60" ' + (state.duration === 60 ? 'selected' : '') + '>60s</option>' +
              '<option value="90" ' + (state.duration === 90 ? 'selected' : '') + '>90s</option>' +
            '</select></div>' +
            '<button id="tb-podium-btn" class="btn btn-sm ' + (allDone ? 'btn-gold' : '') + '" type="button">' + ic('trophy', 14) + ' ' + (state.phase === 'podium' ? 'Voltar' : 'Ver Pódio') + '</button>' +
            '<label class="btn btn-sm btn-ghost" style="cursor:pointer;"><input id="tb-priv" type="checkbox" ' + (state.privateTv ? 'checked' : '') + ' /> Carta só no celular</label>' +
            '<span class="milestone-note">Fila: ' + qStats.used + '/' + qStats.total + '</span>' +
            '<button id="tb-reset-queue" class="btn btn-sm btn-ghost" type="button" title="Reiniciar fila colocando novas palavras no início">' + ic('rotate-ccw', 13) + ' Fila</button>' +
          '</div>' +
          '<div class="cm-timer-text" id="tb-clock">' + (state.phase === 'running' ? state.remaining + 's • Pontos: ' + state.turnScore : doneCount + '/' + turns.length + ' turnos') + '</div>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar Acumulado (' + state.roundsPerCouple + (state.roundsPerCouple === 1 ? ' turno' : ' turnos') + '/casal)</h4></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
        '</div>'
      );

      document.getElementById('tb-reset-queue').addEventListener('click', function () {
        if (state.phase === 'running') return;
        deckQueue.resetQueue();
        state.currentCard = null;
        render();
      });

      document.getElementById('tb-rounds').addEventListener('change', function () {
        if (state.phase === 'running') return;
        state.roundsPerCouple = Number(this.value) || 2;
        state.results = {};
        state.turnIdx = 0;
        state.phase = 'idle';
        render();
      });

      var privEl = document.getElementById('tb-priv');
      if (privEl) privEl.addEventListener('change', function () { state.privateTv = this.checked; render(); });

      syncGame({
        type: 'taboo-tv',
        gameId: gameId,
        title: 'Senha / Tabu em Família',
        phase: state.phase,
        activeCoupleName: cur.couple.name,
        secretTarget: { coupleId: cur.couple.id, memberIdx: (cur.roundIdx + 1) % 2 },
        word: state.phase === 'running' ? card.word : '',
        forbid: state.phase === 'running' ? card.forbid : [],
        roundKey: 'tb-' + cur.key
      });

      document.getElementById('tb-dur').addEventListener('change', function () {
        state.duration = Number(this.value) || 60;
        if (state.phase === 'idle') { state.remaining = state.duration; render(); }
      });

      document.getElementById('tb-podium-btn').addEventListener('click', function () {
        if (state.phase === 'running') return;
        state.phase = state.phase === 'podium' ? 'idle' : 'podium';
        render();
      });

      function startTurn() {
        stopTimer();
        state.turnScore = 0;
        state.remaining = state.duration;
        state.phase = 'running';
        nextCard();
        render();
        state.timerId = setInterval(function () {
          state.remaining -= 1;
          var clk = document.getElementById('tb-clock');
          if (clk) clk.textContent = state.remaining + 's • Pontos: ' + state.turnScore;
          if (state.remaining <= 0) {
            finishCurrentTurn();
            if (api.playBeep) api.playBeep();
            render();
          }
        }, 1000);
      }

      if (state.phase === 'running') {
        document.getElementById('tb-ok').addEventListener('click', function () {
          state.turnScore += 1;
          playSuccess();
          nextCard();
          render();
        });
        document.getElementById('tb-pass').addEventListener('click', function () {
          playTick();
          nextCard();
          render();
        });
        document.getElementById('tb-foul').addEventListener('click', function () {
          state.turnScore = Math.max(0, state.turnScore - 1);
          playError();
          nextCard();
          render();
        });
        document.getElementById('tb-stop').addEventListener('click', function () {
          finishCurrentTurn();
          render();
        });
      } else if (state.phase === 'turn-done') {
        var nextBtn = document.getElementById('tb-next');
        if (nextBtn) {
          nextBtn.addEventListener('click', function () {
            state.turnIdx = Number(this.getAttribute('data-next')) || 0;
            state.phase = 'idle';
            render();
          });
        }
        var goPodBtn = document.getElementById('tb-go-podium');
        if (goPodBtn) {
          goPodBtn.addEventListener('click', function () {
            state.phase = 'podium';
            playFanfare();
            render();
            if (api.launchConfetti) api.launchConfetti();
          });
        }
        document.getElementById('tb-retry').addEventListener('click', function () {
          delete state.results[cur.key];
          state.phase = 'idle';
          render();
        });
      } else if (state.phase === 'podium') {
        var backBtn = document.getElementById('tb-back');
        if (backBtn) backBtn.addEventListener('click', function () { state.phase = 'idle'; render(); });
        var resetAllBtn = document.getElementById('tb-reset-all');
        if (resetAllBtn) {
          resetAllBtn.addEventListener('click', function () {
            state.results = {};
            state.turnIdx = 0;
            state.phase = 'idle';
            render();
          });
        }
        var applyBtn = document.getElementById('tb-apply');
        if (applyBtn) {
          applyBtn.addEventListener('click', function () {
            var ranked = getRankedResults();
            if (!ranked.length) return;
            applyRankedPodium(gameId, ranked);
            var fb = document.getElementById('tb-fb');
            fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
            fb.classList.remove('hidden');
          });
        }
      } else {
        document.getElementById('tb-start').addEventListener('click', startTurn);
      }
    }

    function onKey(e) {
      if (state.phase !== 'running') return;
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        state.turnScore += 1;
        playSuccess();
        nextCard();
        render();
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        playTick();
        nextCard();
        render();
      }
    }
    onPhoneAction(function (act) {
      if (act.actionType !== 'taboo_action' || state.phase !== 'running') return;
      var turns = getTurns();
      var cur = turns[state.turnIdx];
      if (!cur || act.coupleId !== cur.couple.id || act.memberIdx !== ((cur.roundIdx + 1) % 2)) return;
      var a = act.payload && act.payload.act;
      if (a === 'ok') {
        state.turnScore += 1;
        playSuccess();
        nextCard();
        render();
      } else if (a === 'pass') {
        playTick();
        nextCard();
        render();
      }
    });
    document.addEventListener('keydown', onKey);

    activeCleanup = function () {
      stopTimer();
      document.removeEventListener('keydown', onKey);
    };
    render();
  }

  // =========================================================
  // 3. ADIVINHE PELO EMOJI (FILMES & SÉRIES +70 PRIORITÁRIOS)
  // =========================================================
  var EMOJI_PRIORITY_DECK = [
    // Filmes Populares (45)
    { type: 'Filme', emojis: '💖 👠 🚗 👱‍♀️', answer: 'Barbie', hint: 'Boneca famosa no mundo cor-de-rosa' },
    { type: 'Filme', emojis: '💥 🧪 🎩 🕰️', answer: 'Oppenheimer', hint: 'Cientista criador da bomba atômica' },
    { type: 'Filme', emojis: '💊 🔴 🔵 🕶️', answer: 'Matrix', hint: 'Neo escolhe a pílula vermelha ou azul' },
    { type: 'Filme', emojis: '⚡ 🚗 🕰️ 👨‍🔬', answer: 'De Volta para o Futuro', hint: 'DeLorean viajando no tempo' },
    { type: 'Filme', emojis: '🏃‍♂️ 🍫 🪶 🪑', answer: 'Forrest Gump', hint: 'A vida é como uma caixa de chocolates' },
    { type: 'Filme', emojis: '⚔️ 🏛️ 🛡️ 🦁', answer: 'Gladiador', hint: 'General romano na arena do Coliseu' },
    { type: 'Filme', emojis: '❄️ 🐿️ 🌰 🦣', answer: 'A Era do Gelo', hint: 'Mamute, preguiça e o esquilo atrás da noz' },
    { type: 'Filme', emojis: '🦁 🦓 🦒 🐧', answer: 'Madagascar', hint: 'Animais do zoológico que vão para a ilha' },
    { type: 'Filme', emojis: '🐼 🥟 🥋 🐉', answer: 'Kung Fu Panda', hint: 'Urso gordinho que vira o Dragão Guerreiro' },
    { type: 'Filme', emojis: '💛 👓 🍌 😈', answer: 'Meu Malvado Favorito', hint: 'Gru e os Minions' },
    { type: 'Filme', emojis: '👁️ 🚪 😱 🔵', answer: 'Monstros S.A.', hint: 'Sulley e Mike coletando sustos e risadas' },
    { type: 'Filme', emojis: '🦸‍♂️ 🦸‍♀️ 👶 🔥', answer: 'Os Incríveis', hint: 'Família de super-heróis de uniforme vermelho' },
    { type: 'Filme', emojis: '🏎️ ⚡ 🏆 🛣️', answer: 'Carros', hint: 'Relâmpago McQueen na Copa Pistão' },
    { type: 'Filme', emojis: '🏹 🐻 🔴 🏰', answer: 'Valente', hint: 'Princesa arqueira ruiva da Escócia' },
    { type: 'Filme', emojis: '🌊 ⛵ 🐓 🌺', answer: 'Moana', hint: 'Garota que cruza o oceano com Maui' },
    { type: 'Filme', emojis: '🦋 🏠 🕯️ 🌺', answer: 'Encanto', hint: 'Família Madrigal e não falamos do Bruno' },
    { type: 'Filme', emojis: '🎸 💀 🌼 🇲🇽', answer: 'Viva — A Vida é uma Festa', hint: 'Garoto músico no Dia dos Mortos' },
    { type: 'Filme', emojis: '🤖 🌱 🚀 🗑️', answer: 'WALL-E', hint: 'Robô solitário limpando a Terra' },
    { type: 'Filme', emojis: '⚔️ 🐉 🏮 🌸', answer: 'Mulan', hint: 'Guerreira chinesa disfarçada de soldado' },
    { type: 'Filme', emojis: '👠 🎃 🕛 👑', answer: 'Cinderela', hint: 'Sapatinho de cristal perdido à meia-noite' },
    { type: 'Filme', emojis: '🍎 🪞 👸 ⛏️', answer: 'Branca de Neve', hint: 'Maçã envenenada e sete anões' },
    { type: 'Filme', emojis: '🤥 🪵 🐋 🧚', answer: 'Pinóquio', hint: 'Boneco de madeira cujo nariz cresce' },
    { type: 'Filme', emojis: '🧚 ✨ 🐊 🏴‍☠️', answer: 'Peter Pan', hint: 'Terra do Nunca e Capitão Gancho' },
    { type: 'Filme', emojis: '🌴 🦍 🧗‍♂️ 🌿', answer: 'Tarzan', hint: 'Menino criado por gorilas na selva' },
    { type: 'Filme', emojis: '💪 ⚡ 🏛️ 🔥', answer: 'Hércules', hint: 'Semideus forte da mitologia grega' },
    { type: 'Filme', emojis: '🧜‍♀️ 🦀 🐠 🐚', answer: 'A Pequena Sereia', hint: 'Ariel e o caranguejo Sebastião' },
    { type: 'Filme', emojis: '🌪️ 👠 🧠 ❤️', answer: 'O Mágico de Oz', hint: 'Estrada de tijolos amarelos' },
    { type: 'Filme', emojis: '🍫 🏭 🎫 🎩', answer: 'A Fantástica Fábrica de Chocolate', hint: 'Bilhete dourado de Willy Wonka' },
    { type: 'Filme', emojis: '🎲 🌴 🦏 🥁', answer: 'Jumanji', hint: 'Jogo de tabuleiro que vira realidade' },
    { type: 'Filme', emojis: '💚 🎭 🌪️ 🐶', answer: 'O Máskara', hint: 'Sujeito tímido vira figura verde maluca' },
    { type: 'Filme', emojis: '👯‍♀️ 💼 💄 🚓', answer: 'As Branquelas', hint: 'Dois agentes do FBI disfarçados de patricinhas' },
    { type: 'Filme', emojis: '👩 🧹 😂 ❤️', answer: 'Minha Mãe é uma Peça', hint: 'Dona Hermínia e seus filhos' },
    { type: 'Filme', emojis: '💀 🚔 🔫 🇧🇷', answer: 'Tropa de Elite', hint: 'Capitão Nascimento no BOPE' },
    { type: 'Filme', emojis: '📸 🔫 ⚽ 🇧🇷', answer: 'Cidade de Deus', hint: 'Buscapé fotografando a favela carioca' },
    { type: 'Filme', emojis: '🤠 🥖 🐶 ⛪', answer: 'O Auto da Compadecida', hint: 'João Grilo e Chicó no sertão' },
    { type: 'Filme', emojis: '💍 🌋 🧙‍♂️ 🧝', answer: 'O Senhor dos Anéis', hint: 'Meu precioso rumo à Montanha da Perdição' },
    { type: 'Filme', emojis: '🌌 ⚔️ 🤖 ⭐', answer: 'Star Wars', hint: 'Que a Força esteja com você' },
    { type: 'Filme', emojis: '🤠 🐍 💎 🏛️', answer: 'Indiana Jones', hint: 'Arqueólogo de chapéu e chicote' },
    { type: 'Filme', emojis: '🥊 🏃‍♂️ 🏆 🇺🇸', answer: 'Rocky', hint: 'Lutador subindo as escadas na Filadélfia' },
    { type: 'Filme', emojis: '🃏 🤡 🕺 🌆', answer: 'Coringa', hint: 'Vilão palhaço dançando na escadaria' },
    { type: 'Filme', emojis: '🐾 💜 👑 🛡️', answer: 'Pantera Negra', hint: 'Wakanda para sempre!' },
    { type: 'Filme', emojis: '🤖 🔴 💛 🚀', answer: 'Homem de Ferro', hint: 'Armadura tecnológica de Tony Stark' },
    { type: 'Filme', emojis: '🧙‍♂️ 🌀 ⏰ 🧤', answer: 'Doutor Estranho', hint: 'Mago que abre portais no multiverso' },
    { type: 'Filme', emojis: '🚀 🦝 🌳 🎧', answer: 'Guardiões da Galáxia', hint: 'Senhor das Estrelas, Rocket e Groot' },
    { type: 'Filme', emojis: '🚀 🕳️ ⏰ 🌌', answer: 'Interestelar', hint: 'Viagem espacial perto de um buraco negro' },
    // Séries Populares (25)
    { type: 'Série', emojis: '📄 👔 ☕ 😂', answer: 'The Office', hint: 'Escritório de papel de Michael Scott' },
    { type: 'Série', emojis: '🚔 😂 🍩 🕵️', answer: 'Brooklyn Nine-Nine', hint: 'Delegacia divertida de Jake Peralta' },
    { type: 'Série', emojis: '🚲 💵 👦🏽 📚', answer: 'Todo Mundo Odeia o Chris', hint: 'Carinha que mora logo ali' },
    { type: 'Série', emojis: '👨‍👩‍👧‍👦 🛋️ 😂 🏠', answer: 'Eu, a Patroa e as Crianças', hint: 'Michael Kyle e sua família' },
    { type: 'Série', emojis: '👑 🎧 🏀 🌴', answer: 'Um Maluco no Pedaço', hint: 'Will Smith na mansão de Bel-Air' },
    { type: 'Série', emojis: '☂️ 💛 🍺 🎺', answer: 'How I Met Your Mother', hint: 'Ted contando como conheceu a mãe' },
    { type: 'Série', emojis: '🧪 🤓 ⚛️ 🛋️', answer: 'The Big Bang Theory', hint: 'Sheldon Cooper e Bazinga!' },
    { type: 'Série', emojis: '👨‍👩‍👧‍👦 🎥 😂 🏡', answer: 'Modern Family', hint: 'Três famílias ligadas em formato documentário' },
    { type: 'Série', emojis: '🎩 🚬 🐎 🥃', answer: 'Peaky Blinders', hint: 'Família Shelby em Birmingham' },
    { type: 'Série', emojis: '🪓 🛡️ ⛵ ❄️', answer: 'Vikings', hint: 'Guerreiros nórdicos liderados por Ragnar' },
    { type: 'Série', emojis: '🍄 🎸 🧟‍♂️ 👧', answer: 'The Last of Us', hint: 'Joel e Ellie atravessando os EUA' },
    { type: 'Série', emojis: '🪖 🚀 💚 👶', answer: 'The Mandalorian', hint: 'Caçador de recompensas e Baby Yoda' },
    { type: 'Série', emojis: '🦸‍♂️ 💥 😈 🇺🇸', answer: 'The Boys', hint: 'Super-heróis corruptos enfrentados por Bruto' },
    { type: 'Série', emojis: '🕰️ 🕳️ 🌧️ 🇩🇪', answer: 'Dark', hint: 'Viagem no tempo em 33 anos na Alemanha' },
    { type: 'Série', emojis: '📱 🖤 👁️ 🤖', answer: 'Black Mirror', hint: 'Tecnologia e futuro sombrio em cada episódio' },
    { type: 'Série', emojis: '🔍 🎻 🎩 🇬🇧', answer: 'Sherlock', hint: 'Detetive brilhante da Baker Street' },
    { type: 'Série', emojis: '⛓️ 🗺️ 🏃‍♂️ 🏢', answer: 'Prison Break', hint: 'Plano tatuado no corpo para fugir da prisão' },
    { type: 'Série', emojis: '✈️ 🏝️ 🐻‍❄️ ❓', answer: 'Lost', hint: 'Sobreviventes de voo em ilha misteriosa' },
    { type: 'Série', emojis: '🏥 💊 🦯 😠', answer: 'House', hint: 'Médico genioso de bengala e sarcasmo' },
    { type: 'Série', emojis: '🥋 🐍 🏆 🔥', answer: 'Cobra Kai', hint: 'Continuação da rivalidade de Karatê' },
    { type: 'Série', emojis: '🎩 💎 🗼 🕵️‍♂️', answer: 'Lupin', hint: 'Ladrão cavalheiro em Paris' },
    { type: 'Série', emojis: '💵 🇨🇴 🚔 ✈️', answer: 'Narcos', hint: 'Cartéis na Colômbia nos anos 80' },
    { type: 'Série', emojis: '🍩 💛 🛋️ 📺', answer: 'Os Simpsons', hint: 'Família amarela de Springfield' },
    { type: 'Série', emojis: '🧽 🍍 🦀 🌊', answer: 'Bob Esponja', hint: 'Calça Quadrada na Fenda do Bikini' },
    { type: 'Série', emojis: '❤️ 🔨 🐜 🦸‍♂️', answer: 'Chapolin Colorado', hint: 'Não contavam com minha astúcia!' }
  ];

  var EMOJI_CLASSIC_DECK = [
    { type: 'Filme', emojis: '🏠 😱 👦 ✨', answer: 'Esqueceram de Mim', hint: 'Garoto sozinho em casa defendendo de ladrões' },
    { type: 'Filme', emojis: '🦁 👑 🌅 🐒', answer: 'O Rei Leão', hint: 'Hakuna Matata' },
    { type: 'Filme', emojis: '🧙‍♂️ ⚡ 🦉 🏰', answer: 'Harry Potter', hint: 'Bruxo de óculos na escola de magia' },
    { type: 'Filme', emojis: '🕷️ 🧑 🕸️ 🏙️', answer: 'Homem-Aranha', hint: 'Herói que solta teia pelos prédios' },
    { type: 'Filme', emojis: '🚢 ❄️ 💔 🌊', answer: 'Titanic', hint: 'Navio famoso que bateu no iceberg' },
    { type: 'Filme', emojis: '🐠 🔍 🌊 🧡', answer: 'Procurando Nemo', hint: 'Peixinho-palhaço perdido no oceano' },
    { type: 'Filme', emojis: '⛄ ❄️ 👸 🎵', answer: 'Frozen', hint: 'Livre estou!' },
    { type: 'Filme', emojis: '🤠 🚀 🧸 👧', answer: 'Toy Story', hint: 'Brinquedos que ganham vida (Woody e Buzz)' },
    { type: 'Filme', emojis: '🟢 👹 🐴 👑', answer: 'Shrek', hint: 'Ogro verde que mora no pântano' },
    { type: 'Filme', emojis: '🦖 🌴 🚙 🧬', answer: 'Jurassic Park', hint: 'Parque dos dinossauros' },
    { type: 'Filme', emojis: '🏎️ 🔥 💨 🛣️', answer: 'Velozes e Furiosos', hint: 'Corridas de carro e família' },
    { type: 'Filme', emojis: '🦇 🌃 🃏 🚗', answer: 'Batman', hint: 'Cavaleiro das Trevas em Gotham' },
    { type: 'Filme', emojis: '🛡️ ⚡ 🔨 🟢', answer: 'Os Vingadores', hint: 'Equipe de super-heróis da Marvel' },
    { type: 'Filme', emojis: '🦈 🌊 🏖️ 😱', answer: 'Tubarão', hint: 'Clássico de suspense no mar' },
    { type: 'Filme', emojis: '🎈 🏠 👴 👦', answer: 'Up — Altas Aventuras', hint: 'Casa voando com milhares de balões' },
    { type: 'Filme', emojis: '🐀 👨‍🍳 🍲 🗼', answer: 'Ratatouille', hint: 'Ratinho cozinheiro em Paris' },
    { type: 'Filme', emojis: '🧠 😊 😢 😡', answer: 'Divertida Mente', hint: 'As emoções dentro da cabeça de Riley' },
    { type: 'Filme', emojis: '🌹 🦁 👸 🕰️', answer: 'A Bela e a Fera', hint: 'Castelo encantado com objetos falantes' },
    { type: 'Filme', emojis: '🧞‍♂️ 🪔 🐒 🕌', answer: 'Aladdin', hint: 'Lâmpada mágica e tapete voador' },
    { type: 'Filme', emojis: '🏴‍☠️ ⚓ 🧭 🚢', answer: 'Piratas do Caribe', hint: 'Capitão Jack Sparrow' },
    { type: 'Filme', emojis: '🔵 🌿 🏹 🌌', answer: 'Avatar', hint: 'Planeta Pandora e povo Na\'vi' },
    { type: 'Filme', emojis: '🥋 👦 🧹 🏆', answer: 'Karate Kid', hint: 'Bota casaco, tira casaco' },
    { type: 'Filme', emojis: '🕶️ 🎩 🌹 💼', answer: 'O Poderoso Chefão', hint: 'Clássico sobre a máfia italiana' },
    { type: 'Filme', emojis: '🚲 🌕 👉 👽', answer: 'E.T. — O Extraterrestre', hint: 'Bicicleta voando na frente da lua' },
    { type: 'Série', emojis: '🎭 💰 🏦 🇪🇸', answer: 'La Casa de Papel', hint: 'Assalto com máscaras de Dalí e macacão vermelho' },
    { type: 'Série', emojis: '🚲 💡 🧇 👾', answer: 'Stranger Things', hint: 'Mundo Invertido e Eleven' },
    { type: 'Série', emojis: '🟢 🔺 ⭕ 🦑', answer: 'Round 6', hint: 'Jogos infantis valendo prêmio bilionário' },
    { type: 'Série', emojis: '🛢️ 🧢 🥪 😢', answer: 'Chaves', hint: 'Menino do barril na vila' },
    { type: 'Série', emojis: '☕ 🛋️ 🦞 🔑', answer: 'Friends', hint: '6 amigos em Nova York e o Central Perk' },
    { type: 'Série', emojis: '🏥 🩺 ❤️ 🚑', answer: 'Grey\'s Anatomy', hint: 'Drama médico no hospital de Seattle' },
    { type: 'Série', emojis: '🧪 👨‍🔬 🚐 💎', answer: 'Breaking Bad', hint: 'Professor de química no deserto' },
    { type: 'Série', emojis: '🧟 🔫 🤠 🩸', answer: 'The Walking Dead', hint: 'Sobreviventes em um apocalipse zumbi' },
    { type: 'Série', emojis: '🐉 ❄️ ⚔️ 👑', answer: 'Game of Thrones', hint: 'O inverno está chegando e Trono de Ferro' },
    { type: 'Série', emojis: '👑 💌 🎻 🫖', answer: 'Bridgerton', hint: 'Romances e bailes da alta sociedade' },
    { type: 'Série', emojis: '🖤 🕷️ 🎹 🖐️', answer: 'Wandinha', hint: 'Garota da família Addams e o Mãozinha' },
    { type: 'Série', emojis: '♟️ 👧 💊 🏆', answer: 'O Gambito da Rainha', hint: 'Prodígio do xadrez' }
  ];

  var EMOJI_DECK = EMOJI_PRIORITY_DECK.concat(EMOJI_CLASSIC_DECK);

  function mountEmojiQuiz(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var deckQueue = createPriorityDeckQueue('natal_v2_emoji_queue_v2', EMOJI_PRIORITY_DECK, EMOJI_CLASSIC_DECK, function (item) {
      return item.answer;
    });

    var gp = loadGP(gameId) || {};
    var state = {
      coupleIdx: Number(gp.coupleIdx) || 0,
      perCouple: Number(gp.perCouple) || 5,
      step: Number(gp.step) || 0,
      hintShown: false,
      answerShown: false,
      dealt: gp.dealt || {}, // { coupleId: [puzzle...] }
      // { coupleId: { scores: [10|5|0|...], done: false } }
      turns: gp.turns || {}
    };

    function getCouplePuzzles(cIdx) {
      var cp = couples[cIdx];
      if (!cp) return [];
      if (!state.dealt[cp.id]) state.dealt[cp.id] = [];
      while (state.dealt[cp.id].length < state.perCouple) {
        state.dealt[cp.id].push(deckQueue.drawNext());
      }
      return state.dealt[cp.id].slice(0, state.perCouple);
    }

    function getTurn(coupleId) {
      if (!state.turns[coupleId]) {
        state.turns[coupleId] = { scores: [], done: false };
      }
      return state.turns[coupleId];
    }

    function getCoupleTotal(coupleId) {
      var t = state.turns[coupleId];
      if (!t) return 0;
      return t.scores.reduce(function (acc, v) { return acc + (Number(v) || 0); }, 0);
    }

    function getCoupleHits(coupleId) {
      var t = state.turns[coupleId];
      if (!t) return 0;
      return t.scores.filter(function (v) { return v > 0; }).length;
    }

    function getNextPendingCoupleIdx() {
      for (var i = 0; i < couples.length; i++) {
        var idx = (state.coupleIdx + 1 + i) % couples.length;
        if (!getTurn(couples[idx].id).done) return idx;
      }
      return -1;
    }

    function render() {
      saveGP(gameId, { coupleIdx: state.coupleIdx, perCouple: state.perCouple, step: state.step, dealt: state.dealt, turns: state.turns });
      var currentCouple = couples[state.coupleIdx];
      var turn = getTurn(currentCouple.id);
      var list = getCouplePuzzles(state.coupleIdx);
      var total = list.length;

      var coupleOpts = couples.map(function (c, idx) {
        return '<option value="' + idx + '" ' + (idx === state.coupleIdx ? 'selected' : '') + '>' + escapeHtml(c.name) + '</option>';
      }).join('');

      var stageHtml = '';
      if (turn.done) {
        var hits = getCoupleHits(currentCouple.id);
        var pts = getCoupleTotal(currentCouple.id);
        var nextIdx = getNextPendingCoupleIdx();
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box">' + ic('check-circle', 16) + ' Turno concluído: ' + escapeHtml(currentCouple.name) + '</div>' +
            '<div class="sintonia-question">' + hits + ' de ' + total + ' acertos — <strong>' + pts + ' pontos!</strong></div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              (nextIdx !== -1
                ? '<button id="eq-next-couple" class="btn btn-gold" type="button" data-next-idx="' + nextIdx + '">' + ic('arrow-right', 15) + ' Chamar Próximo Casal (' + escapeHtml(couples[nextIdx].name) + ')</button>'
                : '') +
              '<button id="eq-redo" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer turno deste casal</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        var item = list[state.step] || list[0];
        var ptsWorth = state.hintShown ? 5 : 10;
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Vez do Casal • Enigma ' + (state.step + 1) + ' de ' + total + ' • ' + item.type,
              couple: currentCouple,
              coupleBadgeHtml: ic('film', 14) + ' Filmes & Séries'
            }) +
            '<div class="emoji-stage">' + escapeHtml(item.emojis) + '</div>' +
            (state.hintShown ? '<p class="game-scoring-note" style="max-width:460px;margin:0 auto 10px;">' + ic('sparkles', 14) + ' Dica: ' + escapeHtml(item.hint) + '</p>' : '') +
            (state.answerShown ? '<div class="emoji-answer-box">' + ic('check-circle', 16) + ' ' + escapeHtml(item.answer) + '</div>' : '') +
            '<div class="taboo-controls" style="margin-top:10px;">' +
              (!state.hintShown ? '<button id="eq-hint" class="btn btn-sm" type="button">' + ic('sparkles', 14) + ' Mostrar Dica (vale 5 pts)</button>' : '') +
              (!state.answerShown ? '<button id="eq-reveal" class="btn btn-sm" type="button">' + ic('eye', 14) + ' Revelar Resposta</button>' : '') +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="eq-hit" class="btn btn-gold" type="button">' + ic('check', 15) + ' Acertou! (+' + ptsWorth + ' pts)</button>' +
              '<button id="eq-miss" class="btn btn-red" type="button">' + ic('x-circle', 15) + ' Errou / Passar (0 pts)</button>' +
            '</div>' +
            (state.step > 0
              ? '<div style="margin-top:12px;"><button id="eq-back" class="btn btn-sm btn-ghost" type="button">' + ic('arrow-left', 14) + ' Enigma anterior</button></div>'
              : '') +
          '</div>'
        );
      }

      var pills = couples.map(function (c) {
        var t = state.turns[c.id];
        var hits = getCoupleHits(c.id);
        var pts = getCoupleTotal(c.id);
        var label = t && (t.done || t.scores.length > 0)
          ? hits + '/' + state.perCouple + ' acertos • ' + pts + ' pts'
          : 'Aguardando';
        return '<div class="tv-couple-pill ' + (t && t.done ? 'has-val' : '') + '"><div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div><br />' + label + '</div>';
      }).join('');

      var qStats = deckQueue.getStats();
      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Casal da vez</label><select id="eq-couple" class="form-control">' + coupleOpts + '</select></div>' +
            '<div class="form-group"><label>Enigmas por casal</label><select id="eq-count-opt" class="form-control">' +
              '<option value="3" ' + (state.perCouple === 3 ? 'selected' : '') + '>3 enigmas</option>' +
              '<option value="5" ' + (state.perCouple === 5 ? 'selected' : '') + '>5 enigmas</option>' +
              '<option value="7" ' + (state.perCouple === 7 ? 'selected' : '') + '>7 enigmas</option>' +
            '</select></div>' +
          '</div>' +
          '<div class="tv-toolbar-left">' +
            '<span class="milestone-note">Fila: ' + qStats.used + '/' + qStats.total + '</span>' +
            '<button id="eq-shuffle" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 14) + ' Novos Enigmas</button>' +
            '<button id="eq-reset-queue" class="btn btn-sm btn-ghost" type="button" title="Reiniciar fila colocando novos enigmas no início">' + ic('rotate-ccw', 13) + ' Fila</button>' +
          '</div>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar Acumulado (1 casal por vez)</h4><div class="cm-round-btns"><button id="eq-apply-exact" class="btn btn-sm" type="button">' + ic('plus', 14) + ' Lançar Pontos Exatos</button><button id="eq-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
          '<div id="eq-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('eq-reset-queue').addEventListener('click', function () {
        deckQueue.resetQueue();
        state.dealt = {};
        state.turns = {};
        state.step = 0;
        state.hintShown = false;
        state.answerShown = false;
        render();
      });

      document.getElementById('eq-couple').addEventListener('change', function () {
        state.coupleIdx = Number(this.value) || 0;
        var nextTurn = getTurn(couples[state.coupleIdx].id);
        state.step = Math.min(nextTurn.scores.length, state.perCouple - 1);
        state.hintShown = false;
        state.answerShown = false;
        render();
      });

      document.getElementById('eq-count-opt').addEventListener('change', function () {
        state.perCouple = Number(this.value) || 5;
        state.dealt = {};
        state.turns = {};
        state.step = 0;
        state.hintShown = false;
        state.answerShown = false;
        render();
      });

      document.getElementById('eq-shuffle').addEventListener('click', function () {
        state.dealt = {};
        state.turns = {};
        state.step = 0;
        state.hintShown = false;
        state.answerShown = false;
        playTick();
        render();
      });

      var hintBtn = document.getElementById('eq-hint');
      if (hintBtn) hintBtn.addEventListener('click', function () { state.hintShown = true; render(); });
      var revBtn = document.getElementById('eq-reveal');
      if (revBtn) revBtn.addEventListener('click', function () { state.answerShown = true; playTick(); render(); });

      function recordAnswer(won) {
        var ptsWorth = won ? (state.hintShown ? 5 : 10) : 0;
        turn.scores[state.step] = ptsWorth;
        if (won) playSuccess(); else playError();
        state.hintShown = false;
        state.answerShown = false;
        if (state.step + 1 >= total) {
          turn.done = true;
          if (getCoupleHits(currentCouple.id) === total) {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          }
        } else {
          state.step += 1;
        }
        render();
      }

      var hitBtn = document.getElementById('eq-hit');
      var missBtn = document.getElementById('eq-miss');
      var backBtn = document.getElementById('eq-back');
      var nextCoupleBtn = document.getElementById('eq-next-couple');
      var redoBtn = document.getElementById('eq-redo');

      if (hitBtn) hitBtn.addEventListener('click', function () { recordAnswer(true); });
      if (missBtn) missBtn.addEventListener('click', function () { recordAnswer(false); });
      if (backBtn) backBtn.addEventListener('click', function () {
        state.step = Math.max(0, state.step - 1);
        state.hintShown = false;
        state.answerShown = false;
        render();
      });
      if (nextCoupleBtn) nextCoupleBtn.addEventListener('click', function () {
        state.coupleIdx = Number(this.getAttribute('data-next-idx')) || 0;
        state.step = 0;
        state.hintShown = false;
        state.answerShown = false;
        render();
      });
      if (redoBtn) redoBtn.addEventListener('click', function () {
        state.turns[currentCouple.id] = { scores: [], done: false };
        state.step = 0;
        state.hintShown = false;
        state.answerShown = false;
        render();
      });

      document.getElementById('eq-apply-exact').addEventListener('click', function () {
        var map = {};
        couples.forEach(function (c) { map[c.id] = getCoupleTotal(c.id); });
        api.applyGameScores(gameId, map, true);
        var fb = document.getElementById('eq-fb');
        fb.textContent = 'Pontos exatos lançados no Placar Geral!';
        fb.classList.remove('hidden');
      });
      document.getElementById('eq-apply-podium').addEventListener('click', function () {
        var ranked = couples.map(function (c) {
          return { couple: c, score: getCoupleTotal(c.id), tieKey: String(getCoupleTotal(c.id)) };
        }).sort(function (a, b) { return b.score - a.score; });
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('eq-fb');
        fb.textContent = 'Pódio 30/20/10 aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });
    }

    activeCleanup = null;
    render();
  }



  // =========================================================
  // 4. SEQUÊNCIA GENIUS MUSICAL (1 INTEGRANTE POR VEZ + SOMA DO CASAL)
  // =========================================================
  function mountGenius(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var slots = buildTurnSlots(couples, 'individual');
    var PADS = [
      { id: 0, icon: 'star', cls: 'pad-gold', freq: 261.63 },
      { id: 1, icon: 'zap', cls: 'pad-blue', freq: 329.63 },
      { id: 2, icon: 'heart', cls: 'pad-red', freq: 392.00 },
      { id: 3, icon: 'crown', cls: 'pad-green', freq: 523.25 },
      { id: 4, icon: 'flame', cls: 'pad-purple', freq: 587.33 },
      { id: 5, icon: 'bell', cls: 'pad-orange', freq: 659.25 }
    ];
    var ROUND_PAD_COUNTS = [4, 5, 6];

    var gp = loadGP(gameId) || {};
    var state = {
      roundsPerPerson: ROUND_PAD_COUNTS.length,
      turnIdx: Number(gp.turnIdx) || 0,
      phase: gp.phase === 'podium' ? 'podium' : 'idle', // idle | showing | input | turn-done | podium
      sequence: [],
      userIdx: 0,
      results: gp.results || {}, // { 'coupleId:memberIdx:roundIdx': achievedLevel }
      timeouts: []
    };

    function getCurrentPadCount() {
      var turns = getTurns();
      var curTurn = turns[state.turnIdx] || turns[0];
      return ROUND_PAD_COUNTS[curTurn ? curTurn.roundIdx : 0] || 4;
    }

    function getTurns() {
      var list = [];
      var maxMembers = couples.reduce(function (mx, cp) {
        return Math.max(mx, getCoupleMembers(cp).length);
      }, 1);
      for (var r = 0; r < state.roundsPerPerson; r++) {
        for (var mIdx = 0; mIdx < maxMembers; mIdx++) {
          for (var c = 0; c < couples.length; c++) {
            var cp = couples[c];
            var members = getCoupleMembers(cp);
            if (mIdx >= members.length) continue;
            var slotKey = cp.id + ':' + mIdx;
            list.push({
              key: slotKey + ':' + r,
              slotKey: slotKey,
              roundIdx: r,
              couple: cp,
              memberName: members[mIdx]
            });
          }
        }
      }
      return list;
    }

    function clearTimeouts() {
      state.timeouts.forEach(clearTimeout);
      state.timeouts = [];
    }

    function resetAll() {
      clearTimeouts();
      state.turnIdx = 0;
      state.phase = 'idle';
      state.sequence = [];
      state.userIdx = 0;
      state.results = {};
    }

    resetAll();

    function getMemberSum(slotKey) {
      var sum = 0;
      for (var r = 0; r < state.roundsPerPerson; r++) {
        var v = state.results[slotKey + ':' + r];
        if (v !== undefined) sum += v;
      }
      return sum;
    }

    function getNextPendingTurnIdx(turns) {
      for (var i = 1; i <= turns.length; i++) {
        var idx = (state.turnIdx + i) % turns.length;
        if (state.results[turns[idx].key] === undefined) return idx;
      }
      return -1;
    }

    function getRankedResults() {
      var list = couples.map(function (cp) {
        var cSlots = slots.filter(function (s) { return s.couple.id === cp.id; });
        var sum = 0;
        var best = 0;
        var playedAny = false;
        var memberParts = [];
        cSlots.forEach(function (s) {
          var mSum = 0;
          for (var r = 0; r < state.roundsPerPerson; r++) {
            var v = state.results[s.key + ':' + r];
            if (v !== undefined) {
              playedAny = true;
              mSum += v;
              if (v > best) best = v;
            }
          }
          sum += mSum;
          memberParts.push(s.memberName + ': ' + mSum);
        });
        return {
          couple: cp,
          sum: sum,
          best: best,
          memberParts: memberParts,
          playedAny: playedAny,
          tieKey: sum + '-' + best
        };
      }).filter(function (x) { return x.playedAny; });

      list.sort(function (a, b) {
        if (b.sum !== a.sum) return b.sum - a.sum;
        return b.best - a.best;
      });

      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function flashPad(padIdx) {
      var pad = PADS[padIdx];
      var el = body.querySelector('[data-gpad="' + padIdx + '"]');
      if (el) {
        el.classList.add('lit');
        state.timeouts.push(setTimeout(function () { el.classList.remove('lit'); }, 320));
      }
      playTone(pad.freq, 0.28, 'triangle');
    }

    function playSequence() {
      clearTimeouts();
      state.phase = 'showing';
      state.userIdx = 0;
      render();
      state.sequence.forEach(function (padIdx, step) {
        state.timeouts.push(setTimeout(function () {
          flashPad(padIdx);
        }, 450 + step * 520));
      });
      state.timeouts.push(setTimeout(function () {
        state.phase = 'input';
        render();
      }, 450 + state.sequence.length * 520));
    }

    function startNew() {
      clearTimeouts();
      state.sequence = [Math.floor(Math.random() * getCurrentPadCount())];
      playSequence();
    }

    function handlePadClick(padIdx) {
      var padCount = getCurrentPadCount();
      if (state.phase !== 'input' || padIdx < 0 || padIdx >= padCount) return;
      flashPad(padIdx);
      if (padIdx === state.sequence[state.userIdx]) {
        state.userIdx += 1;
        if (state.userIdx >= state.sequence.length) {
          state.sequence.push(Math.floor(Math.random() * padCount));
          state.phase = 'showing';
          state.timeouts.push(setTimeout(playSequence, 700));
        }
      } else {
        playError();
        var turns = getTurns();
        var t = turns[state.turnIdx];
        var achieved = Math.max(0, state.sequence.length - 1);
        state.results[t.key] = achieved;
        state.phase = 'turn-done';
        render();
      }
    }

    function render() {
      if (state.phase === 'idle' || state.phase === 'turn-done' || state.phase === 'podium') {
        saveGP(gameId, { turnIdx: state.turnIdx, phase: state.phase, results: state.results });
      }
      var turns = getTurns();
      if (state.turnIdx >= turns.length) state.turnIdx = 0;
      var curTurn = turns[state.turnIdx];
      var padCount = ROUND_PAD_COUNTS[curTurn.roundIdx] || 4;
      var activePads = PADS.slice(0, padCount);
      var doneCount = turns.filter(function (t) { return state.results[t.key] !== undefined; }).length;
      var nextIdx = getNextPendingTurnIdx(turns);
      var allDone = doneCount === turns.length;

      var stepperCols = Math.min(6, turns.length);
      var stepperHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(' + stepperCols + ',minmax(0,1fr));">';
      turns.forEach(function (t, idx) {
        var r = state.results[t.key];
        var cls = '';
        if (state.phase !== 'podium' && idx === state.turnIdx) cls = r !== undefined ? 'cleared' : 'current';
        else if (r !== undefined) cls = 'cleared';
        var label = r !== undefined ? 'Nível ' + r + ' ✓' : 'Aguardando';
        var prefix = state.roundsPerPerson > 1 ? 'R' + (t.roundIdx + 1) + ' • ' : '';
        stepperHtml += (
          '<button class="cm-step-pill ' + cls + '" type="button" data-gn-goto="' + idx + '" style="cursor:pointer;">' +
            '<strong>' + escapeHtml(prefix + t.memberName) + '</strong>' +
            label +
          '</button>'
        );
      });
      stepperHtml += '</div>';

      var pills = couples.map(function (cp) {
        var cSlots = slots.filter(function (s) { return s.couple.id === cp.id; });
        var sum = 0;
        var parts = cSlots.map(function (s) {
          var ms = getMemberSum(s.key);
          sum += ms;
          return s.memberName + ': ' + ms;
        }).join(' • ');
        var isCurrent = state.phase !== 'podium' && curTurn.couple.id === cp.id;
        return (
          '<div class="tv-couple-pill ' + (isCurrent ? 'has-val' : '') + '">' +
            '<div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(cp, 'sm') + ' <strong>' + escapeHtml(cp.name) + '</strong></div> (' + sum + ' níveis)<br />' +
            '<span style="font-size:0.78rem;color:var(--text-muted);">' + escapeHtml(parts) + '</span>' +
          '</div>'
        );
      }).join('');

      var stageHtml = '';
      if (state.phase === 'podium') {
        var ranked = getRankedResults();
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhum turno concluído ainda!</p>' +
              '<button id="gn-back" class="btn btn-gold" type="button">' + ic('arrow-left', 14) + ' Voltar ao Jogo</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var banner = tied.length > 1
            ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
            : ic('trophy', 16) + ' Campeão de Memória: ' + escapeHtml(winner.couple.name) + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                '<div class="podium-pts">' + item.sum + ' níveis</div>' +
                '<div class="couple-wins">' + item.memberParts.map(escapeHtml).join(' • ') + '<br /><strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + banner + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="gn-apply" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="gn-reset-all" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Nova Disputa</button>' +
              '</div>' +
              '<div id="gn-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else {
        var achieved = state.results[curTurn.key];
        var msg = 'Clique em Iniciar para a vez de ' + curTurn.memberName + '!';
        if (state.phase === 'showing') msg = 'Observe a sequência (Nível ' + state.sequence.length + ')...';
        if (state.phase === 'input') msg = 'Sua vez! Repita os ' + state.sequence.length + ' passos!';
        if (state.phase === 'turn-done') msg = 'Fim da tentativa de ' + curTurn.memberName + '! Chegou ao Nível ' + achieved + '!';

        var actionBtns = '';
        if (state.phase === 'idle') {
          actionBtns = '<button id="gn-start" class="btn btn-gold" type="button">' + ic('play', 15) + ' Iniciar Sequência</button>';
        } else if (state.phase === 'turn-done') {
          actionBtns = (
            (nextIdx !== -1
              ? '<button id="gn-next" class="btn btn-gold" type="button" data-next="' + nextIdx + '">' + ic('arrow-right', 15) + ' Próximo Turno (' + escapeHtml(turns[nextIdx].memberName) + ')</button>'
              : '<button id="gn-go-podium" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Ver Pódio Final do Casal!</button>') +
            ' <button id="gn-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer este turno</button>'
          );
        } else {
          actionBtns = '<button id="gn-start" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Reiniciar sequência</button>';
        }

        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Rodada ' + (curTurn.roundIdx + 1) + ' de ' + state.roundsPerPerson + ' (' + padCount + ' cores) • Turno ' + (state.turnIdx + 1) + ' de ' + turns.length,
              personName: curTurn.memberName,
              couple: curTurn.couple,
              compact: true
            }) +
            '<div class="cm-phase-label" style="margin-bottom:8px;">' + escapeHtml(msg) + '</div>' +
            '<div class="genius-grid pads-' + padCount + '">' +
              activePads.map(function (p) {
                return '<button class="genius-pad ' + p.cls + '" type="button" data-gpad="' + p.id + '">' + ic(p.icon, 42) + '</button>';
              }).join('') +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:12px;">' + actionBtns + '</div>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="milestone-note">' + ic('sparkles', 14) + ' <strong>3 Rodadas:</strong> R1 (4 cores) → R2 (5 cores) → R3 (6 cores) • Progresso: <strong>' + doneCount + ' de ' + turns.length + '</strong></div>' +
          '</div>' +
          '<div class="tv-toolbar-left">' +
            '<button id="gn-podium-btn" class="btn btn-sm ' + (allDone ? 'btn-gold' : '') + '" type="button">' + ic('trophy', 14) + ' ' + (state.phase === 'podium' ? 'Voltar aos Turnos' : 'Ver Pódio') + '</button>' +
            '<button id="gn-clear-btn" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar Tudo</button>' +
          '</div>' +
        '</div>' +
        stepperHtml +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Soma dos Integrantes por Casal</h4></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
        '</div>'
      );

      body.querySelectorAll('[data-gn-goto]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          clearTimeouts();
          state.turnIdx = Number(this.getAttribute('data-gn-goto')) || 0;
          state.phase = 'idle';
          render();
        });
      });

      document.getElementById('gn-podium-btn').addEventListener('click', function () {
        clearTimeouts();
        state.phase = state.phase === 'podium' ? 'idle' : 'podium';
        render();
      });

      document.getElementById('gn-clear-btn').addEventListener('click', function () {
        resetAll();
        render();
      });

      var startBtn = document.getElementById('gn-start');
      if (startBtn) startBtn.addEventListener('click', startNew);

      var nextBtn = document.getElementById('gn-next');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          clearTimeouts();
          state.turnIdx = Number(this.getAttribute('data-next')) || 0;
          state.phase = 'idle';
          render();
        });
      }

      var retryBtn = document.getElementById('gn-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          delete state.results[curTurn.key];
          startNew();
        });
      }

      var goPodBtn = document.getElementById('gn-go-podium');
      if (goPodBtn) {
        goPodBtn.addEventListener('click', function () {
          clearTimeouts();
          state.phase = 'podium';
          playFanfare();
          render();
          if (api.launchConfetti) api.launchConfetti();
        });
      }

      var backBtn = document.getElementById('gn-back');
      if (backBtn) {
        backBtn.addEventListener('click', function () {
          state.phase = 'idle';
          render();
        });
      }

      var resetAllBtn = document.getElementById('gn-reset-all');
      if (resetAllBtn) {
        resetAllBtn.addEventListener('click', function () {
          resetAll();
          render();
        });
      }

      var applyBtn = document.getElementById('gn-apply');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          var ranked = getRankedResults();
          if (!ranked.length) return;
          applyRankedPodium(gameId, ranked);
          var fb = document.getElementById('gn-fb');
          fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }

      body.querySelectorAll('[data-gpad]').forEach(function (btn) {
        btn.addEventListener('click', function () { handlePadClick(Number(this.getAttribute('data-gpad'))); });
      });

      var curMemberIdx = parseMemberIdx(curTurn.slotKey);
      syncGame({
        type: 'genius-tv',
        gameId: gameId,
        phase: state.phase,
        coupleId: curTurn.couple.id,
        memberIdx: curMemberIdx,
        memberName: curTurn.memberName,
        seqLen: state.sequence.length,
        userIdx: state.userIdx,
        padCount: padCount,
        roundNum: curTurn.roundIdx + 1,
        totalRounds: state.roundsPerPerson,
        roundKey: 'gn-' + curTurn.key
      });
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'genius_pad' || state.phase !== 'input') return;
      var turns = getTurns();
      var curTurn = turns[state.turnIdx];
      if (!curTurn) return;
      var curMemberIdx = parseMemberIdx(curTurn.slotKey);
      if (act.coupleId === curTurn.couple.id && act.memberIdx === curMemberIdx && act.payload) {
        handlePadClick(Number(act.payload.padIdx));
      }
    });

    activeCleanup = clearTimeouts;
    render();
  }

  // =========================================================
  // 5. GRANDE FINAL: SHOW DE CONHECIMENTOS GERAIS (30 PERGUNTAS + 5 DESEMPATES)
  // =========================================================
  var FINAL_MATCH_STORAGE_KEY = 'gincana_final_active_match_v1';

  function drawQuizMatch(size) {
    if (window.GeneralQuizBank) return window.GeneralQuizBank.drawMatch(size || 30);
    return [];
  }

  function drawQuizTiebreaker(tbIndex, baseCount) {
    if (window.GeneralQuizBank) return window.GeneralQuizBank.drawTiebreaker(tbIndex, baseCount);
    return null;
  }

  function mountJeopardy(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();

    function loadSavedMatch() {
      try {
        var raw = localStorage.getItem(FINAL_MATCH_STORAGE_KEY);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.baseQuestions) && parsed.baseQuestions.length) {
            return parsed;
          }
        }
      } catch (e) {}
      return null;
    }

    var saved = loadSavedMatch();
    var initialSize = saved && saved.matchSize ? saved.matchSize : 30;
    var initialBase = saved ? saved.baseQuestions : drawQuizMatch(initialSize);
    var initialTiebreakers = saved && Array.isArray(saved.tiebreakers) ? saved.tiebreakers : [];

    var state = {
      matchSize: initialSize,
      baseQuestions: initialBase,
      tiebreakers: initialTiebreakers,
      qIdx: saved && typeof saved.qIdx === 'number' ? saved.qIdx : 0,
      phase: 'ready', // 'ready' | 'reading' | 'writing' | 'scoring' | 'summary'
      writeDuration: 10,
      timerLeft: 10,
      timerId: null,
      answerShown: false,
      hitsByQ: (saved && saved.hitsByQ) || {},
      phoneAnswers: {},
      doneQ: (saved && saved.doneQ) || {}
    };

    function persistMatch() {
      try {
        localStorage.setItem(FINAL_MATCH_STORAGE_KEY, JSON.stringify({
          matchSize: state.matchSize,
          baseQuestions: state.baseQuestions,
          tiebreakers: state.tiebreakers,
          qIdx: state.qIdx,
          hitsByQ: state.hitsByQ,
          doneQ: state.doneQ
        }));
      } catch (e) {}
    }

    if (!saved) persistMatch();

    function getActiveQuestions() {
      return state.baseQuestions.concat(state.tiebreakers);
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'final_answer' || !act.payload) return;
      if (state.phase !== 'reading' && state.phase !== 'writing') return;
      var expectedKey = 'jp-' + state.qIdx;
      if (act.roundKey && act.roundKey !== expectedKey) return;
      if (!state.phoneAnswers[state.qIdx]) state.phoneAnswers[state.qIdx] = {};
      state.phoneAnswers[state.qIdx][act.coupleId] = {
        text: String(act.payload.text || '').trim(),
        memberName: act.memberName || ''
      };
      playTick();
      render();
    });

    function stopQTimer() {
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = null;
    }

    function ensureQMap(idx) {
      if (!state.hitsByQ[idx]) state.hitsByQ[idx] = {};
      return state.hitsByQ[idx];
    }

    function getCoupleHits(coupleId) {
      var count = 0;
      var total = getActiveQuestions().length;
      for (var i = 0; i < total; i++) {
        if (state.hitsByQ[i] && state.hitsByQ[i][coupleId]) count += 1;
      }
      return count;
    }

    function getCouplePoints(coupleId) {
      return getCoupleHits(coupleId) * 5;
    }

    function getRankedResults() {
      var list = couples.map(function (c) {
        var hits = getCoupleHits(c.id);
        var pts = hits * 5;
        return {
          couple: c,
          hits: hits,
          score: pts,
          tieKey: String(pts)
        };
      });
      list.sort(function (a, b) { return b.score - a.score; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function startWritingTimer() {
      stopQTimer();
      state.phase = 'writing';
      state.timerLeft = state.writeDuration;
      state.answerShown = false;
      playTone(587.33, 0.14, 'triangle');
      render();

      state.timerId = setInterval(function () {
        state.timerLeft -= 1;
        if (state.timerLeft <= 0) {
          stopQTimer();
          state.timerLeft = 0;
          state.phase = 'scoring';
          if (api.playBeep) api.playBeep();
          playError();
          render();
          return;
        }
        if (state.timerLeft <= 3) playTone(784, 0.08, 'sine'); else playTick();
        var clk = document.getElementById('jp-clock');
        var prog = document.getElementById('jp-progress');
        if (clk) clk.textContent = '⏱️ ' + state.timerLeft + 's';
        if (prog) prog.style.width = Math.max(0, (state.timerLeft / state.writeDuration) * 100) + '%';
      }, 1000);
    }

    function render() {
      var questions = getActiveQuestions();
      var totalQ = questions.length;
      if (state.qIdx >= totalQ) state.qIdx = Math.max(0, totalQ - 1);
      var item = questions[state.qIdx] || { num: 1, level: 'Nível 1', cat: 'Geral', q: 'Sem perguntas carregadas.', a: '' };
      var qMap = ensureQMap(state.qIdx);
      var doneCount = Object.keys(state.doneQ).length;
      var bankTotal = window.GeneralQuizBank ? window.GeneralQuizBank.getTotalCount() : totalQ;
      var bankQueueRem = window.GeneralQuizBank ? window.GeneralQuizBank.getRemainingCount() : 0;

      var stepperHtml = '<div class="cm-stepper jp-stepper-30" style="margin-bottom:12px;">' +
        questions.map(function (q, idx) {
          var cls = 'cm-step-pill';
          if (state.phase !== 'summary' && idx === state.qIdx) cls += ' current';
          else if (state.doneQ[idx]) cls += ' cleared';
          var lbl = q.shortLabel ? q.shortLabel : ('P' + q.num);
          return '<button class="' + cls + '" type="button" data-jp-goto="' + idx + '">' + lbl + (state.doneQ[idx] ? ' ✓' : '') + '</button>';
        }).join('') +
      '</div>';

      var pills = couples.map(function (c) {
        var hits = getCoupleHits(c.id);
        var pts = hits * 5;
        return '<div class="tv-couple-pill ' + (pts > 0 ? 'has-val' : '') + '"><div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div><br />' + hits + '/' + totalQ + ' acertos • <strong>' + pts + ' pts</strong></div>';
      }).join('');

      var stageHtml = '';
      if (state.phase === 'summary') {
        var ranked = getRankedResults();
        var tied = ranked.filter(function (x) { return x.rank === 1; });
        var banner = tied.length > 1
          ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
          : ic('trophy', 16) + ' Vencedor da Grande Final: ' + escapeHtml(ranked[0].couple.name) + '!';
        var cardsHtml = ranked.map(function (r) {
          return (
            '<div class="podium-col ' + (r.rank === 1 ? 'first' : '') + '">' +
              '<div class="podium-medal">' + medalBadge(r.rank) + '</div>' +
              '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(r.couple, 'sm') + ' <span>' + escapeHtml(r.couple.name) + '</span></div>' +
              '<div class="podium-pts">' + r.score + ' pts</div>' +
              '<div class="couple-wins">' + r.hits + ' de ' + totalQ + ' acertos (5 pts cada)</div>' +
            '</div>'
          );
        }).join('');
        var hasAnyTie = ranked.some(function (r, idx) { return idx > 0 && r.tieKey === ranked[idx - 1].tieKey; });
        var hasMoreExtra = state.tiebreakers.length < 5;
        var nextExtraLabel = 'D' + (state.tiebreakers.length + 1);
        var tieActionHtml = hasMoreExtra
          ? (hasAnyTie
              ? '<div class="milestone-note" style="margin-top:12px;color:var(--red);"><strong>Empate detectado!</strong> Use uma pergunta extra Muito Difícil da fila:</div>' +
                '<div style="margin-top:8px;"><button id="jp-unlock-tb" class="btn btn-gold" type="button">' + ic('zap', 15) + ' Pergunta de Desempate (' + nextExtraLabel + ')</button></div>'
              : '<div style="margin-top:10px;"><button id="jp-unlock-tb" class="btn btn-sm btn-ghost" type="button">' + ic('plus', 14) + ' Pergunta Extra de Desempate (' + nextExtraLabel + ')</button></div>')
          : '';
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box" style="margin-bottom:14px;">' + banner + '</div>' +
            '<div class="podium-grid">' + cardsHtml + '</div>' +
            tieActionHtml +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="jp-apply-exact" class="btn btn-gold" type="button">' + ic('plus', 15) + ' Lançar Pontos Exatos (+5/acerto) no Placar Geral</button>' +
              '<button id="jp-apply-podium" class="btn btn-sm" type="button">' + ic('trophy', 14) + ' Aplicar Pódio Final (60/40/20)</button>' +
              '<button id="jp-reset-all" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Sortear Nova Rodada</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.phase === 'ready') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="hero-badge" style="margin-bottom:10px;">Pergunta ' + item.num + ' de ' + totalQ + ' • ' + escapeHtml(item.level) + (item.cat ? ' • ' + escapeHtml(item.cat) : '') + ' • +5 pts</div>' +
            '<div class="sintonia-question" style="font-size:1.45rem;">' + ic('eye-off', 22) + ' Pergunta oculta</div>' +
            '<p class="game-desc" style="margin-bottom:14px;">Deixem o papel e a caneta (ou celular) prontos antes de exibir a pergunta!</p>' +
            '<button id="jp-show-q" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 24px;">' + ic('eye', 16) + ' Exibir Pergunta ' + item.num + '</button>' +
          '</div>'
        );
      } else if (state.phase === 'reading') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="hero-badge" style="margin-bottom:10px;">Pergunta ' + item.num + ' de ' + totalQ + ' • ' + escapeHtml(item.level) + (item.cat ? ' • ' + escapeHtml(item.cat) : '') + ' • Valendo +5 pts</div>' +
            '<div class="sintonia-question">' + escapeHtml(item.q) + '</div>' +
            '<p class="game-desc" style="margin-bottom:14px;">' + ic('megaphone', 14) + ' Leia a pergunta e dispare o cronômetro de 10 segundos para os casais responderem!</p>' +
            '<button id="jp-start-timer" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 24px;">' + ic('timer', 16) + ' Iniciar Cronômetro (10s)</button>' +
          '</div>'
        );
      } else if (state.phase === 'writing') {
        var pct = Math.max(0, Math.min(100, (state.timerLeft / state.writeDuration) * 100));
        var ansMap = state.phoneAnswers[state.qIdx] || {};
        var ansCount = Object.keys(ansMap).length;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="hero-badge" style="margin-bottom:10px;">' + ic('pen', 14) + ' RESPONDAM NO PAPEL OU CELULAR! • Pergunta ' + item.num + ' de ' + totalQ + '</div>' +
            '<div class="sintonia-question">' + escapeHtml(item.q) + '</div>' +
            '<div class="cm-timer-text" id="jp-clock" style="font-size:2.4rem;margin:10px 0;">' + ic('timer', 26) + ' ' + state.timerLeft + 's</div>' +
            '<div class="cm-progress-track" style="max-width:440px;margin:0 auto 10px;"><div id="jp-progress" class="cm-progress-fill" style="width:' + pct + '%;"></div></div>' +
            '<div class="milestone-note" style="margin-bottom:12px;">Respostas enviadas pelo celular: <strong>' + ansCount + ' de ' + couples.length + '</strong></div>' +
            '<button id="jp-end-timer" class="btn btn-sm btn-ghost" type="button">' + ic('stop', 14) + ' Encerrar tempo agora</button>' +
          '</div>'
        );
      } else {
        var qAnsMap = state.phoneAnswers[state.qIdx] || {};
        var hasAnyPhoneAns = Object.keys(qAnsMap).length > 0;
        var phoneAnsHtml = hasAnyPhoneAns
          ? '<div class="live-answers-grid">' + couples.map(function (c) {
              var aObj = qAnsMap[c.id];
              return (
                '<div class="live-answer-card ' + (aObj ? 'has-answer' : '') + '">' +
                  '<div style="display:flex;align-items:center;gap:6px;font-size:0.8rem;color:var(--text-muted);">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div>' +
                  '<div class="live-answer-text">' + (aObj ? escapeHtml(aObj.text) : '<span style="opacity:0.5;font-weight:500;">(sem envio no celular)</span>') + '</div>' +
                '</div>'
              );
            }).join('') + '</div>'
          : '';

        var coupleBtns = couples.map(function (c) {
          var hit = Boolean(qMap[c.id]);
          return (
            '<button class="btn ' + (hit ? 'btn-gold' : '') + '" type="button" data-jp-toggle="' + escapeHtml(c.id) + '" style="min-width:170px;">' +
              (hit ? ic('check-circle', 15) : ic('circle', 15)) + ' ' + escapeHtml(c.name) + (hit ? ' (+5 pts)' : '') +
            '</button>'
          );
        }).join('');

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="jeop-double-badge" style="margin-bottom:10px;">' + ic('hand', 15) + ' TEMPO ESGOTADO! MOSTREM AS RESPOSTAS!</div>' +
            '<div class="milestone-note" style="margin-bottom:6px;">Pergunta ' + item.num + ' de ' + totalQ + ' • ' + escapeHtml(item.level) + (item.cat ? ' • ' + escapeHtml(item.cat) : '') + '</div>' +
            '<div class="sintonia-question" style="font-size:1.25rem;">' + escapeHtml(item.q) + '</div>' +
            phoneAnsHtml +
            (state.answerShown
              ? '<div class="emoji-answer-box" style="margin-bottom:12px;">' + ic('check-circle', 16) + ' Resposta: ' + escapeHtml(item.a) + '</div>'
              : '<div style="margin-bottom:12px;"><button id="jp-reveal" class="btn btn-sm btn-gold" type="button">' + ic('eye', 14) + ' Revelar Resposta Correta</button></div>') +
            '<div class="milestone-note" style="margin-bottom:8px;">Marque todos os casais que acertaram (+5 pts cada):</div>' +
            '<div class="taboo-controls" style="margin-bottom:14px;">' + coupleBtns + '</div>' +
            '<div class="taboo-controls">' +
              (state.qIdx + 1 < totalQ
                ? '<button id="jp-next-q" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próxima Pergunta (' + (state.qIdx + 2) + ' de ' + totalQ + ')</button>'
                : '<button id="jp-go-summary" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Ver Resultado Final!</button>') +
              '<button id="jp-retime" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Repetir 10s</button>' +
            '</div>' +
          '</div>'
        );
      }

      syncGame({
        type: 'jeopardy-natal',
        gameId: gameId,
        phase: state.phase,
        qIdx: state.qIdx,
        totalQ: totalQ,
        num: item.num,
        level: item.level + (item.cat ? ' • ' + item.cat : ''),
        q: state.phase !== 'ready' ? item.q : '',
        timerLeft: state.timerLeft,
        writeDuration: state.writeDuration,
        answer: state.answerShown ? item.a : '',
        roundKey: 'jp-' + state.qIdx
      });

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Qtd. perguntas</label><select id="jp-size" class="form-control">' +
              '<option value="30" ' + (state.matchSize === 30 ? 'selected' : '') + '>30 perguntas (10F/10M/10D)</option>' +
              '<option value="20" ' + (state.matchSize === 20 ? 'selected' : '') + '>20 perguntas (7F/7M/6D)</option>' +
              '<option value="15" ' + (state.matchSize === 15 ? 'selected' : '') + '>15 perguntas (5F/5M/5D)</option>' +
            '</select></div>' +
            '<div class="milestone-note">Banco: <strong>' + bankTotal + '</strong> • Na fila sem repetir: <strong>' + bankQueueRem + '</strong></div>' +
          '</div>' +
          '<div class="tv-toolbar-left">' +
            '<button id="jp-toggle-summary" class="btn btn-sm ' + (doneCount === totalQ ? 'btn-gold' : '') + '" type="button">' + ic('trophy', 14) + ' ' + (state.phase === 'summary' ? 'Voltar às Perguntas' : 'Ver Placar Final') + '</button>' +
            '<button id="jp-new-draw" class="btn btn-sm btn-ghost" type="button" title="Puxa um novo lote da fila sem repetir">' + ic('shuffle', 14) + ' Novas Perguntas</button>' +
          '</div>' +
        '</div>' +
        stepperHtml +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar da Grande Final (+5 pts por acerto)</h4><div class="cm-round-btns"><button id="jp-quick-exact" class="btn btn-sm btn-gold" type="button">' + ic('plus', 14) + ' Lançar Pontos Exatos</button></div></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
          '<div id="jp-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('jp-size').addEventListener('change', function () {
        var newSize = Number(this.value) || 30;
        stopQTimer();
        state.matchSize = newSize;
        state.baseQuestions = drawQuizMatch(newSize);
        state.tiebreakers = [];
        state.qIdx = 0;
        state.phase = 'ready';
        state.timerLeft = state.writeDuration;
        state.answerShown = false;
        state.hitsByQ = {};
        state.phoneAnswers = {};
        state.doneQ = {};
        persistMatch();
        render();
      });

      body.querySelectorAll('[data-jp-goto]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          stopQTimer();
          state.qIdx = Number(this.getAttribute('data-jp-goto')) || 0;
          state.phase = state.doneQ[state.qIdx] ? 'scoring' : 'ready';
          state.answerShown = false;
          state.timerLeft = state.writeDuration;
          persistMatch();
          render();
        });
      });

      var showQBtn = document.getElementById('jp-show-q');
      if (showQBtn) showQBtn.addEventListener('click', function () {
        state.phase = 'reading';
        playTick();
        render();
      });

      var startTimerBtn = document.getElementById('jp-start-timer');
      if (startTimerBtn) startTimerBtn.addEventListener('click', startWritingTimer);

      var endTimerBtn = document.getElementById('jp-end-timer');
      if (endTimerBtn) endTimerBtn.addEventListener('click', function () {
        stopQTimer();
        state.timerLeft = 0;
        state.phase = 'scoring';
        if (api.playBeep) api.playBeep();
        render();
      });

      var revBtn = document.getElementById('jp-reveal');
      if (revBtn) revBtn.addEventListener('click', function () {
        state.answerShown = true;
        playSuccess();
        render();
      });

      body.querySelectorAll('[data-jp-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-jp-toggle');
          qMap[cid] = !qMap[cid];
          state.doneQ[state.qIdx] = true;
          if (qMap[cid]) playSuccess(); else playTick();
          persistMatch();
          render();
        });
      });

      var nextQBtn = document.getElementById('jp-next-q');
      if (nextQBtn) nextQBtn.addEventListener('click', function () {
        stopQTimer();
        state.doneQ[state.qIdx] = true;
        state.qIdx += 1;
        state.phase = 'ready';
        state.answerShown = false;
        state.timerLeft = state.writeDuration;
        persistMatch();
        render();
      });

      var goSumBtn = document.getElementById('jp-go-summary');
      if (goSumBtn) goSumBtn.addEventListener('click', function () {
        stopQTimer();
        state.doneQ[state.qIdx] = true;
        state.phase = 'summary';
        persistMatch();
        playFanfare();
        if (api.launchConfetti) api.launchConfetti();
        render();
      });

      var retimeBtn = document.getElementById('jp-retime');
      if (retimeBtn) retimeBtn.addEventListener('click', startWritingTimer);

      var toggleSumBtn = document.getElementById('jp-toggle-summary');
      if (toggleSumBtn) toggleSumBtn.addEventListener('click', function () {
        stopQTimer();
        state.phase = state.phase === 'summary' ? (state.doneQ[state.qIdx] ? 'scoring' : 'ready') : 'summary';
        render();
      });

      var unlockTbBtn = document.getElementById('jp-unlock-tb');
      if (unlockTbBtn) {
        unlockTbBtn.addEventListener('click', function () {
          if (state.tiebreakers.length >= 5) return;
          stopQTimer();
          var nextTb = drawQuizTiebreaker(state.tiebreakers.length + 1, state.baseQuestions.length);
          if (nextTb) state.tiebreakers.push(nextTb);
          state.qIdx = state.baseQuestions.length + state.tiebreakers.length - 1;
          state.phase = 'ready';
          state.answerShown = false;
          state.timerLeft = state.writeDuration;
          persistMatch();
          playTick();
          render();
        });
      }

      function drawFreshRound() {
        stopQTimer();
        state.baseQuestions = drawQuizMatch(state.matchSize);
        state.tiebreakers = [];
        state.qIdx = 0;
        state.phase = 'ready';
        state.timerLeft = state.writeDuration;
        state.answerShown = false;
        state.hitsByQ = {};
        state.phoneAnswers = {};
        state.doneQ = {};
        persistMatch();
        playTick();
        render();
      }

      var newDrawBtn = document.getElementById('jp-new-draw');
      if (newDrawBtn) newDrawBtn.addEventListener('click', drawFreshRound);
      var resetAllBtn = document.getElementById('jp-reset-all');
      if (resetAllBtn) resetAllBtn.addEventListener('click', drawFreshRound);

      function applyExactScores() {
        var map = {};
        couples.forEach(function (c) { map[c.id] = getCouplePoints(c.id); });
        api.applyGameScores(gameId, map, true);
        var fb = document.getElementById('jp-fb');
        fb.textContent = '✅ Pontos exatos (+5 por acerto) lançados na Grande Final!';
        fb.classList.remove('hidden');
      }

      var applyExactBtn = document.getElementById('jp-apply-exact');
      if (applyExactBtn) applyExactBtn.addEventListener('click', applyExactScores);
      var quickExactBtn = document.getElementById('jp-quick-exact');
      if (quickExactBtn) quickExactBtn.addEventListener('click', applyExactScores);

      var applyPodiumBtn = document.getElementById('jp-apply-podium');
      if (applyPodiumBtn) applyPodiumBtn.addEventListener('click', function () {
        var ranked = getRankedResults();
        applyRankedPodium(gameId, ranked, [60, 40, 20]);
        var fb = document.getElementById('jp-fb');
        fb.textContent = '✅ Pódio Final (60/40/20) aplicado! Abra 🏆 Casal Campeão!';
        fb.classList.remove('hidden');
      });
    }

    activeCleanup = stopQTimer;
    render();
  }

  // =========================================================
  // 6. ROLETA SURPRESA DA VIRADA
  // =========================================================
  var WHEEL_SLICES = [
    {
      label: '+20 pts Grátis',
      color: '#16a34a',
      kind: 'points',
      val: 20,
      desc: 'Presente direto no placar! O casal ganha +20 pontos na hora, sem precisar cumprir nenhum desafio. Clique em "Aplicar no Placar Geral".'
    },
    {
      label: 'Desafio +30',
      color: '#dc2626',
      kind: 'points',
      val: 30,
      desc: 'Cumpram o desafio relâmpago abaixo em até 30 segundos! Se a família aprovar, clique em "Aplicar no Placar Geral" para somar +30 pontos.',
      challenges: [
        'Fiquem em um pé só de mãos dadas por 10 segundos sem encostar o outro pé no chão!',
        'Façam 10 polichinelos juntos contando em voz alta no mesmo ritmo!',
        'Olhem nos olhos um do outro por 10 segundos sem rir!',
        'Façam 5 agachamentos sincronizados de mãos dadas!',
        'Falem 5 palavras ligadas a festa e celebração em 10 segundos, alternando 1 de cada vez!',
        'Deem 3 voltas no lugar e acertem um "toca aqui" (high-five) de primeira!',
        'Façam uma careta juntos e segurem por 5 segundos sem dar risada!',
        'Um faz uma pose de estátua e o outro precisa copiar igualzinho na hora!',
        'Equilibrem-se na ponta dos pés de mãos dadas por 10 segundos sem cair!',
        'Imitem juntos um animal escolhido pela família por 5 segundos!',
        'Falem 5 frutas em 10 segundos, alternando 1 de cada vez!',
        'Falem 5 cidades do Brasil em 15 segundos, alternando 1 de cada vez!',
        'Façam uma dancinha sincronizada de 5 segundos juntos no meio da sala!',
        'Façam uma pose de foto de casal bem engraçada e segurem por 5 segundos!'
      ]
    },
    {
      label: 'Roube 10 do Líder!',
      color: '#f59e0b',
      kind: 'steal',
      val: 10,
      desc: 'Virada no placar! Ao aplicar, o sistema transfere automaticamente 10 pontos do casal em 1º lugar para este casal (se já for o líder, ganha +10 pts bônus).'
    },
    {
      label: 'Todos +10 pts',
      color: '#2563eb',
      kind: 'all',
      val: 10,
      desc: 'Espírito de Festa! Todos os 3 casais celebram juntos e ganham +10 pontos no placar geral. Clique em "Aplicar no Placar Geral".'
    },
    {
      label: '+15 pts Bônus',
      color: '#059669',
      kind: 'points',
      val: 15,
      desc: 'Bônus garantido! O casal soma +15 pontos extras no placar geral. Clique em "Aplicar no Placar Geral" para registrar.'
    },
    {
      label: 'Azar! 0 pts',
      color: '#475569',
      kind: 'points',
      val: 0,
      desc: 'Não foi dessa vez! O casal não ganha nem perde pontos nesta rodada — escolha o próximo casal para girar a roleta.'
    },
    {
      label: 'Cante Refrão +25',
      color: '#9333ea',
      kind: 'points',
      val: 25,
      desc: 'Show musical em dupla! O casal precisa cantar juntos o refrão sorteado abaixo (ou outra música escolhida pela família) para ganhar +25 pontos!',
      challenges: [
        'Evidências ("E nessa loucura de dizer que não te quero...")',
        'País Tropical ("Moro num país tropical, abençoado por Deus...")',
        'Cheia de Manias ("Cheia de manias, toda dengosa...")',
        'Tempo Perdido ("Todos os dias quando acordo...")',
        'Aquarela ("Numa folha qualquer eu desenho um sol amarelo...")',
        'Um sucesso brasileiro ou clássico de festa escolhido pela família!'
      ]
    },
    {
      label: 'Sorte Grande +30',
      color: '#e11d48',
      kind: 'points',
      val: 30,
      desc: 'Prêmio máximo da roleta! Sem desafio e sem pegadinha: o casal fatura +30 pontos diretos no placar geral. Clique em "Aplicar no Placar Geral".'
    }
  ];

  function mountWheel(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var game = api.getGameById(gameId);
    var state = {
      coupleId: couples[0].id,
      angle: 0,
      spinning: false,
      rafId: null,
      lastSlice: null,
      drawnChallenge: '',
      appliedForSpin: false,
      spunCouples: {},
      appliedMsg: ''
    };

    function pickChallenge(slice) {
      if (!slice || !slice.challenges || !slice.challenges.length) return '';
      var pool = slice.challenges;
      if (pool.length > 1 && state.drawnChallenge) {
        var filtered = pool.filter(function (c) { return c !== state.drawnChallenge; });
        if (filtered.length) pool = filtered;
      }
      return pool[Math.floor(Math.random() * pool.length)];
    }

    function drawWheel() {
      var canvas = document.getElementById('wheel-canvas');
      if (!canvas) return;
      var ctx = canvas.getContext('2d');
      var cx = canvas.width / 2;
      var cy = canvas.height / 2;
      var radius = cx - 8;
      var n = WHEEL_SLICES.length;
      var arc = (Math.PI * 2) / n;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var i = 0; i < n; i++) {
        var start = state.angle + i * arc;
        var end = start + arc;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        ctx.closePath();
        ctx.fillStyle = WHEEL_SLICES[i].color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#071710';
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(start + arc / 2);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(WHEEL_SLICES[i].label, radius - 14, 5);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#f5c451';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#071710';
      ctx.stroke();
    }

    function getPointerSliceIndex(angle) {
      var n = WHEEL_SLICES.length;
      var arc = (Math.PI * 2) / n;
      // Ponteiro está no topo (-PI/2)
      var norm = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(norm / arc) % n;
    }

    function spin() {
      if (state.spinning) return;
      state.spinning = true;
      state.lastSlice = null;
      state.drawnChallenge = '';
      state.appliedForSpin = false;
      state.appliedMsg = '';
      render();

      var startAngle = state.angle;
      var totalSpin = Math.PI * 8 + Math.random() * Math.PI * 4;
      var duration = 4200;
      var startTime = performance.now();
      var prevSlice = -1;

      function frame(now) {
        var t = Math.min(1, (now - startTime) / duration);
        var ease = 1 - Math.pow(1 - t, 3);
        state.angle = startAngle + totalSpin * ease;
        drawWheel();

        var curSlice = getPointerSliceIndex(state.angle);
        if (curSlice !== prevSlice) {
          prevSlice = curSlice;
          playTick();
        }

        if (t < 1) {
          state.rafId = requestAnimationFrame(frame);
        } else {
          state.spinning = false;
          state.lastSlice = WHEEL_SLICES[curSlice];
          state.drawnChallenge = pickChallenge(state.lastSlice);
          state.appliedForSpin = false;
          state.spunCouples[state.coupleId] = state.lastSlice.label;
          if (state.lastSlice.val > 0) playFanfare(); else playError();
          render();
        }
      }
      state.rafId = requestAnimationFrame(frame);
    }

    function applySlice() {
      if (!state.lastSlice || state.appliedForSpin) return;
      var sl = state.lastSlice;
      var targetCouple = couples.find(function (c) { return c.id === state.coupleId; });
      if (sl.kind === 'points') {
        api.addGameDelta(gameId, state.coupleId, sl.val, true);
        state.appliedMsg = '+' + sl.val + ' pts adicionados para ' + targetCouple.name + '!';
      } else if (sl.kind === 'all') {
        couples.forEach(function (c) { api.addGameDelta(gameId, c.id, sl.val, true); });
        state.appliedMsg = 'Todos os 3 casais ganharam +' + sl.val + ' pts!';
      } else if (sl.kind === 'steal') {
        var standings = api.getStandings();
        var leader = standings.ranked[0].couple;
        if (leader.id === state.coupleId) {
          api.addGameDelta(gameId, state.coupleId, sl.val, true);
          state.appliedMsg = targetCouple.name + ' já era o líder e ganhou +' + sl.val + ' pts bônus!';
        } else {
          api.addGameDelta(gameId, state.coupleId, sl.val, true);
          api.addGameDelta(gameId, leader.id, -sl.val, true);
          state.appliedMsg = targetCouple.name + ' roubou ' + sl.val + ' pts de ' + leader.name + '!';
        }
      }
      state.appliedForSpin = true;
      playSuccess();
      render();
    }

    function render() {
      var activeCouple = couples.find(function (c) { return c.id === state.coupleId; }) || couples[0];
      var nextCouple = couples.find(function (c) { return c.id !== state.coupleId && !state.spunCouples[c.id]; });
      var coupleOpts = couples.map(function (c) {
        return '<option value="' + escapeHtml(c.id) + '" ' + (c.id === state.coupleId ? 'selected' : '') + '>' + escapeHtml(c.name) + '</option>';
      }).join('');

      var resultHtml = '';
      if (state.lastSlice) {
        resultHtml = (
          '<div class="wheel-result-box">' +
            '<div class="wheel-result-title">' + ic('sparkles', 16) + ' Resultado: ' + escapeHtml(state.lastSlice.label) + '</div>' +
            '<p class="wheel-result-desc">' + escapeHtml(state.lastSlice.desc || '') + '</p>' +
            (state.drawnChallenge
              ? '<div class="wheel-challenge-card">' +
                  '<div><strong>O que fazer:</strong> ' + escapeHtml(state.drawnChallenge) + '</div>' +
                  '<button id="wh-reroll" class="btn btn-sm btn-ghost" type="button" style="margin-top:8px;">' + ic('shuffle', 13) + ' Trocar desafio</button>' +
                '</div>'
              : '') +
          '</div>' +
          '<div class="taboo-controls" style="margin-top:12px;">' +
            (state.lastSlice.val > 0
              ? '<button id="wh-apply" class="btn btn-gold" type="button" ' + (state.appliedForSpin ? 'disabled' : '') + '>' + ic('check', 15) + ' ' + (state.appliedForSpin ? 'Aplicado no Placar!' : 'Aplicar no Placar Geral') + '</button>'
              : '') +
            (nextCouple
              ? '<button id="wh-next-couple" class="btn" type="button" data-next-couple="' + escapeHtml(nextCouple.id) + '">' + ic('arrow-right', 14) + ' Próximo Casal (' + escapeHtml(nextCouple.name) + ')</button>'
              : '') +
          '</div>'
        );
      }

      var pillsHtml = couples.map(function (c) {
        var spunLabel = state.spunCouples[c.id];
        return (
          '<div class="tv-couple-pill ' + (spunLabel ? 'has-val' : '') + '">' +
            '<div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div><br />' +
            (spunLabel ? 'Girou: <strong>' + escapeHtml(spunLabel) + '</strong>' : 'Aguardando') +
          '</div>'
        );
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left"><div class="form-group"><label>Quem vai girar?</label><select id="wh-couple" class="form-control">' + coupleOpts + '</select></div></div>' +
          '<button id="wh-spin" class="btn btn-gold" type="button" ' + (state.spinning ? 'disabled' : '') + '>' + ic('disc', 15) + ' Girar Roleta!</button>' +
        '</div>' +
        '<div class="tv-stage-box">' +
          renderTurnBanner({
            eyebrow: 'Quem gira a roleta agora',
            couple: activeCouple,
            compact: true
          }) +
          '<div class="wheel-wrap"><div class="wheel-pointer">▼</div><canvas id="wheel-canvas" width="340" height="340"></canvas></div>' +
          resultHtml +
          (state.appliedMsg ? '<div class="tv-feedback" style="margin-top:12px;">' + escapeHtml(state.appliedMsg) + '</div>' : '') +
        '</div>' +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Giros desta Rodada</h4></div>' +
          '<div class="tv-couple-pills">' + pillsHtml + '</div>' +
        '</div>'
      );

      drawWheel();
      document.getElementById('wh-couple').addEventListener('change', function () {
        state.coupleId = this.value;
        state.lastSlice = null;
        state.drawnChallenge = '';
        state.appliedForSpin = false;
        state.appliedMsg = '';
        render();
      });
      document.getElementById('wh-spin').addEventListener('click', spin);
      var applyBtn = document.getElementById('wh-apply');
      if (applyBtn) applyBtn.addEventListener('click', applySlice);
      var rerollBtn = document.getElementById('wh-reroll');
      if (rerollBtn) {
        rerollBtn.addEventListener('click', function () {
          state.drawnChallenge = pickChallenge(state.lastSlice);
          render();
        });
      }
      var nextBtn = document.getElementById('wh-next-couple');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          state.coupleId = this.getAttribute('data-next-couple');
          state.lastSlice = null;
          state.drawnChallenge = '';
          state.appliedForSpin = false;
          state.appliedMsg = '';
          render();
        });
      }

      syncGame({
        type: 'spectator',
        gameId: gameId,
        title: game ? game.title : 'Roleta da Sorte',
        activePersonName: activeCouple.name + (state.lastSlice ? ' — ' + state.lastSlice.label : ' vai girar a roleta!')
      });
    }

    activeCleanup = function () {
      if (state.rafId) cancelAnimationFrame(state.rafId);
    };
    render();
  }

  // =========================================================
  // 7. SINTONIA DE CASAL (MODO TV — 1 CASAL POR VEZ)
  // =========================================================
  var SINTONIA_QUESTIONS = [
    'Quem demora mais para se arrumar para a festa?',
    'Quem come escondido antes do jantar ser servido?',
    'Quem gasta mais comprando presentes?',
    'Quem chora mais fácil em filmes emocionantes?',
    'Quem dá os melhores presentes surpresa?',
    'Quem dorme primeiro depois da festa?',
    'Quem sempre atrasa para chegar nos compromissos?',
    'Quem canta mais alto no carro ou no chuveiro?',
    'Quem é mais competitivo nas brincadeiras em família?',
    'Quem faz mais drama quando fica doente?',
    'Quem controla o controle remoto da TV na sala?',
    'Quem tem mais paciência para montar coisas complicadas?',
    'Quem manda mais áudios gigantes no WhatsApp?',
    'Quem esquece mais onde deixou as chaves ou o celular?',
    'Quem pede mais comida por delivery?',
    'Quem é o mais ciumento do casal?',
    'Quem toma a iniciativa para fazer as pazes depois de uma discussão?',
    'Quem tira mais fotos para postar no Instagram?',
    'Quem ronca mais alto?',
    'Quem mais ama festas e comemorações em família?',
    'Quem faz a melhor cara de surpresa quando ganha um presente simples?',
    'Quem reclama mais do calor (ou do frio) na festa?',
    'Quem demora mais para escolher um filme na Netflix?',
    'Quem come mais rápido na hora do jantar?',
    'Quem tem mais chance de esquecer o aniversário de namoro/casamento?',
    'Quem é mais organizado(a) com a casa e as malas de viagem?',
    'Quem fala mais durante os filmes?',
    'Quem ri nas horas mais erradas possíveis?',
    'Quem gasta mais tempo no celular antes de dormir?',
    'Quem é mais propenso a adotar outro bichinho de estimação?',
    'Quem dirige melhor (ou acha que dirige melhor)?',
    'Quem reclama mais do trânsito?',
    'Quem faz mais compras por impulso na internet?',
    'Quem cozinha melhor no dia a dia?',
    'Quem deixa mais louça acumulada na pia?',
    'Quem acorda mais cedo aos sábados e domingos?',
    'Quem tem mais dificuldade para acordar de manhã?',
    'Quem é mais dramático(a) quando está com fome?',
    'Quem escolhe melhor os restaurantes?',
    'Quem gasta mais tempo no banho?',
    'Quem é mais esquecido(a) com datas e senhas?',
    'Quem fala mais alto quando está empolgado(a)?',
    'Quem é mais teimoso(a) numa discussão?',
    'Quem pede desculpas primeiro mesmo achando que tinha razão?',
    'Quem faz mais planos de viagem que nunca saem do papel?',
    'Quem leva mais bagagem para uma viagem de fim de semana?',
    'Quem é mais pontual no casal?',
    'Quem perde a paciência mais rápido?',
    'Quem é mais carinhoso(a) em público?',
    'Quem faz as melhores piadas (ou as piores)?',
    'Quem dorme no meio do filme no sofá?',
    'Quem rouba mais o cobertor durante a noite?',
    'Quem fica mais tempo no espelho antes de sair?',
    'Quem é mais viciado(a) em café?',
    'Quem come mais sobremesa?',
    'Quem tem mais medo de barata ou inseto?',
    'Quem é mais econômico(a) com dinheiro?',
    'Quem gasta mais no supermercado porque vai com fome?',
    'Quem se emociona mais em casamentos e formaturas?',
    'Quem faz amizade mais rápido com desconhecidos?',
    'Quem é mais caseiro(a) no fim de semana?',
    'Quem topa qualquer passeio de última hora?',
    'Quem reclama mais quando o ar-condicionado está frio?',
    'Quem deixa mais roupas espalhadas pelo quarto?',
    'Quem é mais detalhista ao embrulhar presentes?',
    'Quem canta errado a letra da música com mais convicção?',
    'Quem pesquisa sintomas no Google quando sente qualquer dor?',
    'Quem demora mais para responder mensagens no WhatsApp?',
    'Quem dá mais risada vendo vídeos bobos na internet?',
    'Quem é mais fã de doce do que de salgado?',
    'Quem tem mais chance de se perder usando o GPS?',
    'Quem fica mais nervoso(a) antes de uma viagem de avião?',
    'Quem lembra mais dos detalhes de quando vocês se conheceram?',
    'Quem é mais protetor(a) com a família?',
    'Quem faz mais barulho mastigando pipoca no cinema?',
    'Quem muda de ideia mais vezes sobre o que jantar?',
    'Quem tem mais mania de limpeza?',
    'Quem é mais ansioso(a) esperando uma encomenda chegar?',
    'Quem fica mais tempo escolhendo a roupa para sair?',
    'Quem já está planejando as férias do ano que vem?',
    'Quem é mais fácil de convencer a comer um lanche à noite?',
    'Quem se distrai mais fácil durante uma conversa?',
    'Quem tem mais chance de derrubar bebida na mesa?',
    'Quem dá os melhores conselhos aos amigos?',
    'Quem é mais animado(a) para começar as brincadeiras da festa?'
  ];

  function computeSintoniaMajorityResult(allPlayers, votesObj) {
    var totalOpts = allPlayers.length + 1; // último índice = Ninguém
    var counts = [];
    for (var i = 0; i < totalOpts; i++) counts.push(0);
    var voterKeys = Object.keys(votesObj || {});
    voterKeys.forEach(function (vk) {
      var choice = Number(votesObj[vk]);
      if (choice >= 0 && choice < totalOpts) {
        counts[choice] += 1;
      }
    });
    var maxVotes = counts.reduce(function (mx, c) { return Math.max(mx, c); }, 0);
    var winnerIdxs = [];
    if (maxVotes > 0) {
      counts.forEach(function (c, idx) {
        if (c === maxVotes) winnerIdxs.push(idx);
      });
    }
    var winningLabels = winnerIdxs.map(function (idx) {
      return idx === allPlayers.length ? 'Ninguém' : (allPlayers[idx] ? allPlayers[idx].name : '');
    }).filter(Boolean);
    var matchedVoterKeys = voterKeys.filter(function (vk) {
      return winnerIdxs.indexOf(Number(votesObj[vk])) !== -1;
    });
    return {
      counts: counts,
      maxVotes: maxVotes,
      winnerIdxs: winnerIdxs,
      winningLabels: winningLabels,
      matchedVoterKeys: matchedVoterKeys
    };
  }

  function mountSintoniaTV(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var shuffledPool = shuffle(SINTONIA_QUESTIONS);
    var allPlayers = [];
    couples.forEach(function (c) {
      getCoupleMembers(c).forEach(function (mName, mIdx) {
        allPlayers.push({ key: c.id + ':' + mIdx, couple: c, memberIdx: mIdx, name: mName });
      });
    });
    var autoMajority = (api.getTeamMode && api.getTeamMode() === 'individual') ||
      couples.every(function (c) { return getCoupleMembers(c).length === 1; });

    var gp = loadGP(gameId) || {};
    var state = {
      playMode: gp.playMode || (autoMajority ? 'majority' : 'couple'), // 'couple' | 'majority'
      coupleIdx: Number(gp.coupleIdx) || 0,
      questionsPerCouple: Number(gp.questionsPerCouple) || 7,
      qStep: Number(gp.qStep) || 0,
      revealed: false,
      // { coupleId: { answers: [true|false|...], done: false } }
      turns: gp.turns || {},
      phoneVotes: {}, // { 'coupleId:qStep': { 0: idx, 1: idx } }
      countdownText: '',
      timeouts: [],
      majStep: Number(gp.majStep) || 0,
      majTotal: Number(gp.majTotal) || 10,
      majPhase: gp.majPhase === 'done' ? 'done' : 'hidden', // 'hidden' | 'voting' | 'revealed' | 'done'
      majVotes: gp.majVotes || {}, // { qIdx: { voterKey: choiceIdx } }
      majAwarded: gp.majAwarded || {}, // { qIdx: { coupleId: pts } }
      majScores: gp.majScores || {} // { coupleId: pts }
    };
    couples.forEach(function (c) { if (state.majScores[c.id] === undefined) state.majScores[c.id] = 0; });

    onPhoneAction(function (act) {
      if (act.actionType !== 'sintonia_vote' || !act.payload) return;
      if (state.playMode === 'majority') {
        if (state.majPhase !== 'voting') return;
        if (act.roundKey && act.roundKey !== 'st-maj-' + state.majStep) return;
        var vKey = (act.coupleId || '') + ':' + (Number(act.memberIdx) || 0);
        if (!state.majVotes[state.majStep]) state.majVotes[state.majStep] = {};
        state.majVotes[state.majStep][vKey] = Number(act.payload.choiceIdx);
        playTick();
        render();
        return;
      }
      var curCouple = couples[state.coupleIdx];
      if (!curCouple || act.coupleId !== curCouple.id || !state.revealed) return;
      var sKey = curCouple.id + ':' + state.qStep;
      if (act.roundKey && act.roundKey !== 'st-' + curCouple.id + '-' + state.qStep) return;
      if (!state.phoneVotes[sKey]) state.phoneVotes[sKey] = {};
      state.phoneVotes[sKey][act.memberIdx] = Number(act.payload.choiceIdx);
      playTick();
      render();
    });

    function clearTimeouts() {
      state.timeouts.forEach(clearTimeout);
      state.timeouts = [];
    }

    function getCoupleQuestions(cIdx) {
      var start = cIdx * state.questionsPerCouple;
      return shuffledPool.slice(start, start + state.questionsPerCouple);
    }

    function getTurn(coupleId) {
      if (!state.turns[coupleId]) {
        state.turns[coupleId] = { answers: [], done: false };
      }
      return state.turns[coupleId];
    }

    function getTurnMatches(coupleId) {
      var turn = state.turns[coupleId];
      if (!turn) return 0;
      return turn.answers.filter(Boolean).length;
    }

    function getCoupleScore(coupleId) {
      return getTurnMatches(coupleId) * 5;
    }

    function getNextPendingCoupleIdx() {
      for (var i = 0; i < couples.length; i++) {
        var idx = (state.coupleIdx + 1 + i) % couples.length;
        if (!getTurn(couples[idx].id).done) return idx;
      }
      return -1;
    }

    function renderMajority() {
      var qText = shuffledPool[state.majStep % shuffledPool.length] || '';
      var votesObj = state.majVotes[state.majStep] || {};
      var revInfo = state.majPhase === 'revealed' ? computeSintoniaMajorityResult(allPlayers, votesObj) : null;

      var stageHtml = '';
      if (state.majPhase === 'done') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box">' + ic('trophy', 16) + ' Rodada Individual Concluída!</div>' +
            '<div class="sintonia-question">Todas as ' + state.majTotal + ' perguntas foram respondidas!</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="st-maj-restart" class="btn btn-gold" type="button">' + ic('rotate-ccw', 14) + ' Nova Rodada</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.majPhase === 'hidden') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Maioria da Turma • Pergunta ' + (state.majStep + 1) + ' de ' + state.majTotal + '</div>' +
            '<div class="sintonia-question" style="font-size:1.35rem;">' + ic('eye-off', 20) + ' Pergunta oculta</div>' +
            '<p class="game-desc" style="margin-bottom:14px;">Todos votam no celular em quem da sala combina mais com a frase. Quem acertar a maioria ganha <strong>+5 pts</strong>!</p>' +
            '<button id="st-maj-reveal" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 24px;">' + ic('eye', 16) + ' Revelar Pergunta &amp; Abrir Votação!</button>' +
          '</div>'
        );
      } else if (state.majPhase === 'voting') {
        var votedCount = Object.keys(votesObj).length;
        var statusPills = allPlayers.map(function (p) {
          var v = votesObj[p.key];
          return '<span class="live-vote-pill ' + (v !== undefined ? 'voted' : '') + '">' + coupleEmblem(p.couple, 'sm') + ' ' + escapeHtml(p.name) + ': ' + (v !== undefined ? 'Votou ✓' : 'Aguardando...') + '</span>';
        }).join('');
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Maioria da Turma • Pergunta ' + (state.majStep + 1) + ' de ' + state.majTotal + ' (' + votedCount + '/' + allPlayers.length + ' votos)</div>' +
            '<div class="sintonia-question">“' + escapeHtml(qText) + '”</div>' +
            '<div class="live-votes-strip" style="margin:12px 0;">' + statusPills + '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="st-maj-score" class="btn btn-gold" type="button">' + ic('check', 15) + ' Revelar Votos &amp; Pontuar Maioria!</button>' +
              '<button id="st-maj-skip" class="btn btn-ghost" type="button">' + ic('skip-forward', 14) + ' Pular</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        var winText = revInfo && revInfo.winningLabels.length
          ? revInfo.winningLabels.join(' & ') + ' (' + revInfo.maxVotes + (revInfo.maxVotes === 1 ? ' voto)' : ' votos)')
          : 'Nenhum voto recebido';
        var breakdownPills = allPlayers.map(function (p) {
          var v = votesObj[p.key];
          var choiceLabel = v === undefined ? 'Não votou' : (v === allPlayers.length ? 'Ninguém' : (allPlayers[v] ? allPlayers[v].name : '—'));
          var hit = revInfo && revInfo.matchedVoterKeys.indexOf(p.key) !== -1;
          return '<span class="live-vote-pill ' + (hit ? 'voted' : '') + '">' + escapeHtml(p.name) + ' → <strong>' + escapeHtml(choiceLabel) + '</strong>' + (hit ? ' (+5)' : '') + '</span>';
        }).join('');
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Resultado • Pergunta ' + (state.majStep + 1) + ' de ' + state.majTotal + '</div>' +
            '<div class="sintonia-question" style="font-size:1.15rem;margin-bottom:8px;">“' + escapeHtml(qText) + '”</div>' +
            '<div class="emoji-answer-box" style="margin-bottom:12px;">' + ic('trophy', 16) + ' MAIS VOTADO(A): ' + escapeHtml(winText) + '</div>' +
            '<div class="live-votes-strip" style="margin:10px 0;">' + breakdownPills + '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="st-maj-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + (state.majStep + 1 >= state.majTotal ? ' Finalizar Rodada' : ' Próxima Pergunta') + '</button>' +
              '<button id="st-maj-redo" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer Votação</button>' +
            '</div>' +
          '</div>'
        );
      }

      syncGame({
        type: 'sintonia-tv',
        playMode: 'majority',
        gameId: gameId,
        phase: state.majPhase,
        qStep: state.majStep,
        totalQ: state.majTotal,
        q: (state.majPhase === 'voting' || state.majPhase === 'revealed') ? qText : '',
        options: allPlayers.map(function (p) { return p.name; }),
        roundKey: 'st-maj-' + state.majStep,
        winningLabels: revInfo ? revInfo.winningLabels : [],
        winnerIdxs: revInfo ? revInfo.winnerIdxs : []
      });

      var ranked = couples.map(function (c) {
        var s = state.majScores[c.id] || 0;
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      var pills = ranked.map(function (item, idx) {
        return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(item.couple, 'sm') + ' <strong>' + escapeHtml(item.couple.name) + '</strong><br />' + item.score + ' pts</div>';
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Modo</label><select id="st-play-mode" class="form-control">' +
              '<option value="couple">Equipe / Casal (Clássico)</option>' +
              '<option value="majority" selected>Individual (Maioria da Turma)</option>' +
            '</select></div>' +
            '<div class="form-group"><label>Perguntas</label><select id="st-maj-total" class="form-control">' +
              [7, 10, 15].map(function (n) {
                return '<option value="' + n + '"' + (state.majTotal === n ? ' selected' : '') + '>' + n + ' perguntas</option>';
              }).join('') +
            '</select></div>' +
          '</div>' +
          '<div class="tv-toolbar-left">' +
            '<button id="st-maj-shuffle" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 14) + ' Embaralhar</button>' +
          '</div>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar da Maioria (+5 pts por acerto)</h4><div class="cm-round-btns"><button id="st-maj-apply-exact" class="btn btn-sm" type="button">' + ic('plus', 14) + ' Lançar Pontos Exatos</button><button id="st-maj-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
          '<div id="st-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('st-play-mode').addEventListener('change', function () {
        state.playMode = this.value === 'majority' ? 'majority' : 'couple';
        render();
      });
      document.getElementById('st-maj-total').addEventListener('change', function () {
        state.majTotal = Number(this.value) || 10;
        state.majStep = 0;
        state.majPhase = 'hidden';
        render();
      });
      document.getElementById('st-maj-shuffle').addEventListener('click', function () {
        shuffledPool = shuffle(SINTONIA_QUESTIONS);
        state.majStep = 0;
        state.majPhase = 'hidden';
        state.majVotes = {};
        state.majAwarded = {};
        couples.forEach(function (c) { state.majScores[c.id] = 0; });
        playTick();
        render();
      });

      var revBtn = document.getElementById('st-maj-reveal');
      if (revBtn) revBtn.addEventListener('click', function () {
        state.majPhase = 'voting';
        playTick();
        render();
      });

      var scoreBtn = document.getElementById('st-maj-score');
      if (scoreBtn) scoreBtn.addEventListener('click', function () {
        var res = computeSintoniaMajorityResult(allPlayers, state.majVotes[state.majStep] || {});
        if (!state.majAwarded[state.majStep]) {
          var awarded = {};
          res.matchedVoterKeys.forEach(function (vk) {
            var p = allPlayers.find(function (pl) { return pl.key === vk; });
            if (p) {
              awarded[p.couple.id] = (awarded[p.couple.id] || 0) + 5;
              state.majScores[p.couple.id] = (state.majScores[p.couple.id] || 0) + 5;
            }
          });
          state.majAwarded[state.majStep] = awarded;
        }
        state.majPhase = 'revealed';
        playSuccess();
        render();
      });

      var skipBtn = document.getElementById('st-maj-skip');
      if (skipBtn) skipBtn.addEventListener('click', function () {
        if (state.majStep + 1 >= state.majTotal) state.majPhase = 'done';
        else { state.majStep += 1; state.majPhase = 'hidden'; }
        render();
      });

      var nextBtn = document.getElementById('st-maj-next');
      if (nextBtn) nextBtn.addEventListener('click', function () {
        if (state.majStep + 1 >= state.majTotal) {
          state.majPhase = 'done';
          playFanfare();
        } else {
          state.majStep += 1;
          state.majPhase = 'hidden';
        }
        render();
      });

      var redoBtn = document.getElementById('st-maj-redo');
      if (redoBtn) redoBtn.addEventListener('click', function () {
        var prev = state.majAwarded[state.majStep];
        if (prev) {
          Object.keys(prev).forEach(function (cid) {
            state.majScores[cid] = Math.max(0, (state.majScores[cid] || 0) - prev[cid]);
          });
          delete state.majAwarded[state.majStep];
        }
        delete state.majVotes[state.majStep];
        state.majPhase = 'voting';
        render();
      });

      var restartBtn = document.getElementById('st-maj-restart');
      if (restartBtn) restartBtn.addEventListener('click', function () {
        shuffledPool = shuffle(SINTONIA_QUESTIONS);
        state.majStep = 0;
        state.majPhase = 'hidden';
        state.majVotes = {};
        state.majAwarded = {};
        couples.forEach(function (c) { state.majScores[c.id] = 0; });
        render();
      });

      document.getElementById('st-maj-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.majScores, true);
        var fb = document.getElementById('st-fb');
        fb.textContent = 'Pontos exatos lançados no Placar Geral!';
        fb.classList.remove('hidden');
      });

      document.getElementById('st-maj-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('st-fb');
        fb.textContent = 'Pódio 30/20/10 aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });
    }

    function render() {
      saveGP(gameId, {
        playMode: state.playMode,
        coupleIdx: state.coupleIdx,
        questionsPerCouple: state.questionsPerCouple,
        qStep: state.qStep,
        turns: state.turns,
        majStep: state.majStep,
        majTotal: state.majTotal,
        majPhase: state.majPhase === 'done' ? 'done' : 'hidden',
        majVotes: state.majVotes,
        majAwarded: state.majAwarded,
        majScores: state.majScores
      });
      if (state.playMode === 'majority') {
        renderMajority();
        return;
      }
      var currentCouple = couples[state.coupleIdx];
      var turn = getTurn(currentCouple.id);
      var qList = getCoupleQuestions(state.coupleIdx);
      var totalQ = qList.length;

      var coupleOpts = couples.map(function (c, idx) {
        return '<option value="' + idx + '" ' + (idx === state.coupleIdx ? 'selected' : '') + '>' + escapeHtml(c.name) + '</option>';
      }).join('');

      var stageHtml = '';
      if (turn.done) {
        var matches = getTurnMatches(currentCouple.id);
        var pts = matches * 5;
        var nextIdx = getNextPendingCoupleIdx();
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box">' + ic('check-circle', 16) + ' Turno concluído: ' + escapeHtml(currentCouple.name) + '</div>' +
            '<div class="sintonia-question">' + matches + ' de ' + totalQ + ' matches — <strong>' + pts + ' pontos!</strong></div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              (nextIdx !== -1
                ? '<button id="st-next-couple" class="btn btn-gold" type="button" data-next-idx="' + nextIdx + '">' + ic('arrow-right', 15) + ' Chamar Próximo Casal (' + escapeHtml(couples[nextIdx].name) + ')</button>'
                : '') +
              '<button id="st-redo" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer turno deste casal</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        var qText = qList[state.qStep] || '';
        var questionAreaHtml = '';
        if (!state.revealed) {
          questionAreaHtml = (
            '<div class="sintonia-question" style="font-size:1.35rem;">' + ic('eye-off', 20) + ' Pergunta oculta</div>' +
            '<p class="game-desc" style="margin-bottom:14px;">Organize o casal <strong>' + escapeHtml(currentCouple.name) + '</strong> antes de revelar a pergunta na tela.</p>' +
            '<div class="taboo-controls">' +
              '<button id="st-reveal" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 24px;">' + ic('eye', 16) + ' Revelar Pergunta</button>' +
            '</div>' +
            (state.qStep > 0
              ? '<div style="margin-top:12px;"><button id="st-back" class="btn btn-sm btn-ghost" type="button">' + ic('arrow-left', 14) + ' Pergunta anterior</button></div>'
              : '')
          );
        } else {
          var stMembers = getCoupleMembers(currentCouple);
          var voteLabel = function (idx) {
            return idx === stMembers.length ? 'Ninguém' : (stMembers[idx] || '');
          };
          var sKey = currentCouple.id + ':' + state.qStep;
          var votesObj = state.phoneVotes[sKey] || {};
          var allVoted = stMembers.length >= 2 && stMembers.every(function (_, idx) { return votesObj[idx] !== undefined; });
          var allMatched = allVoted && stMembers.every(function (_, idx) { return votesObj[idx] === votesObj[0]; });
          var voteStripHtml = stMembers.length < 2
            ? '<div class="live-votes-strip"><span class="live-vote-pill">Modo Individual: faça dupla improvisada ou vote junto com a sala!</span></div>'
            : (
              '<div class="live-votes-strip">' +
                stMembers.map(function (mName, idx) {
                  var v = votesObj[idx];
                  return '<span class="live-vote-pill ' + (v !== undefined ? 'voted' : '') + '">' + escapeHtml(mName) + ': ' + (allVoted ? '<strong>' + escapeHtml(voteLabel(v)) + '</strong>' : (v !== undefined ? 'Votou!' : 'Aguardando...')) + '</span>';
                }).join('') +
              '</div>' +
              (allVoted
                ? '<div class="emoji-answer-box" style="margin-bottom:10px;">' + (allMatched ? ic('check-circle', 16) + ' DEU MATCH NO CELULAR!' : ic('x-circle', 16) + ' NÃO COMBINOU NO CELULAR!') + '</div>'
                : '')
            );

          questionAreaHtml = (
            '<div class="sintonia-question">“' + escapeHtml(qText) + '”</div>' +
            voteStripHtml +
            (state.countdownText ? '<div class="cm-timer-text" style="margin-bottom:10px;">' + escapeHtml(state.countdownText) + '</div>' : '') +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="st-yes" class="btn btn-gold" type="button">' + ic('check', 15) + ' Deu Match! (+5 pts)</button>' +
              '<button id="st-no" class="btn btn-red" type="button">' + ic('x-circle', 15) + ' Não Combinou (0 pts)</button>' +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:12px;">' +
              '<button id="st-hide" class="btn btn-sm btn-ghost" type="button">' + ic('eye-off', 14) + ' Ocultar pergunta</button>' +
              (state.qStep > 0
                ? '<button id="st-back" class="btn btn-sm btn-ghost" type="button">' + ic('arrow-left', 14) + ' Pergunta anterior</button>'
                : '') +
            '</div>'
          );
        }
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Vez do Casal • Pergunta ' + (state.qStep + 1) + ' de ' + totalQ,
              couple: currentCouple,
              coupleBadgeHtml: ic('heart', 14) + ' Casal de costas um para o outro'
            }) +
            questionAreaHtml +
          '</div>'
        );
      }

      syncGame({
        type: 'sintonia-tv',
        gameId: gameId,
        coupleId: currentCouple.id,
        coupleName: currentCouple.name,
        members: getCoupleMembers(currentCouple),
        qStep: state.qStep,
        totalQ: totalQ,
        revealed: state.revealed,
        done: turn.done,
        q: state.revealed ? (qList[state.qStep] || '') : '',
        roundKey: 'st-' + currentCouple.id + '-' + state.qStep
      });

      var pills = couples.map(function (c) {
        var t = state.turns[c.id];
        var m = getTurnMatches(c.id);
        var pts = m * 5;
        var label = t && (t.done || t.answers.length > 0)
          ? m + '/' + state.questionsPerCouple + ' matches • ' + pts + ' pts'
          : 'Aguardando';
        return '<div class="tv-couple-pill ' + (t && t.done ? 'has-val' : '') + '"><div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div><br />' + label + '</div>';
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Modo</label><select id="st-play-mode" class="form-control">' +
              '<option value="couple" selected>Equipe / Casal (Clássico)</option>' +
              '<option value="majority">Individual (Maioria da Turma)</option>' +
            '</select></div>' +
            '<div class="form-group"><label>Casal da vez</label><select id="st-couple" class="form-control">' + coupleOpts + '</select></div>' +
            '<div class="form-group"><label>Perguntas por casal</label><select id="st-count-opt" class="form-control">' +
              '<option value="5" ' + (state.questionsPerCouple === 5 ? 'selected' : '') + '>5 perguntas</option>' +
              '<option value="7" ' + (state.questionsPerCouple === 7 ? 'selected' : '') + '>7 perguntas</option>' +
              '<option value="10" ' + (state.questionsPerCouple === 10 ? 'selected' : '') + '>10 perguntas</option>' +
            '</select></div>' +
          '</div>' +
          '<div class="tv-toolbar-left">' +
            '<button id="st-shuffle" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 14) + ' Embaralhar</button>' +
            '<button id="st-count" class="btn btn-sm btn-red" type="button" ' + (turn.done || !state.revealed ? 'disabled' : '') + '>' + ic('bell', 14) + ' 3, 2, 1, JÁ!</button>' +
          '</div>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Sintonia Acumulada (1 casal por vez)</h4><div class="cm-round-btns"><button id="st-apply-exact" class="btn btn-sm" type="button">' + ic('plus', 14) + ' Lançar Pontos Exatos</button><button id="st-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
          '<div id="st-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('st-play-mode').addEventListener('change', function () {
        clearTimeouts();
        state.playMode = this.value === 'majority' ? 'majority' : 'couple';
        render();
      });

      document.getElementById('st-couple').addEventListener('change', function () {
        clearTimeouts();
        state.coupleIdx = Number(this.value) || 0;
        var nextTurn = getTurn(couples[state.coupleIdx].id);
        state.qStep = Math.min(nextTurn.answers.length, state.questionsPerCouple - 1);
        state.revealed = false;
        state.countdownText = '';
        render();
      });

      document.getElementById('st-count-opt').addEventListener('change', function () {
        clearTimeouts();
        state.questionsPerCouple = Number(this.value) || 7;
        shuffledPool = shuffle(SINTONIA_QUESTIONS);
        state.turns = {};
        state.qStep = 0;
        state.revealed = false;
        state.countdownText = '';
        render();
      });

      document.getElementById('st-shuffle').addEventListener('click', function () {
        clearTimeouts();
        shuffledPool = shuffle(SINTONIA_QUESTIONS);
        state.turns = {};
        state.qStep = 0;
        state.revealed = false;
        state.countdownText = '';
        playTick();
        render();
      });

      document.getElementById('st-count').addEventListener('click', function () {
        clearTimeouts();
        var steps = ['3...', '2...', '1...', '👉 APONTEM JÁ!'];
        steps.forEach(function (txt, idx) {
          state.timeouts.push(setTimeout(function () {
            state.countdownText = txt;
            if (idx === 3) playSuccess(); else playTick();
            render();
          }, idx * 550));
        });
      });

      function recordAnswer(matched) {
        clearTimeouts();
        state.countdownText = '';
        turn.answers[state.qStep] = matched;
        if (matched) playSuccess(); else playError();

        if (state.qStep + 1 >= totalQ) {
          turn.done = true;
          if (getTurnMatches(currentCouple.id) === totalQ) {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          }
        } else {
          state.qStep += 1;
        }
        render();
      }

      var revealBtn = document.getElementById('st-reveal');
      var hideBtn = document.getElementById('st-hide');
      var yesBtn = document.getElementById('st-yes');
      var noBtn = document.getElementById('st-no');
      var backBtn = document.getElementById('st-back');
      var nextCoupleBtn = document.getElementById('st-next-couple');
      var redoBtn = document.getElementById('st-redo');

      if (revealBtn) revealBtn.addEventListener('click', function () {
        state.revealed = true;
        playTick();
        render();
      });
      if (hideBtn) hideBtn.addEventListener('click', function () {
        clearTimeouts();
        state.countdownText = '';
        state.revealed = false;
        render();
      });
      if (yesBtn) yesBtn.addEventListener('click', function () { recordAnswer(true); });
      if (noBtn) noBtn.addEventListener('click', function () { recordAnswer(false); });
      if (backBtn) backBtn.addEventListener('click', function () {
        clearTimeouts();
        state.qStep = Math.max(0, state.qStep - 1);
        state.countdownText = '';
        render();
      });
      if (nextCoupleBtn) nextCoupleBtn.addEventListener('click', function () {
        clearTimeouts();
        state.coupleIdx = Number(this.getAttribute('data-next-idx')) || 0;
        state.qStep = 0;
        state.revealed = false;
        state.countdownText = '';
        render();
      });
      if (redoBtn) redoBtn.addEventListener('click', function () {
        clearTimeouts();
        state.turns[currentCouple.id] = { answers: [], done: false };
        state.qStep = 0;
        state.revealed = false;
        state.countdownText = '';
        render();
      });

      document.getElementById('st-apply-exact').addEventListener('click', function () {
        var map = {};
        couples.forEach(function (c) { map[c.id] = getCoupleScore(c.id); });
        api.applyGameScores(gameId, map, true);
        var fb = document.getElementById('st-fb');
        fb.textContent = 'Pontos exatos lançados no Placar Geral!';
        fb.classList.remove('hidden');
      });
      document.getElementById('st-apply-podium').addEventListener('click', function () {
        var ranked = couples.map(function (c) {
          var s = getCoupleScore(c.id);
          return { couple: c, score: s, tieKey: String(s) };
        }).sort(function (a, b) { return b.score - a.score; });
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('st-fb');
        fb.textContent = 'Pódio 30/20/10 aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });
    }

    activeCleanup = clearTimeouts;
    render();
  }

  // =========================================================
  // 8. CRONÔMETRO COMPARADOR DE EQUIPES (CASAL OU CADA INTEGRANTE)
  // =========================================================
  function mountRaceTimer(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var game = api.getGameById(gameId);
    var gp = loadGP(gameId) || {};
    var state = {
      phase: gp.phase === 'compare' ? 'compare' : 'turn', // 'turn' | 'compare'
      mode: gp.mode || ((game && game.timerMode === 'individual') ? 'individual' : 'couple'),
      slotIdx: Number(gp.slotIdx) || 0,
      running: false,
      startedAt: 0,
      rafId: null,
      results: gp.results || {} // { slotKey: { time } }
    };

    function formatClock(sec) {
      var mins = Math.floor(sec / 60);
      var rem = sec - mins * 60;
      var whole = Math.floor(rem);
      var cent = Math.floor((rem - whole) * 100);
      return String(mins).padStart(2, '0') + ':' + String(whole).padStart(2, '0') + '.' + String(cent).padStart(2, '0');
    }

    function getSlots() {
      return buildTurnSlots(couples, state.mode);
    }

    function getNextPendingIdx(slots) {
      for (var i = 1; i <= slots.length; i++) {
        var idx = (state.slotIdx + i) % slots.length;
        if (!state.results[slots[idx].key]) return idx;
      }
      return -1;
    }

    function allPlayed(slots) {
      return slots.every(function (s) { return Boolean(state.results[s.key]); });
    }

    function getRankedResults(slots) {
      var list = [];
      couples.forEach(function (c) {
        var cSlots = slots.filter(function (s) { return s.couple.id === c.id; });
        var recorded = cSlots.filter(function (s) { return Boolean(state.results[s.key]); });
        if (!recorded.length) return;
        var totalTime = 0;
        var details = [];
        recorded.forEach(function (s) {
          var t = state.results[s.key].time;
          totalTime += t;
          details.push(s.memberName + ': ' + formatClock(t));
        });
        list.push({
          couple: c,
          time: totalTime,
          details: details,
          tieKey: totalTime.toFixed(2)
        });
      });
      list.sort(function (a, b) { return a.time - b.time; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      saveGP(gameId, { phase: state.phase, mode: state.mode, slotIdx: state.slotIdx, targetSec: state.targetSec, results: state.results });
      var slots = getSlots();
      if (state.slotIdx >= slots.length) state.slotIdx = 0;
      var currentSlot = slots[state.slotIdx];
      var currentRes = state.results[currentSlot.key];
      var nextIdx = getNextPendingIdx(slots);
      var doneAll = allPlayed(slots);

      var colsCount = slots.length + 1;
      var stepperHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(' + Math.min(colsCount, 4) + ',minmax(0,1fr));">';
      slots.forEach(function (s, idx) {
        var r = state.results[s.key];
        var cls = '';
        if (state.phase === 'turn' && idx === state.slotIdx) cls = r ? 'cleared' : 'current';
        else if (r) cls = 'cleared';
        stepperHtml += (
          '<button class="cm-step-pill ' + cls + '" type="button" data-rt-goto="' + idx + '" style="cursor:pointer;">' +
            '<strong>' + escapeHtml(s.couple.emoji + ' ' + s.memberName) + '</strong>' +
            (r ? formatClock(r.time) + ' ✓' : 'Aguardando') +
          '</button>'
        );
      });
      stepperHtml += (
        '<button class="cm-step-pill ' + (state.phase === 'compare' ? 'current' : '') + '" type="button" data-rt-compare="1" style="cursor:pointer;">' +
          '<strong>🏆 Comparar</strong>' +
          (doneAll ? 'Pronto!' : 'Tempos') +
        '</button>'
      );
      stepperHtml += '</div>';

      var stageHtml = '';
      if (state.phase === 'compare') {
        var ranked = getRankedResults(slots);
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhuma equipe cronometrada ainda!</p>' +
              '<button id="rt-back-turn" class="btn btn-gold" type="button">◀ Voltar aos Turnos</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var bannerTitle = tied.length > 1
            ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
            : ic('trophy', 16) + ' Equipe Mais Rápida: ' + escapeHtml(winner.couple.name) + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var gap = item.time - winner.time;
            var gapLabel = item.rank === 1 ? 'Líder!' : '+' + gap.toFixed(2) + 's';
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            var subInfo = state.mode === 'individual' ? item.details.map(escapeHtml).join(' + ') + '<br />' : '';
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                '<div class="podium-pts">' + formatClock(item.time) + '</div>' +
                '<div class="couple-wins">' + subInfo + gapLabel + ' • <strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + bannerTitle + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="rt-apply" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="rt-reset-round" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Nova Rodada</button>' +
              '</div>' +
              '<div id="rt-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else {
        var clockText = state.running ? '00:00.00' : (currentRes ? formatClock(currentRes.time) : '00:00.00');
        var actionBtns = '';
        if (state.running) {
          actionBtns = '<button id="rt-btn-toggle" class="btn btn-red" type="button">' + ic('stop', 15) + ' TERMINOU! PARAR TEMPO (Espaço)</button>';
        } else if (currentRes) {
          actionBtns = (
            (nextIdx !== -1
              ? '<button id="rt-next-couple" class="btn btn-gold" type="button" data-next="' + nextIdx + '">' + ic('arrow-right', 15) + ' Próximo Turno (' + escapeHtml(slots[nextIdx].memberName) + ')</button>'
              : '<button id="rt-go-compare" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Comparar Tempos &amp; Ver Vencedor!</button>') +
            ' <button id="rt-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer tentativa</button>'
          );
        } else {
          actionBtns = '<button id="rt-btn-toggle" class="btn btn-gold" type="button">' + ic('play', 15) + ' INICIAR CRONÔMETRO (Espaço)</button>';
        }

        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Vez de agora • Turno ' + (state.slotIdx + 1) + ' de ' + slots.length,
              personName: state.mode === 'individual' ? currentSlot.memberName : '',
              couple: currentSlot.couple
            }) +
            '<div class="milestone-note">' + (state.running ? ic('zap', 14) + ' Valendo! Pare o tempo assim que concluir a prova!' : (currentRes ? 'Tempo registrado!' : 'Clique em Iniciar (ou aperte Espaço) na largada!')) + '</div>' +
            '<div id="rt-clock-el" class="ts-clock">' + clockText + '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' + actionBtns + '</div>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Modo da disputa</label><select id="rt-mode" class="form-control">' +
              '<option value="individual" ' + (state.mode === 'individual' ? 'selected' : '') + '>Cada integrante (2 turnos/casal — soma tempos)</option>' +
              '<option value="couple" ' + (state.mode === 'couple' ? 'selected' : '') + '>Casal junto (1 turno/casal)</option>' +
            '</select></div>' +
          '</div>' +
          '<div class="milestone-note">Dica: coloque nomes como "Ana &amp; João" em Editar Casais!</div>' +
        '</div>' +
        stepperHtml +
        stageHtml
      );

      document.getElementById('rt-mode').addEventListener('change', function () {
        if (state.running) return;
        state.mode = this.value;
        state.results = {};
        state.slotIdx = 0;
        state.phase = 'turn';
        render();
      });

      body.querySelectorAll('[data-rt-goto]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (state.running) return;
          state.slotIdx = Number(this.getAttribute('data-rt-goto')) || 0;
          state.phase = 'turn';
          render();
        });
      });

      var cmpBtn = body.querySelector('[data-rt-compare]');
      if (cmpBtn) {
        cmpBtn.addEventListener('click', function () {
          if (state.running) return;
          state.phase = 'compare';
          render();
          if (allPlayed(slots) && api.launchConfetti) api.launchConfetti();
        });
      }

      var toggleBtn = document.getElementById('rt-btn-toggle');
      if (toggleBtn) toggleBtn.addEventListener('click', toggle);

      var nextBtn = document.getElementById('rt-next-couple');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          state.slotIdx = Number(this.getAttribute('data-next')) || 0;
          state.phase = 'turn';
          render();
        });
      }

      var goCmpBtn = document.getElementById('rt-go-compare');
      if (goCmpBtn) {
        goCmpBtn.addEventListener('click', function () {
          state.phase = 'compare';
          playFanfare();
          render();
          if (api.launchConfetti) api.launchConfetti();
        });
      }

      var retryBtn = document.getElementById('rt-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          delete state.results[currentSlot.key];
          render();
        });
      }

      var backTurnBtn = document.getElementById('rt-back-turn');
      if (backTurnBtn) {
        backTurnBtn.addEventListener('click', function () {
          state.phase = 'turn';
          render();
        });
      }

      var resetRoundBtn = document.getElementById('rt-reset-round');
      if (resetRoundBtn) {
        resetRoundBtn.addEventListener('click', function () {
          state.results = {};
          state.slotIdx = 0;
          state.phase = 'turn';
          render();
        });
      }

      var applyBtn = document.getElementById('rt-apply');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          var ranked = getRankedResults(slots);
          if (!ranked.length) return;
          applyRankedPodium(gameId, ranked);
          var fb = document.getElementById('rt-fb');
          fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }
    }

    function loop() {
      if (!state.running) return;
      var elapsed = (performance.now() - state.startedAt) / 1000;
      var el = document.getElementById('rt-clock-el');
      if (el) el.textContent = formatClock(elapsed);
      state.rafId = requestAnimationFrame(loop);
    }

    function toggle() {
      if (state.phase !== 'turn') return;
      var slots = getSlots();
      var currentSlot = slots[state.slotIdx];
      if (!state.running) {
        if (state.results[currentSlot.key]) return;
        state.running = true;
        state.startedAt = performance.now();
        playTone(660, 0.12, 'sine');
        render();
        state.rafId = requestAnimationFrame(loop);
      } else {
        state.running = false;
        if (state.rafId) cancelAnimationFrame(state.rafId);
        var elapsed = (performance.now() - state.startedAt) / 1000;
        state.results[currentSlot.key] = { time: elapsed };
        playSuccess();
        render();
      }
    }

    function onKey(e) {
      if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) {
        e.preventDefault();
        toggle();
      }
    }
    onPhoneAction(function (act) {
      if (act.actionType !== 'ten_seconds_toggle') return;
      var slots = getSlots();
      var cur = slots[state.slotIdx];
      if (!cur) return;
      var mIdx = parseMemberIdx(cur.key);
      if (act.coupleId === cur.couple.id && (state.mode === 'couple' || act.memberIdx === mIdx)) {
        toggle();
      }
    });
    document.addEventListener('keydown', onKey);
    activeCleanup = function () {
      state.running = false;
      if (state.rafId) cancelAnimationFrame(state.rafId);
      document.removeEventListener('keydown', onKey);
    };
    render();
  }

  // =========================================================
  // 9. CORRIDA DOS TRAÇOS COM UNO (TABULEIRO DIGITAL NA TV)
  // =========================================================
  function mountUnoRace(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var state = {
      totalDashes: 48,
      turnIdx: 0,
      direction: 1, // 1 horário | -1 anti-horário
      progress: {},
      finishOrder: [],
      lastMarkedRange: null,
      pendingAttack: null, // { amount: 2 | 4 }
      history: [],
      toastMsg: 'Virem uma carta de UNO e cliquem no número abaixo para riscar automático!'
    };

    function resetBoard(newTotal) {
      if (newTotal) state.totalDashes = newTotal;
      state.turnIdx = 0;
      state.direction = 1;
      state.progress = {};
      couples.forEach(function (c) { state.progress[c.id] = 0; });
      state.finishOrder = [];
      state.lastMarkedRange = null;
      state.pendingAttack = null;
      state.history = [];
      state.toastMsg = 'Tabuleiro pronto! Vez de ' + couples[0].emoji + ' ' + couples[0].name + '.';
    }
    resetBoard(48);

    function saveSnapshot() {
      state.history.push(JSON.stringify({
        turnIdx: state.turnIdx,
        direction: state.direction,
        progress: state.progress,
        finishOrder: state.finishOrder,
        lastMarkedRange: state.lastMarkedRange,
        toastMsg: state.toastMsg
      }));
      if (state.history.length > 40) state.history.shift();
    }

    function undo() {
      if (!state.history.length) return;
      var snap = JSON.parse(state.history.pop());
      state.turnIdx = snap.turnIdx;
      state.direction = snap.direction;
      state.progress = snap.progress;
      state.finishOrder = snap.finishOrder;
      state.lastMarkedRange = snap.lastMarkedRange;
      state.pendingAttack = null;
      state.toastMsg = '↩ Última jogada desfeita.';
      render();
    }

    function isFinished(cid) {
      return state.finishOrder.indexOf(cid) !== -1;
    }

    function advanceTurn(steps) {
      var remainingCouples = couples.filter(function (c) { return !isFinished(c.id); });
      if (!remainingCouples.length) return;
      var idx = state.turnIdx;
      var count = steps || 1;
      var guard = 0;
      while (count > 0 && guard < 12) {
        idx = (idx + state.direction + couples.length) % couples.length;
        if (!isFinished(couples[idx].id)) count -= 1;
        guard += 1;
      }
      state.turnIdx = idx;
    }

    function playNumberCard(num) {
      if (state.pendingAttack || state.finishOrder.length >= couples.length) return;
      var activeCouple = couples[state.turnIdx];
      if (isFinished(activeCouple.id)) {
        advanceTurn(1);
        render();
        return;
      }

      saveSnapshot();
      var done = state.progress[activeCouple.id] || 0;
      var left = state.totalDashes - done;

      if (num === 0) {
        playError();
        state.lastMarkedRange = null;
        state.toastMsg = activeCouple.emoji + ' ' + activeCouple.name + ' tirou 0 — nada riscado! Passa a vez.';
        advanceTurn(1);
        render();
        return;
      }

      if (num > left) {
        playError();
        state.lastMarkedRange = null;
        state.toastMsg = '🚫 PASSOU! ' + activeCouple.emoji + ' ' + activeCouple.name + ' tirou ' + num + ', mas só faltavam ' + left + ' traço(s)!';
        advanceTurn(1);
        render();
        return;
      }

      var newDone = done + num;
      state.progress[activeCouple.id] = newDone;
      state.lastMarkedRange = { coupleId: activeCouple.id, from: done, to: newDone };

      if (newDone >= state.totalDashes) {
        state.finishOrder.push(activeCouple.id);
        var place = state.finishOrder.length;
        var medal = place === 1 ? '🥇' : place === 2 ? '🥈' : '🥉';
        playFanfare();
        if (api.launchConfetti) api.launchConfetti();
        var remaining = couples.filter(function (c) { return !isFinished(c.id); });
        if (remaining.length === 1) {
          var lastCouple = remaining[0];
          state.finishOrder.push(lastCouple.id);
          var lastPlace = state.finishOrder.length;
          var lastMedal = lastPlace === 3 ? '🥉' : lastPlace + 'º';
          state.toastMsg = medal + ' ' + activeCouple.emoji + ' ' + activeCouple.name + ' fechou em ' + place + 'º lugar! ' + lastMedal + ' ' + lastCouple.emoji + ' ' + lastCouple.name + ' fica automaticamente em ' + lastPlace + 'º — Corrida finalizada!';
        } else {
          state.toastMsg = medal + ' ' + activeCouple.emoji + ' ' + activeCouple.name + ' ZEROU o tabuleiro e fechou em ' + place + 'º lugar!';
        }
      } else {
        playSuccess();
        state.toastMsg = activeCouple.emoji + ' ' + activeCouple.name + ' riscou +' + num + ' traços! (Faltam ' + (state.totalDashes - newDone) + ')';
      }

      advanceTurn(1);
      render();
    }

    function playActionCard(action) {
      if (state.finishOrder.length >= couples.length) return;
      var activeCouple = couples[state.turnIdx];
      if (action === 'skip') {
        saveSnapshot();
        state.lastMarkedRange = null;
        playTick();
        advanceTurn(2);
        state.toastMsg = '⊘ ' + activeCouple.emoji + ' ' + activeCouple.name + ' usou BLOQUEIO! Próximo casal pulado!';
        render();
      } else if (action === 'reverse') {
        saveSnapshot();
        state.lastMarkedRange = null;
        state.direction *= -1;
        playTick();
        advanceTurn(1);
        state.toastMsg = '⇄ ' + activeCouple.emoji + ' ' + activeCouple.name + ' INVERTEU a ordem da corrida!';
        render();
      } else if (action === 'plus2' || action === 'plus4') {
        var amount = action === 'plus2' ? 2 : 4;
        state.pendingAttack = { amount: amount };
        playTone(440, 0.14, 'triangle');
        render();
      }
    }

    function applyAttackTo(targetId) {
      if (!state.pendingAttack) return;
      var amt = state.pendingAttack.amount;
      var target = couples.find(function (c) { return c.id === targetId; });
      if (!target) return;

      saveSnapshot();
      var current = state.progress[targetId] || 0;
      state.progress[targetId] = Math.max(0, current - amt);
      // Se o rival já havia fechado mas foi atacado (caso raro), reabre
      state.finishOrder = state.finishOrder.filter(function (id) { return id !== targetId || state.progress[id] >= state.totalDashes; });
      state.lastMarkedRange = null;
      state.pendingAttack = null;
      playError();
      state.toastMsg = '🔥 +' + amt + ' traços devolvidos para ' + target.emoji + ' ' + target.name + '!';
      advanceTurn(1);
      render();
    }

    function render() {
      var activeCouple = couples[state.turnIdx];
      var allFinished = state.finishOrder.length >= couples.length;

      var boardsHtml = couples.map(function (c, idx) {
        var done = state.progress[c.id] || 0;
        var left = state.totalDashes - done;
        var finIdx = state.finishOrder.indexOf(c.id);
        var isActive = !allFinished && idx === state.turnIdx && finIdx === -1;
        var badge = finIdx !== -1
          ? (finIdx === 0 ? '🥇 1º' : finIdx === 1 ? '🥈 2º' : '🥉 3º' + (done < state.totalDashes ? ' (' + done + '/' + state.totalDashes + ')' : ''))
          : done + '/' + state.totalDashes + ' (-' + left + ')';

        var dashesHtml = '';
        for (var i = 0; i < state.totalDashes; i++) {
          var isMarked = i < done;
          var isJust = state.lastMarkedRange && state.lastMarkedRange.coupleId === c.id && i >= state.lastMarkedRange.from && i < state.lastMarkedRange.to;
          dashesHtml += '<div class="uno-dash ' + (isMarked ? 'marked' : '') + ' ' + (isJust ? 'just-marked' : '') + '">' + (isMarked ? '+' : '|') + '</div>';
        }

        return (
          '<section class="uno-board ' + (isActive ? 'active-turn' : '') + ' ' + (finIdx !== -1 ? 'finished' : '') + '" style="--couple-color:' + escapeHtml(c.color) + '">' +
            '<div class="uno-board-head" data-uno-turn="' + idx + '" title="Clique para passar a vez para este casal">' +
              '<span class="uno-board-name">' + escapeHtml(c.emoji + ' ' + c.name) + (isActive ? ' ◀' : '') + '</span>' +
              '<span class="uno-board-count">' + badge + '</span>' +
            '</div>' +
            '<div class="uno-dashes-grid">' + dashesHtml + '</div>' +
          '</section>'
        );
      }).join('');

      var disabledAttr = allFinished ? ' disabled' : '';
      var numColors = ['u-red', 'u-blue', 'u-green', 'u-yellow'];
      var numCardsHtml = '';
      for (var n = 0; n <= 9; n++) {
        numCardsHtml += '<button class="uno-card-btn ' + numColors[n % 4] + '" type="button" data-uno-num="' + n + '"' + disabledAttr + '>' + n + '</button>';
      }
      var actionCardsHtml = (
        '<button class="uno-card-btn u-dark" type="button" data-uno-act="skip"' + disabledAttr + '>⊘ Bloq</button>' +
        '<button class="uno-card-btn u-dark" type="button" data-uno-act="reverse"' + disabledAttr + '>⇄ Inv</button>' +
        '<button class="uno-card-btn u-dark" type="button" data-uno-act="plus2"' + disabledAttr + '>+2</button>' +
        '<button class="uno-card-btn u-dark" type="button" data-uno-act="plus4"' + disabledAttr + '>+4</button>'
      );

      var attackHtml = '';
      if (state.pendingAttack) {
        var targets = couples.filter(function (c, idx) { return idx !== state.turnIdx && !isFinished(c.id); });
        attackHtml = (
          '<div class="uno-attack-bar">' +
            '<span>' + ic('flame', 15) + ' Carta <strong>+' + state.pendingAttack.amount + '</strong>! Escolha qual casal rival recebe mais traços:</span>' +
            targets.map(function (t) {
              return '<button class="btn btn-sm btn-gold" type="button" data-uno-target="' + escapeHtml(t.id) + '">' + coupleEmblem(t, 'sm') + ' ' + escapeHtml(t.name) + '</button>';
            }).join('') +
            '<button class="btn btn-sm btn-ghost" type="button" id="uno-cancel-atk">Cancelar</button>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Tamanho da folha</label><select id="uno-size" class="form-control">' +
              '<option value="32" ' + (state.totalDashes === 32 ? 'selected' : '') + '>32 traços (Rápida)</option>' +
              '<option value="48" ' + (state.totalDashes === 48 ? 'selected' : '') + '>48 traços (Original)</option>' +
              '<option value="64" ' + (state.totalDashes === 64 ? 'selected' : '') + '>64 traços (Longa)</option>' +
            '</select></div>' +
            '<button id="uno-random" class="btn btn-sm" type="button"' + disabledAttr + '>' + ic('shuffle', 14) + ' Sortear Carta (1–9)</button>' +
            '<button id="uno-undo" class="btn btn-sm btn-ghost" type="button" ' + (!state.history.length ? 'disabled' : '') + '>' + ic('undo', 14) + ' Desfazer</button>' +
          '</div>' +
          '<div class="milestone-note">' +
            (allFinished ? ic('trophy', 14) + ' Corrida finalizada!' : 'Vez de: <strong>' + escapeHtml(activeCouple.name) + '</strong> (' + (state.direction === 1 ? '↻ Horário' : '↺ Anti-horário') + ')') +
          '</div>' +
        '</div>' +
        (!allFinished
          ? renderTurnBanner({
              eyebrow: 'Vez do Casal • ' + (state.direction === 1 ? '↻ Sentido Horário' : '↺ Anti-horário'),
              couple: activeCouple,
              compact: true
            })
          : '') +
        '<div class="uno-toast">' + escapeHtml(state.toastMsg) + '</div>' +
        '<div class="uno-boards-grid">' + boardsHtml + '</div>' +
        '<div class="uno-cards-wrap">' +
          '<div class="uno-cards-bar">' + numCardsHtml + actionCardsHtml + '</div>' +
          attackHtml +
        '</div>' +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head">' +
            '<h4>Resultado</h4>' +
            '<div class="cm-round-btns">' +
              '<button id="uno-reset" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Reiniciar Folhas</button>' +
              '<button id="uno-apply" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
            '</div>' +
          '</div>' +
          '<div id="uno-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('uno-size').addEventListener('change', function () {
        resetBoard(Number(this.value) || 48);
        render();
      });
      document.getElementById('uno-random').addEventListener('click', function () {
        var r = 1 + Math.floor(Math.random() * 9);
        playNumberCard(r);
      });
      document.getElementById('uno-undo').addEventListener('click', undo);
      document.getElementById('uno-reset').addEventListener('click', function () {
        resetBoard();
        render();
      });

      body.querySelectorAll('[data-uno-turn]').forEach(function (el) {
        el.addEventListener('click', function () {
          var idx = Number(this.getAttribute('data-uno-turn')) || 0;
          if (!isFinished(couples[idx].id)) {
            state.turnIdx = idx;
            state.pendingAttack = null;
            render();
          }
        });
      });

      body.querySelectorAll('[data-uno-num]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          playNumberCard(Number(this.getAttribute('data-uno-num')));
        });
      });

      body.querySelectorAll('[data-uno-act]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          playActionCard(this.getAttribute('data-uno-act'));
        });
      });

      body.querySelectorAll('[data-uno-target]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          applyAttackTo(this.getAttribute('data-uno-target'));
        });
      });

      var cancelAtk = document.getElementById('uno-cancel-atk');
      if (cancelAtk) {
        cancelAtk.addEventListener('click', function () {
          state.pendingAttack = null;
          render();
        });
      }

      document.getElementById('uno-apply').addEventListener('click', function () {
        var ranked = couples.map(function (c) {
          var finIdx = state.finishOrder.indexOf(c.id);
          var done = state.progress[c.id] || 0;
          var rankScore = finIdx !== -1 ? (10000 - finIdx * 100) : done;
          return { couple: c, score: rankScore, tieKey: String(rankScore) };
        }).sort(function (a, b) { return b.score - a.score; });

        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('uno-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });
    }

    activeCleanup = null;
    render();
  }



  // =========================================================
  // 10. TORNEIO EM CHAVES (HOMENS x HOMENS & MULHERES x MULHERES)
  // =========================================================
  function mountBracketMatches(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var gp = loadGP(gameId) || {};
    var state = {
      swapped: gp.swapped || {}, // { coupleId: boolean } caso a mulher esteja escrita primeiro
      winners: gp.winners || {}, // { matchId: coupleId }
      tieBonus: gp.tieBonus || {} // { coupleId: number }
    };

    var pairs = buildRoundRobinPairs(couples.length);
    var maxMembers = couples.reduce(function (mx, c) {
      return Math.max(mx, getCoupleMembers(c).length);
    }, 1);

    function getMemberName(couple, groupIdx) {
      var members = getCoupleMembers(couple);
      if (members.length <= 1) return members[0];
      if (members.length === 2) {
        var idx = state.swapped[couple.id] ? (groupIdx === 0 ? 1 : 0) : groupIdx;
        return members[idx % members.length];
      }
      return members[groupIdx % members.length];
    }

    function buildMatches() {
      var groups = [];
      var all = [];
      for (var g = 0; g < maxMembers; g++) {
        var prefix = g === 0 ? 'm-' : (g === 1 ? 'w-' : 'g' + g + '-');
        var list = pairs.map(function (p, i) {
          return { id: prefix + i, label: 'Duelo ' + (i + 1), groupIdx: g, a: couples[p[0]], b: couples[p[1]] };
        });
        groups.push({ groupIdx: g, list: list });
        all = all.concat(list);
      }
      return { groups: groups, men: groups[0] ? groups[0].list : [], women: groups[1] ? groups[1].list : [], all: all };
    }

    function computeRanking(matches) {
      var counts = {};
      couples.forEach(function (c) {
        counts[c.id] = { couple: c, menWins: 0, womenWins: 0, bonus: state.tieBonus[c.id] || 0, total: 0 };
      });

      matches.all.forEach(function (m) {
        var winId = state.winners[m.id];
        if (!winId || !counts[winId]) return;
        if (m.groupIdx === 0) counts[winId].menWins += 1;
        else counts[winId].womenWins += 1;
      });

      var list = couples.map(function (c) {
        var item = counts[c.id];
        item.wins = item.menWins + item.womenWins;
        item.totalScore = item.wins * 100 + item.bonus;
        item.tieKey = String(item.totalScore);
        return item;
      });

      list.sort(function (a, b) { return b.totalScore - a.totalScore; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function renderGroupHtml(title, list, nextPendingId) {
      var cards = list.map(function (m) {
        var winId = state.winners[m.id];
        var isNext = !winId && m.id === nextPendingId;
        var nameA = getMemberName(m.a, m.groupIdx);
        var nameB = getMemberName(m.b, m.groupIdx);
        return (
          '<div class="bracket-match-card' + (isNext ? ' next-up' : '') + '">' +
            '<div class="bracket-match-label">' + escapeHtml(m.label) + (winId ? ' • ' + ic('check-circle', 12) + ' Definido' : (isNext ? ' • ' + ic('arrow-right', 12) + ' Próximo Duelo' : '')) + '</div>' +
            '<div class="bracket-vs-row">' +
              '<button class="bracket-pick-btn ' + (winId === m.a.id ? 'picked' : '') + '" type="button" data-br-pick="' + m.id + '" data-br-win="' + escapeHtml(m.a.id) + '">' +
                '<strong style="display:inline-flex;align-items:center;gap:5px;">' + coupleEmblem(m.a, 'sm') + ' ' + escapeHtml(nameA) + (winId === m.a.id ? ' ' + ic('trophy', 13) : '') + '</strong>' +
                '<span class="bracket-couple-tag">Casal: ' + escapeHtml(m.a.name) + '</span>' +
              '</button>' +
              '<span class="bracket-vs-badge">VS</span>' +
              '<button class="bracket-pick-btn ' + (winId === m.b.id ? 'picked' : '') + '" type="button" data-br-pick="' + m.id + '" data-br-win="' + escapeHtml(m.b.id) + '">' +
                '<strong style="display:inline-flex;align-items:center;gap:5px;">' + coupleEmblem(m.b, 'sm') + ' ' + escapeHtml(nameB) + (winId === m.b.id ? ' ' + ic('trophy', 13) : '') + '</strong>' +
                '<span class="bracket-couple-tag">Casal: ' + escapeHtml(m.b.name) + '</span>' +
              '</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      return (
        '<section class="bracket-group">' +
          '<h4 class="bracket-group-head">' + title + '</h4>' +
          cards +
        '</section>'
      );
    }

    function render() {
      var matches = buildMatches();
      var doneCount = matches.all.filter(function (m) { return Boolean(state.winners[m.id]); }).length;
      var firstPending = matches.all.find(function (m) { return !state.winners[m.id]; });
      var nextPendingId = firstPending ? firstPending.id : '';
      var ranked = computeRanking(matches);
      var allDone = doneCount === matches.all.length;

      // Verifica empates no ranking
      var hasTie = false;
      for (var i = 1; i < ranked.length; i++) {
        if (ranked[i].totalScore === ranked[i - 1].totalScore) hasTie = true;
      }

      var swapStrip = maxMembers !== 2 ? '' : (
        '<div class="bracket-swap-strip">' +
          '<span><strong>Integrantes nas chaves:</strong></span>' +
          couples.map(function (c) {
            return (
              '<button class="btn btn-sm btn-ghost" type="button" data-br-swap="' + escapeHtml(c.id) + '" title="Inverter Homem/Mulher deste casal">' +
                coupleEmblem(c, 'sm') + ' ' + ic('male', 13) + ' ' + escapeHtml(getMemberName(c, 0)) + ' / ' + ic('female', 13) + ' ' + escapeHtml(getMemberName(c, 1)) + ' ⇄' +
              '</button>'
            );
          }).join('') +
        '</div>'
      );

      var tieBox = '';
      if (allDone && hasTie) {
        tieBox = (
          '<div class="bracket-tie-box">' +
            '<div>' + ic('zap', 15) + ' <strong>Empate detectado nas vitórias!</strong> Façam um duelo relâmpago de desempate e cliquem em quem venceu:</div>' +
            '<div class="taboo-controls" style="margin-top:8px;">' +
              couples.map(function (c) {
                return '<button class="btn btn-sm btn-gold" type="button" data-br-tie="' + escapeHtml(c.id) + '">+1 Desempate: ' + escapeHtml(c.name) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        );
      }

      var preset = [30, 20, 10];
      var podiumHtml = ranked.map(function (item, idx) {
        var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
        return (
          '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
            '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
            '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
            '<div class="podium-pts">' + item.wins + (item.wins === 1 ? ' vitória' : ' vitórias') + '</div>' +
            '<div class="couple-wins">' + item.menWins + 'M + ' + item.womenWins + 'F' + (item.bonus ? ' (+' + item.bonus + ' desemp.)' : '') + '<br /><strong>+' + pts + ' pts</strong></div>' +
          '</div>'
        );
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="milestone-note">Duelos concluídos: <strong>' + doneCount + ' de ' + matches.all.length + '</strong> — clique no vencedor de cada duelo!</div>' +
          '<button id="br-reset" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar Chaves</button>' +
        '</div>' +
        swapStrip +
        '<div class="bracket-cols">' +
          matches.groups.map(function (grp) {
            var title = maxMembers === 1
              ? ic('users', 15) + ' Chave Individual (' + grp.list.length + ' duelos)'
              : (maxMembers === 2
                  ? (grp.groupIdx === 0 ? ic('male', 15) + ' Chave Homens × Homens (' + grp.list.length + ' duelos)' : ic('female', 15) + ' Chave Mulheres × Mulheres (' + grp.list.length + ' duelos)')
                  : ic('users', 15) + ' Bateria ' + (grp.groupIdx + 1) + ' (' + grp.list.length + ' duelos)');
            return renderGroupHtml(title, grp.list, nextPendingId);
          }).join('') +
        '</div>' +
        tieBox +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Ranking Top 1, 2 e 3</h4><button id="br-apply" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10) no Placar Geral</button></div>' +
          '<div class="podium-grid">' + podiumHtml + '</div>' +
          '<div id="br-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      body.querySelectorAll('[data-br-swap]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-br-swap');
          state.swapped[cid] = !state.swapped[cid];
          render();
        });
      });

      body.querySelectorAll('[data-br-pick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var mid = this.getAttribute('data-br-pick');
          var wid = this.getAttribute('data-br-win');
          state.winners[mid] = wid;
          var nowDone = buildMatches().all.every(function (m) { return Boolean(state.winners[m.id]); });
          if (nowDone) {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          } else {
            playSuccess();
          }
          render();
        });
      });

      body.querySelectorAll('[data-br-tie]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-br-tie');
          state.tieBonus[cid] = (state.tieBonus[cid] || 0) + 1;
          playSuccess();
          render();
        });
      });

      document.getElementById('br-reset').addEventListener('click', function () {
        state.winners = {};
        state.tieBonus = {};
        render();
      });

      document.getElementById('br-apply').addEventListener('click', function () {
        var curMatches = buildMatches();
        var curDone = curMatches.all.some(function (m) { return Boolean(state.winners[m.id]); });
        if (!curDone) return alert('Marque o vencedor de pelo menos 1 duelo antes de aplicar.');
        var curRanked = computeRanking(curMatches);
        applyRankedPodium(gameId, curRanked);
        var fb = document.getElementById('br-fb');
        fb.textContent = 'Top 1, 2 e 3 (30/20/10) aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });
    }

    activeCleanup = null;
    render();
  }

  // =========================================================
  // 10B. CHAVEAMENTO ENTRE CASAIS (SUPER JOGO DA VELHA COM UNO)
  // =========================================================
  function mountCoupleBracket(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var game = api.getGameById(gameId);
    var storageKey = 'natal_v2_couple_bracket_v2_' + gameId;
    var pairs = buildRoundRobinPairs(couples.length);
    var maxMembers = couples.reduce(function (mx, c) {
      return Math.max(mx, getCoupleMembers(c).length);
    }, 1);
    var MATCH_IDS = [];
    for (var g = 0; g < maxMembers; g++) {
      var pfx = g === 0 ? 'm-' : (g === 1 ? 'w-' : 'g' + g + '-');
      pairs.forEach(function (_, i) { MATCH_IDS.push(pfx + i); });
    }

    function getMemberName(couple, groupIdx) {
      var members = getCoupleMembers(couple);
      if (members.length <= 1) return members[0];
      if (members.length === 2) {
        var idx = state.swapped[couple.id] ? (groupIdx === 0 ? 1 : 0) : groupIdx;
        return members[idx % members.length];
      }
      return members[groupIdx % members.length];
    }

    function defaultTiebreak() {
      return {
        mode: 'playoff', // 'playoff' | 'quick'
        tripleOrder: couples.map(function (c) { return c.id; }),
        semiWinner: null,
        finalWinner: null,
        doubleWinner: null,
        quickOrder: []
      };
    }

    function normalizeTiebreak(tb) {
      var def = defaultTiebreak();
      if (!tb || typeof tb !== 'object') return def;
      var ids = couples.map(function (c) { return c.id; });
      var validOrder = Array.isArray(tb.tripleOrder) &&
        tb.tripleOrder.length === ids.length &&
        ids.every(function (id) { return tb.tripleOrder.indexOf(id) !== -1; });
      return {
        mode: tb.mode === 'quick' ? 'quick' : 'playoff',
        tripleOrder: validOrder ? tb.tripleOrder.slice() : def.tripleOrder,
        semiWinner: tb.semiWinner || null,
        finalWinner: tb.finalWinner || null,
        doubleWinner: tb.doubleWinner || null,
        quickOrder: Array.isArray(tb.quickOrder) ? tb.quickOrder.filter(function (id) { return ids.indexOf(id) !== -1; }) : []
      };
    }

    function loadBracketState() {
      try {
        var raw = localStorage.getItem(storageKey);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            var validSteps = MATCH_IDS.concat(['tiebreak', 'podium']);
            return {
              results: parsed.results || {},
              boards: parsed.boards || {},
              swapped: parsed.swapped || {},
              tiebreak: normalizeTiebreak(parsed.tiebreak),
              activeStep: validSteps.indexOf(parsed.activeStep) !== -1 ? parsed.activeStep : ''
            };
          }
        }
      } catch (e) {}
      return { results: {}, boards: {}, swapped: {}, tiebreak: defaultTiebreak(), activeStep: 'm-0' };
    }

    var persisted = loadBracketState();
    var firstOpenMatch = MATCH_IDS.find(function (id) { return !persisted.results[id]; });
    var state = {
      results: persisted.results, // { 'm-0': coupleId | 'draw' }
      boards: persisted.boards, // { 'm-0': { a: number, b: number } }
      swapped: persisted.swapped, // { coupleId: boolean }
      tiebreak: persisted.tiebreak,
      activeStep: persisted.activeStep || firstOpenMatch || 'm-0', // 'm-0'..'w-2' | 'tiebreak' | 'podium'
      tbStage: persisted.tiebreak.semiWinner ? 'final' : 'semi',
      timerSec: 180,
      timerRunning: false,
      timerInterval: null
    };

    function saveBracketState() {
      try {
        localStorage.setItem(storageKey, JSON.stringify({
          results: state.results,
          boards: state.boards,
          swapped: state.swapped,
          tiebreak: state.tiebreak,
          activeStep: state.activeStep
        }));
      } catch (e) {}
    }

    function clearTiebreakResults() {
      state.tiebreak.semiWinner = null;
      state.tiebreak.finalWinner = null;
      state.tiebreak.doubleWinner = null;
      state.tiebreak.quickOrder = [];
    }

    function stopMatchTimer() {
      state.timerRunning = false;
      if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
      }
    }

    function formatMinSec(sec) {
      var s = Math.max(0, Math.floor(sec));
      var mm = Math.floor(s / 60);
      var ss = s % 60;
      return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
    }

    function buildMatches() {
      var list = [];
      var num = 1;
      for (var g = 0; g < maxMembers; g++) {
        var pfx = g === 0 ? 'm-' : (g === 1 ? 'w-' : 'g' + g + '-');
        var sPfx = g === 0 ? (maxMembers === 1 ? 'P' : 'H') : (g === 1 ? 'M' : 'B' + (g + 1) + '-');
        var gLbl = maxMembers === 1
          ? 'Rodada Individual'
          : (maxMembers === 2 ? (g === 0 ? 'Homens × Homens' : 'Mulheres × Mulheres') : ('Bateria ' + (g + 1)));
        pairs.forEach(function (p, i) {
          list.push({
            id: pfx + i,
            shortLabel: sPfx + (i + 1),
            label: 'Partida ' + (num++),
            groupIdx: g,
            groupLabel: gLbl,
            a: couples[p[0]],
            b: couples[p[1]]
          });
        });
      }
      return list;
    }

    function getCoupleById(id) {
      return couples.find(function (c) { return c.id === id; }) || couples[0];
    }

    function computeRanking(matches) {
      var map = {};
      couples.forEach(function (c) {
        map[c.id] = {
          couple: c,
          wins: 0,
          menWins: 0,
          womenWins: 0,
          draws: 0,
          losses: 0,
          pts: 0,
          boardsWon: 0,
          boardsLost: 0,
          boardsDiff: 0,
          tbScore: 0,
          tbNote: ''
        };
      });

      matches.forEach(function (m) {
        var res = state.results[m.id];
        if (res === 'draw') {
          map[m.a.id].draws += 1;
          map[m.b.id].draws += 1;
          map[m.a.id].pts += 1;
          map[m.b.id].pts += 1;
        } else if (res === m.a.id) {
          map[m.a.id].wins += 1;
          if (m.groupIdx === 0) map[m.a.id].menWins += 1; else map[m.a.id].womenWins += 1;
          map[m.b.id].losses += 1;
          map[m.a.id].pts += 3;
        } else if (res === m.b.id) {
          map[m.b.id].wins += 1;
          if (m.groupIdx === 0) map[m.b.id].menWins += 1; else map[m.b.id].womenWins += 1;
          map[m.a.id].losses += 1;
          map[m.b.id].pts += 3;
        }

        var bInfo = state.boards[m.id];
        if (bInfo) {
          var ba = Number(bInfo.a) || 0;
          var bb = Number(bInfo.b) || 0;
          map[m.a.id].boardsWon += ba;
          map[m.a.id].boardsLost += bb;
          map[m.b.id].boardsWon += bb;
          map[m.b.id].boardsLost += ba;
        }
      });

      var baseList = couples.map(function (c) {
        var item = map[c.id];
        item.boardsDiff = item.boardsWon - item.boardsLost;
        item.baseTieKey = [item.pts, item.wins, item.boardsWon, item.boardsDiff].join(':');
        return item;
      });

      baseList.sort(function (a, b) {
        if (b.pts !== a.pts) return b.pts - a.pts;
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.boardsWon !== a.boardsWon) return b.boardsWon - a.boardsWon;
        return b.boardsDiff - a.boardsDiff;
      });

      var allDone = matches.every(function (m) { return Boolean(state.results[m.id]); });
      var tieInfo = { type: 'none', tiedIds: [], label: '' };

      if (allDone && baseList.length === 3) {
        if (baseList[0].baseTieKey === baseList[1].baseTieKey && baseList[1].baseTieKey === baseList[2].baseTieKey) {
          tieInfo = {
            type: 'triple',
            tiedIds: [baseList[0].couple.id, baseList[1].couple.id, baseList[2].couple.id],
            label: 'Empate Triplo (1º, 2º e 3º lugar)'
          };
        } else if (baseList[0].baseTieKey === baseList[1].baseTieKey) {
          tieInfo = {
            type: 'double-top',
            tiedIds: [baseList[0].couple.id, baseList[1].couple.id],
            label: 'Empate Duplo pelo 1º Lugar'
          };
        } else if (baseList[1].baseTieKey === baseList[2].baseTieKey) {
          tieInfo = {
            type: 'double-bottom',
            tiedIds: [baseList[1].couple.id, baseList[2].couple.id],
            label: 'Empate Duplo pelo 2º Lugar'
          };
        }
      }

      var tb = state.tiebreak;
      if (allDone && tieInfo.type === 'triple') {
        if (tb.mode === 'quick') {
          tb.quickOrder.forEach(function (cid, idx) {
            if (map[cid]) {
              map[cid].tbScore = 3 - idx;
              map[cid].tbNote = (idx + 1) + 'º no desempate rápido';
            }
          });
        } else {
          var semiA = tb.tripleOrder[0];
          var semiB = tb.tripleOrder[1];
          var finalistC = tb.tripleOrder[2];
          if (tb.semiWinner === semiA || tb.semiWinner === semiB) {
            var semiLoser = tb.semiWinner === semiA ? semiB : semiA;
            map[semiLoser].tbScore = 1;
            map[semiLoser].tbNote = '3º no desempate';
            if (tb.finalWinner === tb.semiWinner || tb.finalWinner === finalistC) {
              var finalLoser = tb.finalWinner === tb.semiWinner ? finalistC : tb.semiWinner;
              map[tb.finalWinner].tbScore = 3;
              map[tb.finalWinner].tbNote = 'Campeão do desempate';
              map[finalLoser].tbScore = 2;
              map[finalLoser].tbNote = '2º no desempate';
            } else {
              map[tb.semiWinner].tbScore = 2;
              map[tb.semiWinner].tbNote = 'Na Final';
              map[finalistC].tbScore = 2;
              map[finalistC].tbNote = 'Na Final';
            }
          }
        }
      } else if (allDone && (tieInfo.type === 'double-top' || tieInfo.type === 'double-bottom')) {
        if (tb.doubleWinner && tieInfo.tiedIds.indexOf(tb.doubleWinner) !== -1) {
          var otherId = tieInfo.tiedIds[0] === tb.doubleWinner ? tieInfo.tiedIds[1] : tieInfo.tiedIds[0];
          map[tb.doubleWinner].tbScore = 2;
          map[tb.doubleWinner].tbNote = 'Venceu desempate';
          map[otherId].tbScore = 1;
          map[otherId].tbNote = 'Perdeu desempate';
        }
      }

      var ranked = baseList.slice().sort(function (a, b) {
        if (b.pts !== a.pts) return b.pts - a.pts;
        if (b.wins !== a.wins) return b.wins - a.wins;
        if (b.boardsWon !== a.boardsWon) return b.boardsWon - a.boardsWon;
        if (b.boardsDiff !== a.boardsDiff) return b.boardsDiff - a.boardsDiff;
        return b.tbScore - a.tbScore;
      });

      for (var i = 0; i < ranked.length; i++) {
        ranked[i].tieKey = ranked[i].baseTieKey + ':' + ranked[i].tbScore;
        if (i > 0 && ranked[i].tieKey === ranked[i - 1].tieKey) {
          ranked[i].rank = ranked[i - 1].rank;
        } else {
          ranked[i].rank = i + 1;
        }
      }

      var hasUnresolvedTie = false;
      for (var j = 1; j < ranked.length; j++) {
        if (ranked[j].tieKey === ranked[j - 1].tieKey) hasUnresolvedTie = true;
      }

      if (allDone && !hasUnresolvedTie) {
        ranked.forEach(function (item) {
          if (item.tbNote) return;
          var peers = ranked.filter(function (p) {
            return p.couple.id !== item.couple.id && p.pts === item.pts && p.wins === item.wins;
          });
          if (!peers.length) return;
          var diffBoardsWon = peers.some(function (p) { return p.boardsWon !== item.boardsWon; });
          if (diffBoardsWon) {
            item.tbNote = 'Desempate: ' + item.boardsWon + ' jogos fechados';
          } else {
            item.tbNote = 'Desempate: saldo ' + (item.boardsDiff >= 0 ? '+' : '') + item.boardsDiff;
          }
        });
      }

      return { ranked: ranked, tieInfo: tieInfo, hasUnresolvedTie: hasUnresolvedTie };
    }

    function renderTieSection(tieInfo, hasUnresolvedTie) {
      if (tieInfo.type === 'none') return '';
      var tb = state.tiebreak;
      var statusBadge = hasUnresolvedTie
        ? '<span class="cb-tie-badge">' + ic('zap', 13) + ' ' + escapeHtml(tieInfo.label) + '</span>'
        : '<span class="cb-tie-badge resolved">' + ic('check-circle', 13) + ' Desempate Resolvido!</span>';

      var bodyHtml = '';
      if (tieInfo.type === 'triple') {
        var modeTabs = (
          '<div class="cb-tie-tabs">' +
            '<button class="btn btn-sm ' + (tb.mode === 'playoff' ? 'btn-gold' : 'btn-ghost') + '" type="button" data-cb-tbmode="playoff">' + ic('swords', 13) + ' Chave Eliminatória (Semifinal + Final)</button>' +
            '<button class="btn btn-sm ' + (tb.mode === 'quick' ? 'btn-gold' : 'btn-ghost') + '" type="button" data-cb-tbmode="quick">' + ic('cards', 13) + ' Desempate Rápido (Carta Maior UNO)</button>' +
          '</div>'
        );

        if (tb.mode === 'playoff') {
          var semiA = getCoupleById(tb.tripleOrder[0]);
          var semiB = getCoupleById(tb.tripleOrder[1]);
          var finalistC = getCoupleById(tb.tripleOrder[2]);
          var semiWinnerObj = tb.semiWinner ? getCoupleById(tb.semiWinner) : null;
          var showFinal = semiWinnerObj && state.tbStage === 'final';

          if (!showFinal) {
            bodyHtml = (
              modeTabs +
              '<div class="cb-tie-actions-row">' +
                '<span class="cb-tie-step-note">Desempate 1 de 2 (quem perder fica em 3º). Aguarda na Final: <strong>' + escapeHtml(finalistC.name) + '</strong></span>' +
                '<button id="cb-shuffle-triple" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 13) + ' Sortear quem espera na Final</button>' +
              '</div>' +
              '<div class="bracket-match-card ' + (!tb.semiWinner ? 'next-up' : '') + '">' +
                '<div class="bracket-match-label">Desempate 1 • Semifinal</div>' +
                '<div class="bracket-vs-row">' +
                  '<button class="bracket-pick-btn ' + (tb.semiWinner === semiA.id ? 'picked' : '') + '" type="button" data-cb-semi="' + escapeHtml(semiA.id) + '">' +
                    '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(semiA, 'sm') + ' ' + escapeHtml(semiA.name) + (tb.semiWinner === semiA.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
                  '</button>' +
                  '<span class="bracket-vs-badge">VS</span>' +
                  '<button class="bracket-pick-btn ' + (tb.semiWinner === semiB.id ? 'picked' : '') + '" type="button" data-cb-semi="' + escapeHtml(semiB.id) + '">' +
                    '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(semiB, 'sm') + ' ' + escapeHtml(semiB.name) + (tb.semiWinner === semiB.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="cb-stage-nav">' +
                '<button class="btn btn-sm btn-ghost" type="button" data-cb-step="w-2">' + ic('arrow-left', 13) + ' Voltar à Partida 6</button>' +
                '<button id="cb-to-final" class="btn btn-sm btn-gold" type="button" ' + (!tb.semiWinner ? 'disabled' : '') + '>' + ic('arrow-right', 13) + ' Avançar para a Final</button>' +
              '</div>'
            );
          } else {
            bodyHtml = (
              modeTabs +
              '<div class="bracket-match-card ' + (!tb.finalWinner ? 'next-up' : '') + '">' +
                '<div class="bracket-match-label">Desempate 2 • Final (define 1º e 2º lugar)</div>' +
                '<div class="bracket-vs-row">' +
                  '<button class="bracket-pick-btn ' + (tb.finalWinner === semiWinnerObj.id ? 'picked' : '') + '" type="button" data-cb-final="' + escapeHtml(semiWinnerObj.id) + '">' +
                    '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(semiWinnerObj, 'sm') + ' ' + escapeHtml(semiWinnerObj.name) + (tb.finalWinner === semiWinnerObj.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
                  '</button>' +
                  '<span class="bracket-vs-badge">VS</span>' +
                  '<button class="bracket-pick-btn ' + (tb.finalWinner === finalistC.id ? 'picked' : '') + '" type="button" data-cb-final="' + escapeHtml(finalistC.id) + '">' +
                    '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(finalistC, 'sm') + ' ' + escapeHtml(finalistC.name) + (tb.finalWinner === finalistC.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
                  '</button>' +
                '</div>' +
              '</div>' +
              '<div class="cb-stage-nav">' +
                '<button id="cb-back-semi" class="btn btn-sm btn-ghost" type="button">' + ic('arrow-left', 13) + ' Ver Semifinal</button>' +
                '<button class="btn btn-sm btn-gold" type="button" data-cb-step="podium" ' + (!tb.finalWinner ? 'disabled' : '') + '>' + ic('trophy', 13) + ' Ver Pódio Final</button>' +
              '</div>'
            );
          }
        } else {
          var nextPos = tb.quickOrder.length + 1;
          var quickPrompt = tb.quickOrder.length >= 3
            ? 'Ordem completa definida!'
            : 'Virem 1 carta numérica do UNO por casal e cliquem na ordem: escolha quem ficou em <strong>' + nextPos + 'º lugar</strong>:';
          bodyHtml = (
            modeTabs +
            '<div class="cb-tie-actions-row">' +
              '<span class="cb-tie-step-note">' + quickPrompt + '</span>' +
              (tb.quickOrder.length ? '<button id="cb-quick-clear" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 13) + ' Refazer ordem</button>' : '') +
            '</div>' +
            '<div class="cb-quick-grid">' +
              couples.map(function (c) {
                var posIdx = tb.quickOrder.indexOf(c.id);
                var isPicked = posIdx !== -1;
                return (
                  '<button class="bracket-pick-btn ' + (isPicked ? 'picked' : '') + '" type="button" data-cb-quick="' + escapeHtml(c.id) + '" ' + (isPicked || tb.quickOrder.length >= 3 ? 'disabled' : '') + '>' +
                    '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' ' + escapeHtml(c.name) + '</strong>' +
                    '<span class="bracket-couple-tag">' + (isPicked ? (posIdx + 1) + 'º lugar' : 'Clique para marcar ' + nextPos + 'º') + '</span>' +
                  '</button>'
                );
              }).join('') +
            '</div>' +
            '<div class="cb-stage-nav">' +
              '<button class="btn btn-sm btn-ghost" type="button" data-cb-step="w-2">' + ic('arrow-left', 13) + ' Voltar à Partida 6</button>' +
              '<button class="btn btn-sm btn-gold" type="button" data-cb-step="podium" ' + (tb.quickOrder.length < 3 ? 'disabled' : '') + '>' + ic('trophy', 13) + ' Ver Pódio Final</button>' +
            '</div>'
          );
        }
      } else {
        var cA = getCoupleById(tieInfo.tiedIds[0]);
        var cB = getCoupleById(tieInfo.tiedIds[1]);
        var titlePos = tieInfo.type === 'double-top' ? '1º Lugar' : '2º Lugar';
        bodyHtml = (
          '<div class="bracket-match-card ' + (!tb.doubleWinner ? 'next-up' : '') + '">' +
            '<div class="bracket-match-label">Desempate pelo ' + titlePos + ' (partida relâmpago ou carta maior no UNO)</div>' +
            '<div class="bracket-vs-row">' +
              '<button class="bracket-pick-btn ' + (tb.doubleWinner === cA.id ? 'picked' : '') + '" type="button" data-cb-double="' + escapeHtml(cA.id) + '">' +
                '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(cA, 'sm') + ' ' + escapeHtml(cA.name) + (tb.doubleWinner === cA.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
              '</button>' +
              '<span class="bracket-vs-badge">VS</span>' +
              '<button class="bracket-pick-btn ' + (tb.doubleWinner === cB.id ? 'picked' : '') + '" type="button" data-cb-double="' + escapeHtml(cB.id) + '">' +
                '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(cB, 'sm') + ' ' + escapeHtml(cB.name) + (tb.doubleWinner === cB.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="cb-stage-nav">' +
            '<button class="btn btn-sm btn-ghost" type="button" data-cb-step="w-2">' + ic('arrow-left', 13) + ' Voltar à Partida 6</button>' +
            '<button class="btn btn-sm btn-gold" type="button" data-cb-step="podium" ' + (!tb.doubleWinner ? 'disabled' : '') + '>' + ic('trophy', 13) + ' Ver Pódio Final</button>' +
          '</div>'
        );
      }

      return (
        '<div class="cb-tie-section ' + (hasUnresolvedTie ? '' : 'resolved') + '">' +
          '<div class="cb-tie-head">' + statusBadge + '</div>' +
          bodyHtml +
        '</div>'
      );
    }

    function getNextStepInfo(matches, calc) {
      var idx = MATCH_IDS.indexOf(state.activeStep);
      if (idx >= 0 && idx < matches.length - 1) {
        var nextM = matches[idx + 1];
        var nextNameA = getMemberName(nextM.a, nextM.groupIdx);
        var nextNameB = getMemberName(nextM.b, nextM.groupIdx);
        return {
          step: nextM.id,
          label: 'Próximo: ' + nextM.shortLabel + ' (' + nextNameA + ' × ' + nextNameB + ')'
        };
      }
      if (calc.tieInfo.type !== 'none' && calc.hasUnresolvedTie) return { step: 'tiebreak', label: 'Ir para Desempate!' };
      return { step: 'podium', label: 'Ver Pódio Final!' };
    }

    function render() {
      var matches = buildMatches();
      var doneCount = matches.filter(function (m) { return Boolean(state.results[m.id]); }).length;
      var calc = computeRanking(matches);
      var ranked = calc.ranked;
      var tieInfo = calc.tieInfo;
      var hasUnresolvedTie = calc.hasUnresolvedTie;
      var allDone = doneCount === matches.length;

      if (state.activeStep === 'tiebreak' && (!allDone || tieInfo.type === 'none')) {
        state.activeStep = 'm-0';
      }

      var hasTiePill = allDone && tieInfo.type !== 'none';
      var stepperHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:12px;">';
      matches.forEach(function (m) {
        var res = state.results[m.id];
        var bInfo = state.boards[m.id] || { a: 0, b: 0 };
        var cls = '';
        if (state.activeStep === m.id) cls = res ? 'cleared current' : 'current';
        else if (res) cls = 'cleared';
        var nA = getMemberName(m.a, m.groupIdx);
        var nB = getMemberName(m.b, m.groupIdx);
        var sub = res
          ? ((bInfo.a || bInfo.b) ? (bInfo.a + '×' + bInfo.b + ' ✓') : 'Definida ✓')
          : (nA + ' × ' + nB);
        stepperHtml += (
          '<button class="cm-step-pill ' + cls + '" type="button" data-cb-step="' + m.id + '" style="cursor:pointer;">' +
            '<strong>' + escapeHtml(m.shortLabel) + ' • ' + (m.groupIdx === 0 ? 'Homens' : 'Mulheres') + '</strong>' +
            escapeHtml(sub) +
          '</button>'
        );
      });
      if (hasTiePill) {
        var tbCls = state.activeStep === 'tiebreak' ? 'current' : (!hasUnresolvedTie ? 'cleared' : '');
        stepperHtml += (
          '<button class="cm-step-pill ' + tbCls + '" type="button" data-cb-step="tiebreak" style="cursor:pointer;">' +
            '<strong>Desempate</strong>' +
            (hasUnresolvedTie ? 'Pendente' : 'Resolvido ✓') +
          '</button>'
        );
      }
      stepperHtml += (
        '<button class="cm-step-pill ' + (state.activeStep === 'podium' ? 'current' : '') + '" type="button" data-cb-step="podium" style="cursor:pointer;">' +
          '<strong>Pódio</strong>' +
          (allDone && !hasUnresolvedTie ? 'Final ✓' : 'Soma Casal') +
        '</button>'
      );
      stepperHtml += '</div>';

      var swapStrip = (
        '<div class="bracket-swap-strip">' +
          '<span><strong>Integrantes nas chaves:</strong></span>' +
          couples.map(function (c) {
            return (
              '<button class="btn btn-sm btn-ghost" type="button" data-cb-swap="' + escapeHtml(c.id) + '" title="Inverter Homem/Mulher deste casal">' +
                coupleEmblem(c, 'sm') + ' ' + ic('male', 13) + ' ' + escapeHtml(getMemberName(c, 0)) + ' / ' + ic('female', 13) + ' ' + escapeHtml(getMemberName(c, 1)) + ' ⇄' +
              '</button>'
            );
          }).join('') +
        '</div>'
      );

      var preset = [30, 20, 10];
      var podiumHtml = ranked.map(function (item, idx) {
        var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
        var boardsNote = item.boardsWon > 0 ? ' • ' + item.boardsWon + ' jogos fechados' : '';
        var tbExtra = item.tbNote ? ' • ' + item.tbNote : '';
        return (
          '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
            '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
            '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
            '<div class="podium-pts">' + item.pts + (item.pts === 1 ? ' pt' : ' pts') + '</div>' +
            '<div class="couple-wins">' + item.menWins + 'H + ' + item.womenWins + 'M (' + item.wins + 'V ' + item.draws + 'E ' + item.losses + 'D)' + boardsNote + escapeHtml(tbExtra) + '<br /><strong>+' + pts + ' pts no Geral</strong></div>' +
          '</div>'
        );
      }).join('');

      var stageHtml = '';
      var curMatchIdx = MATCH_IDS.indexOf(state.activeStep);
      var syncStatus = '';

      if (curMatchIdx !== -1) {
        var curMatch = matches[curMatchIdx];
        var res = state.results[curMatch.id];
        var bInfo = state.boards[curMatch.id] || { a: 0, b: 0 };
        var nameA = getMemberName(curMatch.a, curMatch.groupIdx);
        var nameB = getMemberName(curMatch.b, curMatch.groupIdx);
        var restingCouple = couples.find(function (c) { return c.id !== curMatch.a.id && c.id !== curMatch.b.id; });
        var restingName = restingCouple ? getMemberName(restingCouple, curMatch.groupIdx) : '';
        var nextInfo = getNextStepInfo(matches, calc);
        syncStatus = curMatch.groupLabel + ': ' + nameA + ' × ' + nameB;

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="cb-match-spotlight">' +
              '<div class="turn-spotlight-eyebrow">' + (curMatch.groupIdx === 0 ? ic('male', 13) : ic('female', 13)) + ' ' + escapeHtml(curMatch.groupLabel) + ' • Confronto ' + (curMatchIdx + 1) + ' de 6</div>' +
              '<div class="cb-match-vs">' +
                '<div class="cb-match-team">' + coupleEmblem(curMatch.a, 'md') + ' <div><strong>' + escapeHtml(nameA) + '</strong> <span class="bracket-couple-tag">(' + escapeHtml(curMatch.a.name) + ')</span></div></div>' +
                '<span class="bracket-vs-badge">VS</span>' +
                '<div class="cb-match-team">' + coupleEmblem(curMatch.b, 'md') + ' <div><strong>' + escapeHtml(nameB) + '</strong> <span class="bracket-couple-tag">(' + escapeHtml(curMatch.b.name) + ')</span></div></div>' +
              '</div>' +
              (restingCouple ? '<div class="cb-resting-note">Descansa nesta partida: <strong>' + escapeHtml(restingName) + '</strong> (' + escapeHtml(restingCouple.name) + ')</div>' : '') +
            '</div>' +
            '<div class="cb-boards-row" style="justify-content:center;border-top:none;margin-top:4px;padding-top:0;">' +
              '<span class="cb-boards-label">Jogos fechados (define vencedor e desempate):</span>' +
              '<div class="cb-mini-counter">' +
                '<span>' + escapeHtml(nameA) + '</span>' +
                '<button class="btn btn-sm btn-ghost" type="button" data-cb-board="' + curMatch.id + '" data-cb-side="a" data-cb-delta="-1">−</button>' +
                '<strong>' + (bInfo.a || 0) + '</strong>' +
                '<button class="btn btn-sm btn-ghost" type="button" data-cb-board="' + curMatch.id + '" data-cb-side="a" data-cb-delta="1">+</button>' +
              '</div>' +
              '<div class="cb-mini-counter">' +
                '<span>' + escapeHtml(nameB) + '</span>' +
                '<button class="btn btn-sm btn-ghost" type="button" data-cb-board="' + curMatch.id + '" data-cb-side="b" data-cb-delta="-1">−</button>' +
                '<strong>' + (bInfo.b || 0) + '</strong>' +
                '<button class="btn btn-sm btn-ghost" type="button" data-cb-board="' + curMatch.id + '" data-cb-side="b" data-cb-delta="1">+</button>' +
              '</div>' +
            '</div>' +
            '<div class="bracket-vs-row" style="max-width:560px;margin:12px auto 0;">' +
              '<button class="bracket-pick-btn ' + (res === curMatch.a.id ? 'picked' : '') + '" type="button" data-cb-pick="' + curMatch.id + '" data-cb-res="' + escapeHtml(curMatch.a.id) + '">' +
                '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(curMatch.a, 'sm') + ' ' + escapeHtml(nameA) + (res === curMatch.a.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
                '<span class="bracket-couple-tag">Casal: ' + escapeHtml(curMatch.a.name) + '</span>' +
              '</button>' +
              '<button class="bracket-draw-btn ' + (res === 'draw' ? 'picked' : '') + '" type="button" data-cb-pick="' + curMatch.id + '" data-cb-res="draw" title="Marcar empate (1 pt para cada)">Empate</button>' +
              '<button class="bracket-pick-btn ' + (res === curMatch.b.id ? 'picked' : '') + '" type="button" data-cb-pick="' + curMatch.id + '" data-cb-res="' + escapeHtml(curMatch.b.id) + '">' +
                '<strong style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(curMatch.b, 'sm') + ' ' + escapeHtml(nameB) + (res === curMatch.b.id ? ' ' + ic('trophy', 14) : '') + '</strong>' +
                '<span class="bracket-couple-tag">Casal: ' + escapeHtml(curMatch.b.name) + '</span>' +
              '</button>' +
            '</div>' +
            '<div class="cb-stage-nav">' +
              (curMatchIdx > 0
                ? '<button class="btn btn-sm btn-ghost" type="button" data-cb-step="' + matches[curMatchIdx - 1].id + '">' + ic('arrow-left', 13) + ' Partida anterior</button>'
                : '<span></span>') +
              '<button id="cb-next-step" class="btn btn-sm btn-gold" type="button" data-next-step="' + nextInfo.step + '" ' + (!res ? 'disabled' : '') + '>' +
                ic('arrow-right', 14) + ' ' + escapeHtml(nextInfo.label) +
              '</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.activeStep === 'tiebreak') {
        syncStatus = tieInfo.type === 'triple' ? 'Empate Triplo — Desempate na TV!' : 'Empate Duplo — Desempate na TV!';
        stageHtml = '<div class="tv-stage-box">' + renderTieSection(tieInfo, hasUnresolvedTie) + '</div>';
      } else {
        syncStatus = hasUnresolvedTie ? 'Aguardando Desempate na TV!' : 'Pódio Final — Super Jogo da Velha UNO!';
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="tv-round-bar-head" style="margin-bottom:10px;">' +
              '<div><h4>Pódio Final — Soma dos Casais (30 / 20 / 10)</h4>' +
              (allDone && hasUnresolvedTie ? '<div class="milestone-note" style="color:var(--red);">Empate pendente! Resolva o desempate para definir 1º, 2º e 3º.</div>' : '') +
              '</div>' +
              '<div class="cm-round-btns">' +
                (allDone && tieInfo.type !== 'none' ? '<button class="btn btn-sm btn-ghost" type="button" data-cb-step="tiebreak">' + ic('zap', 13) + ' Ir para Desempate</button>' : '') +
                '<button id="cb-apply" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio no Placar Geral</button>' +
              '</div>' +
            '</div>' +
            '<div class="podium-grid">' + podiumHtml + '</div>' +
            '<div id="cb-fb" class="tv-feedback hidden"></div>' +
          '</div>'
        );
      }

      var tableHtml = (
        '<div class="cb-table-wrap">' +
          '<table class="cb-standings-table">' +
            '<thead><tr>' +
              '<th>#</th>' +
              '<th>Casal (Soma H + M)</th>' +
              '<th>Pts</th>' +
              '<th>V-E-D (H+M)</th>' +
              '<th>Jogos Fechados</th>' +
              '<th>Saldo</th>' +
            '</tr></thead>' +
            '<tbody>' +
              ranked.map(function (item) {
                var saldoStr = (item.boardsDiff > 0 ? '+' : '') + item.boardsDiff;
                return (
                  '<tr>' +
                    '<td><strong>' + item.rank + 'º</strong></td>' +
                    '<td><span style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' ' + escapeHtml(item.couple.name) + '</span></td>' +
                    '<td><strong>' + item.pts + '</strong></td>' +
                    '<td>' + item.wins + '-' + item.draws + '-' + item.losses + ' <span style="color:var(--text-muted);font-size:0.74rem;">(' + item.menWins + 'H+' + item.womenWins + 'M)</span></td>' +
                    '<td><strong>' + item.boardsWon + '</strong></td>' +
                    '<td>' + saldoStr + '</td>' +
                  '</tr>'
                );
              }).join('') +
            '</tbody>' +
          '</table>' +
          '<div class="cb-criteria-note">Critérios: 1º Pontos (V=3, E=1) → 2º Vitórias → 3º Jogos Fechados → 4º Saldo → 5º Desempate.</div>' +
        '</div>'
      );

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="milestone-note">Confrontos: <strong>' + doneCount + ' de 6</strong> (3 Homens + 3 Mulheres • Vitória = 3 pts • Empate = 1 pt)</div>' +
          '<div class="tv-toolbar-left cb-timer-group">' +
            '<span id="cb-clock" class="cb-clock">' + formatMinSec(state.timerSec) + '</span>' +
            '<button id="cb-timer-toggle" class="btn btn-sm" type="button">' + (state.timerRunning ? ic('pause', 14) + ' Pausar' : ic('play', 14) + ' 3:00') + '</button>' +
            '<button id="cb-timer-reset" class="btn btn-sm btn-ghost" type="button" title="Reiniciar cronômetro de 3 min">' + ic('rotate-ccw', 14) + '</button>' +
            '<button id="cb-reset" class="btn btn-sm btn-ghost" type="button">' + ic('trash', 14) + ' Zerar Confrontos</button>' +
          '</div>' +
        '</div>' +
        swapStrip +
        stepperHtml +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Tabela ao Vivo (Soma do Casal)</h4></div>' +
          tableHtml +
        '</div>'
      );

      body.querySelectorAll('[data-cb-swap]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-cb-swap');
          state.swapped[cid] = !state.swapped[cid];
          saveBracketState();
          render();
        });
      });

      document.getElementById('cb-timer-toggle').addEventListener('click', function () {
        if (state.timerRunning) {
          stopMatchTimer();
          render();
          return;
        }
        if (state.timerSec <= 0) state.timerSec = 180;
        state.timerRunning = true;
        playTone(660, 0.12, 'sine');
        state.timerInterval = setInterval(function () {
          state.timerSec -= 1;
          var el = document.getElementById('cb-clock');
          if (el) el.textContent = formatMinSec(state.timerSec);
          if (state.timerSec <= 0) {
            stopMatchTimer();
            playError();
            render();
          }
        }, 1000);
        render();
      });

      document.getElementById('cb-timer-reset').addEventListener('click', function () {
        stopMatchTimer();
        state.timerSec = 180;
        render();
      });

      body.querySelectorAll('[data-cb-step]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var step = this.getAttribute('data-cb-step');
          if (!step) return;
          stopMatchTimer();
          state.timerSec = 180;
          state.activeStep = step;
          saveBracketState();
          if (step === 'podium') {
            var cCalc = computeRanking(buildMatches());
            if (!cCalc.hasUnresolvedTie) {
              playFanfare();
              if (api.launchConfetti) api.launchConfetti();
            }
          }
          render();
        });
      });

      var nextStepBtn = document.getElementById('cb-next-step');
      if (nextStepBtn) {
        nextStepBtn.addEventListener('click', function () {
          var nextStep = this.getAttribute('data-next-step');
          if (!nextStep) return;
          stopMatchTimer();
          state.timerSec = 180;
          state.activeStep = nextStep;
          saveBracketState();
          if (nextStep === 'podium') {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          } else {
            playTick();
          }
          render();
        });
      }

      var toFinalBtn = document.getElementById('cb-to-final');
      if (toFinalBtn) {
        toFinalBtn.addEventListener('click', function () {
          state.tbStage = 'final';
          playTick();
          render();
        });
      }

      var backSemiBtn = document.getElementById('cb-back-semi');
      if (backSemiBtn) {
        backSemiBtn.addEventListener('click', function () {
          state.tbStage = 'semi';
          render();
        });
      }

      body.querySelectorAll('[data-cb-pick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var mid = this.getAttribute('data-cb-pick');
          var res = this.getAttribute('data-cb-res');
          if (state.results[mid] === res) delete state.results[mid];
          else state.results[mid] = res;
          clearTiebreakResults();
          saveBracketState();
          var curMatches = buildMatches();
          var curCalc = computeRanking(curMatches);
          if (curMatches.every(function (m) { return Boolean(state.results[m.id]); }) && !curCalc.hasUnresolvedTie) {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          } else {
            playSuccess();
          }
          render();
        });
      });

      body.querySelectorAll('[data-cb-board]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var mid = this.getAttribute('data-cb-board');
          var side = this.getAttribute('data-cb-side');
          var delta = Number(this.getAttribute('data-cb-delta')) || 0;
          if (!state.boards[mid]) state.boards[mid] = { a: 0, b: 0 };
          var nextVal = Math.max(0, Math.min(9, (Number(state.boards[mid][side]) || 0) + delta));
          state.boards[mid][side] = nextVal;

          var curMatches = buildMatches();
          var targetMatch = curMatches.find(function (m) { return m.id === mid; });
          if (targetMatch) {
            var ba = Number(state.boards[mid].a) || 0;
            var bb = Number(state.boards[mid].b) || 0;
            if (ba > bb) state.results[mid] = targetMatch.a.id;
            else if (bb > ba) state.results[mid] = targetMatch.b.id;
            else if (ba > 0) state.results[mid] = 'draw';
            else delete state.results[mid];
          }

          clearTiebreakResults();
          saveBracketState();
          var curCalc = computeRanking(curMatches);
          if (curMatches.every(function (m) { return Boolean(state.results[m.id]); }) && !curCalc.hasUnresolvedTie) {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          } else {
            playTick();
          }
          render();
        });
      });

      body.querySelectorAll('[data-cb-tbmode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.tiebreak.mode = this.getAttribute('data-cb-tbmode') === 'quick' ? 'quick' : 'playoff';
          saveBracketState();
          render();
        });
      });

      var shuffleBtn = document.getElementById('cb-shuffle-triple');
      if (shuffleBtn) {
        shuffleBtn.addEventListener('click', function () {
          var arr = state.tiebreak.tripleOrder.slice();
          for (var k = arr.length - 1; k > 0; k--) {
            var r = Math.floor(Math.random() * (k + 1));
            var tmp = arr[k];
            arr[k] = arr[r];
            arr[r] = tmp;
          }
          state.tiebreak.tripleOrder = arr;
          state.tiebreak.semiWinner = null;
          state.tiebreak.finalWinner = null;
          saveBracketState();
          playTick();
          render();
        });
      }

      body.querySelectorAll('[data-cb-semi]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.tiebreak.semiWinner = this.getAttribute('data-cb-semi');
          state.tiebreak.finalWinner = null;
          saveBracketState();
          playSuccess();
          render();
        });
      });

      body.querySelectorAll('[data-cb-final]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.tiebreak.finalWinner = this.getAttribute('data-cb-final');
          saveBracketState();
          playFanfare();
          if (api.launchConfetti) api.launchConfetti();
          render();
        });
      });

      body.querySelectorAll('[data-cb-quick]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-cb-quick');
          if (state.tiebreak.quickOrder.indexOf(cid) !== -1) return;
          state.tiebreak.quickOrder.push(cid);
          if (state.tiebreak.quickOrder.length === 2) {
            var lastOne = couples.find(function (c) { return state.tiebreak.quickOrder.indexOf(c.id) === -1; });
            if (lastOne) state.tiebreak.quickOrder.push(lastOne.id);
          }
          saveBracketState();
          if (state.tiebreak.quickOrder.length >= 3) {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          } else {
            playSuccess();
          }
          render();
        });
      });

      var quickClr = document.getElementById('cb-quick-clear');
      if (quickClr) {
        quickClr.addEventListener('click', function () {
          state.tiebreak.quickOrder = [];
          saveBracketState();
          render();
        });
      }

      body.querySelectorAll('[data-cb-double]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.tiebreak.doubleWinner = this.getAttribute('data-cb-double');
          saveBracketState();
          playFanfare();
          if (api.launchConfetti) api.launchConfetti();
          render();
        });
      });

      document.getElementById('cb-reset').addEventListener('click', function () {
        stopMatchTimer();
        state.timerSec = 180;
        state.results = {};
        state.boards = {};
        state.tiebreak = defaultTiebreak();
        state.activeStep = 'm-0';
        state.tbStage = 'semi';
        saveBracketState();
        render();
      });

      var applyBtn = document.getElementById('cb-apply');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          var curMatches = buildMatches();
          var curDone = curMatches.some(function (m) { return Boolean(state.results[m.id]); });
          if (!curDone) return alert('Marque o resultado de pelo menos 1 partida antes de aplicar.');
          var curCalc = computeRanking(curMatches);
          applyRankedPodium(gameId, curCalc.ranked);
          var fb = document.getElementById('cb-fb');
          fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }

      syncGame({
        type: 'spectator',
        gameId: gameId,
        title: game ? game.title : 'Super Jogo da Velha com UNO',
        activePersonName: syncStatus
      });
    }

    activeCleanup = stopMatchTimer;
    render();
  }

  // =========================================================
  // 11. MÍMICA CONTRA O RELÓGIO (+100 NOVAS PRIORITÁRIAS)
  // =========================================================
  var MIMICA_PRIORITY_DECK = [
    // Animais (25)
    { tag: 'Animal', text: 'Tigre' },
    { tag: 'Animal', text: 'Urso' },
    { tag: 'Animal', text: 'Camelo' },
    { tag: 'Animal', text: 'Flamingo' },
    { tag: 'Animal', text: 'Tartaruga' },
    { tag: 'Animal', text: 'Polvo' },
    { tag: 'Animal', text: 'Caranguejo' },
    { tag: 'Animal', text: 'Coruja' },
    { tag: 'Animal', text: 'Águia' },
    { tag: 'Animal', text: 'Pato' },
    { tag: 'Animal', text: 'Peru' },
    { tag: 'Animal', text: 'Pavão' },
    { tag: 'Animal', text: 'Zebra' },
    { tag: 'Animal', text: 'Hipopótamo' },
    { tag: 'Animal', text: 'Rinoceronte' },
    { tag: 'Animal', text: 'Gorila' },
    { tag: 'Animal', text: 'Preguiça' },
    { tag: 'Animal', text: 'Esquilo' },
    { tag: 'Animal', text: 'Rato' },
    { tag: 'Animal', text: 'Morcego' },
    { tag: 'Animal', text: 'Mosquito' },
    { tag: 'Animal', text: 'Aranha' },
    { tag: 'Animal', text: 'Formiga' },
    { tag: 'Animal', text: 'Golfinho' },
    { tag: 'Animal', text: 'Baleia' },
    // Objetos (25)
    { tag: 'Objeto', text: 'Microfone' },
    { tag: 'Objeto', text: 'Binóculo' },
    { tag: 'Objeto', text: 'Bateria musical' },
    { tag: 'Objeto', text: 'Saxofone' },
    { tag: 'Objeto', text: 'Flauta' },
    { tag: 'Objeto', text: 'Secador de cabelo' },
    { tag: 'Objeto', text: 'Ferro de passar' },
    { tag: 'Objeto', text: 'Aspirador de pó' },
    { tag: 'Objeto', text: 'Liquidificador' },
    { tag: 'Objeto', text: 'Guarda-sol' },
    { tag: 'Objeto', text: 'Bóia de piscina' },
    { tag: 'Objeto', text: 'Skate' },
    { tag: 'Objeto', text: 'Patins' },
    { tag: 'Objeto', text: 'Prancha de surf' },
    { tag: 'Objeto', text: 'Raquete de tênis' },
    { tag: 'Objeto', text: 'Arco e flecha' },
    { tag: 'Objeto', text: 'Espada' },
    { tag: 'Objeto', text: 'Escudo' },
    { tag: 'Objeto', text: 'Coroa' },
    { tag: 'Objeto', text: 'Mochila' },
    { tag: 'Objeto', text: 'Mala de rodinha' },
    { tag: 'Objeto', text: 'Lanterna' },
    { tag: 'Objeto', text: 'Apito' },
    { tag: 'Objeto', text: 'Megafone' },
    { tag: 'Objeto', text: 'Lupa' },
    // Ações Simples (30)
    { tag: 'Ação Simples', text: 'Escovando os dentes' },
    { tag: 'Ação Simples', text: 'Passando roupa' },
    { tag: 'Ação Simples', text: 'Lavando louça' },
    { tag: 'Ação Simples', text: 'Fazendo café' },
    { tag: 'Ação Simples', text: 'Comendo melancia' },
    { tag: 'Ação Simples', text: 'Descascando banana' },
    { tag: 'Ação Simples', text: 'Comendo milho na espiga' },
    { tag: 'Ação Simples', text: 'Assoprando vela de bolo' },
    { tag: 'Ação Simples', text: 'Abrindo presente' },
    { tag: 'Ação Simples', text: 'Enchendo bexiga' },
    { tag: 'Ação Simples', text: 'Tirando foto' },
    { tag: 'Ação Simples', text: 'Pintando um quadro' },
    { tag: 'Ação Simples', text: 'Costurando' },
    { tag: 'Ação Simples', text: 'Regando plantas' },
    { tag: 'Ação Simples', text: 'Cortando cabelo' },
    { tag: 'Ação Simples', text: 'Maquiando-se' },
    { tag: 'Ação Simples', text: 'Amarrando o tênis' },
    { tag: 'Ação Simples', text: 'Subindo escada' },
    { tag: 'Ação Simples', text: 'Andando na corda bamba' },
    { tag: 'Ação Simples', text: 'Remando um barco' },
    { tag: 'Ação Simples', text: 'Esquiando' },
    { tag: 'Ação Simples', text: 'Andando de montanha-russa' },
    { tag: 'Ação Simples', text: 'Fugindo de abelha' },
    { tag: 'Ação Simples', text: 'Matando mosquito' },
    { tag: 'Ação Simples', text: 'Tropeçando' },
    { tag: 'Ação Simples', text: 'Bocejando de sono' },
    { tag: 'Ação Simples', text: 'Espirrando' },
    { tag: 'Ação Simples', text: 'Tossindo' },
    { tag: 'Ação Simples', text: 'Jogando videogame' },
    { tag: 'Ação Simples', text: 'Digitando no computador' },
    // Esportes & Profissões (20)
    { tag: 'Esporte', text: 'Boxe' },
    { tag: 'Esporte', text: 'Basquete' },
    { tag: 'Esporte', text: 'Vôlei' },
    { tag: 'Esporte', text: 'Tênis' },
    { tag: 'Esporte', text: 'Boliche' },
    { tag: 'Esporte', text: 'Golfe' },
    { tag: 'Esporte', text: 'Levantamento de peso' },
    { tag: 'Esporte', text: 'Capoeira' },
    { tag: 'Esporte', text: 'Balé' },
    { tag: 'Esporte', text: 'Surfar' },
    { tag: 'Profissão', text: 'Bombeiro' },
    { tag: 'Profissão', text: 'Médico' },
    { tag: 'Profissão', text: 'Dentista' },
    { tag: 'Profissão', text: 'Cozinheiro' },
    { tag: 'Profissão', text: 'Garçom' },
    { tag: 'Profissão', text: 'Fotógrafo' },
    { tag: 'Profissão', text: 'Maestro' },
    { tag: 'Profissão', text: 'Palhaço' },
    { tag: 'Profissão', text: 'Mágico' },
    { tag: 'Profissão', text: 'Astronauta' }
  ];

  var MIMICA_CLASSIC_DECK = [
    // Animais (22)
    { tag: 'Animal', text: 'Cachorro' },
    { tag: 'Animal', text: 'Gato' },
    { tag: 'Animal', text: 'Macaco' },
    { tag: 'Animal', text: 'Elefante' },
    { tag: 'Animal', text: 'Sapo' },
    { tag: 'Animal', text: 'Galinha' },
    { tag: 'Animal', text: 'Cobra' },
    { tag: 'Animal', text: 'Leão' },
    { tag: 'Animal', text: 'Peixe' },
    { tag: 'Animal', text: 'Pássaro' },
    { tag: 'Animal', text: 'Cavalo' },
    { tag: 'Animal', text: 'Pinguim' },
    { tag: 'Animal', text: 'Coelho' },
    { tag: 'Animal', text: 'Jacaré' },
    { tag: 'Animal', text: 'Borboleta' },
    { tag: 'Animal', text: 'Girafa' },
    { tag: 'Animal', text: 'Canguru' },
    { tag: 'Animal', text: 'Vaca' },
    { tag: 'Animal', text: 'Porco' },
    { tag: 'Animal', text: 'Ovelha' },
    { tag: 'Animal', text: 'Tubarão' },
    { tag: 'Animal', text: 'Abelha' },
    // Objetos (20)
    { tag: 'Objeto', text: 'Escova de dentes' },
    { tag: 'Objeto', text: 'Guarda-chuva' },
    { tag: 'Objeto', text: 'Violão' },
    { tag: 'Objeto', text: 'Celular' },
    { tag: 'Objeto', text: 'Tesoura' },
    { tag: 'Objeto', text: 'Bicicleta' },
    { tag: 'Objeto', text: 'Vassoura' },
    { tag: 'Objeto', text: 'Relógio' },
    { tag: 'Objeto', text: 'Óculos' },
    { tag: 'Objeto', text: 'Espelho' },
    { tag: 'Objeto', text: 'Martelo' },
    { tag: 'Objeto', text: 'Chave' },
    { tag: 'Objeto', text: 'Câmera fotográfica' },
    { tag: 'Objeto', text: 'Bola de futebol' },
    { tag: 'Objeto', text: 'Ventilador' },
    { tag: 'Objeto', text: 'Panela' },
    { tag: 'Objeto', text: 'Garfo e faca' },
    { tag: 'Objeto', text: 'Travesseiro' },
    { tag: 'Objeto', text: 'Livro' },
    { tag: 'Objeto', text: 'Chapéu' },
    // Ações Simples (12)
    { tag: 'Ação Simples', text: 'Dormindo' },
    { tag: 'Ação Simples', text: 'Nadando' },
    { tag: 'Ação Simples', text: 'Dirigindo um carro' },
    { tag: 'Ação Simples', text: 'Pescando' },
    { tag: 'Ação Simples', text: 'Cozinhando' },
    { tag: 'Ação Simples', text: 'Comendo espaguete' },
    { tag: 'Ação Simples', text: 'Chutando uma bola' },
    { tag: 'Ação Simples', text: 'Tomando banho' },
    { tag: 'Ação Simples', text: 'Tirando uma selfie' },
    { tag: 'Ação Simples', text: 'Varrendo o chão' },
    { tag: 'Ação Simples', text: 'Pulando corda' },
    { tag: 'Ação Simples', text: 'Tocando piano' }
  ];

  var MIMICA_DECK = MIMICA_PRIORITY_DECK.concat(MIMICA_CLASSIC_DECK);

  function mountMimicaTV(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var deckQueue = createPriorityDeckQueue('natal_v2_mimica_queue_v2', MIMICA_PRIORITY_DECK, MIMICA_CLASSIC_DECK, function (item) {
      return item.text;
    });
    var gp = loadGP(gameId) || {};
    var state = {
      roundsPerCouple: Number(gp.roundsPerCouple) || 2,
      turnIdx: Number(gp.turnIdx) || 0,
      duration: Number(gp.duration) || 60,
      remaining: Number(gp.duration) || 60,
      phase: gp.phase === 'podium' ? 'podium' : 'idle', // idle | running | turn-done | podium
      privateTv: Boolean(gp.privateTv),
      timerId: null,
      currentCard: null,
      turnScore: 0,
      results: gp.results || {} // { 'coupleId:roundIdx': score }
    };

    onPhoneAction(function (act) {
      if (act.actionType !== 'mimica_action' || state.phase !== 'running') return;
      var turns = getTurns();
      var cur = turns[state.turnIdx];
      if (!cur || act.coupleId !== cur.couple.id || act.memberIdx !== (cur.roundIdx % 2)) return;
      var a = act.payload && act.payload.act;
      if (a === 'ok') {
        state.turnScore += 1;
        playSuccess();
        nextCard();
        render();
      } else if (a === 'pass') {
        playTick();
        nextCard();
        render();
      }
    });

    function getTurns() {
      var list = [];
      for (var r = 0; r < state.roundsPerCouple; r++) {
        for (var c = 0; c < couples.length; c++) {
          var cp = couples[c];
          var members = getCoupleMembers(cp);
          var mime = members[r % members.length];
          var guesser = members.length === 1 ? 'Todos (Sala)' : members[(r + 1) % members.length];
          list.push({
            key: cp.id + ':' + r,
            roundIdx: r,
            couple: cp,
            mimeName: mime,
            guesserName: guesser
          });
        }
      }
      return list;
    }

    function nextCard() {
      state.currentCard = deckQueue.drawNext();
    }

    function stopTimer() {
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = null;
    }

    function finishCurrentTurn() {
      stopTimer();
      var turns = getTurns();
      var cur = turns[state.turnIdx];
      if (cur) state.results[cur.key] = state.turnScore;
      state.phase = 'turn-done';
    }

    function getNextPendingTurnIdx(turns) {
      for (var i = 1; i <= turns.length; i++) {
        var idx = (state.turnIdx + i) % turns.length;
        if (state.results[turns[idx].key] === undefined) return idx;
      }
      return -1;
    }

    function getCoupleBreakdown(cp) {
      var scores = [];
      var sum = 0;
      var playedAny = false;
      for (var r = 0; r < state.roundsPerCouple; r++) {
        var val = state.results[cp.id + ':' + r];
        if (val !== undefined) {
          playedAny = true;
          sum += val;
        }
        scores.push(val);
      }
      return { scores: scores, sum: sum, playedAny: playedAny };
    }

    function getRankedResults() {
      var list = couples.map(function (cp) {
        var bd = getCoupleBreakdown(cp);
        return { couple: cp, sum: bd.sum, scores: bd.scores, playedAny: bd.playedAny, tieKey: String(bd.sum) };
      }).filter(function (x) { return x.playedAny; });

      list.sort(function (a, b) { return b.sum - a.sum; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      if (state.phase !== 'running') {
        saveGP(gameId, { roundsPerCouple: state.roundsPerCouple, turnIdx: state.turnIdx, duration: state.duration, phase: state.phase, privateTv: state.privateTv, results: state.results });
      }
      var turns = getTurns();
      if (state.turnIdx >= turns.length) state.turnIdx = 0;
      var cur = turns[state.turnIdx];
      var card = state.currentCard || MIMICA_DECK[0];
      var qStats = deckQueue.getStats();
      var doneCount = turns.filter(function (t) { return state.results[t.key] !== undefined; }).length;
      var nextIdx = getNextPendingTurnIdx(turns);
      var allDone = doneCount === turns.length;

      var pills = couples.map(function (c) {
        var bd = getCoupleBreakdown(c);
        var parts = bd.scores.map(function (v, idx) {
          return 'R' + (idx + 1) + ': ' + (v === undefined ? '—' : v);
        }).join(' • ');
        var isCurrent = state.phase !== 'podium' && cur.couple.id === c.id;
        return (
          '<div class="tv-couple-pill ' + (isCurrent ? 'has-val' : '') + '">' +
            '<div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div> (' + bd.sum + ' acertos)<br />' +
            '<span style="font-size:0.78rem;color:var(--text-muted);">' + parts + '</span>' +
          '</div>'
        );
      }).join('');

      var stageHtml = '';
      if (state.phase === 'podium') {
        var ranked = getRankedResults();
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhum turno jogado ainda!</p>' +
              '<button id="mm-back" class="btn btn-gold" type="button">' + ic('arrow-left', 14) + ' Voltar aos Turnos</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var banner = tied.length > 1
            ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
            : ic('trophy', 16) + ' Campeão da Mímica: ' + escapeHtml(winner.couple.name) + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            var breakdown = item.scores.map(function (v, i) { return 'R' + (i + 1) + ': ' + (v === undefined ? '—' : v); }).join(' • ');
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                '<div class="podium-pts">' + item.sum + ' acertos</div>' +
                '<div class="couple-wins">' + breakdown + '<br /><strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + banner + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="mm-apply" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="mm-reset-all" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Nova Disputa</button>' +
              '</div>' +
              '<div id="mm-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else if (state.phase === 'running') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Rodada ' + (cur.roundIdx + 1) + ' de ' + state.roundsPerCouple + ' • Turno ' + (state.turnIdx + 1) + ' de ' + turns.length,
              personName: cur.mimeName,
              couple: cur.couple,
              roles: [
                { icon: 'theater', text: 'Faz a mímica: ' + cur.mimeName, primary: true },
                { icon: 'eye-off', text: 'Adivinha (de costas): ' + cur.guesserName }
              ]
            }) +
            '<div class="taboo-card" style="max-width:640px;">' +
              (state.privateTv
                ? '<div class="taboo-word" style="font-size:1.35rem;">' + ic('eye-off', 18) + ' Modo Privado: Mímica enviada para o celular de ' + escapeHtml(cur.mimeName) + '!</div>'
                : '<div class="milestone-note" style="margin-bottom:6px;">' + escapeHtml(card.tag) + '</div>' +
                  '<div class="taboo-word" style="font-size:clamp(1.7rem,4.2vw,2.6rem);margin-bottom:8px;">' + escapeHtml(card.text) + '</div>' +
                  '<div class="milestone-note">' + ic('ban', 13) + ' Proibido falar, fazer sons ou apontar objetos!</div>') +
            '</div>' +
            '<div class="taboo-controls">' +
              '<button id="mm-ok" class="btn btn-gold" type="button">' + ic('check', 15) + ' Acertou (+1) →</button>' +
              '<button id="mm-pass" class="btn" type="button">' + ic('skip-forward', 14) + ' Passar ↓</button>' +
              '<button id="mm-stop" class="btn btn-ghost" type="button">' + ic('stop', 14) + ' Encerrar Turno</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.phase === 'turn-done') {
        var scoreVal = state.results[cur.key] || 0;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box" style="margin-bottom:10px;">' + ic('clock', 16) + ' Fim do turno de ' + escapeHtml(cur.couple.name) + '</div>' +
            '<div class="sintonia-question">Placar do turno: <strong>' + scoreVal + (scoreVal === 1 ? ' acerto' : ' acertos') + '</strong>!</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              (nextIdx !== -1
                ? '<button id="mm-next" class="btn btn-gold" type="button" data-next="' + nextIdx + '">' + ic('arrow-right', 15) + ' Próximo Turno (R' + (turns[nextIdx].roundIdx + 1) + ' • ' + escapeHtml(turns[nextIdx].mimeName) + ')</button>'
                : '<button id="mm-go-podium" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Ver Pódio Final!</button>') +
              '<button id="mm-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer este turno</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Rodada ' + (cur.roundIdx + 1) + ' de ' + state.roundsPerCouple + ' • Turno ' + (state.turnIdx + 1) + ' de ' + turns.length,
              personName: cur.mimeName,
              couple: cur.couple,
              roles: [
                { icon: 'theater', text: 'Faz a mímica: ' + cur.mimeName, primary: true },
                { icon: 'eye-off', text: 'Adivinha (de costas): ' + cur.guesserName }
              ]
            }) +
            '<p class="game-desc">Quando quem vai adivinhar estiver de costas para a TV, clique em Valendo!</p>' +
            '<button id="mm-start" class="btn btn-gold" type="button">' + ic('play', 15) + ' Valendo! (' + state.duration + 's)</button>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Turnos por casal</label><select id="mm-rounds" class="form-control">' +
              '<option value="2" ' + (state.roundsPerCouple === 2 ? 'selected' : '') + '>2 turnos/casal (cada um faz 1x)</option>' +
              '<option value="1" ' + (state.roundsPerCouple === 1 ? 'selected' : '') + '>1 turno/casal (rápido)</option>' +
            '</select></div>' +
            '<div class="form-group"><label>Tempo</label><select id="mm-dur" class="form-control">' +
              '<option value="45" ' + (state.duration === 45 ? 'selected' : '') + '>45s</option>' +
              '<option value="60" ' + (state.duration === 60 ? 'selected' : '') + '>60s</option>' +
              '<option value="90" ' + (state.duration === 90 ? 'selected' : '') + '>90s</option>' +
            '</select></div>' +
            '<button id="mm-podium-btn" class="btn btn-sm ' + (allDone ? 'btn-gold' : '') + '" type="button">' + ic('trophy', 14) + ' ' + (state.phase === 'podium' ? 'Voltar' : 'Ver Pódio') + '</button>' +
            '<label class="btn btn-sm btn-ghost" style="cursor:pointer;"><input id="mm-priv" type="checkbox" ' + (state.privateTv ? 'checked' : '') + ' /> Carta só no celular</label>' +
            '<span class="milestone-note">Fila: ' + qStats.used + '/' + qStats.total + '</span>' +
            '<button id="mm-reset-queue" class="btn btn-sm btn-ghost" type="button" title="Reiniciar fila colocando novas mímicas no início">' + ic('rotate-ccw', 13) + ' Fila</button>' +
          '</div>' +
          '<div class="cm-timer-text" id="mm-clock">' + (state.phase === 'running' ? state.remaining + 's • Acertos: ' + state.turnScore : doneCount + '/' + turns.length + ' turnos') + '</div>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar Acumulado (' + state.roundsPerCouple + (state.roundsPerCouple === 1 ? ' turno' : ' turnos') + '/casal)</h4></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
        '</div>'
      );

      document.getElementById('mm-reset-queue').addEventListener('click', function () {
        if (state.phase === 'running') return;
        deckQueue.resetQueue();
        state.currentCard = null;
        render();
      });

      var mmPriv = document.getElementById('mm-priv');
      if (mmPriv) mmPriv.addEventListener('change', function () { state.privateTv = this.checked; render(); });

      syncGame({
        type: 'mimica-tv',
        gameId: gameId,
        title: 'Mímica Contra o Relógio',
        phase: state.phase,
        activeCoupleName: cur.couple.name,
        secretTarget: { coupleId: cur.couple.id, memberIdx: cur.roundIdx % 2 },
        tag: state.phase === 'running' ? card.tag : '',
        text: state.phase === 'running' ? card.text : '',
        roundKey: 'mm-' + cur.key
      });

      document.getElementById('mm-rounds').addEventListener('change', function () {
        if (state.phase === 'running') return;
        state.roundsPerCouple = Number(this.value) || 2;
        state.results = {};
        state.turnIdx = 0;
        state.phase = 'idle';
        render();
      });

      document.getElementById('mm-dur').addEventListener('change', function () {
        state.duration = Number(this.value) || 60;
        if (state.phase === 'idle') { state.remaining = state.duration; render(); }
      });

      document.getElementById('mm-podium-btn').addEventListener('click', function () {
        if (state.phase === 'running') return;
        state.phase = state.phase === 'podium' ? 'idle' : 'podium';
        render();
      });

      function startTurn() {
        stopTimer();
        state.turnScore = 0;
        state.remaining = state.duration;
        state.phase = 'running';
        nextCard();
        render();
        state.timerId = setInterval(function () {
          state.remaining -= 1;
          var clk = document.getElementById('mm-clock');
          if (clk) clk.textContent = state.remaining + 's • Acertos: ' + state.turnScore;
          if (state.remaining <= 0) {
            finishCurrentTurn();
            if (api.playBeep) api.playBeep();
            render();
          }
        }, 1000);
      }

      if (state.phase === 'running') {
        document.getElementById('mm-ok').addEventListener('click', function () {
          state.turnScore += 1;
          playSuccess();
          nextCard();
          render();
        });
        document.getElementById('mm-pass').addEventListener('click', function () {
          playTick();
          nextCard();
          render();
        });
        document.getElementById('mm-stop').addEventListener('click', function () {
          finishCurrentTurn();
          render();
        });
      } else if (state.phase === 'turn-done') {
        var nextBtn = document.getElementById('mm-next');
        if (nextBtn) {
          nextBtn.addEventListener('click', function () {
            state.turnIdx = Number(this.getAttribute('data-next')) || 0;
            state.phase = 'idle';
            render();
          });
        }
        var goPodBtn = document.getElementById('mm-go-podium');
        if (goPodBtn) {
          goPodBtn.addEventListener('click', function () {
            state.phase = 'podium';
            playFanfare();
            render();
            if (api.launchConfetti) api.launchConfetti();
          });
        }
        document.getElementById('mm-retry').addEventListener('click', function () {
          delete state.results[cur.key];
          state.phase = 'idle';
          render();
        });
      } else if (state.phase === 'podium') {
        var backBtn = document.getElementById('mm-back');
        if (backBtn) backBtn.addEventListener('click', function () { state.phase = 'idle'; render(); });
        var resetAllBtn = document.getElementById('mm-reset-all');
        if (resetAllBtn) {
          resetAllBtn.addEventListener('click', function () {
            state.results = {};
            state.turnIdx = 0;
            state.phase = 'idle';
            render();
          });
        }
        var applyBtn = document.getElementById('mm-apply');
        if (applyBtn) {
          applyBtn.addEventListener('click', function () {
            var ranked = getRankedResults();
            if (!ranked.length) return;
            applyRankedPodium(gameId, ranked);
            var fb = document.getElementById('mm-fb');
            fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
            fb.classList.remove('hidden');
          });
        }
      } else {
        document.getElementById('mm-start').addEventListener('click', startTurn);
      }
    }

    function onKey(e) {
      if (state.phase !== 'running') return;
      if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        state.turnScore += 1;
        playSuccess();
        nextCard();
        render();
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        playTick();
        nextCard();
        render();
      }
    }
    onPhoneAction(function (act) {
      if (act.actionType !== 'taboo_action' || state.phase !== 'running') return;
      var turns = getTurns();
      var cur = turns[state.turnIdx];
      if (!cur || act.coupleId !== cur.couple.id || act.memberIdx !== ((cur.roundIdx + 1) % 2)) return;
      var a = act.payload && act.payload.act;
      if (a === 'ok') {
        state.turnScore += 1;
        playSuccess();
        nextCard();
        render();
      } else if (a === 'pass') {
        playTick();
        nextCard();
        render();
      }
    });
    document.addEventListener('keydown', onKey);

    activeCleanup = function () {
      stopTimer();
      document.removeEventListener('keydown', onKey);
    };
    render();
  }

  // =========================================================
  // 12. PLACAR DE TENTATIVAS (ACERTOU / ERROU — FECHAR O PILOTO)
  // =========================================================
  function mountAttemptsGame(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var slots = buildTurnSlots(couples, 'individual');
    var gp = loadGP(gameId) || {};
    var state = {
      phase: gp.phase === 'compare' ? 'compare' : 'turn', // 'turn' | 'compare'
      attemptsPerPerson: Number(gp.attemptsPerPerson) || 3,
      slotIdx: Number(gp.slotIdx) || 0,
      results: gp.results || {}, // { slotKey: [true, false, ...] }
      tieBonus: gp.tieBonus || {}
    };

    function isSlotDone(slot) {
      var arr = state.results[slot.key];
      return Boolean(arr && arr.length >= state.attemptsPerPerson);
    }

    function getSlotHits(slot) {
      var arr = state.results[slot.key] || [];
      return arr.filter(Boolean).length;
    }

    function getNextPendingIdx() {
      for (var i = 1; i <= slots.length; i++) {
        var idx = (state.slotIdx + i) % slots.length;
        if (!isSlotDone(slots[idx])) return idx;
      }
      return -1;
    }

    function allPlayed() {
      return slots.every(isSlotDone);
    }

    function getRankedResults() {
      var list = couples.map(function (c) {
        var cSlots = slots.filter(function (s) { return s.couple.id === c.id; });
        var hits = 0;
        var details = [];
        var playedAny = false;
        cSlots.forEach(function (s) {
          var arr = state.results[s.key] || [];
          if (arr.length) playedAny = true;
          var h = arr.filter(Boolean).length;
          hits += h;
          details.push(s.memberName + ': ' + h + '/' + state.attemptsPerPerson);
        });
        var bonus = state.tieBonus[c.id] || 0;
        var totalScore = hits * 100 + bonus;
        return {
          couple: c,
          hits: hits,
          bonus: bonus,
          totalScore: totalScore,
          details: details,
          playedAny: playedAny,
          tieKey: String(totalScore)
        };
      }).filter(function (x) { return x.playedAny; });

      list.sort(function (a, b) { return b.totalScore - a.totalScore; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      var curSlot = slots[state.slotIdx];
      var curArr = state.results[curSlot.key] || [];
      var curDone = isSlotDone(curSlot);
      var nextIdx = getNextPendingIdx();
      var doneAll = allPlayed();

      var stepperHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(4,minmax(0,1fr));">';
      slots.forEach(function (s, idx) {
        var arr = state.results[s.key] || [];
        var done = isSlotDone(s);
        var hits = arr.filter(Boolean).length;
        var cls = '';
        if (state.phase === 'turn' && idx === state.slotIdx) cls = done ? 'cleared' : 'current';
        else if (done) cls = 'cleared';
        stepperHtml += (
          '<button class="cm-step-pill ' + cls + '" type="button" data-at-goto="' + idx + '" style="cursor:pointer;">' +
            '<strong>' + escapeHtml(s.memberName) + '</strong>' +
            (done ? hits + '/' + state.attemptsPerPerson + ' ✓' : (arr.length ? arr.length + '/' + state.attemptsPerPerson : 'Aguardando')) +
          '</button>'
        );
      });
      stepperHtml += (
        '<button class="cm-step-pill ' + (state.phase === 'compare' ? 'current' : '') + '" type="button" data-at-compare="1" style="cursor:pointer;">' +
          '<strong>' + ic('trophy', 14) + ' Pódio</strong>' +
          (doneAll ? 'Pronto!' : 'Placar') +
        '</button>'
      );
      stepperHtml += '</div>';

      var pills = couples.map(function (c) {
        var cSlots = slots.filter(function (s) { return s.couple.id === c.id; });
        var hits = cSlots.reduce(function (acc, s) { return acc + getSlotHits(s); }, 0);
        var totalPossible = state.attemptsPerPerson * 2;
        var parts = cSlots.map(function (s) {
          return s.memberName + ': ' + getSlotHits(s) + '/' + state.attemptsPerPerson;
        }).join(' • ');
        return (
          '<div class="tv-couple-pill ' + (hits > 0 ? 'has-val' : '') + '">' +
            '<div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div> (' + hits + '/' + totalPossible + ' acertos)<br />' +
            '<span style="font-size:0.78rem;color:var(--text-muted);">' + escapeHtml(parts) + '</span>' +
          '</div>'
        );
      }).join('');

      var stageHtml = '';
      if (state.phase === 'compare') {
        var ranked = getRankedResults();
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhuma tentativa registrada ainda!</p>' +
              '<button id="at-back" class="btn btn-gold" type="button">' + ic('arrow-left', 14) + ' Voltar aos Turnos</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var hasAnyTie = false;
          for (var i = 1; i < ranked.length; i++) {
            if (ranked[i].totalScore === ranked[i - 1].totalScore) hasAnyTie = true;
          }
          var banner = tied.length > 1
            ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
            : ic('trophy', 16) + ' Melhor Pontaria: ' + escapeHtml(winner.couple.name) + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                '<div class="podium-pts">' + item.hits + (item.hits === 1 ? ' acerto' : ' acertos') + '</div>' +
                '<div class="couple-wins">' + item.details.map(escapeHtml).join(' • ') + (item.bonus ? ' (+' + item.bonus + ' desemp.)' : '') + '<br /><strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          var tieBox = (doneAll && hasAnyTie)
            ? '<div class="bracket-tie-box"><div>' + ic('zap', 15) + ' <strong>Empate detectado!</strong> Façam 1 tentativa extra de desempate e marquem quem acertou:</div><div class="taboo-controls" style="margin-top:8px;">' +
                couples.map(function (c) {
                  return '<button class="btn btn-sm btn-gold" type="button" data-at-tie="' + escapeHtml(c.id) + '">+1 Desempate: ' + escapeHtml(c.name) + '</button>';
                }).join('') +
              '</div></div>'
            : '';

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + banner + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              tieBox +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="at-apply" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="at-reset-all" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Nova Rodada</button>' +
              '</div>' +
              '<div id="at-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else {
        var badgesHtml = '';
        for (var t = 0; t < state.attemptsPerPerson; t++) {
          var badgeIcon = ic('circle', 13);
          if (t < curArr.length) badgeIcon = curArr[t] ? ic('check-circle', 13) : ic('x-circle', 13);
          else if (t === curArr.length) badgeIcon = ic('arrow-right', 13);
          badgesHtml += '<span class="material-tag" style="font-size:1rem;padding:6px 13px;display:inline-flex;align-items:center;gap:5px;">T' + (t + 1) + ': ' + badgeIcon + '</span>';
        }

        var actionBtns = '';
        if (!curDone) {
          actionBtns = (
            '<button id="at-hit" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 22px;">' + ic('check', 16) + ' ACERTOU!</button>' +
            '<button id="at-miss" class="btn btn-red" type="button" style="font-size:1.05rem;padding:12px 22px;">' + ic('x-circle', 16) + ' ERROU</button>' +
            (curArr.length ? '<button id="at-undo" class="btn btn-ghost" type="button">' + ic('undo', 14) + ' Desfazer</button>' : '')
          );
        } else {
          actionBtns = (
            (nextIdx !== -1
              ? '<button id="at-next" class="btn btn-gold" type="button" data-next="' + nextIdx + '">' + ic('arrow-right', 15) + ' Próximo Integrante (' + escapeHtml(slots[nextIdx].memberName) + ')</button>'
              : '<button id="at-go-compare" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Ver Pódio Final!</button>') +
            ' <button id="at-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer turno</button>'
          );
        }

        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Vez de agora • Turno ' + (state.slotIdx + 1) + ' de ' + slots.length,
              personName: curSlot.memberName,
              couple: curSlot.couple
            }) +
            '<div class="sintonia-question">' + (curDone ? 'Fechou com <strong>' + getSlotHits(curSlot) + ' de ' + state.attemptsPerPerson + '</strong> acertos!' : 'Tentativa <strong>' + (curArr.length + 1) + ' de ' + state.attemptsPerPerson + '</strong>') + '</div>' +
            '<div class="materials-tags" style="justify-content:center;margin-bottom:16px;">' + badgesHtml + '</div>' +
            '<div class="taboo-controls">' + actionBtns + '</div>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Tentativas por pessoa</label><select id="at-count" class="form-control">' +
              '<option value="1" ' + (state.attemptsPerPerson === 1 ? 'selected' : '') + '>1 tentativa</option>' +
              '<option value="3" ' + (state.attemptsPerPerson === 3 ? 'selected' : '') + '>3 tentativas</option>' +
              '<option value="5" ' + (state.attemptsPerPerson === 5 ? 'selected' : '') + '>5 tentativas</option>' +
            '</select></div>' +
          '</div>' +
          '<button id="at-clear" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar Tudo</button>' +
        '</div>' +
        stepperHtml +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Soma de Acertos por Casal</h4></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
        '</div>'
      );

      document.getElementById('at-count').addEventListener('change', function () {
        state.attemptsPerPerson = Number(this.value) || 3;
        state.results = {};
        state.tieBonus = {};
        state.slotIdx = 0;
        state.phase = 'turn';
        render();
      });

      document.getElementById('at-clear').addEventListener('click', function () {
        state.results = {};
        state.tieBonus = {};
        state.slotIdx = 0;
        state.phase = 'turn';
        render();
      });

      body.querySelectorAll('[data-at-goto]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.slotIdx = Number(this.getAttribute('data-at-goto')) || 0;
          state.phase = 'turn';
          render();
        });
      });

      var cmpBtn = body.querySelector('[data-at-compare]');
      if (cmpBtn) {
        cmpBtn.addEventListener('click', function () {
          state.phase = 'compare';
          render();
          if (doneAll && api.launchConfetti) api.launchConfetti();
        });
      }

      function markAttempt(hit) {
        if (!state.results[curSlot.key]) state.results[curSlot.key] = [];
        if (state.results[curSlot.key].length >= state.attemptsPerPerson) return;
        state.results[curSlot.key].push(hit);
        if (hit) playSuccess(); else playError();
        if (state.results[curSlot.key].length >= state.attemptsPerPerson && getSlotHits(curSlot) === state.attemptsPerPerson) {
          playFanfare();
          if (api.launchConfetti) api.launchConfetti();
        }
        render();
      }

      var hitBtn = document.getElementById('at-hit');
      var missBtn = document.getElementById('at-miss');
      var undoBtn = document.getElementById('at-undo');
      var nextBtn = document.getElementById('at-next');
      var goCmpBtn = document.getElementById('at-go-compare');
      var retryBtn = document.getElementById('at-retry');
      var backBtn = document.getElementById('at-back');
      var resetAllBtn = document.getElementById('at-reset-all');
      var applyBtn = document.getElementById('at-apply');

      if (hitBtn) hitBtn.addEventListener('click', function () { markAttempt(true); });
      if (missBtn) missBtn.addEventListener('click', function () { markAttempt(false); });
      if (undoBtn) undoBtn.addEventListener('click', function () {
        if (state.results[curSlot.key]) state.results[curSlot.key].pop();
        render();
      });
      if (nextBtn) nextBtn.addEventListener('click', function () {
        state.slotIdx = Number(this.getAttribute('data-next')) || 0;
        state.phase = 'turn';
        render();
      });
      if (goCmpBtn) goCmpBtn.addEventListener('click', function () {
        state.phase = 'compare';
        playFanfare();
        render();
        if (api.launchConfetti) api.launchConfetti();
      });
      if (retryBtn) retryBtn.addEventListener('click', function () {
        delete state.results[curSlot.key];
        render();
      });
      if (backBtn) backBtn.addEventListener('click', function () {
        state.phase = 'turn';
        render();
      });
      if (resetAllBtn) resetAllBtn.addEventListener('click', function () {
        state.results = {};
        state.tieBonus = {};
        state.slotIdx = 0;
        state.phase = 'turn';
        render();
      });
      if (applyBtn) applyBtn.addEventListener('click', function () {
        var ranked = getRankedResults();
        if (!ranked.length) return;
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('at-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });

      body.querySelectorAll('[data-at-tie]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-at-tie');
          state.tieBonus[cid] = (state.tieBonus[cid] || 0) + 1;
          playSuccess();
          render();
        });
      });
    }

    activeCleanup = null;
    render();
  }



  // =========================================================
  // 13. DESENHO NAS COSTAS (FASES PROGRESSIVAS + RANDOM)
  // =========================================================
  var BACK_DRAW_DECK = [
    // Fase 1 — Fácil (12)
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'sun', name: 'Sol', tip: 'Círculo no meio com raios em volta' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'moon', name: 'Lua Crescente', tip: 'Formato de letra C curvada' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'heart', name: 'Coração', tip: 'Dois arcos encontrando na ponta de baixo' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'cross', name: 'Cruz', tip: 'Traço vertical comprido + traço horizontal' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'cloud', name: 'Nuvem', tip: 'Base reta com voltinhas fofas em cima' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'lollipop', name: 'Pirulito', tip: 'Círculo em espiral + palito reto embaixo' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'cup', name: 'Xícara', tip: 'Copinho arredondado + alça do lado' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'apple', name: 'Maçã', tip: 'Bolinha achatada + cabinho e folhinha em cima' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'leaf', name: 'Folha', tip: 'Formato de gota + risco central no meio' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'glasses', name: 'Óculos', tip: 'Dois círculos ligados por um tracinho' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'balloon', name: 'Balão de Festa', tip: 'Oval em cima + cordinha ondulada embaixo' },
    { tier: 1, tierLabel: 'Fase 1 • Fácil', sketch: 'smiley', name: 'Rosto Feliz', tip: 'Círculo grande + 2 olhinhos + sorriso' },
    // Fase 2 — Médio (12)
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'house', name: 'Casinha', tip: 'Quadrado embaixo + telhado triangular + porta' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'boat', name: 'Barco à Vela', tip: 'Casco curvado embaixo + mastro + vela triangular' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'candle', name: 'Vela Acesa', tip: 'Retângulo vertical + chama em gota no topo' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'gift', name: 'Caixa de Presente', tip: 'Quadrado + fita em cruz + laço em cima' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'crown', name: 'Coroa', tip: 'Base reta embaixo + 3 pontas em zigue-zague' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'bell', name: 'Sino', tip: 'Arco aberto embaixo + bolinha do badalo' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'cake', name: 'Bolo com Vela', tip: 'Retângulo deitado + velinha acesa em cima' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'fish', name: 'Peixe', tip: 'Corpo oval + rabo triangular + olhinho' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'icecream', name: 'Sorvete de Casquinha', tip: 'Cone triangular + bola redonda em cima' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'umbrella', name: 'Guarda-Chuva', tip: 'Meia-lua grande em cima + cabo curvado em J' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'anchor', name: 'Âncora', tip: 'Argola no topo + haste + gancho curvado embaixo' },
    { tier: 2, tierLabel: 'Fase 2 • Médio', sketch: 'key', name: 'Chave', tip: 'Argola na ponta + haste + dentinhos na outra ponta' },
    // Fase 3 — Difícil (12)
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'angel', name: 'Anjo', tip: 'Cabeça redonda + auréola em cima + duas asas' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'church', name: 'Igrejinha', tip: 'Parede + telhado pontudo + cruz no topo + porta' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'shooting-star', name: 'Estrela Cadente', tip: 'Estrela de 5 pontas + 3 riscos de cauda atrás' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'car', name: 'Carrinho', tip: 'Base retangular + teto em cima + 2 rodinhas' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'butterfly', name: 'Borboleta', tip: 'Corpo fino no meio + 4 asas simétricas' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'sheep', name: 'Ovelha', tip: 'Corpo de nuvem + cabecinha na ponta + patinhas' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'rocket', name: 'Foguete', tip: 'Corpo pontudo + 2 aletas laterais + fogo embaixo' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'guitar', name: 'Violão', tip: 'Corpo em formato de 8 + braço comprido em cima' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'bike', name: 'Bicicleta', tip: 'Duas rodas + quadro triangular ligando os centros' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'camera', name: 'Câmera Fotográfica', tip: 'Retângulo + lente redonda no meio + botão em cima' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'owl', name: 'Coruja', tip: 'Corpo oval + 2 olhos grandes + bico no meio' },
    { tier: 3, tierLabel: 'Fase 3 • Difícil', sketch: 'castle', name: 'Castelo', tip: 'Muralha com torres quadradas e portão arqueado' }
  ];

  function mountBackDrawTV(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var slots = buildTurnSlots(couples, 'individual');
    var tierDecks = { 1: [], 2: [], 3: [] };
    var tierCursors = { 1: 0, 2: 0, 3: 0 };
    var assigned = {}; // { 'phaseIdx:slotKey': item }

    var PHASE_NAMES = {
      1: ['Médio'],
      2: ['Fácil', 'Difícil'],
      3: ['Fácil', 'Médio', 'Difícil']
    };
    var PHASE_TIERS = {
      1: [2],
      2: [1, 3],
      3: [1, 2, 3]
    };

    var gp = loadGP(gameId) || {};
    var state = {
      phaseCount: Number(gp.phaseCount) || 3, // 3 (Fácil -> Médio -> Difícil) | 2 | 1
      phaseIdx: Number(gp.phaseIdx) || 0,
      screen: gp.screen === 'compare' ? 'compare' : 'turn', // 'turn' | 'compare'
      slotIdx: Number(gp.slotIdx) || 0,
      revealed: false,
      privateTv: Boolean(gp.privateTv),
      timerRunning: false,
      remaining: 60,
      timerId: null,
      results: gp.results || {}, // { 'phaseIdx:slotKey': true | false }
      tieBonus: gp.tieBonus || {}
    };

    function getPhaseTier(pIdx) {
      var list = PHASE_TIERS[state.phaseCount] || [1, 2, 3];
      return list[pIdx] || 1;
    }

    function getPhaseName(pIdx) {
      var names = PHASE_NAMES[state.phaseCount] || ['Fácil', 'Médio', 'Difícil'];
      return names[pIdx] || 'Fácil';
    }

    function dealAllPhases() {
      tierDecks = {
        1: shuffle(BACK_DRAW_DECK.filter(function (item) { return item.tier === 1; })),
        2: shuffle(BACK_DRAW_DECK.filter(function (item) { return item.tier === 2; })),
        3: shuffle(BACK_DRAW_DECK.filter(function (item) { return item.tier === 3; }))
      };
      tierCursors = { 1: 0, 2: 0, 3: 0 };
      assigned = {};
      for (var p = 0; p < state.phaseCount; p++) {
        var tier = getPhaseTier(p);
        var deck = tierDecks[tier];
        slots.forEach(function (s) {
          assigned[p + ':' + s.key] = deck[tierCursors[tier] % deck.length];
          tierCursors[tier] += 1;
        });
      }
    }

    dealAllPhases();

    function stopTimer() {
      if (state.timerId) clearInterval(state.timerId);
      state.timerId = null;
      state.timerRunning = false;
    }

    function turnKey(pIdx, slotKey) {
      return pIdx + ':' + slotKey;
    }

    function getNextPendingTurn() {
      for (var p = state.phaseIdx; p < state.phaseCount; p++) {
        var startSlot = p === state.phaseIdx ? state.slotIdx + 1 : 0;
        for (var i = startSlot; i < slots.length; i++) {
          if (state.results[turnKey(p, slots[i].key)] === undefined) {
            return { phaseIdx: p, slotIdx: i };
          }
        }
      }
      for (var p2 = 0; p2 < state.phaseCount; p2++) {
        for (var i2 = 0; i2 < slots.length; i2++) {
          if (state.results[turnKey(p2, slots[i2].key)] === undefined) {
            return { phaseIdx: p2, slotIdx: i2 };
          }
        }
      }
      return null;
    }

    function allPlayed() {
      for (var p = 0; p < state.phaseCount; p++) {
        for (var i = 0; i < slots.length; i++) {
          if (state.results[turnKey(p, slots[i].key)] === undefined) return false;
        }
      }
      return true;
    }

    function getCoupleHitsInPhase(coupleId, pIdx) {
      return slots.filter(function (s) {
        return s.couple.id === coupleId && state.results[turnKey(pIdx, s.key)] === true;
      }).length;
    }

    function getCoupleTotalHits(coupleId) {
      var total = 0;
      for (var p = 0; p < state.phaseCount; p++) {
        total += getCoupleHitsInPhase(coupleId, p);
      }
      return total;
    }

    function getRankedResults() {
      var list = couples.map(function (c) {
        var playedAny = false;
        for (var p = 0; p < state.phaseCount; p++) {
          if (slots.some(function (s) { return s.couple.id === c.id && state.results[turnKey(p, s.key)] !== undefined; })) {
            playedAny = true;
          }
        }
        var hits = getCoupleTotalHits(c.id);
        var bonus = state.tieBonus[c.id] || 0;
        var totalScore = hits * 100 + bonus;
        var details = [];
        for (var p2 = 0; p2 < state.phaseCount; p2++) {
          details.push('F' + (p2 + 1) + ': ' + getCoupleHitsInPhase(c.id, p2) + '/2');
        }
        return {
          couple: c,
          hits: hits,
          bonus: bonus,
          totalScore: totalScore,
          details: details,
          playedAny: playedAny,
          tieKey: String(totalScore)
        };
      }).filter(function (x) { return x.playedAny; });

      list.sort(function (a, b) { return b.totalScore - a.totalScore; });
      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      var curSlot = slots[state.slotIdx];
      var partnerSlot = slots.find(function (s) {
        return s.couple.id === curSlot.couple.id && s.key !== curSlot.key;
      }) || curSlot;
      var curKey = turnKey(state.phaseIdx, curSlot.key);
      var curItem = assigned[curKey];
      var curRes = state.results[curKey];
      var nextTurn = getNextPendingTurn();
      var doneAll = allPlayed();
      var totalPossiblePerCouple = state.phaseCount * 2;

      var phaseBarHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(' + (state.phaseCount + 1) + ',minmax(0,1fr));margin-bottom:10px;">';
      for (var p = 0; p < state.phaseCount; p++) {
        var doneInPhase = slots.filter(function (s) { return state.results[turnKey(p, s.key)] !== undefined; }).length;
        var pCls = '';
        if (state.screen === 'turn' && p === state.phaseIdx) pCls = 'current';
        else if (doneInPhase === slots.length) pCls = 'cleared';
        phaseBarHtml += (
          '<button class="cm-step-pill ' + pCls + '" type="button" data-bd-phase="' + p + '" style="cursor:pointer;">' +
            '<strong>Fase ' + (p + 1) + ' • ' + getPhaseName(p) + '</strong>' +
            doneInPhase + '/' + slots.length + ' turnos' +
          '</button>'
        );
      }
      phaseBarHtml += (
        '<button class="cm-step-pill ' + (state.screen === 'compare' ? 'current' : (doneAll ? 'cleared' : '')) + '" type="button" data-bd-compare="1" style="cursor:pointer;">' +
          '<strong>' + ic('trophy', 14) + ' Pódio</strong>' +
          (doneAll ? 'Pronto!' : 'Placar') +
        '</button>'
      );
      phaseBarHtml += '</div>';

      var stepperHtml = '<div class="cm-stepper" style="grid-template-columns:repeat(3,minmax(0,1fr));">';
      slots.forEach(function (s, idx) {
        var r = state.results[turnKey(state.phaseIdx, s.key)];
        var cls = '';
        if (state.screen === 'turn' && idx === state.slotIdx) cls = r !== undefined ? 'cleared' : 'current';
        else if (r !== undefined) cls = 'cleared';
        var label = r === true ? 'Acertou ✓' : r === false ? 'Errou ✕' : 'Aguardando';
        stepperHtml += (
          '<button class="cm-step-pill ' + cls + '" type="button" data-bd-goto="' + idx + '" style="cursor:pointer;">' +
            '<strong>' + escapeHtml(s.memberName) + '</strong>' +
            label +
          '</button>'
        );
      });
      stepperHtml += '</div>';

      var pills = couples.map(function (c) {
        var hits = getCoupleTotalHits(c.id);
        return (
          '<div class="tv-couple-pill ' + (hits > 0 ? 'has-val' : '') + '">' +
            '<div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div><br />' +
            hits + ' de ' + totalPossiblePerCouple + ' acertos' +
          '</div>'
        );
      }).join('');

      var stageHtml = '';
      if (state.screen === 'compare') {
        var ranked = getRankedResults();
        if (!ranked.length) {
          stageHtml = (
            '<div class="tv-stage-box">' +
              '<p class="game-desc">Nenhum turno registrado ainda!</p>' +
              '<button id="bd-back" class="btn btn-gold" type="button">' + ic('arrow-left', 14) + ' Voltar aos Turnos</button>' +
            '</div>'
          );
        } else {
          var winner = ranked[0];
          var tied = ranked.filter(function (x) { return x.rank === 1; });
          var hasAnyTie = false;
          for (var i = 1; i < ranked.length; i++) {
            if (ranked[i].totalScore === ranked[i - 1].totalScore) hasAnyTie = true;
          }
          var banner = tied.length > 1
            ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
            : ic('trophy', 16) + ' Campeão do Desenho: ' + escapeHtml(winner.couple.name) + '!';
          var preset = [30, 20, 10];
          var cardsHtml = ranked.map(function (item, idx) {
            var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
            return (
              '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                '<div class="podium-pts">' + item.hits + '/' + totalPossiblePerCouple + ' acertos</div>' +
                '<div class="couple-wins">' + item.details.map(escapeHtml).join(' • ') + (item.bonus ? ' (+' + item.bonus + ' desemp.)' : '') + '<br /><strong>+' + pts + ' pts</strong></div>' +
              '</div>'
            );
          }).join('');

          var tieBox = (doneAll && hasAnyTie)
            ? '<div class="bracket-tie-box"><div>' + ic('zap', 15) + ' <strong>Empate detectado!</strong> Façam 1 desenho relâmpago de desempate e marquem quem acertou:</div><div class="taboo-controls" style="margin-top:8px;">' +
                couples.map(function (c) {
                  return '<button class="btn btn-sm btn-gold" type="button" data-bd-tie="' + escapeHtml(c.id) + '">+1 Desempate: ' + escapeHtml(c.name) + '</button>';
                }).join('') +
              '</div></div>'
            : '';

          stageHtml = (
            '<div class="tv-stage-box">' +
              '<div class="emoji-answer-box" style="margin-bottom:14px;">' + banner + '</div>' +
              '<div class="podium-grid">' + cardsHtml + '</div>' +
              tieBox +
              '<div class="taboo-controls" style="margin-top:14px;">' +
                '<button id="bd-apply" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
                '<button id="bd-reset-all" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Nova Rodada</button>' +
              '</div>' +
              '<div id="bd-fb" class="tv-feedback hidden"></div>' +
            '</div>'
          );
        }
      } else if (curRes !== undefined) {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Fase ' + (state.phaseIdx + 1) + ' (' + getPhaseName(state.phaseIdx) + ') • Turno concluído',
              personName: curSlot.memberName,
              couple: curSlot.couple,
              roles: [
                { icon: 'palette', text: 'Desenha nas costas: ' + curSlot.memberName, primary: true },
                { icon: 'eye-off', text: 'Adivinha no papel: ' + partnerSlot.memberName }
              ]
            }) +
            '<div class="emoji-answer-box" style="margin-bottom:10px;">' + (curRes ? ic('check-circle', 16) + ' ACERTOU! (' + escapeHtml(curItem.name) + ')' : ic('x-circle', 16) + ' NÃO ACERTOU (' + escapeHtml(curItem.name) + ')') + '</div>' +
            '<div class="taboo-controls" style="margin-top:12px;">' +
              (nextTurn
                ? '<button id="bd-next" class="btn btn-gold" type="button" data-next-phase="' + nextTurn.phaseIdx + '" data-next-slot="' + nextTurn.slotIdx + '">' + ic('arrow-right', 15) + ' Próximo (' + (nextTurn.phaseIdx !== state.phaseIdx ? 'Fase ' + (nextTurn.phaseIdx + 1) + ' • ' : '') + escapeHtml(slots[nextTurn.slotIdx].memberName) + ')</button>'
                : '<button id="bd-go-compare" class="btn btn-gold" type="button">' + ic('trophy', 15) + ' Ver Pódio Final!</button>') +
              '<button id="bd-retry" class="btn btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Refazer turno</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: 'Fase ' + (state.phaseIdx + 1) + ' de ' + state.phaseCount + ' (' + getPhaseName(state.phaseIdx) + ') • Turno ' + (state.slotIdx + 1) + ' de ' + slots.length,
              personName: curSlot.memberName,
              couple: curSlot.couple,
              roles: [
                { icon: 'palette', text: 'Desenha nas costas: ' + curSlot.memberName, primary: true },
                { icon: 'eye-off', text: 'Adivinha no papel: ' + partnerSlot.memberName }
              ]
            }) +
            (state.revealed
              ? (state.privateTv
                  ? '<div class="taboo-card" style="max-width:560px;"><div class="taboo-word" style="font-size:1.3rem;">' + ic('eye-off', 18) + ' Modo Privado: Desenho enviado para o celular de ' + escapeHtml(curSlot.memberName) + '!</div></div>'
                  : '<div class="taboo-card" style="max-width:560px;">' +
                      '<div class="milestone-note" style="margin-bottom:6px;">' + ic('scale', 13) + ' ' + escapeHtml(curItem.tierLabel) + '</div>' +
                      (window.NatalIcons ? window.NatalIcons.sketch(curItem.sketch) : '') +
                      '<div class="taboo-word" style="margin-bottom:6px;">' + escapeHtml(curItem.name) + '</div>' +
                      '<div class="milestone-note">Dica de traço: ' + escapeHtml(curItem.tip) + '</div>' +
                    '</div>') +
                '<div class="cm-timer-text" id="bd-clock" style="margin-bottom:10px;">' + ic('timer', 18) + ' ' + state.remaining + 's</div>' +
                '<div class="taboo-controls" style="margin-bottom:12px;">' +
                  '<button id="bd-timer-btn" class="btn btn-sm" type="button">' + (state.timerRunning ? ic('pause', 14) + ' Pausar 60s' : ic('play', 14) + ' Iniciar 60s') + '</button>' +
                  '<button id="bd-swap-word" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 14) + ' Trocar Sugestão</button>' +
                '</div>' +
                '<div class="taboo-controls">' +
                  '<button id="bd-hit" class="btn btn-gold" type="button">' + ic('check', 15) + ' ACERTOU! (+1)</button>' +
                  '<button id="bd-miss" class="btn btn-red" type="button">' + ic('x-circle', 15) + ' NÃO ACERTOU (0)</button>' +
                '</div>'
              : '<div class="sintonia-question">' + ic('eye-off', 20) + ' Desenho Secreto Pronto!</div>' +
                '<p class="game-desc" style="margin-bottom:14px;">Peça para <strong>' + escapeHtml(partnerSlot.memberName) + '</strong> ficar de costas para a TV com papel e caneta na mão, e só então revele!</p>' +
                '<button id="bd-reveal" class="btn btn-gold" type="button">' + ic('eye', 16) + ' Revelar Desenho para ' + escapeHtml(curSlot.memberName) + '</button>') +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<div class="form-group"><label>Fases progressivas</label><select id="bd-phases" class="form-control">' +
              '<option value="3" ' + (state.phaseCount === 3 ? 'selected' : '') + '>3 fases (Fácil → Médio → Difícil)</option>' +
              '<option value="2" ' + (state.phaseCount === 2 ? 'selected' : '') + '>2 fases (Fácil → Difícil)</option>' +
              '<option value="1" ' + (state.phaseCount === 1 ? 'selected' : '') + '>1 fase (Médio único)</option>' +
            '</select></div>' +
            '<div class="milestone-note">Sorteio aleatório e progressivo por fase</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<label class="btn btn-sm btn-ghost" style="cursor:pointer;"><input id="bd-priv" type="checkbox" ' + (state.privateTv ? 'checked' : '') + ' /> Só no celular</label>' +
            '<button id="bd-clear" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar &amp; Sortear</button>' +
          '</div>' +
        '</div>' +
        phaseBarHtml +
        stepperHtml +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Acertos Acumulados por Casal</h4></div>' +
          '<div class="tv-couple-pills">' + pills + '</div>' +
        '</div>'
      );

      var bdPriv = document.getElementById('bd-priv');
      if (bdPriv) bdPriv.addEventListener('change', function () { state.privateTv = this.checked; render(); });

      syncGame({
        type: 'back-draw-tv',
        gameId: gameId,
        title: 'Desenho nas Costas',
        phase: state.screen,
        revealed: state.revealed && curRes === undefined,
        activeCoupleName: curSlot.couple.name,
        secretTarget: { coupleId: curSlot.couple.id, memberIdx: parseMemberIdx(curSlot.key) },
        tierLabel: curItem.tierLabel,
        sketch: curItem.sketch,
        name: curItem.name,
        tip: curItem.tip,
        roundKey: 'bd-' + curKey
      });

      document.getElementById('bd-phases').addEventListener('change', function () {
        stopTimer();
        state.phaseCount = Number(this.value) || 3;
        state.phaseIdx = 0;
        state.slotIdx = 0;
        state.screen = 'turn';
        state.revealed = false;
        state.remaining = 60;
        state.results = {};
        state.tieBonus = {};
        dealAllPhases();
        render();
      });

      document.getElementById('bd-clear').addEventListener('click', function () {
        stopTimer();
        dealAllPhases();
        state.results = {};
        state.tieBonus = {};
        state.phaseIdx = 0;
        state.slotIdx = 0;
        state.screen = 'turn';
        state.revealed = false;
        state.remaining = 60;
        render();
      });

      body.querySelectorAll('[data-bd-phase]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          stopTimer();
          state.phaseIdx = Number(this.getAttribute('data-bd-phase')) || 0;
          state.slotIdx = 0;
          state.screen = 'turn';
          state.revealed = false;
          state.remaining = 60;
          render();
        });
      });

      body.querySelectorAll('[data-bd-goto]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          stopTimer();
          state.slotIdx = Number(this.getAttribute('data-bd-goto')) || 0;
          state.screen = 'turn';
          state.revealed = false;
          state.remaining = 60;
          render();
        });
      });

      var cmpBtn = body.querySelector('[data-bd-compare]');
      if (cmpBtn) {
        cmpBtn.addEventListener('click', function () {
          stopTimer();
          state.screen = 'compare';
          render();
          if (doneAll && api.launchConfetti) api.launchConfetti();
        });
      }

      var revBtn = document.getElementById('bd-reveal');
      if (revBtn) {
        revBtn.addEventListener('click', function () {
          state.revealed = true;
          playTone(587.33, 0.12, 'triangle');
          render();
        });
      }

      var swapBtn = document.getElementById('bd-swap-word');
      if (swapBtn) {
        swapBtn.addEventListener('click', function () {
          var tier = curItem.tier || 1;
          var list = tierDecks[tier] || [];
          if (list.length) {
            assigned[curKey] = list[tierCursors[tier] % list.length];
            tierCursors[tier] += 1;
          }
          playTick();
          render();
        });
      }

      var timerBtn = document.getElementById('bd-timer-btn');
      if (timerBtn) {
        timerBtn.addEventListener('click', function () {
          if (state.timerRunning) {
            stopTimer();
            render();
          } else {
            if (state.remaining <= 0) state.remaining = 60;
            state.timerRunning = true;
            render();
            state.timerId = setInterval(function () {
              state.remaining -= 1;
              var clk = document.getElementById('bd-clock');
              if (clk) clk.textContent = state.remaining + 's';
              if (state.remaining <= 0) {
                stopTimer();
                if (api.playBeep) api.playBeep();
                render();
              }
            }, 1000);
          }
        });
      }

      var hitBtn = document.getElementById('bd-hit');
      var missBtn = document.getElementById('bd-miss');
      if (hitBtn) hitBtn.addEventListener('click', function () {
        stopTimer();
        state.results[curKey] = true;
        playSuccess();
        render();
      });
      if (missBtn) missBtn.addEventListener('click', function () {
        stopTimer();
        state.results[curKey] = false;
        playError();
        render();
      });

      var nextBtn = document.getElementById('bd-next');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          stopTimer();
          state.phaseIdx = Number(this.getAttribute('data-next-phase')) || 0;
          state.slotIdx = Number(this.getAttribute('data-next-slot')) || 0;
          state.revealed = false;
          state.remaining = 60;
          render();
        });
      }

      var goCmpBtn = document.getElementById('bd-go-compare');
      if (goCmpBtn) {
        goCmpBtn.addEventListener('click', function () {
          stopTimer();
          state.screen = 'compare';
          playFanfare();
          render();
          if (api.launchConfetti) api.launchConfetti();
        });
      }

      var retryBtn = document.getElementById('bd-retry');
      if (retryBtn) {
        retryBtn.addEventListener('click', function () {
          stopTimer();
          delete state.results[curKey];
          state.revealed = false;
          state.remaining = 60;
          render();
        });
      }

      var backBtn = document.getElementById('bd-back');
      if (backBtn) backBtn.addEventListener('click', function () { state.screen = 'turn'; render(); });

      var resetAllBtn = document.getElementById('bd-reset-all');
      if (resetAllBtn) {
        resetAllBtn.addEventListener('click', function () {
          document.getElementById('bd-clear').click();
        });
      }

      var applyBtn = document.getElementById('bd-apply');
      if (applyBtn) {
        applyBtn.addEventListener('click', function () {
          var ranked = getRankedResults();
          if (!ranked.length) return;
          applyRankedPodium(gameId, ranked);
          var fb = document.getElementById('bd-fb');
          fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }

      body.querySelectorAll('[data-bd-tie]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-bd-tie');
          state.tieBonus[cid] = (state.tieBonus[cid] || 0) + 1;
          playSuccess();
          render();
        });
      });
    }

    activeCleanup = stopTimer;
    render();
  }

  // =========================================================
  // 14. DESAFIO DOS QUIQUES (1 A 10) — HOMENS x HOMENS + MULHERES x MULHERES
  // =========================================================
  function mountQuiquesTV(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var game = api.getGameById(gameId);
    var storageKey = 'natal_v2_quiques_' + gameId;

    function loadState() {
      try {
        var raw = localStorage.getItem(storageKey);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              round: parsed.round === 'women' || parsed.round === 'podium' ? parsed.round : 'men',
              turnIdx: Number(parsed.turnIdx) || 0,
              swapped: parsed.swapped || {},
              menCards: parsed.menCards || {},
              womenCards: parsed.womenCards || {}
            };
          }
        }
      } catch (e) {}
      return loadGP(gameId) || { round: 'men', turnIdx: 0, swapped: {}, menCards: {}, womenCards: {} };
    }

    var persisted = loadState();
    var state = {
      round: persisted.round,
      turnIdx: persisted.turnIdx % couples.length,
      swapped: persisted.swapped,
      menCards: persisted.menCards,
      womenCards: persisted.womenCards,
      history: []
    };

    function saveState() {
      var snap = {
        round: state.round,
        turnIdx: state.turnIdx,
        swapped: state.swapped,
        menCards: state.menCards,
        womenCards: state.womenCards
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(snap));
      } catch (e) {}
      saveGP(gameId, snap);
    }

    function saveSnapshot() {
      state.history.push(JSON.stringify({
        round: state.round,
        turnIdx: state.turnIdx,
        menCards: state.menCards,
        womenCards: state.womenCards
      }));
      if (state.history.length > 40) state.history.shift();
    }

    function getMemberName(couple, groupIdx) {
      var members = getCoupleMembers(couple);
      if (members.length <= 1) return members[0];
      if (members.length === 2) {
        var idx = state.swapped[couple.id] ? (groupIdx === 0 ? 1 : 0) : groupIdx;
        return members[idx % members.length];
      }
      return members[groupIdx % members.length];
    }

    function countClaimed(map) {
      var c = 0;
      for (var n = 1; n <= 10; n++) {
        if (map[n]) c += 1;
      }
      return c;
    }

    function computeRanking() {
      var list = couples.map(function (c) {
        var menPts = 0;
        var womenPts = 0;
        var menList = [];
        var womenList = [];
        var highest = 0;
        for (var n = 1; n <= 10; n++) {
          if (state.menCards[n] === c.id) {
            menPts += n;
            menList.push(n);
            if (n > highest) highest = n;
          }
          if (state.womenCards[n] === c.id) {
            womenPts += n;
            womenList.push(n);
            if (n > highest) highest = n;
          }
        }
        var total = menPts + womenPts;
        var cardCount = menList.length + womenList.length;
        return {
          couple: c,
          menPts: menPts,
          womenPts: womenPts,
          menList: menList,
          womenList: womenList,
          total: total,
          score: total,
          cardCount: cardCount,
          highestCard: highest,
          tieKey: [total, cardCount, highest].join(':')
        };
      });

      list.sort(function (a, b) {
        if (b.total !== a.total) return b.total - a.total;
        if (b.cardCount !== a.cardCount) return b.cardCount - a.cardCount;
        return b.highestCard - a.highestCard;
      });

      for (var i = 0; i < list.length; i++) {
        if (i > 0 && list[i].tieKey === list[i - 1].tieKey) {
          list[i].rank = list[i - 1].rank;
        } else {
          list[i].rank = i + 1;
        }
      }
      return list;
    }

    function render() {
      var menDone = countClaimed(state.menCards);
      var womenDone = countClaimed(state.womenCards);
      var ranked = computeRanking();
      var groupIdx = state.round === 'women' ? 1 : 0;
      var activeMap = state.round === 'women' ? state.womenCards : state.menCards;
      var activeCouple = couples[state.turnIdx] || couples[0];
      var activeName = getMemberName(activeCouple, groupIdx);

      var stepperHtml = (
        '<div class="cm-stepper" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px;">' +
          '<button class="cm-step-pill ' + (state.round === 'men' ? 'current' : (menDone === 10 ? 'cleared' : '')) + '" type="button" data-qq-round="men" style="cursor:pointer;">' +
            '<strong>1. Homens × Homens</strong>' + menDone + '/10 cartões' +
          '</button>' +
          '<button class="cm-step-pill ' + (state.round === 'women' ? 'current' : (womenDone === 10 ? 'cleared' : '')) + '" type="button" data-qq-round="women" style="cursor:pointer;">' +
            '<strong>2. Mulheres × Mulheres</strong>' + womenDone + '/10 cartões' +
          '</button>' +
          '<button class="cm-step-pill ' + (state.round === 'podium' ? 'current' : (menDone === 10 && womenDone === 10 ? 'cleared' : '')) + '" type="button" data-qq-round="podium" style="cursor:pointer;">' +
            '<strong>3. Pódio (Soma Casal)</strong>' + (menDone === 10 && womenDone === 10 ? 'Pronto ✓' : 'Ranking') +
          '</button>' +
        '</div>'
      );

      var swapStrip = (
        '<div class="bracket-swap-strip">' +
          '<span><strong>Integrantes nas rodadas:</strong></span>' +
          couples.map(function (c) {
            return (
              '<button class="btn btn-sm btn-ghost" type="button" data-qq-swap="' + escapeHtml(c.id) + '" title="Inverter Homem/Mulher deste casal">' +
                coupleEmblem(c, 'sm') + ' ' + ic('male', 13) + ' ' + escapeHtml(getMemberName(c, 0)) + ' / ' + ic('female', 13) + ' ' + escapeHtml(getMemberName(c, 1)) + ' ⇄' +
              '</button>'
            );
          }).join('') +
        '</div>'
      );

      var stageHtml = '';
      var syncStatus = '';

      if (state.round === 'podium') {
        syncStatus = 'Pódio Final — Desafio dos Quiques!';
        var preset = [30, 20, 10];
        var podiumHtml = ranked.map(function (item, idx) {
          var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
          return (
            '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
              '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
              '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
              '<div class="podium-pts">' + item.total + ' pts</div>' +
              '<div class="couple-wins">H: ' + item.menPts + ' pts • M: ' + item.womenPts + ' pts (' + item.cardCount + ' cartões)<br /><strong>+' + pts + ' pts no Geral</strong></div>' +
            '</div>'
          );
        }).join('');

        var tableHtml = (
          '<div class="cb-table-wrap">' +
            '<table class="cb-standings-table">' +
              '<thead><tr>' +
                '<th>#</th>' +
                '<th>Casal</th>' +
                '<th>Homens</th>' +
                '<th>Mulheres</th>' +
                '<th>Cartões</th>' +
                '<th>Total</th>' +
              '</tr></thead>' +
              '<tbody>' +
                ranked.map(function (item) {
                  return (
                    '<tr>' +
                      '<td><strong>' + item.rank + 'º</strong></td>' +
                      '<td><span style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' ' + escapeHtml(item.couple.name) + '</span></td>' +
                      '<td>' + item.menPts + ' pts <span style="color:var(--text-muted);font-size:0.74rem;">(' + (item.menList.length ? item.menList.join(',') : '—') + ')</span></td>' +
                      '<td>' + item.womenPts + ' pts <span style="color:var(--text-muted);font-size:0.74rem;">(' + (item.womenList.length ? item.womenList.join(',') : '—') + ')</span></td>' +
                      '<td>' + item.cardCount + '</td>' +
                      '<td><strong>' + item.total + ' pts</strong></td>' +
                    '</tr>'
                  );
                }).join('') +
              '</tbody>' +
            '</table>' +
          '</div>'
        );

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="tv-round-bar-head" style="margin-bottom:10px;">' +
              '<h4>Pódio Final — Soma Homens + Mulheres</h4>' +
              '<div class="cm-round-btns">' +
                '<button id="qq-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10)</button>' +
                '<button id="qq-apply-exact" class="btn btn-sm" type="button">' + ic('plus', 14) + ' Lançar Pontos Exatos</button>' +
              '</div>' +
            '</div>' +
            tableHtml +
            '<div class="podium-grid">' + podiumHtml + '</div>' +
            '<div id="qq-fb" class="tv-feedback hidden"></div>' +
          '</div>'
        );
      } else {
        var roundTitle = state.round === 'men' ? 'Rodada 1 • Homens × Homens' : 'Rodada 2 • Mulheres × Mulheres';
        var roundDone = state.round === 'men' ? menDone : womenDone;
        syncStatus = roundTitle + ': ' + activeName + ' (' + activeCouple.name + ')';

        var cardsHtml = '';
        for (var n = 1; n <= 10; n++) {
          var ownerId = activeMap[n];
          var owner = ownerId ? couples.find(function (c) { return c.id === ownerId; }) : null;
          var ownerName = owner ? getMemberName(owner, groupIdx) : '';
          cardsHtml += (
            '<button class="qq-card-btn ' + (owner ? 'claimed' : '') + '" type="button" data-qq-card="' + n + '"' + (owner ? ' style="--couple-color:' + escapeHtml(owner.color) + '"' : '') + '>' +
              '<span class="qq-card-num">' + n + '</span>' +
              (owner
                ? '<span class="qq-card-owner">' + coupleEmblem(owner, 'sm') + ' ' + escapeHtml(ownerName) + '</span>'
                : '<span class="qq-card-pts">+' + n + ' pts</span>') +
            '</button>'
          );
        }

        var nextRoundBtn = state.round === 'men'
          ? '<button class="btn btn-sm btn-gold" type="button" data-qq-round="women">' + ic('arrow-right', 14) + ' Ir para Rodada 2: Mulheres × Mulheres</button>'
          : '<button class="btn btn-sm btn-gold" type="button" data-qq-round="podium">' + ic('trophy', 14) + ' Ver Pódio Final (Soma do Casal)</button>';

        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({
              eyebrow: roundTitle + ' • ' + roundDone + '/10 cartões pegos',
              personName: activeName,
              couple: activeCouple,
              compact: true
            }) +
            '<div class="qq-cards-grid">' + cardsHtml + '</div>' +
            '<div class="cb-stage-nav">' +
              '<div class="cm-round-btns">' +
                '<button id="qq-miss" class="btn btn-sm" type="button">' + ic('skip-forward', 14) + ' Errou / Passar a Vez</button>' +
                '<button id="qq-undo" class="btn btn-sm btn-ghost" type="button" ' + (!state.history.length ? 'disabled' : '') + '>' + ic('undo', 14) + ' Desfazer</button>' +
              '</div>' +
              nextRoundBtn +
            '</div>' +
          '</div>'
        );
      }

      var pillsHtml = ranked.map(function (item, idx) {
        var isTurn = state.round !== 'podium' && couples[state.turnIdx] && couples[state.turnIdx].id === item.couple.id;
        return (
          '<button class="tv-couple-pill ' + (isTurn ? 'has-val' : '') + '" type="button" data-qq-turn="' + couples.findIndex(function (c) { return c.id === item.couple.id; }) + '" style="cursor:pointer;text-align:center;">' +
            '<div style="display:inline-flex;align-items:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <strong>' + escapeHtml(item.couple.name) + '</strong></div><br />' +
            'H: ' + item.menPts + ' + M: ' + item.womenPts + ' = <strong>' + item.total + ' pts</strong>' +
          '</button>'
        );
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="milestone-note">Toque no cartão conquistado pelo jogador da vez (clique novamente para liberar).</div>' +
          '<button id="qq-reset" class="btn btn-sm btn-ghost" type="button">' + ic('trash', 14) + ' Zerar Tudo</button>' +
        '</div>' +
        swapStrip +
        stepperHtml +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Soma do Casal (clique no casal para passar a vez)</h4></div>' +
          '<div class="tv-couple-pills">' + pillsHtml + '</div>' +
        '</div>'
      );

      body.querySelectorAll('[data-qq-swap]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-qq-swap');
          state.swapped[cid] = !state.swapped[cid];
          saveState();
          render();
        });
      });

      body.querySelectorAll('[data-qq-round]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.round = this.getAttribute('data-qq-round');
          state.turnIdx = 0;
          saveState();
          if (state.round === 'podium') {
            playFanfare();
            if (api.launchConfetti) api.launchConfetti();
          }
          render();
        });
      });

      body.querySelectorAll('[data-qq-turn]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.turnIdx = Number(this.getAttribute('data-qq-turn')) || 0;
          saveState();
          render();
        });
      });

      body.querySelectorAll('[data-qq-card]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var n = Number(this.getAttribute('data-qq-card'));
          var map = state.round === 'women' ? state.womenCards : state.menCards;
          saveSnapshot();
          if (map[n]) {
            delete map[n];
            playTick();
          } else {
            var curC = couples[state.turnIdx] || couples[0];
            map[n] = curC.id;
            state.turnIdx = (state.turnIdx + 1) % couples.length;
            if (countClaimed(map) === 10) {
              playFanfare();
              if (api.launchConfetti) api.launchConfetti();
            } else {
              playSuccess();
            }
          }
          saveState();
          render();
        });
      });

      var missBtn = document.getElementById('qq-miss');
      if (missBtn) {
        missBtn.addEventListener('click', function () {
          saveSnapshot();
          state.turnIdx = (state.turnIdx + 1) % couples.length;
          playTick();
          saveState();
          render();
        });
      }

      var undoBtn = document.getElementById('qq-undo');
      if (undoBtn) {
        undoBtn.addEventListener('click', function () {
          if (!state.history.length) return;
          var snap = JSON.parse(state.history.pop());
          state.round = snap.round;
          state.turnIdx = snap.turnIdx;
          state.menCards = snap.menCards;
          state.womenCards = snap.womenCards;
          saveState();
          render();
        });
      }

      document.getElementById('qq-reset').addEventListener('click', function () {
        state.round = 'men';
        state.turnIdx = 0;
        state.menCards = {};
        state.womenCards = {};
        state.history = [];
        saveState();
        render();
      });

      var applyPodBtn = document.getElementById('qq-apply-podium');
      if (applyPodBtn) {
        applyPodBtn.addEventListener('click', function () {
          applyRankedPodium(gameId, computeRanking());
          var fb = document.getElementById('qq-fb');
          fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }

      var applyExactBtn = document.getElementById('qq-apply-exact');
      if (applyExactBtn) {
        applyExactBtn.addEventListener('click', function () {
          var map = {};
          computeRanking().forEach(function (item) { map[item.couple.id] = item.total; });
          api.applyGameScores(gameId, map, true);
          var fb = document.getElementById('qq-fb');
          fb.textContent = 'Pontos exatos (Homens + Mulheres) lançados no Placar Geral!';
          fb.classList.remove('hidden');
        });
      }

      syncGame({
        type: 'spectator',
        gameId: gameId,
        title: game ? game.title : 'Desafio dos Quiques (1 a 10)',
        activePersonName: syncStatus
      });
    }

    activeCleanup = null;
    render();
  }

  // ---------- Dispatcher ----------
  function open(type, gameId) {
    cleanup();
    var api = getAPI();
    if (!api) return;
    var game = api.getGameById(gameId);
    var titleEl = document.getElementById('tv-stage-title');
    var subEl = document.getElementById('tv-stage-subtitle');
    var bodyEl = document.getElementById('tv-stage-body');

    titleEl.textContent = game ? game.title : 'Jogo na TV';
    subEl.textContent = game && game.scoringNote ? game.scoringNote : 'Modo interativo para TV';

    syncGame({
      type: type || 'spectator',
      gameId: gameId,
      title: game ? game.title : 'Prova na TV'
    });

    if (type === 'ten-seconds') mountTenSeconds(bodyEl, gameId);
    else if (type === 'taboo-tv') mountTaboo(bodyEl, gameId);
    else if (type === 'emoji-quiz') mountEmojiQuiz(bodyEl, gameId);
    else if (type === 'genius-tv') mountGenius(bodyEl, gameId);
    else if (type === 'jeopardy-natal') mountJeopardy(bodyEl, gameId);
    else if (type === 'wheel-tv') mountWheel(bodyEl, gameId);
    else if (type === 'sintonia-tv') mountSintoniaTV(bodyEl, gameId);
    else if (type === 'race-timer-tv') mountRaceTimer(bodyEl, gameId);
    else if (type === 'uno-race-tv') mountUnoRace(bodyEl, gameId);
    else if (type === 'bracket-tv') mountBracketMatches(bodyEl, gameId);
    else if (type === 'couple-bracket-tv') {
      if (window.UnoTTTGame) activeCleanup = window.UnoTTTGame.mount(bodyEl, gameId);
      else mountCoupleBracket(bodyEl, gameId);
    }
    else if (type === 'quiques-tv') mountQuiquesTV(bodyEl, gameId);
    else if (type === 'mimica-tv') mountMimicaTV(bodyEl, gameId);
    else if (type === 'attempts-tv') mountAttemptsGame(bodyEl, gameId);
    else if (type === 'back-draw-tv') mountBackDrawTV(bodyEl, gameId);
    else if (type === 'buzzer-tv' && window.PartyGames) activeCleanup = window.PartyGames.mountBuzzer(bodyEl, gameId);
    else if (type === 'stop-tv' && window.PartyGames) activeCleanup = window.PartyGames.mountStop(bodyEl, gameId);
    else if (type === 'impostor-tv' && window.PartyGames) activeCleanup = window.PartyGames.mountImpostor(bodyEl, gameId);
    else if (type === 'bomb-tv' && window.ArcadeGames1) activeCleanup = window.ArcadeGames1.mountBomb(bodyEl, gameId);
    else if (type === 'two-truths-tv' && window.ArcadeGames1) activeCleanup = window.ArcadeGames1.mountTwoTruths(bodyEl, gameId);
    else if (type === 'bluff-dict-tv' && window.ArcadeGames1) activeCleanup = window.ArcadeGames1.mountBluffDict(bodyEl, gameId);
    else if (type === 'gartic-tv' && window.ArcadeGames1) activeCleanup = window.ArcadeGames1.mountGartic(bodyEl, gameId);
    else if (type === 'auction-tv' && window.ArcadeGames2) activeCleanup = window.ArcadeGames2.mountAuction(bodyEl, gameId);
    else if (type === 'lyrics-tv' && window.ArcadeGames2) activeCleanup = window.ArcadeGames2.mountLyrics(bodyEl, gameId);
    else if (type === 'termo-tv' && window.ArcadeGames2) activeCleanup = window.ArcadeGames2.mountTermo(bodyEl, gameId);
    else if (type === 'oscar-tv' && window.ArcadeGames2) activeCleanup = window.ArcadeGames2.mountOscar(bodyEl, gameId);

    api.openModal('modal-tv-stage');
  }

  window.TVGames = {
    open: open,
    cleanup: cleanup
  };
})();
