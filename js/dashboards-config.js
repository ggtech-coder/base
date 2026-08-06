// ============================================================
// BASE GG — Dashboards Customizáveis
// ============================================================

const DashboardsConfigModule = (() => {
  const COLLECTION = "dashboard_configs";

  const WIDGETS_DISPONIVEIS = [
    { id: "kpi_receita", nome: "KPI: Receita do Mês", categoria: "financeiro" },
    { id: "kpi_despesa", nome: "KPI: Despesas", categoria: "financeiro" },
    { id: "kpi_margem", nome: "KPI: Margem", categoria: "financeiro" },
    { id: "kpi_meta", nome: "KPI: Meta Mensal", categoria: "financeiro" },
    { id: "chart_fluxo", nome: "Gráfico: Fluxo 6 Meses", categoria: "financeiro" },
    { id: "rentabilidade", nome: "Tabela: Rentabilidade por Cliente", categoria: "financeiro" },
    { id: "leads_funil", nome: "Gráfico: Funil de Leads", categoria: "leads" },
    { id: "propostas_pendentes", nome: "Tabela: Propostas Pendentes", categoria: "propostas" },
    { id: "cobrancas_vencidas", nome: "Alertas: Cobranças Vencidas", categoria: "cobrancas" },
    { id: "tarefas_urgentes", nome: "Tabela: Tarefas Urgentes", categoria: "tarefas" },
    { id: "sistemas_ativos", nome: "Tabela: Sistemas Ativos", categoria: "sistemas" },
    { id: "alertas", nome: "Centro de Alertas", categoria: "alertas" },
    { id: "timesheet_hoje", nome: "Timesheet de Hoje", categoria: "timesheet" },
    { id: "milestones", nome: "Milestones Ativos", categoria: "projetos" },
  ];

  async function init() {
    const userDashConfig = await getDashboardConfig(CURRENT_USER.uid);
    APP_DATA.dashboard_config = userDashConfig || { widgets: [], layout: {} };
  }

  async function getDashboardConfig(userId) {
    try {
      const doc = await db.collection(COLLECTION).doc(userId).get();
      return doc.exists ? doc.data() : null;
    } catch (err) {
      console.error("Erro ao carregar dashboard config:", err);
      return null;
    }
  }

  async function saveDashboardConfig(config) {
    try {
      await db.collection(COLLECTION).doc(CURRENT_USER.uid).set(config, { merge: true });
      showToast("Dashboard salvo!");
    } catch (err) {
      console.error("Erro ao salvar dashboard:", err);
      showToast("Erro ao salvar dashboard.", "error");
    }
  }

  function openConfigurador() {
    const configAtual = APP_DATA.dashboard_config?.widgets || [];
    const selecionados = configAtual.map(w => w.id);

    const categoriasUniques = [...new Set(WIDGETS_DISPONIVEIS.map(w => w.categoria))];

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Configurar Dashboard</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <div style="max-height:60vh;overflow-y:auto;padding:4px">
        ${categoriasUniques.map(cat => `
          <div style="margin-bottom:20px">
            <div style="font-size:12px;font-weight:700;color:var(--text-2);text-transform:uppercase;margin-bottom:8px">${cat}</div>
            ${WIDGETS_DISPONIVEIS.filter(w => w.categoria === cat).map(w => `
              <div style="display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;background:rgba(255,255,255,0.02);margin-bottom:6px">
                <input type="checkbox" id="w_${w.id}" ${selecionados.includes(w.id) ? "checked" : ""} data-widget-id="${w.id}" style="width:18px;height:18px;cursor:pointer">
                <label for="w_${w.id}" style="flex:1;cursor:pointer;margin:0">${w.nome}</label>
              </div>
            `).join("")}
          </div>
        `).join("")}
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn-primary" id="btnSalvarDashConfig">Salvar Layout</button>
      </div>
    `);

    document.getElementById("btnSalvarDashConfig").addEventListener("click", () => {
      const checks = document.querySelectorAll("input[data-widget-id]:checked");
      const widgets = Array.from(checks).map(ch => {
        const id = ch.getAttribute("data-widget-id");
        return { id, nome: WIDGETS_DISPONIVEIS.find(w => w.id === id)?.nome };
      });

      APP_DATA.dashboard_config = { widgets, layout: {} };
      saveDashboardConfig({ widgets, layout: {} });
      closeModal();
      if (window.DashboardModule) DashboardModule.render();
    });
  }

  return { init, openConfigurador, WIDGETS_DISPONIVEIS };
})();
