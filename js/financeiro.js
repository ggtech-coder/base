// ============================================================
// BASE GG — Módulo Financeiro
// ============================================================

const FinanceiroModule = (() => {
  const chartInstances = {};
  const COLLECTION = "transacoes";
  const REC_COLLECTION = "recorrencias";
  const HORAS_COLLECTION = "horas";

  const CATEGORIAS_RECEITA = ["Projeto/Freelance", "Mensalidade Cliente", "Manutenção", "Outros"];
  const CATEGORIAS_DESPESA = ["Ferramentas/SaaS", "Hospedagem/Domínio", "Marketing", "Impostos", "Equipamento", "Outros"];
  const USO_INTERNO = "Custo interno / geral";

  async function init() {
    APP_DATA.recorrencias = await fsGetAll(REC_COLLECTION);
    APP_DATA.transacoes = await fsGetAll(COLLECTION, "data", "desc");
    APP_DATA.horas = await fsGetAll(HORAS_COLLECTION, "data", "desc");
    await gerarLancamentosDoMes();
    render();
    renderRecorrencias();
    bindEvents();
  }

  // Lança automaticamente uma receita no Financeiro quando uma cobrança
  // (aba Cobranças) é marcada como Paga — evita ter que lançar duas vezes.
  // Chamado pelo CobrancasModule; não duplica se já existir um lançamento
  // vinculado a essa mesma cobrança.
  async function lancarReceitaDeCobranca(cobranca) {
    const jaLancado = APP_DATA.transacoes.some(t => t.cobrancaId === cobranca.id);
    if (jaLancado) return;
    await fsAdd(COLLECTION, {
      tipo: "receita",
      categoria: cobranca.recorrente ? "Mensalidade Cliente" : "Projeto/Freelance",
      descricao: `${cobranca.descricao || "Cobrança"} — ${cobranca.clienteNome || ""}`.trim(),
      valor: Number(cobranca.valor || 0),
      data: cobranca.dataPagamento || todayISO(),
      status: "pago",
      cobrancaId: cobranca.id,
      clienteNome: cobranca.clienteNome || "",
    });
    APP_DATA.transacoes = await fsGetAll(COLLECTION, "data", "desc");
    render();
  }

  // Status calculado de uma cobrança recorrente (Financeiro só lê, quem manda
  // nos dados é o CobrancasModule — isso mantém as duas telas amarradas).
  function statusCobranca(c) {
    if (c.status === "Pago") return { label: "Pago", cls: "badge-green" };
    const dias = daysUntil(c.vencimento);
    if (dias !== null && dias < 0) return { label: "Atrasado", cls: "badge-red" };
    return { label: "Dentro do prazo", cls: "badge-amber" };
  }

  // Mostra, dentro do Financeiro, todo contrato/cobrança de recorrência
  // (mensalidade) vindo da aba Cobranças — já classificado como pago,
  // atrasado ou dentro do prazo, sem precisar abrir a outra tela.
  function renderCobrancasRecorrentes() {
    const wrap = document.getElementById("finCobrancasRecorrentes");
    if (!wrap) return;
    const recorrentes = (APP_DATA.cobrancas || []).filter(c => c.recorrente);
    if (!recorrentes.length) {
      wrap.innerHTML = `<div class="empty-state">Nenhuma cobrança recorrente lançada ainda — cadastre em "Cobranças".</div>`;
      return;
    }
    wrap.innerHTML = `
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>Cliente</th><th>Descrição</th><th>Valor</th><th>Vencimento</th><th>Situação</th></tr></thead>
        <tbody>
          ${recorrentes.map(c => {
            const st = statusCobranca(c);
            return `<tr>
              <td style="font-weight:700">${escapeHtml(c.clienteNome)}</td>
              <td>${escapeHtml(c.descricao)}</td>
              <td>${formatBRL(c.valor)}</td>
              <td>${formatDate(c.vencimento)}</td>
              <td><span class="badge ${st.cls}">${st.label}</span></td>
            </tr>`;
          }).join("")}
        </tbody>
      </table></div>`;
  }

  async function gerarLancamentosDoMes() {
    const mesAtual = new Date().toISOString().slice(0, 7);
    const ativas = APP_DATA.recorrencias.filter(r => r.ativo !== false);
    let criouAlgum = false;
    for (const r of ativas) {
      const jaExiste = APP_DATA.transacoes.some(t => t.recorrenciaId === r.id && (t.data || "").startsWith(mesAtual));
      if (jaExiste) continue;
      const dia = String(r.diaMes || 1).padStart(2, "0");
      try {
        await fsAdd(COLLECTION, {
          tipo: r.tipo, categoria: r.categoria, descricao: r.descricao, valor: Number(r.valor || 0),
          data: `${mesAtual}-${dia}`, status: "pendente", recorrenciaId: r.id,
        });
        criouAlgum = true;
      } catch (err) {
        console.error("Erro ao gerar lançamento recorrente:", err);
      }
    }
    if (criouAlgum) {
      APP_DATA.transacoes = await fsGetAll(COLLECTION, "data", "desc");
      showToast("Lançamentos recorrentes deste mês gerados automaticamente.");
    }
  }

  function bindEvents() {
    document.getElementById("btnNovaTransacao").addEventListener("click", () => openForm());
    document.getElementById("finSearch").addEventListener("input", render);
    document.getElementById("finFilterTipo").addEventListener("change", render);
    const selMes = document.getElementById("finFilterMes");
    if (selMes) selMes.addEventListener("change", render);
    document.getElementById("btnExportarCsv").addEventListener("click", exportCsv);
    document.getElementById("btnNovaRecorrencia").addEventListener("click", () => openRecForm());
    const btnNovaHora = document.getElementById("btnNovaHora");
    if (btnNovaHora) btnNovaHora.addEventListener("click", () => openHoraForm());
    const btnExportarRent = document.getElementById("btnExportarRentabilidadeCsv");
    if (btnExportarRent) btnExportarRent.addEventListener("click", exportRentabilidadeCsv);
  }

  function renderRecorrencias() {
    const table = document.getElementById("recTable");
    if (!table) return;
    table.querySelector("thead").innerHTML = `<tr><th>Descrição</th><th>Categoria</th><th>Tipo</th><th>Dia</th><th>Valor</th><th>Status</th><th></th></tr>`;
    if (!APP_DATA.recorrencias.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="7"><div class="empty-state">Nenhuma recorrência cadastrada.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = APP_DATA.recorrencias.map(r => `
      <tr>
        <td style="font-weight:700">${escapeHtml(r.descricao)}</td>
        <td>${escapeHtml(r.categoria || "—")}</td>
        <td>${r.tipo === "receita" ? '<span class="badge badge-green">Receita</span>' : '<span class="badge badge-red">Despesa</span>'}</td>
        <td>Dia ${r.diaMes || 1}</td>
        <td>${formatBRL(r.valor)}</td>
        <td>${r.ativo === false ? '<span class="badge badge-gray">Inativa</span>' : '<span class="badge badge-green">Ativa</span>'}</td>
        <td class="row-actions">
          <button class="icon-btn" onclick="FinanceiroModule.toggleRecorrencia('${r.id}')" title="${r.ativo === false ? "Ativar" : "Pausar"}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${r.ativo === false ? '<polygon points="5 3 19 12 5 21 5 3"/>' : '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'}</svg>
          </button>
          <button class="icon-btn" onclick="FinanceiroModule.editRecorrencia('${r.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="FinanceiroModule.removeRecorrencia('${r.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function openRecForm(existing = null) {
    const isEdit = !!existing;
    const r = existing || { tipo: "despesa", diaMes: 5, ativo: true };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar recorrência" : "Nova recorrência"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="recForm">
        <div class="field">
          <label class="field-label">Descrição</label>
          <input class="input" id="recDescricao" value="${escapeHtml(r.descricao || "")}" placeholder="Ex: Hospedagem GitHub Pages" required>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Tipo</label>
            <select class="input" id="recTipo">
              <option value="receita" ${r.tipo === "receita" ? "selected" : ""}>Receita</option>
              <option value="despesa" ${r.tipo === "despesa" ? "selected" : ""}>Despesa</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">Categoria</label>
            <select class="input" id="recCategoria"></select>
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Valor (R$)</label>
            <input class="input" id="recValor" type="number" step="0.01" min="0" value="${r.valor || ""}" required>
          </div>
          <div class="field">
            <label class="field-label">Dia do mês (1-28)</label>
            <input class="input" id="recDia" type="number" min="1" max="28" value="${r.diaMes || 5}">
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Criar recorrência"}</button>
        </div>
      </form>
    `);

    const catSelect = document.getElementById("recCategoria");
    const fillCategorias = () => {
      const tipo = document.getElementById("recTipo").value;
      const cats = tipo === "receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;
      catSelect.innerHTML = cats.map(c => `<option value="${c}" ${r.categoria === c ? "selected" : ""}>${c}</option>`).join("");
    };
    fillCategorias();
    document.getElementById("recTipo").addEventListener("change", fillCategorias);

    document.getElementById("recForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        descricao: document.getElementById("recDescricao").value.trim(),
        tipo: document.getElementById("recTipo").value,
        categoria: document.getElementById("recCategoria").value,
        valor: parseFloat(document.getElementById("recValor").value) || 0,
        diaMes: parseInt(document.getElementById("recDia").value) || 1,
        ativo: r.ativo !== false,
      };
      try {
        if (isEdit) {
          await fsUpdate(REC_COLLECTION, existing.id, payload);
          showToast("Recorrência atualizada!");
        } else {
          await fsAdd(REC_COLLECTION, payload);
          showToast("Recorrência criada!");
        }
        closeModal();
        APP_DATA.recorrencias = await fsGetAll(REC_COLLECTION);
        renderRecorrencias();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar recorrência.", "error");
      }
    });
  }

  function editRecorrencia(id) {
    const r = APP_DATA.recorrencias.find(x => x.id === id);
    if (r) openRecForm(r);
  }

  async function toggleRecorrencia(id) {
    const r = APP_DATA.recorrencias.find(x => x.id === id);
    if (!r) return;
    const novoAtivo = r.ativo === false;
    await fsUpdate(REC_COLLECTION, id, { ativo: novoAtivo });
    r.ativo = novoAtivo;
    renderRecorrencias();
    showToast(novoAtivo ? "Recorrência ativada." : "Recorrência pausada.");
  }

  async function removeRecorrencia(id) {
    if (!confirmDelete("Excluir esta recorrência? Os lançamentos já gerados não serão apagados.")) return;
    await fsDelete(REC_COLLECTION, id);
    APP_DATA.recorrencias = APP_DATA.recorrencias.filter(x => x.id !== id);
    renderRecorrencias();
    showToast("Recorrência excluída.");
  }

  function exportCsv() {
    const rows = getFiltered();
    const header = ["Data", "Tipo", "Categoria", "Descrição", "Cliente/Projeto", "Status", "Valor"];
    const linhas = rows.map(t => [
      t.data || "", t.tipo || "", t.categoria || "", t.descricao || "", t.clienteNome || "",
      t.status || "", String(t.valor || 0).replace(".", ","),
    ]);
    exportarCsv("base-gg-financeiro", header, linhas);
  }

  // Mês selecionado no filtro de histórico ("" = mês atual)
  function mesSelecionado() {
    return document.getElementById("finFilterMes")?.value || todayISO().slice(0, 7);
  }

  function popularSeletorMeses() {
    const sel = document.getElementById("finFilterMes");
    if (!sel) return;
    const mesesComDados = new Set([
      ...APP_DATA.transacoes.map(t => (t.data || "").slice(0, 7)),
      ...(APP_DATA.horas || []).map(h => (h.data || "").slice(0, 7)),
    ].filter(Boolean));
    const mesAtual = todayISO().slice(0, 7);
    mesesComDados.add(mesAtual);
    const meses = Array.from(mesesComDados).sort().reverse();
    const valorAtual = sel.value || mesAtual;
    sel.innerHTML = meses.map(m => {
      const [y, mm] = m.split("-");
      const label = new Date(`${m}-01T00:00:00`).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
      return `<option value="${m}" ${m === valorAtual ? "selected" : ""}>${label.charAt(0).toUpperCase() + label.slice(1)}</option>`;
    }).join("");
  }

  function getFiltered() {
    const q = (document.getElementById("finSearch")?.value || "").toLowerCase();
    const tipo = document.getElementById("finFilterTipo")?.value || "";
    const mes = mesSelecionado();
    return APP_DATA.transacoes.filter(t => {
      const matchQ = !q || (t.descricao || "").toLowerCase().includes(q) || (t.categoria || "").toLowerCase().includes(q);
      const matchTipo = !tipo || t.tipo === tipo;
      const matchMes = !mes || (t.data || "").startsWith(mes);
      return matchQ && matchTipo && matchMes;
    });
  }

  function calcKpis() {
    const mes = mesSelecionado();
    const doMes = APP_DATA.transacoes.filter(t => (t.data || "").startsWith(mes));
    const receitaMes = doMes.filter(t => t.tipo === "receita").reduce((s, t) => s + Number(t.valor || 0), 0);
    const despesaMes = doMes.filter(t => t.tipo === "despesa").reduce((s, t) => s + Number(t.valor || 0), 0);
    const saldoTotal = APP_DATA.transacoes.reduce((s, t) => s + (t.tipo === "receita" ? Number(t.valor || 0) : -Number(t.valor || 0)), 0);
    const pendentes = doMes.filter(t => t.status === "pendente").length;
    return { receitaMes, despesaMes, saldoTotal, pendentes, lucroMes: receitaMes - despesaMes };
  }

  function renderKpis() {
    const k = calcKpis();
    const html = `
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(57,255,176,0.12);color:var(--green)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
        </div></div>
        <div class="kpi-value">${formatBRL(k.receitaMes)}</div>
        <div class="kpi-label">Receita do mês</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(255,93,122,0.12);color:var(--red)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M19 12l-7 7-7-7"/></svg>
        </div></div>
        <div class="kpi-value">${formatBRL(k.despesaMes)}</div>
        <div class="kpi-label">Despesas do mês</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(160,107,255,0.14);color:var(--purple)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12l4-4 4 4 6-6 4 4"/></svg>
        </div></div>
        <div class="kpi-value">${formatBRL(k.lucroMes)}</div>
        <div class="kpi-label">Resultado do mês</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-top"><div class="kpi-icon" style="background:rgba(77,199,255,0.12);color:var(--blue)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
        </div></div>
        <div class="kpi-value">${formatBRL(k.saldoTotal)}</div>
        <div class="kpi-label">Saldo acumulado</div>
      </div>`;
    document.getElementById("finKpis").innerHTML = html;
  }

  function last6MonthsData() {
    const labels = [];
    const receitas = [];
    const despesas = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = d.toISOString().slice(0, 7);
      labels.push(d.toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }));
      const doMes = APP_DATA.transacoes.filter(t => (t.data || "").startsWith(key));
      receitas.push(doMes.filter(t => t.tipo === "receita").reduce((s, t) => s + Number(t.valor || 0), 0));
      despesas.push(doMes.filter(t => t.tipo === "despesa").reduce((s, t) => s + Number(t.valor || 0), 0));
    }
    return { labels, receitas, despesas };
  }

  function renderChart(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    if (typeof Chart === "undefined") {
      console.warn("Chart.js não carregou — gráfico ignorado.");
      return;
    }
    const { labels, receitas, despesas } = last6MonthsData();
    if (chartInstances[canvasId]) { chartInstances[canvasId].destroy(); }
    chartInstances[canvasId] = new Chart(canvas.getContext("2d"), {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Receitas", data: receitas, backgroundColor: "#39ffb0", borderRadius: 6, maxBarThickness: 28 },
          { label: "Despesas", data: despesas, backgroundColor: "#ff5d7a", borderRadius: 6, maxBarThickness: 28 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: "#a9b2c3" } } },
        scales: {
          x: { ticks: { color: "#a9b2c3" }, grid: { display: false } },
          y: { ticks: { color: "#a9b2c3" }, grid: { color: "rgba(255,255,255,0.05)" } },
        },
      },
    });
  }

  function renderTable() {
    const table = document.getElementById("finTable");
    const rows = getFiltered();
    table.querySelector("thead").innerHTML = `<tr><th>Descrição</th><th>Categoria</th><th>Cliente/Projeto</th><th>Data</th><th>Tipo</th><th>Status</th><th>Valor</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="8"><div class="empty-state">Nenhum lançamento encontrado.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(t => `
      <tr>
        <td>${escapeHtml(t.descricao)}</td>
        <td>${escapeHtml(t.categoria || "—")}</td>
        <td>${t.clienteNome ? escapeHtml(t.clienteNome) : '<span style="color:var(--text-2)">—</span>'}</td>
        <td>${formatDate(t.data)}</td>
        <td>${t.tipo === "receita" ? '<span class="badge badge-green">Receita</span>' : '<span class="badge badge-red">Despesa</span>'}</td>
        <td>${t.status === "pendente" ? '<span class="badge badge-amber">Pendente</span>' : '<span class="badge badge-gray">Pago</span>'}</td>
        <td style="font-weight:700">${formatBRL(t.valor)}</td>
        <td class="row-actions">
          <button class="icon-btn" onclick="FinanceiroModule.edit('${t.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="FinanceiroModule.remove('${t.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function render() {
    popularSeletorMeses();
    renderKpis();
    renderChart("chartFinanceiroFull");
    renderTable();
    renderCobrancasRecorrentes();
    renderRentabilidade();
    renderHoras();
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const t = existing || { tipo: "receita", data: todayISO(), status: "pago" };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar lançamento" : "Novo lançamento"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="finForm">
        <div class="two-col">
          <div class="field">
            <label class="field-label">Tipo</label>
            <select class="input" id="fTipo">
              <option value="receita" ${t.tipo === "receita" ? "selected" : ""}>Receita</option>
              <option value="despesa" ${t.tipo === "despesa" ? "selected" : ""}>Despesa</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">Status</label>
            <select class="input" id="fStatus">
              <option value="pago" ${t.status === "pago" ? "selected" : ""}>Pago</option>
              <option value="pendente" ${t.status === "pendente" ? "selected" : ""}>Pendente</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Descrição</label>
          <input class="input" id="fDescricao" value="${escapeHtml(t.descricao || "")}" placeholder="Ex: Projeto site clínica X" required>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Categoria</label>
            <select class="input" id="fCategoria"></select>
          </div>
          <div class="field">
            <label class="field-label">Valor (R$)</label>
            <input class="input" id="fValor" type="number" step="0.01" min="0" value="${t.valor || ""}" required>
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Data</label>
            <input class="input" id="fData" type="date" value="${t.data || todayISO()}" required>
          </div>
          <div class="field">
            <label class="field-label">Cliente/Projeto</label>
            ${clienteSelectHtml("fCliente", t.clienteNome, { permitirUsoInterno: true, rotuloUsoInterno: USO_INTERNO, placeholder: "— Nenhum (não entra na rentabilidade) —" })}
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Adicionar"}</button>
        </div>
      </form>
    `);

    const catSelect = document.getElementById("fCategoria");
    const fillCategorias = () => {
      const tipo = document.getElementById("fTipo").value;
      const cats = tipo === "receita" ? CATEGORIAS_RECEITA : CATEGORIAS_DESPESA;
      catSelect.innerHTML = cats.map(c => `<option value="${c}" ${t.categoria === c ? "selected" : ""}>${c}</option>`).join("");
    };
    fillCategorias();
    document.getElementById("fTipo").addEventListener("change", fillCategorias);

    document.getElementById("finForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        tipo: document.getElementById("fTipo").value,
        status: document.getElementById("fStatus").value,
        descricao: document.getElementById("fDescricao").value.trim(),
        categoria: document.getElementById("fCategoria").value,
        valor: parseFloat(document.getElementById("fValor").value) || 0,
        data: document.getElementById("fData").value,
        clienteNome: document.getElementById("fCliente").value,
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Lançamento atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Lançamento adicionado!");
        }
        closeModal();
        APP_DATA.transacoes = await fsGetAll(COLLECTION, "data", "desc");
        render();
        if (window.DashboardModule) DashboardModule.render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar lançamento.", "error");
      }
    });
  }

  function edit(id) {
    const t = APP_DATA.transacoes.find(x => x.id === id);
    if (t) openForm(t);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.transacoes = APP_DATA.transacoes.filter(x => x.id !== id);
    render();
    if (window.DashboardModule) DashboardModule.render();
    showToast("Lançamento excluído.");
  }

  // ============================================================
  // Rentabilidade por cliente/projeto
  // ============================================================
  // Cruza: receitas/despesas do Financeiro vinculadas a um cliente (campo
  // clienteNome) + horas lançadas na aba abaixo (horas x valor/hora = custo).
  // Tudo filtrado pelo mesmo seletor de mês já usado no resto do Financeiro.

  function horaCusto(h) {
    return Number(h.horas || 0) * Number(h.valorHora || 0);
  }

  function calcRentabilidadePorCliente() {
    const mes = mesSelecionado();
    const nomes = new Set();
    (APP_DATA.clientes || []).forEach(c => c.nome && nomes.add(c.nome));
    (APP_DATA.transacoes || []).forEach(t => t.clienteNome && nomes.add(t.clienteNome));
    (APP_DATA.horas || []).forEach(h => h.clienteNome && nomes.add(h.clienteNome));

    const linhas = Array.from(nomes).map(nome => {
      const transDoMes = (APP_DATA.transacoes || []).filter(t => mesmoCliente(t.clienteNome, nome) && (!mes || (t.data || "").startsWith(mes)));
      const horasDoMes = (APP_DATA.horas || []).filter(h => mesmoCliente(h.clienteNome, nome) && (!mes || (h.data || "").startsWith(mes)));

      const receita = transDoMes.filter(t => t.tipo === "receita").reduce((s, t) => s + Number(t.valor || 0), 0);
      const despesaDireta = transDoMes.filter(t => t.tipo === "despesa").reduce((s, t) => s + Number(t.valor || 0), 0);
      const totalHoras = horasDoMes.reduce((s, h) => s + Number(h.horas || 0), 0);
      const custoHoras = horasDoMes.reduce((s, h) => s + horaCusto(h), 0);
      const custoTotal = despesaDireta + custoHoras;
      const margem = receita - custoTotal;
      const margemPct = receita > 0 ? (margem / receita) * 100 : (custoTotal > 0 ? -100 : 0);

      return { nome, receita, despesaDireta, totalHoras, custoHoras, custoTotal, margem, margemPct };
    }).filter(l => l.receita > 0 || l.despesaDireta > 0 || l.totalHoras > 0);

    linhas.sort((a, b) => b.margem - a.margem);
    return linhas;
  }

  function renderRentabilidade() {
    const table = document.getElementById("finRentTable");
    if (!table) return;
    const linhas = calcRentabilidadePorCliente();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente/Projeto</th><th>Receita</th><th>Despesas diretas</th><th>Horas</th><th>Custo das horas</th><th>Margem</th><th>Margem</th></tr>`;
    if (!linhas.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="7"><div class="empty-state">Sem receitas, despesas ou horas vinculadas a clientes neste mês. Vincule um cliente ao lançar receitas/despesas ou lance horas trabalhadas abaixo.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = linhas.map(l => {
      const positivo = l.margem >= 0;
      const pctBar = Math.max(0, Math.min(100, Math.abs(l.margemPct)));
      return `
      <tr>
        <td style="font-weight:700">${escapeHtml(l.nome)}</td>
        <td style="color:var(--green)">${formatBRL(l.receita)}</td>
        <td style="color:var(--red)">${formatBRL(l.despesaDireta)}</td>
        <td>${l.totalHoras.toLocaleString("pt-BR")}h</td>
        <td style="color:var(--red)">${formatBRL(l.custoHoras)}</td>
        <td style="font-weight:700;color:${positivo ? "var(--green)" : "var(--red)"}">${formatBRL(l.margem)}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px;min-width:120px">
            <div class="rent-bar"><div class="rent-bar-fill" style="width:${pctBar}%;background:${positivo ? "var(--green)" : "var(--red)"}"></div></div>
            <span style="font-size:12px;font-weight:700;color:${positivo ? "var(--green)" : "var(--red)"};white-space:nowrap">${l.margemPct.toFixed(0)}%</span>
          </div>
        </td>
      </tr>`;
    }).join("");
  }

  function exportRentabilidadeCsv() {
    const linhas = calcRentabilidadePorCliente();
    const header = ["Cliente/Projeto", "Receita", "Despesas diretas", "Horas", "Custo das horas", "Margem", "Margem %"];
    const rows = linhas.map(l => [
      l.nome, String(l.receita).replace(".", ","), String(l.despesaDireta).replace(".", ","),
      String(l.totalHoras).replace(".", ","), String(l.custoHoras).replace(".", ","),
      String(l.margem).replace(".", ","), l.margemPct.toFixed(1).replace(".", ","),
    ]);
    exportarCsv("base-gg-rentabilidade", header, rows);
  }

  // ---------- Horas trabalhadas (custo por cliente/projeto) ----------

  function getFilteredHoras() {
    const mes = mesSelecionado();
    return (APP_DATA.horas || [])
      .filter(h => !mes || (h.data || "").startsWith(mes))
      .sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  }

  function renderHoras() {
    const table = document.getElementById("horasTable");
    if (!table) return;
    const rows = getFilteredHoras();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente/Projeto</th><th>Descrição</th><th>Data</th><th>Horas</th><th>Valor/hora</th><th>Custo</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="7"><div class="empty-state">Nenhuma hora lançada neste mês.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(h => `
      <tr>
        <td style="font-weight:700">${escapeHtml(h.clienteNome || "—")}</td>
        <td>${escapeHtml(h.descricao || "—")}</td>
        <td>${formatDate(h.data)}</td>
        <td>${Number(h.horas || 0).toLocaleString("pt-BR")}h</td>
        <td>${formatBRL(h.valorHora)}</td>
        <td style="font-weight:700">${formatBRL(horaCusto(h))}</td>
        <td class="row-actions">
          <button class="icon-btn" onclick="FinanceiroModule.editHora('${h.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="FinanceiroModule.removeHora('${h.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function openHoraForm(existing = null) {
    const isEdit = !!existing;
    const h = existing || { data: todayISO(), horas: "", valorHora: "" };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar horas" : "Lançar horas trabalhadas"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="horaForm">
        <div class="field">
          <label class="field-label">Cliente/Projeto</label>
          ${clienteSelectHtml("hCliente", h.clienteNome, { permitirUsoInterno: true, rotuloUsoInterno: USO_INTERNO, placeholder: "— Selecionar cliente —" })}
        </div>
        <div class="field">
          <label class="field-label">Descrição (opcional)</label>
          <input class="input" id="hDescricao" value="${escapeHtml(h.descricao || "")}" placeholder="Ex: Ajustes no site, suporte, reunião...">
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Data</label>
            <input class="input" id="hData" type="date" value="${h.data || todayISO()}" required>
          </div>
          <div class="field">
            <label class="field-label">Horas</label>
            <input class="input" id="hHoras" type="number" step="0.25" min="0" value="${h.horas || ""}" placeholder="Ex: 2.5" required>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Valor/hora (R$) — quanto custa essa hora pra GG Tech</label>
          <input class="input" id="hValorHora" type="number" step="0.01" min="0" value="${h.valorHora || ""}" placeholder="Ex: 60" required>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Lançar horas"}</button>
        </div>
      </form>
    `);

    document.getElementById("horaForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        clienteNome: document.getElementById("hCliente").value,
        descricao: document.getElementById("hDescricao").value.trim(),
        data: document.getElementById("hData").value,
        horas: parseFloat(document.getElementById("hHoras").value) || 0,
        valorHora: parseFloat(document.getElementById("hValorHora").value) || 0,
      };
      if (!payload.clienteNome) {
        showToast("Selecione o cliente/projeto.", "error");
        return;
      }
      try {
        if (isEdit) {
          await fsUpdate(HORAS_COLLECTION, existing.id, payload);
          showToast("Horas atualizadas!");
        } else {
          await fsAdd(HORAS_COLLECTION, payload);
          showToast("Horas lançadas!");
        }
        closeModal();
        APP_DATA.horas = await fsGetAll(HORAS_COLLECTION, "data", "desc");
        renderHoras();
        renderRentabilidade();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar horas.", "error");
      }
    });
  }

  function editHora(id) {
    const h = (APP_DATA.horas || []).find(x => x.id === id);
    if (h) openHoraForm(h);
  }

  async function removeHora(id) {
    if (!confirmDelete()) return;
    await fsDelete(HORAS_COLLECTION, id);
    APP_DATA.horas = (APP_DATA.horas || []).filter(x => x.id !== id);
    renderHoras();
    renderRentabilidade();
    showToast("Lançamento de horas excluído.");
  }

  return {
    init, render, edit, remove, openForm, renderChart, editRecorrencia, toggleRecorrencia, removeRecorrencia,
    lancarReceitaDeCobranca, renderCobrancasRecorrentes, renderRentabilidade, renderHoras,
    openHoraForm, editHora, removeHora,
  };
})();
