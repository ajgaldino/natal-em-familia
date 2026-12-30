(function () {
  'use strict';

  var cfg = window.NATAL_SUPABASE_CONFIG || {};
  var STORAGE_KEY = 'natal_v2_player_identity';
  var sb = null;
  var channel = null;

  var state = {
    roomCode: getInitialRoomCode(),
    connStatus: 'connecting', // 'connecting' | 'online' | 'error'
    couples: [],
    standings: [],
    activeGame: { type: 'lobby' },
    identity: loadIdentity(), // { coupleId, memberIdx, memberName, coupleName }
    sentByRound: {}, // { roundKey: { value, at } }
    draftText: '',
    cupSelectedColor: 'red',
    stopDrafts: {}, // { roundKey: [10 strings] }
    stopAutoSent: {}, // { roundKey: true }
    impostorPeek: {}, // { roundKey: true }
    unoPickBoard: {}, // { roundKey: boardIdx }
    stopClockTimer: null
  };

  function getInitialRoomCode() {
    try {
      var sp = new URLSearchParams(window.location.search);
      var q = sp.get('sala');
      if (q && q.trim().length >= 3) return normalizeCode(q);
    } catch (e) {}
    return normalizeCode(cfg.defaultRoom || 'FESTA26');
  }

  function normalizeCode(val) {
    var cleaned = String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
    return cleaned.length >= 3 ? cleaned : 'FESTA26';
  }

  function loadIdentity() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && parsed.coupleId) return parsed;
    } catch (e) {}
    return null;
  }

  function saveIdentity(idObj) {
    state.identity = idObj;
    try {
      if (idObj) localStorage.setItem(STORAGE_KEY, JSON.stringify(idObj));
      else localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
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

  function coupleEmblem(c, size) {
    var val = c && c.emoji ? c.emoji : 'star';
    return window.NatalIcons ? window.NatalIcons.couple(val, size || 'md') : escapeHtml(val);
  }

  function medalBadge(rank) {
    return window.NatalIcons ? window.NatalIcons.medal(rank, true) : String(rank) + 'º';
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

  function setConnBadge(status) {
    state.connStatus = status;
    var pill = document.getElementById('player-conn-pill');
    if (!pill) return;
    if (status === 'online') {
      pill.innerHTML = '<span class="player-status-dot online"></span> Ao vivo';
    } else if (status === 'error') {
      pill.innerHTML = '<span class="player-status-dot err"></span> Sem sinal';
    } else {
      pill.innerHTML = '<span class="player-status-dot"></span> Conectando';
    }
  }

  function applyRoomRow(row) {
    if (!row) return;
    if (Array.isArray(row.couples)) state.couples = row.couples;
    if (Array.isArray(row.standings)) state.standings = row.standings;
    if (row.active_game && typeof row.active_game === 'object') {
      state.activeGame = row.active_game;
    }
    // Atualiza nome do integrante caso o host tenha renomeado os casais
    if (state.identity && state.couples.length) {
      var found = state.couples.find(function (c) { return c.id === state.identity.coupleId; });
      if (found) {
        var members = getCoupleMembers(found);
        state.identity.coupleName = found.name;
        state.identity.memberName = members[state.identity.memberIdx] || state.identity.memberName;
      }
    }
    // Auto-envia rascunho do Stop/Adedonha quando a TV encerra a rodada
    if (state.identity && state.activeGame && state.activeGame.type === 'stop-tv' && state.activeGame.phase === 'review') {
      var sKey = state.activeGame.roundKey;
      if (sKey && !state.stopAutoSent[sKey] && state.stopDrafts[sKey]) {
        state.stopAutoSent[sKey] = true;
        sendAction('stop_submit', { answers: state.stopDrafts[sKey], shoutedStop: false }, sKey, 'auto');
      }
    }
    render();
  }

  function fetchRoomState() {
    if (!sb) return;
    sb.from('party_rooms')
      .select('room_code, couples, standings, active_game')
      .eq('room_code', state.roomCode)
      .maybeSingle()
      .then(function (res) {
        if (res && res.data) {
          applyRoomRow(res.data);
        } else {
          render();
        }
      });
  }

  function trackPresence() {
    if (!channel || !state.identity) return;
    try {
      channel.track({
        role: 'player',
        coupleId: state.identity.coupleId,
        memberIdx: state.identity.memberIdx,
        memberName: state.identity.memberName,
        coupleName: state.identity.coupleName,
        at: Date.now()
      });
    } catch (e) {}
  }

  function connectRoom() {
    if (!sb) return;
    if (channel) {
      try { sb.removeChannel(channel); } catch (e) {}
      channel = null;
    }
    setConnBadge('connecting');
    var label = document.getElementById('player-room-label');
    if (label) label.textContent = 'Sala: ' + state.roomCode;

    channel = sb.channel('room:' + state.roomCode);
    channel
      .on('broadcast', { event: 'state_sync' }, function (msg) {
        if (msg && msg.payload) applyRoomRow(msg.payload);
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'party_rooms',
        filter: 'room_code=eq.' + state.roomCode
      }, function (payload) {
        if (payload && payload.new) applyRoomRow(payload.new);
      })
      .subscribe(function (status) {
        if (status === 'SUBSCRIBED') {
          setConnBadge('online');
          trackPresence();
          fetchRoomState();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnBadge('error');
        }
      });
  }

  function sendBroadcastOnly(actionType, payload, roundKey) {
    if (!channel || !state.identity) return;
    try {
      channel.send({
        type: 'broadcast',
        event: 'player_action',
        payload: {
          coupleId: state.identity.coupleId,
          memberIdx: state.identity.memberIdx,
          memberName: state.identity.memberName,
          actionType: actionType,
          payload: payload || {},
          roundKey: roundKey || '',
          clientMsgId: 'b-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)
        }
      });
    } catch (e) {}
  }

  function sendAction(actionType, payload, roundKey, localValue) {
    if (!sb || !state.identity) return;
    var msgId = 'm-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    var fullPayload = Object.assign({}, payload || {}, { _msgId: msgId });

    if (roundKey && localValue !== undefined) {
      state.sentByRound[roundKey] = { value: localValue, at: Date.now() };
    }

    if (channel) {
      try {
        channel.send({
          type: 'broadcast',
          event: 'player_action',
          payload: {
            coupleId: state.identity.coupleId,
            memberIdx: state.identity.memberIdx,
            memberName: state.identity.memberName,
            actionType: actionType,
            payload: fullPayload,
            roundKey: roundKey || '',
            clientMsgId: msgId
          }
        });
      } catch (e) {}
    }

    sb.from('player_actions')
      .insert({
        room_code: state.roomCode,
        couple_id: state.identity.coupleId,
        member_idx: state.identity.memberIdx,
        member_name: state.identity.memberName,
        action_type: actionType,
        payload: fullPayload,
        round_key: roundKey || ''
      })
      .then(function (res) {
        if (res && res.error) console.warn('Erro ao enviar ação:', res.error.message);
      });

    render();
  }

  function renderIdentityScreen(app) {
    var roomBox = (
      '<div class="player-card">' +
        '<div class="turn-spotlight-eyebrow">Entrar na Sala</div>' +
        '<div class="player-input-row" style="margin-bottom:8px;">' +
          '<input id="p-room-input" class="form-control" type="text" value="' + escapeHtml(state.roomCode) + '" maxlength="16" style="text-transform:uppercase;" />' +
          '<button id="p-room-join" class="btn btn-gold" type="button">Conectar</button>' +
        '</div>' +
        '<div class="milestone-note">Digite o código mostrado na TV (padrão: FESTA26).</div>' +
      '</div>'
    );

    var couplesHtml = '';
    if (!state.couples.length) {
      couplesHtml = (
        '<div class="player-card">' +
          '<p class="game-desc">Aguardando a TV abrir a sala <strong>' + escapeHtml(state.roomCode) + '</strong>... Assim que o painel da TV carregar, os 3 casais aparecem aqui!</p>' +
          '<button id="p-refresh-room" class="btn" type="button" style="margin-top:10px;">' + ic('rotate-ccw', 14) + ' Atualizar</button>' +
        '</div>'
      );
    } else {
      couplesHtml = '<div class="player-card"><div class="turn-spotlight-eyebrow" style="margin-bottom:10px;">Quem é você? Toque no seu nome</div>' +
        state.couples.map(function (c) {
          var members = getCoupleMembers(c);
          if (members.length === 1) {
            return (
              '<div class="player-couple-group">' +
                '<button class="btn player-pick-btn" type="button" style="width:100%;" data-pick-couple="' + escapeHtml(c.id) + '" data-pick-idx="0" data-pick-name="' + escapeHtml(members[0]) + '" data-pick-cname="' + escapeHtml(c.name) + '">' +
                  coupleEmblem(c, 'sm') + ' ' + escapeHtml(members[0]) +
                '</button>' +
              '</div>'
            );
          }
          return (
            '<div class="player-couple-group">' +
              '<div class="player-couple-head">' + coupleEmblem(c, 'sm') + ' <strong>' + escapeHtml(c.name) + '</strong></div>' +
              '<div class="player-vote-grid">' +
                members.map(function (mName, mIdx) {
                  return (
                    '<button class="btn player-pick-btn" type="button" data-pick-couple="' + escapeHtml(c.id) + '" data-pick-idx="' + mIdx + '" data-pick-name="' + escapeHtml(mName) + '" data-pick-cname="' + escapeHtml(c.name) + '">' +
                      ic('user', 15) + ' ' + escapeHtml(mName) +
                    '</button>'
                  );
                }).join('') +
              '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>';
    }

    app.innerHTML = roomBox + couplesHtml;

    document.getElementById('p-room-join').addEventListener('click', function () {
      var code = document.getElementById('p-room-input').value;
      state.roomCode = normalizeCode(code);
      connectRoom();
    });

    var refBtn = document.getElementById('p-refresh-room');
    if (refBtn) refBtn.addEventListener('click', fetchRoomState);

    app.querySelectorAll('[data-pick-couple]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        saveIdentity({
          coupleId: this.getAttribute('data-pick-couple'),
          memberIdx: Number(this.getAttribute('data-pick-idx')) || 0,
          memberName: this.getAttribute('data-pick-name'),
          coupleName: this.getAttribute('data-pick-cname')
        });
        trackPresence();
        render();
      });
    });
  }

  function renderStandingsCard() {
    if (!state.standings || !state.standings.length) return '';
    return (
      '<div class="player-card">' +
        '<div class="turn-spotlight-eyebrow" style="margin-bottom:10px;">' + ic('trophy', 13) + ' Placar ao Vivo</div>' +
        '<div class="player-standings-list">' +
          state.standings.map(function (item) {
            var isMe = state.identity && item.couple && item.couple.id === state.identity.coupleId;
            return (
              '<div class="player-standing-row ' + (isMe ? 'is-me' : '') + '">' +
                '<div style="display:flex;align-items:center;gap:8px;">' +
                  medalBadge(item.rank) +
                  coupleEmblem(item.couple, 'sm') +
                  '<strong>' + escapeHtml(item.couple ? item.couple.name : 'Casal') + '</strong>' +
                '</div>' +
                '<span class="player-pts-tag">' + (item.total || 0) + ' pts</span>' +
              '</div>'
            );
          }).join('') +
        '</div>' +
      '</div>'
    );
  }

  function renderIdentityStrip() {
    var c = state.couples.find(function (x) { return x.id === state.identity.coupleId; }) || { emoji: 'star', name: state.identity.coupleName };
    return (
      '<div class="player-me-strip">' +
        coupleEmblem(c, 'sm') +
        '<div><strong>' + escapeHtml(state.identity.memberName) + '</strong> <span class="milestone-note">(' + escapeHtml(c.name) + ')</span></div>' +
      '</div>'
    );
  }

  function renderActiveGameCard(g) {
    var me = state.identity;
    var type = g && g.type ? g.type : 'lobby';

    // 1. LOBBY
    if (type === 'lobby') {
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Aguardando a TV</div>' +
          '<div class="sintonia-question" style="font-size:1.25rem;margin-bottom:6px;">Tudo pronto!</div>' +
          '<p class="game-desc">Quando a TV abrir uma brincadeira, seus controles aparecem aqui automaticamente.</p>' +
        '</div>'
      );
    }

    // 2. GRANDE FINAL: SHOW DO NATAL
    if (type === 'jeopardy-natal') {
      var rKey = g.roundKey || ('jp-' + g.qIdx);
      var sent = state.sentByRound[rKey];
      if (g.phase === 'ready') {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Grande Final • Pergunta ' + g.num + ' de ' + g.totalQ + '</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">' + ic('eye-off', 18) + ' Pergunta oculta</div>' +
            '<p class="game-desc">Olhe para a TV! A pergunta será exibida em instantes.</p>' +
          '</div>'
        );
      }
      if (g.phase === 'reading' || g.phase === 'writing') {
        return (
          '<div class="player-card">' +
            '<div class="turn-spotlight-eyebrow">Grande Final • Pergunta ' + g.num + ' de ' + g.totalQ + ' • ' + escapeHtml(g.level || '') + '</div>' +
            '<div class="sintonia-question" style="font-size:1.15rem;text-align:left;margin-bottom:12px;">' + escapeHtml(g.q || '') + '</div>' +
            (g.phase === 'reading'
              ? '<div class="milestone-note" style="text-align:center;">' + ic('clock', 14) + ' Aguarde o cronômetro iniciar na TV (você já pode ir digitando)...</div>'
              : '<div class="cm-timer-text" style="text-align:center;margin-bottom:10px;">' + ic('timer', 18) + ' Tempo rolando na TV!</div>') +
            '<div class="player-input-row" style="margin-top:10px;">' +
              '<input id="p-final-input" class="form-control" type="text" placeholder="Digite a resposta do seu casal..." value="' + escapeHtml(state.draftText || (sent ? sent.value : '')) + '" />' +
              '<button id="p-final-send" class="btn btn-gold" type="button">' + ic('check', 15) + ' Enviar</button>' +
            '</div>' +
            (sent ? '<div class="tv-feedback" style="margin-top:10px;">Resposta enviada: <strong>' + escapeHtml(sent.value) + '</strong></div>' : '') +
          '</div>'
        );
      }
      if (g.phase === 'scoring') {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Tempo Esgotado!</div>' +
            '<div class="sintonia-question" style="font-size:1.15rem;">' + escapeHtml(g.q || '') + '</div>' +
            (sent ? '<div class="emoji-answer-box" style="margin-bottom:10px;">Sua resposta: ' + escapeHtml(sent.value) + '</div>' : '<p class="game-desc">Nenhuma resposta enviada pelo celular.</p>') +
            (g.answer ? '<div class="tv-feedback">Resposta correta: <strong>' + escapeHtml(g.answer) + '</strong></div>' : '') +
          '</div>'
        );
      }
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Grande Final</div>' +
          '<p class="game-desc">Confira o resultado final na TV!</p>' +
        '</div>'
      );
    }

    // 3. SINTONIA DE CASAL / MAIORIA DA TURMA
    if (type === 'sintonia-tv') {
      if (g.playMode === 'majority') {
        var majKey = g.roundKey || ('st-maj-' + (g.qStep || 0));
        var majVote = state.sentByRound[majKey];
        var opts = Array.isArray(g.options) ? g.options : [];
        var noneMajIdx = opts.length;
        var majLabel = function (idx) {
          return idx === noneMajIdx ? 'Ninguém' : (opts[idx] || '');
        };
        if (g.phase === 'hidden') {
          return (
            '<div class="player-card" style="text-align:center;">' +
              '<div class="turn-spotlight-eyebrow">Maioria da Turma • Pergunta ' + ((g.qStep || 0) + 1) + ' de ' + (g.totalQ || 10) + '</div>' +
              '<div class="sintonia-question" style="font-size:1.2rem;">' + ic('eye-off', 18) + ' Pergunta oculta</div>' +
              '<p class="game-desc">Aguardando a TV revelar a pergunta para todos votarem!</p>' +
            '</div>'
          );
        }
        if (g.phase === 'done') {
          return (
            '<div class="player-card" style="text-align:center;">' +
              '<div class="turn-spotlight-eyebrow">Maioria da Turma</div>' +
              '<div class="sintonia-question" style="font-size:1.25rem;">Rodada concluída!</div>' +
              '<p class="game-desc">Confira o ranking final na TV!</p>' +
            '</div>'
          );
        }
        if (g.phase === 'revealed') {
          var wLabels = Array.isArray(g.winningLabels) ? g.winningLabels : [];
          var wIdxs = Array.isArray(g.winnerIdxs) ? g.winnerIdxs : [];
          var won = majVote && wIdxs.indexOf(Number(majVote.value)) !== -1;
          return (
            '<div class="player-card" style="text-align:center;">' +
              '<div class="turn-spotlight-eyebrow">Resultado • Pergunta ' + ((g.qStep || 0) + 1) + '</div>' +
              '<div class="sintonia-question" style="font-size:1.1rem;margin-bottom:10px;">“' + escapeHtml(g.q || '') + '”</div>' +
              '<div class="emoji-answer-box" style="margin-bottom:10px;">Mais votado(a): ' + escapeHtml(wLabels.join(' & ') || '—') + '</div>' +
              (majVote
                ? '<div class="tv-feedback">' + (won ? '+5 pts! Você acertou a maioria!' : 'Você votou em: ' + escapeHtml(majLabel(majVote.value))) + '</div>'
                : '<p class="game-desc">Você não votou nesta rodada.</p>') +
            '</div>'
          );
        }
        return (
          '<div class="player-card">' +
            '<div class="turn-spotlight-eyebrow">Maioria da Turma • Pergunta ' + ((g.qStep || 0) + 1) + ' de ' + (g.totalQ || 10) + '</div>' +
            '<div class="sintonia-question" style="font-size:1.15rem;margin-bottom:12px;">“' + escapeHtml(g.q || '') + '”</div>' +
            '<div class="player-vote-grid">' +
              opts.map(function (pName, idx) {
                var picked = majVote && majVote.value === idx;
                return (
                  '<button class="btn player-big-btn ' + (picked ? 'btn-gold' : '') + '" type="button" data-st-vote="' + idx + '">' +
                    ic('user', 16) + ' ' + escapeHtml(pName) +
                  '</button>'
                );
              }).join('') +
            '</div>' +
            '<button class="btn player-big-btn ' + (majVote && majVote.value === noneMajIdx ? 'btn-gold' : 'btn-ghost') + '" type="button" data-st-vote="' + noneMajIdx + '" style="width:100%;margin-top:10px;">' +
              ic('ban', 16) + ' Ninguém' +
            '</button>' +
            (majVote ? '<div class="tv-feedback" style="margin-top:12px;">Voto secreto enviado: <strong>' + escapeHtml(majLabel(majVote.value)) + '</strong></div>' : '') +
          '</div>'
        );
      }

      if (g.coupleId !== me.coupleId) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Sintonia de Casal</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">Vez de: ' + escapeHtml(g.coupleName || 'Outro casal') + '</div>' +
            '<p class="game-desc">Acompanhe pela TV! Quando chegar a vez do seu casal, seus botões de voto aparecem aqui.</p>' +
          '</div>'
        );
      }
      if (g.done) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Sintonia de Casal</div>' +
            '<div class="sintonia-question" style="font-size:1.25rem;">Turno concluído!</div>' +
            '<p class="game-desc">Veja a pontuação do casal na TV.</p>' +
          '</div>'
        );
      }
      if (!g.revealed) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Sua Vez • Pergunta ' + ((g.qStep || 0) + 1) + ' de ' + (g.totalQ || 7) + '</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">' + ic('eye-off', 18) + ' Pergunta oculta</div>' +
            '<p class="game-desc">Fiquem posicionados! A pergunta vai aparecer na TV já já.</p>' +
          '</div>'
        );
      }
      var sKey = g.roundKey || ('st-' + g.coupleId + '-' + g.qStep);
      var myVote = state.sentByRound[sKey];
      var members = g.members || ['Pessoa 1', 'Pessoa 2'];
      var noneIdx = members.length;
      var voteLabel = function (idx) {
        return idx === noneIdx ? 'Ninguém' : (members[idx] || '');
      };
      return (
        '<div class="player-card">' +
          '<div class="turn-spotlight-eyebrow">Voto Secreto • Pergunta ' + ((g.qStep || 0) + 1) + ' de ' + (g.totalQ || 7) + '</div>' +
          '<div class="sintonia-question" style="font-size:1.15rem;margin-bottom:12px;">“' + escapeHtml(g.q || '') + '”</div>' +
          '<div class="player-vote-grid">' +
            members.map(function (mName, mIdx) {
              var picked = myVote && myVote.value === mIdx;
              return (
                '<button class="btn player-big-btn ' + (picked ? 'btn-gold' : '') + '" type="button" data-st-vote="' + mIdx + '">' +
                  ic('user', 18) + ' ' + escapeHtml(mName) +
                '</button>'
              );
            }).join('') +
          '</div>' +
          '<button class="btn player-big-btn ' + (myVote && myVote.value === noneIdx ? 'btn-gold' : 'btn-ghost') + '" type="button" data-st-vote="' + noneIdx + '" style="width:100%;margin-top:10px;">' +
            ic('ban', 16) + ' Nenhum dos dois' +
          '</button>' +
          (myVote ? '<div class="tv-feedback" style="margin-top:12px;">Voto secreto enviado: <strong>' + escapeHtml(voteLabel(myVote.value)) + '</strong></div>' : '') +
        '</div>'
      );
    }

    // 4. CRAVE OS 10 SEGUNDOS
    if (type === 'ten-seconds') {
      var isMyCouple = g.coupleId === me.coupleId;
      var isMyTurn = isMyCouple && (g.mode === 'couple' || g.memberIdx === me.memberIdx);
      if (!isMyTurn || g.phase !== 'turn') {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Crave os ' + (g.targetSec || 10) + ' Segundos</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">Vez de: ' + escapeHtml(g.memberName || 'Outro jogador') + '</div>' +
            '<p class="game-desc">Acompanhe pela TV! Quando for sua vez, o botão de controle aparece aqui.</p>' +
          '</div>'
        );
      }
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Sua Vez! Meta: ' + (g.targetSec || 10) + ' segundos</div>' +
          (g.hasResult
            ? '<div class="emoji-answer-box" style="margin-bottom:10px;">Tempo cravado: ' + Number(g.resultTime || 0).toFixed(2) + 's</div>' +
              '<p class="game-desc">Aguarde o próximo turno na TV.</p>'
            : '<button id="p-ts-toggle" class="btn player-giant-btn ' + (g.running ? 'btn-red' : 'btn-gold') + '" type="button">' +
                (g.running ? ic('stop', 24) + ' PARAR AGORA!' : ic('play', 24) + ' INICIAR CRONÔMETRO') +
              '</button>' +
              '<p class="milestone-note" style="margin-top:10px;">O visor na TV some após 3 segundos!</p>') +
        '</div>'
      );
    }

    // 5. CARTAS SECRETAS (TABU / MÍMICA / DESENHO NAS COSTAS)
    if (type === 'taboo-tv' || type === 'mimica-tv' || type === 'back-draw-tv') {
      var st = g.secretTarget || {};
      var isSecretHolder = st.coupleId === me.coupleId && st.memberIdx === me.memberIdx;
      var isMyCoupleCard = st.coupleId === me.coupleId;

      if (!isMyCoupleCard) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(g.title || 'Jogo na TV') + '</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">Vez de: ' + escapeHtml(g.activeCoupleName || 'Outro casal') + '</div>' +
            '<p class="game-desc">Acompanhe pela TV até chegar a vez do seu casal!</p>' +
          '</div>'
        );
      }

      if (!isSecretHolder) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(g.title || 'Sua Vez') + '</div>' +
            '<div class="sintonia-question" style="font-size:1.25rem;">' + ic('eye-off', 20) + ' Você vai adivinhar!</div>' +
            '<p class="game-desc">Não olhe para o celular do seu par! Preste atenção nas dicas.</p>' +
          '</div>'
        );
      }

      if (type === 'taboo-tv') {
        if (g.phase !== 'running') {
          return (
            '<div class="player-card" style="text-align:center;">' +
              '<div class="turn-spotlight-eyebrow">Tabu • Você dá as dicas!</div>' +
              '<p class="game-desc">Quando seu par estiver pronto, clique em Valendo na TV (ou aguarde).</p>' +
            '</div>'
          );
        }
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Carta Secreta • Só você vê!</div>' +
            '<div class="player-secret-box">' +
              '<div class="taboo-word" style="font-size:1.8rem;">' + escapeHtml(g.word || '') + '</div>' +
              '<div class="milestone-note" style="margin:6px 0;">PROIBIDO FALAR:</div>' +
              '<div class="taboo-forbid-list">' +
                (g.forbid || []).map(function (f) { return '<span class="taboo-forbid">' + ic('ban', 12) + ' ' + escapeHtml(f) + '</span>'; }).join('') +
              '</div>' +
            '</div>' +
            '<div class="player-vote-grid" style="margin-top:12px;">' +
              '<button class="btn btn-gold player-big-btn" type="button" data-tb-act="ok">' + ic('check', 16) + ' Acertou (+1)</button>' +
              '<button class="btn player-big-btn" type="button" data-tb-act="pass">' + ic('skip-forward', 16) + ' Passar</button>' +
            '</div>' +
          '</div>'
        );
      }

      if (type === 'mimica-tv') {
        if (g.phase !== 'running') {
          return (
            '<div class="player-card" style="text-align:center;">' +
              '<div class="turn-spotlight-eyebrow">Mímica • Você faz a mímica!</div>' +
              '<p class="game-desc">Quando seu par estiver pronto, clique em Valendo na TV!</p>' +
            '</div>'
          );
        }
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Mímica Secreta • Só você vê!</div>' +
            '<div class="player-secret-box">' +
              '<div class="milestone-note">' + escapeHtml(g.tag || '') + '</div>' +
              '<div class="taboo-word" style="font-size:1.85rem;margin-top:6px;">' + escapeHtml(g.text || '') + '</div>' +
            '</div>' +
            '<div class="player-vote-grid" style="margin-top:12px;">' +
              '<button class="btn btn-gold player-big-btn" type="button" data-mm-act="ok">' + ic('check', 16) + ' Acertou (+1)</button>' +
              '<button class="btn player-big-btn" type="button" data-mm-act="pass">' + ic('skip-forward', 16) + ' Passar</button>' +
            '</div>' +
          '</div>'
        );
      }

      // back-draw-tv
      if (!g.revealed) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Desenho nas Costas • Sua Vez!</div>' +
            '<p class="game-desc">Quando seu par estiver com papel e caneta pronto, revele na TV para ver o desenho aqui.</p>' +
          '</div>'
        );
      }
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">' + escapeHtml(g.tierLabel || 'Desenho Secreto') + '</div>' +
          '<div class="player-secret-box">' +
            (window.NatalIcons && g.sketch ? window.NatalIcons.sketch(g.sketch) : '') +
            '<div class="taboo-word" style="font-size:1.7rem;">' + escapeHtml(g.name || '') + '</div>' +
            '<div class="milestone-note">Dica: ' + escapeHtml(g.tip || '') + '</div>' +
          '</div>' +
        '</div>'
      );
    }

    // 6. GENIUS MUSICAL
    if (type === 'genius-tv') {
      var padCount = Math.min(6, Math.max(4, Number(g.padCount) || 4));
      var roundLabel = 'Rodada ' + (g.roundNum || 1) + '/' + (g.totalRounds || 3) + ' (' + padCount + ' cores)';
      var isMyGeniusTurn = g.coupleId === me.coupleId && g.memberIdx === me.memberIdx;
      if (!isMyGeniusTurn) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Genius Musical • ' + roundLabel + '</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">Vez de: ' + escapeHtml(g.memberName || 'Outro jogador') + '</div>' +
            '<p class="game-desc">Acompanhe pela TV!</p>' +
          '</div>'
        );
      }
      var PADS = [
        { id: 0, icon: 'star', cls: 'pad-gold' },
        { id: 1, icon: 'zap', cls: 'pad-blue' },
        { id: 2, icon: 'heart', cls: 'pad-red' },
        { id: 3, icon: 'crown', cls: 'pad-green' },
        { id: 4, icon: 'flame', cls: 'pad-purple' },
        { id: 5, icon: 'bell', cls: 'pad-orange' }
      ];
      var activePads = PADS.slice(0, padCount);
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Genius Musical • ' + roundLabel + ' • Sua Vez!</div>' +
          '<div class="cm-phase-label" style="margin-bottom:10px;">' +
            (g.phase === 'showing' ? 'Observe a sequência na TV...' : (g.phase === 'input' ? 'Repita os ' + (g.seqLen || 1) + ' passos aqui!' : 'Aguardando início na TV...')) +
          '</div>' +
          '<div class="player-pad-grid pads-' + padCount + '">' +
            activePads.map(function (p) {
              return '<button class="genius-pad ' + p.cls + '" type="button" data-p-gpad="' + p.id + '" ' + (g.phase !== 'input' ? 'disabled style="opacity:0.45;"' : '') + '>' + ic(p.icon, 36) + '</button>';
            }).join('') +
          '</div>' +
        '</div>'
      );
    }

    // 7. MEMÓRIA DOS COPOS
    if (type === 'cup-memory') {
      if (g.coupleId !== me.coupleId || g.phase !== 'build') {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Memória dos Copos • Fase ' + (g.stageLevel || 1) + '</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">Vez de: ' + escapeHtml(g.coupleName || 'Casal') + '</div>' +
            '<p class="game-desc">' + (g.phase === 'memorize' ? 'Memorize a pirâmide na TV!' : 'Quando chegar a fase de montar do seu casal, os copos aparecem aqui.') + '</p>' +
          '</div>'
        );
      }
      var COLOR_META = {
        red: { label: 'Vermelho', hex: '#ef4444' },
        green: { label: 'Verde', hex: '#22c55e' },
        white: { label: 'Branco', hex: '#f8fafc' },
        gold: { label: 'Dourado', hex: '#facc15' }
      };
      var colors = g.colors || ['red', 'green', 'white'];
      if (colors.indexOf(state.cupSelectedColor) === -1) state.cupSelectedColor = colors[0];
      var guess = g.guess || [];
      var pyrHtml = guess.map(function (row, rIdx) {
        return '<div class="cm-row">' + row.map(function (col, cIdx) {
          var cls = col ? 'cup-' + col : 'cup-empty';
          return '<button class="cup-slot is-interactive ' + cls + '" type="button" data-p-cup="' + rIdx + '-' + cIdx + '"><span class="cup-body">' + (col ? '' : '+') + '</span></button>';
        }).join('') + '</div>';
      }).join('');

      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Reconstrua a Pirâmide!</div>' +
          '<div class="cm-palette" style="margin:6px 0 12px;">' +
            colors.map(function (col) {
              var meta = COLOR_META[col] || { label: col, hex: '#ccc' };
              return '<button class="cm-swatch ' + (state.cupSelectedColor === col ? 'active' : '') + '" type="button" data-p-ccol="' + col + '"><span class="cm-swatch-dot" style="background:' + meta.hex + '"></span>' + meta.label + '</button>';
            }).join('') +
          '</div>' +
          '<div class="cm-pyramid">' + pyrHtml + '</div>' +
          '<div class="player-vote-grid" style="margin-top:12px;">' +
            '<button id="p-cup-clear" class="btn btn-ghost" type="button">' + ic('eraser', 14) + ' Limpar</button>' +
            '<button id="p-cup-submit" class="btn btn-gold" type="button">' + ic('check', 15) + ' Conferir!</button>' +
          '</div>' +
        '</div>'
      );
    }

    // 8. CONTAGEM REGRESSIVA DA VIRADA
    if (type === 'countdown-tv') {
      var isCelebrate = g.phase === 'celebrate';
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Contagem da Virada</div>' +
          '<div class="sintonia-question" style="font-size:' + (isCelebrate ? '1.8rem' : '1.45rem') + ';color:var(--gold);margin:10px 0;">' +
            escapeHtml(isCelebrate ? (g.label || 'FELIZ ANO NOVO!') : (g.remainingSec ? (g.remainingSec <= 10 ? g.remainingSec + '!' : g.remainingSec + 's') : 'Contando...')) +
          '</div>' +
          '<p class="game-desc">' + (isCelebrate ? 'Muita paz, alegria e celebração para toda a família!' : 'Acompanhe os segundos finais pela TV!') + '</p>' +
        '</div>'
      );
    }

    // 9. CAMPAINHA RELÂMPAGO (BUZZER)
    if (type === 'buzzer-tv') {
      var buzzList = Array.isArray(g.buzzes) ? g.buzzes : [];
      var myKey = g.mode === 'individual' ? (me.coupleId + ':' + me.memberIdx) : me.coupleId;
      var myEntry = buzzList.find(function (b) {
        var bk = g.mode === 'individual' ? (b.coupleId + ':' + b.memberIdx) : b.coupleId;
        return bk === myKey;
      });
      var btnText = 'AGUARDANDO LIBERAR...';
      var btnClass = 'is-locked';
      var subText = 'Fique com o dedo pronto! Quando a TV liberar, aperte primeiro.';
      if (myEntry) {
        btnText = myEntry.rank === 1 ? 'VOCÊ FOI O 1º!' : ('VOCÊ FOI O ' + myEntry.rank + 'º (+' + myEntry.deltaMs + 'ms)');
        btnClass = myEntry.rank === 1 ? 'is-winner' : 'is-queued';
        subText = myEntry.rank === 1 ? 'Responda agora!' : 'Aguarde na fila caso o 1º erre.';
      } else if (g.armed) {
        btnText = 'APERTAR AGORA!';
        btnClass = 'is-armed';
        subText = g.promptText ? ('Tema: ' + g.promptText) : 'Valendo! Toque na campainha o mais rápido possível!';
      }
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Campainha Relâmpago • Rodada ' + (g.roundNum || 1) + '</div>' +
          '<p class="game-desc" style="margin-bottom:14px;">' + escapeHtml(subText) + '</p>' +
          '<button id="p-buzzer-btn" class="buzzer-btn-giant ' + btnClass + '" type="button" ' + (!g.armed || Boolean(myEntry) ? 'disabled' : '') + '>' +
            escapeHtml(btnText) +
          '</button>' +
        '</div>'
      );
    }

    // 10. STOP / ADEDONHA (10 CATEGORIAS)
    if (type === 'stop-tv') {
      var cats = Array.isArray(g.categories) ? g.categories : [];
      var sKey = g.roundKey || 'stop';
      if (g.phase === 'idle') {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Stop / Adedonha • 10 Categorias</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">Aguardando a TV sortear a letra...</div>' +
            '<p class="game-desc">Assim que a rodada começar, os 10 campos aparecem aqui!</p>' +
          '</div>'
        );
      }
      if (g.phase === 'review') {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Stop • Letra ' + escapeHtml(g.letter || '') + '</div>' +
            '<div class="sintonia-question" style="font-size:1.25rem;">STOP! Rodada encerrada!</div>' +
            '<p class="game-desc">Acompanhe a correção das 10 categorias na televisão.</p>' +
          '</div>'
        );
      }
      if (!state.stopDrafts[sKey]) {
        state.stopDrafts[sKey] = cats.map(function () { return ''; });
      }
      var draftArr = state.stopDrafts[sKey];
      var filledCount = draftArr.filter(function (v) { return String(v || '').trim().length > 0; }).length;
      var hasSent = Boolean(state.sentByRound[sKey]);
      var elapsed = g.startedAt ? Math.floor((Date.now() - g.startedAt) / 1000) : 0;
      var rem = Math.max(0, (Number(g.durationSec) || 90) - elapsed);

      return (
        '<div class="player-card" data-stop-form="' + escapeHtml(sKey) + '">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;">' +
            '<div style="display:flex;align-items:center;gap:10px;">' +
              '<span class="stop-letter-badge" style="width:46px;height:46px;font-size:1.5rem;">' + escapeHtml(g.letter || 'A') + '</span>' +
              '<div><div class="turn-spotlight-eyebrow" style="margin:0;">Stop • Rodada ' + (g.roundNum || 1) + '</div><div id="p-stop-status" class="milestone-note" style="margin:0;">' + filledCount + ' / ' + cats.length + ' preenchidas</div></div>' +
            '</div>' +
            '<div id="p-stop-clock" class="cm-timer-text" style="font-size:1.45rem;">' + rem + 's</div>' +
          '</div>' +
          '<div class="stop-mobile-inputs">' +
            cats.map(function (cat, idx) {
              return (
                '<label class="stop-mobile-field">' +
                  '<span>' + (idx + 1) + '. ' + escapeHtml(cat) + '</span>' +
                  '<input class="form-control" type="text" data-stop-cat="' + idx + '" value="' + escapeHtml(draftArr[idx] || '') + '" placeholder="Com a letra ' + escapeHtml(g.letter || '') + '..." />' +
                '</label>'
              );
            }).join('') +
          '</div>' +
          '<div class="player-vote-grid" style="margin-top:12px;">' +
            '<button id="p-stop-send" class="btn btn-gold" type="button">' + ic('check', 15) + (hasSent ? ' Atualizar Respostas' : ' Enviar Respostas') + '</button>' +
            '<button id="p-stop-shout" class="btn btn-red" type="button" ' + (filledCount < 6 ? 'disabled style="opacity:0.5;"' : '') + '>GRITAR STOP! (' + filledCount + '/6+)</button>' +
          '</div>' +
        '</div>'
      );
    }

    // 11. O IMPOSTOR (ESPIÃO SECRETO)
    if (type === 'impostor-tv') {
      var rKey = g.roundKey || 'imp';
      var assignments = g.assignments || {};
      var myKey = me.coupleId + ':' + me.memberIdx;
      var myRole = assignments[myKey];
      if (!myRole && Array.isArray(g.players)) {
        var byName = g.players.find(function (p) { return p.name === me.memberName; });
        if (byName) myRole = assignments[byName.key];
      }
      if (!myRole) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">O Impostor</div>' +
            '<div class="sintonia-question" style="font-size:1.15rem;">' + (g.phase === 'setup' ? 'Aguardando a TV sortear os papéis...' : 'Você está assistindo a esta rodada!') + '</div>' +
          '</div>'
        );
      }

      if (g.phase === 'reveal') {
        var imps = Array.isArray(g.revealedImpostors) ? g.revealedImpostors : [];
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Fim da Rodada • Revelação</div>' +
            '<div class="impostor-role-card is-impostor">' +
              '<div style="font-size:0.85rem;font-weight:700;color:var(--crimson);">IMPOSTOR(ES):</div>' +
              '<div style="font-size:1.3rem;font-weight:800;margin:4px 0;">' + imps.map(function (i) { return escapeHtml(i.name); }).join(' • ') + '</div>' +
              '<div class="milestone-note">Palavra Secreta: <strong>' + escapeHtml(g.revealedWord || '') + '</strong></div>' +
            '</div>' +
          '</div>'
        );
      }

      var isPeek = Boolean(state.impostorPeek[rKey]);
      var roleHtml = !isPeek
        ? '<button id="p-imp-peek" class="btn btn-gold" type="button" style="width:100%;padding:14px;">' + ic('eye', 16) + ' Ver Meu Papel Secreto</button>'
        : (myRole.isImpostor
            ? '<div class="impostor-role-card is-impostor">' +
                '<div class="sintonia-question" style="color:var(--crimson);font-size:1.3rem;">VOCÊ É O IMPOSTOR!</div>' +
                '<div class="milestone-note">Categoria: <strong>' + escapeHtml(myRole.category) + '</strong></div>' +
                (myRole.hint ? '<div class="impostor-hint-box">Dica: <strong>' + escapeHtml(myRole.hint) + '</strong></div>' : '<div class="milestone-note">Sem dica — improvise!</div>') +
                (myRole.partnerNames && myRole.partnerNames.length ? '<div class="impostor-partners-box">Parceiro(s) Impostor(es): <strong>' + escapeHtml(myRole.partnerNames.join(', ')) + '</strong></div>' : '') +
              '</div>'
            : '<div class="impostor-role-card is-citizen">' +
                '<div class="turn-spotlight-eyebrow">Palavra Secreta</div>' +
                '<div class="sintonia-question" style="color:var(--emerald);font-size:1.4rem;">' + escapeHtml(myRole.word) + '</div>' +
                '<div class="milestone-note">Categoria: <strong>' + escapeHtml(myRole.category) + '</strong></div>' +
              '</div>') +
          '<button id="p-imp-peek" class="btn btn-sm btn-ghost" type="button" style="width:100%;margin-top:8px;">' + ic('eye-off', 14) + ' Esconder Papel</button>';

      var voteHtml = '';
      if (g.phase === 'voting' && Array.isArray(g.players)) {
        var myVote = state.sentByRound[rKey];
        voteHtml = (
          '<div style="margin-top:14px;border-top:1px solid var(--border-subtle);padding-top:12px;">' +
            '<div class="turn-spotlight-eyebrow" style="margin-bottom:8px;">Vote em quem você acha que é Impostor:</div>' +
            '<div class="player-vote-grid">' +
              g.players.map(function (p) {
                var picked = myVote && myVote.value === p.key;
                return '<button class="btn ' + (picked ? 'btn-gold' : 'btn-ghost') + '" type="button" data-imp-vote="' + escapeHtml(p.key) + '">' + escapeHtml(p.name) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        );
      }

      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">O Impostor • ' + escapeHtml(g.modeLabel || '') + '</div>' +
          (g.starterName ? '<p class="game-desc" style="margin-bottom:10px;">Começa falando: <strong>' + escapeHtml(g.starterName) + '</strong></p>' : '') +
          roleHtml +
          voteHtml +
        '</div>'
      );
    }

    // 12. SUPER JOGO DA VELHA UNO (9 TABULEIROS ONLINE)
    if (type === 'uno-ttt-tv') {
      var pA = g.playerA || {};
      var pB = g.playerB || {};
      var isA = me.coupleId === pA.coupleId && (!g.useBatteries || Number(me.memberIdx) === Number(pA.memberIdx));
      var isB = me.coupleId === pB.coupleId && (!g.useBatteries || Number(me.memberIdx) === Number(pB.memberIdx));
      var myMark = isA ? 'X' : (isB ? 'O' : null);
      var mg = g.game;

      if (g.mode !== 'online' || !mg) {
        return (
          '<div class="player-card" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Super Jogo da Velha UNO</div>' +
            '<div class="sintonia-question" style="font-size:1.2rem;">' + escapeHtml(pA.name || 'A') + ' × ' + escapeHtml(pB.name || 'B') + '</div>' +
            '<p class="game-desc">Acompanhe o chaveamento na TV!</p>' +
          '</div>'
        );
      }

      var isMyTurn = Boolean(myMark && mg.turn === myMark && mg.phase !== 'finished');
      var cardBadge = mg.drawnCard
        ? '<span class="uttt-mobile-card color-' + escapeHtml(mg.drawnCard.color) + '">' + escapeHtml(mg.drawnCard.label) + '</span>'
        : '<span class="uttt-mobile-card color-back">UNO</span>';

      var actionHtml = '';
      if (!myMark) {
        actionHtml = '<p class="game-desc">Você está assistindo a este confronto! Acompanhe os 9 tabuleiros na TV.</p>';
      } else if (mg.phase === 'finished') {
        actionHtml = '<div class="emoji-answer-box">Fim dos 9 tabuleiros! ' + mg.xBoards + ' × ' + mg.oBoards + '</div>';
      } else if (!isMyTurn) {
        var oppName = mg.turn === 'X' ? (pA.name || 'X') : (pB.name || 'O');
        actionHtml = '<p class="game-desc">Vez de <strong>' + escapeHtml(oppName) + ' (' + mg.turn + ')</strong> jogar...</p>';
      } else if (mg.phase === 'draw' || mg.phase === 'closed-board') {
        actionHtml = (
          '<button id="p-uttt-draw" class="btn btn-gold" type="button" style="width:100%;padding:16px;font-size:1.05rem;">' +
            ic('cards', 18) + ' VIRAR CARTA DE UNO!' +
          '</button>'
        );
      } else if (mg.phase === 'place') {
        var allowed = Array.isArray(mg.allowedBoards) ? mg.allowedBoards : [];
        var rKey = g.roundKey || 'uttt';
        var selectedBoard = allowed.length === 1 ? allowed[0] : (allowed.indexOf(state.unoPickBoard[rKey]) !== -1 ? state.unoPickBoard[rKey] : allowed[0]);
        var targetBoard = mg.boards[selectedBoard];
        actionHtml = (
          (allowed.length > 1
            ? '<div class="turn-spotlight-eyebrow" style="margin-bottom:6px;">Coringa ★! Escolha o tabuleiro:</div>' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-bottom:10px;">' +
                allowed.map(function (bIdx) {
                  return '<button type="button" class="btn btn-sm ' + (bIdx === selectedBoard ? 'btn-gold' : 'btn-ghost') + '" data-uttt-pick-board="' + bIdx + '">#' + (bIdx + 1) + '</button>';
                }).join('') +
              '</div>'
            : '<div class="turn-spotlight-eyebrow" style="margin-bottom:8px;">Marque ' + myMark + ' no Tabuleiro #' + (selectedBoard + 1) + '</div>') +
          (targetBoard
            ? '<div class="uttt-mobile-zoom-board">' +
                targetBoard.cells.map(function (val, cIdx) {
                  return '<button type="button" class="uttt-cell uttt-cell-lg ' + (val ? 'mark-' + val : '') + '" ' + (val === null ? 'data-uttt-cell="' + selectedBoard + ':' + cIdx + '"' : 'disabled') + '>' + escapeHtml(val || '') + '</button>';
                }).join('') +
              '</div>'
            : '')
        );
      }

      var miniMapHtml = (
        '<div class="uttt-minimap">' +
          mg.boards.map(function (b, bIdx) {
            var cls = b.status === 'X' ? 'is-won-x' : (b.status === 'O' ? 'is-won-o' : (b.status === 'D' ? 'is-draw' : ''));
            var isAlw = mg.phase === 'place' && mg.allowedBoards && mg.allowedBoards.indexOf(bIdx) !== -1;
            return '<div class="uttt-minimap-tile ' + cls + (isAlw ? ' is-allowed' : '') + '">' + (b.status || ('#' + (bIdx + 1))) + '</div>';
          }).join('') +
        '</div>'
      );

      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">' + escapeHtml(g.label || 'Jogo da Velha UNO') + (myMark ? ' • Você é ' + myMark : '') + '</div>' +
          '<div style="display:flex;align-items:center;justify-content:center;gap:12px;margin:8px 0;">' +
            '<strong>' + escapeHtml(pA.name || 'X') + ': ' + mg.xBoards + '</strong>' +
            cardBadge +
            '<strong>' + mg.oBoards + ' :' + escapeHtml(pB.name || 'O') + '</strong>' +
          '</div>' +
          '<p class="milestone-note" style="margin-bottom:10px;">' + escapeHtml(mg.message || '') + '</p>' +
          actionHtml +
          miniMapHtml +
        '</div>'
      );
    }

    // 13. BOMBA RELÓGIO
    if (type === 'bomb-tv') {
      var isMyBomb = g.phase === 'ticking' && g.activeCoupleId === me.coupleId && (g.mode === 'team' || Number(g.activeMemberIdx) === Number(me.memberIdx));
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Bomba Relógio</div>' +
          '<div class="sintonia-question" style="font-size:1.15rem;margin-bottom:10px;">“' + escapeHtml(g.prompt || 'Aguardando tema...') + '”</div>' +
          (isMyBomb
            ? '<button id="p-bomb-pass" class="buzzer-btn-giant is-armed" type="button">PASSAR BOMBA!</button>'
            : '<p class="game-desc">' + (g.phase === 'ticking' ? 'Bomba com: <strong>' + escapeHtml(g.activeName || '') + '</strong>' : (g.phase === 'exploded' ? 'BOOM!' : 'Aguardando acender o pavio na TV...')) + '</p>') +
        '</div>'
      );
    }

    // 14. 2 VERDADES E 1 MENTIRA
    if (type === 'two-truths-tv') {
      var auth = g.author || {};
      var isAuth = auth.coupleId === me.coupleId && Number(auth.memberIdx) === Number(me.memberIdx);
      var rKey2 = g.roundKey || 'tt';
      if (g.phase === 'write') {
        if (!isAuth) {
          return '<div class="player-card" style="text-align:center;"><div class="turn-spotlight-eyebrow">2 Verdades e 1 Mentira</div><p class="game-desc"><strong>' + escapeHtml(auth.name || 'Autor') + '</strong> está escrevendo no celular...</p></div>';
        }
        return (
          '<div class="player-card" data-preserve-form="tt-' + escapeHtml(rKey2) + '">' +
            '<div class="turn-spotlight-eyebrow">Escreva 2 Verdades e 1 Mentira</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
              '<input id="p-tt-1" class="form-control" type="text" placeholder="Verdade 1..." />' +
              '<input id="p-tt-2" class="form-control" type="text" placeholder="Verdade 2..." />' +
              '<input id="p-tt-lie" class="form-control" type="text" placeholder="A Mentira..." />' +
              '<button id="p-tt-send" class="btn btn-gold" type="button">Enviar para a TV</button>' +
            '</div>' +
          '</div>'
        );
      }
      if (g.phase === 'vote' && !isAuth) {
        var myV = state.sentByRound[rKey2];
        var stmts = g.statements || [];
        return (
          '<div class="player-card">' +
            '<div class="turn-spotlight-eyebrow">Qual é a MENTIRA de ' + escapeHtml(auth.name || '') + '?</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
              stmts.map(function (txt, idx) {
                var picked = myV && myV.value === idx;
                return '<button class="btn ' + (picked ? 'btn-gold' : 'btn-ghost') + '" type="button" data-tt-vote="' + idx + '" style="text-align:left;white-space:normal;">' + escapeHtml(txt) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        );
      }
      return '<div class="player-card" style="text-align:center;"><div class="turn-spotlight-eyebrow">2 Verdades e 1 Mentira</div><p class="game-desc">Confira o resultado na TV!</p></div>';
    }

    // 15. DICIONÁRIO MALUCO (JOGO DO BLEFE)
    if (type === 'bluff-dict-tv') {
      var rKeyB = g.roundKey || 'bd';
      if (g.phase === 'write') {
        var sentB = state.sentByRound[rKeyB + '-w'];
        return (
          '<div class="player-card" data-preserve-form="bdw-' + escapeHtml(rKeyB) + '">' +
            '<div class="turn-spotlight-eyebrow">Dicionário Maluco</div>' +
            '<div class="sintonia-question" style="font-size:1.3rem;">' + escapeHtml(g.word || '') + '</div>' +
            '<div class="player-input-row" style="margin-top:8px;">' +
              '<input id="p-bd-input" class="form-control" type="text" placeholder="Invente uma definição..." value="' + escapeHtml(sentB ? sentB.value : '') + '" />' +
              '<button id="p-bd-send" class="btn btn-gold" type="button">Enviar</button>' +
            '</div>' +
            (sentB ? '<div class="tv-feedback" style="margin-top:8px;">Definição enviada!</div>' : '') +
          '</div>'
        );
      }
      if (g.phase === 'vote') {
        var sentBV = state.sentByRound[rKeyB + '-v'];
        var opts = (g.options || []).filter(function (o) { return o.id !== me.coupleId; });
        return (
          '<div class="player-card">' +
            '<div class="turn-spotlight-eyebrow">Qual é a definição real de ' + escapeHtml(g.word || '') + '?</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px;">' +
              opts.map(function (o) {
                var picked = sentBV && sentBV.value === o.id;
                return '<button class="btn ' + (picked ? 'btn-gold' : 'btn-ghost') + '" type="button" data-bd-vote="' + escapeHtml(o.id) + '" style="text-align:left;white-space:normal;">' + escapeHtml(o.text) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        );
      }
      return '<div class="player-card" style="text-align:center;"><div class="turn-spotlight-eyebrow">Dicionário Maluco</div><p class="game-desc">Confira a definição real na TV!</p></div>';
    }

    // 16. DESENHO AO VIVO (GARTIC)
    if (type === 'gartic-tv') {
      var drw = g.drawer || {};
      var isDrawer = drw.coupleId === me.coupleId && Number(drw.memberIdx) === Number(me.memberIdx);
      var rKeyG = g.roundKey || 'gt';
      if (g.phase === 'playing' && isDrawer) {
        return (
          '<div class="player-card" data-preserve-form="gt-' + escapeHtml(rKeyG) + '" style="text-align:center;">' +
            '<div class="turn-spotlight-eyebrow">Desenhe na tela para a TV! (' + escapeHtml(g.category || '') + ')</div>' +
            '<div class="sintonia-question" style="font-size:1.35rem;color:var(--gold);margin-bottom:8px;">' + escapeHtml(g.word || '') + '</div>' +
            '<div style="display:flex;justify-content:center;gap:6px;margin-bottom:8px;">' +
              ['#171a2b', '#ef4444', '#2563eb', '#16a34a', '#eab308'].map(function (col) {
                return '<button type="button" class="btn btn-sm" data-gt-col="' + col + '" style="background:' + col + ';width:30px;height:28px;padding:0;"></button>';
              }).join('') +
              '<button id="p-gt-clear" class="btn btn-sm btn-ghost" type="button">Limpar</button>' +
            '</div>' +
            '<canvas id="p-gartic-canvas" width="320" height="200" style="width:100%;max-width:340px;background:#fff;border:2px solid var(--border-subtle);border-radius:6px;touch-action:none;"></canvas>' +
          '</div>'
        );
      }
      if (g.phase === 'playing') {
        return (
          '<div class="player-card" data-preserve-form="gtg-' + escapeHtml(rKeyG) + '">' +
            '<div class="turn-spotlight-eyebrow">Adivinhe o Desenho • ' + escapeHtml(g.category || '') + '</div>' +
            '<div class="player-input-row" style="margin-top:8px;">' +
              '<input id="p-gt-guess" class="form-control" type="text" placeholder="O que é o desenho?" />' +
              '<button id="p-gt-send" class="btn btn-gold" type="button">Enviar</button>' +
            '</div>' +
          '</div>'
        );
      }
      return '<div class="player-card" style="text-align:center;"><div class="turn-spotlight-eyebrow">Desenho ao Vivo</div><p class="game-desc">Acompanhe pela TV!</p></div>';
    }

    // 17. LEILÃO EU CONSIGO
    if (type === 'auction-tv') {
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Leilão “Eu Consigo!”</div>' +
          '<div class="sintonia-question" style="font-size:1.15rem;margin-bottom:8px;">“' + escapeHtml(g.prompt || '') + '”</div>' +
          '<div class="milestone-note" style="margin-bottom:10px;">Maior lance: <strong>' + (g.bidValue || 5) + ' itens</strong> (' + escapeHtml(g.bidderName || '') + ')</div>' +
          (g.phase === 'bid'
            ? '<div class="player-vote-grid"><button class="btn btn-gold" type="button" data-auc-p="1">+1 Lance</button><button class="btn" type="button" data-auc-p="2">+2 Lances</button></div>'
            : '<p class="game-desc">Acompanhe os 30 segundos na TV!</p>') +
        '</div>'
      );
    }

    // 18. COMPLETE A MÚSICA
    if (type === 'lyrics-tv') {
      var rKeyL = g.roundKey || 'lyr';
      var sentL = state.sentByRound[rKeyL];
      if (g.phase === 'playing') {
        return (
          '<div class="player-card" data-preserve-form="lyr-' + escapeHtml(rKeyL) + '">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(g.artist || '') + ' • ' + escapeHtml(g.song || '') + '</div>' +
            '<p class="game-desc">“' + escapeHtml(g.before || '') + ' _____?”</p>' +
            '<div class="player-input-row" style="margin-top:8px;">' +
              '<input id="p-lyr-input" class="form-control" type="text" placeholder="Complete o trecho..." value="' + escapeHtml(sentL ? sentL.value : '') + '" />' +
              '<button id="p-lyr-send" class="btn btn-gold" type="button">Enviar</button>' +
            '</div>' +
            (sentL ? '<div class="tv-feedback" style="margin-top:8px;">Enviado!</div>' : '') +
          '</div>'
        );
      }
      return '<div class="player-card" style="text-align:center;"><div class="turn-spotlight-eyebrow">Complete a Música</div><p class="game-desc">' + (g.missing ? 'Refrão: ' + escapeHtml(g.missing) : 'Aguardando música na TV...') + '</p></div>';
    }

    // 19. PALAVRA SECRETA (TERMO)
    if (type === 'termo-tv') {
      var isMyTermo = !g.solved && g.activeCoupleId === me.coupleId;
      return (
        '<div class="player-card" data-preserve-form="tm-' + escapeHtml(g.roundKey || '') + '" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">Palavra Secreta (5 Letras)</div>' +
          (isMyTermo
            ? '<div class="player-input-row" style="margin-top:8px;"><input id="p-tm-input" class="form-control" type="text" maxlength="5" placeholder="5 letras..." style="text-transform:uppercase;text-align:center;" /><button id="p-tm-send" class="btn btn-gold" type="button">Chutar</button></div>'
            : '<p class="game-desc">' + (g.solved ? 'Palavra: ' + escapeHtml(g.secret || '') : 'Vez de: <strong>' + escapeHtml(g.activeCoupleName || '') + '</strong>') + '</p>') +
        '</div>'
      );
    }

    // 20. OSCAR DA FAMÍLIA
    if (type === 'oscar-tv') {
      var rKeyO = g.roundKey || 'osc';
      if (g.phase === 'voting') {
        var sentO = state.sentByRound[rKeyO];
        return (
          '<div class="player-card">' +
            '<div class="turn-spotlight-eyebrow">Oscar da Família</div>' +
            '<div class="sintonia-question" style="font-size:1.15rem;margin-bottom:10px;">' + escapeHtml(g.category || '') + '</div>' +
            '<div class="player-vote-grid">' +
              (g.players || []).map(function (p) {
                var picked = sentO && sentO.value === p.key;
                return '<button class="btn ' + (picked ? 'btn-gold' : 'btn-ghost') + '" type="button" data-osc-vote="' + escapeHtml(p.key) + '">' + escapeHtml(p.name) + '</button>';
              }).join('') +
            '</div>' +
          '</div>'
        );
      }
      return (
        '<div class="player-card" style="text-align:center;">' +
          '<div class="turn-spotlight-eyebrow">' + escapeHtml(g.category || 'Oscar') + '</div>' +
          '<div class="sintonia-question" style="color:var(--gold);">' + escapeHtml((g.winners || []).join(' & ') || 'Resultado na TV!') + '</div>' +
        '</div>'
      );
    }

    // 21. OUTROS JOGOS (ESPECTADOR AO VIVO)
    return (
      '<div class="player-card" style="text-align:center;">' +
        '<div class="turn-spotlight-eyebrow">Jogando agora na TV</div>' +
        '<div class="sintonia-question" style="font-size:1.25rem;margin-bottom:6px;">' + escapeHtml(g.title || 'Prova em andamento') + '</div>' +
        (g.activePersonName ? '<p class="game-desc">Na vez: <strong>' + escapeHtml(g.activePersonName) + '</strong></p>' : '<p class="game-desc">Acompanhe pela televisão!</p>') +
      '</div>'
    );
  }

  function bindActiveGameEvents(app) {
    var finalSend = document.getElementById('p-final-send');
    var finalInput = document.getElementById('p-final-input');
    if (finalInput) {
      finalInput.addEventListener('input', function () { state.draftText = this.value; });
    }
    if (finalSend && finalInput) {
      finalSend.addEventListener('click', function () {
        var txt = finalInput.value.trim();
        if (!txt) return;
        var g = state.activeGame;
        var rKey = g.roundKey || ('jp-' + g.qIdx);
        state.draftText = txt;
        sendAction('final_answer', { text: txt }, rKey, txt);
      });
    }

    app.querySelectorAll('[data-st-vote]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var g = state.activeGame;
        var sKey = g.roundKey || ('st-' + g.coupleId + '-' + g.qStep);
        var idx = Number(this.getAttribute('data-st-vote'));
        sendAction('sintonia_vote', { choiceIdx: idx }, sKey, idx);
      });
    });

    var tsBtn = document.getElementById('p-ts-toggle');
    if (tsBtn) {
      tsBtn.addEventListener('click', function () {
        var g = state.activeGame;
        sendAction('ten_seconds_toggle', {}, g.roundKey || 'ts', Date.now());
      });
    }

    app.querySelectorAll('[data-tb-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sendAction('taboo_action', { act: this.getAttribute('data-tb-act') }, state.activeGame.roundKey || 'tb');
      });
    });

    app.querySelectorAll('[data-mm-act]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sendAction('mimica_action', { act: this.getAttribute('data-mm-act') }, state.activeGame.roundKey || 'mm');
      });
    });

    app.querySelectorAll('[data-p-gpad]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sendAction('genius_pad', { padIdx: Number(this.getAttribute('data-p-gpad')) }, state.activeGame.roundKey || 'gn');
      });
    });

    app.querySelectorAll('[data-p-ccol]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.cupSelectedColor = this.getAttribute('data-p-ccol');
        render();
      });
    });

    app.querySelectorAll('[data-p-cup]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = this.getAttribute('data-p-cup').split('-');
        sendAction('cup_tap', {
          r: Number(parts[0]),
          c: Number(parts[1]),
          color: state.cupSelectedColor
        }, state.activeGame.roundKey || 'cm');
      });
    });

    var cupClr = document.getElementById('p-cup-clear');
    if (cupClr) cupClr.addEventListener('click', function () { sendAction('cup_clear', {}, state.activeGame.roundKey || 'cm'); });
    var cupSub = document.getElementById('p-cup-submit');
    if (cupSub) cupSub.addEventListener('click', function () { sendAction('cup_submit', {}, state.activeGame.roundKey || 'cm'); });

    var bzBtn = document.getElementById('p-buzzer-btn');
    if (bzBtn) {
      bzBtn.addEventListener('click', function () {
        var g = state.activeGame;
        sendAction('buzzer_press', { at: Date.now() }, g.roundKey || 'bz', Date.now());
      });
    }

    app.querySelectorAll('[data-stop-cat]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        var g = state.activeGame;
        var sKey = g.roundKey || 'stop';
        var idx = Number(this.getAttribute('data-stop-cat'));
        if (!state.stopDrafts[sKey]) state.stopDrafts[sKey] = [];
        state.stopDrafts[sKey][idx] = this.value;
        var filled = state.stopDrafts[sKey].filter(function (v) { return String(v || '').trim().length > 0; }).length;
        var stEl = document.getElementById('p-stop-status');
        if (stEl) stEl.textContent = filled + ' / ' + ((g.categories && g.categories.length) || 10) + ' preenchidas';
        var shoutBtn = document.getElementById('p-stop-shout');
        if (shoutBtn) {
          shoutBtn.disabled = filled < 6;
          shoutBtn.style.opacity = filled < 6 ? '0.5' : '1';
          shoutBtn.textContent = 'GRITAR STOP! (' + filled + '/6+)';
        }
      });
    });

    var stopSend = document.getElementById('p-stop-send');
    if (stopSend) {
      stopSend.addEventListener('click', function () {
        var g = state.activeGame;
        var sKey = g.roundKey || 'stop';
        var arr = state.stopDrafts[sKey] || [];
        state.stopAutoSent[sKey] = true;
        sendAction('stop_submit', { answers: arr, shoutedStop: false }, sKey, Date.now());
      });
    }

    var stopShout = document.getElementById('p-stop-shout');
    if (stopShout) {
      stopShout.addEventListener('click', function () {
        var g = state.activeGame;
        var sKey = g.roundKey || 'stop';
        var arr = state.stopDrafts[sKey] || [];
        state.stopAutoSent[sKey] = true;
        sendAction('stop_submit', { answers: arr, shoutedStop: true }, sKey, Date.now());
      });
    }

    var impPeekBtn = document.getElementById('p-imp-peek');
    if (impPeekBtn) {
      impPeekBtn.addEventListener('click', function () {
        var rKey = state.activeGame.roundKey || 'imp';
        state.impostorPeek[rKey] = !state.impostorPeek[rKey];
        render();
      });
    }

    app.querySelectorAll('[data-imp-vote]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rKey = state.activeGame.roundKey || 'imp';
        var targetKey = this.getAttribute('data-imp-vote');
        sendAction('impostor_vote', { targetKey: targetKey }, rKey, targetKey);
      });
    });

    var utttDraw = document.getElementById('p-uttt-draw');
    if (utttDraw) {
      utttDraw.addEventListener('click', function () {
        var rKey = state.activeGame.roundKey || 'uttt';
        sendAction('uno_ttt_draw', {}, rKey, Date.now());
      });
    }

    app.querySelectorAll('[data-uttt-pick-board]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rKey = state.activeGame.roundKey || 'uttt';
        state.unoPickBoard[rKey] = Number(this.getAttribute('data-uttt-pick-board'));
        render();
      });
    });

    app.querySelectorAll('[data-uttt-cell]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var rKey = state.activeGame.roundKey || 'uttt';
        var parts = this.getAttribute('data-uttt-cell').split(':');
        sendAction('uno_ttt_move', { boardIdx: Number(parts[0]), cellIdx: Number(parts[1]) }, rKey, Date.now());
      });
    });

    var bombBtn = document.getElementById('p-bomb-pass');
    if (bombBtn) bombBtn.addEventListener('click', function () { sendAction('bomb_pass', {}, state.activeGame.roundKey || 'bm'); });

    var ttSend = document.getElementById('p-tt-send');
    if (ttSend) ttSend.addEventListener('click', function () {
      var t1 = document.getElementById('p-tt-1').value.trim();
      var t2 = document.getElementById('p-tt-2').value.trim();
      var lie = document.getElementById('p-tt-lie').value.trim();
      if (t1 && t2 && lie) sendAction('two_truths_submit', { t1: t1, t2: t2, lie: lie }, state.activeGame.roundKey || 'tt', 'sent');
    });
    app.querySelectorAll('[data-tt-vote]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = Number(this.getAttribute('data-tt-vote'));
        sendAction('two_truths_vote', { idx: idx }, state.activeGame.roundKey || 'tt', idx);
      });
    });

    var bdSend = document.getElementById('p-bd-send');
    if (bdSend) bdSend.addEventListener('click', function () {
      var txt = document.getElementById('p-bd-input').value.trim();
      if (txt) sendAction('bluff_submit', { text: txt }, (state.activeGame.roundKey || 'bd') + '-w', txt);
    });
    app.querySelectorAll('[data-bd-vote]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var optId = this.getAttribute('data-bd-vote');
        sendAction('bluff_vote', { optId: optId }, (state.activeGame.roundKey || 'bd') + '-v', optId);
      });
    });

    var gtCanvas = document.getElementById('p-gartic-canvas');
    if (gtCanvas) {
      var gtColor = '#171a2b';
      var drawing = false;
      var lastPt = null;
      app.querySelectorAll('[data-gt-col]').forEach(function (b) {
        b.addEventListener('click', function () { gtColor = this.getAttribute('data-gt-col'); });
      });
      var clrGt = document.getElementById('p-gt-clear');
      if (clrGt) clrGt.addEventListener('click', function () {
        var ctx = gtCanvas.getContext('2d');
        ctx.clearRect(0, 0, gtCanvas.width, gtCanvas.height);
        sendBroadcastOnly('gartic_clear', {}, state.activeGame.roundKey || 'gt');
      });
      var normPt = function (ev) {
        var r = gtCanvas.getBoundingClientRect();
        return [(ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height];
      };
      gtCanvas.addEventListener('pointerdown', function (ev) { drawing = true; lastPt = normPt(ev); });
      gtCanvas.addEventListener('pointermove', function (ev) {
        if (!drawing || !lastPt) return;
        var pt = normPt(ev);
        var ctx = gtCanvas.getContext('2d');
        ctx.strokeStyle = gtColor;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(lastPt[0] * gtCanvas.width, lastPt[1] * gtCanvas.height);
        ctx.lineTo(pt[0] * gtCanvas.width, pt[1] * gtCanvas.height);
        ctx.stroke();
        sendBroadcastOnly('gartic_stroke', { points: [lastPt, pt], color: gtColor, size: 4 }, state.activeGame.roundKey || 'gt');
        lastPt = pt;
      });
      window.addEventListener('pointerup', function () { drawing = false; lastPt = null; });
    }
    var gtSend = document.getElementById('p-gt-send');
    if (gtSend) gtSend.addEventListener('click', function () {
      var inp = document.getElementById('p-gt-guess');
      var txt = inp ? inp.value.trim() : '';
      if (txt) {
        sendAction('gartic_guess', { text: txt }, state.activeGame.roundKey || 'gt');
        inp.value = '';
      }
    });

    app.querySelectorAll('[data-auc-p]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        sendAction('auction_bid', { delta: Number(this.getAttribute('data-auc-p')) || 1 }, state.activeGame.roundKey || 'auc');
      });
    });

    var lyrSend = document.getElementById('p-lyr-send');
    if (lyrSend) lyrSend.addEventListener('click', function () {
      var txt = document.getElementById('p-lyr-input').value.trim();
      if (txt) sendAction('lyrics_answer', { text: txt }, state.activeGame.roundKey || 'lyr', txt);
    });

    var tmSend = document.getElementById('p-tm-send');
    if (tmSend) tmSend.addEventListener('click', function () {
      var txt = document.getElementById('p-tm-input').value.trim();
      if (txt.length === 5) sendAction('termo_guess', { word: txt }, state.activeGame.roundKey || 'tm');
    });

    app.querySelectorAll('[data-osc-vote]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var tk = this.getAttribute('data-osc-vote');
        sendAction('oscar_vote', { targetKey: tk }, state.activeGame.roundKey || 'osc', tk);
      });
    });
  }

  function render() {
    var app = document.getElementById('player-app');
    var switchBtn = document.getElementById('btn-switch-identity');
    if (!app) return;

    if (!state.identity) {
      if (switchBtn) switchBtn.classList.add('hidden');
      renderIdentityScreen(app);
      return;
    }

    if (switchBtn) switchBtn.classList.remove('hidden');

    // Não sobrescreve os inputs enquanto o jogador digita no Stop/Adedonha na mesma rodada
    if (state.activeGame && state.activeGame.type === 'stop-tv' && state.activeGame.phase === 'playing') {
      var existingStop = app.querySelector('[data-stop-form="' + state.activeGame.roundKey + '"]');
      if (existingStop) {
        return;
      }
    }
    if (state.activeGame && state.activeGame.roundKey) {
      var preserveMap = {
        'two-truths-tv': 'tt-' + state.activeGame.roundKey,
        'bluff-dict-tv': 'bdw-' + state.activeGame.roundKey,
        'gartic-tv': (state.activeGame.drawer && state.activeGame.drawer.coupleId === state.identity.coupleId && Number(state.activeGame.drawer.memberIdx) === Number(state.identity.memberIdx)) ? 'gt-' + state.activeGame.roundKey : 'gtg-' + state.activeGame.roundKey,
        'lyrics-tv': 'lyr-' + state.activeGame.roundKey,
        'termo-tv': 'tm-' + state.activeGame.roundKey
      };
      var pAttr = preserveMap[state.activeGame.type];
      if (pAttr && app.querySelector('[data-preserve-form="' + pAttr + '"]')) {
        return;
      }
    }

    if (state.stopClockTimer) {
      clearInterval(state.stopClockTimer);
      state.stopClockTimer = null;
    }

    // Preserva o foco no input da Grande Final enquanto o timer atualiza
    var activeEl = document.activeElement;
    var wasTypingFinal = activeEl && activeEl.id === 'p-final-input';

    app.innerHTML = renderIdentityStrip() + renderActiveGameCard(state.activeGame) + renderStandingsCard();
    bindActiveGameEvents(app);

    if (state.activeGame && state.activeGame.type === 'stop-tv' && state.activeGame.phase === 'playing' && state.activeGame.startedAt) {
      state.stopClockTimer = setInterval(function () {
        var el = document.getElementById('p-stop-clock');
        if (!el) return;
        var elapsed = Math.floor((Date.now() - state.activeGame.startedAt) / 1000);
        var rem = Math.max(0, (Number(state.activeGame.durationSec) || 90) - elapsed);
        el.textContent = rem + 's';
      }, 400);
    }

    if (wasTypingFinal) {
      var inp = document.getElementById('p-final-input');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    }
  }

  function init() {
    var switchBtn = document.getElementById('btn-switch-identity');
    if (switchBtn) {
      switchBtn.addEventListener('click', function () {
        saveIdentity(null);
        render();
      });
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        fetchRoomState();
        trackPresence();
      }
    });

    if (!cfg.url || !cfg.key || !window.supabase || !window.supabase.createClient) {
      setConnBadge('error');
      render();
      return;
    }
    sb = window.supabase.createClient(cfg.url, cfg.key);
    connectRoom();
    render();
  }

  init();
})();
