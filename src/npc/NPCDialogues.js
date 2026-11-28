/**
 * Diálogos iniciais por profissão e papel social em Eldoria,
 * preparados para expansão futura de missões, comércio e reputação.
 */
export const NPC_DIALOGUES = {
  blacksmith_forge: {
    roleLabel: 'Mestre Ferreiro de Eldoria',
    portraitRole: 'blacksmith',
    greeting:
      'O aço nunca mente, viajante. Enquanto houver brasas nesta bigorna, nenhuma lâmina de Eldoria há de ceder à escuridão.',
    topics: [
      {
        label: 'Sobre a forja e o minério',
        response:
          'O último carregamento das Montanhas de Ferro veio escasso. Os mineiros recuaram quando ouviram ecos vindos das galerias profundas.'
      },
      {
        label: 'Armas para a jornada',
        response:
          'Se cruzar os portões rumo às Terras Devastadas ou ao Santuário, cuide do fio da sua espada. A cinza e a névoa corroem o ferro comum.'
      }
    ]
  },
  innkeeper_rumors: {
    roleLabel: 'Estalajadeira da Taverna',
    portraitRole: 'innkeeper',
    greeting:
      'Entre, aqueça as mãos e descanse os passos. Lá fora o vento traz histórias demais do pântano e da floresta.',
    topics: [
      {
        label: 'Rumores dos viajantes',
        response:
          'Mercadores que cruzaram a ponte leste juram ter visto luzes esverdeadas dançando sobre as passarelas do Pântano das Sombras.'
      },
      {
        label: 'Sobre a vila de Eldoria',
        response:
          'Apesar da sombra que cerca o vale, Eldoria resiste. A praça, a igreja e o mercado mantêm o povo unido.'
      }
    ]
  },
  merchant_trade: {
    roleLabel: 'Mercador da Praça',
    portraitRole: 'merchant',
    greeting:
      'Tecidos secos, grãos de reserva e lamparinas com óleo bom. Em tempos sombrios, quem parte preparado volta inteiro.',
    topics: [
      {
        label: 'Rotas comerciais',
        response:
          'Perdemos uma carroça na estrada sul, perto das Terras Devastadas. Até hoje ninguém se atreveu a buscar a carga.'
      },
      {
        label: 'Suprimentos de viagem',
        response:
          'Em breve terei provisões e amuletos catalogados para venda. Por ora, mantenho o estoque guardado para a vigília da cidade.'
      }
    ]
  },
  priest_blessing: {
    roleLabel: 'Sacerdote da Igreja de Pedra',
    portraitRole: 'priest',
    greeting:
      'Que a chama antiga guarde teu espírito, forasteiro. As pedras deste templo ainda lembram dias em que a ilha não temia a noite.',
    topics: [
      {
        label: 'Sobre o Santuário Proibido',
        response:
          'A noroeste, além das árvores antigas, erguem-se obeliscos profanos diante das catacumbas. Não se aproxime sem propósito.'
      },
      {
        label: 'Proteção de Eldoria',
        response:
          'Acendemos tochas nos portões e mantemos vigília contínua. Enquanto houver fé entre estas muralhas, o selo não se romperá por completo.'
      }
    ]
  },
  guard_mountains: {
    roleLabel: 'Guarda do Portão Norte',
    portraitRole: 'guard',
    greeting:
      'Mantenha a arma pronta se seguir pela estrada do norte. O desfiladeiro das Montanhas de Ferro é íngreme e traiçoeiro.',
    topics: [
      {
        label: 'A estrada das montanhas',
        response:
          'Nossa guarnição avançada montou acampamento perto da entrada da mina. Fique atento aos penhascos e ao cascalho solto.'
      },
      {
        label: 'Segurança da muralha',
        response:
          'Patrulhamos o portão norte dia e noite. Nenhum saqueador passa sem ser notado pela torre.'
      }
    ]
  },
  guard_swamp: {
    roleLabel: 'Guarda da Ponte Leste',
    portraitRole: 'guard',
    greeting:
      'Atrás da ponte de pedra a terra afunda em lama e névoa. Siga sempre pelas passarelas de madeira se não quiser atolar.',
    topics: [
      {
        label: 'O Pântano das Sombras',
        response:
          'Há uma velha cabana meio afundada além das passarelas e ruínas antigas cobertas de lodo. Poucos se aventuram até lá.'
      },
      {
        label: 'A travessia do rio',
        response:
          'A ponte leste e a ponte da serraria ligam o vale à outra margem. Ambas estão firmes e sob nossa vigilância.'
      }
    ]
  },
  scout_regions: {
    roleLabel: 'Batedora das Fronteiras',
    portraitRole: 'scout',
    greeting:
      'Acabo de retornar da Floresta dos Sussurros. As clareiras estão silenciosas demais, mas o caminho até o círculo de pedras segue livre.',
    topics: [
      {
        label: 'Mapas e regiões',
        response:
          'Cada região da ilha tem seu próprio perigo: musgo fechado a oeste, lama a leste, ferro ao norte e cinzas ao sul.'
      },
      {
        label: 'Conselho de exploração',
        response:
          'Use as estradas de terra quando quiser ganhar terreno depressa e observe a névoa — ela anuncia quando você cruza para outro bioma.'
      }
    ]
  },
  villager_gossip_a: {
    roleLabel: 'Morador de Eldoria',
    portraitRole: 'villager',
    greeting:
      'Ouviu os sinos hoje cedo? Dizem que a batedora trouxe novas sobre a estrada da floresta.',
    topics: [
      {
        label: 'Vida na praça',
        response:
          'Mesmo com o tempo fechado, o mercado e a forja não param. O cheiro de pão da estalagem é o que ainda alegra o fim de tarde.'
      }
    ]
  },
  villager_gossip_b: {
    roleLabel: 'Moradora de Eldoria',
    portraitRole: 'villager',
    greeting:
      'Bom dia, cavaleiro. As lanternas já foram acesas nos muros — é reconfortante ver alguém armado andando pela praça.',
    topics: [
      {
        label: 'Notícias da vila',
        response:
          'Os moinhos ao redor do vale continuam girando e os celeiros estão cheios. Eldoria não vai cair tão cedo.'
      }
    ]
  },
  villager_stroll: {
    roleLabel: 'Cidadão de Eldoria',
    portraitRole: 'villager',
    greeting:
      'Estou apenas dando uma volta entre o mercado e os portões. A praça central anda movimentada hoje!',
    topics: [
      {
        label: 'Sobre os arredores',
        response:
          'Se precisar falar com o ferreiro ou com a estalajadeira, basta caminhar até o quarteirão noroeste ou sudoeste.'
      }
    ]
  },
  // ==================== ENCONTROS REGIONAIS (EXPANSÃO DO MUNDO) ====================
  regional_bram_merchant: {
    roleLabel: 'Mercador Ferido da Estrada Sul',
    portraitRole: 'merchant',
    greeting:
      'Ainda bem que alguém apareceu! Salteadores emboscaram minha carroça quando eu seguia para as fazendas do sul. Consegui escapar, mas perdi toda a carga.',
    topics: [
      {
        label: 'O que aconteceu aqui?',
        response:
          'Saíram de trás das árvores com bestas e espadas. Eles montaram acampamento logo ao sul daqui, perto das colinas que levam às Terras Devastadas.'
      }
    ]
  },
  regional_selene_hermit: {
    roleLabel: 'Eremita da Floresta dos Sussurros',
    portraitRole: 'scout',
    greeting:
      'Fale baixo, andarilho. As árvores da Floresta dos Sussurros ouvem tudo — e ultimamente só respondem com malícia.',
    topics: [
      {
        label: 'Por que o vilarejo foi abandonado?',
        response:
          'Os lenhadores fugiram quando druidas corrompidos e espreitadores tomaram o santuário da clareira antiga a noroeste. Só eu permaneci para vigiar a trilha.'
      }
    ]
  },
  regional_mateus_scholar: {
    roleLabel: 'Pesquisador das Ruínas do Pântano',
    portraitRole: 'priest',
    greeting:
      'Ah, um rosto vivo neste brejo! Vim catalogar as inscrições da Vila Palafita e do Templo Afundado, mas os mortos voltaram a se erguer da lama.',
    topics: [
      {
        label: 'O que há no Templo Afundado?',
        response:
          'Um santuário anterior à própria fundação de Eldoria. Hoje, carniçais e um feiticeiro do charco guardam suas escadarias submersas a sudeste.'
      }
    ]
  },
  regional_doran_miner: {
    roleLabel: 'Minerador Sobrevivente de Pedraferro',
    portraitRole: 'blacksmith',
    greeting:
      'Mantenha o escudo erguido! Tivemos de abandonar as galerias quando invasores blindados desceram da Fortaleza de Khaz-Iron.',
    topics: [
      {
        label: 'Sobre as Montanhas de Ferro',
        response:
          'O ferro mais puro da ilha sai destas montanhas, mas o frio nos picos e os colossos armados tornaram as trilhas mortais.'
      }
    ]
  },
  regional_vaelen_veteran: {
    roleLabel: 'Veterano Sobrevivente de Cinzavale',
    portraitRole: 'guard',
    greeting:
      'Olhe ao redor... Cinzavale já foi uma aldeia próspera. Hoje só restam cinzas, muros partidos e os mortos marchando rumo ao Castelo de Morvath.',
    topics: [
      {
        label: 'Quem destruiu Cinzavale?',
        response:
          'A legião erguida sob o estandarte do Soberano de Morvath. O castelo dele fica ao sul destas ruínas, guardando uma passagem subterrânea profana.'
      }
    ]
  }
};
