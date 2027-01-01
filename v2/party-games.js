(function () {
  'use strict';

  function getAPI() { return window.NatalPanelAPI; }
  function loadGP(gameId) { var a = getAPI(); return a && a.loadGameProgress ? a.loadGameProgress(gameId) : null; }
  function saveGP(gameId, d) { var a = getAPI(); if (a && a.saveGameProgress) a.saveGameProgress(gameId, d); }
  function ic(name, size) { return window.NatalIcons ? window.NatalIcons.svg(name, size || 16) : ''; }
  function coupleEmblem(c, size) {
    var val = c && c.emoji ? c.emoji : 'star';
    return window.NatalIcons ? window.NatalIcons.couple(val, size || 'md') : escapeHtml(val);
  }
  function medalBadge(rank) { return window.NatalIcons ? window.NatalIcons.medal(rank, true) : String(rank) + 'º'; }
  function playSFX(name) { if (window.PartySFX) window.PartySFX.play(name); }
  function syncGame(payload) { if (window.NatalSyncHost) window.NatalSyncHost.setActiveGame(payload); }
  function onPhoneAction(fn) { if (window.NatalSyncHost) window.NatalSyncHost.onPlayerAction(fn); }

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
    if (parts.length >= 2) return parts;
    return [name || 'Jogador'];
  }

  function applyRankedPodium(gameId, rankedList, defaultPreset) {
    var api = getAPI();
    if (!api || !rankedList.length) return;
    var game = api.getGameById(gameId);
    var preset = (game && Array.isArray(game.pointsPreset) && game.pointsPreset.length === 3)
      ? game.pointsPreset
      : (defaultPreset || [30, 20, 10]);
    var map = {};
    rankedList.forEach(function (item, idx) {
      var pts = preset[idx] || 0;
      if (idx > 0 && item.tieKey !== undefined && item.tieKey === rankedList[idx - 1].tieKey) {
        pts = map[rankedList[idx - 1].couple.id];
      }
      map[item.couple.id] = pts;
    });
    api.applyGameScores(gameId, map, true);
  }

  // =========================================================
  // 1. CAMPAINHA RELÂMPAGO (BUZZER NO CELULAR)
  // =========================================================
  function mountBuzzer(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var gp = loadGP(gameId) || {};
    var state = {
      mode: gp.mode === 'individual' ? 'individual' : 'team', // 'team' | 'individual'
      armed: false,
      roundNum: Number(gp.roundNum) || 1,
      roundKey: 'bz-' + Date.now(),
      promptText: gp.promptText || '',
      buzzes: [],
      candidateIdx: 0,
      roundResolved: false,
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function findCouple(cid) {
      return couples.find(function (c) { return c.id === cid; }) || couples[0];
    }

    function syncNow() {
      var winner = state.buzzes[0] || null;
      syncGame({
        type: 'buzzer-tv',
        gameId: gameId,
        mode: state.mode,
        armed: state.armed,
        roundNum: state.roundNum,
        roundKey: state.roundKey,
        promptText: state.promptText,
        winner: winner ? { coupleId: winner.couple.id, coupleName: winner.couple.name, memberName: winner.memberName } : null,
        buzzes: state.buzzes.map(function (b, idx) {
          return {
            rank: idx + 1,
            coupleId: b.couple.id,
            memberIdx: b.memberIdx,
            memberName: b.memberName,
            deltaMs: b.deltaMs
          };
        })
      });
    }

    function armRound() {
      state.armed = true;
      state.buzzes = [];
      state.candidateIdx = 0;
      state.roundResolved = false;
      state.roundKey = 'bz-' + state.roundNum + '-' + Date.now().toString(36);
      playSFX('heartbeat');
      render();
    }

    function nextRound() {
      state.roundNum += 1;
      state.promptText = '';
      armRound();
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'buzzer_press' || !state.armed) return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      var cp = findCouple(act.coupleId);
      if (!cp) return;
      var key = state.mode === 'individual' ? (cp.id + ':' + (act.memberIdx || 0)) : cp.id;
      if (state.buzzes.some(function (b) { return b.key === key; })) return;

      var now = Date.now();
      var deltaMs = state.buzzes.length === 0 ? 0 : Math.max(1, now - state.buzzes[0].atMs);
      var mName = act.memberName || cp.name;
      state.buzzes.push({
        key: key,
        couple: cp,
        memberIdx: Number(act.memberIdx) || 0,
        memberName: state.mode === 'individual' ? mName : cp.name,
        atMs: now,
        deltaMs: deltaMs
      });
      if (state.buzzes.length === 1) {
        playSFX('win');
      }
      render();
    });

    function onKey(e) {
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;
      if (e.code === 'Space') {
        e.preventDefault();
        armRound();
      }
    }
    document.addEventListener('keydown', onKey);

    function render() {
      saveGP(gameId, { mode: state.mode, roundNum: state.roundNum, promptText: state.promptText, scores: state.scores });
      var activeBuzz = state.buzzes[state.candidateIdx] || null;

      var stageHtml = '';
      if (!state.armed && !state.buzzes.length) {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Rodada ' + state.roundNum + ' • Campainha Travada</div>' +
            '<div class="sintonia-question" style="font-size:1.35rem;margin-bottom:14px;">Prepare a pergunta ou música e clique em <strong>Liberar Campainha!</strong></div>' +
            '<button id="bz-arm" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 24px;">' + ic('bell', 18) + ' LIBERAR CAMPAINHA! (Espaço)</button>' +
          '</div>'
        );
      } else if (state.armed && !state.buzzes.length) {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow" style="color:var(--gold);">CAMPAINHA LIBERADA!</div>' +
            '<div class="sintonia-question" style="font-size:1.45rem;margin:10px 0;">Valendo! Quem apertar primeiro no celular ganha a vez!</div>' +
            '<div class="milestone-note">Aguardando o primeiro toque dos celulares...</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="bz-lock" class="btn btn-ghost" type="button">' + ic('stop', 14) + ' Travar Campainha</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        var queueHtml = state.buzzes.map(function (b, idx) {
          var isCur = idx === state.candidateIdx;
          return (
            '<div class="buzzer-queue-item ' + (isCur ? 'is-active' : '') + '">' +
              '<span><strong>' + (idx + 1) + 'º</strong> ' + coupleEmblem(b.couple, 'sm') + ' <strong>' + escapeHtml(b.memberName) + '</strong>' + (state.mode === 'individual' && b.memberName !== b.couple.name ? ' <span class="milestone-note">(' + escapeHtml(b.couple.name) + ')</span>' : '') + '</span>' +
              '<span class="buzzer-delta">' + (b.deltaMs === 0 ? 'PRIMEIRO!' : '+' + b.deltaMs + ' ms') + '</span>' +
            '</div>'
          );
        }).join('');

        stageHtml = (
          '<div class="tv-stage-box">' +
            (activeBuzz
              ? '<div class="turn-spotlight" style="margin-bottom:14px;">' +
                  '<div class="turn-spotlight-eyebrow">' + (state.candidateIdx === 0 ? '1º A APERTAR A CAMPAINHA!' : 'VEZ DO ' + (state.candidateIdx + 1) + 'º DA FILA') + '</div>' +
                  '<div class="turn-spotlight-main">' + coupleEmblem(activeBuzz.couple, 'lg') + '<span class="turn-spotlight-person">' + escapeHtml(activeBuzz.memberName) + '</span></div>' +
                  (state.mode === 'individual' ? '<div class="turn-spotlight-couple">Equipe: ' + escapeHtml(activeBuzz.couple.name) + '</div>' : '') +
                '</div>'
              : '<div class="emoji-answer-box">Ninguém restante na fila desta rodada!</div>') +
            '<div class="buzzer-queue-list">' + queueHtml + '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              (activeBuzz && !state.roundResolved
                ? '<button id="bz-hit10" class="btn btn-gold" type="button">' + ic('check', 15) + ' +10 pts (Acertou!)</button>' +
                  '<button id="bz-hit20" class="btn" type="button">' + ic('sparkles', 15) + ' +20 pts (Bônus)</button>' +
                  (state.candidateIdx + 1 < state.buzzes.length
                    ? '<button id="bz-miss" class="btn btn-red" type="button">' + ic('x-circle', 15) + ' Errou! Passar p/ ' + (state.candidateIdx + 2) + 'º</button>'
                    : '<button id="bz-miss" class="btn btn-red" type="button">' + ic('x-circle', 15) + ' Errou!</button>')
                : '') +
              '<button id="bz-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próxima Rodada &amp; Liberar</button>' +
            '</div>' +
          '</div>'
        );
      }

      var ranked = couples.map(function (c) {
        var s = state.scores[c.id] || 0;
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      var pillsHtml = ranked.map(function (item, idx) {
        return (
          '<div class="tv-couple-pill">' +
            '<span>' + medalBadge(idx + 1) + ' ' + coupleEmblem(item.couple, 'sm') + ' <strong>' + escapeHtml(item.couple.name) + '</strong></span>' +
            '<strong>' + item.score + ' pts</strong>' +
          '</div>'
        );
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<label>Modo: <select id="bz-mode" class="form-control" style="display:inline-block;width:auto;">' +
              '<option value="team"' + (state.mode === 'team' ? ' selected' : '') + '>Por Equipe</option>' +
              '<option value="individual"' + (state.mode === 'individual' ? ' selected' : '') + '>Individual</option>' +
            '</select></label>' +
            '<input id="bz-prompt" class="form-control" type="text" value="' + escapeHtml(state.promptText) + '" placeholder="Tema / Pergunta opcional na TV..." style="min-width:220px;" />' +
          '</div>' +
          '<button id="bz-reset" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar Placar</button>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head">' +
            '<h4>Placar da Campainha</h4>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button id="bz-apply-exact" class="btn btn-sm" type="button">' + ic('check', 14) + ' Lançar Pontos Exatos</button>' +
              '<button id="bz-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10)</button>' +
            '</div>' +
          '</div>' +
          '<div class="tv-couple-pills">' + pillsHtml + '</div>' +
          '<div id="bz-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('bz-mode').addEventListener('change', function () {
        state.mode = this.value === 'individual' ? 'individual' : 'team';
        render();
      });
      var prInp = document.getElementById('bz-prompt');
      prInp.addEventListener('input', function () {
        state.promptText = this.value;
      });
      prInp.addEventListener('change', syncNow);

      var armBtn = document.getElementById('bz-arm');
      if (armBtn) armBtn.addEventListener('click', armRound);
      var lockBtn = document.getElementById('bz-lock');
      if (lockBtn) lockBtn.addEventListener('click', function () { state.armed = false; render(); });
      var nextBtn = document.getElementById('bz-next');
      if (nextBtn) nextBtn.addEventListener('click', nextRound);

      var hit10 = document.getElementById('bz-hit10');
      if (hit10 && activeBuzz) hit10.addEventListener('click', function () {
        state.scores[activeBuzz.couple.id] = (state.scores[activeBuzz.couple.id] || 0) + 10;
        state.roundResolved = true;
        state.armed = false;
        playSFX('win');
        render();
      });
      var hit20 = document.getElementById('bz-hit20');
      if (hit20 && activeBuzz) hit20.addEventListener('click', function () {
        state.scores[activeBuzz.couple.id] = (state.scores[activeBuzz.couple.id] || 0) + 20;
        state.roundResolved = true;
        state.armed = false;
        playSFX('win');
        render();
      });
      var missBtn = document.getElementById('bz-miss');
      if (missBtn) missBtn.addEventListener('click', function () {
        playSFX('buzzer');
        if (state.candidateIdx + 1 < state.buzzes.length) {
          state.candidateIdx += 1;
        } else {
          state.roundResolved = true;
          state.armed = false;
        }
        render();
      });

      document.getElementById('bz-reset').addEventListener('click', function () {
        couples.forEach(function (c) { state.scores[c.id] = 0; });
        state.roundNum = 1;
        state.armed = false;
        state.buzzes = [];
        render();
      });

      document.getElementById('bz-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('bz-fb');
        fb.textContent = 'Pontos exatos lançados no Placar Geral!';
        fb.classList.remove('hidden');
      });

      document.getElementById('bz-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('bz-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });

      syncNow();
    }

    render();
    return function () {
      document.removeEventListener('keydown', onKey);
    };
  }

  // =========================================================
  // 2. STOP / ADEDONHA NA TV (10 CATEGORIAS)
  // =========================================================
  var STOP_CLASSIC_10 = [
    'Nome',
    'Animal',
    'Cor',
    'Objeto',
    'Comida / Bebida',
    'Cidade / País',
    'Filme ou Série',
    'Profissão',
    'Marca Famosa',
    'Parte do Corpo'
  ];

  var STOP_CATEGORIES_POOL = STOP_CLASSIC_10.concat([
    'Fruta / Verdura',
    'Música / Cantor',
    'Time / Esporte',
    'Personagem',
    'Meio de Transporte',
    'Coisa de Casa',
    'Verbo (Ação)',
    'Adjetivo / Elogio',
    'Algo de Festa',
    'Jogo / Brincadeira',
    'App / Rede Social',
    'Coisa Redonda',
    'Algo Gelado',
    'Motivo para Atrasar'
  ]);

  var STOP_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V'];

  function stripAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
  }

  function computeStopRoundScores(categories, letter, answersByTeam, teamIds) {
    var normLetter = stripAccents(letter).charAt(0);
    var result = {}; // { teamId: [pts0..pts9] }
    teamIds.forEach(function (tid) { result[tid] = categories.map(function () { return 0; }); });

    for (var cIdx = 0; cIdx < categories.length; cIdx++) {
      var validMap = {}; // normWord -> [teamId...]
      teamIds.forEach(function (tid) {
        var raw = (answersByTeam[tid] && answersByTeam[tid][cIdx]) ? answersByTeam[tid][cIdx] : '';
        var norm = stripAccents(raw);
        if (!norm || norm.charAt(0) !== normLetter) return;
        if (!validMap[norm]) validMap[norm] = [];
        validMap[norm].push(tid);
      });
      Object.keys(validMap).forEach(function (w) {
        var owners = validMap[w];
        var pts = owners.length === 1 ? 10 : 5;
        owners.forEach(function (tid) { result[tid][cIdx] = pts; });
      });
    }
    return result;
  }

  function mountStop(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var gp = loadGP(gameId) || {};
    var state = {
      phase: 'idle', // 'idle' | 'playing' | 'review'
      roundNum: Number(gp.roundNum) || 1,
      roundKey: 'st-' + Date.now(),
      durationSec: Number(gp.durationSec) || 90,
      remainingSec: Number(gp.durationSec) || 90,
      startedAt: 0,
      timerId: null,
      categories: Array.isArray(gp.categories) && gp.categories.length === 10 ? gp.categories : STOP_CLASSIC_10.slice(),
      letter: 'A',
      usedLetters: Array.isArray(gp.usedLetters) ? gp.usedLetters : [],
      answers: {}, // { coupleId: [10 strings] }
      submitted: {}, // { coupleId: true }
      cellPts: {}, // { coupleId: [10 numbers] }
      totalScores: gp.totalScores || {} // { coupleId: number }
    };
    couples.forEach(function (c) {
      if (state.totalScores[c.id] === undefined) state.totalScores[c.id] = 0;
      state.answers[c.id] = state.categories.map(function () { return ''; });
    });

    function stopClock() {
      if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
      }
    }

    function syncStopState() {
      var submittedIds = Object.keys(state.submitted).filter(function (k) { return state.submitted[k]; });
      syncGame({
        type: 'stop-tv',
        gameId: gameId,
        phase: state.phase,
        roundNum: state.roundNum,
        roundKey: state.roundKey,
        letter: state.letter,
        categories: state.categories,
        startedAt: state.startedAt,
        durationSec: state.durationSec,
        submittedTeamIds: submittedIds
      });
    }

    function enterReview() {
      stopClock();
      state.phase = 'review';
      var teamIds = couples.map(function (c) { return c.id; });
      state.cellPts = computeStopRoundScores(state.categories, state.letter, state.answers, teamIds);
      playSFX('airhorn');
      syncStopState();
      render();
    }

    function startRound() {
      stopClock();
      var avail = STOP_LETTERS.filter(function (l) { return state.usedLetters.indexOf(l) === -1; });
      if (!avail.length) {
        state.usedLetters = [];
        avail = STOP_LETTERS.slice();
      }
      state.letter = avail[Math.floor(Math.random() * avail.length)];
      state.usedLetters.push(state.letter);
      state.roundKey = 'stop-' + state.roundNum + '-' + Date.now().toString(36);
      state.phase = 'playing';
      state.startedAt = Date.now();
      state.remainingSec = state.durationSec;
      state.submitted = {};
      couples.forEach(function (c) {
        state.answers[c.id] = state.categories.map(function () { return ''; });
        state.cellPts[c.id] = state.categories.map(function () { return 0; });
      });

      playSFX('win');
      syncStopState();
      render();

      state.timerId = setInterval(function () {
        var elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
        state.remainingSec = Math.max(0, state.durationSec - elapsed);
        var clockEl = document.getElementById('stop-clock-num');
        if (clockEl) {
          clockEl.textContent = state.remainingSec + 's';
          clockEl.classList.toggle('is-warning', state.remainingSec <= 10);
        }
        if (state.remainingSec <= 0) {
          enterReview();
        }
      }, 250);
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'stop_submit') return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      if (!act.coupleId || !act.payload) return;

      var arr = Array.isArray(act.payload.answers) ? act.payload.answers : [];
      state.answers[act.coupleId] = state.categories.map(function (_, idx) {
        return String(arr[idx] || '').trim();
      });
      state.submitted[act.coupleId] = true;

      if (state.phase === 'playing') {
        var allDone = couples.every(function (c) { return Boolean(state.submitted[c.id]); });
        if (act.payload.shoutedStop || allDone) {
          enterReview();
          return;
        }
        syncStopState();
        render();
      } else if (state.phase === 'review') {
        var teamIds = couples.map(function (c) { return c.id; });
        state.cellPts = computeStopRoundScores(state.categories, state.letter, state.answers, teamIds);
        render();
      }
    });

    function getRoundTotal(cid) {
      return (state.cellPts[cid] || []).reduce(function (acc, n) { return acc + (Number(n) || 0); }, 0);
    }

    function commitRoundAndNext() {
      couples.forEach(function (c) {
        state.totalScores[c.id] = (state.totalScores[c.id] || 0) + getRoundTotal(c.id);
      });
      state.roundNum += 1;
      state.phase = 'idle';
      syncStopState();
      render();
    }

    function render() {
      if (state.phase === 'idle') {
        saveGP(gameId, { roundNum: state.roundNum, durationSec: state.durationSec, categories: state.categories, usedLetters: state.usedLetters, totalScores: state.totalScores });
      }
      var stageHtml = '';
      if (state.phase === 'idle') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Rodada ' + state.roundNum + ' • 10 Categorias Ativas</div>' +
            '<div class="stop-cat-grid">' +
              state.categories.map(function (cat, idx) {
                return '<div class="stop-cat-chip"><span>' + (idx + 1) + '.</span> ' + escapeHtml(cat) + '</div>';
              }).join('') +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:16px;">' +
              '<button id="stop-classic" class="btn btn-sm btn-ghost" type="button">' + ic('list', 14) + ' 10 Clássicas</button>' +
              '<button id="stop-shuffle" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 14) + ' Sortear 10 Aleatórias</button>' +
              '<button id="stop-start" class="btn btn-gold" type="button">' + ic('play', 16) + ' Sortear Letra &amp; Iniciar Rodada!</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.phase === 'playing') {
        var statusPills = couples.map(function (c) {
          var isSent = Boolean(state.submitted[c.id]);
          return '<span class="live-vote-pill ' + (isSent ? 'voted' : '') + '">' + coupleEmblem(c, 'sm') + ' ' + escapeHtml(c.name) + ': ' + (isSent ? 'Enviou ✓' : 'Preenchendo...') + '</span>';
        }).join('');

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="stop-playing-header">' +
              '<div class="stop-letter-badge">' + escapeHtml(state.letter) + '</div>' +
              '<div>' +
                '<div class="turn-spotlight-eyebrow">Rodada ' + state.roundNum + ' • Letra Sorteada</div>' +
                '<div id="stop-clock-num" class="cm-timer-text" style="font-size:2.4rem;">' + state.remainingSec + 's</div>' +
              '</div>' +
            '</div>' +
            '<div class="stop-cat-grid">' +
              state.categories.map(function (cat, idx) {
                return '<div class="stop-cat-chip"><span>' + (idx + 1) + '.</span> ' + escapeHtml(cat) + '</div>';
              }).join('') +
            '</div>' +
            '<div class="live-votes-strip" style="margin-top:12px;">' + statusPills + '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="stop-finish-now" class="btn btn-red" type="button">' + ic('stop', 15) + ' STOP! Encerrar Rodada Agora</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        var headerCols = couples.map(function (c) {
          return '<th>' + coupleEmblem(c, 'sm') + ' ' + escapeHtml(c.name) + '<br /><span class="milestone-note">+' + getRoundTotal(c.id) + ' pts</span></th>';
        }).join('');

        var rowsHtml = state.categories.map(function (cat, cIdx) {
          var cells = couples.map(function (c) {
            var word = (state.answers[c.id] && state.answers[c.id][cIdx]) ? state.answers[c.id][cIdx] : '';
            var pts = (state.cellPts[c.id] && state.cellPts[c.id][cIdx]) || 0;
            return (
              '<td>' +
                '<div class="stop-review-cell">' +
                  '<input class="form-control stop-cell-input" type="text" data-stop-edit="' + escapeHtml(c.id) + ':' + cIdx + '" value="' + escapeHtml(word) + '" placeholder="—" />' +
                  '<button type="button" class="stop-cell-btn pts-' + pts + '" data-stop-pts="' + escapeHtml(c.id) + ':' + cIdx + '" title="Clique para alternar 10 / 5 / 0">' + pts + '</button>' +
                '</div>' +
              '</td>'
            );
          }).join('');
          return '<tr><td class="stop-cat-col"><strong>' + (cIdx + 1) + '. ' + escapeHtml(cat) + '</strong></td>' + cells + '</tr>';
        }).join('');

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Revisão da Rodada ' + state.roundNum + ' • Letra ' + escapeHtml(state.letter) + ' (Clique nos pontos para ajustar 10/5/0)</div>' +
            '<div class="cb-table-wrap" style="margin-top:10px;">' +
              '<table class="cb-standings-table stop-review-table">' +
                '<thead><tr><th>Categoria</th>' + headerCols + '</tr></thead>' +
                '<tbody>' + rowsHtml + '</tbody>' +
              '</table>' +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="stop-commit-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Somar Rodada &amp; Próxima Letra</button>' +
            '</div>' +
          '</div>'
        );
      }

      var ranked = couples.map(function (c) {
        var s = (state.totalScores[c.id] || 0) + (state.phase === 'review' ? getRoundTotal(c.id) : 0);
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      var pillsHtml = ranked.map(function (item, idx) {
        return (
          '<div class="tv-couple-pill">' +
            '<span>' + medalBadge(idx + 1) + ' ' + coupleEmblem(item.couple, 'sm') + ' <strong>' + escapeHtml(item.couple.name) + '</strong></span>' +
            '<strong>' + item.score + ' pts</strong>' +
          '</div>'
        );
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<label>Tempo: <select id="stop-dur" class="form-control" style="display:inline-block;width:auto;">' +
              [60, 90, 120, 150].map(function (d) {
                return '<option value="' + d + '"' + (state.durationSec === d ? ' selected' : '') + '>' + d + 's</option>';
              }).join('') +
            '</select></label>' +
            '<span class="milestone-note">10 categorias simultâneas • Única = +10 • Repetida = +5</span>' +
          '</div>' +
          '<button id="stop-reset" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar Jogo</button>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head">' +
            '<h4>Placar Acumulado do Stop</h4>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;">' +
              '<button id="stop-apply-exact" class="btn btn-sm" type="button">' + ic('check', 14) + ' Lançar Pontos Exatos</button>' +
              '<button id="stop-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10)</button>' +
            '</div>' +
          '</div>' +
          '<div class="tv-couple-pills">' + pillsHtml + '</div>' +
          '<div id="stop-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      document.getElementById('stop-dur').addEventListener('change', function () {
        state.durationSec = Number(this.value) || 90;
      });
      var clsBtn = document.getElementById('stop-classic');
      if (clsBtn) clsBtn.addEventListener('click', function () {
        state.categories = STOP_CLASSIC_10.slice();
        render();
      });
      var shufBtn = document.getElementById('stop-shuffle');
      if (shufBtn) shufBtn.addEventListener('click', function () {
        state.categories = shuffle(STOP_CATEGORIES_POOL).slice(0, 10);
        render();
      });
      var stBtn = document.getElementById('stop-start');
      if (stBtn) stBtn.addEventListener('click', startRound);
      var finBtn = document.getElementById('stop-finish-now');
      if (finBtn) finBtn.addEventListener('click', enterReview);
      var cmtBtn = document.getElementById('stop-commit-next');
      if (cmtBtn) cmtBtn.addEventListener('click', commitRoundAndNext);

      body.querySelectorAll('[data-stop-pts]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var parts = this.getAttribute('data-stop-pts').split(':');
          var cid = parts[0];
          var cIdx = Number(parts[1]);
          var cur = (state.cellPts[cid] && state.cellPts[cid][cIdx]) || 0;
          var next = cur === 10 ? 5 : (cur === 5 ? 0 : 10);
          state.cellPts[cid][cIdx] = next;
          render();
        });
      });

      body.querySelectorAll('[data-stop-edit]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var parts = this.getAttribute('data-stop-edit').split(':');
          var cid = parts[0];
          var cIdx = Number(parts[1]);
          if (!state.answers[cid]) state.answers[cid] = [];
          state.answers[cid][cIdx] = this.value.trim();
          var teamIds = couples.map(function (c) { return c.id; });
          state.cellPts = computeStopRoundScores(state.categories, state.letter, state.answers, teamIds);
          render();
        });
      });

      document.getElementById('stop-reset').addEventListener('click', function () {
        stopClock();
        state.phase = 'idle';
        state.roundNum = 1;
        state.usedLetters = [];
        couples.forEach(function (c) { state.totalScores[c.id] = 0; });
        syncStopState();
        render();
      });

      document.getElementById('stop-apply-exact').addEventListener('click', function () {
        var map = {};
        ranked.forEach(function (r) { map[r.couple.id] = r.score; });
        api.applyGameScores(gameId, map, true);
        var fb = document.getElementById('stop-fb');
        fb.textContent = 'Pontos exatos lançados no Placar Geral!';
        fb.classList.remove('hidden');
      });

      document.getElementById('stop-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('stop-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });

      syncStopState();
    }

    render();
    return function () {
      stopClock();
    };
  }

  // =========================================================
  // 3. O IMPOSTOR (1–3 IMPOSTORES / ALEATÓRIO / DICA / PARCEIROS)
  // =========================================================
  var IMPOSTOR_WORDS = [
    // Lugares (12)
    { cat: 'Lugares', word: 'Praia', hint: 'Protetor solar e areia' },
    { cat: 'Lugares', word: 'Hospital', hint: 'Plantão e jaleco branco' },
    { cat: 'Lugares', word: 'Aeroporto', hint: 'Cartão de embarque' },
    { cat: 'Lugares', word: 'Cinema', hint: 'Sala escura e fila' },
    { cat: 'Lugares', word: 'Padaria', hint: 'Cheiro de manhã cedo' },
    { cat: 'Lugares', word: 'Academia', hint: 'Anilhas e espelhos' },
    { cat: 'Lugares', word: 'Supermercado', hint: 'Corredores e carrinho' },
    { cat: 'Lugares', word: 'Igreja', hint: 'Bancos de madeira e silêncio' },
    { cat: 'Lugares', word: 'Parque de Diversões', hint: 'Fila longa e adrenalina' },
    { cat: 'Lugares', word: 'Restaurante', hint: 'Cardápio e gorjeta' },
    { cat: 'Lugares', word: 'Biblioteca', hint: 'Estantes altas e sussurro' },
    { cat: 'Lugares', word: 'Estádio de Futebol', hint: 'Arquibancada e holofotes' },
    // Comidas & Bebidas (12)
    { cat: 'Comidas & Bebidas', word: 'Pizza', hint: 'Fatia triangular e forno quente' },
    { cat: 'Comidas & Bebidas', word: 'Churrasco', hint: 'Carvão aceso e espeto' },
    { cat: 'Comidas & Bebidas', word: 'Brigadeiro', hint: 'Enrolado à mão na festa' },
    { cat: 'Comidas & Bebidas', word: 'Feijoada', hint: 'Prato pesado de sábado' },
    { cat: 'Comidas & Bebidas', word: 'Sorvete', hint: 'Derrete se demorar' },
    { cat: 'Comidas & Bebidas', word: 'Sushi', hint: 'Palitinhos e peixe cru' },
    { cat: 'Comidas & Bebidas', word: 'Café', hint: 'Xícara pequena e aroma forte' },
    { cat: 'Comidas & Bebidas', word: 'Hambúrguer', hint: 'Duas metades e recheio alto' },
    { cat: 'Comidas & Bebidas', word: 'Pipoca', hint: 'Estoura no calor' },
    { cat: 'Comidas & Bebidas', word: 'Pão de Queijo', hint: 'Assado mineiro quentinho' },
    { cat: 'Comidas & Bebidas', word: 'Açaí', hint: 'Tigela roxa bem gelada' },
    { cat: 'Comidas & Bebidas', word: 'Lasanha', hint: 'Camadas no refratário' },
    // Animais (10)
    { cat: 'Animais', word: 'Cachorro', hint: 'Passeio na coleira' },
    { cat: 'Animais', word: 'Gato', hint: 'Soneca no sofá e bigodes' },
    { cat: 'Animais', word: 'Leão', hint: 'Juba e savana' },
    { cat: 'Animais', word: 'Pinguim', hint: 'Andar desengonçado no gelo' },
    { cat: 'Animais', word: 'Golfinho', hint: 'Saltos em grupo na água' },
    { cat: 'Animais', word: 'Elefante', hint: 'Memória boa e peso pesado' },
    { cat: 'Animais', word: 'Coruja', hint: 'Acordada de madrugada' },
    { cat: 'Animais', word: 'Abelha', hint: 'Colmeia e trabalho em equipe' },
    { cat: 'Animais', word: 'Camaleão', hint: 'Muda conforme o ambiente' },
    { cat: 'Animais', word: 'Cavalo', hint: 'Sela, galope e fazenda' },
    // Objetos (10)
    { cat: 'Objetos', word: 'Celular', hint: 'Bateria e notificações' },
    { cat: 'Objetos', word: 'Guarda-Chuva', hint: 'Esquecido em todo canto' },
    { cat: 'Objetos', word: 'Espelho', hint: 'Reflexo na parede' },
    { cat: 'Objetos', word: 'Relógio', hint: 'Ponteiros ou pulso' },
    { cat: 'Objetos', word: 'Chave', hint: 'Sem ela ninguém entra' },
    { cat: 'Objetos', word: 'Óculos', hint: 'Apoio no nariz para focar' },
    { cat: 'Objetos', word: 'Mochila', hint: 'Zíper e alças nas costas' },
    { cat: 'Objetos', word: 'Violão', hint: 'Seis cordas e roda de amigos' },
    { cat: 'Objetos', word: 'Travesseiro', hint: 'Conforto na hora de dormir' },
    { cat: 'Objetos', word: 'Controle Remoto', hint: 'Some entre as almofadas' },
    // Profissões (10)
    { cat: 'Profissões', word: 'Bombeiro', hint: 'Sirene, mangueira e resgate' },
    { cat: 'Profissões', word: 'Professor', hint: 'Quadro e correção de provas' },
    { cat: 'Profissões', word: 'Médico', hint: 'Estetoscópio e receita' },
    { cat: 'Profissões', word: 'Piloto de Avião', hint: 'Cabine lá na frente' },
    { cat: 'Profissões', word: 'Cozinheiro', hint: 'Panela quente e avental' },
    { cat: 'Profissões', word: 'Fotógrafo', hint: 'Lente, ângulo e flash' },
    { cat: 'Profissões', word: 'Dentista', hint: 'Cadeira reclinável e luz forte' },
    { cat: 'Profissões', word: 'Mecânico', hint: 'Mão suja de graxa e oficina' },
    { cat: 'Profissões', word: 'Advogado', hint: 'Terno e audiência' },
    { cat: 'Profissões', word: 'Motorista de Aplicativo', hint: 'GPS e avaliação de 5 estrelas' },
    // Filmes & Cultura (10)
    { cat: 'Filmes & Cultura', word: 'Titanic', hint: 'Navio famoso e iceberg' },
    { cat: 'Filmes & Cultura', word: 'O Rei Leão', hint: 'Ciclo sem fim na savana' },
    { cat: 'Filmes & Cultura', word: 'Harry Potter', hint: 'Cicatrize escola de magia' },
    { cat: 'Filmes & Cultura', word: 'Homem-Aranha', hint: 'Teia entre os prédios' },
    { cat: 'Filmes & Cultura', word: 'Toy Story', hint: 'Brinquedos que ganham vida' },
    { cat: 'Filmes & Cultura', word: 'Shrek', hint: 'Pântano e burro falante' },
    { cat: 'Filmes & Cultura', word: 'Vingadores', hint: 'Equipe reunida salvando o mundo' },
    { cat: 'Filmes & Cultura', word: 'Divertida Mente', hint: 'Emoções na sala de controle' },
    { cat: 'Filmes & Cultura', word: 'Star Wars', hint: 'Sabre brilhante na galáxia' },
    { cat: 'Filmes & Cultura', word: 'Chaves', hint: 'Vila, barril e sanduíche' },
    // Esportes & Lazer (8)
    { cat: 'Esportes & Lazer', word: 'Futebol', hint: 'Dois tempos e impedimento' },
    { cat: 'Esportes & Lazer', word: 'Natação', hint: 'Raia, touca e fôlego' },
    { cat: 'Esportes & Lazer', word: 'Vôlei', hint: 'Rede alta e três toques' },
    { cat: 'Esportes & Lazer', word: 'Basquete', hint: 'Tabela e arremesso de longe' },
    { cat: 'Esportes & Lazer', word: 'Xadrez', hint: 'Tabuleiro e raciocínio lento' },
    { cat: 'Esportes & Lazer', word: 'Surf', hint: 'Parafina e equilíbrio na onda' },
    { cat: 'Esportes & Lazer', word: 'Ciclismo', hint: 'Capacete e duas rodas' },
    { cat: 'Esportes & Lazer', word: 'Corrida', hint: 'Tênis, fôlego e linha de chegada' },
    // Festa & Ano Novo (8)
    { cat: 'Festa & Ano Novo', word: 'Fogos de Artifício', hint: 'Barulho e cores no céu' },
    { cat: 'Festa & Ano Novo', word: 'Amigo Secreto', hint: 'Papelzinho dobrado e suspense' },
    { cat: 'Festa & Ano Novo', word: 'Karaokê', hint: 'Microfone e letra na tela' },
    { cat: 'Festa & Ano Novo', word: 'Brinde', hint: 'Taças levantadas na virada' },
    { cat: 'Festa & Ano Novo', word: 'Ceia', hint: 'Mesa farta em família' },
    { cat: 'Festa & Ano Novo', word: 'Roupa Branca', hint: 'Tradição para a virada' },
    { cat: 'Festa & Ano Novo', word: 'Piscina', hint: 'Mergulho no calor de dezembro' },
    { cat: 'Festa & Ano Novo', word: 'Churrasqueira', hint: 'Fumaça no quintal da festa' }
  ];

  var IMPOSTOR_USED_KEY = 'natal_v2_impostor_used';

  function loadUsedWords() {
    try {
      var raw = localStorage.getItem(IMPOSTOR_USED_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveUsedWords(list) {
    try {
      localStorage.setItem(IMPOSTOR_USED_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function buildImpostorAssignment(players, wordObj, opts) {
    var countMode = opts.impostorMode || '1'; // '1' | '2' | '3' | 'random'
    var maxAllowed = Math.max(1, Math.min(3, players.length - 1));
    var impostorCount = 1;
    if (countMode === 'random') {
      impostorCount = 1 + Math.floor(Math.random() * maxAllowed);
    } else {
      impostorCount = Math.max(1, Math.min(maxAllowed, Number(countMode) || 1));
    }

    var shuffled = shuffle(players);
    var impostors = shuffled.slice(0, impostorCount);
    var impostorMap = {};
    impostors.forEach(function (p) { impostorMap[p.key] = true; });

    var assignments = {};
    players.forEach(function (p) {
      var isImp = Boolean(impostorMap[p.key]);
      if (isImp) {
        var partners = [];
        if (opts.knowEachOther && impostors.length > 1) {
          partners = impostors.filter(function (other) { return other.key !== p.key; }).map(function (o) { return o.name; });
        }
        assignments[p.key] = {
          isImpostor: true,
          word: null,
          category: wordObj.cat,
          hint: opts.giveHint ? wordObj.hint : null,
          partnerNames: partners
        };
      } else {
        assignments[p.key] = {
          isImpostor: false,
          word: wordObj.word,
          category: wordObj.cat,
          hint: null,
          partnerNames: []
        };
      }
    });

    return {
      impostorCount: impostorCount,
      impostors: impostors,
      assignments: assignments
    };
  }

  function mountImpostor(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();

    function buildDefaultPlayers() {
      var list = [];
      couples.forEach(function (c) {
        var members = getCoupleMembers(c);
        members.forEach(function (mName, mIdx) {
          list.push({
            key: c.id + ':' + mIdx,
            couple: c,
            memberIdx: mIdx,
            name: mName,
            active: true
          });
        });
      });
      return list;
    }

    var categories = [];
    IMPOSTOR_WORDS.forEach(function (w) {
      if (categories.indexOf(w.cat) === -1) categories.push(w.cat);
    });

    var gp = loadGP(gameId) || {};
    var state = {
      phase: 'setup', // 'setup' | 'playing' | 'voting' | 'reveal'
      roundKey: 'imp-' + Date.now(),
      players: buildDefaultPlayers(),
      impostorMode: gp.impostorMode || '1', // '1' | '2' | '3' | 'random'
      knowEachOther: typeof gp.knowEachOther === 'boolean' ? gp.knowEachOther : true,
      giveHint: typeof gp.giveHint === 'boolean' ? gp.giveHint : true,
      categoryFilter: gp.categoryFilter || 'all',
      debateSec: Number(gp.debateSec) || 180,
      remainingSec: Number(gp.debateSec) || 180,
      timerRunning: false,
      timerId: null,
      wordObj: null,
      impostorCount: 1,
      impostors: [],
      assignments: {},
      starterName: '',
      votes: {}, // { voterKey: targetKey }
      passScreenIdx: -1,
      passScreenRevealed: false
    };

    function stopTimer() {
      state.timerRunning = false;
      if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
      }
    }

    function syncImpostor() {
      var activePlayers = state.players.filter(function (p) { return p.active; });
      syncGame({
        type: 'impostor-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        modeLabel: state.impostorMode === 'random' ? 'Aleatório (1 a 3)' : (state.impostorMode + ' Impostor(es)'),
        secretCountHidden: state.impostorMode === 'random',
        giveHint: state.giveHint,
        knowEachOther: state.knowEachOther,
        category: state.wordObj ? state.wordObj.cat : '',
        starterName: state.starterName,
        players: activePlayers.map(function (p) {
          return { key: p.key, name: p.name, coupleName: p.couple.name };
        }),
        assignments: state.assignments,
        votes: state.votes,
        revealedImpostors: state.phase === 'reveal' ? state.impostors.map(function (i) { return { key: i.key, name: i.name, coupleName: i.couple.name }; }) : [],
        revealedWord: state.phase === 'reveal' && state.wordObj ? state.wordObj.word : null,
        revealedHint: state.phase === 'reveal' && state.wordObj ? state.wordObj.hint : null
      });
    }

    function pickNextWord() {
      var used = loadUsedWords();
      var candidates = [];
      IMPOSTOR_WORDS.forEach(function (w, idx) {
        if (state.categoryFilter !== 'all' && w.cat !== state.categoryFilter) return;
        candidates.push({ item: w, idx: idx });
      });
      var fresh = candidates.filter(function (c) { return used.indexOf(c.idx) === -1; });
      if (!fresh.length) {
        used = [];
        fresh = candidates;
      }
      var picked = fresh[Math.floor(Math.random() * fresh.length)];
      used.push(picked.idx);
      saveUsedWords(used);
      return picked.item;
    }

    function startRound() {
      var activePlayers = state.players.filter(function (p) { return p.active; });
      if (activePlayers.length < 3) {
        if (api.showToast) api.showToast('Selecione pelo menos 3 jogadores!');
        return;
      }
      stopTimer();
      state.wordObj = pickNextWord();
      var res = buildImpostorAssignment(activePlayers, state.wordObj, {
        impostorMode: state.impostorMode,
        knowEachOther: state.knowEachOther,
        giveHint: state.giveHint
      });
      state.impostorCount = res.impostorCount;
      state.impostors = res.impostors;
      state.assignments = res.assignments;
      state.starterName = activePlayers[Math.floor(Math.random() * activePlayers.length)].name;
      state.votes = {};
      state.remainingSec = state.debateSec;
      state.roundKey = 'imp-' + Date.now().toString(36);
      state.phase = 'playing';
      state.passScreenIdx = -1;
      state.passScreenRevealed = false;
      playSFX('suspense');
      render();
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'impostor_vote') return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      if (!act.payload || !act.payload.targetKey) return;
      var voterKey = (act.coupleId || '') + ':' + (Number(act.memberIdx) || 0);
      state.votes[voterKey] = act.payload.targetKey;
      playSFX('heartbeat');
      render();
    });

    function toggleTimer() {
      if (state.timerRunning) {
        stopTimer();
        render();
        return;
      }
      state.timerRunning = true;
      state.timerId = setInterval(function () {
        if (state.remainingSec <= 1) {
          state.remainingSec = 0;
          stopTimer();
          playSFX('airhorn');
          render();
          return;
        }
        state.remainingSec -= 1;
        var el = document.getElementById('imp-clock');
        if (el) {
          var mm = Math.floor(state.remainingSec / 60);
          var ss = state.remainingSec % 60;
          el.textContent = String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
        }
      }, 1000);
      render();
    }

    function render() {
      var activePlayers = state.players.filter(function (p) { return p.active; });
      var stageHtml = '';

      if (state.phase === 'setup') {
        var modePills = [
          { id: '1', label: '1 Impostor' },
          { id: '2', label: '2 Impostores' },
          { id: '3', label: '3 Impostores' },
          { id: 'random', label: 'Aleatório (1 a 3)' }
        ];
        stageHtml = (
          '<div class="tv-stage-box" style="text-align:left;">' +
            '<div class="turn-spotlight-eyebrow" style="text-align:center;margin-bottom:12px;">Configurar Partida de O Impostor</div>' +
            '<div style="margin-bottom:14px;">' +
              '<div style="font-size:0.84rem;font-weight:700;margin-bottom:6px;">Quantidade de Impostores:</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
                modePills.map(function (m) {
                  return '<button type="button" class="btn btn-sm ' + (state.impostorMode === m.id ? 'btn-gold' : 'btn-ghost') + '" data-imp-mode="' + m.id + '">' + m.label + '</button>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:14px;margin-bottom:14px;">' +
              '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:0.88rem;"><input type="checkbox" id="imp-know"' + (state.knowEachOther ? ' checked' : '') + ' /> Impostores sabem quem são os outros</label>' +
              '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:0.88rem;"><input type="checkbox" id="imp-hint"' + (state.giveHint ? ' checked' : '') + ' /> Dar dica secreta para o Impostor</label>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:14px;">' +
              '<label style="font-size:0.86rem;">Categoria: <select id="imp-cat" class="form-control" style="display:inline-block;width:auto;">' +
                '<option value="all"' + (state.categoryFilter === 'all' ? ' selected' : '') + '>Todas (Aleatório)</option>' +
                categories.map(function (c) {
                  return '<option value="' + escapeHtml(c) + '"' + (state.categoryFilter === c ? ' selected' : '') + '>' + escapeHtml(c) + '</option>';
                }).join('') +
              '</select></label>' +
              '<label style="font-size:0.86rem;">Tempo de Debate: <select id="imp-time" class="form-control" style="display:inline-block;width:auto;">' +
                '<option value="120"' + (state.debateSec === 120 ? ' selected' : '') + '>2 min</option>' +
                '<option value="180"' + (state.debateSec === 180 ? ' selected' : '') + '>3 min</option>' +
                '<option value="300"' + (state.debateSec === 300 ? ' selected' : '') + '>5 min</option>' +
              '</select></label>' +
            '</div>' +
            '<div style="margin-bottom:14px;">' +
              '<div style="font-size:0.84rem;font-weight:700;margin-bottom:6px;">Participantes (' + activePlayers.length + ' selecionados):</div>' +
              '<div class="impostor-player-chips">' +
                state.players.map(function (p, idx) {
                  return (
                    '<button type="button" class="btn btn-sm ' + (p.active ? 'btn-gold' : 'btn-ghost') + '" data-imp-toggle="' + idx + '">' +
                      coupleEmblem(p.couple, 'sm') + ' ' + escapeHtml(p.name) + (p.active ? ' ✓' : '') +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
              '<div style="display:flex;gap:8px;margin-top:8px;">' +
                '<input id="imp-guest-name" class="form-control" type="text" placeholder="Adicionar convidado extra..." style="max-width:260px;" />' +
                '<button id="imp-add-guest" class="btn btn-sm" type="button">+ Adicionar</button>' +
              '</div>' +
            '</div>' +
            '<div style="text-align:center;">' +
              '<button id="imp-start" class="btn btn-gold" type="button" style="font-size:1.02rem;padding:12px 24px;">' + ic('spy', 18) + ' Sortear Papéis &amp; Enviar p/ Celulares</button>' +
            '</div>' +
          '</div>'
        );
      } else if (state.phase === 'playing' || state.phase === 'voting') {
        var mm = Math.floor(state.remainingSec / 60);
        var ss = state.remainingSec % 60;
        var clockText = String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
        var voteCount = Object.keys(state.votes).length;

        var passBoxHtml = '';
        if (state.passScreenIdx >= 0 && state.passScreenIdx < activePlayers.length) {
          var pCur = activePlayers[state.passScreenIdx];
          var roleCur = state.assignments[pCur.key];
          passBoxHtml = (
            '<div class="impostor-role-card ' + (state.passScreenRevealed ? (roleCur.isImpostor ? 'is-impostor' : 'is-citizen') : '') + '" style="margin-top:14px;">' +
              '<div class="turn-spotlight-eyebrow">Passar na Tela (' + (state.passScreenIdx + 1) + '/' + activePlayers.length + ')</div>' +
              '<div style="font-size:1.35rem;font-weight:700;margin-bottom:8px;">Vez de: ' + escapeHtml(pCur.name) + '</div>' +
              (!state.passScreenRevealed
                ? '<button id="imp-pass-show" class="btn btn-gold" type="button">' + ic('eye', 15) + ' Mostrar Meu Papel Secreto</button>'
                : (roleCur.isImpostor
                    ? '<div class="sintonia-question" style="color:var(--crimson);">VOCÊ É UM IMPOSTOR!</div>' +
                      '<div class="milestone-note">Categoria: <strong>' + escapeHtml(roleCur.category) + '</strong></div>' +
                      (roleCur.hint ? '<div class="impostor-hint-box">Dica secreta: <strong>' + escapeHtml(roleCur.hint) + '</strong></div>' : '<div class="milestone-note">Sem dica extra — blefe com confiança!</div>') +
                      (roleCur.partnerNames && roleCur.partnerNames.length ? '<div class="impostor-partners-box">Outro(s) impostor(es): <strong>' + escapeHtml(roleCur.partnerNames.join(', ')) + '</strong></div>' : '')
                    : '<div class="sintonia-question" style="color:var(--emerald);">PALAVRA: ' + escapeHtml(roleCur.word) + '</div>' +
                      '<div class="milestone-note">Categoria: <strong>' + escapeHtml(roleCur.category) + '</strong> — dê pistas sem entregar!</div>') +
                  '<div style="margin-top:10px;"><button id="imp-pass-next" class="btn btn-sm" type="button">' + ic('eye-off', 14) + ' Esconder e Próximo</button></div>') +
            '</div>'
          );
        }

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">' +
              'Categoria: ' + escapeHtml(state.wordObj ? state.wordObj.cat : '') + ' • ' +
              (state.impostorMode === 'random' ? 'Impostores: SECRETO (1 a 3)' : state.impostorCount + ' Impostor(es)') +
            '</div>' +
            '<div class="sintonia-question" style="font-size:1.3rem;margin:8px 0;">Começa falando: <strong>' + escapeHtml(state.starterName) + '</strong></div>' +
            '<div id="imp-clock" class="cm-timer-text" style="font-size:2.4rem;margin:8px 0;">' + clockText + '</div>' +
            '<div class="milestone-note">Papéis secretos enviados para os celulares! Votos recebidos: <strong>' + voteCount + ' / ' + activePlayers.length + '</strong></div>' +
            '<div class="taboo-controls" style="margin-top:14px;">' +
              '<button id="imp-timer-toggle" class="btn btn-sm" type="button">' + ic(state.timerRunning ? 'pause' : 'play', 14) + (state.timerRunning ? ' Pausar Tempo' : ' Iniciar Debate') + '</button>' +
              '<button id="imp-pass-btn" class="btn btn-sm btn-ghost" type="button">' + ic('eye', 14) + ' Ver na Tela (sem celular)</button>' +
              (state.phase === 'playing'
                ? '<button id="imp-open-vote" class="btn btn-sm btn-gold" type="button">' + ic('check-circle', 14) + ' Abrir Votação nos Celulares</button>'
                : '<span class="live-vote-pill voted">Votação Aberta nos Celulares!</span>') +
              '<button id="imp-reveal" class="btn btn-red" type="button">' + ic('spy', 15) + ' REVELAR IMPOSTORES!</button>' +
            '</div>' +
            passBoxHtml +
          '</div>'
        );
      } else {
        // reveal
        var voteTally = {};
        Object.keys(state.votes).forEach(function (vk) {
          var tk = state.votes[vk];
          voteTally[tk] = (voteTally[tk] || 0) + 1;
        });
        var tallyRows = activePlayers.map(function (p) {
          return { player: p, votes: voteTally[p.key] || 0, isImp: Boolean(state.assignments[p.key] && state.assignments[p.key].isImpostor) };
        }).sort(function (a, b) { return b.votes - a.votes; });

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Fim da Rodada • Revelação</div>' +
            '<div class="impostor-role-card is-impostor" style="margin:10px 0;">' +
              '<div class="turn-spotlight-eyebrow" style="color:var(--crimson);">' + (state.impostors.length === 1 ? 'O IMPOSTOR ERA:' : 'OS ' + state.impostors.length + ' IMPOSTORES ERAM:') + '</div>' +
              '<div class="sintonia-question" style="font-size:1.6rem;">' +
                state.impostors.map(function (i) { return escapeHtml(i.name); }).join('  •  ') +
              '</div>' +
              '<div class="milestone-note" style="margin-top:6px;">Palavra Secreta: <strong>' + escapeHtml(state.wordObj.word) + '</strong> (' + escapeHtml(state.wordObj.cat) + ') • Dica: “' + escapeHtml(state.wordObj.hint) + '”</div>' +
            '</div>' +
            '<div class="live-votes-strip" style="margin-top:10px;">' +
              tallyRows.map(function (r) {
                return '<span class="live-vote-pill ' + (r.isImp ? 'voted' : '') + '">' + escapeHtml(r.player.name) + ': <strong>' + r.votes + ' voto(s)</strong>' + (r.isImp ? ' (Impostor)' : '') + '</span>';
              }).join('') +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:16px;">' +
              '<button id="imp-score-citizens" class="btn btn-gold" type="button">' + ic('check', 15) + ' Inocentes Venceram (+20 pts)</button>' +
              '<button id="imp-score-impostors" class="btn btn-red" type="button">' + ic('spy', 15) + ' Impostores Venceram (+30 pts)</button>' +
              '<button id="imp-new-round" class="btn" type="button">' + ic('rotate-ccw', 14) + ' Nova Rodada</button>' +
            '</div>' +
            '<div id="imp-fb" class="tv-feedback hidden"></div>' +
          '</div>'
        );
      }

      body.innerHTML = stageHtml;

      body.querySelectorAll('[data-imp-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.impostorMode = this.getAttribute('data-imp-mode');
          render();
        });
      });
      var knowChk = document.getElementById('imp-know');
      if (knowChk) knowChk.addEventListener('change', function () { state.knowEachOther = this.checked; });
      var hintChk = document.getElementById('imp-hint');
      if (hintChk) hintChk.addEventListener('change', function () { state.giveHint = this.checked; });
      var catSel = document.getElementById('imp-cat');
      if (catSel) catSel.addEventListener('change', function () { state.categoryFilter = this.value; });
      var timeSel = document.getElementById('imp-time');
      if (timeSel) timeSel.addEventListener('change', function () { state.debateSec = Number(this.value) || 180; });

      body.querySelectorAll('[data-imp-toggle]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var idx = Number(this.getAttribute('data-imp-toggle'));
          state.players[idx].active = !state.players[idx].active;
          render();
        });
      });

      var addGuestBtn = document.getElementById('imp-add-guest');
      if (addGuestBtn) {
        addGuestBtn.addEventListener('click', function () {
          var inp = document.getElementById('imp-guest-name');
          var name = inp ? inp.value.trim() : '';
          if (!name) return;
          state.players.push({
            key: 'guest:' + state.players.length + ':' + Date.now().toString(36),
            couple: couples[0] || { id: 'guest', name: 'Convidados', emoji: 'star' },
            memberIdx: state.players.length,
            name: name,
            active: true
          });
          render();
        });
      }

      var startBtn = document.getElementById('imp-start');
      if (startBtn) startBtn.addEventListener('click', startRound);
      var timerBtn = document.getElementById('imp-timer-toggle');
      if (timerBtn) timerBtn.addEventListener('click', toggleTimer);

      var passBtn = document.getElementById('imp-pass-btn');
      if (passBtn) passBtn.addEventListener('click', function () {
        state.passScreenIdx = 0;
        state.passScreenRevealed = false;
        render();
      });
      var passShow = document.getElementById('imp-pass-show');
      if (passShow) passShow.addEventListener('click', function () {
        state.passScreenRevealed = true;
        render();
      });
      var passNext = document.getElementById('imp-pass-next');
      if (passNext) passNext.addEventListener('click', function () {
        state.passScreenRevealed = false;
        if (state.passScreenIdx + 1 < activePlayers.length) {
          state.passScreenIdx += 1;
        } else {
          state.passScreenIdx = -1;
        }
        render();
      });

      var voteBtn = document.getElementById('imp-open-vote');
      if (voteBtn) voteBtn.addEventListener('click', function () {
        state.phase = 'voting';
        playSFX('heartbeat');
        render();
      });

      var revBtn = document.getElementById('imp-reveal');
      if (revBtn) revBtn.addEventListener('click', function () {
        stopTimer();
        state.phase = 'reveal';
        playSFX('drumroll');
        render();
      });

      var citBtn = document.getElementById('imp-score-citizens');
      if (citBtn) citBtn.addEventListener('click', function () {
        var impCouples = {};
        state.impostors.forEach(function (i) { impCouples[i.couple.id] = true; });
        var map = {};
        couples.forEach(function (c) { map[c.id] = impCouples[c.id] ? 0 : 20; });
        api.applyGameScores(gameId, map, true);
        playSFX('win');
        var fb = document.getElementById('imp-fb');
        fb.textContent = '+20 pts aplicados às equipes dos Inocentes!';
        fb.classList.remove('hidden');
      });

      var impScoreBtn = document.getElementById('imp-score-impostors');
      if (impScoreBtn) impScoreBtn.addEventListener('click', function () {
        var impCouples = {};
        state.impostors.forEach(function (i) { impCouples[i.couple.id] = true; });
        var map = {};
        couples.forEach(function (c) { map[c.id] = impCouples[c.id] ? 30 : 0; });
        api.applyGameScores(gameId, map, true);
        playSFX('applause');
        var fb = document.getElementById('imp-fb');
        fb.textContent = '+30 pts aplicados às equipes dos Impostores!';
        fb.classList.remove('hidden');
      });

      var newRoundBtn = document.getElementById('imp-new-round');
      if (newRoundBtn) newRoundBtn.addEventListener('click', function () {
        stopTimer();
        state.phase = 'setup';
        render();
      });

      syncImpostor();
    }

    render();
    return function () {
      stopTimer();
    };
  }

  window.PartyGames = {
    mountBuzzer: mountBuzzer,
    mountStop: mountStop,
    mountImpostor: mountImpostor,
    // Exportados para testes unitários
    _helpers: {
      STOP_CLASSIC_10: STOP_CLASSIC_10,
      STOP_CATEGORIES_POOL: STOP_CATEGORIES_POOL,
      IMPOSTOR_WORDS: IMPOSTOR_WORDS,
      computeStopRoundScores: computeStopRoundScores,
      buildImpostorAssignment: buildImpostorAssignment
    }
  };
})();
