(function () {
  'use strict';

  var ROOM_KEY = 'natal_v2_room_code';
  var HOST_TOKEN_KEY = 'natal_v2_host_token';
  var cfg = window.NATAL_SUPABASE_CONFIG || {};
  var sb = null;
  var channel = null;
  var roomCode = loadRoomCode();
  var hostToken = loadHostToken();
  var actionListener = null;
  var seenIds = {};
  var connectedPlayers = [];
  var lastCouples = [];
  var lastStandings = [];
  var lastActiveGame = { type: 'lobby' };
  var pushTimer = null;
  var backupTimer = null;
  var pendingBackupSnapshot = null;

  function loadRoomCode() {
    try {
      var saved = localStorage.getItem(ROOM_KEY);
      if (saved && saved.trim().length >= 3) return normalizeCode(saved);
    } catch (e) {}
    return normalizeCode(cfg.defaultRoom || 'FESTA26');
  }

  function loadHostToken() {
    try {
      var tok = localStorage.getItem(HOST_TOKEN_KEY);
      if (tok) return tok;
      tok = 'host-' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(HOST_TOKEN_KEY, tok);
      return tok;
    } catch (e) {
      return 'host-' + Math.random().toString(36).slice(2, 10);
    }
  }

  function normalizeCode(val) {
    var cleaned = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
    return cleaned.length >= 3 ? cleaned : 'FESTA26';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function ic(name, size) {
    return window.NatalIcons ? window.NatalIcons.svg(name, size || 16) : '';
  }

  function getPlayerUrl() {
    try {
      var u = new URL('player.html', window.location.href);
      u.searchParams.set('sala', roomCode);
      return u.toString();
    } catch (e) {
      return 'player.html?sala=' + encodeURIComponent(roomCode);
    }
  }

  function dispatchAction(row) {
    if (!row) return;
    if (row.actionType === 'host_state_backup') return;
    var dedupKey = row.clientMsgId || (row.id ? 'db-' + row.id : '');
    if (dedupKey) {
      if (seenIds[dedupKey]) return;
      seenIds[dedupKey] = true;
    }
    if (typeof actionListener === 'function') {
      try {
        actionListener(row);
      } catch (err) {
        console.warn('Erro ao processar ação do celular:', err);
      }
    }
  }

  function updateBadgeAndModal() {
    var badge = document.getElementById('live-count-badge');
    if (badge) {
      badge.textContent = String(connectedPlayers.length);
      badge.classList.toggle('is-active', connectedPlayers.length > 0);
    }
    var modal = document.getElementById('modal-live-room');
    if (modal && modal.classList.contains('open')) {
      renderRoomModalBody();
    }
  }

  function parsePresence() {
    if (!channel) return;
    var state = channel.presenceState();
    var list = [];
    Object.keys(state).forEach(function (key) {
      (state[key] || []).forEach(function (entry) {
        if (entry && entry.role === 'player') {
          list.push(entry);
        }
      });
    });
    connectedPlayers = list;
    updateBadgeAndModal();
  }

  function connectChannel() {
    if (!sb) return;
    if (channel) {
      try { sb.removeChannel(channel); } catch (e) {}
      channel = null;
    }
    seenIds = {};
    connectedPlayers = [];

    channel = sb.channel('room:' + roomCode, {
      config: { presence: { key: hostToken } }
    });

    channel
      .on('presence', { event: 'sync' }, parsePresence)
      .on('broadcast', { event: 'player_action' }, function (msg) {
        if (msg && msg.payload) dispatchAction(msg.payload);
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'player_actions',
        filter: 'room_code=eq.' + roomCode
      }, function (payload) {
        if (payload && payload.new) {
          var r = payload.new;
          dispatchAction({
            id: r.id,
            coupleId: r.couple_id,
            memberIdx: r.member_idx,
            memberName: r.member_name,
            actionType: r.action_type,
            payload: r.payload || {},
            roundKey: r.round_key || '',
            clientMsgId: r.payload && r.payload._msgId ? r.payload._msgId : undefined
          });
        }
      })
      .subscribe(function (status) {
        if (status === 'SUBSCRIBED') {
          channel.track({ role: 'host', at: Date.now() });
          pushRoomState(true);
        }
      });
  }

  function pushRoomState(immediate) {
    if (!sb) return;
    var payloadObj = {
      room_code: roomCode,
      host_token: hostToken,
      couples: lastCouples,
      standings: lastStandings,
      active_game: lastActiveGame,
      updated_at: new Date().toISOString()
    };

    if (channel) {
      try {
        channel.send({
          type: 'broadcast',
          event: 'state_sync',
          payload: payloadObj
        });
      } catch (e) {}
    }

    var doUpsert = function () {
      sb.from('party_rooms')
        .upsert(payloadObj, { onConflict: 'room_code' })
        .then(function (res) {
          if (res && res.error) console.warn('Supabase upsert error:', res.error.message);
        });
    };

    if (immediate) {
      if (pushTimer) clearTimeout(pushTimer);
      doUpsert();
    } else {
      if (pushTimer) clearTimeout(pushTimer);
      pushTimer = setTimeout(doUpsert, 140);
    }
  }

  function saveCloudBackup(snapshot, immediate) {
    if (!sb || !snapshot) return;
    var run = function () {
      var snapToSave = pendingBackupSnapshot || snapshot;
      pendingBackupSnapshot = null;
      sb.from('player_actions')
        .insert({
          room_code: roomCode,
          couple_id: '__host__',
          member_idx: 0,
          member_name: 'HOST',
          action_type: 'host_state_backup',
          round_key: '__HOST_BACKUP__',
          payload: snapToSave
        })
        .select('id')
        .single()
        .then(function (res) {
          if (res && res.error) {
            console.warn('Cloud backup error:', res.error.message);
            return;
          }
          var newId = res && res.data ? res.data.id : null;
          if (newId != null) {
            sb.from('player_actions')
              .delete()
              .eq('room_code', roomCode)
              .eq('round_key', '__HOST_BACKUP__')
              .eq('action_type', 'host_state_backup')
              .lt('id', newId)
              .then(function () {});
          }
        });
    };
    if (immediate) {
      if (backupTimer) {
        clearTimeout(backupTimer);
        backupTimer = null;
      }
      pendingBackupSnapshot = snapshot;
      run();
    } else {
      pendingBackupSnapshot = snapshot;
      if (backupTimer) clearTimeout(backupTimer);
      backupTimer = setTimeout(run, 1200);
    }
  }

  function flushPendingBackup() {
    if (!pendingBackupSnapshot || !cfg.url || !cfg.key) return;
    var snapToSend = pendingBackupSnapshot;
    pendingBackupSnapshot = null;
    if (backupTimer) {
      clearTimeout(backupTimer);
      backupTimer = null;
    }
    try {
      var headers = {
        'Content-Type': 'application/json',
        apikey: cfg.key,
        Prefer: 'return=minimal'
      };
      if (String(cfg.key).indexOf('eyJ') === 0) {
        headers.Authorization = 'Bearer ' + cfg.key;
      }
      fetch(String(cfg.url).replace(/\/+$/, '') + '/rest/v1/player_actions', {
        method: 'POST',
        keepalive: true,
        headers: headers,
        body: JSON.stringify({
          room_code: roomCode,
          couple_id: '__host__',
          member_idx: 0,
          member_name: 'HOST',
          action_type: 'host_state_backup',
          round_key: '__HOST_BACKUP__',
          payload: snapToSend
        })
      }).catch(function () {});
    } catch (e) {}
  }

  function scheduleCloudBackup(snapshot) {
    saveCloudBackup(snapshot, false);
  }

  function restoreCloudBackup(force, onDone) {
    var doneCalled = false;
    function done() {
      if (doneCalled) return;
      doneCalled = true;
      if (typeof onDone === 'function') onDone();
    }
    if (!sb || !window.NatalPanelAPI) {
      done();
      return;
    }
    sb.from('player_actions')
      .select('payload')
      .eq('room_code', roomCode)
      .eq('round_key', '__HOST_BACKUP__')
      .eq('action_type', 'host_state_backup')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(function (res) {
        var api = window.NatalPanelAPI;
        var localSnap = api.getSnapshot ? api.getSnapshot() : { savedAt: 0 };
        var localSavedAt = Number(localSnap.savedAt) || 0;
        if (!res || !res.data || !res.data.payload) {
          if (force && api.showToast) {
            api.showToast('Nenhum backup encontrado na nuvem para esta sala.');
          } else if (!force && localSavedAt > 0) {
            saveCloudBackup(localSnap, true);
          }
          done();
          return;
        }
        var cloudSnap = res.data.payload;
        var cloudSavedAt = Number(cloudSnap.savedAt) || 0;
        var shouldRestore = Boolean(force) || (localSavedAt === 0 && cloudSavedAt > 0) || (cloudSavedAt > localSavedAt);
        if (shouldRestore) {
          api.restoreSnapshot(cloudSnap, 'nuvem');
        } else if (localSavedAt > cloudSavedAt) {
          saveCloudBackup(localSnap, true);
        }
        done();
      }, function () {
        done();
      });
  }

  function init() {
    if (!cfg.url || !cfg.key || !window.supabase || !window.supabase.createClient) {
      console.warn('Supabase SDK ou config indisponível.');
      return;
    }
    if (!sb) {
      sb = window.supabase.createClient(cfg.url, cfg.key);
    }
    window.addEventListener('pagehide', flushPendingBackup);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPendingBackup();
    });
    restoreCloudBackup(false, function () {
      connectChannel();
    });
  }

  function setRoomCode(newCode) {
    roomCode = normalizeCode(newCode);
    try { localStorage.setItem(ROOM_KEY, roomCode); } catch (e) {}
    if (!sb) {
      renderRoomModalBody();
      return;
    }
    restoreCloudBackup(false, function () {
      connectChannel();
      renderRoomModalBody();
    });
  }

  function syncDashboard(couples, rankedStandings) {
    lastCouples = Array.isArray(couples) ? couples : [];
    lastStandings = Array.isArray(rankedStandings)
      ? rankedStandings.map(function (r) {
          return {
            rank: r.rank,
            total: r.total,
            wins: r.wins,
            couple: r.couple
          };
        })
      : [];
    pushRoomState(false);
  }

  function setActiveGame(gameState) {
    lastActiveGame = gameState || { type: 'lobby' };
    pushRoomState(true);
  }

  function clearActiveGame() {
    actionListener = null;
    lastActiveGame = { type: 'lobby' };
    pushRoomState(true);
  }

  function onPlayerAction(fn) {
    actionListener = typeof fn === 'function' ? fn : null;
  }

  function clearRoundActions(roundKey) {
    if (!sb || !roundKey) return;
    sb.from('player_actions')
      .delete()
      .eq('room_code', roomCode)
      .eq('round_key', roundKey)
      .then(function () {});
  }

  function renderRoomModalBody() {
    var body = document.getElementById('live-room-body');
    if (!body) return;
    var url = getPlayerUrl();
    var qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=230x230&margin=8&data=' + encodeURIComponent(url);

    var playersHtml = connectedPlayers.length
      ? connectedPlayers.map(function (p) {
          return (
            '<div class="connected-chip">' +
              '<span class="player-status-dot online"></span>' +
              '<strong>' + escapeHtml(p.memberName || 'Jogador') + '</strong>' +
              '<span class="milestone-note">(' + escapeHtml(p.coupleName || '') + ')</span>' +
            '</div>'
          );
        }).join('')
      : '<div class="milestone-note">Nenhum celular conectado ainda. Peça para os casais escanearem o QR Code ao lado!</div>';

    body.innerHTML = (
      '<div class="live-room-grid">' +
        '<div class="qr-card">' +
          '<img src="' + escapeHtml(qrUrl) + '" alt="QR Code para entrar pelo celular" width="210" height="210" />' +
          '<div class="milestone-note" style="margin-top:8px;">Aponte a câmera do celular para entrar direto</div>' +
        '</div>' +
        '<div class="live-room-info">' +
          '<div class="hero-badge" style="margin-bottom:8px;">SALA ATIVA: ' + escapeHtml(roomCode) + '</div>' +
          '<p class="game-desc" style="margin-bottom:12px;">Cada pessoa escolhe seu casal e nome no celular. A tela do celular muda automaticamente quando você abre um jogo na TV!</p>' +
          '<div class="form-group" style="margin-bottom:10px;">' +
            '<label for="live-room-url">Link direto para enviar no WhatsApp</label>' +
            '<div class="player-input-row">' +
              '<input id="live-room-url" class="form-control" type="text" readonly value="' + escapeHtml(url) + '" />' +
              '<button id="live-copy-url" class="btn btn-gold" type="button">' + ic('check', 14) + ' Copiar</button>' +
            '</div>' +
          '</div>' +
          '<div class="form-group" style="margin-bottom:14px;">' +
            '<label for="live-room-code-input">Código da sala (se quiser trocar)</label>' +
            '<div class="player-input-row">' +
              '<input id="live-room-code-input" class="form-control" type="text" value="' + escapeHtml(roomCode) + '" maxlength="16" style="text-transform:uppercase;max-width:170px;" />' +
              '<button id="live-change-code" class="btn" type="button">Atualizar Sala</button>' +
            '</div>' +
          '</div>' +
          '<div class="rules-section-title">Celulares Conectados (' + connectedPlayers.length + ')</div>' +
          '<div class="connected-list">' + playersHtml + '</div>' +
        '</div>' +
      '</div>'
    );

    var copyBtn = document.getElementById('live-copy-url');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var inp = document.getElementById('live-room-url');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(function () {
            copyBtn.textContent = 'Copiado!';
          });
        } else if (inp) {
          inp.select();
          document.execCommand('copy');
          copyBtn.textContent = 'Copiado!';
        }
      });
    }

    var changeBtn = document.getElementById('live-change-code');
    if (changeBtn) {
      changeBtn.addEventListener('click', function () {
        var val = document.getElementById('live-room-code-input').value;
        setRoomCode(val);
      });
    }
  }

  function openRoomModal() {
    renderRoomModalBody();
    if (window.NatalPanelAPI && window.NatalPanelAPI.openModal) {
      window.NatalPanelAPI.openModal('modal-live-room');
    }
  }

  window.NatalSyncHost = {
    init: init,
    getRoomCode: function () { return roomCode; },
    setRoomCode: setRoomCode,
    getPlayerUrl: getPlayerUrl,
    getConnectedPlayers: function () { return connectedPlayers.slice(); },
    syncDashboard: syncDashboard,
    setActiveGame: setActiveGame,
    clearActiveGame: clearActiveGame,
    onPlayerAction: onPlayerAction,
    clearRoundActions: clearRoundActions,
    saveCloudBackup: saveCloudBackup,
    scheduleCloudBackup: scheduleCloudBackup,
    restoreCloudBackup: restoreCloudBackup,
    openRoomModal: openRoomModal
  };
})();
