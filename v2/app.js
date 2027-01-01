(function () {
  'use strict';

  var STORAGE_KEY = 'gincana_arcade_v2';
  var LEGACY_STORAGE_KEY = 'natal_gincana_v1';
  var DEFAULTS = window.NATAL_DEFAULTS || { couples: [], milestones: [], games: [] };

  var state = loadState();
  var ui = {
    tab: 'schedule',
    dayFilter: 'all',
    statusFilter: 'all'
  };

  var timer = {
    initialSeconds: 60,
    remainingSeconds: 60,
    intervalId: null,
    running: false
  };

  // ---------- Helpers ----------
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function ic(name, size) {
    return window.NatalIcons ? window.NatalIcons.svg(name, size || 16) : '';
  }

  function coupleIcon(c, size) {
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

  function safeHttpUrl(url) {
    var trimmed = String(url || '').trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return '';
  }

  function timeSortValue(day, timeStr) {
    var parts = String(timeStr || '00:00').split(':');
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (isNaN(h)) h = 0;
    if (isNaN(m)) m = 0;
    // Na noite do dia 24, horários entre 00:00 e 05:59 vêm depois da ceia (madrugada de 24->25)
    if (day === '24' && h < 6) h += 24;
    return h * 60 + m;
  }

  var TEAM_PALETTE = ['#e11d48', '#0284c7', '#16a34a', '#d97706', '#7c3aed', '#0d9488', '#db2777', '#4f46e5'];

  function normalizeTeamMode(mode) {
    if (mode === 'individual' || mode === 'duplas' || mode === 'trios' || mode === 'grupos') return mode;
    return 'duplas';
  }

  function normalizeMembers(couple, mode) {
    if (couple && Array.isArray(couple.members) && couple.members.length) {
      var cleaned = couple.members.map(function (m) { return String(m || '').trim(); }).filter(Boolean);
      if (cleaned.length) {
        if (mode === 'individual') return [cleaned[0]];
        return cleaned;
      }
    }
    var name = String((couple && couple.name) || '').trim();
    var parts = name.split(/\s*(?:&|\/|,|\be\b|\+)\s*/i).map(function (s) { return s.trim(); }).filter(Boolean);
    if (mode === 'individual') {
      return [parts[0] || name || 'Jogador'];
    }
    if (parts.length >= 2) return parts;
    return [name || 'Equipe'];
  }

  function formatTeamNameFromMembers(members) {
    var list = (members || []).map(function (m) { return String(m || '').trim(); }).filter(Boolean);
    if (!list.length) return 'Nova Equipe';
    if (list.length === 1) return list[0];
    if (list.length === 2) return list[0] + ' & ' + list[1];
    return list.slice(0, -1).join(', ') + ' & ' + list[list.length - 1];
  }

  function defaultState() {
    var mode = 'duplas';
    return {
      teamMode: mode,
      couples: clone(DEFAULTS.couples).map(function (c, idx) {
        return {
          id: String(c.id || ('eq-' + (idx + 1))),
          name: String(c.name || ('Equipe ' + (idx + 1))),
          color: c.color || TEAM_PALETTE[idx % TEAM_PALETTE.length],
          emoji: c.emoji || 'star',
          members: normalizeMembers(c, mode)
        };
      }),
      scores: {},
      completed: {},
      customGames: [],
      gameOverrides: {},
      deletedDefaultIds: [],
      checkedMaterials: {},
      gameProgress: {},
      savedAt: 0,
      snowEnabled: false,
      theme: 'light'
    };
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var migratedFromLegacy = false;
      if (!raw) {
        var legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (legacyRaw) {
          var legacyParsed = JSON.parse(legacyRaw);
          if (legacyParsed && (legacyParsed.teamMode || legacyParsed.savedAt || legacyParsed.gameProgress)) {
            raw = legacyRaw;
            migratedFromLegacy = true;
          }
        }
      }
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      base.teamMode = normalizeTeamMode(parsed.teamMode);
      if (Array.isArray(parsed.couples) && parsed.couples.length >= 2 && parsed.couples.length <= 8) {
        base.couples = parsed.couples.map(function (c, idx) {
          var fallbackColor = TEAM_PALETTE[idx % TEAM_PALETTE.length];
          var nameStr = String(c.name || ('Equipe ' + (idx + 1)));
          var emKey = c.emoji || 'star';
          if (window.NatalIcons) {
            emKey = window.NatalIcons.normalizeEmblemKey(emKey);
          }
          return {
            id: String(c.id || ('eq-' + (idx + 1))),
            name: nameStr,
            color: c.color || fallbackColor,
            emoji: emKey,
            members: normalizeMembers({ name: nameStr, members: c.members }, base.teamMode)
          };
        });
      }
      if (parsed.scores && typeof parsed.scores === 'object') base.scores = parsed.scores;
      if (parsed.completed && typeof parsed.completed === 'object') base.completed = parsed.completed;
      if (Array.isArray(parsed.customGames)) base.customGames = parsed.customGames;
      if (parsed.gameOverrides && typeof parsed.gameOverrides === 'object') base.gameOverrides = parsed.gameOverrides;
      if (Array.isArray(parsed.deletedDefaultIds)) base.deletedDefaultIds = parsed.deletedDefaultIds;
      if (parsed.checkedMaterials && typeof parsed.checkedMaterials === 'object') base.checkedMaterials = parsed.checkedMaterials;
      if (parsed.gameProgress && typeof parsed.gameProgress === 'object') base.gameProgress = parsed.gameProgress;
      if (typeof parsed.savedAt === 'number') base.savedAt = parsed.savedAt;
      if (typeof parsed.snowEnabled === 'boolean') base.snowEnabled = parsed.snowEnabled;
      if (parsed.theme === 'dark' || parsed.theme === 'night') base.theme = 'dark';
      else if (parsed.theme === 'light') base.theme = 'light';
      if (migratedFromLegacy) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(base)); } catch (err) {}
      }
    } catch (e) {
      console.warn('Erro ao ler localStorage:', e);
    }
    return base;
  }

  function getSnapshot() {
    return {
      teamMode: state.teamMode,
      couples: clone(state.couples),
      scores: clone(state.scores),
      completed: clone(state.completed),
      customGames: clone(state.customGames),
      gameOverrides: clone(state.gameOverrides),
      deletedDefaultIds: clone(state.deletedDefaultIds),
      checkedMaterials: clone(state.checkedMaterials),
      gameProgress: clone(state.gameProgress || {}),
      savedAt: state.savedAt || 0
    };
  }

  function hasProgress() {
    return (
      (Number(state.savedAt) || 0) > 0 ||
      Object.keys(state.scores || {}).length > 0 ||
      Object.keys(state.completed || {}).length > 0 ||
      Object.keys(state.gameProgress || {}).length > 0 ||
      (Array.isArray(state.customGames) && state.customGames.length > 0) ||
      (state.teamMode && state.teamMode !== 'duplas')
    );
  }

  function restoreSnapshot(snap, sourceLabel) {
    if (!snap || typeof snap !== 'object') return false;
    if (snap.teamMode) state.teamMode = normalizeTeamMode(snap.teamMode);
    if (Array.isArray(snap.couples) && snap.couples.length >= 2 && snap.couples.length <= 8) {
      state.couples = snap.couples.map(function (c, idx) {
        var emKey = c.emoji || 'gamepad';
        if (window.NatalIcons) emKey = window.NatalIcons.normalizeEmblemKey(emKey);
        return {
          id: String(c.id || ('eq-' + (idx + 1))),
          name: String(c.name || ('Equipe ' + (idx + 1))),
          color: c.color || TEAM_PALETTE[idx % TEAM_PALETTE.length],
          emoji: emKey,
          members: normalizeMembers({ name: c.name, members: c.members }, state.teamMode)
        };
      });
    }
    if (snap.scores && typeof snap.scores === 'object') state.scores = clone(snap.scores);
    if (snap.completed && typeof snap.completed === 'object') state.completed = clone(snap.completed);
    if (Array.isArray(snap.customGames)) state.customGames = clone(snap.customGames);
    if (snap.gameOverrides && typeof snap.gameOverrides === 'object') state.gameOverrides = clone(snap.gameOverrides);
    if (Array.isArray(snap.deletedDefaultIds)) state.deletedDefaultIds = clone(snap.deletedDefaultIds);
    if (snap.checkedMaterials && typeof snap.checkedMaterials === 'object') state.checkedMaterials = clone(snap.checkedMaterials);
    if (snap.gameProgress && typeof snap.gameProgress === 'object') state.gameProgress = clone(snap.gameProgress);
    state.savedAt = Number(snap.savedAt) || Date.now();
    saveState(true, false, true);
    renderAll();
    if (sourceLabel) showScoreToast('Progresso restaurado (' + sourceLabel + ')!');
    return true;
  }

  function updateSaveStatusLabel() {
    var el = document.getElementById('save-status-label');
    if (!el || !state.savedAt) return;
    var d = new Date(state.savedAt);
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    var ss = String(d.getSeconds()).padStart(2, '0');
    el.textContent = 'Salvo automaticamente às ' + hh + ':' + mm + ':' + ss + ' (navegador + nuvem)';
  }

  function saveState(skipCloud, immediateCloud, preserveTimestamp) {
    if (!preserveTimestamp || !state.savedAt) {
      state.savedAt = Date.now();
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Erro ao salvar localStorage:', e);
    }
    updateSaveStatusLabel();
    if (!skipCloud && window.NatalSyncHost) {
      if (immediateCloud && window.NatalSyncHost.saveCloudBackup) {
        window.NatalSyncHost.saveCloudBackup(getSnapshot(), true);
      } else if (window.NatalSyncHost.scheduleCloudBackup) {
        window.NatalSyncHost.scheduleCloudBackup(getSnapshot());
      }
    }
  }

  function getActiveGames() {
    var deletedSet = {};
    state.deletedDefaultIds.forEach(function (id) {
      deletedSet[id] = true;
    });

    var list = [];
    DEFAULTS.games.forEach(function (g) {
      if (deletedSet[g.id]) return;
      var override = state.gameOverrides[g.id];
      list.push(override ? Object.assign({}, g, override, { isDefault: true }) : Object.assign({}, g, { isDefault: true }));
    });

    state.customGames.forEach(function (g) {
      list.push(Object.assign({}, g, { isDefault: false }));
    });

    list.sort(function (a, b) {
      if (a.day !== b.day) return a.day.localeCompare(b.day);
      return timeSortValue(a.day, a.time) - timeSortValue(b.day, b.time);
    });

    return list;
  }

  function getScore(gameId, coupleId) {
    var row = state.scores[gameId];
    if (!row) return 0;
    var val = Number(row[coupleId]);
    return isNaN(val) ? 0 : val;
  }

  function setScore(gameId, coupleId, value, allowNegative) {
    if (!state.scores[gameId]) state.scores[gameId] = {};
    var parsed = Math.round(Number(value) || 0);
    var num = allowNegative ? parsed : Math.max(0, parsed);
    state.scores[gameId][coupleId] = num;
    saveState();
  }

  function computeStandings(games) {
    var totals = {};
    var wins = {};
    state.couples.forEach(function (c) {
      totals[c.id] = 0;
      wins[c.id] = 0;
    });

    var completedCount = 0;
    games.forEach(function (g) {
      var isDone = Boolean(state.completed[g.id]);
      if (isDone) completedCount += 1;

      var best = -1;
      state.couples.forEach(function (c) {
        var pts = getScore(g.id, c.id);
        totals[c.id] += pts;
        if (pts > best) best = pts;
      });

      if (isDone && best > 0) {
        state.couples.forEach(function (c) {
          if (getScore(g.id, c.id) === best) wins[c.id] += 1;
        });
      }
    });

    var ranked = state.couples.map(function (c) {
      return {
        couple: c,
        total: totals[c.id],
        wins: wins[c.id]
      };
    });

    ranked.sort(function (a, b) {
      if (b.total !== a.total) return b.total - a.total;
      return b.wins - a.wins;
    });

    // Calcula posição respeitando empates de pontuação
    var maxScore = ranked.length ? ranked[0].total : 0;
    for (var i = 0; i < ranked.length; i++) {
      if (i > 0 && ranked[i].total === ranked[i - 1].total) {
        ranked[i].rank = ranked[i - 1].rank;
      } else {
        ranked[i].rank = i + 1;
      }
    }

    return {
      ranked: ranked,
      maxScore: maxScore,
      completedCount: completedCount,
      totalGames: games.length
    };
  }

  // ---------- Renderização ----------
  function renderAll() {
    var games = getActiveGames();
    var standings = computeStandings(games);

    renderScoreboard(standings);
    renderStickyScoreboard(standings);
    renderControlsState(standings);
    if (window.NatalSyncHost) window.NatalSyncHost.syncDashboard(state.couples, standings.ranked);

    document.getElementById('view-schedule').classList.toggle('hidden', ui.tab !== 'schedule');
    document.getElementById('view-arcade').classList.toggle('hidden', ui.tab !== 'arcade');
    document.getElementById('view-table').classList.toggle('hidden', ui.tab !== 'table');
    document.getElementById('view-materials').classList.toggle('hidden', ui.tab !== 'materials');

    if (ui.tab === 'schedule') renderSchedule(games);
    if (ui.tab === 'arcade') renderArcade(games);
    if (ui.tab === 'table') renderTable(games, standings);
    if (ui.tab === 'materials') renderMaterials(games);
  }

  function getInteractiveIcon(type) {
    var map = {
      'cup-memory': 'cup',
      'ten-seconds': 'timer',
      'taboo-tv': 'zap',
      'emoji-quiz': 'film',
      'genius-tv': 'star',
      'jeopardy-natal': 'trophy',
      'wheel-tv': 'disc',
      'sintonia-tv': 'heart',
      'race-timer-tv': 'clock',
      'uno-race-tv': 'cards',
      'bracket-tv': 'swords',
      'couple-bracket-tv': 'gamepad',
      'quiques-tv': 'target',
      'mimica-tv': 'theater',
      'attempts-tv': 'mushroom',
      'back-draw-tv': 'palette',
      'buzzer-tv': 'bell',
      'stop-tv': 'list',
      'impostor-tv': 'spy',
      'bomb-tv': 'bomb',
      'two-truths-tv': 'ghost',
      'bluff-dict-tv': 'book-open',
      'gartic-tv': 'brush',
      'auction-tv': 'gavel',
      'lyrics-tv': 'mic',
      'termo-tv': 'grid',
      'oscar-tv': 'award'
    };
    return '<span class="arcade-icon-box">' + ic(map[type] || 'tv', 22) + '</span>';
  }

  function renderArcade(games) {
    var container = document.getElementById('view-arcade');
    var digitalGames = games.filter(function (g) { return g.interactiveGame && g.interactiveGame !== 'race-timer-tv'; });
    var timedGames = games.filter(function (g) { return g.interactiveGame === 'race-timer-tv'; });

    if (!digitalGames.length && !timedGames.length) {
      container.innerHTML = '<div class="empty-state">Nenhum jogo interativo de TV disponível.</div>';
      return;
    }

    function buildCard(g, btnLabel) {
      var isDone = Boolean(state.completed[g.id]);
      var icon = getInteractiveIcon(g.interactiveGame);
      var actionAttr = g.interactiveGame === 'cup-memory'
        ? 'data-action="open-cup-memory" data-game="' + escapeHtml(g.id) + '"'
        : 'data-action="open-tv-game" data-tv-type="' + escapeHtml(g.interactiveGame) + '" data-game="' + escapeHtml(g.id) + '"';
      var modeTag = g.interactiveGame === 'race-timer-tv'
        ? (g.timerMode === 'individual' ? ' • Por Integrante' : ' • Em Dupla')
        : '';
      return (
        '<article class="arcade-card">' +
          '<div>' +
            '<div class="arcade-card-top">' +
              icon +
              '<span class="badge-time">' + escapeHtml(g.day) + '/12 • ' + escapeHtml(g.time) + modeTag + (isDone ? ' ' + ic('check-circle', 13) : '') + '</span>' +
            '</div>' +
            '<h3>' + escapeHtml(g.title) + '</h3>' +
            '<p>' + escapeHtml(g.description || '') + '</p>' +
          '</div>' +
          '<button class="btn btn-gold" type="button" ' + actionAttr + '>' + btnLabel + '</button>' +
        '</article>'
      );
    }

    container.innerHTML = (
      '<div class="arcade-intro">' +
        '<div><strong>' + ic('tv', 16) + ' Modo Programa de Auditório</strong><br /><span class="milestone-note">Conecte o notebook na TV, clique em "Modo TV" no topo para ampliar tudo e escolha qualquer jogo abaixo!</span></div>' +
      '</div>' +
      '<h3 class="day-title" style="margin-bottom:12px;">' + ic('tv', 18) + ' Jogos Digitais na TV</h3>' +
      '<div class="arcade-grid" style="margin-bottom:26px;">' + digitalGames.map(function (g) { return buildCard(g, ic('play', 14) + ' Jogar Agora na TV'); }).join('') + '</div>' +
      '<h3 class="day-title" style="margin-bottom:12px;">' + ic('timer', 18) + ' Provas Físicas com Cronômetro Comparador</h3>' +
      '<div class="arcade-grid">' + timedGames.map(function (g) { return buildCard(g, ic('timer', 14) + ' Abrir Cronômetro TV'); }).join('') + '</div>'
    );
  }

  function renderScoreboard(standings) {
    var grid = document.getElementById('scoreboard-grid');
    var progress = document.getElementById('progress-summary');
    progress.textContent = standings.completedCount + ' de ' + standings.totalGames + ' provas concluídas';

    var maxForBar = Math.max(standings.maxScore, 30);
    var html = standings.ranked.map(function (item) {
      var pct = Math.min(100, Math.round((item.total / maxForBar) * 100));
      var isLeader = item.rank === 1 && item.total > 0;
      return (
        '<article class="couple-card ' + (isLeader ? 'is-leader' : '') + '" style="--couple-color:' + escapeHtml(item.couple.color) + '">' +
          '<div class="couple-card-head">' +
            '<div class="couple-identity">' +
              coupleIcon(item.couple, 'md') +
              '<span class="couple-name">' + escapeHtml(item.couple.name) + '</span>' +
            '</div>' +
            medalBadge(item.rank) +
          '</div>' +
          '<div class="couple-points-row">' +
            '<div class="couple-points">' + item.total + '<span>pts</span></div>' +
            '<div class="couple-wins">' + item.wins + (item.wins === 1 ? ' vitória' : ' vitórias') + '</div>' +
          '</div>' +
          '<div class="couple-bar-track"><div class="couple-bar-fill" style="width:' + pct + '%"></div></div>' +
        '</article>'
      );
    }).join('');

    grid.innerHTML = html;
  }

  function renderStickyScoreboard(standings) {
    var bar = document.getElementById('sticky-scoreboard');
    if (!bar) return;
    var pills = standings.ranked.map(function (item) {
      var isLeader = item.rank === 1 && item.total > 0;
      return (
        '<div class="sticky-pill ' + (isLeader ? 'is-leader' : '') + '" style="--couple-color:' + escapeHtml(item.couple.color) + '">' +
          medalBadge(item.rank) +
          coupleIcon(item.couple, 'sm') +
          '<span>' + escapeHtml(item.couple.name) + '</span>' +
          '<span>' + item.total + ' pts</span>' +
        '</div>'
      );
    }).join('');

    bar.innerHTML = (
      '<div class="sticky-inner">' +
        '<div class="sticky-couples">' + pills + '</div>' +
        '<div class="sticky-actions">' +
          '<button class="btn btn-sm" type="button" data-sticky-action="tv">' + ic('tv', 14) + ' Modo TV</button>' +
          '<button class="btn btn-sm btn-gold" type="button" data-sticky-action="champ">' + ic('trophy', 14) + ' Pódio</button>' +
        '</div>' +
      '</div>'
    );
  }

  function showScoreToast(message) {
    var container = document.getElementById('score-toast-container');
    if (!container || !message) return;
    var el = document.createElement('div');
    el.className = 'score-toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function renderControlsState(standings) {
    document.body.classList.toggle('theme-dark', state.theme === 'dark');

    var btnChamp = document.getElementById('btn-champion');
    var allDone = standings.totalGames > 0 && standings.completedCount === standings.totalGames;
    btnChamp.classList.toggle('pulse-ready', allDone);

    var btnSnow = document.getElementById('btn-toggle-snow');
    btnSnow.innerHTML = ic('sparkles', 15) + (state.snowEnabled ? ' Partículas: On' : ' Partículas: Off');

    var btnTheme = document.getElementById('btn-toggle-theme');
    if (btnTheme) {
      btnTheme.innerHTML = (state.theme === 'dark' ? ic('sun', 15) + ' Modo Claro' : ic('moon', 15) + ' Modo Escuro');
    }

    document.querySelectorAll('[data-tab]').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-tab') === ui.tab);
    });
    document.querySelectorAll('[data-day]').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-day') === ui.dayFilter);
    });
    document.querySelectorAll('[data-status]').forEach(function (el) {
      el.classList.toggle('active', el.getAttribute('data-status') === ui.statusFilter);
    });
  }

  function renderSchedule(games) {
    var container = document.getElementById('view-schedule');
    var daysToShow = ui.dayFilter === 'all' ? ['24', '25'] : [ui.dayFilter];
    var html = '';

    daysToShow.forEach(function (day) {
      var dayGames = games.filter(function (g) {
        if (g.day !== day) return false;
        var isDone = Boolean(state.completed[g.id]);
        if (ui.statusFilter === 'pending' && isDone) return false;
        if (ui.statusFilter === 'done' && !isDone) return false;
        return true;
      });

      var milestones = ui.statusFilter === 'all'
        ? DEFAULTS.milestones.filter(function (m) { return m.day === day; })
        : [];

      var items = [];
      dayGames.forEach(function (g) {
        items.push({ kind: 'game', sort: timeSortValue(day, g.time), data: g });
      });
      milestones.forEach(function (m) {
        items.push({ kind: 'milestone', sort: timeSortValue(day, m.time), data: m });
      });
      items.sort(function (a, b) { return a.sort - b.sort; });

      var dayLabel = day === '24'
        ? ic('moon', 18) + ' Bloco 1 — Noite de Festa'
        : ic('sun', 18) + ' Bloco 2 — Dia Seguinte';
      html += '<section class="day-block">';
      html += '<div class="day-header"><h3 class="day-title">' + dayLabel + '</h3><span class="day-count">' + dayGames.length + (dayGames.length === 1 ? ' brincadeira' : ' brincadeiras') + '</span></div>';

      if (!items.length) {
        html += '<div class="empty-state">Nenhuma brincadeira encontrada com os filtros atuais para este dia.</div>';
      } else {
        html += '<div class="timeline-list">';
        items.forEach(function (entry) {
          if (entry.kind === 'milestone') {
            var m = entry.data;
            html += (
              '<div class="milestone-card">' +
                '<div class="milestone-left">' +
                  '<span class="milestone-time">' + escapeHtml(m.time) + '</span>' +
                  '<span class="milestone-icon-box">' + ic(m.icon || 'star', 16) + '</span>' +
                  '<div>' +
                    '<div class="milestone-title">' + escapeHtml(m.title) + '</div>' +
                    '<div class="milestone-note">' + escapeHtml(m.note) + '</div>' +
                  '</div>' +
                '</div>' +
              '</div>'
            );
          } else {
            html += renderGameCard(entry.data);
          }
        });
        html += '</div>';
      }
      html += '</section>';
    });

    container.innerHTML = html;
  }

  function renderGameCard(game) {
    var isDone = Boolean(state.completed[game.id]);
    var isFinal = /final|2x/i.test(game.category || '') || /final/i.test(game.title || '');
    var preset = Array.isArray(game.pointsPreset) && game.pointsPreset.length === 3 ? game.pointsPreset : [30, 20, 10];
    var safeUrl = safeHttpUrl(game.referenceUrl);

    var bestRoundScore = 0;
    state.couples.forEach(function (c) {
      var s = getScore(game.id, c.id);
      if (s > bestRoundScore) bestRoundScore = s;
    });

    var scoreBoxesHtml = state.couples.map(function (c) {
      var pts = getScore(game.id, c.id);
      var isWinner = bestRoundScore > 0 && pts === bestRoundScore;
      return (
        '<div class="score-box ' + (isWinner ? 'is-round-winner' : '') + '">' +
          '<div class="score-box-head">' +
            '<span class="score-box-name">' + coupleIcon(c, 'sm') + ' ' + escapeHtml(c.name) + '</span>' +
            (isWinner ? '<span style="color:var(--gold);">' + ic('crown', 15) + '</span>' : '') +
          '</div>' +
          '<div class="score-input-row">' +
            '<button class="score-step-btn" type="button" data-action="step-score" data-game="' + escapeHtml(game.id) + '" data-couple="' + escapeHtml(c.id) + '" data-delta="-5" title="Diminuir 5">-5</button>' +
            '<input class="score-input" type="number" min="0" value="' + pts + '" data-action="input-score" data-game="' + escapeHtml(game.id) + '" data-couple="' + escapeHtml(c.id) + '" aria-label="Pontos de ' + escapeHtml(c.name) + '" />' +
            '<button class="score-step-btn" type="button" data-action="step-score" data-game="' + escapeHtml(game.id) + '" data-couple="' + escapeHtml(c.id) + '" data-delta="5" title="Somar 5">+5</button>' +
          '</div>' +
          '<div class="preset-pills">' +
            '<button class="preset-btn" type="button" data-action="set-preset" data-game="' + escapeHtml(game.id) + '" data-couple="' + escapeHtml(c.id) + '" data-val="' + preset[0] + '">1º • ' + preset[0] + '</button>' +
            '<button class="preset-btn" type="button" data-action="set-preset" data-game="' + escapeHtml(game.id) + '" data-couple="' + escapeHtml(c.id) + '" data-val="' + preset[1] + '">2º • ' + preset[1] + '</button>' +
            '<button class="preset-btn" type="button" data-action="set-preset" data-game="' + escapeHtml(game.id) + '" data-couple="' + escapeHtml(c.id) + '" data-val="' + preset[2] + '">3º • ' + preset[2] + '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    return (
      '<article class="game-card ' + (isDone ? 'is-done' : '') + ' ' + (isFinal ? 'is-final' : '') + '">' +
        '<div class="game-header">' +
          '<div>' +
            '<div class="game-meta">' +
              '<span class="badge-time">' + escapeHtml(game.time) + '</span>' +
              '<span class="badge-cat">' + escapeHtml(game.category || 'Prova') + '</span>' +
              (game.duration ? '<span class="badge-duration">' + ic('clock', 12) + ' ' + escapeHtml(game.duration) + '</span>' : '') +
              (safeUrl ? '<a class="badge-ig" href="' + escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + ic('external-link', 12) + ' Referência</a>' : '') +
            '</div>' +
            '<h4 class="game-title">' + escapeHtml(game.title) + '</h4>' +
          '</div>' +
          '<div class="game-actions-top">' +
            (game.interactiveGame === 'cup-memory'
              ? '<button class="btn btn-gold btn-sm" type="button" data-action="open-cup-memory" data-game="' + escapeHtml(game.id) + '">' + ic('cup', 14) + ' Jogar Digital</button>'
              : game.interactiveGame === 'race-timer-tv'
                ? '<button class="btn btn-gold btn-sm" type="button" data-action="open-tv-game" data-tv-type="race-timer-tv" data-game="' + escapeHtml(game.id) + '">' + ic('timer', 14) + ' Cronômetro TV</button>'
                : (game.interactiveGame === 'bracket-tv' || game.interactiveGame === 'couple-bracket-tv')
                  ? '<button class="btn btn-gold btn-sm" type="button" data-action="open-tv-game" data-tv-type="' + escapeHtml(game.interactiveGame) + '" data-game="' + escapeHtml(game.id) + '">' + ic('swords', 14) + ' Chaves na TV</button>'
                  : game.interactiveGame === 'attempts-tv'
                    ? '<button class="btn btn-gold btn-sm" type="button" data-action="open-tv-game" data-tv-type="attempts-tv" data-game="' + escapeHtml(game.id) + '">' + ic('target', 14) + ' Tentativas TV</button>'
                    : game.interactiveGame
                      ? '<button class="btn btn-gold btn-sm" type="button" data-action="open-tv-game" data-tv-type="' + escapeHtml(game.interactiveGame) + '" data-game="' + escapeHtml(game.id) + '">' + ic('tv', 14) + ' Jogar na TV</button>'
                      : '') +
            '<button class="done-toggle ' + (isDone ? 'active' : '') + '" type="button" data-action="toggle-done" data-game="' + escapeHtml(game.id) + '">' + (isDone ? ic('check-circle', 14) + ' Concluída' : ic('circle', 14) + ' Marcar concluída') + '</button>' +
            '<button class="btn btn-sm" type="button" data-action="open-timer" data-game="' + escapeHtml(game.id) + '">' + ic('timer', 14) + ' Cronômetro</button>' +
            '<button class="btn btn-sm" type="button" data-action="open-rules" data-game="' + escapeHtml(game.id) + '">' + ic('book-open', 14) + ' Regras</button>' +
            '<button class="btn btn-sm" type="button" data-action="edit-game" data-game="' + escapeHtml(game.id) + '" title="Editar">' + ic('edit', 14) + '</button>' +
            '<button class="btn btn-sm btn-ghost" type="button" data-action="delete-game" data-game="' + escapeHtml(game.id) + '" title="Excluir">' + ic('trash', 14) + '</button>' +
          '</div>' +
        '</div>' +
        (game.description ? '<p class="game-desc">' + escapeHtml(game.description) + '</p>' : '') +
        (game.scoringNote ? '<div class="game-scoring-note">' + ic('trophy', 14) + ' ' + escapeHtml(game.scoringNote) + '</div>' : '') +
        '<div class="scores-row">' + scoreBoxesHtml + '</div>' +
      '</article>'
    );
  }

  function renderTable(games, standings) {
    var container = document.getElementById('view-table');
    if (!games.length) {
      container.innerHTML = '<div class="empty-state">Nenhuma brincadeira cadastrada.</div>';
      return;
    }

    var headCols = state.couples.map(function (c) {
      return '<th class="num">' + coupleIcon(c, 'sm') + ' ' + escapeHtml(c.name) + '</th>';
    }).join('');

    var rowsHtml = games.map(function (g) {
      var best = 0;
      state.couples.forEach(function (c) {
        var s = getScore(g.id, c.id);
        if (s > best) best = s;
      });
      var winners = best > 0
        ? state.couples.filter(function (c) { return getScore(g.id, c.id) === best; }).map(function (c) { return escapeHtml(c.name); }).join(' / ')
        : '—';

      var cells = state.couples.map(function (c) {
        return '<td class="num">' + getScore(g.id, c.id) + '</td>';
      }).join('');

      return (
        '<tr>' +
          '<td><strong>' + escapeHtml(g.day) + '/12 ' + escapeHtml(g.time) + '</strong> — ' + escapeHtml(g.title) + (state.completed[g.id] ? ' <span style="color:var(--green-bright);">' + ic('check-circle', 13) + '</span>' : '') + '</td>' +
          cells +
          '<td>' + winners + '</td>' +
        '</tr>'
      );
    }).join('');

    var totalsMap = {};
    standings.ranked.forEach(function (r) { totalsMap[r.couple.id] = r.total; });
    var totalCells = state.couples.map(function (c) {
      return '<td class="num">' + (totalsMap[c.id] || 0) + ' pts</td>';
    }).join('');

    var leaderNames = standings.maxScore > 0
      ? standings.ranked.filter(function (r) { return r.total === standings.maxScore; }).map(function (r) { return escapeHtml(r.couple.name); }).join(' &amp; ')
      : 'A definir';

    container.innerHTML = (
      '<div class="table-wrap">' +
        '<table class="score-table">' +
          '<thead><tr><th>Brincadeira</th>' + headCols + '<th>Líder da Prova</th></tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
          '<tfoot><tr><td>TOTAL GERAL</td>' + totalCells + '<td>' + ic('trophy', 14) + ' ' + leaderNames + '</td></tr></tfoot>' +
        '</table>' +
      '</div>'
    );
  }

  function renderMaterials(games) {
    var container = document.getElementById('view-materials');
    var map = {};
    games.forEach(function (g) {
      (g.materials || []).forEach(function (mat) {
        var clean = String(mat || '').trim();
        if (!clean) return;
        var key = clean.toLowerCase();
        if (!map[key]) map[key] = { label: clean, games: [] };
        map[key].games.push(g.title);
      });
    });

    var keys = Object.keys(map);
    if (!keys.length) {
      container.innerHTML = '<div class="empty-state">Nenhum material cadastrado nas brincadeiras.</div>';
      return;
    }

    var itemsHtml = keys.map(function (k) {
      var item = map[k];
      var checked = Boolean(state.checkedMaterials[k]);
      return (
        '<label class="material-item ' + (checked ? 'checked' : '') + '">' +
          '<input type="checkbox" data-action="toggle-material" data-mat-key="' + escapeHtml(k) + '" ' + (checked ? 'checked' : '') + ' />' +
          '<div>' +
            '<div class="material-name">' + escapeHtml(item.label) + '</div>' +
            '<div class="material-games">Usado em: ' + escapeHtml(item.games.join(', ')) + '</div>' +
          '</div>' +
        '</label>'
      );
    }).join('');

    container.innerHTML = '<div class="materials-grid">' + itemsHtml + '</div>';
  }

  // ---------- Modais ----------
  function openModal(id) {
    document.getElementById(id).classList.add('open');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-overlay.open').forEach(function (m) {
      m.classList.remove('open');
    });
    pauseTimer();
    if (window.CupMemoryGame && window.CupMemoryGame.stopTimers) {
      window.CupMemoryGame.stopTimers();
    }
    if (window.TVGames && window.TVGames.cleanup) {
      window.TVGames.cleanup();
    }
    if (window.NatalSyncHost) {
      window.NatalSyncHost.clearActiveGame();
    }
  }

  function openRulesModal(gameId) {
    var game = getActiveGames().find(function (g) { return g.id === gameId; });
    if (!game) return;

    document.getElementById('rules-title').textContent = game.title;
    document.getElementById('rules-meta').textContent = game.day + '/12 às ' + game.time + (game.duration ? ' • ' + game.duration : '') + ' • ' + (game.category || 'Prova');
    document.getElementById('rules-description').textContent = game.description || 'Sem descrição adicional.';
    document.getElementById('rules-scoring').textContent = game.scoringNote || 'Pontuação livre definida pelo grupo.';

    var rulesList = document.getElementById('rules-list');
    var rulesArr = Array.isArray(game.rules) && game.rules.length ? game.rules : ['Siga as combinações do grupo na hora da prova.'];
    rulesList.innerHTML = rulesArr.map(function (r) { return '<li>' + escapeHtml(r) + '</li>'; }).join('');

    var matsEl = document.getElementById('rules-materials');
    var matsArr = Array.isArray(game.materials) && game.materials.length ? game.materials : ['Nenhum material específico'];
    matsEl.innerHTML = matsArr.map(function (m) { return '<span class="material-tag">' + escapeHtml(m) + '</span>'; }).join('');

    var linkWrap = document.getElementById('rules-link-wrap');
    var safeUrl = safeHttpUrl(game.referenceUrl);
    linkWrap.innerHTML = (safeUrl ? '<a class="btn" href="' + escapeHtml(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + ic('external-link', 14) + ' Abrir referência</a>' : '') +
      '<button class="btn btn-gold" type="button" data-close-modal>Entendido!</button>';

    openModal('modal-rules');
  }

  function openGameFormModal(gameId) {
    var form = document.getElementById('game-form');
    form.reset();

    if (gameId) {
      var game = getActiveGames().find(function (g) { return g.id === gameId; });
      if (!game) return;
      document.getElementById('game-form-title').textContent = 'Editar Brincadeira';
      document.getElementById('field-game-id').value = game.id;
      document.getElementById('field-title').value = game.title || '';
      document.getElementById('field-day').value = game.day || '24';
      document.getElementById('field-time').value = game.time || '21:00';
      document.getElementById('field-duration').value = game.duration || '20 min';
      document.getElementById('field-category').value = game.category || 'Diversão';
      document.getElementById('field-timer').value = game.timerSeconds || 60;
      var preset = Array.isArray(game.pointsPreset) && game.pointsPreset.length === 3 ? game.pointsPreset : [30, 20, 10];
      document.getElementById('field-pts-1').value = preset[0];
      document.getElementById('field-pts-2').value = preset[1];
      document.getElementById('field-pts-3').value = preset[2];
      document.getElementById('field-scoring-note').value = game.scoringNote || '';
      document.getElementById('field-description').value = game.description || '';
      document.getElementById('field-rules').value = (game.rules || []).join('\n');
      document.getElementById('field-materials').value = (game.materials || []).join(', ');
      document.getElementById('field-reference-url').value = game.referenceUrl || '';
    } else {
      document.getElementById('game-form-title').textContent = 'Nova Brincadeira (ou do Instagram)';
      document.getElementById('field-game-id').value = '';
      document.getElementById('field-day').value = ui.dayFilter === '25' ? '25' : '24';
      document.getElementById('field-time').value = '21:00';
      document.getElementById('field-duration').value = '20 min';
      document.getElementById('field-category').value = 'Instagram';
      document.getElementById('field-timer').value = 60;
      document.getElementById('field-pts-1').value = 30;
      document.getElementById('field-pts-2').value = 20;
      document.getElementById('field-pts-3').value = 10;
    }

    openModal('modal-game-form');
  }

  var modalDraftMode = 'duplas';
  var modalDraftTeams = [];
  var modalShowShuffler = false;

  function openCouplesModal() {
    modalDraftMode = normalizeTeamMode(state.teamMode);
    modalShowShuffler = false;
    modalDraftTeams = state.couples.map(function (c, idx) {
      return {
        id: c.id || ('eq-' + (idx + 1)),
        name: c.name,
        color: c.color || TEAM_PALETTE[idx % TEAM_PALETTE.length],
        emoji: window.NatalIcons ? window.NatalIcons.normalizeEmblemKey(c.emoji) : (c.emoji || 'star'),
        members: normalizeMembers(c, modalDraftMode)
      };
    });
    renderCouplesModal();
    openModal('modal-couples');
  }

  function resizeTeamMembersForMode(members, mode, teamIdx) {
    var list = (members || []).slice();
    if (mode === 'individual') {
      return [list[0] || ('Jogador ' + (teamIdx + 1))];
    }
    if (mode === 'duplas') {
      while (list.length < 2) list.push('Pessoa ' + (list.length + 1));
      return list.slice(0, 2);
    }
    if (mode === 'trios') {
      while (list.length < 3) list.push('Pessoa ' + (list.length + 1));
      return list.slice(0, 3);
    }
    while (list.length < 2) list.push('Pessoa ' + (list.length + 1));
    return list;
  }

  function renderCouplesModal() {
    var container = document.getElementById('couples-fields');
    var emblems = window.NatalIcons ? window.NatalIcons.COUPLE_EMBLEMS : [];
    var modes = [
      { id: 'individual', label: 'Individual (1/eq)' },
      { id: 'duplas', label: 'Duplas (2/eq)' },
      { id: 'trios', label: 'Trios (3/eq)' },
      { id: 'grupos', label: 'Grupos Livres (2–6/eq)' }
    ];

    var modeBarHtml = (
      '<div class="team-mode-bar">' +
        modes.map(function (m) {
          return '<button type="button" class="btn btn-sm ' + (modalDraftMode === m.id ? 'btn-gold' : 'btn-ghost') + '" data-set-team-mode="' + m.id + '">' + escapeHtml(m.label) + '</button>';
        }).join('') +
        '<button type="button" class="btn btn-sm" id="btn-toggle-shuffler" style="margin-left:auto;">' + ic('shuffle', 14) + ' Misturar Galera</button>' +
      '</div>'
    );

    var shufflerHtml = !modalShowShuffler ? '' : (
      '<div class="team-shuffler-box">' +
        '<label for="team-shuffle-names" style="display:block;font-size:0.82rem;font-weight:700;margin-bottom:6px;">Cole os nomes dos participantes (um por linha ou separados por vírgula):</label>' +
        '<textarea id="team-shuffle-names" class="form-control" rows="3" placeholder="Ex: Ana, Bruno, Carla, Daniel, Eduarda, Felipe"></textarea>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:8px;flex-wrap:wrap;">' +
          '<span class="milestone-note" style="margin:0;">Máximo de 8 equipes. No modo Grupos Livres, divide em grupos de 3.</span>' +
          '<button type="button" class="btn btn-sm btn-gold" id="btn-run-shuffler">' + ic('sparkles', 14) + ' Sortear e Montar Equipes</button>' +
        '</div>' +
      '</div>'
    );

    var rowsHtml = modalDraftTeams.map(function (t, idx) {
      var activeKey = window.NatalIcons ? window.NatalIcons.normalizeEmblemKey(t.emoji) : t.emoji;
      var quickBtns = emblems.map(function (em) {
        var isAct = activeKey === em.key;
        return '<button class="emblem-opt ' + (isAct ? 'active' : '') + '" type="button" data-pick-emoji="' + idx + '" data-emoji-val="' + em.key + '" title="' + escapeHtml(em.label) + '">' + ic(em.key, 16) + '</button>';
      }).join('');

      var membersHtml = '';
      if (modalDraftMode === 'individual') {
        membersHtml =
          '<input class="form-control" type="text" data-team-single="' + idx + '" value="' + escapeHtml(t.members[0] || t.name) + '" required placeholder="Nome do participante" style="flex:1;" />';
      } else if (modalDraftMode === 'duplas' || modalDraftMode === 'trios') {
        var count = modalDraftMode === 'duplas' ? 2 : 3;
        var mInputs = [];
        for (var m = 0; m < count; m++) {
          mInputs.push('<input class="form-control" type="text" data-team-member="' + idx + ':' + m + '" value="' + escapeHtml(t.members[m] || '') + '" required placeholder="Integrante ' + (m + 1) + '" />');
        }
        membersHtml =
          '<div style="flex:1;display:flex;flex-direction:column;gap:6px;">' +
            '<input class="form-control" type="text" data-team-name="' + idx + '" value="' + escapeHtml(t.name) + '" required placeholder="Nome da equipe" />' +
            '<div class="team-members-grid cols-' + count + '">' + mInputs.join('') + '</div>' +
          '</div>';
      } else {
        membersHtml =
          '<div style="flex:1;display:flex;flex-direction:column;gap:6px;">' +
            '<input class="form-control" type="text" data-team-name="' + idx + '" value="' + escapeHtml(t.name) + '" required placeholder="Nome do grupo (Ex: Time Ouro)" />' +
            '<input class="form-control" type="text" data-team-csv="' + idx + '" value="' + escapeHtml(t.members.join(', ')) + '" required placeholder="Integrantes separados por vírgula (Ex: Ana, Bruno, Carla, Lucas)" />' +
          '</div>';
      }

      return (
        '<div class="team-editor-row">' +
          '<div class="team-editor-top">' +
            '<span data-preview-emblem="' + idx + '" style="display:inline-flex;">' + coupleIcon({ emoji: activeKey, color: t.color }, 'md') + '</span>' +
            membersHtml +
            (modalDraftTeams.length > 2
              ? '<button type="button" class="btn btn-sm btn-ghost" data-remove-team="' + idx + '" title="Remover equipe" style="color:var(--crimson);">✕</button>'
              : '') +
          '</div>' +
          '<div class="emblem-picker">' + quickBtns + '</div>' +
        '</div>'
      );
    }).join('');

    var addBtnHtml = (
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;">' +
        '<span class="milestone-note" style="margin:0;">' + modalDraftTeams.length + ' de 8 equipes configuradas</span>' +
        (modalDraftTeams.length < 8
          ? '<button type="button" class="btn btn-sm" id="btn-add-team">+ Adicionar Equipe</button>'
          : '') +
      '</div>'
    );

    container.innerHTML = modeBarHtml + shufflerHtml + '<div class="team-editor-list">' + rowsHtml + '</div>' + addBtnHtml;

    container.querySelectorAll('[data-set-team-mode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var nextMode = normalizeTeamMode(btn.getAttribute('data-set-team-mode'));
        if (nextMode === modalDraftMode) return;
        modalDraftMode = nextMode;
        modalDraftTeams = modalDraftTeams.map(function (t, idx) {
          var nextMembers = resizeTeamMembersForMode(t.members, nextMode, idx);
          return Object.assign({}, t, {
            members: nextMembers,
            name: formatTeamNameFromMembers(nextMembers)
          });
        });
        renderCouplesModal();
      });
    });

    var toggleShuf = document.getElementById('btn-toggle-shuffler');
    if (toggleShuf) {
      toggleShuf.addEventListener('click', function () {
        modalShowShuffler = !modalShowShuffler;
        renderCouplesModal();
      });
    }

    var runShuf = document.getElementById('btn-run-shuffler');
    if (runShuf) {
      runShuf.addEventListener('click', function () {
        var rawNames = (document.getElementById('team-shuffle-names').value || '').trim();
        var names = rawNames.split(/[\n,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (names.length < 2) {
          showScoreToast('Digite pelo menos 2 nomes para sortear!');
          return;
        }
        for (var i = names.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = names[i];
          names[i] = names[j];
          names[j] = tmp;
        }
        var perTeam = modalDraftMode === 'individual' ? 1 : (modalDraftMode === 'duplas' ? 2 : 3);
        var groups = [];
        for (var k = 0; k < names.length && groups.length < 8; k += perTeam) {
          groups.push(names.slice(k, k + perTeam));
        }
        if (groups.length < 2) {
          var half = Math.ceil(names.length / 2);
          groups = [names.slice(0, half), names.slice(half)];
        }
        var emList = window.NatalIcons ? window.NatalIcons.COUPLE_EMBLEMS : [];
        modalDraftTeams = groups.map(function (grp, idx) {
          var existing = modalDraftTeams[idx];
          var emKey = emList.length ? emList[idx % emList.length].key : 'star';
          return {
            id: existing ? existing.id : ('eq-' + (idx + 1) + '-' + Date.now().toString(36).slice(-3)),
            name: formatTeamNameFromMembers(grp),
            color: TEAM_PALETTE[idx % TEAM_PALETTE.length],
            emoji: emKey,
            members: grp
          };
        });
        modalShowShuffler = false;
        renderCouplesModal();
        showScoreToast(groups.length + ' equipes sorteadas!');
      });
    }

    container.querySelectorAll('[data-team-single]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var idx = Number(inp.getAttribute('data-team-single'));
        var val = inp.value;
        modalDraftTeams[idx].name = val;
        modalDraftTeams[idx].members = [val.trim() || 'Jogador'];
      });
    });

    container.querySelectorAll('[data-team-name]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var idx = Number(inp.getAttribute('data-team-name'));
        modalDraftTeams[idx].name = inp.value;
      });
    });

    container.querySelectorAll('[data-team-member]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var parts = inp.getAttribute('data-team-member').split(':');
        var idx = Number(parts[0]);
        var mIdx = Number(parts[1]);
        var prevAuto = formatTeamNameFromMembers(modalDraftTeams[idx].members);
        modalDraftTeams[idx].members[mIdx] = inp.value.trim() || ('Pessoa ' + (mIdx + 1));
        if (!modalDraftTeams[idx].name || modalDraftTeams[idx].name === prevAuto) {
          modalDraftTeams[idx].name = formatTeamNameFromMembers(modalDraftTeams[idx].members);
          var nameInp = container.querySelector('[data-team-name="' + idx + '"]');
          if (nameInp) nameInp.value = modalDraftTeams[idx].name;
        }
      });
    });

    container.querySelectorAll('[data-team-csv]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var idx = Number(inp.getAttribute('data-team-csv'));
        var parsed = inp.value.split(/[,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (parsed.length) modalDraftTeams[idx].members = parsed;
      });
    });

    container.querySelectorAll('[data-remove-team]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (modalDraftTeams.length <= 2) return;
        var idx = Number(btn.getAttribute('data-remove-team'));
        modalDraftTeams.splice(idx, 1);
        renderCouplesModal();
      });
    });

    var addBtn = document.getElementById('btn-add-team');
    if (addBtn) {
      addBtn.addEventListener('click', function () {
        if (modalDraftTeams.length >= 8) return;
        var nextIdx = modalDraftTeams.length;
        var emList = window.NatalIcons ? window.NatalIcons.COUPLE_EMBLEMS : [];
        var emKey = emList.length ? emList[nextIdx % emList.length].key : 'star';
        var members = resizeTeamMembersForMode([], modalDraftMode, nextIdx);
        modalDraftTeams.push({
          id: 'eq-' + Date.now().toString(36).slice(-4) + '-' + nextIdx,
          name: modalDraftMode === 'individual' ? ('Jogador ' + (nextIdx + 1)) : ('Equipe ' + (nextIdx + 1)),
          color: TEAM_PALETTE[nextIdx % TEAM_PALETTE.length],
          emoji: emKey,
          members: members
        });
        renderCouplesModal();
      });
    }

    container.querySelectorAll('[data-pick-emoji]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(btn.getAttribute('data-pick-emoji'));
        var val = btn.getAttribute('data-emoji-val');
        modalDraftTeams[idx].emoji = val;
        container.querySelectorAll('[data-pick-emoji="' + idx + '"]').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        var prev = container.querySelector('[data-preview-emblem="' + idx + '"]');
        if (prev) prev.innerHTML = coupleIcon({ emoji: val, color: modalDraftTeams[idx].color }, 'md');
      });
    });
  }

  // ---------- Cronômetro ----------
  function formatTime(sec) {
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function updateTimerUI() {
    var disp = document.getElementById('timer-display');
    disp.textContent = formatTime(timer.remainingSeconds);
    disp.classList.toggle('is-warning', timer.remainingSeconds <= 10 && timer.remainingSeconds > 0);
    document.getElementById('btn-timer-start').innerHTML = timer.running ? ic('pause', 15) + ' Pausar' : ic('play', 15) + ' Iniciar';
  }

  function playBeep() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      var ctx = new AudioCtx();
      [0, 0.22, 0.44].forEach(function (offset) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.22, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.19);
      });
    } catch (e) {
      // Sem áudio disponível
    }
  }

  function pauseTimer() {
    if (timer.intervalId) {
      clearInterval(timer.intervalId);
      timer.intervalId = null;
    }
    timer.running = false;
    updateTimerUI();
  }

  function startOrPauseTimer() {
    if (timer.running) {
      pauseTimer();
      document.getElementById('timer-status').textContent = 'Pausado';
      return;
    }
    if (timer.remainingSeconds <= 0) {
      timer.remainingSeconds = timer.initialSeconds;
    }
    timer.running = true;
    document.getElementById('timer-status').textContent = 'Valendo!';
    updateTimerUI();

    timer.intervalId = setInterval(function () {
      timer.remainingSeconds -= 1;
      if (timer.remainingSeconds <= 0) {
        timer.remainingSeconds = 0;
        pauseTimer();
        document.getElementById('timer-status').textContent = 'Tempo esgotado!';
        playBeep();
      }
      updateTimerUI();
    }, 1000);
  }

  function openTimerModal(gameId) {
    var game = getActiveGames().find(function (g) { return g.id === gameId; });
    pauseTimer();
    var sec = game && game.timerSeconds ? Number(game.timerSeconds) : 60;
    timer.initialSeconds = sec;
    timer.remainingSeconds = sec;
    document.getElementById('timer-game-title').innerHTML = game ? ic('timer', 18) + ' ' + escapeHtml(game.title) : 'Cronômetro da Prova';
    document.getElementById('timer-status').textContent = 'Pronto para começar';
    updateTimerUI();
    openModal('modal-timer');
  }

  // ---------- Casal Campeão & Confetes ----------
  function openChampionModal() {
    var games = getActiveGames();
    var standings = computeStandings(games);
    var ranked = standings.ranked;
    var banner = document.getElementById('champion-banner');
    var tieNote = document.getElementById('champion-tie-note');
    var podium = document.getElementById('champion-podium');
    var stats = document.getElementById('champion-stats');

    var top = ranked[0];
    var tiedLeaders = ranked.filter(function (r) { return r.total === top.total; });

    if (top.total === 0) {
      banner.innerHTML = '<div class="trophy">' + ic('star', 30) + '</div><h4>Ainda sem pontuações!</h4><p class="milestone-note">Lance os pontos das brincadeiras para revelar o Grande Campeão.</p>';
      tieNote.classList.add('hidden');
    } else if (tiedLeaders.length > 1) {
      var names = tiedLeaders.map(function (t) { return t.couple.name; }).join(' e ');
      banner.innerHTML = '<div class="trophy">' + ic('scale', 30) + '</div><h4>Empate no Topo: ' + escapeHtml(names) + '</h4><p class="milestone-note">' + top.total + ' pontos acumulados!</p>';
      tieNote.textContent = 'Empate técnico em 1º lugar! Sugestão: façam 1 pergunta relâmpago de desempate ou uma rodada extra de 30 segundos.';
      tieNote.classList.remove('hidden');
    } else {
      banner.innerHTML = '<div class="trophy">' + ic('trophy', 30) + '</div><h4>' + escapeHtml(top.couple.name) + '</h4><p class="milestone-note">Grande Campeão da Festa com ' + top.total + ' pontos!</p>';
      tieNote.classList.add('hidden');
      launchConfetti();
    }

    // Ordem visual do pódio: 2º | 1º | 3º (e lista extra para 4º..8º)
    var order = [ranked[1], ranked[0], ranked[2]].filter(Boolean);
    var extraHtml = '';
    if (ranked.length > 3) {
      extraHtml = '<div class="podium-extra-list">' + ranked.slice(3).map(function (item) {
        return '<div class="podium-extra-row"><span><strong>' + item.rank + 'º</strong> ' + coupleIcon(item.couple, 'sm') + ' ' + escapeHtml(item.couple.name) + '</span><span><strong>' + item.total + ' pts</strong></span></div>';
      }).join('') + '</div>';
    }
    podium.innerHTML = order.map(function (item) {
      return (
        '<div class="podium-col ' + (item.rank === 1 ? 'first' : '') + '">' +
          '<div class="podium-medal">' + medalBadge(item.rank) + '</div>' +
          '<div class="podium-name" style="display:flex;align-items:center;justify-content:center;gap:8px;">' + coupleIcon(item.couple, 'sm') + ' <span>' + escapeHtml(item.couple.name) + '</span></div>' +
          '<div class="podium-pts">' + item.total + ' pts</div>' +
          '<div class="couple-wins">' + item.wins + (item.wins === 1 ? ' prova vencida' : ' provas vencidas') + '</div>' +
        '</div>'
      );
    }).join('') + extraHtml;

    stats.textContent = standings.completedCount + ' de ' + standings.totalGames + ' provas concluídas até o momento.';
    openModal('modal-champion');
  }

  function launchConfetti() {
    var canvas = document.getElementById('confetti-canvas');
    var ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    var colors = ['#f5c451', '#e04352', '#34d399', '#38bdf8', '#ffffff'];
    var pieces = [];
    for (var i = 0; i < 110; i++) {
      pieces.push({
        x: Math.random() * canvas.width,
        y: Math.random() * -canvas.height * 0.4,
        w: 7 + Math.random() * 6,
        h: 10 + Math.random() * 8,
        vy: 2.5 + Math.random() * 4,
        vx: (Math.random() - 0.5) * 3,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.2,
        color: colors[i % colors.length]
      });
    }

    var frames = 0;
    function tick() {
      frames += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach(function (p) {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (frames < 170) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  // ---------- Céu Estrelado de Belém ----------
  function initSnow() {
    var canvas = document.getElementById('snow-canvas');
    var ctx = canvas.getContext('2d');
    var stars = [];
    var shooting = null;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (var i = 0; i < 75; i++) {
      stars.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.9 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.025,
        gold: i % 3 === 0
      });
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (state.snowEnabled) {
        var isLight = state.theme !== 'dark';
        stars.forEach(function (s) {
          s.phase += s.speed;
          var alpha = (isLight ? 0.22 : 0.35) + Math.abs(Math.sin(s.phase)) * (isLight ? 0.28 : 0.55);
          ctx.fillStyle = s.gold
            ? 'rgba(245, 207, 116, ' + alpha.toFixed(2) + ')'
            : (isLight ? 'rgba(180, 127, 29, ' + (alpha * 0.7).toFixed(2) + ')' : 'rgba(252, 250, 242, ' + alpha.toFixed(2) + ')');
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        });

        if (!isLight) {
          if (!shooting && Math.random() < 0.004) {
            shooting = { x: Math.random() * canvas.width * 0.7, y: Math.random() * canvas.height * 0.3, vx: 9, vy: 4.5, life: 1 };
          }
          if (shooting) {
            ctx.strokeStyle = 'rgba(253, 230, 138, ' + shooting.life.toFixed(2) + ')';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(shooting.x, shooting.y);
            ctx.lineTo(shooting.x - 42, shooting.y - 21);
            ctx.stroke();
            shooting.x += shooting.vx;
            shooting.y += shooting.vy;
            shooting.life -= 0.035;
            if (shooting.life <= 0) shooting = null;
          }
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  // ---------- Eventos ----------
  function bindEvents() {
    // Abas e filtros
    document.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.tab = btn.getAttribute('data-tab');
        renderAll();
      });
    });

    document.querySelectorAll('[data-day]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.dayFilter = btn.getAttribute('data-day');
        renderAll();
      });
    });

    document.querySelectorAll('[data-status]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.statusFilter = btn.getAttribute('data-status');
        renderAll();
      });
    });

    // Botões do header / barra
    document.getElementById('btn-toggle-snow').addEventListener('click', function () {
      state.snowEnabled = !state.snowEnabled;
      saveState();
      renderAll();
    });

    document.getElementById('btn-tv-fullscreen').addEventListener('click', function () {
      var isTv = document.body.classList.toggle('tv-mode');
      this.textContent = isTv ? 'Sair do Modo TV' : 'Modo TV';
      try {
        if (isTv && document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(function () {});
        } else if (!isTv && document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        }
      } catch (err) {
        // Fallback silencioso caso o navegador bloqueie fullscreen
      }
    });

    var btnTheme = document.getElementById('btn-toggle-theme');
    if (btnTheme) {
      btnTheme.addEventListener('click', function () {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        saveState();
        renderAll();
      });
    }

    var btnLiveRoom = document.getElementById('btn-live-room');
    if (btnLiveRoom) {
      btnLiveRoom.addEventListener('click', function () {
        if (window.NatalSyncHost) window.NatalSyncHost.openRoomModal();
      });
    }

    document.getElementById('btn-edit-couples').addEventListener('click', openCouplesModal);
    var btnCup = document.getElementById('btn-open-cup-memory');
    if (btnCup) {
      btnCup.addEventListener('click', function () {
        if (window.CupMemoryGame) window.CupMemoryGame.open('memoria-copos-digital');
      });
    }
    document.getElementById('btn-champion').addEventListener('click', openChampionModal);

    var stickyBar = document.getElementById('sticky-scoreboard');
    if (stickyBar) {
      stickyBar.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-sticky-action]');
        if (!btn) return;
        var act = btn.getAttribute('data-sticky-action');
        if (act === 'tv') document.getElementById('btn-tv-fullscreen').click();
        if (act === 'champ') openChampionModal();
      });
    }

    window.addEventListener('scroll', function () {
      if (!stickyBar) return;
      stickyBar.classList.toggle('hidden', window.scrollY < 260);
    }, { passive: true });
    document.getElementById('btn-add-game').addEventListener('click', function () { openGameFormModal(null); });

    function resetGeneralRanking() {
      if (!confirm('Resetar o ranking geral? Todas as pontuações e marcações de provas concluídas serão zeradas, mantendo os nomes das equipes e as brincadeiras.')) return;
      state.scores = {};
      state.completed = {};
      state.gameProgress = {};
      saveState(false, true);
      renderAll();
      showScoreToast('Ranking geral resetado!');
    }

    var btnResetRanking = document.getElementById('btn-reset-ranking');
    if (btnResetRanking) btnResetRanking.addEventListener('click', resetGeneralRanking);

    // Rodapé
    document.getElementById('btn-reset-scores').addEventListener('click', resetGeneralRanking);

    // Delegação nos cards, tabela e materiais
    document.querySelector('main').addEventListener('click', function (e) {
      var target = e.target.closest('[data-action]');
      if (!target) return;
      var action = target.getAttribute('data-action');
      var gameId = target.getAttribute('data-game');
      var coupleId = target.getAttribute('data-couple');

      if (action === 'step-score') {
        var delta = Number(target.getAttribute('data-delta')) || 0;
        setScore(gameId, coupleId, getScore(gameId, coupleId) + delta);
        renderAll();
      } else if (action === 'set-preset') {
        var val = Number(target.getAttribute('data-val')) || 0;
        setScore(gameId, coupleId, val);
        renderAll();
      } else if (action === 'toggle-done') {
        state.completed[gameId] = !state.completed[gameId];
        saveState();
        renderAll();
      } else if (action === 'open-rules') {
        openRulesModal(gameId);
      } else if (action === 'open-cup-memory') {
        if (window.CupMemoryGame) window.CupMemoryGame.open(gameId);
      } else if (action === 'open-tv-game') {
        if (window.TVGames) window.TVGames.open(target.getAttribute('data-tv-type'), gameId);
      } else if (action === 'open-timer') {
        openTimerModal(gameId);
      } else if (action === 'edit-game') {
        openGameFormModal(gameId);
      } else if (action === 'delete-game') {
        var game = getActiveGames().find(function (g) { return g.id === gameId; });
        if (!game) return;
        if (!confirm('Remover "' + game.title + '" do cronograma?')) return;
        if (game.isDefault) {
          if (state.deletedDefaultIds.indexOf(gameId) === -1) state.deletedDefaultIds.push(gameId);
        } else {
          state.customGames = state.customGames.filter(function (g) { return g.id !== gameId; });
        }
        saveState();
        renderAll();
      }
    });

    document.querySelector('main').addEventListener('input', function (e) {
      var target = e.target;
      if (target.getAttribute('data-action') === 'input-score') {
        setScore(target.getAttribute('data-game'), target.getAttribute('data-couple'), target.value);
      }
    });

    document.querySelector('main').addEventListener('change', function (e) {
      var target = e.target;
      var action = target.getAttribute('data-action');
      if (action === 'input-score') {
        setScore(target.getAttribute('data-game'), target.getAttribute('data-couple'), target.value);
        renderAll();
      } else if (action === 'toggle-material') {
        var key = target.getAttribute('data-mat-key');
        state.checkedMaterials[key] = target.checked;
        saveState();
        renderAll();
      }
    });

    // Backup Nuvem & Exportação JSON
    var btnCloudSave = document.getElementById('btn-cloud-save');
    if (btnCloudSave) {
      btnCloudSave.addEventListener('click', function () {
        if (window.NatalSyncHost && window.NatalSyncHost.saveCloudBackup) {
          window.NatalSyncHost.saveCloudBackup(getSnapshot(), true);
          showScoreToast('Progresso salvo na nuvem!');
        }
      });
    }
    var btnCloudRestore = document.getElementById('btn-cloud-restore');
    if (btnCloudRestore) {
      btnCloudRestore.addEventListener('click', function () {
        if (window.NatalSyncHost && window.NatalSyncHost.restoreCloudBackup) {
          window.NatalSyncHost.restoreCloudBackup(true);
        }
      });
    }
    var btnExport = document.getElementById('btn-export-backup');
    if (btnExport) {
      btnExport.addEventListener('click', function () {
        var blob = new Blob([JSON.stringify(getSnapshot(), null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'gincana-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showScoreToast('Backup exportado!');
      });
    }
    var btnImport = document.getElementById('btn-import-backup');
    var inpImport = document.getElementById('input-import-backup');
    if (btnImport && inpImport) {
      btnImport.addEventListener('click', function () { inpImport.click(); });
      inpImport.addEventListener('change', function () {
        var file = inpImport.files && inpImport.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(String(reader.result || '{}'));
            restoreSnapshot(parsed, 'arquivo JSON');
          } catch (err) {
            showScoreToast('Arquivo de backup inválido!');
          }
          inpImport.value = '';
        };
        reader.readAsText(file);
      });
    }

    // Formulário de brincadeira
    document.getElementById('game-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var editId = document.getElementById('field-game-id').value.trim();
      var rulesText = document.getElementById('field-rules').value;
      var matsText = document.getElementById('field-materials').value;

      var payload = {
        title: document.getElementById('field-title').value.trim(),
        day: document.getElementById('field-day').value,
        time: document.getElementById('field-time').value,
        duration: document.getElementById('field-duration').value.trim(),
        category: document.getElementById('field-category').value.trim() || 'Diversão',
        timerSeconds: Math.max(10, Number(document.getElementById('field-timer').value) || 60),
        pointsPreset: [
          Math.max(0, Number(document.getElementById('field-pts-1').value) || 0),
          Math.max(0, Number(document.getElementById('field-pts-2').value) || 0),
          Math.max(0, Number(document.getElementById('field-pts-3').value) || 0)
        ],
        scoringNote: document.getElementById('field-scoring-note').value.trim(),
        description: document.getElementById('field-description').value.trim(),
        rules: rulesText.split('\n').map(function (s) { return s.trim(); }).filter(Boolean),
        materials: matsText.split(/[\n,]+/).map(function (s) { return s.trim(); }).filter(Boolean),
        referenceUrl: document.getElementById('field-reference-url').value.trim()
      };

      if (editId) {
        var isDefault = DEFAULTS.games.some(function (g) { return g.id === editId; });
        if (isDefault) {
          state.gameOverrides[editId] = payload;
        } else {
          state.customGames = state.customGames.map(function (g) {
            return g.id === editId ? Object.assign({}, g, payload) : g;
          });
        }
      } else {
        payload.id = 'custom-' + Date.now();
        state.customGames.push(payload);
      }

      saveState(false, true);
      closeAllModals();
      renderAll();
    });

    // Formulário das equipes
    document.getElementById('couples-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var fieldsEl = document.getElementById('couples-fields');
      if (fieldsEl) {
        fieldsEl.querySelectorAll('[data-team-single]').forEach(function (inp) {
          var idx = Number(inp.getAttribute('data-team-single'));
          if (modalDraftTeams[idx]) {
            var val = inp.value.trim();
            modalDraftTeams[idx].name = val;
            modalDraftTeams[idx].members = [val || 'Jogador'];
          }
        });
        fieldsEl.querySelectorAll('[data-team-name]').forEach(function (inp) {
          var idx = Number(inp.getAttribute('data-team-name'));
          if (modalDraftTeams[idx]) modalDraftTeams[idx].name = inp.value.trim();
        });
        fieldsEl.querySelectorAll('[data-team-member]').forEach(function (inp) {
          var parts = inp.getAttribute('data-team-member').split(':');
          var idx = Number(parts[0]);
          var mIdx = Number(parts[1]);
          if (modalDraftTeams[idx]) {
            modalDraftTeams[idx].members[mIdx] = inp.value.trim() || ('Pessoa ' + (mIdx + 1));
          }
        });
        fieldsEl.querySelectorAll('[data-team-csv]').forEach(function (inp) {
          var idx = Number(inp.getAttribute('data-team-csv'));
          var parsed = inp.value.split(/[,;]+/).map(function (s) { return s.trim(); }).filter(Boolean);
          if (modalDraftTeams[idx] && parsed.length) modalDraftTeams[idx].members = parsed;
        });
      }
      state.teamMode = normalizeTeamMode(modalDraftMode);
      state.couples = modalDraftTeams.map(function (t, idx) {
        var cleanMembers = normalizeMembers(t, state.teamMode);
        var cleanName = String(t.name || '').trim() || formatTeamNameFromMembers(cleanMembers);
        return {
          id: String(t.id || ('eq-' + (idx + 1))),
          name: cleanName,
          color: t.color || TEAM_PALETTE[idx % TEAM_PALETTE.length],
          emoji: t.emoji || 'star',
          members: cleanMembers
        };
      });
      saveState(false, true);
      closeAllModals();
      renderAll();
      showScoreToast('Equipes atualizadas (' + state.couples.length + ')!');
    });

    // Cronômetro
    document.getElementById('btn-timer-start').addEventListener('click', startOrPauseTimer);
    document.getElementById('btn-timer-reset').addEventListener('click', function () {
      pauseTimer();
      timer.remainingSeconds = timer.initialSeconds;
      document.getElementById('timer-status').textContent = 'Pronto para começar';
      updateTimerUI();
    });
    document.querySelectorAll('[data-timer-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        pauseTimer();
        var sec = Number(btn.getAttribute('data-timer-preset')) || 60;
        timer.initialSeconds = sec;
        timer.remainingSeconds = sec;
        document.getElementById('timer-status').textContent = 'Pronto para começar';
        updateTimerUI();
      });
    });

    // Fechar modais (evita fechar jogo na TV sem querer clicando fora)
    document.querySelectorAll('.modal-overlay').forEach(function (overlay) {
      overlay.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-modal]')) {
          closeAllModals();
          return;
        }
        if (e.target === overlay && overlay.id !== 'modal-tv-stage' && overlay.id !== 'modal-cup-memory') {
          closeAllModals();
        }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllModals();
    });
  }

  // ---------- API Pública para Mini-Jogos ----------
  window.NatalPanelAPI = {
    getCouples: function () {
      return clone(state.couples);
    },
    getTeamMode: function () {
      return state.teamMode || 'duplas';
    },
    getGameById: function (gameId) {
      return getActiveGames().find(function (g) { return g.id === gameId; }) || null;
    },
    getStandings: function () {
      return computeStandings(getActiveGames());
    },
    applyGameScores: function (gameId, scoreMap, markDone, allowNegative) {
      if (!gameId || !scoreMap) return;
      Object.keys(scoreMap).forEach(function (coupleId) {
        setScore(gameId, coupleId, scoreMap[coupleId], allowNegative);
      });
      if (markDone) {
        state.completed[gameId] = true;
        saveState();
      }
      renderAll();
      showScoreToast('Placar atualizado!');
    },
    addGameDelta: function (gameId, coupleId, delta, allowNegative) {
      if (!gameId || !coupleId) return;
      var current = getScore(gameId, coupleId);
      setScore(gameId, coupleId, current + (Number(delta) || 0), allowNegative);
      state.completed[gameId] = true;
      saveState();
      renderAll();
      showScoreToast('Pontuação ajustada!');
    },
    loadGameProgress: function (gameId) {
      if (!gameId || !state.gameProgress) return null;
      return state.gameProgress[gameId] ? clone(state.gameProgress[gameId]) : null;
    },
    saveGameProgress: function (gameId, data) {
      if (!gameId) return;
      if (!state.gameProgress) state.gameProgress = {};
      state.gameProgress[gameId] = clone(data);
      saveState();
    },
    clearGameProgress: function (gameId) {
      if (!gameId || !state.gameProgress) return;
      delete state.gameProgress[gameId];
      saveState();
    },
    getSnapshot: getSnapshot,
    restoreSnapshot: restoreSnapshot,
    hasProgress: hasProgress,
    showToast: showScoreToast,
    playBeep: playBeep,
    launchConfetti: launchConfetti,
    openModal: openModal,
    closeAllModals: closeAllModals
  };

  // ---------- Init ----------
  initSnow();
  bindEvents();
  renderAll();
  updateSaveStatusLabel();
  if (window.NatalSyncHost) window.NatalSyncHost.init();
})();
