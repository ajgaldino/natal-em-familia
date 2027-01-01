(function () {
  'use strict';

  var COLOR_META = {
    red: { label: 'Vermelho', hex: '#ef4444' },
    green: { label: 'Verde', hex: '#22c55e' },
    white: { label: 'Branco', hex: '#f8fafc' },
    gold: { label: 'Dourado', hex: '#facc15' }
  };

  var STAGES = [
    { level: 1, name: 'Clássico 3 Cores', rows: 3, colors: ['red', 'green', 'white'], memorizeSec: 5 },
    { level: 2, name: '4 Cores Rápido', rows: 3, colors: ['red', 'green', 'white', 'gold'], memorizeSec: 4 },
    { level: 3, name: 'Grande Pirâmide', rows: 4, colors: ['red', 'green', 'white', 'gold'], memorizeSec: 6 }
  ];

  var cm = {
    activeGameId: 'memoria-copos-digital',
    phase: 'idle', // idle | memorize | build | turn-result | podium | tv
    stageIdx: 0,
    tvStageIdx: 0,
    tvVisible: true,
    selectedColor: 'red',
    target: [],
    guess: [],
    intervalId: null,
    phaseEndsAt: 0,
    buildStartedAt: 0,
    lastResult: null,
    usedSignaturesByStage: { 0: [], 1: [], 2: [] },
    results: {} // { coupleId: [null, null, null] }
  };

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

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAPI() {
    return window.NatalPanelAPI;
  }

  function currentStage() {
    return STAGES[cm.stageIdx] || STAGES[0];
  }

  function stopTimers() {
    if (cm.intervalId) {
      clearInterval(cm.intervalId);
      cm.intervalId = null;
    }
  }

  function resetRoundData() {
    stopTimers();
    cm.phase = 'idle';
    cm.stageIdx = 0;
    cm.usedSignaturesByStage = { 0: [], 1: [], 2: [] };
    cm.results = {};
    var api = getAPI();
    if (api) {
      api.getCouples().forEach(function (c) {
        cm.results[c.id] = [null, null, null];
      });
    }
  }

  function ensureCouplesInResults() {
    var api = getAPI();
    if (!api) return;
    api.getCouples().forEach(function (c) {
      if (!Array.isArray(cm.results[c.id]) || cm.results[c.id].length !== STAGES.length) {
        cm.results[c.id] = [null, null, null];
      }
    });
  }

  function generatePyramid(rows, colors) {
    var total = (rows * (rows + 1)) / 2;
    var pool = [];
    for (var i = 0; i < total; i++) {
      pool.push(colors[i % colors.length]);
    }
    for (var j = pool.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var tmp = pool[j];
      pool[j] = pool[k];
      pool[k] = tmp;
    }
    var pyramid = [];
    var idx = 0;
    for (var r = 1; r <= rows; r++) {
      var row = [];
      for (var c = 0; c < r; c++) {
        row.push(pool[idx++]);
      }
      pyramid.push(row);
    }
    return pyramid;
  }

  function generateUniquePyramid(stageIdx) {
    var st = STAGES[stageIdx] || STAGES[0];
    var used = cm.usedSignaturesByStage[stageIdx] || [];
    var candidate = generatePyramid(st.rows, st.colors);
    var sig = JSON.stringify(candidate);
    var attempts = 0;
    while (used.indexOf(sig) !== -1 && attempts < 25) {
      candidate = generatePyramid(st.rows, st.colors);
      sig = JSON.stringify(candidate);
      attempts += 1;
    }
    used.push(sig);
    cm.usedSignaturesByStage[stageIdx] = used;
    return candidate;
  }

  function createEmptyPyramid(rows) {
    var pyramid = [];
    for (var r = 1; r <= rows; r++) {
      var row = [];
      for (var c = 0; c < r; c++) {
        row.push(null);
      }
      pyramid.push(row);
    }
    return pyramid;
  }

  function isGuessComplete() {
    for (var r = 0; r < cm.guess.length; r++) {
      for (var c = 0; c < cm.guess[r].length; c++) {
        if (!cm.guess[r][c]) return false;
      }
    }
    return true;
  }

  function syncCoupleSelect() {
    var api = getAPI();
    if (!api) return;
    var couples = api.getCouples();
    var select = document.getElementById('cm-couple-select');
    var currentVal = select.value;
    select.innerHTML = couples.map(function (c) {
      return '<option value="' + escapeHtml(c.id) + '">' + escapeHtml(c.emoji + ' ' + c.name) + '</option>';
    }).join('');
    if (currentVal && couples.some(function (c) { return c.id === currentVal; })) {
      select.value = currentVal;
    }
  }

  function getTurnQueue() {
    var api = getAPI();
    if (!api) return [];
    var couples = api.getCouples();
    var queue = [];
    for (var s = 0; s < STAGES.length; s++) {
      for (var c = 0; c < couples.length; c++) {
        queue.push({ stageIdx: s, couple: couples[c] });
      }
    }
    return queue;
  }

  function getNextPendingTurn() {
    var queue = getTurnQueue();
    var curCoupleId = document.getElementById('cm-couple-select').value;
    var curPos = 0;
    for (var i = 0; i < queue.length; i++) {
      if (queue[i].stageIdx === cm.stageIdx && queue[i].couple.id === curCoupleId) {
        curPos = i;
        break;
      }
    }
    for (var j = 1; j <= queue.length; j++) {
      var item = queue[(curPos + j) % queue.length];
      var arr = cm.results[item.couple.id] || [];
      if (!arr[item.stageIdx]) return item;
    }
    return null;
  }

  function allTurnsDone() {
    var queue = getTurnQueue();
    if (!queue.length) return false;
    return queue.every(function (item) {
      var arr = cm.results[item.couple.id] || [];
      return Boolean(arr[item.stageIdx]);
    });
  }

  function getRankedResults() {
    var api = getAPI();
    if (!api) return [];
    var couples = api.getCouples();
    var list = couples.map(function (c) {
      var arr = cm.results[c.id] || [null, null, null];
      var totalCorrect = 0;
      var totalPossible = 0;
      var totalTime = 0;
      var playedAny = false;
      arr.forEach(function (r) {
        if (r) {
          playedAny = true;
          totalCorrect += r.correct;
          totalPossible += r.total;
          totalTime += r.elapsedSec;
        }
      });
      return {
        couple: c,
        arr: arr,
        totalCorrect: totalCorrect,
        totalPossible: totalPossible,
        totalTime: totalTime,
        playedAny: playedAny,
        tieKey: totalCorrect + '-' + totalTime.toFixed(1)
      };
    }).filter(function (x) { return x.playedAny; });

    list.sort(function (a, b) {
      if (b.totalCorrect !== a.totalCorrect) return b.totalCorrect - a.totalCorrect;
      return a.totalTime - b.totalTime;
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

  function renderStepper() {
    var stepper = document.getElementById('cm-stepper');
    if (!stepper) return;

    stepper.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';

    if (cm.phase === 'tv') {
      stepper.innerHTML = STAGES.map(function (st, idx) {
        var active = idx === cm.tvStageIdx ? 'current' : '';
        var cupsCount = (st.rows * (st.rows + 1)) / 2;
        return (
          '<button class="cm-step-pill ' + active + '" type="button" data-cm-tv-stage="' + idx + '" style="cursor:pointer;">' +
            '<strong>Fase ' + st.level + '</strong>' +
            cupsCount + ' copos • ' + st.colors.length + ' cores' +
          '</button>'
        );
      }).join('') + '<div class="cm-step-pill"><strong>' + ic('tv', 14) + ' Telão</strong>Copos físicos</div>';
      return;
    }

    var api = getAPI();
    var couples = api ? api.getCouples() : [];
    var doneAll = allTurnsDone();

    stepper.innerHTML = STAGES.map(function (st, idx) {
      var completedInStage = couples.filter(function (c) {
        return cm.results[c.id] && cm.results[c.id][idx];
      }).length;
      var cls = '';
      if (cm.phase !== 'podium' && idx === cm.stageIdx) cls = 'current';
      if (completedInStage === couples.length && couples.length > 0) cls = 'cleared';
      var cupsCount = (st.rows * (st.rows + 1)) / 2;
      return (
        '<button class="cm-step-pill ' + cls + '" type="button" data-cm-pick-stage="' + idx + '" style="cursor:pointer;">' +
          '<strong>Fase ' + st.level + ' (' + completedInStage + '/' + couples.length + ')</strong>' +
          cupsCount + ' copos • ' + st.colors.length + ' cores' +
        '</button>'
      );
    }).join('') + (
      '<button class="cm-step-pill ' + (cm.phase === 'podium' ? 'current' : (doneAll ? 'cleared' : '')) + '" type="button" data-cm-go-podium="1" style="cursor:pointer;">' +
        '<strong>' + ic('trophy', 14) + ' Pódio</strong>' +
        (doneAll ? 'Ver Ranking!' : 'Placar Geral') +
      '</button>'
    );
  }

  function renderPyramidHtml(pyramid, options) {
    options = options || {};
    var interactive = Boolean(options.interactive);
    var compareTarget = options.compareTarget || null;

    var rowsHtml = pyramid.map(function (row, rIdx) {
      var colsHtml = row.map(function (color, cIdx) {
        var cls = color ? 'cup-' + color : 'cup-empty';
        var badge = '';
        if (compareTarget) {
          var expected = compareTarget[rIdx] && compareTarget[rIdx][cIdx];
          if (color && color === expected) {
            badge = '<span class="cup-badge-ok">✓</span>';
          } else {
            badge = '<span class="cup-badge-err">✕</span>';
          }
        }
        var label = color ? '' : '+';
        if (interactive) {
          return (
            '<button class="cup-slot is-interactive ' + cls + '" type="button" data-cm-slot="' + rIdx + '-' + cIdx + '" aria-label="Copo linha ' + (rIdx + 1) + ' posição ' + (cIdx + 1) + '">' +
              '<span class="cup-body">' + label + '</span>' +
              badge +
            '</button>'
          );
        }
        return (
          '<div class="cup-slot ' + cls + '">' +
            '<span class="cup-body">' + label + '</span>' +
            badge +
          '</div>'
        );
      }).join('');
      return '<div class="cm-row">' + colsHtml + '</div>';
    }).join('');

    return '<div class="cm-pyramid">' + rowsHtml + '</div>';
  }

  function renderPalette() {
    var paletteEl = document.getElementById('cm-palette');
    if (cm.phase !== 'build') {
      paletteEl.classList.add('hidden');
      return;
    }
    paletteEl.classList.remove('hidden');
    var colors = currentStage().colors;
    if (colors.indexOf(cm.selectedColor) === -1) {
      cm.selectedColor = colors[0];
    }
    var html = '<span class="cm-palette-hint">Cor selecionada:</span>';
    html += colors.map(function (col) {
      var meta = COLOR_META[col];
      var active = cm.selectedColor === col ? 'active' : '';
      return (
        '<button class="cm-swatch ' + active + '" type="button" data-cm-color="' + col + '">' +
          '<span class="cm-swatch-dot" style="background:' + meta.hex + '"></span>' +
          meta.label +
        '</button>'
      );
    }).join('');
    paletteEl.innerHTML = html;
  }

  function renderRoundBoard() {
    var api = getAPI();
    if (!api) return;
    ensureCouplesInResults();
    if (api.saveGameProgress && cm.activeGameId) {
      api.saveGameProgress(cm.activeGameId, { results: cm.results });
    }
    var couples = api.getCouples();
    var boardEl = document.getElementById('cm-round-board');
    boardEl.innerHTML = couples.map(function (c) {
      var arr = cm.results[c.id] || [null, null, null];
      var sum = 0;
      var timeSum = 0;
      var parts = arr.map(function (r, idx) {
        if (r) {
          sum += r.correct;
          timeSum += r.elapsedSec;
          return 'F' + (idx + 1) + ': ' + r.correct + '/' + r.total;
        }
        return 'F' + (idx + 1) + ': —';
      }).join(' • ');
      var playedCount = arr.filter(Boolean).length;
      return (
        '<div class="cm-round-card ' + (playedCount === STAGES.length ? 'has-result' : '') + '">' +
          '<div class="cm-round-name" style="display:flex;align-items:center;gap:6px;">' + coupleEmblem(c, 'sm') + ' <span>' + escapeHtml(c.name) + ' (' + sum + ' pts • ' + timeSum.toFixed(1) + 's)</span></div>' +
          '<div class="cm-round-stat">' + parts + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderStage() {
    ensureCouplesInResults();
    var arena = document.getElementById('cm-arena');
    var banner = document.getElementById('cm-turn-banner');
    var actions = document.getElementById('cm-stage-actions');
    var phaseLabel = document.getElementById('cm-phase-label');
    var progressFill = document.getElementById('cm-progress-fill');
    var stage = currentStage();
    var coupleId = document.getElementById('cm-couple-select').value;
    var api = getAPI();
    var couple = api ? api.getCouples().find(function (c) { return c.id === coupleId; }) : null;
    var coupleName = couple ? couple.name : 'Casal';
    var coupleLabel = coupleName;

    if (banner) {
      if (cm.phase === 'podium') {
        banner.innerHTML = '';
      } else {
        banner.innerHTML = (
          '<div class="turn-spotlight compact">' +
            '<div class="turn-spotlight-eyebrow">Fase ' + stage.level + ' de 3 (' + escapeHtml(stage.name) + ') • Vez do Casal</div>' +
            '<div class="turn-spotlight-main">' +
              coupleEmblem(couple || { emoji: 'star' }, 'lg') +
              '<span class="turn-spotlight-person">' + escapeHtml(coupleName) + '</span>' +
            '</div>' +
            '<div class="turn-spotlight-couple">' + ic('cup', 14) + ' Memória dos Copos</div>' +
          '</div>'
        );
      }
    }

    renderStepper();

    if (cm.phase === 'idle') {
      phaseLabel.textContent = 'Fase ' + stage.level + '/3 (' + stage.name + ') • Vez de: ' + coupleLabel;
      document.getElementById('cm-timer-text').textContent = stage.memorizeSec + '.0s';
      progressFill.style.width = '0%';
      arena.innerHTML = (
        renderPyramidHtml(createEmptyPyramid(stage.rows), { interactive: false }) +
        '<p class="milestone-note" style="text-align:center;">' + ic('eye-off', 14) + ' <strong>Copos ocultos!</strong> Posicione o casal <strong>' + escapeHtml(coupleName) + '</strong> e clique no botão abaixo para revelar a sequência e iniciar o tempo da Fase ' + stage.level + '.</p>'
      );
      actions.innerHTML = '<button class="btn btn-gold" type="button" data-cm-action="start-turn" style="font-size:1.05rem;padding:12px 24px;">' + ic('eye', 16) + ' Revelar Copos e Iniciar Fase ' + stage.level + '</button>';
    } else if (cm.phase === 'memorize') {
      phaseLabel.textContent = 'FASE ' + stage.level + '/3 • ' + coupleLabel + ' — MEMORIZE!';
      arena.innerHTML = renderPyramidHtml(cm.target, { interactive: false });
      actions.innerHTML = '<button class="btn btn-sm" type="button" data-cm-action="skip-memorize">' + ic('skip-forward', 14) + ' Já memorizei (Começar agora)</button>';
    } else if (cm.phase === 'build') {
      var ready = isGuessComplete();
      phaseLabel.textContent = 'FASE ' + stage.level + '/3 • ' + coupleLabel + ' — RECONSTRUA!';
      progressFill.style.width = '100%';
      arena.innerHTML = renderPyramidHtml(cm.guess, { interactive: true });
      actions.innerHTML = (
        '<button class="btn btn-ghost" type="button" data-cm-action="clear-guess">' + ic('eraser', 14) + ' Limpar</button>' +
        '<button class="btn ' + (ready ? 'btn-gold' : '') + '" type="button" data-cm-action="submit-guess">' + ic('check', 14) + ' Conferir Pilha!</button>'
      );
    } else if (cm.phase === 'turn-result') {
      var res = cm.lastResult;
      var nextTurn = getNextPendingTurn();
      phaseLabel.textContent = 'Fase ' + stage.level + '/3 concluída por ' + coupleLabel + '!';
      progressFill.style.width = '100%';
      document.getElementById('cm-timer-text').textContent = res ? res.elapsedSec.toFixed(1) + 's' : '0.0s';

      arena.innerHTML = (
        '<div class="cm-result-summary">' +
          (res ? res.correct + ' de ' + res.total + ' copos certos em ' + res.elapsedSec.toFixed(1) + 's!' : '') +
        '</div>' +
        '<div class="cm-compare-grid">' +
          '<div class="cm-compare-col"><div class="cm-compare-title">Modelo Original</div>' + renderPyramidHtml(cm.target) + '</div>' +
          '<div class="cm-compare-col"><div class="cm-compare-title">Montagem de ' + escapeHtml(coupleLabel) + '</div>' + renderPyramidHtml(cm.guess, { compareTarget: cm.target }) + '</div>' +
        '</div>'
      );

      actions.innerHTML = (
        (nextTurn
          ? '<button class="btn btn-gold" type="button" data-cm-action="next-turn" data-next-stage="' + nextTurn.stageIdx + '" data-next-couple="' + escapeHtml(nextTurn.couple.id) + '">' + ic('arrow-right', 15) + ' Próximo Turno (Fase ' + (nextTurn.stageIdx + 1) + ' • ' + escapeHtml(nextTurn.couple.name) + ')</button>'
          : '<button class="btn btn-gold" type="button" data-cm-action="go-podium">' + ic('trophy', 15) + ' Ver Ranking &amp; Pódio Final!</button>') +
        ' <button class="btn btn-ghost" type="button" data-cm-action="retry-turn">' + ic('rotate-ccw', 14) + ' Refazer esta fase</button>'
      );
    } else if (cm.phase === 'podium') {
      var ranked = getRankedResults();
      phaseLabel.textContent = 'Ranking Final das 3 Fases!';
      document.getElementById('cm-timer-text').textContent = 'Concluído';
      progressFill.style.width = '100%';

      if (!ranked.length) {
        arena.innerHTML = '<p class="game-desc">Nenhum casal jogou ainda!</p>';
        actions.innerHTML = '<button class="btn btn-gold" type="button" data-cm-action="back-to-play">' + ic('arrow-left', 14) + ' Voltar ao Jogo</button>';
      } else {
        var winner = ranked[0];
        var tied = ranked.filter(function (x) { return x.rank === 1; });
        var bannerText = tied.length > 1
          ? ic('scale', 16) + ' Empate no Topo: ' + tied.map(function (t) { return escapeHtml(t.couple.name); }).join(' &amp; ')
          : ic('trophy', 16) + ' Grande Campeão: ' + escapeHtml(winner.couple.name) + '!';
        var preset = [30, 20, 10];
        var cardsHtml = ranked.map(function (item, idx) {
          var pts = idx > 0 && item.tieKey === ranked[idx - 1].tieKey ? (preset[idx - 1] || 0) : (preset[idx] || 0);
          var det = item.arr.map(function (r, i) {
            return 'F' + (i + 1) + ': ' + (r ? r.correct + '/' + r.total : '—');
          }).join(' • ');
          return (
            '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
              '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
              '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
              '<div class="podium-pts">' + item.totalCorrect + '/' + item.totalPossible + ' copos</div>' +
              '<div class="couple-wins">' + det + '<br />Tempo: ' + item.totalTime.toFixed(1) + 's • <strong>+' + pts + ' pts</strong></div>' +
            '</div>'
          );
        }).join('');

        arena.innerHTML = (
          '<div class="emoji-answer-box">' + bannerText + '</div>' +
          '<div class="podium-grid" style="width:100%;">' + cardsHtml + '</div>'
        );
        actions.innerHTML = '<button class="btn btn-ghost" type="button" data-cm-action="back-to-play">' + ic('arrow-left', 14) + ' Voltar às Fases</button>';
      }
    } else if (cm.phase === 'tv') {
      var tvStage = STAGES[cm.tvStageIdx] || STAGES[0];
      phaseLabel.textContent = cm.tvVisible
        ? 'MODO TELÃO (Fase ' + tvStage.level + '): Mostrando modelo para copos físicos!'
        : 'MODO TELÃO: Modelo escondido! Montem na mesa!';
      document.getElementById('cm-timer-text').textContent = cm.tvVisible ? 'Visível' : 'Oculto';
      progressFill.style.width = cm.tvVisible ? '100%' : '0%';
      arena.innerHTML = cm.tvVisible
        ? renderPyramidHtml(cm.target)
        : '<div class="empty-state" style="width:100%;">' + ic('eye-off', 16) + ' Pilha escondida! Reconstruam com os copos na mesa e depois revelem.</div>';
      actions.innerHTML = (
        '<button class="btn btn-gold" type="button" data-cm-action="tv-toggle">' + (cm.tvVisible ? ic('eye-off', 15) + ' Esconder Modelo' : ic('eye', 15) + ' Revelar Modelo') + '</button>' +
        '<button class="btn" type="button" data-cm-action="tv-new">' + ic('shuffle', 15) + ' Gerar Outra Pilha</button>'
      );
    }

    renderPalette();
    renderRoundBoard();

    if (window.NatalSyncHost) {
      window.NatalSyncHost.setActiveGame({
        type: 'cup-memory',
        gameId: cm.activeGameId,
        phase: cm.phase,
        stageLevel: stage.level,
        stageName: stage.name,
        rows: stage.rows,
        colors: stage.colors,
        coupleId: coupleId,
        coupleName: coupleName,
        guess: cm.phase === 'build' ? cm.guess : null,
        roundKey: 'cm-' + cm.stageIdx + '-' + coupleId
      });
    }
  }

  function startCurrentTurn() {
    stopTimers();
    ensureCouplesInResults();
    var stage = currentStage();
    cm.target = generateUniquePyramid(cm.stageIdx);
    cm.guess = createEmptyPyramid(stage.rows);
    cm.selectedColor = stage.colors[0];
    cm.phase = 'memorize';
    cm.phaseEndsAt = Date.now() + stage.memorizeSec * 1000;
    document.getElementById('cm-apply-feedback').classList.add('hidden');
    renderStage();

    cm.intervalId = setInterval(function () {
      var leftMs = cm.phaseEndsAt - Date.now();
      if (leftMs <= 0) {
        beginBuildPhase();
        return;
      }
      var leftSec = leftMs / 1000;
      var pct = Math.max(0, Math.min(100, (leftMs / (stage.memorizeSec * 1000)) * 100));
      document.getElementById('cm-timer-text').textContent = leftSec.toFixed(1) + 's';
      document.getElementById('cm-progress-fill').style.width = pct + '%';
    }, 80);
  }

  function beginBuildPhase() {
    stopTimers();
    var api = getAPI();
    if (api && api.playBeep) api.playBeep();
    cm.phase = 'build';
    cm.buildStartedAt = Date.now();
    renderStage();

    cm.intervalId = setInterval(function () {
      var elapsed = (Date.now() - cm.buildStartedAt) / 1000;
      document.getElementById('cm-timer-text').textContent = elapsed.toFixed(1) + 's';
    }, 100);
  }

  function submitGuess() {
    stopTimers();
    ensureCouplesInResults();
    var elapsedSec = Math.max(0.1, (Date.now() - cm.buildStartedAt) / 1000);

    var total = 0;
    var correct = 0;
    for (var r = 0; r < cm.target.length; r++) {
      for (var c = 0; c < cm.target[r].length; c++) {
        total += 1;
        if (cm.guess[r] && cm.guess[r][c] === cm.target[r][c]) {
          correct += 1;
        }
      }
    }

    var coupleId = document.getElementById('cm-couple-select').value;
    var res = { correct: correct, total: total, elapsedSec: elapsedSec };
    cm.results[coupleId][cm.stageIdx] = res;
    cm.lastResult = res;
    cm.phase = 'turn-result';
    renderStage();

    var api = getAPI();
    if (correct === total && api && api.launchConfetti) {
      api.launchConfetti();
    }
  }

  function startTvMode() {
    stopTimers();
    var st = STAGES[cm.tvStageIdx] || STAGES[0];
    cm.target = generatePyramid(st.rows, st.colors);
    cm.tvVisible = false;
    cm.phase = 'tv';
    renderStage();
  }

  function applyPodiumToMainScoreboard() {
    var api = getAPI();
    if (!api) return;
    var ranked = getRankedResults();
    if (!ranked.length) {
      alert('Jogue pelo menos 1 turno antes de aplicar pontos no placar.');
      return;
    }

    var game = api.getGameById(cm.activeGameId);
    var preset = (game && Array.isArray(game.pointsPreset) && game.pointsPreset.length === 3)
      ? game.pointsPreset
      : [30, 20, 10];

    var scoreMap = {};
    api.getCouples().forEach(function (c) { scoreMap[c.id] = 0; });

    for (var i = 0; i < ranked.length; i++) {
      if (i > 0 && ranked[i].tieKey === ranked[i - 1].tieKey) {
        scoreMap[ranked[i].couple.id] = scoreMap[ranked[i - 1].couple.id];
      } else {
        scoreMap[ranked[i].couple.id] = preset[i] || 0;
      }
    }

    api.applyGameScores(cm.activeGameId, scoreMap, true);
    var fb = document.getElementById('cm-apply-feedback');
    fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral e prova marcada como concluída!';
    fb.classList.remove('hidden');
  }

  function bindEvents() {
    document.getElementById('cm-btn-start').addEventListener('click', startCurrentTurn);
    document.getElementById('cm-btn-tv-mode').addEventListener('click', startTvMode);

    document.getElementById('cm-couple-select').addEventListener('change', function () {
      if (cm.phase === 'idle' || cm.phase === 'turn-result') {
        cm.phase = 'idle';
        renderStage();
      }
    });

    document.getElementById('cm-stepper').addEventListener('click', function (e) {
      var tvBtn = e.target.closest('[data-cm-tv-stage]');
      if (tvBtn && cm.phase === 'tv') {
        cm.tvStageIdx = Number(tvBtn.getAttribute('data-cm-tv-stage')) || 0;
        startTvMode();
        return;
      }
      var stageBtn = e.target.closest('[data-cm-pick-stage]');
      if (stageBtn && cm.phase !== 'memorize' && cm.phase !== 'build') {
        cm.stageIdx = Number(stageBtn.getAttribute('data-cm-pick-stage')) || 0;
        cm.phase = 'idle';
        renderStage();
        return;
      }
      var podBtn = e.target.closest('[data-cm-go-podium]');
      if (podBtn && cm.phase !== 'memorize' && cm.phase !== 'build') {
        cm.phase = 'podium';
        renderStage();
      }
    });

    document.getElementById('cm-palette').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cm-color]');
      if (!btn) return;
      cm.selectedColor = btn.getAttribute('data-cm-color');
      renderPalette();
    });

    document.getElementById('cm-arena').addEventListener('click', function (e) {
      var slot = e.target.closest('[data-cm-slot]');
      if (!slot || cm.phase !== 'build') return;
      var parts = slot.getAttribute('data-cm-slot').split('-');
      var r = Number(parts[0]);
      var c = Number(parts[1]);
      var colors = currentStage().colors;
      var current = cm.guess[r][c];
      if (current === cm.selectedColor) {
        var nextIdx = (colors.indexOf(current) + 1) % colors.length;
        cm.guess[r][c] = colors[nextIdx];
      } else {
        cm.guess[r][c] = cm.selectedColor;
      }
      renderStage();
    });

    document.getElementById('cm-stage-actions').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cm-action]');
      if (!btn) return;
      var action = btn.getAttribute('data-cm-action');
      if (action === 'start-turn') {
        startCurrentTurn();
      } else if (action === 'skip-memorize') {
        beginBuildPhase();
      } else if (action === 'clear-guess') {
        cm.guess = createEmptyPyramid(currentStage().rows);
        renderStage();
      } else if (action === 'submit-guess') {
        submitGuess();
      } else if (action === 'next-turn') {
        cm.stageIdx = Number(btn.getAttribute('data-next-stage')) || 0;
        document.getElementById('cm-couple-select').value = btn.getAttribute('data-next-couple');
        cm.phase = 'idle';
        renderStage();
      } else if (action === 'retry-turn') {
        var cid = document.getElementById('cm-couple-select').value;
        if (cm.results[cid]) cm.results[cid][cm.stageIdx] = null;
        cm.phase = 'idle';
        renderStage();
      } else if (action === 'go-podium') {
        cm.phase = 'podium';
        renderStage();
        var api = getAPI();
        if (api && api.launchConfetti) api.launchConfetti();
      } else if (action === 'back-to-play') {
        cm.phase = 'idle';
        renderStage();
      } else if (action === 'tv-toggle') {
        cm.tvVisible = !cm.tvVisible;
        renderStage();
      } else if (action === 'tv-new') {
        startTvMode();
      }
    });

    document.getElementById('cm-btn-clear-round').addEventListener('click', function () {
      resetRoundData();
      document.getElementById('cm-apply-feedback').classList.add('hidden');
      renderStage();
    });

    document.getElementById('cm-btn-apply-scores').addEventListener('click', applyPodiumToMainScoreboard);
  }

  function open(gameId) {
    stopTimers();
    if (gameId) cm.activeGameId = gameId;
    var api = getAPI();
    var gp = api && api.loadGameProgress ? api.loadGameProgress(cm.activeGameId) : null;
    if (gp && gp.results && typeof gp.results === 'object') {
      cm.results = gp.results;
    }
    syncCoupleSelect();
    ensureCouplesInResults();
    cm.phase = 'idle';
    document.getElementById('cm-apply-feedback').classList.add('hidden');
    if (window.NatalSyncHost) {
      window.NatalSyncHost.onPlayerAction(function (act) {
        if (cm.phase !== 'build') return;
        var activeCid = document.getElementById('cm-couple-select').value;
        if (act.coupleId !== activeCid) return;
        if (act.actionType === 'cup_tap' && act.payload) {
          var r = Number(act.payload.r);
          var c = Number(act.payload.c);
          var col = act.payload.color || currentStage().colors[0];
          if (cm.guess[r] && c >= 0 && c < cm.guess[r].length) {
            cm.guess[r][c] = col;
            renderStage();
          }
        } else if (act.actionType === 'cup_clear') {
          cm.guess = createEmptyPyramid(currentStage().rows);
          renderStage();
        } else if (act.actionType === 'cup_submit') {
          submitGuess();
        }
      });
    }
    renderStage();
    var api = getAPI();
    if (api && api.openModal) api.openModal('modal-cup-memory');
  }

  bindEvents();

  window.CupMemoryGame = {
    open: open,
    stopTimers: stopTimers
  };
})();
