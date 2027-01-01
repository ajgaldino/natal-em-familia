(function () {
  'use strict';

  function getAPI() { return window.NatalPanelAPI; }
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

  // =========================================================
  // MOTOR PURO: 9 TABULEIROS DE JOGO DA VELHA + BARALHO UNO
  // =========================================================
  var WIN_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function checkMiniBoardWinner(cells) {
    for (var i = 0; i < WIN_LINES.length; i++) {
      var a = WIN_LINES[i][0];
      var b = WIN_LINES[i][1];
      var c = WIN_LINES[i][2];
      if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
        return cells[a]; // 'X' | 'O'
      }
    }
    var allFilled = cells.every(function (v) { return v !== null && v !== undefined; });
    return allFilled ? 'D' : null;
  }

  function createUnoDeck(includeSpecials) {
    var colors = ['red', 'blue', 'green', 'yellow'];
    var deck = [];
    for (var rep = 0; rep < 2; rep++) {
      colors.forEach(function (col) {
        for (var n = 1; n <= 9; n++) {
          deck.push({ kind: 'num', color: col, value: n, label: String(n) });
        }
      });
    }
    if (includeSpecials) {
      for (var w = 0; w < 4; w++) {
        deck.push({ kind: 'wild', color: 'wild', value: 0, label: '★' });
      }
      for (var s = 0; s < 4; s++) {
        deck.push({ kind: 'skip', color: colors[s % 4], value: 0, label: '⊘' });
      }
    }
    return shuffle(deck);
  }

  function createMatchGameState(includeSpecials) {
    var boards = [];
    for (var i = 0; i < 9; i++) {
      boards.push({ cells: [null, null, null, null, null, null, null, null, null], status: null });
    }
    return {
      boards: boards,
      turn: 'X',
      phase: 'draw', // 'draw' | 'place' | 'closed-board' | 'finished'
      drawnCard: null,
      allowedBoards: [],
      deck: createUnoDeck(includeSpecials !== false),
      discardCount: 0,
      xBoards: 0,
      oBoards: 0,
      drawBoards: 0,
      lastMove: null,
      message: 'Vire uma carta de UNO para descobrir em qual tabuleiro jogar!',
      history: []
    };
  }

  function cloneGameSnapshot(g) {
    return {
      boards: g.boards.map(function (b) { return { cells: b.cells.slice(), status: b.status }; }),
      turn: g.turn,
      phase: g.phase,
      drawnCard: g.drawnCard ? Object.assign({}, g.drawnCard) : null,
      allowedBoards: g.allowedBoards.slice(),
      deck: g.deck.slice(),
      discardCount: g.discardCount,
      xBoards: g.xBoards,
      oBoards: g.oBoards,
      drawBoards: g.drawBoards,
      lastMove: g.lastMove ? Object.assign({}, g.lastMove) : null,
      message: g.message
    };
  }

  function recomputeBoardCounts(g) {
    var x = 0;
    var o = 0;
    var d = 0;
    g.boards.forEach(function (b) {
      if (b.status === 'X') x += 1;
      else if (b.status === 'O') o += 1;
      else if (b.status === 'D') d += 1;
    });
    g.xBoards = x;
    g.oBoards = o;
    g.drawBoards = d;
    return x + o + d === 9;
  }

  function drawCardForTurn(g, includeSpecials) {
    if (!g || g.phase === 'finished') return g;
    if (g.phase === 'place') return g;

    if (!g.history) g.history = [];
    g.history.push(cloneGameSnapshot(g));
    if (g.history.length > 40) g.history.shift();

    if (!g.deck || !g.deck.length) {
      g.deck = createUnoDeck(includeSpecials !== false);
    }
    var card = g.deck.pop();
    g.drawnCard = card;
    g.discardCount = (g.discardCount || 0) + 1;

    var openBoards = [];
    for (var i = 0; i < 9; i++) {
      if (g.boards[i].status === null) openBoards.push(i);
    }
    if (!openBoards.length) {
      g.phase = 'finished';
      g.allowedBoards = [];
      g.message = 'Todos os 9 tabuleiros foram encerrados!';
      return g;
    }

    if (card.kind === 'skip') {
      g.allowedBoards = [];
      g.phase = 'draw';
      g.message = 'BLOQUEIO (⊘)! O adversário perdeu a vez — vire outra carta!';
      return g;
    }

    if (card.kind === 'wild') {
      g.allowedBoards = openBoards;
      g.phase = 'place';
      g.message = 'CORINGA (★)! Escolha QUALQUER tabuleiro aberto para jogar!';
      return g;
    }

    var targetIdx = card.value - 1;
    if (targetIdx >= 0 && targetIdx < 9 && g.boards[targetIdx].status === null) {
      g.allowedBoards = [targetIdx];
      g.phase = 'place';
      g.message = 'Carta ' + card.value + '! Marque no Tabuleiro #' + card.value + '.';
    } else {
      g.allowedBoards = [];
      g.phase = 'closed-board';
      g.message = 'Tabuleiro #' + card.value + ' já está fechado! Clique em "Virar Carta" novamente.';
    }
    return g;
  }

  function applyMove(g, boardIdx, cellIdx) {
    if (!g || g.phase !== 'place') return false;
    if (g.allowedBoards.indexOf(boardIdx) === -1) return false;
    var b = g.boards[boardIdx];
    if (!b || b.status !== null) return false;
    if (cellIdx < 0 || cellIdx > 8 || b.cells[cellIdx] !== null) return false;

    if (!g.history) g.history = [];
    g.history.push(cloneGameSnapshot(g));
    if (g.history.length > 40) g.history.shift();

    b.cells[cellIdx] = g.turn;
    g.lastMove = { boardIdx: boardIdx, cellIdx: cellIdx, mark: g.turn };
    var boardResult = checkMiniBoardWinner(b.cells);
    if (boardResult) {
      b.status = boardResult;
    }
    var allClosed = recomputeBoardCounts(g);
    g.allowedBoards = [];

    if (allClosed) {
      g.phase = 'finished';
      g.message = g.xBoards === g.oBoards
        ? 'Fim dos 9 tabuleiros! Empate em ' + g.xBoards + ' a ' + g.oBoards + '!'
        : 'Fim dos 9 tabuleiros! Placar: ' + g.xBoards + ' × ' + g.oBoards + '!';
    } else {
      g.turn = g.turn === 'X' ? 'O' : 'X';
      g.phase = 'draw';
      g.message = (boardResult === 'X' || boardResult === 'O'
        ? 'Tabuleiro #' + (boardIdx + 1) + ' fechado para ' + boardResult + '! '
        : '') + 'Vez de ' + g.turn + ' virar uma carta de UNO.';
    }
    return true;
  }

  function undoLastAction(g) {
    if (!g || !g.history || !g.history.length) return false;
    var snap = g.history.pop();
    g.boards = snap.boards;
    g.turn = snap.turn;
    g.phase = snap.phase;
    g.drawnCard = snap.drawnCard;
    g.allowedBoards = snap.allowedBoards;
    g.deck = snap.deck;
    g.discardCount = snap.discardCount;
    g.xBoards = snap.xBoards;
    g.oBoards = snap.oBoards;
    g.drawBoards = snap.drawBoards;
    g.lastMove = snap.lastMove;
    g.message = snap.message;
    return true;
  }

  // =========================================================
  // CHAVEAMENTO ADAPTATIVO (2 A 8 PARTICIPANTES / EQUIPES)
  // =========================================================
  function buildRoundRobinSchedule(couples, useIndividualBatteries) {
    var pairs = [];
    for (var i = 0; i < couples.length; i++) {
      for (var j = i + 1; j < couples.length; j++) {
        pairs.push([i, j]);
      }
    }
    var maxMembers = useIndividualBatteries
      ? couples.reduce(function (mx, c) { return Math.max(mx, getCoupleMembers(c).length); }, 1)
      : 1;

    var matches = [];
    var num = 1;
    for (var g = 0; g < maxMembers; g++) {
      var pfx = g === 0 ? 'rr-' : ('rr' + g + '-');
      var gLbl = !useIndividualBatteries
        ? 'Todos × Todos (Por Equipe)'
        : (maxMembers === 1
            ? 'Rodada Individual'
            : (maxMembers === 2 ? (g === 0 ? 'Homens × Homens' : 'Mulheres × Mulheres') : ('Bateria ' + (g + 1))));
      pairs.forEach(function (p, idx) {
        matches.push({
          id: pfx + idx,
          shortLabel: 'J' + num,
          label: 'Partida ' + (num++),
          groupIdx: g,
          groupLabel: gLbl,
          a: couples[p[0]],
          b: couples[p[1]]
        });
      });
    }
    return matches;
  }

  function computeRoundRobinRanking(couples, matches, results, boards) {
    var map = {};
    couples.forEach(function (c) {
      map[c.id] = {
        couple: c,
        pts: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        boardsWon: 0,
        boardsLost: 0,
        boardsDiff: 0
      };
    });

    matches.forEach(function (m) {
      var res = results[m.id];
      var b = boards[m.id];
      if (b) {
        var ba = Number(b.a) || 0;
        var bb = Number(b.b) || 0;
        map[m.a.id].boardsWon += ba;
        map[m.a.id].boardsLost += bb;
        map[m.b.id].boardsWon += bb;
        map[m.b.id].boardsLost += ba;
      }
      if (!res) return;
      if (res === 'draw') {
        map[m.a.id].pts += 1;
        map[m.b.id].pts += 1;
        map[m.a.id].draws += 1;
        map[m.b.id].draws += 1;
      } else if (res === m.a.id) {
        map[m.a.id].pts += 3;
        map[m.a.id].wins += 1;
        map[m.b.id].losses += 1;
      } else if (res === m.b.id) {
        map[m.b.id].pts += 3;
        map[m.b.id].wins += 1;
        map[m.a.id].losses += 1;
      }
    });

    var list = couples.map(function (c) {
      var item = map[c.id];
      item.boardsDiff = item.boardsWon - item.boardsLost;
      item.tieKey = [item.pts, item.wins, item.boardsWon, item.boardsDiff].join(':');
      return item;
    });

    list.sort(function (a, b) {
      if (b.pts !== a.pts) return b.pts - a.pts;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.boardsWon !== a.boardsWon) return b.boardsWon - a.boardsWon;
      return b.boardsDiff - a.boardsDiff;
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

  function buildKnockoutBracket(entrants) {
    var n = entrants.length;
    if (n < 2) return { matches: [], rounds: [] };

    // 2 participantes: Melhor de 3 (Final direta)
    if (n === 2) {
      var matches2 = [
        { id: 'ko-f1', round: 1, roundLabel: 'Final • Jogo 1', label: 'Final (Jogo 1)', aSeed: entrants[0], bSeed: entrants[1], nextWin: null, nextLose: null },
        { id: 'ko-f2', round: 1, roundLabel: 'Final • Jogo 2', label: 'Final (Jogo 2)', aSeed: entrants[1], bSeed: entrants[0], nextWin: null, nextLose: null },
        { id: 'ko-f3', round: 1, roundLabel: 'Final • Jogo 3 (Desempate)', label: 'Final (Jogo 3)', aSeed: entrants[0], bSeed: entrants[1], nextWin: null, nextLose: null }
      ];
      return { matches: matches2, rounds: [{ num: 1, title: 'Melhor de 3 (Final)', matchIds: ['ko-f1', 'ko-f2', 'ko-f3'] }], bestOf3: true };
    }

    // 3 participantes: Semifinal (#2 vs #3) + Final (#1 aguarda de folga)
    if (n === 3) {
      var matches3 = [
        { id: 'ko-sf1', round: 1, roundLabel: 'Semifinal', label: 'Semifinal (#2 × #3)', aSeed: entrants[1], bSeed: entrants[2], nextWin: { matchId: 'ko-fin', slot: 'b' }, nextLose: null },
        { id: 'ko-fin', round: 2, roundLabel: 'Grande Final', label: 'Grande Final (#1 × Venc. Semi)', aSeed: entrants[0], bSeed: null, nextWin: null, nextLose: null }
      ];
      return {
        matches: matches3,
        rounds: [
          { num: 1, title: 'Semifinal (#1 Folga)', matchIds: ['ko-sf1'] },
          { num: 2, title: 'Grande Final', matchIds: ['ko-fin'] }
        ]
      };
    }

    // 4 participantes: 2 Semis + 3º Lugar + Grande Final
    if (n === 4) {
      var matches4 = [
        { id: 'ko-sf1', round: 1, roundLabel: 'Semifinal 1', label: 'Semifinal 1', aSeed: entrants[0], bSeed: entrants[3], nextWin: { matchId: 'ko-fin', slot: 'a' }, nextLose: { matchId: 'ko-3p', slot: 'a' } },
        { id: 'ko-sf2', round: 1, roundLabel: 'Semifinal 2', label: 'Semifinal 2', aSeed: entrants[1], bSeed: entrants[2], nextWin: { matchId: 'ko-fin', slot: 'b' }, nextLose: { matchId: 'ko-3p', slot: 'b' } },
        { id: 'ko-3p', round: 2, roundLabel: 'Disputa 3º Lugar', label: 'Disputa 3º Lugar', aSeed: null, bSeed: null, nextWin: null, nextLose: null },
        { id: 'ko-fin', round: 2, roundLabel: 'Grande Final', label: 'Grande Final', aSeed: null, bSeed: null, nextWin: null, nextLose: null }
      ];
      return {
        matches: matches4,
        rounds: [
          { num: 1, title: 'Semifinais', matchIds: ['ko-sf1', 'ko-sf2'] },
          { num: 2, title: 'Finais (3º Lugar & Final)', matchIds: ['ko-3p', 'ko-fin'] }
        ]
      };
    }

    // 5 a 8 participantes: Chave de 8 com BYEs automáticos para os cabeças de chave
    var sfPairs = [
      { sfId: 'ko-sf1', slots: [{ qfId: 'ko-qf1', pair: [0, 7] }, { qfId: 'ko-qf2', pair: [3, 4] }] },
      { sfId: 'ko-sf2', slots: [{ qfId: 'ko-qf3', pair: [1, 6] }, { qfId: 'ko-qf4', pair: [2, 5] }] }
    ];
    var qfMatches = [];
    var sfMatches = [
      { id: 'ko-sf1', round: 2, roundLabel: 'Semifinal 1', label: 'Semifinal 1', aSeed: null, bSeed: null, nextWin: { matchId: 'ko-fin', slot: 'a' }, nextLose: { matchId: 'ko-3p', slot: 'a' } },
      { id: 'ko-sf2', round: 2, roundLabel: 'Semifinal 2', label: 'Semifinal 2', aSeed: null, bSeed: null, nextWin: { matchId: 'ko-fin', slot: 'b' }, nextLose: { matchId: 'ko-3p', slot: 'b' } }
    ];
    var qfIds = [];

    sfPairs.forEach(function (group, gIdx) {
      var sfMatch = sfMatches[gIdx];
      group.slots.forEach(function (s, sIdx) {
        var idxA = s.pair[0];
        var idxB = s.pair[1];
        var entA = entrants[idxA] || null;
        var entB = entrants[idxB] || null;
        var targetSlot = sIdx === 0 ? 'a' : 'b';
        if (entA && entB) {
          qfMatches.push({
            id: s.qfId,
            round: 1,
            roundLabel: 'Quartas de Final',
            label: 'Quarta ' + (qfMatches.length + 1),
            aSeed: entA,
            bSeed: entB,
            nextWin: { matchId: group.sfId, slot: targetSlot },
            nextLose: null
          });
          qfIds.push(s.qfId);
        } else if (entA) {
          if (targetSlot === 'a') sfMatch.aSeed = entA;
          else sfMatch.bSeed = entA;
        }
      });
    });

    var finMatches = [
      { id: 'ko-3p', round: 3, roundLabel: 'Disputa 3º Lugar', label: 'Disputa 3º Lugar', aSeed: null, bSeed: null, nextWin: null, nextLose: null },
      { id: 'ko-fin', round: 3, roundLabel: 'Grande Final', label: 'Grande Final', aSeed: null, bSeed: null, nextWin: null, nextLose: null }
    ];

    return {
      matches: qfMatches.concat(sfMatches).concat(finMatches),
      rounds: [
        { num: 1, title: 'Quartas de Final (' + qfIds.length + ' jogo' + (qfIds.length === 1 ? '' : 's') + ')', matchIds: qfIds },
        { num: 2, title: 'Semifinais', matchIds: ['ko-sf1', 'ko-sf2'] },
        { num: 3, title: 'Finais (3º Lugar & Final)', matchIds: ['ko-3p', 'ko-fin'] }
      ]
    };
  }

  function resolveKnockoutMatches(bracket, results) {
    var byId = {};
    var resolved = bracket.matches.map(function (m) {
      var copy = Object.assign({}, m, {
        a: m.aSeed || null,
        b: m.bSeed || null
      });
      byId[copy.id] = copy;
      return copy;
    });

    resolved.forEach(function (m) {
      var winId = results[m.id];
      if (!winId || !m.a || !m.b) return;
      var winner = winId === m.a.id ? m.a : (winId === m.b.id ? m.b : null);
      var loser = winner ? (winner.id === m.a.id ? m.b : m.a) : null;
      if (winner && m.nextWin && byId[m.nextWin.matchId]) {
        byId[m.nextWin.matchId][m.nextWin.slot] = winner;
      }
      if (loser && m.nextLose && byId[m.nextLose.matchId]) {
        byId[m.nextLose.matchId][m.nextLose.slot] = loser;
      }
    });

    return { matches: resolved, byId: byId };
  }

  function computeKnockoutRanking(entrants, bracket, results, boards) {
    var resInfo = resolveKnockoutMatches(bracket, results);
    var stats = {};
    entrants.forEach(function (e, idx) {
      stats[e.id] = { couple: e.couple, entrant: e, seed: idx, wins: 0, boardsWon: 0, boardsLost: 0, placement: 99 };
    });

    resInfo.matches.forEach(function (m) {
      var b = boards[m.id];
      if (b && m.a && m.b) {
        stats[m.a.id].boardsWon += Number(b.a) || 0;
        stats[m.a.id].boardsLost += Number(b.b) || 0;
        stats[m.b.id].boardsWon += Number(b.b) || 0;
        stats[m.b.id].boardsLost += Number(b.a) || 0;
      }
      var wId = results[m.id];
      if (wId && stats[wId]) stats[wId].wins += 1;
    });

    if (bracket.bestOf3) {
      var list2 = entrants.map(function (e) { return stats[e.id]; }).sort(function (a, b) {
        if (b.wins !== a.wins) return b.wins - a.wins;
        return (b.boardsWon - b.boardsLost) - (a.boardsWon - a.boardsLost);
      });
      list2.forEach(function (it, idx) {
        it.rank = idx > 0 && it.wins === list2[idx - 1].wins && it.boardsWon === list2[idx - 1].boardsWon ? list2[idx - 1].rank : idx + 1;
        it.pts = it.wins * 3;
        it.tieKey = it.wins + ':' + it.boardsWon;
      });
      return list2;
    }

    var fin = resInfo.byId['ko-fin'];
    if (fin && results['ko-fin'] && fin.a && fin.b) {
      var finW = results['ko-fin'];
      var finL = finW === fin.a.id ? fin.b.id : fin.a.id;
      if (stats[finW]) stats[finW].placement = 1;
      if (stats[finL]) stats[finL].placement = 2;
    }
    var m3 = resInfo.byId['ko-3p'];
    if (m3 && results['ko-3p'] && m3.a && m3.b) {
      var w3 = results['ko-3p'];
      var l3 = w3 === m3.a.id ? m3.b.id : m3.a.id;
      if (stats[w3]) stats[w3].placement = 3;
      if (stats[l3]) stats[l3].placement = 4;
    }
    var sf1 = resInfo.byId['ko-sf1'];
    if (entrants.length === 3 && sf1 && results['ko-sf1'] && sf1.a && sf1.b) {
      var lsf = results['ko-sf1'] === sf1.a.id ? sf1.b.id : sf1.a.id;
      if (stats[lsf]) stats[lsf].placement = 3;
    }

    var list = entrants.map(function (e) { return stats[e.id]; }).sort(function (a, b) {
      if (a.placement !== b.placement) return a.placement - b.placement;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.boardsWon - a.boardsWon;
    });

    list.forEach(function (it, idx) {
      it.rank = idx + 1;
      it.pts = it.wins * 3;
      it.tieKey = it.placement + ':' + it.wins + ':' + it.boardsWon;
    });
    return list;
  }

  // =========================================================
  // MONTAGEM NA TV (TABULEIRO ONLINE + CHAVEAMENTO ADAPTATIVO)
  // =========================================================
  function mountUnoTTT(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var game = api.getGameById(gameId);
    var storageKey = 'natal_v2_uno_ttt_v3_' + gameId;

    var defaultFormat = couples.length >= 4 ? 'knockout' : 'round-robin';

    function loadSaved() {
      try {
        var raw = localStorage.getItem(storageKey);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch (e) {}
      return api && api.loadGameProgress ? api.loadGameProgress(gameId) : null;
    }

    var saved = loadSaved();
    var state = {
      format: (saved && (saved.format === 'knockout' || saved.format === 'round-robin')) ? saved.format : defaultFormat,
      playMode: (saved && saved.playMode === 'physical') ? 'physical' : 'online',
      includeSpecials: saved && typeof saved.includeSpecials === 'boolean' ? saved.includeSpecials : true,
      useBatteries: saved && typeof saved.useBatteries === 'boolean' ? saved.useBatteries : (couples.length <= 3 && couples.some(function (c) { return getCoupleMembers(c).length >= 2; })),
      seedOrder: (saved && Array.isArray(saved.seedOrder) && saved.seedOrder.length === couples.length) ? saved.seedOrder : couples.map(function (c) { return c.id; }),
      results: (saved && saved.results) || {},
      boards: (saved && saved.boards) || {},
      matchGames: (saved && saved.matchGames) || {},
      swapped: (saved && saved.swapped) || {},
      activeStep: (saved && saved.activeStep) || '',
      timerSec: 180,
      timerRunning: false,
      timerId: null
    };

    function saveAll() {
      var snap = {
        format: state.format,
        playMode: state.playMode,
        includeSpecials: state.includeSpecials,
        useBatteries: state.useBatteries,
        seedOrder: state.seedOrder,
        results: state.results,
        boards: state.boards,
        matchGames: state.matchGames,
        swapped: state.swapped,
        activeStep: state.activeStep
      };
      try {
        localStorage.setItem(storageKey, JSON.stringify(snap));
      } catch (e) {}
      if (api && api.saveGameProgress) api.saveGameProgress(gameId, snap);
    }

    function stopTimer() {
      state.timerRunning = false;
      if (state.timerId) {
        clearInterval(state.timerId);
        state.timerId = null;
      }
    }

    function getSeededCouples() {
      var byId = {};
      couples.forEach(function (c) { byId[c.id] = c; });
      var ordered = state.seedOrder.map(function (id) { return byId[id]; }).filter(Boolean);
      couples.forEach(function (c) {
        if (ordered.indexOf(c) === -1) ordered.push(c);
      });
      return ordered;
    }

    function getMemberInfo(couple, groupIdx) {
      if (!couple) return { memberIdx: 0, memberName: '—' };
      var members = getCoupleMembers(couple);
      if (members.length <= 1) return { memberIdx: 0, memberName: members[0] };
      if (members.length === 2 && state.useBatteries) {
        var idx = state.swapped[couple.id] ? (groupIdx === 0 ? 1 : 0) : groupIdx;
        return { memberIdx: idx % members.length, memberName: members[idx % members.length] };
      }
      if (!state.useBatteries) return { memberIdx: 0, memberName: couple.name };
      var gIdx = groupIdx % members.length;
      return { memberIdx: gIdx, memberName: members[gIdx] };
    }

    function getCurrentTournament() {
      var seeded = getSeededCouples();
      if (state.format === 'knockout') {
        var entrants = seeded.map(function (c) {
          var mems = getCoupleMembers(c);
          return {
            id: c.id,
            name: c.name,
            couple: c,
            memberIdx: 0,
            memberName: mems.length === 1 ? mems[0] : c.name
          };
        });
        var bracket = buildKnockoutBracket(entrants);
        var resolved = resolveKnockoutMatches(bracket, state.results);
        var ranked = computeKnockoutRanking(entrants, bracket, state.results, state.boards);
        return {
          mode: 'knockout',
          entrants: entrants,
          bracket: bracket,
          matches: resolved.matches,
          byId: resolved.byId,
          ranked: ranked
        };
      }

      var rrMatches = buildRoundRobinSchedule(seeded, state.useBatteries).map(function (m) {
        var infoA = getMemberInfo(m.a, m.groupIdx);
        var infoB = getMemberInfo(m.b, m.groupIdx);
        return Object.assign({}, m, {
          aEntrant: { id: m.a.id, couple: m.a, memberIdx: infoA.memberIdx, memberName: infoA.memberName },
          bEntrant: { id: m.b.id, couple: m.b, memberIdx: infoB.memberIdx, memberName: infoB.memberName }
        });
      });
      var rrRanked = computeRoundRobinRanking(seeded, rrMatches, state.results, state.boards);
      return {
        mode: 'round-robin',
        matches: rrMatches,
        ranked: rrRanked
      };
    }

    function ensureMatchGame(matchId) {
      if (!state.matchGames[matchId]) {
        state.matchGames[matchId] = createMatchGameState(state.includeSpecials);
      }
      return state.matchGames[matchId];
    }

    function getMatchPlayers(match) {
      if (state.format === 'knockout') {
        return { a: match.a, b: match.b };
      }
      return { a: match.aEntrant, b: match.bEntrant };
    }

    function recordMatchWinner(matchId, winVal, mg) {
      state.results[matchId] = winVal;
      if (mg) {
        state.boards[matchId] = { a: mg.xBoards || 0, b: mg.oBoards || 0 };
      }
      stopTimer();
      playSFX('win');
      saveAll();
    }

    onPhoneAction(function (act) {
      if (state.playMode !== 'online') return;
      if (act.actionType !== 'uno_ttt_draw' && act.actionType !== 'uno_ttt_move') return;
      var t = getCurrentTournament();
      var curMatch = t.matches.find(function (m) { return m.id === state.activeStep; });
      if (!curMatch) return;
      var players = getMatchPlayers(curMatch);
      if (!players.a || !players.b) return;
      if (act.roundKey && act.roundKey !== 'uttt-' + curMatch.id) return;

      var mg = ensureMatchGame(curMatch.id);
      var activePlayer = mg.turn === 'X' ? players.a : players.b;
      var isSameCouple = act.coupleId === activePlayer.couple.id;
      var isSameMember = !state.useBatteries || getCoupleMembers(activePlayer.couple).length <= 1 || Number(act.memberIdx) === activePlayer.memberIdx;
      if (!isSameCouple || !isSameMember) return;

      if (act.actionType === 'uno_ttt_draw') {
        drawCardForTurn(mg, state.includeSpecials);
        playSFX(mg.drawnCard && mg.drawnCard.kind === 'skip' ? 'buzzer' : 'heartbeat');
        state.boards[curMatch.id] = { a: mg.xBoards, b: mg.oBoards };
        saveAll();
        render();
      } else if (act.actionType === 'uno_ttt_move' && act.payload) {
        var bIdx = Number(act.payload.boardIdx);
        var cIdx = Number(act.payload.cellIdx);
        var prevSum = mg.xBoards + mg.oBoards + mg.drawBoards;
        if (applyMove(mg, bIdx, cIdx)) {
          var newSum = mg.xBoards + mg.oBoards + mg.drawBoards;
          playSFX(newSum > prevSum ? 'win' : 'applause');
          state.boards[curMatch.id] = { a: mg.xBoards, b: mg.oBoards };
          if (mg.phase === 'finished') {
            var autoRes = mg.xBoards > mg.oBoards ? players.a.couple.id : (mg.oBoards > mg.xBoards ? players.b.couple.id : 'draw');
            if (state.format === 'round-robin' || autoRes !== 'draw') {
              state.results[curMatch.id] = autoRes;
            }
          }
          saveAll();
          render();
        }
      }
    });

    function renderUnoCardHtml(card) {
      if (!card) {
        return (
          '<div class="uttt-uno-card color-back">' +
            '<div class="uttt-uno-oval">UNO</div>' +
          '</div>'
        );
      }
      return (
        '<div class="uttt-uno-card color-' + escapeHtml(card.color) + '">' +
          '<span class="uttt-uno-corner top">' + escapeHtml(card.label) + '</span>' +
          '<div class="uttt-uno-oval">' + escapeHtml(card.label) + '</div>' +
          '<span class="uttt-uno-corner bot">' + escapeHtml(card.label) + '</span>' +
        '</div>'
      );
    }

    function renderSuperGridHtml(mg) {
      return (
        '<div class="uttt-super-grid">' +
          mg.boards.map(function (b, bIdx) {
            var isAllowed = mg.phase === 'place' && mg.allowedBoards.indexOf(bIdx) !== -1 && b.status === null;
            var statusCls = b.status === 'X' ? 'is-won-x' : (b.status === 'O' ? 'is-won-o' : (b.status === 'D' ? 'is-draw' : ''));
            return (
              '<div class="uttt-mini-board ' + (isAllowed ? 'is-allowed' : '') + ' ' + statusCls + '">' +
                '<div class="uttt-board-num">#' + (bIdx + 1) + '</div>' +
                (b.status
                  ? '<div class="uttt-board-overlay">' + (b.status === 'D' ? '=' : b.status) + '</div>'
                  : '') +
                '<div class="uttt-mini-cells">' +
                  b.cells.map(function (val, cIdx) {
                    var canClick = isAllowed && val === null;
                    var isLast = mg.lastMove && mg.lastMove.boardIdx === bIdx && mg.lastMove.cellIdx === cIdx;
                    return (
                      '<button type="button" class="uttt-cell ' + (val ? 'mark-' + val : '') + (isLast ? ' is-last' : '') + '" ' +
                        (canClick ? 'data-uttt-cell="' + bIdx + ':' + cIdx + '"' : 'disabled') + '>' +
                        escapeHtml(val || '') +
                      '</button>'
                    );
                  }).join('') +
                '</div>' +
              '</div>'
            );
          }).join('') +
        '</div>'
      );
    }

    function render() {
      var t = getCurrentTournament();
      var matches = t.matches;
      var validSteps = matches.map(function (m) { return m.id; }).concat(['podium']);
      if (validSteps.indexOf(state.activeStep) === -1) {
        var firstOpen = matches.find(function (m) { return !state.results[m.id] && getMatchPlayers(m).a && getMatchPlayers(m).b; });
        state.activeStep = firstOpen ? firstOpen.id : (matches[0] ? matches[0].id : 'podium');
      }

      var curMatch = matches.find(function (m) { return m.id === state.activeStep; }) || null;
      var players = curMatch ? getMatchPlayers(curMatch) : null;
      var hasBothPlayers = Boolean(players && players.a && players.b);
      var mg = (curMatch && state.playMode === 'online') ? ensureMatchGame(curMatch.id) : null;

      // Stepper / Chaveamento visual
      var bracketHtml = '';
      if (t.mode === 'knockout') {
        bracketHtml = (
          '<div class="uttt-bracket-grid">' +
            t.bracket.rounds.filter(function (r) { return r.matchIds.length > 0; }).map(function (r) {
              return (
                '<div class="uttt-bracket-col">' +
                  '<div class="uttt-bracket-head">' + escapeHtml(r.title) + '</div>' +
                  r.matchIds.map(function (mid) {
                    var m = t.byId[mid];
                    if (!m) return '';
                    var winId = state.results[m.id];
                    var isCur = state.activeStep === m.id;
                    return (
                      '<button type="button" class="uttt-bracket-card ' + (isCur ? 'is-active' : '') + (winId ? ' is-done' : '') + '" data-uttt-step="' + m.id + '">' +
                        '<div class="uttt-bc-title">' + escapeHtml(m.label) + (winId ? ' ✓' : '') + '</div>' +
                        '<div class="uttt-bc-team ' + (m.a && winId === m.a.id ? 'is-winner' : '') + '">' + (m.a ? coupleEmblem(m.a.couple, 'sm') + ' ' + escapeHtml(m.a.memberName) : 'A definir') + '</div>' +
                        '<div class="uttt-bc-team ' + (m.b && winId === m.b.id ? 'is-winner' : '') + '">' + (m.b ? coupleEmblem(m.b.couple, 'sm') + ' ' + escapeHtml(m.b.memberName) : 'A definir') + '</div>' +
                      '</button>'
                    );
                  }).join('') +
                '</div>'
              );
            }).join('') +
          '</div>'
        );
      } else {
        bracketHtml = (
          '<div class="cm-stepper" style="grid-template-columns:repeat(auto-fit,minmax(120px,1fr));margin-bottom:12px;">' +
            matches.map(function (m) {
              var p = getMatchPlayers(m);
              var isCur = state.activeStep === m.id;
              var isDone = Boolean(state.results[m.id]);
              return (
                '<button type="button" class="cm-step-pill ' + (isCur ? 'current' : (isDone ? 'cleared' : '')) + '" data-uttt-step="' + m.id + '" style="cursor:pointer;">' +
                  '<strong>' + escapeHtml(m.shortLabel) + (isDone ? ' ✓' : '') + '</strong>' +
                  escapeHtml(p.a.memberName) + ' × ' + escapeHtml(p.b.memberName) +
                '</button>'
              );
            }).join('') +
            '<button type="button" class="cm-step-pill ' + (state.activeStep === 'podium' ? 'current' : '') + '" data-uttt-step="podium" style="cursor:pointer;">' +
              '<strong>Pódio</strong>Ranking' +
            '</button>' +
          '</div>'
        );
      }

      var stageHtml = '';
      if (state.activeStep === 'podium' || !curMatch) {
        var preset = [30, 20, 10];
        var top3 = t.ranked.slice(0, 3);
        var extra = t.ranked.slice(3);
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="tv-round-bar-head" style="margin-bottom:12px;">' +
              '<h4>Pódio Final — Super Jogo da Velha UNO</h4>' +
              '<button id="uttt-apply-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Aplicar Pódio (30/20/10) no Placar Geral</button>' +
            '</div>' +
            '<div class="podium-grid">' +
              top3.map(function (item, idx) {
                var pts = preset[idx] || 0;
                return (
                  '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
                    '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
                    '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:6px;">' + coupleEmblem(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
                    '<div class="podium-pts">' + item.wins + (item.wins === 1 ? ' vitória' : ' vitórias') + '</div>' +
                    '<div class="couple-wins">Jogos fechados: ' + item.boardsWon + '<br /><strong>+' + pts + ' pts no Geral</strong></div>' +
                  '</div>'
                );
              }).join('') +
              (extra.length
                ? '<div class="podium-extra-list">' + extra.map(function (item) {
                    return '<div class="podium-extra-row"><span><strong>' + item.rank + 'º</strong> ' + coupleEmblem(item.couple, 'sm') + ' ' + escapeHtml(item.couple.name) + '</span><span>' + item.wins + 'V • ' + item.boardsWon + ' tabuleiros</span></div>';
                  }).join('') + '</div>'
                : '') +
            '</div>' +
            '<div id="uttt-fb" class="tv-feedback hidden"></div>' +
          '</div>'
        );
      } else if (!hasBothPlayers) {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(curMatch.label) + '</div>' +
            '<div class="sintonia-question">Aguardando definição das partidas anteriores!</div>' +
            '<p class="game-desc">Conclua os confrontos anteriores do chaveamento para liberar esta partida.</p>' +
          '</div>'
        );
      } else if (state.playMode === 'online') {
        var res = state.results[curMatch.id];
        var turnName = mg.turn === 'X' ? players.a.memberName : players.b.memberName;
        var mm = Math.floor(state.timerSec / 60);
        var ss = state.timerSec % 60;
        var clockStr = String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');

        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="uttt-match-banner">' +
              '<div class="uttt-player-badge ' + (mg.turn === 'X' && mg.phase !== 'finished' ? 'is-turn' : '') + '">' +
                coupleEmblem(players.a.couple, 'sm') + ' <strong>' + escapeHtml(players.a.memberName) + ' (X)</strong> <span class="uttt-score-pill">' + mg.xBoards + '</span>' +
              '</div>' +
              '<span class="bracket-vs-badge">VS</span>' +
              '<div class="uttt-player-badge ' + (mg.turn === 'O' && mg.phase !== 'finished' ? 'is-turn' : '') + '">' +
                '<span class="uttt-score-pill">' + mg.oBoards + '</span> <strong>' + escapeHtml(players.b.memberName) + ' (O)</strong> ' + coupleEmblem(players.b.couple, 'sm') +
              '</div>' +
            '</div>' +
            '<div class="uttt-layout">' +
              '<div class="uttt-side-panel">' +
                '<div class="turn-spotlight-eyebrow">Vez de: ' + escapeHtml(turnName) + ' (' + mg.turn + ')</div>' +
                renderUnoCardHtml(mg.drawnCard) +
                '<div class="uttt-status-msg">' + escapeHtml(mg.message) + '</div>' +
                '<div class="taboo-controls" style="margin-top:8px;">' +
                  (mg.phase === 'draw' || mg.phase === 'closed-board'
                    ? '<button id="uttt-draw-btn" class="btn btn-gold" type="button">' + ic('cards', 15) + ' Virar Carta de UNO!</button>'
                    : '') +
                  '<button id="uttt-undo-btn" class="btn btn-sm btn-ghost" type="button" ' + (!mg.history || !mg.history.length ? 'disabled' : '') + '>' + ic('undo', 14) + ' Desfazer</button>' +
                  '<button id="uttt-reset-board" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 13) + ' Zerar Tabuleiro</button>' +
                '</div>' +
                '<div class="uttt-timer-row">' +
                  '<span id="uttt-clock" class="cm-timer-text" style="font-size:1.1rem;">' + clockStr + '</span>' +
                  '<button id="uttt-timer-toggle" class="btn btn-sm btn-ghost" type="button">' + ic(state.timerRunning ? 'pause' : 'play', 13) + '</button>' +
                '</div>' +
                '<div class="uttt-winner-actions">' +
                  '<button class="btn btn-sm ' + (res === players.a.couple.id ? 'btn-gold' : 'btn-ghost') + '" type="button" data-uttt-win="' + escapeHtml(players.a.couple.id) + '">' + ic('trophy', 13) + ' Vitória ' + escapeHtml(players.a.memberName) + '</button>' +
                  (state.format === 'round-robin' ? '<button class="btn btn-sm ' + (res === 'draw' ? 'btn-gold' : 'btn-ghost') + '" type="button" data-uttt-win="draw">Empate</button>' : '') +
                  '<button class="btn btn-sm ' + (res === players.b.couple.id ? 'btn-gold' : 'btn-ghost') + '" type="button" data-uttt-win="' + escapeHtml(players.b.couple.id) + '">' + ic('trophy', 13) + ' Vitória ' + escapeHtml(players.b.memberName) + '</button>' +
                '</div>' +
              '</div>' +
              '<div class="uttt-board-wrap">' +
                renderSuperGridHtml(mg) +
              '</div>' +
            '</div>' +
          '</div>'
        );
      } else {
        // Modo Físico (Papel)
        var pRes = state.results[curMatch.id];
        var bInfo = state.boards[curMatch.id] || { a: 0, b: 0 };
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="cb-match-spotlight">' +
              '<div class="turn-spotlight-eyebrow">' + escapeHtml(curMatch.groupLabel) + ' • ' + escapeHtml(curMatch.label) + '</div>' +
              '<div class="cb-match-vs">' +
                '<div class="cb-match-team">' + coupleEmblem(players.a.couple, 'md') + ' <strong>' + escapeHtml(players.a.memberName) + '</strong></div>' +
                '<span class="bracket-vs-badge">VS</span>' +
                '<div class="cb-match-team">' + coupleEmblem(players.b.couple, 'md') + ' <strong>' + escapeHtml(players.b.memberName) + '</strong></div>' +
              '</div>' +
            '</div>' +
            '<div class="cb-boards-row" style="justify-content:center;border-top:none;margin-top:8px;">' +
              '<span class="cb-boards-label">Jogos fechados:</span>' +
              '<div class="cb-mini-counter"><span>' + escapeHtml(players.a.memberName) + '</span><button class="btn btn-sm btn-ghost" type="button" data-uttt-pb="a:-1">−</button><strong>' + (bInfo.a || 0) + '</strong><button class="btn btn-sm btn-ghost" type="button" data-uttt-pb="a:1">+</button></div>' +
              '<div class="cb-mini-counter"><span>' + escapeHtml(players.b.memberName) + '</span><button class="btn btn-sm btn-ghost" type="button" data-uttt-pb="b:-1">−</button><strong>' + (bInfo.b || 0) + '</strong><button class="btn btn-sm btn-ghost" type="button" data-uttt-pb="b:1">+</button></div>' +
            '</div>' +
            '<div class="bracket-vs-row" style="max-width:560px;margin:14px auto 0;">' +
              '<button class="bracket-pick-btn ' + (pRes === players.a.couple.id ? 'picked' : '') + '" type="button" data-uttt-win="' + escapeHtml(players.a.couple.id) + '">' + coupleEmblem(players.a.couple, 'sm') + ' <strong>' + escapeHtml(players.a.memberName) + '</strong></button>' +
              (state.format === 'round-robin' ? '<button class="bracket-draw-btn ' + (pRes === 'draw' ? 'picked' : '') + '" type="button" data-uttt-win="draw">Empate</button>' : '') +
              '<button class="bracket-pick-btn ' + (pRes === players.b.couple.id ? 'picked' : '') + '" type="button" data-uttt-win="' + escapeHtml(players.b.couple.id) + '">' + coupleEmblem(players.b.couple, 'sm') + ' <strong>' + escapeHtml(players.b.memberName) + '</strong></button>' +
            '</div>' +
          '</div>'
        );
      }

      body.innerHTML = (
        '<div class="tv-toolbar">' +
          '<div class="tv-toolbar-left">' +
            '<label>Chaveamento: <select id="uttt-format" class="form-control" style="display:inline-block;width:auto;">' +
              '<option value="knockout"' + (state.format === 'knockout' ? ' selected' : '') + '>Mata-Mata (' + couples.length + ' equipes)</option>' +
              '<option value="round-robin"' + (state.format === 'round-robin' ? ' selected' : '') + '>Todos × Todos (' + couples.length + ' equipes)</option>' +
            '</select></label>' +
            '<label>Tabuleiro: <select id="uttt-mode" class="form-control" style="display:inline-block;width:auto;">' +
              '<option value="online"' + (state.playMode === 'online' ? ' selected' : '') + '>Online (TV + Celular)</option>' +
              '<option value="physical"' + (state.playMode === 'physical' ? ' selected' : '') + '>Físico (Papel)</option>' +
            '</select></label>' +
            '<label class="btn btn-sm btn-ghost" style="cursor:pointer;"><input type="checkbox" id="uttt-specials"' + (state.includeSpecials ? ' checked' : '') + ' /> Coringa &amp; Bloqueio</label>' +
          '</div>' +
          '<div class="tv-toolbar-left">' +
            '<button id="uttt-shuffle-seeds" class="btn btn-sm btn-ghost" type="button">' + ic('shuffle', 14) + ' Sortear Chaves</button>' +
            '<button id="uttt-go-podium" class="btn btn-sm btn-gold" type="button">' + ic('trophy', 14) + ' Ver Pódio</button>' +
            '<button id="uttt-reset-all" class="btn btn-sm btn-ghost" type="button">' + ic('rotate-ccw', 14) + ' Zerar</button>' +
          '</div>' +
        '</div>' +
        bracketHtml +
        stageHtml
      );

      if (curMatch && hasBothPlayers) {
        syncGame({
          type: 'uno-ttt-tv',
          gameId: gameId,
          matchId: curMatch.id,
          roundKey: 'uttt-' + curMatch.id,
          label: curMatch.label,
          groupLabel: curMatch.groupLabel,
          mode: state.playMode,
          useBatteries: state.useBatteries,
          playerA: { coupleId: players.a.couple.id, memberIdx: players.a.memberIdx, name: players.a.memberName, coupleName: players.a.couple.name },
          playerB: { coupleId: players.b.couple.id, memberIdx: players.b.memberIdx, name: players.b.memberName, coupleName: players.b.couple.name },
          game: mg
        });
      } else {
        syncGame({ type: 'spectator', gameId: gameId, title: game ? game.title : 'Super Jogo da Velha UNO', activePersonName: 'Chaveamento & Pódio' });
      }

      document.getElementById('uttt-format').addEventListener('change', function () {
        state.format = this.value === 'knockout' ? 'knockout' : 'round-robin';
        state.activeStep = '';
        saveAll();
        render();
      });
      document.getElementById('uttt-mode').addEventListener('change', function () {
        state.playMode = this.value === 'physical' ? 'physical' : 'online';
        saveAll();
        render();
      });
      document.getElementById('uttt-specials').addEventListener('change', function () {
        state.includeSpecials = this.checked;
        saveAll();
      });
      document.getElementById('uttt-shuffle-seeds').addEventListener('click', function () {
        state.seedOrder = shuffle(couples.map(function (c) { return c.id; }));
        state.results = {};
        state.boards = {};
        state.matchGames = {};
        state.activeStep = '';
        saveAll();
        render();
      });
      document.getElementById('uttt-go-podium').addEventListener('click', function () {
        state.activeStep = 'podium';
        saveAll();
        render();
      });
      document.getElementById('uttt-reset-all').addEventListener('click', function () {
        stopTimer();
        state.results = {};
        state.boards = {};
        state.matchGames = {};
        state.activeStep = '';
        saveAll();
        render();
      });

      body.querySelectorAll('[data-uttt-step]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          stopTimer();
          state.activeStep = this.getAttribute('data-uttt-step');
          state.timerSec = 180;
          saveAll();
          render();
        });
      });

      var drawBtn = document.getElementById('uttt-draw-btn');
      if (drawBtn && curMatch) {
        drawBtn.addEventListener('click', function () {
          drawCardForTurn(mg, state.includeSpecials);
          playSFX(mg.drawnCard && mg.drawnCard.kind === 'skip' ? 'buzzer' : 'heartbeat');
          state.boards[curMatch.id] = { a: mg.xBoards, b: mg.oBoards };
          saveAll();
          render();
        });
      }

      var undoBtn = document.getElementById('uttt-undo-btn');
      if (undoBtn && curMatch) {
        undoBtn.addEventListener('click', function () {
          if (undoLastAction(mg)) {
            state.boards[curMatch.id] = { a: mg.xBoards, b: mg.oBoards };
            saveAll();
            render();
          }
        });
      }

      var rstBoardBtn = document.getElementById('uttt-reset-board');
      if (rstBoardBtn && curMatch) {
        rstBoardBtn.addEventListener('click', function () {
          state.matchGames[curMatch.id] = createMatchGameState(state.includeSpecials);
          state.boards[curMatch.id] = { a: 0, b: 0 };
          delete state.results[curMatch.id];
          saveAll();
          render();
        });
      }

      body.querySelectorAll('[data-uttt-cell]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!curMatch || !mg) return;
          var parts = this.getAttribute('data-uttt-cell').split(':');
          var bIdx = Number(parts[0]);
          var cIdx = Number(parts[1]);
          var prevSum = mg.xBoards + mg.oBoards + mg.drawBoards;
          if (applyMove(mg, bIdx, cIdx)) {
            var newSum = mg.xBoards + mg.oBoards + mg.drawBoards;
            playSFX(newSum > prevSum ? 'win' : 'applause');
            state.boards[curMatch.id] = { a: mg.xBoards, b: mg.oBoards };
            if (mg.phase === 'finished') {
              var autoRes = mg.xBoards > mg.oBoards ? players.a.couple.id : (mg.oBoards > mg.xBoards ? players.b.couple.id : 'draw');
              if (state.format === 'round-robin' || autoRes !== 'draw') {
                state.results[curMatch.id] = autoRes;
              }
            }
            saveAll();
            render();
          }
        });
      });

      body.querySelectorAll('[data-uttt-win]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!curMatch) return;
          recordMatchWinner(curMatch.id, this.getAttribute('data-uttt-win'), mg);
          render();
        });
      });

      body.querySelectorAll('[data-uttt-pb]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!curMatch) return;
          var parts = this.getAttribute('data-uttt-pb').split(':');
          var side = parts[0];
          var delta = Number(parts[1]);
          if (!state.boards[curMatch.id]) state.boards[curMatch.id] = { a: 0, b: 0 };
          state.boards[curMatch.id][side] = Math.max(0, Math.min(9, (state.boards[curMatch.id][side] || 0) + delta));
          saveAll();
          render();
        });
      });

      var tglBtn = document.getElementById('uttt-timer-toggle');
      if (tglBtn) {
        tglBtn.addEventListener('click', function () {
          if (state.timerRunning) {
            stopTimer();
            render();
          } else {
            state.timerRunning = true;
            state.timerId = setInterval(function () {
              if (state.timerSec <= 1) {
                state.timerSec = 0;
                stopTimer();
                playSFX('airhorn');
                render();
                return;
              }
              state.timerSec -= 1;
              var el = document.getElementById('uttt-clock');
              if (el) {
                var m2 = Math.floor(state.timerSec / 60);
                var s2 = state.timerSec % 60;
                el.textContent = String(m2).padStart(2, '0') + ':' + String(s2).padStart(2, '0');
              }
            }, 1000);
            render();
          }
        });
      }

      var appPod = document.getElementById('uttt-apply-podium');
      if (appPod) {
        appPod.addEventListener('click', function () {
          var preset = [30, 20, 10];
          var map = {};
          t.ranked.forEach(function (item, idx) {
            var pts = preset[idx] || 0;
            if (idx > 0 && item.tieKey === t.ranked[idx - 1].tieKey) {
              pts = map[t.ranked[idx - 1].couple.id];
            }
            map[item.couple.id] = pts;
          });
          api.applyGameScores(gameId, map, true);
          var fb = document.getElementById('uttt-fb');
          if (fb) {
            fb.textContent = 'Pódio (30/20/10) aplicado no Placar Geral!';
            fb.classList.remove('hidden');
          }
        });
      }
    }

    render();
    return function () {
      stopTimer();
    };
  }

  window.UnoTTTGame = {
    mount: mountUnoTTT,
    _helpers: {
      checkMiniBoardWinner: checkMiniBoardWinner,
      createUnoDeck: createUnoDeck,
      createMatchGameState: createMatchGameState,
      drawCardForTurn: drawCardForTurn,
      applyMove: applyMove,
      undoLastAction: undoLastAction,
      buildRoundRobinSchedule: buildRoundRobinSchedule,
      computeRoundRobinRanking: computeRoundRobinRanking,
      buildKnockoutBracket: buildKnockoutBracket,
      resolveKnockoutMatches: resolveKnockoutMatches,
      computeKnockoutRanking: computeKnockoutRanking
    }
  };
})();
