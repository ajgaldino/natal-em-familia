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

  function stripAccents(str) {
    return String(str || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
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
  // 1. BOMBA RELÓGIO (BATATA QUENTE DE PALAVRAS)
  // =========================================================
  var BOMB_PROMPTS = [
    'Coisas que existem na geladeira',
    'Palavras que começam com a sílaba CA',
    'Palavras que começam com a sílaba MA',
    'Palavras que começam com a sílaba PA',
    'Palavras que começam com a sílaba BA',
    'Palavras que terminam com -ÃO',
    'Marcas de carro ou moto',
    'Frutas vermelhas ou amarelas',
    'Coisas que cabem no bolso',
    'Coisas encontradas na praia',
    'Sabores de pizza ou sorvete',
    'Animais de 4 patas',
    'Animais que vivem na água',
    'Nomes de países',
    'Cidades brasileiras',
    'Objetos de cozinha',
    'Objetos de banheiro',
    'Roupas ou acessórios',
    'Profissões de uniforme',
    'Esportes com bola',
    'Filmes famosos da Disney/Pixar',
    'Cantores ou bandas brasileiras',
    'Doces de festa de aniversário',
    'Ingredientes de churrasco',
    'Motivos para chegar atrasado',
    'Coisas que têm rodinhas',
    'Coisas que usam bateria ou pilha',
    'Apps ou sites famosos',
    'Instrumentos musicais',
    'Cores em português ou inglês',
    'Nomes próprios com a letra A',
    'Nomes próprios com a letra M',
    'Nomes próprios com a letra J',
    'Coisas que existem em um hospital',
    'Coisas que existem em uma escola',
    'Meios de transporte',
    'Coisas bem geladas',
    'Coisas bem quentes',
    'Super-heróis ou vilões',
    'Desenhos animados clássicos',
    'Comidas típicas de festa junina',
    'Temperos de cozinha',
    'Móveis da casa',
    'Ferramentas de oficina',
    'Coisas que fazem barulho',
    'Coisas redondas',
    'Coisas que têm cheiro forte',
    'Objetos escolares',
    'Presentes comuns de Natal/Ano Novo',
    'Coisas que se quebram fácil',
    'Verbos no infinitivo (ex: correr)',
    'Adjetivos / Elogios',
    'Brincadeiras de infância',
    'Jogos de tabuleiro ou cartas',
    'Bichos que voam',
    'Coisas que têm zíper ou botão',
    'Bebidas (com ou sem álcool)',
    'Coisas encontradas em um supermercado',
    'Lugares para viajar nas férias',
    'Coisas que existem no espaço'
  ];

  function mountBomb(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var deck = shuffle(BOMB_PROMPTS);
    var deckIdx = 0;

    function buildPlayers(mode) {
      var list = [];
      if (mode === 'team') {
        couples.forEach(function (c) {
          list.push({ key: c.id, couple: c, memberIdx: 0, name: c.name, lives: 3 });
        });
      } else {
        couples.forEach(function (c) {
          getCoupleMembers(c).forEach(function (mName, mIdx) {
            list.push({ key: c.id + ':' + mIdx, couple: c, memberIdx: mIdx, name: mName, lives: 3 });
          });
        });
      }
      return list;
    }

    var gp = loadGP(gameId) || {};
    var state = {
      mode: gp.mode === 'team' ? 'team' : 'player', // 'player' | 'team'
      players: buildPlayers(gp.mode === 'team' ? 'team' : 'player'),
      startingLives: Number(gp.startingLives) || 3,
      turnIdx: Number(gp.turnIdx) || 0,
      phase: 'idle', // 'idle' | 'ticking' | 'exploded'
      prompt: deck[0],
      fuseEndAt: 0,
      tickId: null,
      lastTickAt: 0,
      roundNum: Number(gp.roundNum) || 1,
      explodedPlayer: null
    };
    if (Array.isArray(gp.livesList) && gp.livesList.length === state.players.length) {
      state.players.forEach(function (p, i) { p.lives = Number(gp.livesList[i]); });
    } else {
      state.players.forEach(function (p) { p.lives = state.startingLives; });
    }

    function stopClock() {
      if (state.tickId) {
        clearInterval(state.tickId);
        state.tickId = null;
      }
    }

    function nextPrompt() {
      deckIdx = (deckIdx + 1) % deck.length;
      if (deckIdx === 0) deck = shuffle(BOMB_PROMPTS);
      state.prompt = deck[deckIdx];
    }

    function getAliveIdxs() {
      var arr = [];
      state.players.forEach(function (p, idx) {
        if (p.lives > 0) arr.push(idx);
      });
      return arr;
    }

    function passBomb() {
      if (state.phase !== 'ticking') return;
      var alive = getAliveIdxs();
      if (!alive.length) return;
      var pos = alive.indexOf(state.turnIdx);
      state.turnIdx = alive[(pos + 1) % alive.length];
      playSFX('win');
      render();
    }

    function startRound() {
      stopClock();
      var alive = getAliveIdxs();
      if (alive.length < 2) {
        state.players.forEach(function (p) { p.lives = state.startingLives; });
        alive = getAliveIdxs();
      }
      if (alive.indexOf(state.turnIdx) === -1) state.turnIdx = alive[0];
      nextPrompt();
      var secretSec = 15 + Math.floor(Math.random() * 28); // 15s a 42s secreto
      state.fuseEndAt = Date.now() + secretSec * 1000;
      state.phase = 'ticking';
      state.explodedPlayer = null;
      state.lastTickAt = 0;

      state.tickId = setInterval(function () {
        var remMs = state.fuseEndAt - Date.now();
        if (remMs <= 0) {
          stopClock();
          state.phase = 'exploded';
          var victim = state.players[state.turnIdx];
          if (victim) {
            victim.lives = Math.max(0, victim.lives - 1);
            state.explodedPlayer = victim;
          }
          playSFX('buzzer');
          setTimeout(function () { playSFX('airhorn'); }, 220);
          render();
          return;
        }
        var intervalMs = remMs < 5000 ? 280 : (remMs < 11000 ? 520 : 850);
        if (Date.now() - state.lastTickAt >= intervalMs) {
          state.lastTickAt = Date.now();
          playSFX('heartbeat');
        }
      }, 120);

      render();
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'bomb_pass' || state.phase !== 'ticking') return;
      var cur = state.players[state.turnIdx];
      if (!cur) return;
      var sameCouple = act.coupleId === cur.couple.id;
      var sameMember = state.mode === 'team' || Number(act.memberIdx) === cur.memberIdx;
      if (sameCouple && sameMember) passBomb();
    });

    function onKey(e) {
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;
      if (e.code === 'Space' && state.phase === 'ticking') {
        e.preventDefault();
        passBomb();
      }
    }
    document.addEventListener('keydown', onKey);

    function computeTeamRanking() {
      var map = {};
      couples.forEach(function (c) { map[c.id] = { couple: c, lives: 0 }; });
      state.players.forEach(function (p) {
        if (map[p.couple.id]) map[p.couple.id].lives += p.lives;
      });
      return couples.map(function (c) {
        var lv = map[c.id].lives;
        return { couple: c, lives: lv, tieKey: String(lv) };
      }).sort(function (a, b) { return b.lives - a.lives; });
    }

    function render() {
      if (state.phase !== 'ticking') {
        saveGP(gameId, {
          mode: state.mode,
          startingLives: state.startingLives,
          turnIdx: state.turnIdx,
          roundNum: state.roundNum,
          livesList: state.players.map(function (p) { return p.lives; })
        });
      }
      var cur = state.players[state.turnIdx] || state.players[0];
      var stageHtml = '';

      if (state.phase === 'idle') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="bomb-visual">' + ic('bomb', 44) + '</div>' +
            '<div class="sintonia-question">Bomba Relógio! Tempo secreto de 15s a 42s</div>' +
            '<p class="game-desc" style="margin-bottom:14px;">Cada jogador fala 1 palavra do tema e aperta <strong>Passar Bomba!</strong> (Espaço ou no celular).</p>' +
            '<button id="bm-start" class="btn btn-gold" type="button" style="font-size:1.05rem;padding:12px 24px;">' + ic('play', 16) + ' Acender Pavio &amp; Sortear Tema!</button>' +
          '</div>'
        );
      } else if (state.phase === 'ticking') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Rodada ' + state.roundNum + ' • Tema da Bomba</div>' +
            '<div class="sintonia-question" style="font-size:1.45rem;margin-bottom:12px;">“' + escapeHtml(state.prompt) + '”</div>' +
            '<div class="bomb-visual is-ticking">' + ic('bomb', 48) + '</div>' +
            '<div class="turn-spotlight" style="margin:12px auto;">' +
              '<div class="turn-spotlight-eyebrow">Bomba na mão de:</div>' +
              '<div class="turn-spotlight-main">' + coupleEmblem(cur.couple, 'lg') + '<span class="turn-spotlight-person">' + escapeHtml(cur.name) + '</span></div>' +
            '</div>' +
            '<button id="bm-pass" class="btn btn-gold" type="button" style="font-size:1.1rem;padding:14px 28px;">' + ic('arrow-right', 18) + ' PASSAR BOMBA! (Espaço)</button>' +
          '</div>'
        );
      } else {
        var v = state.explodedPlayer;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="bomb-visual is-exploded">BOOM!</div>' +
            '<div class="sintonia-question" style="color:var(--crimson);margin:10px 0;">Explodiu na mão de ' + escapeHtml(v ? v.name : '—') + '!</div>' +
            '<p class="game-desc" style="margin-bottom:14px;">' + (v && v.lives === 0 ? 'Eliminado(a) desta partida!' : 'Perdeu 1 coração!') + '</p>' +
            '<button id="bm-next" class="btn btn-gold" type="button">' + ic('play', 16) + ' Próxima Rodada (Novo Tema)</button>' +
          '</div>'
        );
      }

      var playersHtml = state.players.map(function (p, idx) {
        var isCur = state.phase === 'ticking' && idx === state.turnIdx;
        var hearts = '';
        for (var i = 0; i < state.startingLives; i++) {
          hearts += '<span style="color:' + (i < p.lives ? 'var(--crimson)' : 'var(--text-dim)') + ';">♥</span>';
        }
        return (
          '<div class="tv-couple-pill ' + (isCur ? 'has-val' : '') + '" style="' + (p.lives === 0 ? 'opacity:0.45;' : '') + '">' +
            '<span>' + coupleEmblem(p.couple, 'sm') + ' <strong>' + escapeHtml(p.name) + '</strong></span>' +
            '<span style="font-size:1rem;letter-spacing:2px;">' + hearts + '</span>' +
          '</div>'
        );
      }).join('');

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<label>Modo: <select id="bm-mode" class="form-control" style="display:inline-block;width:auto;">' +
              '<option value="player"' + (state.mode === 'player' ? ' selected' : '') + '>Individual</option>' +
              '<option value="team"' + (state.mode === 'team' ? ' selected' : '') + '>Por Equipe</option>' +
            '</select></label>' +
            '<label>Vidas: <select id="bm-lives" class="form-control" style="display:inline-block;width:auto;">' +
              [1, 2, 3].map(function (l) { return '<option value="' + l + '"' + (state.startingLives === l ? ' selected' : '') + '>' + l + ' ♥</option>'; }).join('') +
            '</select></label>' +
          '</div>' +
          '<button id="bm-reset" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Reiniciar Vidas</button>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head">' +
            '<h4>Vidas Restantes</h4>' +
            '<button id="bm-apply" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
          '</div>' +
          '<div class="tv-couple-pills">' + playersHtml + '</div>' +
          '<div id="bm-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'bomb-tv',
        gameId: gameId,
        phase: state.phase,
        mode: state.mode,
        prompt: state.prompt,
        activeCoupleId: cur ? cur.couple.id : '',
        activeMemberIdx: cur ? cur.memberIdx : 0,
        activeName: cur ? cur.name : '',
        roundKey: 'bm-' + state.roundNum
      });

      document.getElementById('bm-mode').addEventListener('change', function () {
        stopClock();
        state.mode = this.value === 'team' ? 'team' : 'player';
        state.players = buildPlayers(state.mode);
        state.players.forEach(function (p) { p.lives = state.startingLives; });
        state.turnIdx = 0;
        state.phase = 'idle';
        render();
      });
      document.getElementById('bm-lives').addEventListener('change', function () {
        stopClock();
        state.startingLives = Number(this.value) || 3;
        state.players.forEach(function (p) { p.lives = state.startingLives; });
        state.phase = 'idle';
        render();
      });
      document.getElementById('bm-reset').addEventListener('click', function () {
        stopClock();
        state.players.forEach(function (p) { p.lives = state.startingLives; });
        state.roundNum = 1;
        state.phase = 'idle';
        render();
      });
      var stBtn = document.getElementById('bm-start');
      if (stBtn) stBtn.addEventListener('click', startRound);
      var passBtn = document.getElementById('bm-pass');
      if (passBtn) passBtn.addEventListener('click', passBomb);
      var nxtBtn = document.getElementById('bm-next');
      if (nxtBtn) nxtBtn.addEventListener('click', function () { state.roundNum += 1; startRound(); });

      document.getElementById('bm-apply').addEventListener('click', function () {
        applyRankedPodium(gameId, computeTeamRanking());
        var fb = document.getElementById('bm-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return function () {
      stopClock();
      document.removeEventListener('keydown', onKey);
    };
  }

  // =========================================================
  // 2. 2 VERDADES E 1 MENTIRA (TV + CELULAR)
  // =========================================================
  function mountTwoTruths(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var players = [];
    couples.forEach(function (c) {
      getCoupleMembers(c).forEach(function (mName, mIdx) {
        players.push({ key: c.id + ':' + mIdx, couple: c, memberIdx: mIdx, name: mName });
      });
    });

    var gp = loadGP(gameId) || {};
    var state = {
      authorIdx: Number(gp.authorIdx) || 0,
      phase: 'write', // 'write' | 'vote' | 'reveal'
      roundKey: 'tt-0-' + Date.now().toString(36),
      statements: [], // [{ text, isLie }]
      votes: {}, // { voterKey: stmtIdx }
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function startVotePhase(t1, t2, lie) {
      state.statements = shuffle([
        { text: t1, isLie: false },
        { text: t2, isLie: false },
        { text: lie, isLie: true }
      ]);
      state.votes = {};
      state.phase = 'vote';
      playSFX('win');
      render();
    }

    onPhoneAction(function (act) {
      var author = players[state.authorIdx];
      if (!author) return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;

      if (act.actionType === 'two_truths_submit' && state.phase === 'write' && act.payload) {
        if (act.coupleId === author.couple.id && Number(act.memberIdx) === author.memberIdx) {
          var t1 = String(act.payload.t1 || '').trim();
          var t2 = String(act.payload.t2 || '').trim();
          var lie = String(act.payload.lie || '').trim();
          if (t1 && t2 && lie) startVotePhase(t1, t2, lie);
        }
      } else if (act.actionType === 'two_truths_vote' && state.phase === 'vote' && act.payload) {
        var vKey = (act.coupleId || '') + ':' + (Number(act.memberIdx) || 0);
        if (vKey === author.key) return;
        state.votes[vKey] = Number(act.payload.idx);
        playSFX('heartbeat');
        render();
      }
    });

    function revealAndScore() {
      var author = players[state.authorIdx];
      var lieIdx = state.statements.findIndex(function (s) { return s.isLie; });
      Object.keys(state.votes).forEach(function (vk) {
        var voter = players.find(function (p) { return p.key === vk; });
        if (!voter) return;
        if (state.votes[vk] === lieIdx) {
          state.scores[voter.couple.id] = (state.scores[voter.couple.id] || 0) + 5;
        } else if (author) {
          state.scores[author.couple.id] = (state.scores[author.couple.id] || 0) + 5;
        }
      });
      state.phase = 'reveal';
      playSFX('drumroll');
      render();
    }

    function render() {
      saveGP(gameId, { authorIdx: state.authorIdx, scores: state.scores });
      var author = players[state.authorIdx] || players[0];
      var stageHtml = '';

      if (state.phase === 'write') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({ eyebrow: 'Autor da Vez', personName: author.name, couple: author.couple }) +
            '<p class="game-desc" style="margin:10px 0;"><strong>' + escapeHtml(author.name) + '</strong> está escrevendo no celular 2 verdades e 1 mentira...</p>' +
            '<details style="max-width:460px;margin:10px auto 0;text-align:left;">' +
              '<summary class="btn btn-sm btn-ghost">Digitar direto na TV (se estiver sem celular)</summary>' +
              '<div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">' +
                '<input id="tt-t1" class="form-control" type="password" placeholder="Verdade 1 (oculto)" />' +
                '<input id="tt-t2" class="form-control" type="password" placeholder="Verdade 2 (oculto)" />' +
                '<input id="tt-lie" class="form-control" type="password" placeholder="A Mentira (oculto)" />' +
                '<button id="tt-tv-send" class="btn btn-sm btn-gold" type="button">Enviar e Abrir Votação</button>' +
              '</div>' +
            '</details>' +
          '</div>'
        );
      } else if (state.phase === 'vote') {
        var letters = ['A', 'B', 'C'];
        var vCount = Object.keys(state.votes).length;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Qual é a MENTIRA de ' + escapeHtml(author.name) + '? (' + vCount + ' votos)</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;max-width:620px;margin:12px auto;">' +
              state.statements.map(function (s, idx) {
                return '<div class="bluff-option-card"><strong>' + letters[idx] + ')</strong> ' + escapeHtml(s.text) + '</div>';
              }).join('') +
            '</div>' +
            '<button id="tt-reveal" class="btn btn-gold" type="button">' + ic('eye', 16) + ' Revelar Mentira &amp; Pontuar!</button>' +
          '</div>'
        );
      } else {
        var letters2 = ['A', 'B', 'C'];
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Revelação • ' + escapeHtml(author.name) + '</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;max-width:620px;margin:12px auto;">' +
              state.statements.map(function (s, idx) {
                var voters = Object.keys(state.votes).filter(function (vk) { return state.votes[vk] === idx; })
                  .map(function (vk) { var p = players.find(function (pl) { return pl.key === vk; }); return p ? p.name : ''; }).filter(Boolean);
                return (
                  '<div class="bluff-option-card ' + (s.isLie ? 'is-real-ans' : '') + '">' +
                    '<strong>' + letters2[idx] + ')</strong> ' + escapeHtml(s.text) +
                    (s.isLie ? ' <span class="badge-cat" style="margin-left:6px;">MENTIRA!</span>' : '') +
                    (voters.length ? '<div class="milestone-note">Votos: ' + escapeHtml(voters.join(', ')) + '</div>' : '') +
                  '</div>'
                );
              }).join('') +
            '</div>' +
            '<button id="tt-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próximo Jogador</button>' +
          '</div>'
        );
      }

      var ranked = couples.map(function (c) {
        var s = state.scores[c.id] || 0;
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<label>Autor da vez: <select id="tt-author" class="form-control" style="display:inline-block;width:auto;">' +
              players.map(function (p, i) { return '<option value="' + i + '"' + (i === state.authorIdx ? ' selected' : '') + '>' + escapeHtml(p.name) + '</option>'; }).join('') +
            '</select></label>' +
          '</div>' +
          '<button id="tt-reset" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar</button>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar (+5 por acerto / +5 por enganado)</h4><div style="display:flex;gap:8px;"><button id="tt-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="tt-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="tt-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'two-truths-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        author: { coupleId: author.couple.id, memberIdx: author.memberIdx, name: author.name },
        statements: state.phase === 'vote' || state.phase === 'reveal' ? state.statements.map(function (s) { return s.text; }) : []
      });

      document.getElementById('tt-author').addEventListener('change', function () {
        state.authorIdx = Number(this.value) || 0;
        state.phase = 'write';
        state.roundKey = 'tt-' + state.authorIdx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('tt-reset').addEventListener('click', function () {
        couples.forEach(function (c) { state.scores[c.id] = 0; });
        state.authorIdx = 0;
        state.phase = 'write';
        state.roundKey = 'tt-0-' + Date.now().toString(36);
        render();
      });
      var tvSend = document.getElementById('tt-tv-send');
      if (tvSend) tvSend.addEventListener('click', function () {
        var t1 = document.getElementById('tt-t1').value.trim();
        var t2 = document.getElementById('tt-t2').value.trim();
        var lie = document.getElementById('tt-lie').value.trim();
        if (t1 && t2 && lie) startVotePhase(t1, t2, lie);
      });
      var revBtn = document.getElementById('tt-reveal');
      if (revBtn) revBtn.addEventListener('click', revealAndScore);
      var nxtBtn = document.getElementById('tt-next');
      if (nxtBtn) nxtBtn.addEventListener('click', function () {
        state.authorIdx = (state.authorIdx + 1) % players.length;
        state.phase = 'write';
        state.roundKey = 'tt-' + state.authorIdx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('tt-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('tt-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('tt-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('tt-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return null;
  }

  // =========================================================
  // 3. DICIONÁRIO MALUCO (JOGO DO BLEFE)
  // =========================================================
  var BLUFF_WORDS = [
    { word: 'CHAFURDAR', def: 'Atolar-se ou rolar na lama; sujar-se por inteiro.' },
    { word: 'ESDRÚXULO', def: 'Algo muito estranho, esquisito ou fora do comum.' },
    { word: 'PACHORRA', def: 'Calma excessiva; lentidão ou tranquilidade exagerada.' },
    { word: 'INÓPIA', def: 'Falta extrema de recursos; pobreza absoluta.' },
    { word: 'ZUNZUM', def: 'Rumores, cochichos ou falatório baixo entre pessoas.' },
    { word: 'BALBÚRDIA', def: 'Grande confusão, barulho ou desordem generalizada.' },
    { word: 'MEQUETREFE', def: 'Pessoa sem importância, intrometida ou insignificante.' },
    { word: 'SÉQUITO', def: 'Grupo de pessoas que acompanha ou segue alguém importante.' },
    { word: 'TERGIVERSAR', def: 'Dar desculpas ou rodeios para fugir de um assunto direto.' },
    { word: 'PROLIXO', def: 'Quem fala ou escreve usando palavras demais sem ir ao ponto.' },
    { word: 'BELDADE', def: 'Pessoa de beleza extraordinária; formosura.' },
    { word: 'CHILIQUE', def: 'Ataque repentino de raiva, frescura ou drama.' },
    { word: 'DESPICHAR', def: 'Desfazer-se de algo rapidamente ou resolver às pressas.' },
    { word: 'EMBEVECIDO', def: 'Completamente encantado, maravilhado ou extasiado.' },
    { word: 'FANFARRONICE', def: 'Ato de se gabar ou contar vantagem exagerada.' },
    { word: 'GARRIDA', def: 'Pessoa alegre, vistosa e cheia de vivacidade.' },
    { word: 'HODIERNO', def: 'Relativo ao dia de hoje; atual, moderno.' },
    { word: 'IGNÓBIL', def: 'Algo desprezível, sem honra ou de caráter baixo.' },
    { word: 'JOCOSO', def: 'Engraçado, brincalhão ou que provoca riso.' },
    { word: 'LENITIVO', def: 'Aquilo que acalma, alivia uma dor ou consola.' },
    { word: 'MAQUIAVÉLICO', def: 'Cheio de astúcia fria e planos calculistas.' },
    { word: 'NEFANDO', def: 'Algo horrível, indigno ou que causa repulsa.' },
    { word: 'OBNUBILADO', def: 'Com a mente confusa, turva ou sem clareza.' },
    { word: 'PANDEMÔNIO', def: 'Lugar ou situação de barulho e caos absoluto.' },
    { word: 'QUIMERA', def: 'Sonho impossível, ilusão ou fantasia irrealizável.' },
    { word: 'RUTILANTE', def: 'Que brilha intensamente; cintilante e luminoso.' },
    { word: 'SUCINTO', def: 'Expresso em poucas palavras; breve e direto.' },
    { word: 'TACITURNO', def: 'Pessoa calada, fechada e pouco sociável.' },
    { word: 'UBÍQUO', def: 'Que parece estar presente em todos os lugares ao mesmo tempo.' },
    { word: 'VERBORRAGIA', def: 'Falar sem parar dizendo pouco conteúdo útil.' },
    { word: 'XENOFOBIA', def: 'Aversão ou preconceito contra estrangeiros.' },
    { word: 'ZEFIRINO', def: 'Suave e leve como uma brisa de vento.' },
    { word: 'ALVOROÇO', def: 'Agitação repentina causada por susto ou entusiasmo.' },
    { word: 'BOJUDEZ', def: 'Formato arredondado, inchado ou barrigudo.' },
    { word: 'COROLÁRIO', def: 'Consequência natural e lógica de um fato anterior.' },
    { word: 'DÍSCOLO', def: 'Pessoa rebelde, teimosa e difícil de lidar.' },
    { word: 'EFÊMERO', def: 'Algo passageiro que dura muito pouco tempo.' },
    { word: 'FÁTUA', def: 'Pessoa vaidosa, presunçosa e vazia.' },
    { word: 'GLOSAR', def: 'Comentar, criticar ou explicar um texto.' },
    { word: 'HISTRIÃO', def: 'Pessoa exagerada que faz teatro ou palhaçada.' },
    { word: 'IMPERTERRITO', def: 'Quem não se assusta nem se abala diante do perigo.' },
    { word: 'JACTÂNCIA', def: 'Orgulho exagerado e mania de se exibir.' },
    { word: 'LACÔNICO', def: 'Quem responde usando o mínimo possível de palavras.' },
    { word: 'MOROSO', def: 'Que anda ou acontece muito devagar; demorado.' },
    { word: 'NÓDOA', def: 'Mancha difícil de tirar na roupa ou na reputação.' },
    { word: 'OPRÓBRIO', def: 'Grande vergonha pública ou desonra.' },
    { word: 'PERNOSTICO', def: 'Pessoa metida a culta que fala de modo afetado.' },
    { word: 'QUIETUDE', def: 'Estado de paz, silêncio e sossego profundo.' },
    { word: 'RECALCITRANTE', def: 'Que resiste com teimosia e não obedece.' },
    { word: 'SOPORÍFERO', def: 'Algo tão chato ou calmante que dá muito sono.' }
  ];

  function mountBluffDict(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var pool = shuffle(BLUFF_WORDS);
    var gp = loadGP(gameId) || {};
    var state = {
      idx: Number(gp.idx) || 0,
      phase: 'write', // 'write' | 'vote' | 'reveal'
      roundKey: 'bd-0-' + Date.now().toString(36),
      bluffs: {}, // { coupleId: text }
      mixed: [], // [{ id, text, isReal, coupleName }]
      votes: {}, // { coupleId: optId }
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function openVoting() {
      var cur = pool[state.idx];
      var list = [{ id: 'REAL', text: cur.def, isReal: true, coupleName: 'Dicionário Oficial' }];
      couples.forEach(function (c) {
        if (state.bluffs[c.id]) {
          list.push({ id: c.id, text: state.bluffs[c.id], isReal: false, coupleName: c.name });
        }
      });
      state.mixed = shuffle(list);
      state.votes = {};
      state.phase = 'vote';
      playSFX('win');
      render();
    }

    onPhoneAction(function (act) {
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      if (act.actionType === 'bluff_submit' && state.phase === 'write' && act.payload && act.coupleId) {
        var txt = String(act.payload.text || '').trim();
        if (txt) {
          state.bluffs[act.coupleId] = txt;
          playSFX('heartbeat');
          if (couples.every(function (c) { return Boolean(state.bluffs[c.id]); })) {
            openVoting();
          } else {
            render();
          }
        }
      } else if (act.actionType === 'bluff_vote' && state.phase === 'vote' && act.payload && act.coupleId) {
        var optId = String(act.payload.optId || '');
        if (!optId || optId === act.coupleId) return;
        state.votes[act.coupleId] = optId;
        playSFX('heartbeat');
        render();
      }
    });

    function revealRound() {
      Object.keys(state.votes).forEach(function (cid) {
        var picked = state.votes[cid];
        if (picked === 'REAL') {
          state.scores[cid] = (state.scores[cid] || 0) + 10;
        } else if (state.scores[picked] !== undefined) {
          state.scores[picked] = (state.scores[picked] || 0) + 5;
        }
      });
      state.phase = 'reveal';
      playSFX('drumroll');
      render();
    }

    function render() {
      saveGP(gameId, { idx: state.idx, scores: state.scores });
      var cur = pool[state.idx];
      var stageHtml = '';

      if (state.phase === 'write') {
        var pills = couples.map(function (c) {
          var sent = Boolean(state.bluffs[c.id]);
          return '<span class="live-vote-pill ' + (sent ? 'voted' : '') + '">' + coupleEmblem(c, 'sm') + ' ' + escapeHtml(c.name) + ': ' + (sent ? 'Enviou ✓' : 'Inventando...') + '</span>';
        }).join('');
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Palavra Rara #' + (state.idx + 1) + '</div>' +
            '<div class="taboo-word" style="font-size:2.1rem;margin:10px 0;">' + escapeHtml(cur.word) + '</div>' +
            '<p class="game-desc">Cada equipe escreve no celular uma definição falsa convincente!</p>' +
            '<div class="live-votes-strip" style="margin:12px 0;">' + pills + '</div>' +
            '<button id="bd-open-vote" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Misturar &amp; Abrir Votação!</button>' +
          '</div>'
        );
      } else if (state.phase === 'vote') {
        var vCnt = Object.keys(state.votes).length;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Qual é a definição real de ' + escapeHtml(cur.word) + '? (' + vCnt + '/' + couples.length + ' votos)</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;max-width:640px;margin:12px auto;">' +
              state.mixed.map(function (opt, i) {
                return '<div class="bluff-option-card"><strong>' + (i + 1) + ')</strong> ' + escapeHtml(opt.text) + '</div>';
              }).join('') +
            '</div>' +
            '<button id="bd-reveal" class="btn btn-gold" type="button">' + ic('eye', 16) + ' Revelar Definição Real!</button>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Revelação • ' + escapeHtml(cur.word) + '</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;max-width:640px;margin:12px auto;">' +
              state.mixed.map(function (opt, i) {
                var voters = Object.keys(state.votes).filter(function (cid) { return state.votes[cid] === opt.id; })
                  .map(function (cid) { var c = couples.find(function (cp) { return cp.id === cid; }); return c ? c.name : ''; }).filter(Boolean);
                return (
                  '<div class="bluff-option-card ' + (opt.isReal ? 'is-real-ans' : '') + '">' +
                    '<strong>' + (i + 1) + ')</strong> ' + escapeHtml(opt.text) +
                    '<div class="milestone-note">Autor: <strong>' + escapeHtml(opt.coupleName) + '</strong>' + (voters.length ? ' • Votos: ' + escapeHtml(voters.join(', ')) : '') + '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
            '<button id="bd-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próxima Palavra</button>' +
          '</div>'
        );
      }

      var ranked = couples.map(function (c) {
        var s = state.scores[c.id] || 0;
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      body.innerHTML = (
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar do Blefe (+10 real / +5 por enganado)</h4><div style="display:flex;gap:8px;"><button id="bd-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="bd-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="bd-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'bluff-dict-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        word: cur.word,
        options: state.phase === 'vote' || state.phase === 'reveal' ? state.mixed.map(function (o) { return { id: o.id, text: o.text }; }) : []
      });

      var opBtn = document.getElementById('bd-open-vote');
      if (opBtn) opBtn.addEventListener('click', openVoting);
      var rvBtn = document.getElementById('bd-reveal');
      if (rvBtn) rvBtn.addEventListener('click', revealRound);
      var nxBtn = document.getElementById('bd-next');
      if (nxBtn) nxBtn.addEventListener('click', function () {
        state.idx = (state.idx + 1) % pool.length;
        if (state.idx === 0) pool = shuffle(BLUFF_WORDS);
        state.bluffs = {};
        state.votes = {};
        state.phase = 'write';
        state.roundKey = 'bd-' + state.idx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('bd-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('bd-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('bd-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('bd-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return null;
  }

  // =========================================================
  // 4. DESENHO AO VIVO (ESTILO GARTIC TV + CELULAR)
  // =========================================================
  var GARTIC_WORDS = [
    { cat: 'Animal', word: 'Elefante' }, { cat: 'Animal', word: 'Girafa' }, { cat: 'Animal', word: 'Tubarão' },
    { cat: 'Animal', word: 'Canguru' }, { cat: 'Animal', word: 'Pinguim' }, { cat: 'Animal', word: 'Polvo' },
    { cat: 'Animal', word: 'Coruja' }, { cat: 'Animal', word: 'Camelo' }, { cat: 'Animal', word: 'Tartaruga' },
    { cat: 'Animal', word: 'Borboleta' }, { cat: 'Animal', word: 'Sapo' }, { cat: 'Animal', word: 'Jacaré' },
    { cat: 'Animal', word: 'Abelha' }, { cat: 'Animal', word: 'Caranguejo' }, { cat: 'Animal', word: 'Flamingo' },
    { cat: 'Comida', word: 'Pizza' }, { cat: 'Comida', word: 'Hambúrguer' }, { cat: 'Comida', word: 'Sorvete' },
    { cat: 'Comida', word: 'Melancia' }, { cat: 'Comida', word: 'Abacaxi' }, { cat: 'Comida', word: 'Pipoca' },
    { cat: 'Comida', word: 'Bolo de Aniversário' }, { cat: 'Comida', word: 'Cachorro-Quente' }, { cat: 'Comida', word: 'Ovo Frito' },
    { cat: 'Comida', word: 'Banana' }, { cat: 'Comida', word: 'Pão Francês' }, { cat: 'Comida', word: 'Brigadeiro' },
    { cat: 'Objeto', word: 'Bicicleta' }, { cat: 'Objeto', word: 'Guarda-Chuva' }, { cat: 'Objeto', word: 'Violão' },
    { cat: 'Objeto', word: 'Óculos' }, { cat: 'Objeto', word: 'Relógio' }, { cat: 'Objeto', word: 'Tesoura' },
    { cat: 'Objeto', word: 'Chave' }, { cat: 'Objeto', word: 'Martelo' }, { cat: 'Objeto', word: 'Vassoura' },
    { cat: 'Objeto', word: 'Escada' }, { cat: 'Objeto', word: 'Mochila' }, { cat: 'Objeto', word: 'Câmera' },
    { cat: 'Objeto', word: 'Televisão' }, { cat: 'Objeto', word: 'Lâmpada' }, { cat: 'Objeto', word: 'Espelho' },
    { cat: 'Objeto', word: 'Travesseiro' }, { cat: 'Objeto', word: 'Cadeira' }, { cat: 'Objeto', word: 'Panela' },
    { cat: 'Objeto', word: 'Balão' }, { cat: 'Objeto', word: 'Coroa' }, { cat: 'Objeto', word: 'Âncora' },
    { cat: 'Lugar/Cena', word: 'Praia' }, { cat: 'Lugar/Cena', word: 'Igreja' }, { cat: 'Lugar/Cena', word: 'Castelo' },
    { cat: 'Lugar/Cena', word: 'Farol' }, { cat: 'Lugar/Cena', word: 'Montanha-Russa' }, { cat: 'Lugar/Cena', word: 'Acampamento' },
    { cat: 'Lugar/Cena', word: 'Ilha Deserta' }, { cat: 'Lugar/Cena', word: 'Piscina' }, { cat: 'Lugar/Cena', word: 'Hospital' },
    { cat: 'Transporte', word: 'Foguete' }, { cat: 'Transporte', word: 'Avião' }, { cat: 'Transporte', word: 'Submarino' },
    { cat: 'Transporte', word: 'Navio Pirata' }, { cat: 'Transporte', word: 'Helicóptero' }, { cat: 'Transporte', word: 'Trem' },
    { cat: 'Ação/Pessoa', word: 'Astronauta' }, { cat: 'Ação/Pessoa', word: 'Bombeiro' }, { cat: 'Ação/Pessoa', word: 'Palhaço' },
    { cat: 'Ação/Pessoa', word: 'Fantasma' }, { cat: 'Ação/Pessoa', word: 'Robô' }, { cat: 'Ação/Pessoa', word: 'Sereia' },
    { cat: 'Ação/Pessoa', word: 'Pescador' }, { cat: 'Ação/Pessoa', word: 'Surfista' }, { cat: 'Ação/Pessoa', word: 'Mergulhador' },
    { cat: 'Natureza', word: 'Arco-Íris' }, { cat: 'Natureza', word: 'Vulcão' }, { cat: 'Natureza', word: 'Cachoeira' },
    { cat: 'Natureza', word: 'Cacto' }, { cat: 'Natureza', word: 'Estrela Cadente' }, { cat: 'Natureza', word: 'Boneco de Neve' }
  ];

  function mountGartic(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var players = [];
    couples.forEach(function (c) {
      getCoupleMembers(c).forEach(function (mName, mIdx) {
        players.push({ key: c.id + ':' + mIdx, couple: c, memberIdx: mIdx, name: mName });
      });
    });

    var pool = shuffle(GARTIC_WORDS);
    var wordIdx = 0;
    var gp = loadGP(gameId) || {};
    var state = {
      drawerIdx: Number(gp.drawerIdx) || 0,
      phase: 'idle', // 'idle' | 'playing' | 'done'
      roundKey: 'gt-0-' + Date.now().toString(36),
      wordObj: pool[0],
      duration: 60,
      remaining: 60,
      timerId: null,
      strokes: [],
      guesses: [],
      winnerName: '',
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function stopTimer() {
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    }

    function drawStrokeOnCanvas(canvas, stroke) {
      if (!canvas || !stroke || !stroke.points || !stroke.points.length) return;
      var ctx = canvas.getContext('2d');
      var w = canvas.width;
      var h = canvas.height;
      ctx.strokeStyle = stroke.color || '#171a2b';
      ctx.lineWidth = stroke.size || 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      stroke.points.forEach(function (pt, idx) {
        var px = pt[0] * w;
        var py = pt[1] * h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    function replayCanvas() {
      var canvas = document.getElementById('gartic-tv-canvas');
      if (!canvas) return;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      state.strokes.forEach(function (st) { drawStrokeOnCanvas(canvas, st); });
    }

    function markWinner(winnerCoupleId, winnerLabel) {
      var drawer = players[state.drawerIdx];
      state.scores[winnerCoupleId] = (state.scores[winnerCoupleId] || 0) + 10;
      if (drawer && drawer.couple.id !== winnerCoupleId) {
        state.scores[drawer.couple.id] = (state.scores[drawer.couple.id] || 0) + 5;
      }
      state.winnerName = winnerLabel;
      state.phase = 'done';
      stopTimer();
      playSFX('win');
      render();
    }

    onPhoneAction(function (act) {
      if (state.phase !== 'playing') return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      var drawer = players[state.drawerIdx];
      if (act.actionType === 'gartic_stroke' && act.payload && drawer && act.coupleId === drawer.couple.id) {
        state.strokes.push(act.payload);
        drawStrokeOnCanvas(document.getElementById('gartic-tv-canvas'), act.payload);
      } else if (act.actionType === 'gartic_clear' && drawer && act.coupleId === drawer.couple.id) {
        state.strokes = [];
        replayCanvas();
      } else if (act.actionType === 'gartic_guess' && act.payload) {
        var txt = String(act.payload.text || '').trim();
        if (!txt) return;
        state.guesses.unshift({ name: act.memberName || 'Jogador', text: txt });
        if (state.guesses.length > 8) state.guesses.pop();
        if (stripAccents(txt) === stripAccents(state.wordObj.word)) {
          markWinner(act.coupleId, act.memberName || 'Alguém');
        } else {
          var feed = document.getElementById('gartic-guess-feed');
          if (feed) {
            feed.innerHTML = state.guesses.map(function (g) {
              return '<div class="milestone-note"><strong>' + escapeHtml(g.name) + ':</strong> ' + escapeHtml(g.text) + '</div>';
            }).join('');
          }
        }
      }
    });

    function startTurn() {
      stopTimer();
      wordIdx = (wordIdx + 1) % pool.length;
      if (wordIdx === 0) pool = shuffle(GARTIC_WORDS);
      state.wordObj = pool[wordIdx];
      state.strokes = [];
      state.guesses = [];
      state.winnerName = '';
      state.remaining = state.duration;
      state.phase = 'playing';
      state.roundKey = 'gt-' + state.drawerIdx + '-' + Date.now().toString(36);
      playSFX('heartbeat');
      render();

      state.timerId = setInterval(function () {
        state.remaining -= 1;
        var el = document.getElementById('gt-clock');
        if (el) el.textContent = state.remaining + 's';
        if (state.remaining <= 0) {
          stopTimer();
          state.phase = 'done';
          playSFX('buzzer');
          render();
        }
      }, 1000);
    }

    function render() {
      if (state.phase !== 'playing') {
        saveGP(gameId, { drawerIdx: state.drawerIdx, scores: state.scores });
      }
      var drawer = players[state.drawerIdx] || players[0];
      var stageHtml = '';
      if (state.phase === 'idle') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            renderTurnBanner({ eyebrow: 'Desenhista da Vez', personName: drawer.name, couple: drawer.couple }) +
            '<p class="game-desc" style="margin:10px 0;">A palavra secreta vai aparecer no celular de <strong>' + escapeHtml(drawer.name) + '</strong> para desenhar ao vivo na TV!</p>' +
            '<button id="gt-start" class="btn btn-gold" type="button">' + ic('brush', 16) + ' Iniciar Turno (60s)</button>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
              '<span class="turn-spotlight-eyebrow">Desenhando: ' + escapeHtml(drawer.name) + ' • Categoria: ' + escapeHtml(state.wordObj.cat) + '</span>' +
              '<span id="gt-clock" class="cm-timer-text">' + (state.phase === 'done' ? 'Fim!' : state.remaining + 's') + '</span>' +
            '</div>' +
            (state.phase === 'done'
              ? '<div class="emoji-answer-box" style="margin-bottom:10px;">' +
                  (state.winnerName ? ic('trophy', 15) + ' ' + escapeHtml(state.winnerName) + ' acertou! ' : 'Tempo esgotado! ') +
                  'A palavra era: <strong>' + escapeHtml(state.wordObj.word) + '</strong>' +
                '</div>'
              : '') +
            '<div class="gartic-canvas-wrap"><canvas id="gartic-tv-canvas" width="640" height="360"></canvas></div>' +
            '<div id="gartic-guess-feed" style="margin-top:8px;min-height:24px;">' +
              state.guesses.map(function (g) {
                return '<div class="milestone-note"><strong>' + escapeHtml(g.name) + ':</strong> ' + escapeHtml(g.text) + '</div>';
              }).join('') +
            '</div>' +
            '<div class="taboo-controls" style="margin-top:10px;">' +
              (state.phase === 'playing'
                ? couples.map(function (c) {
                    return '<button type="button" class="btn btn-sm btn-ghost" data-gt-win="' + escapeHtml(c.id) + '">Acertou na sala: ' + escapeHtml(c.name) + '</button>';
                  }).join('') +
                  '<button id="gt-stop" class="btn btn-sm btn-red" type="button">Encerrar</button>'
                : '<button id="gt-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próximo Desenhista</button>') +
            '</div>' +
          '</div>'
        );
      }

      var ranked = couples.map(function (c) {
        var s = state.scores[c.id] || 0;
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left"><label>Desenhista: <select id="gt-drawer" class="form-control" style="display:inline-block;width:auto;">' +
            players.map(function (p, i) { return '<option value="' + i + '"' + (i === state.drawerIdx ? ' selected' : '') + '>' + escapeHtml(p.name) + '</option>'; }).join('') +
          '</select></label></div>' +
          '<button id="gt-reset" class="btn btn-sm btn-ghost" type="button">Zerar</button>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar (+10 acertou / +5 desenhista)</h4><div style="display:flex;gap:8px;"><button id="gt-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="gt-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="gt-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      if (state.phase !== 'idle') {
        replayCanvas();
        var tvCanvas = document.getElementById('gartic-tv-canvas');
        if (tvCanvas && state.phase === 'playing') {
          var drawing = false;
          var curPts = [];
          var getPt = function (ev) {
            var r = tvCanvas.getBoundingClientRect();
            return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height];
          };
          tvCanvas.addEventListener('pointerdown', function (ev) {
            drawing = true;
            curPts = [getPt(ev)];
          });
          tvCanvas.addEventListener('pointermove', function (ev) {
            if (!drawing) return;
            curPts.push(getPt(ev));
            if (curPts.length >= 2) {
              var seg = { points: curPts.slice(-2), color: '#171a2b', size: 4 };
              state.strokes.push(seg);
              drawStrokeOnCanvas(tvCanvas, seg);
            }
          });
          window.addEventListener('pointerup', function () { drawing = false; }, { once: true });
        }
      }

      syncGame({
        type: 'gartic-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        drawer: { coupleId: drawer.couple.id, memberIdx: drawer.memberIdx, name: drawer.name },
        category: state.wordObj.cat,
        word: state.phase === 'playing' || state.phase === 'done' ? state.wordObj.word : ''
      });

      document.getElementById('gt-drawer').addEventListener('change', function () {
        stopTimer();
        state.drawerIdx = Number(this.value) || 0;
        state.phase = 'idle';
        render();
      });
      document.getElementById('gt-reset').addEventListener('click', function () {
        stopTimer();
        couples.forEach(function (c) { state.scores[c.id] = 0; });
        state.phase = 'idle';
        render();
      });
      var stBtn = document.getElementById('gt-start');
      if (stBtn) stBtn.addEventListener('click', startTurn);
      var stopBtn = document.getElementById('gt-stop');
      if (stopBtn) stopBtn.addEventListener('click', function () { stopTimer(); state.phase = 'done'; render(); });
      var nxtBtn = document.getElementById('gt-next');
      if (nxtBtn) nxtBtn.addEventListener('click', function () {
        state.drawerIdx = (state.drawerIdx + 1) % players.length;
        state.phase = 'idle';
        render();
      });
      body.querySelectorAll('[data-gt-win]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var cid = this.getAttribute('data-gt-win');
          var cp = couples.find(function (c) { return c.id === cid; });
          markWinner(cid, cp ? cp.name : 'Sala');
        });
      });
      document.getElementById('gt-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('gt-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('gt-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('gt-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return function () { stopTimer(); };
  }

  window.ArcadeGames1 = {
    mountBomb: mountBomb,
    mountTwoTruths: mountTwoTruths,
    mountBluffDict: mountBluffDict,
    mountGartic: mountGartic,
    _helpers: {
      BOMB_PROMPTS: BOMB_PROMPTS,
      BLUFF_WORDS: BLUFF_WORDS,
      GARTIC_WORDS: GARTIC_WORDS
    }
  };
})();
