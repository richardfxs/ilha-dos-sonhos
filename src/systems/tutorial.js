const TUTORIAL_REWARD_AMOUNT = 6000;

const TUTORIAL_STEPS = [
  {
    id: 'welcome',
    title: 'Bem-vindo à Ilha dos Sonhos!',
    body: 'Você é o administrador deste arquipélago tropical. Aqui você não constrói do zero: seu papel é gerenciar atrações, cuidar dos visitantes, comandar a equipe e expandir para novas ilhas.',
    highlight: '.brand',
    action: null,
  },
  {
    id: 'starter_island',
    title: 'Sua Primeira Ilha: Ilhota Jardim',
    body: 'Você começa administrando a menor ilha do arquipélago. As outras 5 ilhas estão escuras e bloqueadas — conforme lucrar, você poderá desbloqueá-las e trazê-las à vida!',
    highlight: '#regionBar',
    action: 'focusStarter',
  },
  {
    id: 'economy',
    title: 'Caixa, Receitas e Despesas',
    body: 'No topo da tela você acompanha o saldo em Caixa e o Lucro por minuto. Cada atração e quiosque ativo gera receita e possui despesas operacionais reais.',
    highlight: '.wallet',
    action: null,
  },
  {
    id: 'attractions',
    title: 'Aba Atrações',
    body: 'Na aba Atrações você vê todas as unidades das ilhas desbloqueadas: estado (funcionando, quebrada ou manutenção), visitantes, receita, despesas e lucro líquido. Clique em qualquer item para focar no cenário.',
    highlight: '.nav-item[data-tab="attractions"]',
    action: null,
  },
  {
    id: 'events',
    title: 'Balões de Eventos e Manutenção',
    body: 'Balões coloridos aparecem sobre atrações e barcos especiais: Vermelho indica problema urgente (quebra ou sujeira), Amarelo atenção, Azul oportunidade e Verde bônus. Clique no balão para resolver!',
    highlight: null,
    action: null,
  },
  {
    id: 'staff',
    title: 'Equipe do Parque',
    body: 'Na aba Equipe você contrata e demite funcionários em 5 funções reais (Manutenção, Limpeza, Atendentes, Operadores e Atendimento). Eles reduzem quebras, filas e sujeira, além de aumentar o lucro.',
    highlight: '.nav-item[data-tab="staff"]',
    action: null,
  },
  {
    id: 'finances',
    title: 'Finanças e Desbloqueio de Ilhas',
    body: 'Na aba Finanças você acompanha o balanço por ilha, o histórico de movimentações financeiras e desbloqueia novas ilhas assim que tiver saldo disponível.',
    highlight: '.nav-item[data-tab="finances"]',
    action: null,
  },
  {
    id: 'visitors_time',
    title: 'Visitantes, Satisfação e Dia/Noite',
    body: 'Visitantes satisfeitos gastam mais! O relógio no topo controla o ciclo de Dia e Noite — o movimento varia conforme o horário e à noite as luzes do parque se acendem automaticamente.',
    highlight: '#clockPill',
    action: null,
  },
  {
    id: 'finish',
    title: 'Tudo Pronto para Administrar!',
    body: 'Você concluiu o guia inicial de Ilha dos Sonhos! Receba agora sua recompensa única de 6.000 moedas para contratar sua primeira equipe e acelerar o desbloqueio da Baía Aquática.',
    highlight: null,
    action: null,
  },
];

export function createTutorialController(cardEl, callbacks) {
  const { getState, onStateChange, onFocusStarter, onGrantReward } = callbacks;
  let highlightedEl = null;

  function clearHighlight() {
    if (highlightedEl) {
      highlightedEl.classList.remove('tutorial-highlight');
      highlightedEl = null;
    }
  }

  function render() {
    const st = getState();
    clearHighlight();

    if (st.completed || st.skipped) {
      cardEl.classList.remove('open');
      cardEl.setAttribute('aria-hidden', 'true');
      return;
    }

    const idx = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, st.step || 0));
    const step = TUTORIAL_STEPS[idx];
    const isLast = idx === TUTORIAL_STEPS.length - 1;
    const pct = Math.round(((idx + 1) / TUTORIAL_STEPS.length) * 100);

    if (step.action === 'focusStarter') onFocusStarter?.();

    if (step.highlight) {
      const target = document.querySelector(step.highlight);
      if (target) {
        target.classList.add('tutorial-highlight');
        highlightedEl = target;
      }
    }

    cardEl.innerHTML = `
      <div class="tut-head">
        <span class="tut-kicker">GUIA INICIAL • ETAPA ${idx + 1} DE ${TUTORIAL_STEPS.length}</span>
        <button type="button" class="tut-skip" id="tutSkipBtn">Pular</button>
      </div>
      <div class="tut-bar"><i style="width:${pct}%"></i></div>
      <b class="tut-title">${step.title}</b>
      <p class="tut-body">${step.body}</p>
      <div class="tut-actions">
        ${idx > 0 ? '<button type="button" class="btn-secondary" id="tutPrevBtn">Anterior</button>' : ''}
        <button type="button" class="btn-primary" id="tutNextBtn">${isLast ? (st.rewardClaimed ? 'Concluir Guia' : 'Concluir (+R$ 6.000)') : 'Próximo'}</button>
      </div>
    `;

    cardEl.querySelector('#tutSkipBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      st.skipped = true;
      onStateChange();
      render();
    });

    cardEl.querySelector('#tutPrevBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      st.step = Math.max(0, idx - 1);
      onStateChange();
      render();
    });

    cardEl.querySelector('#tutNextBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!isLast) {
        st.step = idx + 1;
        onStateChange();
        render();
      } else {
        st.completed = true;
        st.skipped = false;
        st.step = TUTORIAL_STEPS.length - 1;
        if (!st.rewardClaimed) {
          st.rewardClaimed = true;
          onGrantReward(TUTORIAL_REWARD_AMOUNT);
        }
        onStateChange();
        render();
      }
    });

    cardEl.classList.add('open');
    cardEl.setAttribute('aria-hidden', 'false');
  }

  function resume() {
    const st = getState();
    if (st.completed) return;
    st.skipped = false;
    onStateChange();
    render();
  }

  return { render, resume, clearHighlight };
}
