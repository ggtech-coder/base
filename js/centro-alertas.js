// ============================================================
// BASE GG — Centro de Alertas
// ============================================================

const CentroAlertas = (() => {
  let alertasAtuais = [];

  function atualizar() {
    alertasAtuais = AutomacoesModule.coletarTodosAlertasVivos();
    renderBadgeNavbar();
  }

  function renderBadgeNavbar() {
    const badge = document.getElementById("alertasBadge");
    if (!badge) return;

    if (alertasAtuais.length === 0) {
      badge.style.display = "none";
      return;
    }

    badge.style.display = "flex";
    badge.textContent = alertasAtuais.length > 9 ? "9+" : alertasAtuais.length;
  }

  function getIconePorTipo(tipo) {
    const iconMap = {
      lead_parado: "⏸️",
      proposta_vencida: "⏰",
      cobranca_vencida: "💳",
      meta_critica: "🎯",
      meta_aviso: "⚠️",
      tarefa_longa: "📋",
      cobranca_criada: "✅",
    };
    return iconMap[tipo] || "🔔";
  }

  function getCorPorSeveridade(severidade) {
    const corMap = {
      alta: "var(--red)",
      media: "var(--amber)",
      baixa: "var(--green)",
    };
    return corMap[severidade] || "var(--text-1)";
  }

  function getSectionPorTipo(tipo) {
    const sectionMap = {
      lead_parado: "leads",
      proposta_vencida: "propostas",
      cobranca_vencida: "cobrancas",
      meta_critica: "financeiro",
      meta_aviso: "financeiro",
      tarefa_longa: "tarefas",
      cobranca_criada: "cobrancas",
    };
    return sectionMap[tipo];
  }

  function abrir() {
    atualizar();

    if (alertasAtuais.length === 0) {
      openModal(`
        <div class="modal-head">
          <h3 class="modal-title">Centro de Alertas</h3>
          <button class="modal-close" data-close-modal>&times;</button>
        </div>
        <div style="padding:40px;text-align:center;color:var(--text-2)">
          <div style="font-size:48px;margin-bottom:12px">✓</div>
          <div style="font-size:14px">Nenhum alerta ativo. Parabéns! 🎉</div>
        </div>
      `);
      return;
    }

    const html = `
      <div class="modal-head">
        <h3 class="modal-title">Centro de Alertas (${alertasAtuais.length})</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <div style="max-height:70vh;overflow-y:auto;padding:4px">
        ${alertasAtuais.map((alerta, idx) => {
          const section = getSectionPorTipo(alerta.tipo);
          const cor = getCorPorSeveridade(alerta.severidade);
          const icone = getIconePorTipo(alerta.tipo);
          return `
          <div style="display:flex;gap:12px;padding:14px;border-radius:10px;background:rgba(255,255,255,0.03);margin-bottom:8px;border-left:3px solid ${cor}">
            <div style="font-size:20px;flex-shrink:0">${icone}</div>
            <div style="flex:1">
              <div style="font-size:13px;color:${cor};font-weight:700;margin-bottom:4px">${alerta.descricao}</div>
              <div style="font-size:11px;color:var(--text-2)">${alerta.tipo.replace(/_/g, " ").toUpperCase()}</div>
            </div>
            ${section ? `
              <button class="btn btn-ghost" style="padding:6px 14px;font-size:11px;white-space:nowrap;cursor:pointer" onclick="goToSection('${section}'); closeModal();">
                Ir →
              </button>
            ` : ""}
          </div>
          `;
        }).join("")}
      </div>
    `;

    openModal(html);
  }

  return { atualizar, abrir };
})();
