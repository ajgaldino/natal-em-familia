window.NATAL_DEFAULTS = {
  couples: [
    { id: 'casal-1', name: 'Casal 1', emoji: 'gamepad', color: '#f5c451' },
    { id: 'casal-2', name: 'Casal 2', emoji: 'invader', color: '#38bdf8' },
    { id: 'casal-3', name: 'Casal 3', emoji: 'star', color: '#fb7185' }
  ],
  milestones: [
    {
      id: 'ceia-natal',
      day: '24',
      time: '22:15',
      title: 'Jantar / Ceia em Família',
      icon: 'utensils',
      note: 'Pausa para jantar, brindes e fotos em família.'
    },
    {
      id: 'meia-noite',
      day: '24',
      time: '00:00',
      title: 'Contagem Regressiva & Virada!',
      icon: 'gift',
      note: 'Brinde, abraços e celebração da virada em família.'
    },
    {
      id: 'almoco-natal',
      day: '25',
      time: '12:30',
      title: 'Almoço em Família',
      icon: 'wine',
      note: 'Recarregar as energias antes das provas da tarde.'
    }
  ],
  games: [
    {
      id: 'sintonia-casal',
      day: '24',
      time: '20:00',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'sintonia-tv',
      title: 'Sintonia de Casal (Quem é Mais Provável?)',
      category: 'Sintonia + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Clique em "Jogar na TV" para jogar 1 casal por vez com mais de 85 perguntas aleatórias! +5 pts por match (ou pódio 30 / 20 / 10).',
      description: 'Um casal por vez vai para a frente da turma (de costas um para o outro) e responde perguntas sorteadas na TV — mais de 85 perguntas exclusivas sem repetir!',
      rules: [
        'Abra "Jogar na TV", escolha o casal da vez e quantas perguntas cada um vai responder (5, 7 ou 10).',
        'Os dois do casal ficam de costas um para o outro com plaquinhas ou apontando para si/parceiro.',
        'A cada pergunta na TV, aperta-se "3, 2, 1, JÁ!" e os dois respondem ao mesmo tempo.',
        'Se combinarem, clique em "Deu Match!" (+5 pts). Ao final das perguntas do casal, chame o próximo casal para responder perguntas inéditas!'
      ],
      materials: [
        '6 plaquinhas ou folhas de papel + canetas',
        'Lista com 10 a 12 perguntas divertidas'
      ],
      referenceUrl: ''
    },
    {
      id: 'desafio-copo-bexiga',
      day: '24',
      time: '20:25',
      duration: '15 min',
      timerSeconds: 60,
      interactiveGame: 'race-timer-tv',
      timerMode: 'individual',
      title: 'Desafio do Copo com Bexiga (Sem as Mãos)',
      category: 'Instagram',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Revezamento entre o casal! Vence quem empilhar todos os 6 copos em uma única torre primeiro (30 / 20 / 10).',
      description: 'Inspirado no Reels (@betoofernandino): com as mãos atrás das costas, os participantes precisam encher uma bexiga dentro de cada copo para erguê-lo e empilhar toda a fileira sem usar as mãos!',
      rules: [
        'Alinhe 6 copos descartáveis na mesa para cada casal (1 cor por casal, se tiver) e entregue 1 bexiga vazia por participante.',
        'O jogador mantém as duas mãos atrás das costas o tempo todo e coloca o bico da bexiga na boca.',
        'Para pegar um copo, enfia a bexiga dentro dele e assopra até ela inflar e prender nas paredes do copo (proibido morder o copo com a boca!).',
        'Transporte o copo até a pilha final e murche a bexiga para soltá-lo encaixado.',
        'Em revezamento de casal (3 copos cada um, ou alternando 1 por vez), ganha quem terminar de empilhar os 6 copos primeiro!'
      ],
      materials: [
        '18 copos descartáveis (6 por casal)',
        '6 bexigas de festa (1 por pessoa + extras reserva)',
        '1 mesa livre'
      ],
      referenceUrl: ''
    },
    {
      id: 'fechar-piloto-vendado',
      day: '24',
      time: '21:05',
      duration: '15 min',
      timerSeconds: 30,
      interactiveGame: 'attempts-tv',
      title: 'Fechar o Piloto Vendado (Acerte a Tampa)',
      category: 'Instagram + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Clique em "Tentativas TV" para marcar Acertou/Errou de cada integrante (3 tentativas cada)! Maior soma de acertos vence (30 / 20 / 10).',
      description: 'Inspirado no Reels (@celulainfluenciar): parece fácil olhando, mas vendado e com os braços abertos, acertar a tampa direto na ponta do piloto rende muitas risadas!',
      rules: [
        'O participante senta vendado segurando o piloto (canetão/caneta) em uma mão e a tampa na outra, com os braços bem abertos.',
        'No sinal, tenta aproximar as mãos e encaixar a tampa direto na ponta do piloto — sem escorregar uma mão na outra para tatear!',
        'Cada integrante tem 3 tentativas (ou 1 / 5, configurável na TV): a cada tentativa, marca-se "ACERTOU!" ou "ERROU".',
        'Os dois integrantes do casal participam e o painel soma os acertos do casal para o pódio final!'
      ],
      materials: [
        '1 venda para os olhos',
        '1 a 3 pilotos/canetões com tampa',
        '1 cadeira'
      ],
      referenceUrl: ''
    },
    {
      id: 'roleta-da-virada-1',
      day: '24',
      time: '21:20',
      duration: '10 min',
      timerSeconds: 30,
      interactiveGame: 'wheel-tv',
      title: 'Roleta da Sorte #1 (Rodada Bônus)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Cada casal gira 1 vez na TV! A tela mostra exatamente o que fazer ao cair em cada fatia (bônus, desafio, refrão ou roubar pontos).',
      description: 'Primeira parada da Roleta da Sorte no meio do Bloco 1! Cada casal gira 1 vez para ganhar pontos extras ou cumprir um mini-desafio rápido.',
      rules: [
        'Escolha o casal da vez (sugestão: do 3º lugar para o 1º) e clique em "Girar Roleta!".',
        'Leia na tela a instrução exata da fatia sorteada (algumas dão pontos diretos e outras sorteiam um desafio ou refrão).',
        'Cumprido o que a tela pediu, clique em "Aplicar no Placar Geral" e passe para o próximo casal!'
      ],
      materials: [
        'Apenas este painel na TV'
      ],
      referenceUrl: ''
    },
    {
      id: 'desenho-nas-costas',
      day: '24',
      time: '21:30',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'back-draw-tv',
      title: 'Desenho nas Costas (Telefone sem Fio)',
      category: 'Criatividade + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '3 fases progressivas (Fácil → Médio → Difícil) com sorteio aleatório! Soma total de acertos define o pódio (30 / 20 / 10).',
      description: 'Um integrante desenha nas costas do par e o outro tenta reproduzir no papel e adivinhar — são 36 desenhos aleatórios divididos em 3 fases de dificuldade crescente!',
      rules: [
        'Abra "Jogar na TV": escolha 3 fases progressivas (Fácil, Médio e Difícil) — todos os 6 integrantes jogam em cada fase com desenhos sorteados.',
        'Quem vai desenhar no papel fica de costas para a TV; só então clique em "Revelar Desenho".',
        'Sem falar nada, o parceiro desenha com o dedo nas costas do par.',
        'Quem está na frente passa para o papel e tem até 60 segundos para dizer o que é!'
      ],
      materials: [
        'Folhas de papel A4 ou bloco',
        'Canetas ou marcadores'
      ],
      referenceUrl: ''
    },
    {
      id: 'memoria-copos-digital',
      day: '24',
      time: '21:50',
      duration: '20 min',
      timerSeconds: 5,
      interactiveGame: 'cup-memory',
      title: 'Memória dos Copos (Digital)',
      category: 'Digital + Instagram',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Todos os 3 casais passam pelas 3 fases (com ordem de copos diferente para cada casal)! Soma total de acertos define o pódio (30 / 20 / 10).',
      description: 'Inspirado no Reels (@tanya.yoganathan): todos os 3 casais jogam as 3 fases progressivas (6 copos, 6 copos com 4 cores e 10 copos com 4 cores), cada um recebendo uma sequência exclusiva sem repetir!',
      rules: [
        'Clique em "Jogar Digital" — o painel conduz automaticamente os 9 turnos (Fase 1, Fase 2 e Fase 3 para cada casal).',
        'Cada casal recebe uma ordem de copos diferente em cada fase (ninguém decora a pilha do outro!).',
        'Mesmo se errar algum copo, o casal soma seus acertos daquela fase e segue para a próxima.',
        'Ao final das 3 fases de todos os casais, o painel soma o total de copos certos (desempate pelo menor tempo) e monta o Pódio Final (30 / 20 / 10)!'
      ],
      materials: [
        'Apenas este painel digital (TV, notebook ou celular)',
        '(Opcional) Copos vermelhos, verdes e brancos caso queiram usar o site só como telão'
      ],
      referenceUrl: ''
    },
    {
      id: 'crave-10-segundos',
      day: '24',
      time: '22:55',
      duration: '15 min',
      timerSeconds: 10,
      interactiveGame: 'ten-seconds',
      title: 'Crave os 10 Segundos (Cronômetro Invisível)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Após 3s o visor da TV desaparece! Quem parar mais perto de 10,00s leva 30 / 20 / 10.',
      description: 'Um integrante do casal aperta Espaço ou clica para iniciar e depois precisa parar o relógio exatamente nos 10,00 segundos sem conseguir ver o tempo passando!',
      rules: [
        'Clique em "Jogar na TV" e selecione o casal da vez.',
        'Aperte Iniciar (ou tecla Espaço) — nos primeiros 3 segundos o cronômetro aparece na TV, depois fica invisível!',
        'Contem mentalmente até 10 segundos e apertem Parar.',
        'A TV revela o tempo exato e a diferença em centésimos. Menor erro entre os 3 casais vence!'
      ],
      materials: [
        'Apenas este painel na TV ou notebook'
      ],
      referenceUrl: ''
    },
    {
      id: 'bola-neve-copo',
      day: '24',
      time: '23:15',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'race-timer-tv',
      timerMode: 'couple',
      title: 'Bola de Neve no Copo',
      category: 'Precisão + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Clique em "Jogar na TV" para cronometrar cada casal por vez e comparar quem completou os copos em menos tempo (30 / 20 / 10)!',
      description: 'Disputa de pontaria contra o relógio: cada casal joga por vez quicando bolinhas de pingue-pongue até acertar todos os copos — depois a TV compara os tempos e mostra o vencedor!',
      rules: [
        'Monte 6 copos em formato de triângulo na ponta da mesa.',
        'Abra "Jogar na TV" para usar o Cronômetro Comparador na tela.',
        'Cada casal joga por vez: na largada, aperta Espaço/Iniciar e arremessa até acertar todos os 6 copos (a bolinha precisa quicar 1 vez na mesa antes de entrar).',
        'Ao acertar o último copo, pare o cronômetro! Quando os 3 casais terminarem, a TV compara os tempos e aplica o pódio 30 / 20 / 10.'
      ],
      materials: [
        '6 a 10 copos descartáveis (vermelhos/brancos)',
        '6 bolinhas de pingue-pongue (ou algodão para arremesso direto)',
        '1 fita ou marcador para o copo bônus'
      ],
      referenceUrl: ''
    },
    {
      id: 'torre-equilibrista-bola',
      day: '24',
      time: '23:25',
      duration: '15 min',
      timerSeconds: 60,
      interactiveGame: 'race-timer-tv',
      timerMode: 'individual',
      title: 'Torre Equilibrista com Bolinha',
      category: 'Instagram + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Clique em "Cronômetro TV" para marcar o tempo de cada integrante do casal por vez! Soma dos tempos define o pódio (30 / 20 / 10).',
      description: 'Inspirado no Reels: empilhe todos os copos da fileira em uma única torre mantendo uma bolinha equilibrada no topo do primeiro copo — sem tocar na bola!',
      rules: [
        'Disponha 6 a 8 copos descartáveis virados de boca para baixo em fileira ou zigue-zague sobre a mesa para cada casal.',
        'Coloque 1 bolinha de pingue-pongue (ou enfeite redondo leve) equilibrada no fundo do primeiro copo.',
        'Usando apenas uma mão no copo (proibido encostar na bola!), levante o copo e encaixe-o por cima do próximo copo da fileira, levantando a pilha cada vez maior até recolher todos os copos.',
        'Se a bola cair, o jogador precisa parar, recolocar a bola no topo da pilha e continuar de onde parou (perdendo segundos preciosos!).',
        'Em revezamento de casal (metade dos copos cada um, passando a torre equilibrada pro parceiro!), vence quem terminar toda a fileira primeiro (ou em menor tempo no cronômetro)!'
      ],
      materials: [
        '18 a 24 copos descartáveis (6 a 8 por pista)',
        '3 bolinhas de pingue-pongue (ou enfeites leves)',
        '1 mesa livre'
      ],
      referenceUrl: ''
    },
    {
      id: 'corrida-tracos-uno',
      day: '24',
      time: '23:40',
      duration: '15 min',
      timerSeconds: 120,
      interactiveGame: 'uno-race-tv',
      title: 'Corrida dos Traços com UNO',
      category: 'Instagram + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Clique em "Jogar na TV" para usar o tabuleiro digital dos 3 casais! Basta escolher a carta sorteada que ele risca automático (30 / 20 / 10).',
      description: 'Inspirado no Reels (@nateandcaseyb): cada casal tem uma folha com 48 traços (|) e vai virando cartas de UNO para riscar (+) exatamente o número sorteado — mas só fecha a corrida com o número exato!',
      rules: [
        'Prepare 1 folha branca por casal com 48 tracinhos verticais (6 linhas × 8 colunas) e 1 canetão da cor do casal.',
        'Embaralhe as cartas numéricas de um baralho de UNO no centro da mesa (a cor da carta não importa).',
        'Em sentido horário, os 3 casais se revezam virando a carta do topo e riscando exatamente aquela quantidade de traços (transformando | em +).',
        'Regra da Chegada Exata: para encerrar, é preciso tirar um número menor ou igual aos traços que faltam. Se faltam 2 e tirar 7, não risca nada e passa a vez!',
        'Dica opcional (Modo Caos): incluam cartas de ação do UNO — +2/+4 desenha novos traços na folha de um casal rival, Bloqueio pula o líder e Inverter muda a ordem!'
      ],
      materials: [
        '1 baralho de UNO',
        '3 folhas brancas com 48 traços (6×8) pré-desenhados',
        '3 canetões coloridos (1 por casal)'
      ],
      referenceUrl: 'https://www.instagram.com/p/DdxrjC5MfNd/'
    },
    {
      id: 'corrida-copos-bexiga',
      day: '25',
      time: '11:00',
      duration: '15 min',
      timerSeconds: 60,
      interactiveGame: 'bracket-tv',
      title: 'Corrida dos Copos a Jato (Sopro de Bexiga)',
      category: 'Instagram + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Torneio em Chaves na TV! 3 duelos Homens × Homens + 3 duelos Mulheres × Mulheres. Soma das vitórias define o Top 1, 2 e 3 (30 / 20 / 10)!',
      description: 'Encha a bexiga e use só o jato de ar para derrubar os copos da mesa! Disputado em chaves todos contra todos (Homens × Homens e Mulheres × Mulheres) para rankear o Top 1, 2 e 3.',
      rules: [
        'Monte 2 pistas paralelas na mesa com 5 ou 6 copos descartáveis virados de boca para baixo.',
        'Abra "Chaves na TV": os 3 casais se enfrentam em 3 duelos Homens × Homens e 3 duelos Mulheres × Mulheres.',
        'Proibido encostar as mãos ou a bexiga no copo — só vale empurrar com o vento da bexiga!',
        'Cada vitória em duelo soma 1 ponto para o casal. Ao final dos 6 jogos, a TV ranqueia automaticamente o Top 1, 2 e 3 (com desempate relâmpago se precisar!).'
      ],
      materials: [
        '5 a 6 copos descartáveis por pista (mesmos da outra prova)',
        '6 bexigas de festa (1 por pessoa + reserva)',
        '1 mesa lisa'
      ],
      referenceUrl: ''
    },
    {
      id: 'objeto-na-garrafa-dupla',
      day: '25',
      time: '11:15',
      duration: '15 min',
      timerSeconds: 60,
      interactiveGame: 'race-timer-tv',
      timerMode: 'couple',
      title: 'Objeto na Garrafa em Dupla (Barbante na Cabeça)',
      category: 'Instagram',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Sintonia pura de casal! Vence o casal que encaixar a caneta/objeto dentro da garrafa em menos tempo (30 / 20 / 10).',
      description: 'Inspirado no Reels: os dois integrantes do casal ficam ligados por um barbante amarrado na testa/cabeça, com uma caneta pendurada no meio — juntos e sem usar as mãos, precisam agachar e coordenar os movimentos até encaixar a caneta dentro da garrafa no chão!',
      rules: [
        'Amarre um barbante ou fita comprida (cerca de 2 a 2,5 m) conectando a cabeça/testa dos dois integrantes do casal, como uma faixa.',
        'Amarre uma caneta, lápis ou objeto fino pendurado bem no centro desse barbante.',
        'Coloque uma garrafa aberta (PET ou de água) no chão, exatamente entre os dois.',
        'Valendo no cronômetro e SEM tocar no barbante ou na garrafa com as mãos, o casal precisa agachar, inclinar e esticar/afrouxar o fio em sintonia até colocar o objeto inteiro dentro da boca da garrafa!',
        'Se derrubar a garrafa, alguém levanta e o tempo continua correndo. Menor tempo entre os 3 casais vence!'
      ],
      materials: [
        '1 a 3 garrafas abertas (PET ou vidro)',
        'Barbante ou fitilho (cerca de 2,5 m por casal)',
        '1 a 3 canetas/lápis para pendurar no centro'
      ],
      referenceUrl: ''
    },
    {
      id: 'roleta-da-virada-2',
      day: '25',
      time: '11:40',
      duration: '10 min',
      timerSeconds: 30,
      interactiveGame: 'wheel-tv',
      title: 'Roleta da Sorte #2 (Rodada Bônus)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Segunda parada da Roleta da Sorte! Cada casal gira 1 vez na TV com instruções na tela.',
      description: 'Segunda rodada da Roleta da Sorte no Bloco 2 para movimentar o placar antes do almoço!',
      rules: [
        'Escolha o casal da vez (sugestão: do 3º lugar para o 1º) e clique em "Girar Roleta!".',
        'Siga a descrição exibida na TV para a fatia sorteada (desafio relâmpago, refrão, bônus ou roubar 10 pts do líder).',
        'Clique em "Aplicar no Placar Geral" após cada giro.'
      ],
      materials: [
        'Apenas este painel na TV'
      ],
      referenceUrl: ''
    },
    {
      id: 'genius-natalino',
      day: '25',
      time: '12:00',
      duration: '15 min',
      timerSeconds: 60,
      interactiveGame: 'genius-tv',
      title: 'Sequência Genius Musical (Memória Musical)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '3 rodadas progressivas (4, 5 e 6 cores), 1 integrante por vez! A soma dos níveis dos dois integrantes de cada casal nas 3 rodadas define o pódio (30 / 20 / 10).',
      description: 'Os símbolos luminosos acendem e tocam notas musicais na TV e no celular em 3 rodadas progressivas: Rodada 1 com 4 cores, Rodada 2 com 5 cores e Rodada 3 com 6 cores. Cada integrante joga sua vez e os níveis se somam no placar do casal!',
      rules: [
        'São 3 rodadas progressivas por integrante: Rodada 1 com 4 cores, Rodada 2 com 5 cores e Rodada 3 com 6 cores.',
        'Clique em "Jogar na TV" — o painel conduz automaticamente cada integrante por vez (alternando entre os casais).',
        'A sequência luminosa e sonora aumenta 1 passo a cada acerto até o participante errar.',
        'Ao final das 3 rodadas, o painel soma os níveis dos dois integrantes de cada casal e exibe o Pódio Final!'
      ],
      materials: [
        'Apenas este painel na TV com som ligado'
      ],
      referenceUrl: ''
    },
    {
      id: 'senha-tabu-natal',
      day: '25',
      time: '13:15',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'taboo-tv',
      title: 'Senha / Tabu em Família (De Costas pra TV)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Mais de 80 cartas aleatórias em 60s na TV! +1 por acerto e -1 se falar palavra proibida. Maior placar leva 30 / 20 / 10.',
      description: 'Um integrante fica de costas para a TV e o par dá dicas para adivinhar a palavra gigante na tela — sem poder falar nenhuma das 3 palavras proibidas!',
      rules: [
        'Um parceiro senta de costas para a televisão; o outro olha para a TV.',
        'Em 60 segundos, quem vê a TV dá dicas rápidas para o par adivinhar a palavra principal.',
        'Proibido falar a palavra ou qualquer uma das 3 palavras proibidas em vermelho (-1 ponto se escapar!).',
        'Acertou? Clique em "Acertou" (ou Seta Direita). Travou? Clique em "Passar".'
      ],
      materials: [
        'Apenas este painel na TV (1 cadeira de costas para a tela)'
      ],
      referenceUrl: ''
    },
    {
      id: 'desafio-quiques-1-a-10',
      day: '25',
      time: '13:45',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'quiques-tv',
      title: 'Desafio dos Quiques (1 a 10)',
      category: 'Instagram + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '2 rodadas na TV (Homens × Homens e Mulheres × Mulheres)! Cada cartão (1 a 10) soma o valor dele e o painel soma os pontos do casal para o pódio (30 / 20 / 10).',
      description: 'Inspirado no Reels (@moja_fam): dividido em 2 rodadas — primeiro os Homens disputam os cartões de 1 a 10, depois as Mulheres disputam novamente os cartões de 1 a 10 — e no final soma tudo para o casal!',
      rules: [
        'Cole os 10 cartões/post-its numerados de 1 a 10 lado a lado na borda da mesa.',
        'Rodada 1 (Homens × Homens): os 3 homens se revezam lançando a bolinha pela mesa. Ao acertar N quiques e o cartão #N estiver livre, ele pega o cartão e marca na TV.',
        'Rodada 2 (Mulheres × Mulheres): devolva os 10 cartões para a mesa e repita a disputa só entre as 3 mulheres!',
        'Se o número já tiver sido pego ou passar de 10 quiques, errou e passa a vez ("Errou / Passar a Vez" na TV).',
        'Ao final das duas rodadas, a TV soma os pontos do homem + mulher de cada casal e exibe o Pódio Final!'
      ],
      materials: [
        'Mesa retangular livre',
        '10 post-its ou cartões impressos de 1 a 10 + fita adesiva',
        '3 bolinhas de pingue-pongue'
      ],
      referenceUrl: 'https://www.instagram.com/p/DgF1MStPyGq/'
    },
    {
      id: 'adivinhe-pelo-emoji',
      day: '25',
      time: '14:05',
      duration: '20 min',
      timerSeconds: 30,
      interactiveGame: 'emoji-quiz',
      title: 'Adivinhe pelo Emoji (Filmes & Séries)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '1 casal por vez com 36 filmes e séries! +10 pts por acerto direto (+5 se usar dica). Aplica pódio ou pontos exatos.',
      description: 'Enigmas gigantes de emojis aparecem na TV representando filmes e séries famosos. Cada casal joga sua própria sequência exclusiva sem repetir!',
      rules: [
        'Abra "Jogar na TV" e escolha o casal da vez (3, 5 ou 7 enigmas por casal).',
        'Mostre o enigma de emojis na tela para o casal tentar adivinhar o filme ou série.',
        'Se precisarem de ajuda, clique em "Mostrar Dica" (o enigma passa a valer 5 pontos).',
        'Marque se acertou ou errou e chame o próximo casal ao final do turno!'
      ],
      materials: [
        'Apenas este painel na TV'
      ],
      referenceUrl: ''
    },
    {
      id: 'mimica-natalina',
      day: '25',
      time: '14:30',
      duration: '25 min',
      timerSeconds: 60,
      interactiveGame: 'mimica-tv',
      title: 'Mímica Contra o Relógio',
      category: 'Diversão + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Clique em "Jogar na TV" para exibir as palavras na telona! 2 turnos de 60s por casal (cada um faz a mímica 1x) — 30 / 20 / 10.',
      description: 'Animais, objetos e ações simples aparecem gigantes na TV! Quem faz a mímica olha pra tela enquanto o parceiro (de costas pra TV) tenta adivinhar antes do tempo acabar.',
      rules: [
        'Abra "Jogar na TV": o painel conduz os 6 turnos (2 por casal, alternando quem faz a mímica e quem adivinha).',
        'Quem vai adivinhar fica de costas para a televisão; o parceiro olha a cena/palavra na TV e faz a mímica.',
        'Proibido falar, fazer sons ou apontar para objetos da sala.',
        'Acertou? Aperte "Acertou (+1)" (ou Seta Direita →). Travou? Aperte "Passar" (ou Seta Baixo ↓).'
      ],
      materials: [
        'Apenas este painel na TV (sem precisar recortar papéis!)'
      ],
      referenceUrl: ''
    },
    {
      id: 'gorro-no-papai-noel',
      day: '25',
      time: '15:00',
      duration: '15 min',
      timerSeconds: 30,
      title: 'Acerte a Coroa no Alvo (Vendado)',
      category: 'Instagram',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Cada integrante da equipe joga 1 vez! Vale a coroa mais próxima do centro do alvo/cabeça do boneco (ou menor soma de distâncias): 30 / 20 / 10!',
      description: 'Estilo "rabo no burro" versão festa! O participante é vendado, gira algumas vezes e precisa caminhar até a parede para colar a coroa (ou óculos de festa) bem no lugar certo.',
      rules: [
        'Cole um alvo ou desenho grande de rosto/boneco (ou foto impressa divertida) em uma parede livre, na altura dos olhos.',
        'Entregue 1 coroa (ou óculos/estrela) de papel com fita dupla-face (ou fita crepe) identificado com o nome/cor da equipe para cada jogador.',
        'Coloque a venda no participante, dê de 3 a 5 voltas devagar no lugar e aponte na direção geral da parede.',
        'Sem poder tatear a imagem antes de colar, a pessoa caminha até a parede e gruda a coroa onde achar que está o alvo.',
        'Todos os participantes colam suas coroas (sem tirar as anteriores para render boas risadas!). Ao final, mede-se quem chegou mais perto do alvo (dica: se quiserem variar, a equipe pode dar até 2 dicas rápidas de "mais para cima / esquerda").'
      ],
      materials: [
        '1 alvo ou desenho/foto grande (A4 ou cartolina) na parede',
        'Coroas ou estrelas de papel recortadas com fita dupla-face',
        '1 venda para os olhos'
      ],
      referenceUrl: ''
    },
    {
      id: 'desafio-bengala-copos',
      day: '25',
      time: '15:30',
      duration: '20 min',
      timerSeconds: 90,
      interactiveGame: 'race-timer-tv',
      timerMode: 'couple',
      title: 'Desafio da Bengala & Torre de Copos',
      category: 'Habilidade',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Ganha quem montar e estabilizar a torre mais rápido (30 / 20 / 10).',
      description: 'Usando um gancho de bengala doce (ou canudo), o casal precisa transportar e empilhar copos em pirâmide sem usar as mãos nos copos.',
      rules: [
        'Os dois integrantes seguram apenas a ponta de uma bengala doce (ou palito/canudo).',
        'É proibido encostar as mãos diretamente nos copos.',
        'O objetivo é montar uma pirâmide de 6 copos (3 na base, 2 no meio, 1 no topo).',
        'Se a torre cair, o casal remonta até completar ou acabar os 90 segundos.'
      ],
      materials: [
        '18 copos plásticos leves (6 por casal)',
        '3 a 6 bengalas doces ou canudos/colheres de pau'
      ],
      referenceUrl: ''
    },
    {
      id: 'jogo-da-velha-uno',
      day: '25',
      time: '16:05',
      duration: '20 min',
      timerSeconds: 180,
      interactiveGame: 'couple-bracket-tv',
      title: 'Super Jogo da Velha com UNO (9 Tabuleiros)',
      category: 'Instagram + TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Chaveamento na TV! 6 confrontos individuais (3 Homens × Homens + 3 Mulheres × Mulheres) somando no casal, com contagem de Jogos Fechados como desempate + Desempate Duplo/Triplo e pódio (30 / 20 / 10)!',
      description: 'Inspirado no Reels (@davidshowshorts): 9 jogos da velha numerados de 1 a 9 na mesma folha — a carta de UNO sorteada decide em qual tabuleiro você é obrigado a jogar! Disputado em 6 confrontos individuais (Homens × Homens e Mulheres × Mulheres) somando os pontos para o casal.',
      rules: [
        'Imprima ou desenhe 6 folhas com 9 jogos da velha (#) numerados de 1 a 9 (3×3).',
        'Separe as cartas de 1 a 9 do baralho de UNO (e, se quiserem apimentar, incluam Bloqueio para pular a vez do rival e Coringa para escolher qualquer tabuleiro!).',
        'Na vez do jogador, vire a carta do topo: o número indica em qual dos 9 tabuleiros ele deve marcar X ou O.',
        'Se sair o número de um tabuleiro já fechado/empatado, passa a vez (ou compra outra carta, conforme combinarem antes).',
        'São 6 partidas individuais de 3 minutos (3 duelos Homens × Homens + 3 duelos Mulheres × Mulheres) somando vitórias, empates e jogos fechados para o placar do casal!'
      ],
      materials: [
        '1 baralho de UNO',
        '6 folhas brancas com 9 jogos da velha numerados (1 a 9)',
        'Canetas/canetinhas em 2 cores'
      ],
      referenceUrl: ''
    },
    {
      id: 'roleta-da-virada',
      day: '25',
      time: '16:30',
      duration: '15 min',
      timerSeconds: 30,
      interactiveGame: 'wheel-tv',
      title: 'Roleta da Sorte #3 — Grande Virada (Rodada Bônus)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Última rodada da Roleta antes da Grande Final! A TV mostra exatamente o que fazer em cada fatia.',
      description: 'Terceira e decisiva parada da Roleta da Sorte antes da Grande Final, sorteando bônus e desafios que podem virar o jogo!',
      rules: [
        'Escolha o casal da vez (sugestão: do 3º lugar para o 1º para aumentar o suspense!) e clique em "Girar Roleta!".',
        'A tela exibe a instrução completa do que fazer ao cair na fatia (incluindo desafios e refrões sorteados na hora).',
        'Após cumprir, clique em "Aplicar no Placar Geral" para atualizar a pontuação.'
      ],
      materials: [
        'Apenas este painel na TV'
      ],
      referenceUrl: ''
    },
    {
      id: 'grande-final-quiz',
      day: '25',
      time: '16:45',
      duration: '25 min',
      timerSeconds: 10,
      interactiveGame: 'jeopardy-natal',
      title: 'Grande Final: Show de Conhecimentos Gerais (30 Perguntas)',
      category: 'Final 2x',
      pointsPreset: [60, 40, 20],
      scoringNote: '30 perguntas gerais (10 Fáceis, 10 Médias e 10 Difíceis) de um banco com +1.800 perguntas e fila sem repetir (+ 5 Muito Difíceis se empatar)! 10s para responder, +5 pts por acerto.',
      description: 'A prova decisiva da gincana! São 30 perguntas de Conhecimentos Gerais (Geografia, Ciências, História, Cinema, Esportes, Música e Curiosidades) puxadas de uma fila inteligente de +1.800 perguntas: todos os casais respondem em 10 segundos no papel ou celular.',
      rules: [
        'Cada casal recebe papel e caneta (ou usa o celular). Abra "Jogar na TV" e exiba uma pergunta por vez.',
        'Após exibir a pergunta, inicie o cronômetro de 10 segundos para os casais responderem.',
        'Quando o tempo acabar, todos mostram as respostas ao mesmo tempo e você marca os casais que acertaram (+5 pontos por pergunta).',
        'Ao final das 30 perguntas, se houver empate, libere até 5 perguntas extras Muito Difíceis (D1 a D5) da fila e revele o Casal Campeão!'
      ],
      materials: [
        'Papel e caneta para cada casal (3 kits)',
        'Este painel na TV'
      ],
      referenceUrl: ''
    },
    {
      id: 'campainha-buzzer',
      day: '24',
      time: '21:55',
      duration: '15 min',
      timerSeconds: 30,
      interactiveGame: 'buzzer-tv',
      title: 'Campainha Relâmpago (Buzzer no Celular)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Quem bater mais rápido no celular ganha a vez! A TV trava na hora mostrando 1º, 2º e 3º com diferença em milissegundos.',
      description: 'Transforme o celular de cada participante ou equipe em uma campainha de programa de auditório! Ideal para adivinhar músicas, perguntas rápidas ou desafios relâmpago.',
      rules: [
        'Abra "Jogar na TV" e escolha se a disputa será por Equipe ou Individual.',
        'Clique em "Liberar Campainha!" na TV (ou aperte Espaço) quando fizer a pergunta ou soltar a música.',
        'Quem apertar primeiro no celular trava a campainha e aparece gigante na TV com a fila dos próximos em milissegundos.',
        'Se acertar, clique em "+10 pts (Acertou!)"; se errar, passe a vez para o 2º da fila!'
      ],
      materials: [
        'Celulares conectados à sala + TV'
      ],
      referenceUrl: ''
    },
    {
      id: 'stop-adedonha',
      day: '24',
      time: '22:45',
      duration: '20 min',
      timerSeconds: 90,
      interactiveGame: 'stop-tv',
      title: 'Stop / Adedonha na TV (10 Categorias)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '10 categorias simultâneas no celular e na TV! Palavra única válida = +10 pts, repetida = +5 pts. Clique nas células para ajustar.',
      description: 'O clássico Stop / Adedonha turbinado para a TV! A tela sorteia a letra e 10 categorias; todos preenchem no celular ao mesmo tempo até alguém gritar STOP!',
      rules: [
        'Escolha entre as 10 categorias clássicas ou sorteie 10 categorias aleatórias do banco.',
        'Clique em "Sortear Letra & Iniciar Rodada!" — a letra e os 10 campos aparecem na hora no celular de cada equipe.',
        'Quem preencher pelo menos 6 campos pode apertar "GRITAR STOP!" para encerrar a rodada na hora.',
        'Na tela de revisão, a TV calcula automaticamente 10 pts (única) e 5 pts (repetida), permitindo ajustes com um clique.'
      ],
      materials: [
        'Celulares conectados (ou papel/caneta para quem estiver sem celular)'
      ],
      referenceUrl: ''
    },
    {
      id: 'jogo-impostor',
      day: '24',
      time: '23:15',
      duration: '20 min',
      timerSeconds: 180,
      interactiveGame: 'impostor-tv',
      title: 'O Impostor (Espião Secreto)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '1, 2, 3 ou Aleatório impostores! Opção de dica secreta para o impostor e de os impostores saberem quem são os parceiros.',
      description: 'Todos recebem a palavra secreta no celular — menos os Impostores, que precisam blefar e se misturar no debate! Suporta 1 a 3 impostores ou modo Aleatório.',
      rules: [
        'Configure o número de Impostores (1, 2, 3 ou Aleatório 1–3), se os impostores se conhecem e se recebem dica secreta.',
        'Cada jogador vê seu papel secretamente no próprio celular (ou passando a tela).',
        'Em roda, cada pessoa fala uma palavra ou pista ligada ao tema — os Impostores tentam fingir que sabem qual é a palavra!',
        'Ao final do debate, todos votam no celular e a TV revela os Impostores e a palavra secreta.'
      ],
      materials: [
        'Celulares conectados (ou modo passar a tela na TV)'
      ],
      referenceUrl: ''
    },
    {
      id: 'bomba-relogio',
      day: '24',
      time: '23:35',
      duration: '15 min',
      timerSeconds: 30,
      interactiveGame: 'bomb-tv',
      title: 'Bomba Relógio (Batata Quente)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'A bomba explode em um tempo secreto! Quem estiver com ela na mão perde 1 vida. Sobreviventes levam o pódio (30 / 20 / 10).',
      description: 'A TV sorteia um tema relâmpago (ex: "Coisas na geladeira") e acende o pavio com tempo aleatório escondido! Cada um fala uma palavra e passa a bomba antes que exploda.',
      rules: [
        'Inicie a rodada na TV: o tema aparece e o pavio começa a queimar em tempo secreto (entre 15s e 42s).',
        'O jogador da vez fala uma palavra válida do tema e aperta "Passar Bomba!" (no celular ou Espaço na TV).',
        'Em quem a bomba explodir perde 1 coração!',
        'Ao final das rodadas, o ranking pelas vidas restantes define o pódio.'
      ],
      materials: ['Apenas este painel na TV (e celulares opcional)'],
      referenceUrl: ''
    },
    {
      id: 'duas-verdades',
      day: '25',
      time: '13:30',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'two-truths-tv',
      title: '2 Verdades e 1 Mentira (TV + Celular)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '+5 pts para quem descobrir a mentira e +5 pts para o autor por cada pessoa enganada!',
      description: 'Cada jogador escreve secretamente no celular 2 fatos verdadeiros e 1 mentira sobre si. A TV embaralha os 3 e todo mundo vota qual é a farsa!',
      rules: [
        'Escolha o autor da vez e aguarde ele enviar as 2 verdades e 1 mentira pelo celular.',
        'A TV mostra as 3 frases embaralhadas (A, B, C) sem revelar qual é a mentira.',
        'Todos os outros participantes votam no celular em qual acham que é a mentira.',
        'Ao revelar, quem acertou ganha +5 pts e o autor ganha +5 pts por cada voto errado!'
      ],
      materials: ['Celulares conectados à sala + TV'],
      referenceUrl: ''
    },
    {
      id: 'dicionario-maluco',
      day: '25',
      time: '13:55',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'bluff-dict-tv',
      title: 'Dicionário Maluco (Jogo do Blefe)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '+10 pts por acertar a definição real do dicionário + +5 pts por cada voto que cair no seu blefe!',
      description: 'A TV sorteia uma palavra real bem estranha do português! Cada equipe inventa uma definição falsa convincente no celular para enganar os rivais.',
      rules: [
        'A TV exibe uma palavra rara do banco (ex: "Esdrúxulo", "Chafurdar", "Inópia").',
        'Sem pesquisar no Google, cada equipe envia no celular uma definição inventada que pareça de dicionário.',
        'A TV mistura todas as definições inventadas com a definição verdadeira.',
        'Todos votam no celular na definição verdadeira — quem acertar leva +10 pts e quem enganar alguém leva +5 pts por voto!'
      ],
      materials: ['Celulares conectados à sala + TV'],
      referenceUrl: ''
    },
    {
      id: 'desenho-ao-vivo',
      day: '25',
      time: '14:15',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'gartic-tv',
      title: 'Desenho ao Vivo (Estilo Gartic)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Quem adivinhar primeiro ganha +10 pts (e o desenhista ganha +5 pts)!',
      description: 'O jogador da vez recebe uma palavra secreta no celular e desenha com o dedo — os traços aparecem ao vivo na TV enquanto os outros tentam adivinhar!',
      rules: [
        'Clique em "Iniciar Turno": o desenhista da vez vê a palavra secreta no celular.',
        'Enquanto ele desenha no celular (ou direto na tela), o desenho aparece ao vivo na TV.',
        'Os demais jogadores mandam palpites pelo celular (ou gritam na sala): o primeiro a acertar ganha +10 pts e o desenhista +5 pts!'
      ],
      materials: ['Celulares conectados à sala + TV'],
      referenceUrl: ''
    },
    {
      id: 'leilao-eu-consigo',
      day: '25',
      time: '14:40',
      duration: '15 min',
      timerSeconds: 30,
      interactiveGame: 'auction-tv',
      title: 'Leilão "Eu Consigo!" (30s)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Se cumprir o lance em 30s ganha +15 pts; se travar, as outras equipes ganham +10 pts!',
      description: 'Aposta de quantidade! A TV mostra um desafio (ex: "Citar países da Europa") e as equipes dão lances cada vez maiores até alguém ter que provar em 30 segundos.',
      rules: [
        'Revele o desafio na TV e abram o leilão: cada equipe dá um lance de quantos itens consegue falar em 30s (no celular ou na TV).',
        'Quando ninguém cobrir o maior lance, clique em "Iniciar 30s!" e vá marcando cada item válido falado.',
        'Se atingir a meta prometida, a equipe leva +15 pts; se não conseguir, as outras equipes levam +10 pts!'
      ],
      materials: ['Apenas este painel na TV (e celulares opcional)'],
      referenceUrl: ''
    },
    {
      id: 'complete-a-musica',
      day: '25',
      time: '15:15',
      duration: '20 min',
      timerSeconds: 20,
      interactiveGame: 'lyrics-tv',
      title: 'Complete a Música (Qual é o Refrão?)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: '+10 pts por completar a letra certa (+15 pts se cantar junto com emoção!).',
      description: 'A TV exibe um trecho de música famosa com o final faltando! Todos enviam a continuação no celular antes de o tempo acabar e revelam cantando.',
      rules: [
        'Exiba a música e inicie os 20 segundos para cada equipe digitar a continuação no celular.',
        'Ao revelar a resposta oficial na TV, confira os palpites e dê +10 pts para quem acertou (ou +15 pts se cantar junto!).'
      ],
      materials: ['Celulares conectados à sala + TV'],
      referenceUrl: ''
    },
    {
      id: 'palavra-secreta-termo',
      day: '25',
      time: '15:40',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'termo-tv',
      title: 'Palavra Secreta (Estilo Termo)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Descubra a palavra de 5 letras em até 6 tentativas! Quanto antes acertar, mais pontos (30 até 5 pts).',
      description: 'O famoso jogo de palavras de 5 letras na TV! Verde = letra no lugar certo; Amarelo = existe na palavra em outra posição; Cinza = não existe.',
      rules: [
        'Cada equipe dá um palpite de 5 letras na sua vez (digitando na TV ou enviando pelo celular).',
        'Use as pistas Verde e Amarelo no tabuleiro pixelado para descobrir a palavra secreta antes da 6ª tentativa!',
        'Quem acertar a palavra ganha de +30 pts (1ª linha) a +5 pts (6ª linha).'
      ],
      materials: ['TV e celulares conectados'],
      referenceUrl: ''
    },
    {
      id: 'oscar-da-familia',
      day: '25',
      time: '16:15',
      duration: '20 min',
      timerSeconds: 60,
      interactiveGame: 'oscar-tv',
      title: 'Oscar da Família (Premiação)',
      category: 'Jogo na TV',
      pointsPreset: [30, 20, 10],
      scoringNote: 'Votação secreta no celular para categorias divertidas da família! Cada Oscar vale +10 pts para a equipe do vencedor.',
      description: 'Cerimônia de encerramento com votação secreta no celular! Categorias como "Mais Atrasado", "Rei do Drama" e "Melhor Cozinheiro", com rufar de tambores e envelope abrindo na TV.',
      rules: [
        'Escolha uma categoria (ou crie uma na hora) e abra a votação nos celulares.',
        'Todos votam secretamente em quem da festa merece o prêmio.',
        'Clique em "Abrir Envelope!" na TV para revelar o vencedor com rufar de tambores e aplausos!'
      ],
      materials: ['Celulares conectados à sala + TV'],
      referenceUrl: ''
    }
  ]
};
