// ============================================================
// BASE GG — Dashboard (consolidado de todos os módulos)
// Dashboard customizável: cada widget pode ser escondido/mostrado e
// reordenado em "Personalizar dashboard" — a preferência fica salva
// no Firestore (config/geral) e vale para o usuário em qualquer
// aparelho que ele entrar.
// ============================================================

const DashboardModule = (() => {
  // Preferência de dashboard é POR USUÁRIO (fica no próprio perfil em
  // "usuarios/{uid}") — assim cada pessoa vê o que quiser, e usuários
  // sem permissão de admin também conseguem salvar (config/ é só admin).
  const CONFIG_DOC = () => db.collection("usuarios").doc(CURRENT_USER.uid);

  // Registro de todos os widgets disponíveis. "html" monta o esqueleto
  // (com os MESMOS ids usados pelas funções de render de sempre) e
  // "postRender" chama a função que preenche aquele esqueleto.
  const WIDGETS = {
    meta: {
      label: "Meta de faturamento do mês",
      full: true,
      html: () => `
        <div class="glass card" id="metaCard">
          <div class="card-head">
            <h3 class="card-title">Meta de faturamento do mês</h3>
            <button class="btn btn-ghost btn-sm" onclick="goToSection('configuracoes')">Editar meta</button>
          </div>
          <div id="metaProgressWrap"></div>
        </div>`,
      postRender: renderMeta,
    },
    kpis: {
      label: "Indicadores principais (KPIs)",
      full: true,
      html: () => `<div class="kpi-grid" id="dashKpis"></div>`,
      postRender: renderKpis,
    },
    financeiro: {
      label: "Gráfico Receitas x Despesas",
      html: () => `
        <div class="glass card">
          <div class="card-head"><h3 class="card-title">Receitas x Despesas (últimos 6 meses)</h3></div>
          <div class="chart-box"><canvas id="chartFinanceiro"></canvas></div>
        </div>`,
      postRender: () => { if (window.FinanceiroModule) FinanceiroModule.renderChart("chartFinanceiro"); },
    },
    alertas: {
      label: "Centro de Alertas",
      full: true,
      html: () => `
        <div class="glass card">
          <div class="card-head">
            <h3 class="card-title">Alertas e vencimentos</h3>
            <button class="btn btn-ghost btn-sm" onclick="CentroAlertas.abrir()">Ver tudo →</button>
          </div>
          <div class="alert-list" id="dashAlerts"></div>
        </div>`,
      postRender: renderAlerts,
    },
    cobrancasRecorrentes: {
      label: "Cobranças recorrentes (situação)",
      full: true,
      html: () => `
        <div class="glass card">
          <div class="card-head"><h3 class="card-title">Cobranças recorrentes</h3></div>
          <div id="dashCobrancasRecorrentes"></div>
        </div>`,
      postRender: renderCobrancasRecorrentesResumo,
    },
    rentabilidade: {
      label: "Rentabilidade por Cliente/Projeto",
      full: true,
      html: () => `
        <div class="glass card">
          <div class="card-head">
            <h3 class="card-title">Rentabilidade por Cliente</h3>
            <button class="btn btn-ghost btn-sm" onclick="goToSection('financeiro')">Ver detalhes →</button>
          </div>
          <div class="table-wrap"><table class="data-table" id="dashRentabilidadeTable"><thead></thead><tbody></tbody></table></div>
        </div>`,
      postRender: renderRentabilidadeDash,
    },
    horas: {
      label: "Horas lançadas (últimas)",
      html: () => `
        <div class="glass card">
          <div class="card-head">
            <h3 class="card-title">Horas lançadas</h3>
            <button class="btn btn-ghost btn-sm" onclick="goToSection('financeiro')">Mais →</button>
          </div>
          <div class="alert-list" id="dashHorasList"></div>
        </div>`,
      postRender: renderHorasDash,
    },
    milestones: {
      label: "Milestones em andamento",
      html: () => `
        <div class="glass card">
          <div class="card-head">
            <h3 class="card-title">Projetos em progresso</h3>
            <button class="btn btn-ghost btn-sm" onclick="goToSection('milestones')">Gerenciar →</button>
          </div>
          <div id="dashMilestonesList"></div>
        </div>`,
      postRender: renderMilestonesDash,
    },
    github: {
      label: "GitHub (Issues & PRs)",
      html: () => `
        <div class="glass card">
          <div class="card-head">
            <h3 class="card-title">GitHub Status</h3>
            <button class="btn btn-ghost btn-sm" onclick="goToSection('github')">Configurar →</button>
          </div>
          <div id="dashGithubStatus"></div>
        </div>`,
      postRender: renderGithubDash,
    },
    contratos: {
      label: "Contratos recentes",
      full: true,
      html: () => `
        <div class="glass card">
          <div class="card-head"><h3 class="card-title">Contratos recentes</h3></div>
          <div class="table-wrap"><table class="data-table" id="dashContratosTable"><thead></thead><tbody></tbody></table></div>
        </div>`,
      postRender: renderContratosRecentes,
    },
    infra: {
      label: "Sistemas & Domínios (resumo)",
      full: true,
      html: () => `
        <div class="glass card">
          <div class="card-head"><h3 class="card-title">Sistemas &amp; Domínios</h3></div>
          <div class="kpi-grid" id="dashInfraKpis" style="grid-template-columns:repeat(4,1fr)"></div>
        </div>`,
      postRender: renderInfraResumo,
    },
  };

  const ORDEM_PADRAO = ["meta", "kpis", "financeiro", "alertas", "cobrancasRecorrentes", "contratos", "infra"];

  function configPadrao() {
    return ORDEM_PADRAO.map(id => ({ id, visible: true }));
  }

  async function init() {
    await carregarConfig();
    bindEvents();
    render();
  }

  async function carregarConfig() {
    try {
      const doc = await CONFIG_DOC().get();
      const salvo = doc.exists ? doc.data().dashboardWidgets : null;
      if (Array.isArray(salvo) && salvo.length) {
        // Garante que widgets novos (adicionados em versões futuras) apareçam também
        const idsSalvos = salvo.map(w => w.id);
        const faltando = ORDEM_PADRAO.filter(id => !idsSalvos.includes(id)).map(id => ({ id, visible: true }));
        APP_DATA.dashboardWidgets = [...salvo.filter(w => WIDGETS[w.id]), ...faltando];
      } else {
        APP_DATA.dashboardWidgets = configPadrao();
      }
    } catch (e) {
      APP_DATA.dashboardWidgets = configPadrao();
    }
  }

  async function salvarConfig() {
    try {
      await CONFIG_DOC().set({ dashboardWidgets: APP_DATA.dashboardWidgets }, { merge: true });
    } catch (err) {
      console.error(err);
      showToast("Erro ao salvar personalização do dashboard.", "error");
    }
  }

  function bindEvents() {
    document.getElementById("btnGerarRelatorio").addEventListener("click", gerarRelatorio);
    document.getElementById("btnPersonalizarDashboard").addEventListener("click", abrirPersonalizar);
  }

  function abrirPersonalizar() {
    const lista = APP_DATA.dashboardWidgets;
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Personalizar dashboard</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <p style="font-size:12.5px;color:var(--text-1);margin:-4px 0 14px">Escolha o que aparece no seu dashboard e a ordem (use as setas para reordenar).</p>
      <div id="personalizarLista" style="display:flex;flex-direction:column;gap:6px">
        ${lista.map((w, i) => `
          <div class="alert-item" data-widget-row="${w.id}" style="align-items:center">
            <label style="display:flex;align-items:center;gap:10px;flex:1;cursor:pointer;font-size:13.5px">
              <input type="checkbox" class="pw-visible" data-id="${w.id}" ${w.visible ? "checked" : ""} style="width:16px;height:16px">
              ${escapeHtml(WIDGETS[w.id]?.label || w.id)}
            </label>
            <div style="display:flex;gap:4px">
              <button type="button" class="icon-btn pw-up" data-i="${i}" title="Mover para cima" ${i === 0 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 19V5M5 12l7-7 7 7"/></svg>
              </button>
              <button type="button" class="icon-btn pw-down" data-i="${i}" title="Mover para baixo" ${i === lista.length - 1 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12l7 7 7-7"/></svg>
              </button>
            </div>
          </div>`).join("")}
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" id="btnRestaurarDashboard">Restaurar padrão</button>
        <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
        <button type="button" class="btn btn-primary" id="btnSalvarDashboard">Salvar</button>
      </div>
    `);

    document.querySelectorAll(".pw-up").forEach(btn => btn.addEventListener("click", () => {
      const i = parseInt(btn.dataset.i);
      if (i > 0) { [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]]; abrirPersonalizar(); }
    }));
    document.querySelectorAll(".pw-down").forEach(btn => btn.addEventListener("click", () => {
      const i = parseInt(btn.dataset.i);
      if (i < lista.length - 1) { [lista[i + 1], lista[i]] = [lista[i], lista[i + 1]]; abrirPersonalizar(); }
    }));
    document.getElementById("btnRestaurarDashboard").addEventListener("click", () => {
      APP_DATA.dashboardWidgets = configPadrao();
      abrirPersonalizar();
    });
    document.getElementById("btnSalvarDashboard").addEventListener("click", async () => {
      document.querySelectorAll(".pw-visible").forEach(chk => {
        const w = lista.find(x => x.id === chk.dataset.id);
        if (w) w.visible = chk.checked;
      });
      APP_DATA.dashboardWidgets = lista;
      await salvarConfig();
      closeModal();
      render();
      showToast("Dashboard personalizado!");
    });
  }

  function renderMeta() {
    const meta = APP_DATA.metaMensal || 0;
    const fin = calcFinanceiro();
    const wrap = document.getElementById("metaProgressWrap");
    if (!wrap) return;
    if (!meta) {
      wrap.innerHTML = `<div class="empty-state" style="padding:14px 0">Nenhuma meta definida ainda — configure em "Editar meta".</div>`;
      return;
    }
    const pct = Math.min(100, Math.round((fin.receitaMes / meta) * 100));
    const cor = pct >= 100 ? "var(--green)" : pct >= 60 ? "var(--blue)" : "var(--amber)";
    wrap.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px">
        <span style="font-size:13px;color:var(--text-1)">${formatBRL(fin.receitaMes)} de ${formatBRL(meta)}</span>
        <span style="font-weight:800;font-size:15px;color:${cor}">${pct}%</span>
      </div>
      <div style="height:10px;border-radius:999px;background:rgba(255,255,255,0.06);overflow:hidden">
        <div style="height:100%;width:${pct}%;border-radius:999px;background:linear-gradient(90deg,var(--green-dim),${cor});transition:width .4s ease"></div>
      </div>`;
  }

  function gerarRelatorio() {
    const fin = calcFinanceiro();
    const mesLabel = new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    const contratosAtivos = APP_DATA.contratos.filter(c => c.statusContrato === "ativo");
    const tarefasConcluidas = APP_DATA.tarefas.filter(t => t.coluna === "done").length;
    const alerts = buildAlerts();

    const win = window.open("", "_blank");
    win.document.write(`
      <!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório BASE GG — ${mesLabel}</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;padding:40px;color:#1a1d29;max-width:760px;margin:0 auto}
        h1{font-size:22px;margin-bottom:2px} .sub{color:#6b7386;font-size:13px;margin-bottom:28px}
        .kpis{display:flex;gap:16px;margin-bottom:28px;flex-wrap:wrap}
        .kpi{flex:1;min-width:140px;border:1px solid #eee;border-radius:12px;padding:14px 16px}
        .kpi .l{font-size:11px;color:#6b7386;text-transform:uppercase;font-weight:700}
        .kpi .v{font-size:19px;font-weight:800;margin-top:4px}
        h2{font-size:15px;border-bottom:2px solid #1a1d29;padding-bottom:6px;margin-top:32px}
        table{width:100%;border-collapse:collapse;font-size:13px;margin-top:10px}
        th{text-align:left;color:#6b7386;font-size:11px;text-transform:uppercase;padding:6px 4px}
        td{padding:8px 4px;border-top:1px solid #eee}
        .foot{margin-top:40px;font-size:11px;color:#aaa;text-align:center}
        @media print{ button{display:none} }
      </style></head><body>
        <h1>Relatório mensal — BASE GG</h1>
        <p class="sub">${mesLabel} · GG Tech</p>

        <div class="kpis">
          <div class="kpi"><div class="l">Receita do mês</div><div class="v">${formatBRL(fin.receitaMes)}</div></div>
          <div class="kpi"><div class="l">Despesas do mês</div><div class="v">${formatBRL(fin.despesaMes)}</div></div>
          <div class="kpi"><div class="l">Saldo acumulado</div><div class="v">${formatBRL(fin.saldoTotal)}</div></div>
          <div class="kpi"><div class="l">Contratos ativos</div><div class="v">${contratosAtivos.length}</div></div>
          <div class="kpi"><div class="l">Tarefas concluídas</div><div class="v">${tarefasConcluidas}</div></div>
        </div>

        <h2>Contratos ativos</h2>
        <table><tr><th>Cliente</th><th>Serviço</th><th>Valor</th></tr>
          ${contratosAtivos.map(c => `<tr><td>${escapeHtml(c.clienteNome)}</td><td>${escapeHtml(c.tipoServico || "—")}</td><td>${formatBRL(c.valor)}</td></tr>`).join("") || `<tr><td colspan="3">Nenhum</td></tr>`}
        </table>

        <h2>Alertas do período</h2>
        <table><tr><th>Alerta</th></tr>
          ${alerts.map(a => `<tr><td>${a.texto.replace(/<[^>]+>/g, "")}</td></tr>`).join("") || `<tr><td>Tudo em dia</td></tr>`}
        </table>

        <p class="foot">Gerado automaticamente pelo BASE GG em ${new Date().toLocaleString("pt-BR")}</p>
        <button onclick="window.print()" style="margin-top:20px;padding:10px 20px;border-radius:8px;border:none;background:#39ffb0;font-weight:700;cursor:pointer">Imprimir / Salvar PDF</button>
      </body></html>`);
    win.document.close();
  }

  function calcFinanceiro() {
    const mesAtual = new Date().toISOString().slice(0, 7);
    const doMes = APP_DATA.transacoes.filter(t => (t.data || "").startsWith(mesAtual));
    const receitaMes = doMes.filter(t => t.tipo === "receita").reduce((s, t) => s + Number(t.valor || 0), 0);
    const despesaMes = doMes.filter(t => t.tipo === "despesa").reduce((s, t) => s + Number(t.valor || 0), 0);
    const saldoTotal = APP_DATA.transacoes.reduce((s, t) => s + (t.tipo === "receita" ? Number(t.valor || 0) : -Number(t.valor || 0)), 0);
    return { receitaMes, despesaMes, saldoTotal };
  }

  function renderKpis() {
    const el = document.getElementById("dashKpis");
    if (!el) return;
    const fin = calcFinanceiro();
    const contratosAtivos = APP_DATA.contratos.filter(c => c.statusContrato === "ativo").length;
    const tarefasAbertas = APP_DATA.tarefas.filter(t => t.coluna !== "done").length;

    el.innerHTML = `
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(57,255,176,0.12);color:var(--green)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div></div>
        <div class="kpi-value">${formatBRL(fin.receitaMes)}</div>
        <div class="kpi-label">Receita do mês</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(160,107,255,0.14);color:var(--purple)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
        </div></div>
        <div class="kpi-value">${formatBRL(fin.saldoTotal)}</div>
        <div class="kpi-label">Saldo acumulado</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(77,199,255,0.12);color:var(--blue)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/></svg>
        </div></div>
        <div class="kpi-value">${contratosAtivos}</div>
        <div class="kpi-label">Contratos ativos</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(255,184,77,0.12);color:var(--amber)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18"/></svg>
        </div></div>
        <div class="kpi-value">${tarefasAbertas}</div>
        <div class="kpi-label">Tarefas em aberto</div>
      </div>`;
  }

  function buildAlerts() {
    const alerts = [];

    // Contratos vencendo ou pendentes
    APP_DATA.contratos.forEach(c => {
      if (c.statusContrato === "pendente") {
        alerts.push({ tipo: "amber", texto: `<b>${escapeHtml(c.clienteNome)}</b> — contrato pendente de assinatura`, quando: "No Autentique" });
      }
      const dias = daysUntil(c.dataVencimento);
      if (dias !== null && dias <= 15 && c.statusContrato === "ativo") {
        alerts.push({ tipo: dias < 0 ? "red" : "amber", texto: `<b>${escapeHtml(c.clienteNome)}</b> — contrato ${dias < 0 ? "venceu" : `vence em ${dias} dia(s)`}`, quando: formatDate(c.dataVencimento) });
      }
    });

    // Domínios vencendo (respeita a antecedência configurada em cada domínio)
    APP_DATA.dominios.forEach(d => {
      const dias = daysUntil(d.dataVencimento);
      const limite = Number(d.lembreteAntecedenciaDias) || 7;
      if (dias !== null && dias <= limite) {
        alerts.push({ tipo: dias < 0 ? "red" : "amber", texto: `Domínio <b>${escapeHtml(d.dominio)}</b> ${dias < 0 ? "venceu" : `vence em ${dias} dia(s)`}`, quando: formatDate(d.dataVencimento) });
      }
    });

    // Transações pendentes
    const pendentes = APP_DATA.transacoes.filter(t => t.status === "pendente");
    if (pendentes.length) {
      alerts.push({ tipo: "blue", texto: `<b>${pendentes.length}</b> lançamento(s) financeiro(s) pendente(s)`, quando: "Financeiro" });
    }

    // Cobranças atrasadas (merge do antigo CRM de cobranças)
    const cobrancasAtrasadas = (APP_DATA.cobrancas || []).filter(c => {
      const dias = daysUntil(c.vencimento);
      return c.status !== "Pago" && dias !== null && dias < 0;
    });
    if (cobrancasAtrasadas.length) {
      const total = cobrancasAtrasadas.reduce((s, c) => s + Number(c.valor || 0), 0);
      alerts.push({ tipo: "red", texto: `<b>${cobrancasAtrasadas.length}</b> cobrança(s) atrasada(s) — ${formatBRL(total)}`, quando: "Cobranças" });
    }

    // Chamados em aberto
    const chamadosAbertos = (APP_DATA.chamados || []).filter(c => c.status === "Aberto");
    if (chamadosAbertos.length) {
      alerts.push({ tipo: "amber", texto: `<b>${chamadosAbertos.length}</b> chamado(s) aguardando atendimento`, quando: "Chamados" });
    }

    return alerts;
  }

  function updateBell(alerts) {
    const badge = document.getElementById("notifCount");
    if (!badge) return;
    if (alerts.length > 0) {
      badge.textContent = alerts.length > 9 ? "9+" : alerts.length;
      badge.style.display = "flex";
    } else {
      badge.style.display = "none";
    }
  }

  function renderAlerts() {
    const alerts = buildAlerts();
    updateBell(alerts);
    const container = document.getElementById("dashAlerts");
    if (!container) return;
    if (!alerts.length) {
      container.innerHTML = `<div class="empty-state" style="padding:20px">Tudo em dia por aqui 🎉</div>`;
      return;
    }
    const colorMap = {
      red: { bg: "rgba(255,93,122,0.12)", color: "var(--red)" },
      amber: { bg: "rgba(255,184,77,0.12)", color: "var(--amber)" },
      blue: { bg: "rgba(77,199,255,0.12)", color: "var(--blue)" },
    };
    container.innerHTML = alerts.map(a => {
      const c = colorMap[a.tipo] || colorMap.blue;
      return `
      <div class="alert-item">
        <div class="alert-ic" style="background:${c.bg};color:${c.color}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 9v4M12 17h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/></svg>
        </div>
        <div>
          <div class="alert-text">${a.texto}</div>
          <div class="alert-when">${a.quando}</div>
        </div>
      </div>`;
    }).join("");
  }

  function renderCobrancasRecorrentesResumo() {
    const wrap = document.getElementById("dashCobrancasRecorrentes");
    if (!wrap) return;
    const recorrentes = (APP_DATA.cobrancas || []).filter(c => c.recorrente);
    if (!recorrentes.length) {
      wrap.innerHTML = `<div class="empty-state" style="padding:14px">Nenhuma cobrança recorrente cadastrada.</div>`;
      return;
    }
    const pagas = recorrentes.filter(c => c.status === "Pago").length;
    const atrasadas = recorrentes.filter(c => c.status !== "Pago" && daysUntil(c.vencimento) !== null && daysUntil(c.vencimento) < 0).length;
    const noPrazo = recorrentes.length - pagas - atrasadas;
    wrap.innerHTML = `
      <div style="display:flex;gap:16px;flex-wrap:wrap">
        <span class="badge badge-green">${pagas} paga(s)</span>
        <span class="badge badge-amber">${noPrazo} dentro do prazo</span>
        <span class="badge badge-red">${atrasadas} atrasada(s)</span>
      </div>`;
  }

  function renderInfraResumo() {
    const el = document.getElementById("dashInfraKpis");
    if (!el) return;
    const sistemasAtivos = APP_DATA.sistemas.filter(s => s.status === "ativo").length;
    const sistemasManutencao = APP_DATA.sistemas.filter(s => s.status === "manutencao").length;
    const dominiosVencendo = APP_DATA.dominios.filter(d => {
      const dias = daysUntil(d.dataVencimento);
      const limite = Number(d.lembreteAntecedenciaDias) || 7;
      return dias !== null && dias <= limite;
    }).length;
    const totalDominios = APP_DATA.dominios.length;
    el.innerHTML = `
      <div class="glass kpi-card"><div class="kpi-value">${sistemasAtivos}</div><div class="kpi-label">Sistemas ativos</div></div>
      <div class="glass kpi-card"><div class="kpi-value">${sistemasManutencao}</div><div class="kpi-label">Em manutenção</div></div>
      <div class="glass kpi-card"><div class="kpi-value">${totalDominios}</div><div class="kpi-label">Domínios cadastrados</div></div>
      <div class="glass kpi-card"><div class="kpi-value">${dominiosVencendo}</div><div class="kpi-label">Domínios vencendo</div></div>`;
  }

  function renderContratosRecentes() {
    const table = document.getElementById("dashContratosTable");
    if (!table) return;
    const rows = [...APP_DATA.contratos]
      .sort((a, b) => (b.dataInicio || "").localeCompare(a.dataInicio || ""))
      .slice(0, 5);
    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Serviço</th><th>Valor</th><th>Status</th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="4"><div class="empty-state">Nenhum contrato ainda.</div></td></tr>`;
      return;
    }
    const statusMap = {
      ativo: '<span class="badge badge-green">Ativo</span>',
      pendente: '<span class="badge badge-amber">Pendente</span>',
      encerrado: '<span class="badge badge-gray">Encerrado</span>',
    };
    table.querySelector("tbody").innerHTML = rows.map(c => `
      <tr>
        <td style="font-weight:700">${escapeHtml(c.clienteNome)}</td>
        <td>${escapeHtml(c.tipoServico || "—")}</td>
        <td>${formatBRL(c.valor)}</td>
        <td>${statusMap[c.statusContrato] || ""}</td>
      </tr>`).join("");
  }

  function renderRentabilidadeDash() {
    const table = document.getElementById("dashRentabilidadeTable");
    if (!table || !window.FinanceiroModule) return;
    const mes = new Date().toISOString().slice(0, 7);
    const nomes = new Set();
    (APP_DATA.clientes || []).forEach(c => c.nome && nomes.add(c.nome));
    (APP_DATA.transacoes || []).forEach(t => t.clienteNome && nomes.add(t.clienteNome));
    (APP_DATA.horas || []).forEach(h => h.clienteNome && nomes.add(h.clienteNome));
    
    const linhas = Array.from(nomes).map(nome => {
      const transDoMes = (APP_DATA.transacoes || []).filter(t => mesmoCliente(t.clienteNome, nome) && (t.data || "").startsWith(mes));
      const horasDoMes = (APP_DATA.horas || []).filter(h => mesmoCliente(h.clienteNome, nome) && (h.data || "").startsWith(mes));
      const receita = transDoMes.filter(t => t.tipo === "receita").reduce((s, t) => s + Number(t.valor || 0), 0);
      const despesa = transDoMes.filter(t => t.tipo === "despesa").reduce((s, t) => s + Number(t.valor || 0), 0);
      const custoHoras = horasDoMes.reduce((s, h) => s + Number(h.horas || 0) * Number(h.valorHora || 0), 0);
      const margem = receita - despesa - custoHoras;
      return { nome, receita, margem, pct: receita > 0 ? (margem / receita) * 100 : 0 };
    }).filter(l => l.receita > 0).sort((a, b) => b.margem - a.margem).slice(0, 5);

    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Receita</th><th>Margem</th><th>%</th></tr>`;
    if (!linhas.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="4"><div class="empty-state">Sem dados</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = linhas.map(l => `
      <tr>
        <td style="font-weight:700;font-size:12px">${escapeHtml(l.nome)}</td>
        <td>${formatBRL(l.receita)}</td>
        <td style="color:${l.margem >= 0 ? 'var(--green)' : 'var(--red)'};font-weight:700">${formatBRL(l.margem)}</td>
        <td style="color:${l.margem >= 0 ? 'var(--green)' : 'var(--red)'};font-weight:700;font-size:12px">${l.pct.toFixed(0)}%</td>
      </tr>`).join("");
  }

  function renderHorasDash() {
    const list = document.getElementById("dashHorasList");
    if (!list) return;
    const ultimas = (APP_DATA.horas || []).slice(0, 5);
    if (!ultimas.length) {
      list.innerHTML = `<div class="empty-state">Nenhuma hora lançada</div>`;
      return;
    }
    list.innerHTML = ultimas.map(h => `
      <div class="alert-item" style="padding:10px;margin-bottom:6px">
        <div style="flex:1">
          <div style="font-size:12px;font-weight:700">${escapeHtml(h.clienteNome || "—")} · ${h.horas}h</div>
          <div style="font-size:11px;color:var(--text-2)">${formatDate(h.data)} · ${escapeHtml(h.descricao || "—")}</div>
        </div>
        <div style="font-weight:700;color:var(--green)">${formatBRL(Number(h.horas) * Number(h.valorHora))}</div>
      </div>
    `).join("");
  }

  function renderMilestonesDash() {
    const list = document.getElementById("dashMilestonesList");
    if (!list) return;
    const emAndamento = (APP_DATA.milestones || []).filter(m => (m.faseAtual || 0) < (m.fases || []).length);
    if (!emAndamento.length) {
      list.innerHTML = `<div class="empty-state">Nenhum projeto em progresso</div>`;
      return;
    }
    list.innerHTML = emAndamento.slice(0, 3).map(m => {
      const pct = ((m.faseAtual || 0) / (m.fases?.length || 1)) * 100;
      return `
      <div style="padding:10px;margin-bottom:8px;border-radius:8px;background:rgba(255,255,255,0.03)">
        <div style="display:flex;justify-content:space-between;margin-bottom:6px">
          <div style="font-weight:700;font-size:12px">${escapeHtml(m.sistemaNome)}</div>
          <div style="font-size:11px;color:var(--text-2)">${pct.toFixed(0)}%</div>
        </div>
        <div class="rent-bar" style="height:4px"><div class="rent-bar-fill" style="width:${pct}%;background:var(--green)"></div></div>
      </div>
      `;
    }).join("");
  }

  function renderGithubDash() {
    const list = document.getElementById("dashGithubStatus");
    if (!list || !APP_DATA.github_config) {
      list.innerHTML = `<div class="empty-state">GitHub não configurado</div>`;
      return;
    }
    list.innerHTML = `<div style="text-align:center;padding:20px;color:var(--text-2)">Carregando GitHub...</div>`;
    GitHubModule.renderGithubStatus?.();
  }

  function render() {
    const root = document.getElementById("dashWidgetsRoot");
    if (!root) return;

    // Usa config do usuário se existir, senão padrão
    let widgetsConfig = APP_DATA.dashboard_config?.widgets || [];
    if (!widgetsConfig.length) {
      widgetsConfig = [
        { id: "meta" }, { id: "kpis" }, { id: "financeiro" },
        { id: "alertas" }, { id: "cobrancasRecorrentes" }, { id: "rentabilidade" },
        { id: "horas" }, { id: "milestones" }, { id: "github" },
        { id: "contratos" }, { id: "infra" },
      ];
    }

    const visiveis = widgetsConfig.filter(w => WIDGETS[w.id]);
    if (!visiveis.length) {
      root.innerHTML = `<div class="empty-state">Nenhum widget selecionado.</div>`;
      return;
    }

    root.innerHTML = `<div class="dashboard-grid">${visiveis.map(w => `<div class="dash-widget-slot${WIDGETS[w.id].full ? " full" : ""}">${WIDGETS[w.id].html()}</div>`).join("")}</div>`;
    visiveis.forEach(w => {
      try {
        WIDGETS[w.id].postRender();
      } catch (e) {
        console.error(`Erro ao renderizar widget "${w.id}":`, e);
      }
    });
  }

  return { init, render };
})();
