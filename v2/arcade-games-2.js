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
  // 5. LEILÃO "EU CONSIGO!" (APOSTA DE QUANTIDADE EM 30s)
  // =========================================================
  var AUCTION_PROMPTS = [
    'Citar países da Europa', 'Nomes de frutas', 'Times de futebol do Brasil', 'Sabores de pizza',
    'Filmes da Disney ou Pixar', 'Animais que vivem no mar', 'Cores em português ou inglês', 'Capitais brasileiras',
    'Marcas famosas de carro', 'Objetos de cozinha', 'Profissões da área da saúde', 'Doces de festa',
    'Nomes femininos com a letra A', 'Nomes masculinos com a letra M', 'Bandas ou cantores de rock/pop', 'Cantores sertanejos',
    'Capitais de países', 'Esportes olímpicos', 'Ingredientes de hambúrguer', 'Roupas de inverno',
    'Coisas que têm na praia', 'Brincadeiras de criança', 'Séries famosas da Netflix', 'Super-heróis',
    'Animais com 4 letras ou menos', 'Palavras que rimam com PÃO', 'Palavras que começam com PRO-', 'Verbos de ação',
    'Itens de papelaria / escola', 'Instrumentos musicais', 'Partes do corpo humano', 'Nomes de flores',
    'Bebidas geladas', 'Comidas típicas brasileiras', 'Apps famosos no celular', 'Desenhos animados',
    'Personagens bíblicos', 'Países da América do Sul', 'Sabores de sorvete', 'Ferramentas',
    'Móveis de uma casa', 'Coisas redondas', 'Bichos que voam', 'Meios de transporte',
    'Nomes bíblicos', 'Cidades do Nordeste', 'Peças de roupa', 'Coisas que se ligam na tomada'
  ];

  function mountAuction(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var pool = shuffle(AUCTION_PROMPTS);
    var gp = loadGP(gameId) || {};
    var state = {
      idx: Number(gp.idx) || 0,
      phase: 'bid', // 'bid' | 'run' | 'result'
      roundKey: 'auc-0-' + Date.now().toString(36),
      bidValue: 5,
      bidderId: couples[0] ? couples[0].id : '',
      count: 0,
      remaining: 30,
      timerId: null,
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function stopClock() {
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'auction_bid' || state.phase !== 'bid' || !act.coupleId) return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      var delta = Number(act.payload && act.payload.delta) || 1;
      state.bidValue = Math.max(state.bidValue + delta, 1);
      state.bidderId = act.coupleId;
      playSFX('heartbeat');
      render();
    });

    function startRun() {
      stopClock();
      state.count = 0;
      state.remaining = 30;
      state.phase = 'run';
      playSFX('win');
      render();
      state.timerId = setInterval(function () {
        state.remaining -= 1;
        var el = document.getElementById('auc-clock');
        if (el) el.textContent = state.remaining + 's';
        if (state.remaining <= 0) {
          finishRun();
        }
      }, 1000);
    }

    function finishRun() {
      stopClock();
      var won = state.count >= state.bidValue;
      if (won) {
        state.scores[state.bidderId] = (state.scores[state.bidderId] || 0) + 15;
        playSFX('applause');
      } else {
        couples.forEach(function (c) {
          if (c.id !== state.bidderId) state.scores[c.id] = (state.scores[c.id] || 0) + 10;
        });
        playSFX('buzzer');
      }
      state.phase = 'result';
      render();
    }

    function onKey(e) {
      var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea') return;
      if (e.code === 'Space' && state.phase === 'run') {
        e.preventDefault();
        state.count += 1;
        playSFX('win');
        render();
      }
    }
    document.addEventListener('keydown', onKey);

    function render() {
      if (state.phase !== 'run') saveGP(gameId, { idx: state.idx, scores: state.scores });
      var prompt = pool[state.idx];
      var bidder = couples.find(function (c) { return c.id === state.bidderId; }) || couples[0];
      var stageHtml = '';

      if (state.phase === 'bid') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">Desafio de 30 Segundos #' + (state.idx + 1) + '</div>' +
            '<div class="sintonia-question">“' + escapeHtml(prompt) + '”</div>' +
            '<div class="auction-bid-box">' +
              '<div>Maior Lance Atual: <strong>' + state.bidValue + ' itens</strong></div>' +
              '<div>Equipe: ' + coupleEmblem(bidder, 'sm') + ' <strong>' + escapeHtml(bidder.name) + '</strong></div>' +
            '</div>' +
            '<div class="taboo-controls" style="margin:10px 0;">' +
              couples.map(function (c) {
                return '<button type="button" class="btn btn-sm ' + (c.id === state.bidderId ? 'btn-gold' : 'btn-ghost') + '" data-auc-bid="' + escapeHtml(c.id) + '">+1 (' + escapeHtml(c.name) + ')</button>';
              }).join('') +
            '</div>' +
            '<button id="auc-start" class="btn btn-gold" type="button">' + ic('gavel', 16) + ' Bateu o Martelo! Iniciar 30s!</button>' +
          '</div>'
        );
      } else if (state.phase === 'run') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(bidder.name) + ' precisa citar ' + state.bidValue + ' itens!</div>' +
            '<div class="sintonia-question" style="font-size:1.25rem;">“' + escapeHtml(prompt) + '”</div>' +
            '<div id="auc-clock" class="cm-timer-text" style="font-size:2.6rem;">' + state.remaining + 's</div>' +
            '<div class="sintonia-question" style="font-size:2rem;margin:8px 0;">' + state.count + ' / ' + state.bidValue + '</div>' +
            '<div class="taboo-controls">' +
              '<button id="auc-plus" class="btn btn-gold" type="button" style="font-size:1.1rem;padding:12px 24px;">+1 Item Válido! (Espaço)</button>' +
              '<button id="auc-finish" class="btn btn-sm btn-ghost" type="button">Encerrar Agora</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        var ok = state.count >= state.bidValue;
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="emoji-answer-box" style="margin-bottom:10px;">' +
              (ok ? ic('trophy', 16) + ' CUMPRIU! ' + escapeHtml(bidder.name) + ' fez ' + state.count + '/' + state.bidValue + ' (+15 pts)' : ic('x-circle', 16) + ' NÃO BATEU! Fez ' + state.count + '/' + state.bidValue + ' (Rivais +10 pts)') +
            '</div>' +
            '<button id="auc-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próximo Leilão</button>' +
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
          '<div class="tv-round-bar-head"><h4>Placar do Leilão</h4><div style="display:flex;gap:8px;"><button id="auc-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="auc-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="auc-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'auction-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        prompt: prompt,
        bidValue: state.bidValue,
        bidderName: bidder ? bidder.name : ''
      });

      body.querySelectorAll('[data-auc-bid]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.bidValue += 1;
          state.bidderId = this.getAttribute('data-auc-bid');
          playSFX('heartbeat');
          render();
        });
      });
      var stBtn = document.getElementById('auc-start');
      if (stBtn) stBtn.addEventListener('click', startRun);
      var plBtn = document.getElementById('auc-plus');
      if (plBtn) plBtn.addEventListener('click', function () {
        state.count += 1;
        playSFX('win');
        if (state.count >= state.bidValue) finishRun();
        else render();
      });
      var fnBtn = document.getElementById('auc-finish');
      if (fnBtn) fnBtn.addEventListener('click', finishRun);
      var nxBtn = document.getElementById('auc-next');
      if (nxBtn) nxBtn.addEventListener('click', function () {
        state.idx = (state.idx + 1) % pool.length;
        if (state.idx === 0) pool = shuffle(AUCTION_PROMPTS);
        state.bidValue = 5;
        state.phase = 'bid';
        state.roundKey = 'auc-' + state.idx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('auc-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('auc-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('auc-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('auc-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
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
  // 6. COMPLETE A MÚSICA (QUAL É O REFRÃO?)
  // =========================================================
  var LYRICS_BANK = [
    { artist: 'Chitãozinho & Xororó', song: 'Evidências', before: 'E nessa loucura de dizer que não te quero...', missing: 'Vou negando as aparências, disfarçando as evidências' },
    { artist: 'Ivete Sangalo', song: 'Sorte Grande', before: 'A minha sorte grande foi você cair do céu...', missing: 'Minha paixão verdadeira, poeira, poeira' },
    { artist: 'Jorge & Mateus', song: 'Sosseguei', before: 'Tô virando a mesa, e a garrafa seca...', missing: 'Sosseguei, mudei a rota e os planos que eu tinha' },
    { artist: 'Raça Negra', song: 'Cheia de Manias', before: 'Cheia de manias, toda dengosa...', missing: 'Menina bonita, sabe que é gostosa' },
    { artist: 'Tim Maia', song: 'Não Quero Dinheiro', before: 'Vou pedir pra você voltar, vou pedir pra você ficar...', missing: 'Eu te amo, eu te quero bem' },
    { artist: 'Lulu Santos', song: 'Tempos Modernos', before: 'Eu vejo a vida melhor no futuro, eu vejo isso por cima de um muro...', missing: 'De hipocrisia que insiste em nos rodear' },
    { artist: 'Legião Urbana', song: 'Tempo Perdido', before: 'Todos os dias quando acordo, não tenho mais o tempo que passou...', missing: 'Mas tenho muito tempo, temos todo o tempo do mundo' },
    { artist: 'Skank', song: 'Garota Nacional', before: 'Aqui nesse mundinho fechado ela é incrível...', missing: 'Com seu vestidinho preto indefectível' },
    { artist: 'Jota Quest', song: 'Dias Melhores', before: 'Vivemos esperando dias melhores...', missing: 'Dias de paz, dias a mais, dias que não deixaremos para trás' },
    { artist: 'Marília Mendonça', song: 'Infiel', before: 'Iêêê, infiel! Eu quero ver você morar num motel...', missing: 'E vai sofrer, vai chorar, vai lembrar de mim' },
    { artist: 'Gusttavo Lima', song: 'Balada', before: 'Se eu te pegar, você vai ver...', missing: 'Tchê tcherere tchê tchê, tcherere tchê tchê' },
    { artist: 'Michel Teló', song: 'Ai Se Eu Te Pego', before: 'Nossa, nossa, assim você me mata...', missing: 'Ai se eu te pego, ai ai se eu te pego' },
    { artist: 'Anitta', song: 'Show das Poderosas', before: 'Prepara, que agora é hora do show das poderosas...', missing: 'Que descem e rebolam, afrontam as fogosas' },
    { artist: 'Claudia Leitte', song: 'Extravasa', before: 'Extravasa, libera e joga tudo pro ar...', missing: 'Eu quero ser feliz antes de tudo acabar' },
    { artist: 'Roberto Carlos', song: 'Emoções', before: 'Quando eu estou aqui, eu vivo esse momento lindo...', missing: 'Olhando pra você e as mesmas emoções sentindo' },
    { artist: 'Alceu Valença', song: 'Anunciação', before: 'Na bruma leve das paixões que vêm de dentro...', missing: 'Tu vens chegando pra brincar no meu quintal' },
    { artist: 'Falamansa', song: 'Xote dos Milagres', before: 'Escute o que diz a minha canção...', missing: 'A vida é pra valer, eu fiz a minha opção' },
    { artist: 'Charlie Brown Jr.', song: 'Dias de Luta, Dias de Glória', before: 'Na minha vida tudo acontece, mas quanto mais a gente rala...', missing: 'Mais a gente cresce' },
    { artist: 'Cazuza', song: 'Exagerado', before: 'Amor da minha vida, daqui até a eternidade...', missing: 'Nossos destinos foram traçados na maternidade' },
    { artist: 'Titãs', song: 'Epitáfio', before: 'Devia ter amado mais, ter chorado mais...', missing: 'Ter visto o sol nascer' },
    { artist: 'Paralamas do Sucesso', song: 'Meu Erro', before: 'Eu quis dizer você não quis escutar...', missing: 'Agora não peça, não me faça promessas' },
    { artist: 'Capital Inicial', song: 'Primeiros Erros', before: 'Meu caminho é cada manhã, não procure saber onde estou...', missing: 'Meu destino não é de ninguém e eu não deixo os meus passos no chão' },
    { artist: 'Barão Vermelho', song: 'Bete Balanço', before: 'Pode seguir a sua estrela, o seu brinquedo de star...', missing: 'Fantasiando em segredo o ponto aonde quer chegar' },
    { artist: 'Roupa Nova', song: 'Whisky a Go-Go', before: 'Foi numa festa, gelo e cuba-libre...', missing: 'E na vitrola, Whisky a Go-Go' },
    { artist: 'Djavan', song: 'Oceano', before: 'Assim que o dia amanheceu lá no mar alto da paixão...', missing: 'Dava pra ver o tempo ruir' },
    { artist: 'Zeca Pagodinho', song: 'Deixa a Vida Me Levar', before: 'Já passei por quase tudo nessa vida...', missing: 'Em matéria de guarida espero ainda a minha vez' },
    { artist: 'Exaltasamba', song: 'Tá Vendo Aquela Lua', before: 'Tá vendo aquela lua que brilha lá no céu?', missing: 'Se você me pedir eu vou buscar só pra te dar' },
    { artist: 'Sorriso Maroto', song: 'Assim Você Mata o Papai', before: 'Ai, ai, ai, ai, assim você mata o papai...', missing: 'Ai, ai, ai, ai, que boca gostosa' },
    { artist: 'Luan Santana', song: 'Meteoro', before: 'Te dei o sol, te dei o mar pra ganhar seu coração...', missing: 'Você é raio de saudade, meteoro da paixão' },
    { artist: 'Henrique & Juliano', song: 'Cuida Bem Dela', before: 'Sabe aquela menina sentada ali?...', missing: 'Cuida bem dela, você não vai conhecer alguém melhor que ela' },
    { artist: 'Ana Castela', song: 'Pipoco', before: 'Bota a bota e o chapéu, hoje tem rodeio...', missing: 'Sou boiadeira, no meio do tiroteio' },
    { artist: 'Mamonas Assassinas', song: 'Pelados em Santos', before: 'Mina, seus cabelo é da hora...', missing: 'Seu corpão violão, meu docinho de coco' },
    { artist: 'É o Tchan', song: 'Segura o Tchan', before: 'Tudo que é perfeito a gente pega pelo braço...', missing: 'Joga lá no meio, mete em cima, mete embaixo' },
    { artist: 'Banda Eva', song: 'Eva', before: 'Meu amor, olha só hoje o sol não apareceu...', missing: 'É o fim da aventura humana na Terra, meu planeta adeus' },
    { artist: 'Kid Abelha', song: 'Como Eu Quero', before: 'Diz pra eu ficar muda, faz cara de mistério...', missing: 'Tira essa bermuda que eu quero você sério' },
    { artist: 'Pitty', song: 'Equalize', before: 'Às vezes se eu me distraio, se não me vigio um instante...', missing: 'Me transporto pra perto de você' },
    { artist: 'Ana Vitória', song: 'Trevo (Tu)', before: 'Tu é trevo de quatro folhas...', missing: 'É manhã de domingo à toa' },
    { artist: 'Melim', song: 'Ouvi Dizer', before: 'Ouvi dizer que existe paraíso na Terra...', missing: 'E coisas que eu nunca entendi' },
    { artist: 'Seu Jorge', song: 'Burguesinha', before: 'Vai no cabeleireiro, no esteticista...', missing: 'Malha o dia inteiro, vida de artista' },
    { artist: 'Natiruts', song: 'Presente de um Beija-Flor', before: 'Beija-flor que trouxe meu amor...', missing: 'Voou e foi embora' },
    { artist: 'O Rappa', song: 'Pescador de Ilusões', before: 'Se meus joelhos não doessem mais...', missing: 'Diante de um bom motivo' },
    { artist: 'Zé Ramalho', song: 'Chão de Giz', before: 'Eu desço dessa solidão, espalho coisas sobre um chão de giz...', missing: 'Há meros devaneios tolos a me torturar' },
    { artist: 'Almir Sater', song: 'Tocando em Frente', before: 'Ando devagar porque já tive pressa...', missing: 'E levo esse sorriso porque já chorado demais' },
    { artist: 'Queen', song: 'We Will Rock You', before: 'Buddy, you\'re a boy, make a big noise...', missing: 'We will, we will rock you!' },
    { artist: 'Gloria Gaynor', song: 'I Will Survive', before: 'At first I was afraid, I was petrified...', missing: 'Kept thinking I could never live without you by my side' },
    { artist: 'ABBA', song: 'Dancing Queen', before: 'You can dance, you can jive...', missing: 'Having the time of your life' }
  ];

  function mountLyrics(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var pool = shuffle(LYRICS_BANK);
    var gp = loadGP(gameId) || {};
    var state = {
      idx: Number(gp.idx) || 0,
      phase: 'idle', // 'idle' | 'playing' | 'scoring'
      roundKey: 'lyr-0-' + Date.now().toString(36),
      remaining: 20,
      timerId: null,
      answers: {}, // { coupleId: text }
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function stopClock() {
      if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'lyrics_answer' || state.phase !== 'playing' || !act.coupleId) return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      state.answers[act.coupleId] = String((act.payload && act.payload.text) || '').trim();
      playSFX('heartbeat');
      render();
    });

    function startSong() {
      stopClock();
      state.answers = {};
      state.remaining = 20;
      state.phase = 'playing';
      playSFX('win');
      render();
      state.timerId = setInterval(function () {
        state.remaining -= 1;
        var el = document.getElementById('lyr-clock');
        if (el) el.textContent = state.remaining + 's';
        if (state.remaining <= 0) {
          stopClock();
          state.phase = 'scoring';
          playSFX('airhorn');
          render();
        }
      }, 1000);
    }

    function render() {
      if (state.phase !== 'playing') saveGP(gameId, { idx: state.idx, scores: state.scores });
      var cur = pool[state.idx];
      var stageHtml = '';

      if (state.phase === 'idle') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(cur.artist) + ' • ' + escapeHtml(cur.song) + '</div>' +
            '<div class="lyrics-stage-box">“' + escapeHtml(cur.before) + ' <strong>_____?</strong>”</div>' +
            '<button id="lyr-start" class="btn btn-gold" type="button">' + ic('mic', 16) + ' Abrir 20s nos Celulares!</button>' +
          '</div>'
        );
      } else if (state.phase === 'playing') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(cur.artist) + ' • ' + escapeHtml(cur.song) + '</div>' +
            '<div id="lyr-clock" class="cm-timer-text" style="font-size:2.4rem;">' + state.remaining + 's</div>' +
            '<div class="lyrics-stage-box">“' + escapeHtml(cur.before) + ' <strong>_____?</strong>”</div>' +
            '<div class="live-votes-strip" style="margin:10px 0;">' +
              couples.map(function (c) {
                return '<span class="live-vote-pill ' + (state.answers[c.id] ? 'voted' : '') + '">' + escapeHtml(c.name) + ': ' + (state.answers[c.id] ? 'Enviou ✓' : 'Digitando...') + '</span>';
              }).join('') +
            '</div>' +
            '<button id="lyr-stop" class="btn btn-red" type="button">Revelar Refrão!</button>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="turn-spotlight-eyebrow">' + escapeHtml(cur.artist) + ' • ' + escapeHtml(cur.song) + '</div>' +
            '<div class="emoji-answer-box" style="margin:10px 0;">' + escapeHtml(cur.missing) + '</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px;max-width:600px;margin:10px auto;">' +
              couples.map(function (c) {
                return (
                  '<div class="bluff-option-card" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">' +
                    '<span><strong>' + escapeHtml(c.name) + ':</strong> ' + escapeHtml(state.answers[c.id] || '(respondeu na voz)') + '</span>' +
                    '<div style="display:flex;gap:6px;">' +
                      '<button type="button" class="btn btn-sm btn-gold" data-lyr-pts="' + escapeHtml(c.id) + ':10">+10</button>' +
                      '<button type="button" class="btn btn-sm" data-lyr-pts="' + escapeHtml(c.id) + ':15">+15 (Cantou!)</button>' +
                    '</div>' +
                  '</div>'
                );
              }).join('') +
            '</div>' +
            '<button id="lyr-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Próxima Música</button>' +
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
          '<div class="tv-round-bar-head"><h4>Placar Musical</h4><div style="display:flex;gap:8px;"><button id="lyr-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="lyr-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="lyr-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'lyrics-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        artist: cur.artist,
        song: cur.song,
        before: cur.before,
        missing: state.phase === 'scoring' ? cur.missing : ''
      });

      var stBtn = document.getElementById('lyr-start');
      if (stBtn) stBtn.addEventListener('click', startSong);
      var stopBtn = document.getElementById('lyr-stop');
      if (stopBtn) stopBtn.addEventListener('click', function () { stopClock(); state.phase = 'scoring'; render(); });
      body.querySelectorAll('[data-lyr-pts]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var p = this.getAttribute('data-lyr-pts').split(':');
          state.scores[p[0]] = (state.scores[p[0]] || 0) + Number(p[1]);
          playSFX('win');
          render();
        });
      });
      var nxBtn = document.getElementById('lyr-next');
      if (nxBtn) nxBtn.addEventListener('click', function () {
        state.idx = (state.idx + 1) % pool.length;
        if (state.idx === 0) pool = shuffle(LYRICS_BANK);
        state.phase = 'idle';
        state.roundKey = 'lyr-' + state.idx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('lyr-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('lyr-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('lyr-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('lyr-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return function () { stopClock(); };
  }

  // =========================================================
  // 7. PALAVRA SECRETA (ESTILO TERMO / WORDLE NA TV)
  // =========================================================
  var TERMO_WORDS = [
    'AMIGO', 'FESTA', 'AMORZ', 'PRAIA', 'NOITE', 'CHUVA', 'VENTO', 'TERRA', 'PEDRA', 'FOLHA',
    'CARRO', 'BARCO', 'AVIAO', 'TREMZ', 'NAVIO', 'MUNDO', 'SONHO', 'PAZES', 'VIDAS', 'SORTE',
    'BRISA', 'NUVEM', 'ESTRE', 'LUAAR', 'SOLAR', 'FOGOS', 'BANHO', 'PRATO', 'GARFO', 'FACAS',
    'COPOS', 'MESAS', 'PORTA', 'CHAVE', 'LIVRO', 'PAPEL', 'LAPIS', 'CORES', 'VERDE', 'PRETO',
    'CAIXA', 'BOLSA', 'TENIS', 'MEIAS', 'CALCA', 'BLUSA', 'CINTO', 'OLHOS', 'NARIZ', 'BRAÇO',
    'PERNA', 'DENTE', 'CABEL', 'PEIXE', 'GATOS', 'PATOS', 'URSOS', 'LOBOS', 'TIGRE', 'LEAOZ',
    'COBRA', 'SAPOS', 'RATOS', 'POMBO', 'AGUIA', 'ARARA', 'ZEBRA', 'CAMPO', 'MATOS', 'FLORE',
    'FRUTA', 'MACAS', 'UVASS', 'LIMAO', 'MELAO', 'MANGA', 'CAJUS', 'MILHO', 'ARROZ', 'CARNE',
    'PEIXE', 'PIZZA', 'TORTA', 'BOLOS', 'DOCES', 'PUDIM', 'CAFES', 'LEITE', 'SUCOS', 'VINHO',
    'AGUAS', 'GELOS', 'SALSA', 'CEBOL', 'ALHOS', 'TOMAT', 'FORNO', 'FOGAO', 'PILHA', 'RADIO',
    'FILME', 'SERIE', 'PALCO', 'SHOWS', 'DANCA', 'CANTO', 'RITMO', 'PIANO', 'VIOLA', 'TAMBO',
    'JOGOS', 'CARTAS', 'DADOS', 'TIMES', 'GOLES', 'BOLAQ', 'TENIS', 'LUTAS', 'CORRE', 'SALTO',
    'NADAR', 'VOARS', 'RISOS', 'FELIZ', 'CALMO', 'FORTE', 'NOVOS', 'BELOS', 'LINDO', 'CLARO'
  ].map(function (w) { return stripAccents(w).toUpperCase().replace(/[^A-Z]/g, ''); }).filter(function (w) { return w.length === 5; });

  // Garante banco limpo com palavras reais de 5 letras em português
  TERMO_WORDS = [
    'AMIGO', 'FESTA', 'PRAIA', 'NOITE', 'CHUVA', 'VENTO', 'TERRA', 'PEDRA', 'FOLHA', 'CARRO',
    'BARCO', 'AVIAO', 'NAVIO', 'MUNDO', 'SONHO', 'SORTE', 'BRISA', 'NUVEM', 'SOLAR', 'FOGOS',
    'BANHO', 'PRATO', 'GARFO', 'PORTA', 'CHAVE', 'LIVRO', 'PAPEL', 'LAPIS', 'CORES', 'VERDE',
    'PRETO', 'CAIXA', 'BOLSA', 'TENIS', 'CALCA', 'BLUSA', 'CINTO', 'OLHOS', 'NARIZ', 'BRACO',
    'PERNA', 'DENTE', 'PEIXE', 'TIGRE', 'COBRA', 'POMBO', 'AGUIA', 'ARARA', 'ZEBRA', 'CAMPO',
    'FRUTA', 'LIMAO', 'MELAO', 'MANGA', 'MILHO', 'ARROZ', 'CARNE', 'PIZZA', 'TORTA', 'PUDIM',
    'LEITE', 'VINHO', 'SALSA', 'FORNO', 'FOGAO', 'PILHA', 'RADIO', 'FILME', 'SERIE', 'PALCO',
    'DANCA', 'CANTO', 'RITMO', 'PIANO', 'VIOLA', 'DADOS', 'FELIZ', 'CALMO', 'FORTE', 'LINDO',
    'CLARO', 'PONTE', 'TORRE', 'TREVO', 'GLOBO', 'MUSEU', 'HOTEL', 'FAROL', 'CIRCO', 'POEMA',
    'LETRA', 'FRASE', 'NOIVA', 'FALAR', 'COMER', 'BEBER', 'ANDAR', 'PULAR', 'OLHAR', 'OUVIR',
    'SORRI', 'CHORA', 'GRITA', 'BEIJO', 'ABRAC', 'TERRA', 'CARTA', 'MORRO', 'VERAO', 'AREIA',
    'ONDAS', 'MARES', 'LAGOS', 'FONTE', 'JOVEM', 'VELHO', 'CHEIO', 'VAZIO', 'LONGE', 'PERTO'
  ].filter(function (w, i, arr) { return w.length === 5 && arr.indexOf(w) === i; });

  function evaluateTermoGuess(guessRaw, secretRaw) {
    var guess = stripAccents(guessRaw).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    var secret = stripAccents(secretRaw).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
    var res = ['absent', 'absent', 'absent', 'absent', 'absent'];
    var secArr = secret.split('');

    for (var i = 0; i < 5; i++) {
      if (guess[i] === secArr[i]) {
        res[i] = 'correct';
        secArr[i] = null;
      }
    }
    for (var j = 0; j < 5; j++) {
      if (res[j] === 'correct') continue;
      var pos = secArr.indexOf(guess[j]);
      if (pos !== -1) {
        res[j] = 'present';
        secArr[pos] = null;
      }
    }
    return res;
  }

  function mountTermo(body, gameId) {
    var api = getAPI();
    var couples = api.getCouples();
    var pool = shuffle(TERMO_WORDS);
    var gp = loadGP(gameId) || {};
    var state = {
      idx: Number(gp.idx) || 0,
      roundKey: 'tm-0-' + Date.now().toString(36),
      secret: gp.secret || pool[0],
      rows: Array.isArray(gp.rows) ? gp.rows : [], // [{ word, evals, coupleName }]
      turnIdx: Number(gp.turnIdx) || 0,
      solved: Boolean(gp.solved),
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    function submitGuess(rawWord, coupleId) {
      if (state.solved || state.rows.length >= 6) return false;
      var clean = stripAccents(rawWord).toUpperCase().replace(/[^A-Z]/g, '');
      if (clean.length !== 5) return false;
      var cp = couples.find(function (c) { return c.id === coupleId; }) || couples[state.turnIdx];
      var evals = evaluateTermoGuess(clean, state.secret);
      state.rows.push({ word: clean, evals: evals, coupleName: cp ? cp.name : '' });
      if (clean === state.secret) {
        state.solved = true;
        var pts = Math.max(5, (7 - state.rows.length) * 5);
        if (cp) state.scores[cp.id] = (state.scores[cp.id] || 0) + pts;
        playSFX('applause');
      } else if (state.rows.length >= 6) {
        playSFX('buzzer');
      } else {
        state.turnIdx = (state.turnIdx + 1) % couples.length;
        playSFX('heartbeat');
      }
      render();
      return true;
    }

    onPhoneAction(function (act) {
      if (act.actionType !== 'termo_guess' || !act.payload) return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      var curCp = couples[state.turnIdx];
      if (!curCp || act.coupleId !== curCp.id) return;
      submitGuess(act.payload.word, act.coupleId);
    });

    function render() {
      saveGP(gameId, { idx: state.idx, secret: state.secret, rows: state.rows, turnIdx: state.turnIdx, solved: state.solved, scores: state.scores });
      var curCp = couples[state.turnIdx] || couples[0];
      var gridHtml = '<div class="termo-grid">';
      for (var r = 0; r < 6; r++) {
        var row = state.rows[r];
        gridHtml += '<div class="termo-row">';
        for (var c = 0; c < 5; c++) {
          var ch = row ? row.word[c] : '';
          var st = row ? row.evals[c] : 'empty';
          gridHtml += '<div class="termo-tile tile-' + st + '">' + escapeHtml(ch) + '</div>';
        }
        gridHtml += '</div>';
      }
      gridHtml += '</div>';

      var ranked = couples.map(function (c) {
        var s = state.scores[c.id] || 0;
        return { couple: c, score: s, tieKey: String(s) };
      }).sort(function (a, b) { return b.score - a.score; });

      body.innerHTML = (
        '<div class="tv-stage-box">' +
          '<div class="turn-spotlight-eyebrow">' +
            (state.solved ? 'ACERTOU!' : (state.rows.length >= 6 ? 'Fim! A palavra era: ' + state.secret : 'Vez de: ' + curCp.name + ' (5 letras)')) +
          '</div>' +
          gridHtml +
          (!state.solved && state.rows.length < 6
            ? '<div style="display:flex;gap:8px;justify-content:center;margin-top:12px;">' +
                '<input id="tm-input" class="form-control" type="text" maxlength="5" placeholder="5 letras..." style="max-width:160px;text-transform:uppercase;text-align:center;font-weight:800;letter-spacing:4px;" />' +
                '<button id="tm-send" class="btn btn-gold" type="button">Enviar</button>' +
              '</div>'
            : '<div style="margin-top:12px;"><button id="tm-next" class="btn btn-gold" type="button">' + ic('arrow-right', 15) + ' Nova Palavra</button></div>') +
        '</div>' +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Placar Palavra Secreta</h4><div style="display:flex;gap:8px;"><button id="tm-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="tm-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="tm-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'termo-tv',
        gameId: gameId,
        roundKey: state.roundKey,
        activeCoupleId: curCp ? curCp.id : '',
        activeCoupleName: curCp ? curCp.name : '',
        rows: state.rows,
        solved: state.solved,
        secret: state.solved || state.rows.length >= 6 ? state.secret : ''
      });

      var sendBtn = document.getElementById('tm-send');
      var inp = document.getElementById('tm-input');
      if (sendBtn && inp) {
        var doSend = function () { submitGuess(inp.value, curCp.id); };
        sendBtn.addEventListener('click', doSend);
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') doSend(); });
      }
      var nxBtn = document.getElementById('tm-next');
      if (nxBtn) nxBtn.addEventListener('click', function () {
        state.idx = (state.idx + 1) % pool.length;
        if (state.idx === 0) pool = shuffle(TERMO_WORDS);
        state.secret = pool[state.idx];
        state.rows = [];
        state.solved = false;
        state.roundKey = 'tm-' + state.idx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('tm-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('tm-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('tm-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('tm-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return null;
  }

  // =========================================================
  // 8. OSCAR DA FAMÍLIA (PREMIAÇÃO DA VIRADA)
  // =========================================================
  var OSCAR_CATEGORIES = [
    'Mais Atrasado(a) do Ano', 'Rei / Rainha do Drama', 'Mais Viciado(a) no Celular',
    'Melhor Cozinheiro(a) da Família', 'Mais Engraçado(a) da Festa', 'Dorminhoco(a) Oficial',
    'Mais Competitivo(a) nas Provas', 'Melhor Cantor(a) de Chuvisco / Karaokê', 'Mais Esquece as Coisas',
    'Mais Fotogênico(a) / Rei da Selfie', 'O(a) Conselheiro(a) da Turma', 'Mais Gastador(a) do Ano',
    'Melhor Motorista / GPS Humano', 'Mais Medroso(a) com Filme de Terror', 'O(a) Mestre da Churrasqueira',
    'Mais Animado(a) para Viajar', 'Rei / Rainha da Gambiarras', 'O(a) Que Sempre Puxa a Oração / Brinde',
    'Mais Fofoqueiro(a) do Bem', 'Revelação da Festa!'
  ];

  function mountOscar(body, gameId) {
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
      categories: Array.isArray(gp.categories) && gp.categories.length ? gp.categories : OSCAR_CATEGORIES.slice(),
      catIdx: Number(gp.catIdx) || 0,
      phase: 'voting', // 'voting' | 'winner'
      roundKey: 'osc-0-' + Date.now().toString(36),
      votes: {}, // { voterKey: targetKey }
      scores: gp.scores || {}
    };
    couples.forEach(function (c) { if (state.scores[c.id] === undefined) state.scores[c.id] = 0; });

    onPhoneAction(function (act) {
      if (act.actionType !== 'oscar_vote' || state.phase !== 'voting' || !act.payload) return;
      if (act.roundKey && act.roundKey !== state.roundKey) return;
      var vKey = (act.coupleId || '') + ':' + (Number(act.memberIdx) || 0);
      state.votes[vKey] = String(act.payload.targetKey || '');
      playSFX('heartbeat');
      render();
    });

    function openEnvelope() {
      var counts = {};
      Object.keys(state.votes).forEach(function (vk) {
        var tk = state.votes[vk];
        counts[tk] = (counts[tk] || 0) + 1;
      });
      var maxV = 0;
      Object.keys(counts).forEach(function (tk) { if (counts[tk] > maxV) maxV = counts[tk]; });
      var winners = players.filter(function (p) { return maxV > 0 && counts[p.key] === maxV; });
      winners.forEach(function (w) {
        state.scores[w.couple.id] = (state.scores[w.couple.id] || 0) + 10;
      });
      state.phase = 'winner';
      playSFX('drumroll');
      setTimeout(function () {
        playSFX('applause');
        if (api.launchConfetti) api.launchConfetti();
      }, 1500);
      render();
    }

    function render() {
      saveGP(gameId, { categories: state.categories, catIdx: state.catIdx, scores: state.scores });
      var cat = state.categories[state.catIdx];
      var vCount = Object.keys(state.votes).length;
      var counts = {};
      Object.keys(state.votes).forEach(function (vk) {
        var tk = state.votes[vk];
        counts[tk] = (counts[tk] || 0) + 1;
      });
      var maxV = 0;
      Object.keys(counts).forEach(function (tk) { if (counts[tk] > maxV) maxV = counts[tk]; });
      var winners = players.filter(function (p) { return maxV > 0 && counts[p.key] === maxV; });

      var stageHtml = '';
      if (state.phase === 'voting') {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="oscar-envelope-card">' +
              '<div class="turn-spotlight-eyebrow">Categoria ' + (state.catIdx + 1) + ' de ' + state.categories.length + '</div>' +
              '<div class="sintonia-question" style="font-size:1.55rem;margin:10px 0;">' + ic('award', 24) + ' ' + escapeHtml(cat) + '</div>' +
              '<p class="game-desc">Votos secretos recebidos: <strong>' + vCount + ' / ' + players.length + '</strong></p>' +
              '<button id="osc-open" class="btn btn-gold" type="button" style="margin-top:10px;">' + ic('sparkles', 16) + ' Abrir Envelope!</button>' +
            '</div>' +
          '</div>'
        );
      } else {
        stageHtml = (
          '<div class="tv-stage-box">' +
            '<div class="oscar-envelope-card is-open">' +
              '<div class="turn-spotlight-eyebrow">E o Oscar de “' + escapeHtml(cat) + '” vai para...</div>' +
              '<div class="sintonia-question" style="font-size:1.85rem;color:var(--gold);margin:10px 0;">' +
                (winners.length ? winners.map(function (w) { return escapeHtml(w.name); }).join(' & ') : 'Sem votos!') +
              '</div>' +
              '<div class="live-votes-strip" style="margin:10px 0;">' +
                players.filter(function (p) { return counts[p.key]; }).map(function (p) {
                  return '<span class="live-vote-pill ' + (counts[p.key] === maxV ? 'voted' : '') + '">' + escapeHtml(p.name) + ': ' + counts[p.key] + ' voto(s)</span>';
                }).join('') +
              '</div>' +
              '<button id="osc-next" class="btn btn-gold" type="button" style="margin-top:10px;">' + ic('arrow-right', 15) + ' Próxima Categoria</button>' +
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
          '<div class="tv-toolbar-left">' +
            '<input id="osc-custom-cat" class="form-control" type="text" placeholder="Criar categoria na hora..." style="min-width:210px;" />' +
            '<button id="osc-add-cat" class="btn btn-sm" type="button">+ Adicionar</button>' +
          '</div>' +
          '<button id="osc-reset" class="btn btn-sm btn-ghost" type="button">Zerar</button>' +
        '</div>' +
        stageHtml +
        '<div class="tv-round-bar">' +
          '<div class="tv-round-bar-head"><h4>Oscars (+10 pts cada)</h4><div style="display:flex;gap:8px;"><button id="osc-apply-exact" class="btn btn-sm" type="button">Lançar Exatos</button><button id="osc-apply-podium" class="btn btn-sm btn-gold" type="button">Pódio (30/20/10)</button></div></div>' +
          '<div class="tv-couple-pills">' + ranked.map(function (it, idx) {
            return '<div class="tv-couple-pill">' + medalBadge(idx + 1) + ' ' + coupleEmblem(it.couple, 'sm') + ' <strong>' + escapeHtml(it.couple.name) + '</strong>: <strong>' + it.score + ' pts</strong></div>';
          }).join('') + '</div>' +
          '<div id="osc-fb" class="tv-feedback hidden"></div>' +
        '</div>'
      );

      syncGame({
        type: 'oscar-tv',
        gameId: gameId,
        phase: state.phase,
        roundKey: state.roundKey,
        category: cat,
        players: players.map(function (p) { return { key: p.key, name: p.name }; }),
        winners: state.phase === 'winner' ? winners.map(function (w) { return w.name; }) : []
      });

      var opBtn = document.getElementById('osc-open');
      if (opBtn) opBtn.addEventListener('click', openEnvelope);
      var nxBtn = document.getElementById('osc-next');
      if (nxBtn) nxBtn.addEventListener('click', function () {
        state.catIdx = (state.catIdx + 1) % state.categories.length;
        state.votes = {};
        state.phase = 'voting';
        state.roundKey = 'osc-' + state.catIdx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('osc-add-cat').addEventListener('click', function () {
        var val = document.getElementById('osc-custom-cat').value.trim();
        if (!val) return;
        state.categories.splice(state.catIdx + 1, 0, val);
        state.catIdx += 1;
        state.votes = {};
        state.phase = 'voting';
        state.roundKey = 'osc-' + state.catIdx + '-' + Date.now().toString(36);
        render();
      });
      document.getElementById('osc-reset').addEventListener('click', function () {
        couples.forEach(function (c) { state.scores[c.id] = 0; });
        state.catIdx = 0;
        state.votes = {};
        state.phase = 'voting';
        state.roundKey = 'osc-0-' + Date.now().toString(36);
        render();
      });
      document.getElementById('osc-apply-exact').addEventListener('click', function () {
        api.applyGameScores(gameId, state.scores, true);
        var fb = document.getElementById('osc-fb');
        fb.textContent = 'Pontos exatos lançados!';
        fb.classList.remove('hidden');
      });
      document.getElementById('osc-apply-podium').addEventListener('click', function () {
        applyRankedPodium(gameId, ranked);
        var fb = document.getElementById('osc-fb');
        fb.textContent = 'Pódio (30/20/10) aplicado!';
        fb.classList.remove('hidden');
      });
    }

    render();
    return null;
  }

  window.ArcadeGames2 = {
    mountAuction: mountAuction,
    mountLyrics: mountLyrics,
    mountTermo: mountTermo,
    mountOscar: mountOscar,
    _helpers: {
      AUCTION_PROMPTS: AUCTION_PROMPTS,
      LYRICS_BANK: LYRICS_BANK,
      TERMO_WORDS: TERMO_WORDS,
      OSCAR_CATEGORIES: OSCAR_CATEGORIES,
      evaluateTermoGuess: evaluateTermoGuess
    }
  };
})();
