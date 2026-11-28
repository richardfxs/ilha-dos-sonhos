/**
 * Catálogo de missões secundárias regionais de Ilha dos Sonhos (pt-BR).
 * Descobertas organicamente ao conversar com NPCs espalhados pelas regiões.
 */

export const QUEST_CATALOG = {
  quest_lost_cart: {
    id: 'quest_lost_cart',
    title: 'A Carroça da Estrada Sul',
    giverNpcId: 'regional_bram_merchant',
    region: 'eldoria',
    summary: 'Derrote 3 salteadores no acampamento próximo à carroça destruída na estrada sul.',
    offerLabel: '[Missão] Aceitar: A Carroça da Estrada Sul',
    offerResponse:
      'Obrigado, viajante! Os salteadores montaram acampamento logo ao sul daqui. Se acabar com três deles, poderei resgatar o que restou da carga.',
    progressLabel: '[Missão] Sobre os salteadores',
    progressResponse: 'Os bandidos ainda rondam a estrada logo ao sul. Tenha cuidado com o besteiro deles!',
    turnInLabel: '[Concluir] Os salteadores foram derrotados',
    turnInResponse:
      'Você realmente limpou a estrada! Tome este pagamento em experiência e que as estradas de Eldoria lhe sejam favoráveis.',
    targetArchetypes: ['shadow_bandit', 'bandit_crossbowman'],
    requiredCount: 3,
    xpReward: 160
  },

  quest_whispering_shrine: {
    id: 'quest_whispering_shrine',
    title: 'Sussurros na Clareira',
    giverNpcId: 'regional_selene_hermit',
    region: 'forest',
    summary: 'Purifique 3 criaturas corrompidas na Floresta dos Sussurros.',
    offerLabel: '[Missão] Aceitar: Sussurros na Clareira',
    offerResponse:
      'A floresta adoeceu desde que os druidas corrompidos tomaram o santuário a noroeste daqui. Elimine três dessas criaturas para que o bosque volte a respirar.',
    progressLabel: '[Missão] Sobre a corrupção da floresta',
    progressResponse: 'Os espreitadores e o druida ainda profanam a clareira antiga a noroeste do vilarejo.',
    turnInLabel: '[Concluir] As criaturas da clareira tombaram',
    turnInResponse:
      'Sinto o vento mais calmo entre as copas. Sua coragem trouxe alívio a estas árvores antigas.',
    targetArchetypes: ['forest_stalker', 'corrupted_druid'],
    requiredCount: 3,
    xpReward: 240
  },

  quest_sunken_relic: {
    id: 'quest_sunken_relic',
    title: 'O Eco do Templo Afundado',
    giverNpcId: 'regional_mateus_scholar',
    region: 'swamp',
    summary: 'Derrote 3 mortos-vivos ou feiticeiros do Pântano das Sombras.',
    offerLabel: '[Missão] Aceitar: O Eco do Templo Afundado',
    offerResponse:
      'Os carniçais e o feiticeiro do charco impedem qualquer estudo nas ruínas do Templo Afundado a sudeste. Se puder abater três deles, poderei concluir minhas anotações.',
    progressLabel: '[Missão] Sobre o Templo Afundado',
    progressResponse: 'As águas perto do templo a sudeste continuam tomadas pelos mortos. Cuidado com os projéteis venenosos!',
    turnInLabel: '[Concluir] O caminho do templo está seguro',
    turnInResponse:
      'Impressionante! Com a neblina finalmente quieta, poderei registrar os selos antigos do pântano.',
    targetArchetypes: ['swamp_ghoul', 'bog_necromancer'],
    requiredCount: 3,
    xpReward: 280
  },

  quest_iron_mine: {
    id: 'quest_iron_mine',
    title: 'Sombras em Pedraferro',
    giverNpcId: 'regional_doran_miner',
    region: 'mountains',
    summary: 'Derrote 2 invasores ou colossos nas Montanhas de Ferro.',
    offerLabel: '[Missão] Aceitar: Sombras em Pedraferro',
    offerResponse:
      'Invasores blindados tomaram as galerias e cercam Pedraferro. Abata dois deles para que nossos mineiros possam recuperar as ferramentas.',
    progressLabel: '[Missão] Sobre os invasores da mina',
    progressResponse: 'Os invasores das escarpas e o Colosso de Pedraferro ainda patrulham os arredores do povoado.',
    turnInLabel: '[Concluir] Os invasores foram repelidos',
    turnInResponse:
      'Por ferro e pedra, você conseguiu! Pedraferro não esquecerá o que fez hoje.',
    targetArchetypes: ['mountain_raider', 'iron_juggernaut'],
    requiredCount: 2,
    xpReward: 320
  },

  quest_morvath_curse: {
    id: 'quest_morvath_curse',
    title: 'A Queda de Morvath',
    giverNpcId: 'regional_vaelen_veteran',
    region: 'wastes',
    summary: 'Derrote o Soberano de Morvath (Chefe) nas ruínas do Castelo de Morvath.',
    offerLabel: '[Missão] Aceitar: A Queda de Morvath',
    offerResponse:
      'Cinzavale queimou sob as ordens do Soberano de Morvath. Ele ainda vigia o pátio do castelo arruinado ao sul. Se tiver aço e coragem, ponha fim ao reinado dele.',
    progressLabel: '[Missão] Sobre o Castelo de Morvath',
    progressResponse: 'O Castelo de Morvath ergue-se ao sul destas cinzas. Prepare-se bem — o Soberano é um chefe implacável.',
    turnInLabel: '[Concluir] O Soberano de Morvath tombou',
    turnInResponse:
      'Então a maldição finalmente cedeu... Os mortos de Cinzavale agora podem descansar. Leve minha eterna gratidão, herói.',
    targetArchetypes: ['crypt_overlord_boss'],
    requiredCount: 1,
    xpReward: 550
  }
};

export const QUEST_LIST = Object.values(QUEST_CATALOG);
