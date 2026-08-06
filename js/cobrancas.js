// ============================================================
// BASE GG — Módulo Cobranças (migrado do CRM antigo / crm-main)
// Parcelas e mensalidades por cliente, com recorrência automática
// (só o dia do vencimento é escolhido — a cobrança do mês é gerada
// sozinha, igual às recorrências do Financeiro), lembretes de
// WhatsApp configuráveis (1 dia antes / no dia / quando atrasar) e
// lançamento automático no Financeiro quando marcada como Paga.
// ============================================================

const CobrancasModule = (() => {
  const COLLECTION = "cobrancas";
  const STATUS = ["Pendente", "Pago", "Atrasado"];

  const LEMBRETE_OPCOES = [
    { key: "antesDia", label: "1 dia antes do vencimento" },
    { key: "noDia", label: "No dia do vencimento" },
    { key: "atraso", label: "Quando atrasar" },
  ];

  async function init() {
    APP_DATA.cobrancas = await fsGetAll(COLLECTION, "vencimento", "asc");
    await gerarCobrancasDoMes();
    render();
    bindEvents();
  }

  // Chave que identifica "a mesma cobrança recorrente" entre os meses
  // (mesmo cliente + mesma descrição). Usada só para achar a última
  // ocorrência e saber se já existe uma gerada pro mês atual.
  function chaveRecorrencia(c) {
    return `${normalizeNome(c.clienteNome)}|${(c.descricao || "").trim().toLowerCase()}`;
  }

  // Gera automaticamente a cobrança do mês atual para toda cobrança
  // recorrente cuja última ocorrência já é de um mês anterior — igual
  // ao que o Financeiro já faz com as recorrências. Roda sozinho toda
  // vez que o painel é aberto, sem precisar marcar nada como paga antes.
  async function gerarCobrancasDoMes() {
    const mesAtual = todayISO().slice(0, 7);
    const recorrentes = APP_DATA.cobrancas.filter(c => c.recorrente);
    const ultimaPorGrupo = {};
    recorrentes.forEach(c => {
      const k = chaveRecorrencia(c);
      if (!ultimaPorGrupo[k] || (c.vencimento || "") > (ultimaPorGrupo[k].vencimento || "")) ultimaPorGrupo[k] = c;
    });

    let criouAlguma = false;
    for (const k in ultimaPorGrupo) {
      const ultima = ultimaPorGrupo[k];
      const mesUltima = (ultima.vencimento || "").slice(0, 7);
      if (!mesUltima || mesUltima >= mesAtual) continue; // já existe cobrança deste mês (ou futura)

      const jaExisteNoMes = APP_DATA.cobrancas.some(c => chaveRecorrencia(c) === k && (c.vencimento || "").startsWith(mesAtual));
      if (jaExisteNoMes) continue;

      const dia = String(ultima.diaVencimento || parseInt((ultima.vencimento || "").slice(8, 10), 10) || 5).padStart(2, "0");
      const novoVencimento = `${mesAtual}-${dia}`;
      try {
        await fsAdd(COLLECTION, {
          clienteNome: ultima.clienteNome,
          descricao: ultima.descricao,
          valor: ultima.valor,
          vencimento: novoVencimento,
          status: "Pendente",
          dataPagamento: "",
          recorrente: true,
          diaVencimento: ultima.diaVencimento || parseInt(dia, 10),
          lembretes: ultima.lembretes || { antesDia: true, noDia: true, atraso: true },
        });
        criouAlguma = true;
      } catch (err) {
        console.error("Erro ao gerar cobrança recorrente do mês:", err);
      }
    }
    if (criouAlguma) {
      APP_DATA.cobrancas = await fsGetAll(COLLECTION, "vencimento", "asc");
      showToast("Cobrança(s) recorrente(s) deste mês geradas automaticamente.");
    }
  }

  function bindEvents() {
    document.getElementById("btnNovaCobranca").addEventListener("click", () => openForm());
    document.getElementById("cbSearch").addEventListener("input", render);
    document.getElementById("cbFilterStatus").addEventListener("change", render);
    document.getElementById("btnExportarCobrancasCsv").addEventListener("click", exportCsv);
  }

  function exportCsv() {
    const rows = getFiltered();
    const header = ["Cliente", "Descrição", "Valor", "Vencimento", "Status", "Recorrente", "Data pagamento"];
    const linhas = rows.map(c => [
      c.clienteNome || "", c.descricao || "", String(c.valor || 0).replace(".", ","),
      formatDate(c.vencimento), c.status || "", c.recorrente ? `Sim (dia ${c.diaVencimento || ""})` : "Não",
      c.dataPagamento ? formatDate(c.dataPagamento) : "",
    ]);
    exportarCsv("base-gg-cobrancas", header, linhas);
  }

  function statusBadge(status, vencimento) {
    const dias = daysUntil(vencimento);
    const atrasada = status !== "Pago" && dias !== null && dias < 0;
    if (atrasada) return '<span class="badge badge-red">Atrasada</span>';
    const map = {
      Pendente: '<span class="badge badge-amber">Pendente</span>',
      Pago: '<span class="badge badge-green">Pago</span>',
      Atrasado: '<span class="badge badge-red">Atrasado</span>',
    };
    return map[status] || map.Pendente;
  }

  function getFiltered() {
    const q = (document.getElementById("cbSearch")?.value || "").toLowerCase();
    const status = document.getElementById("cbFilterStatus")?.value || "";
    return APP_DATA.cobrancas.filter(c => {
      const matchQ = !q || (c.clienteNome || "").toLowerCase().includes(q) || (c.descricao || "").toLowerCase().includes(q);
      const matchStatus = !status || c.status === status;
      return matchQ && matchStatus;
    });
  }

  function totalPendente() {
    return APP_DATA.cobrancas.filter(c => c.status !== "Pago").reduce((s, c) => s + Number(c.valor || 0), 0);
  }

  function renderKpis() {
    const el = document.getElementById("cbKpis");
    if (!el) return;
    const atrasadas = APP_DATA.cobrancas.filter(c => c.status !== "Pago" && daysUntil(c.vencimento) !== null && daysUntil(c.vencimento) < 0);
    const recorrentesAtivas = APP_DATA.cobrancas.filter(c => c.recorrente).length;
    el.innerHTML = `
      <div class="glass kpi-card">
        <div class="kpi-value">${formatBRL(totalPendente())}</div>
        <div class="kpi-label">Total pendente</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-value">${atrasadas.length}</div>
        <div class="kpi-label">Cobranças atrasadas</div>
      </div>
      <div class="glass kpi-card">
        <div class="kpi-value">${recorrentesAtivas}</div>
        <div class="kpi-label">Mensalidades recorrentes</div>
      </div>`;
  }

  function colunaWhatsapp(c) {
    if (c.status === "Pago") return "—";
    if (!getClientePhone(c.clienteNome)) return `<span style="font-size:11px;color:var(--text-2)">Sem WhatsApp</span>`;
    return `<button class="btn btn-sm btn-ghost" onclick="CobrancasModule.enviarLembrete('${c.id}')">Lembrete WhatsApp</button>`;
  }

  function lembretesResumo(c) {
    const cfg = c.lembretes || {};
    const ativos = LEMBRETE_OPCOES.filter(o => cfg[o.key]);
    if (!ativos.length) return `<span style="font-size:11px;color:var(--text-2)">Sem lembrete automático</span>`;
    const txt = ativos.map(o => o.label.replace("do vencimento", "").replace("o vencimento", "")).join(" · ");
    return `<span title="${escapeHtml(ativos.map(o => o.label).join(", "))}" style="font-size:11px;color:var(--text-1)">🔔 ${escapeHtml(txt)}</span>`;
  }

  function render() {
    renderKpis();
    if (window.FinanceiroModule && FinanceiroModule.renderCobrancasRecorrentes) FinanceiroModule.renderCobrancasRecorrentes();
    const table = document.getElementById("cbTable");
    const rows = getFiltered();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Descrição</th><th>Valor</th><th>Vencimento</th><th>Status</th><th>Recorrente</th><th>Lembrete auto</th><th>Ação rápida</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="9"><div class="empty-state">Nenhuma cobrança lançada ainda.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(c => `
      <tr>
        <td style="font-weight:700">${escapeHtml(c.clienteNome)}</td>
        <td>${escapeHtml(c.descricao)}</td>
        <td>${formatBRL(c.valor)}</td>
        <td>${formatDate(c.vencimento)}</td>
        <td>${statusBadge(c.status, c.vencimento)} ${c.whatsappNotificadoEm ? `<span class="badge badge-purple" title="Aviso automático enviado em ${formatDate(c.whatsappNotificadoEm.slice(0, 10))}">WhatsApp ✓</span>` : ""}</td>
        <td>${c.recorrente ? `<span class="badge badge-purple">mensal · dia ${c.diaVencimento || (c.vencimento || "").slice(8, 10) || "—"}</span>` : "—"}</td>
        <td>${lembretesResumo(c)}</td>
        <td>${colunaWhatsapp(c)}</td>
        <td class="row-actions">
          ${c.status !== "Pago" ? `<button class="icon-btn" onclick="CobrancasModule.marcarPaga('${c.id}')" title="Marcar como paga">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg>
          </button>` : ""}
          <button class="icon-btn" onclick="CobrancasModule.edit('${c.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="CobrancasModule.remove('${c.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function lembretesCheckboxesHtml(c) {
    const cfg = c.lembretes || { antesDia: true, noDia: true, atraso: true };
    return `
      <div class="field">
        <label class="field-label">Lembrete automático de WhatsApp (via robô, quando estiver rodando)</label>
        <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px">
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">
            <input type="checkbox" id="cbLembTodas" style="width:16px;height:16px">
            <b>Todas as opções</b>
          </label>
          ${LEMBRETE_OPCOES.map(o => `
            <label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer;margin-left:14px">
              <input type="checkbox" class="cb-lembrete-opt" data-key="${o.key}" ${cfg[o.key] ? "checked" : ""} style="width:16px;height:16px">
              ${o.label}
            </label>`).join("")}
        </div>
      </div>`;
  }

  function bindLembretesToggle() {
    const todas = document.getElementById("cbLembTodas");
    const opts = () => Array.from(document.querySelectorAll(".cb-lembrete-opt"));
    todas.checked = opts().every(o => o.checked);
    todas.addEventListener("change", () => opts().forEach(o => { o.checked = todas.checked; }));
    opts().forEach(o => o.addEventListener("change", () => { todas.checked = opts().every(x => x.checked); }));
  }

  function openForm(existing = null, presetClienteNome) {
    const isEdit = !!existing;
    const c = existing || { status: "Pendente", clienteNome: presetClienteNome || "" };
    if (!(APP_DATA.clientes || []).length) { showToast("Cadastre um cliente antes de lançar uma cobrança.", "error"); return; }
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar cobrança" : "Nova cobrança"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="cbForm">
        <div class="field">
          <label class="field-label">Cliente</label>
          ${clienteSelectHtml("cbCliente", c.clienteNome || "", { placeholder: "— Selecionar cliente —" })}
        </div>
        <div class="field">
          <label class="field-label">Descrição</label>
          <input class="input" id="cbDescricao" value="${escapeHtml(c.descricao || "")}" placeholder="Ex: Mensalidade hospedagem" required>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Valor (R$)</label>
            <input class="input" id="cbValor" type="number" step="0.01" min="0" value="${c.valor || ""}">
          </div>
          <div class="field">
            <label class="field-label">Status</label>
            <select class="input" id="cbStatus">${STATUS.map(s => `<option ${c.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
        </div>
        <div class="field" style="display:flex;align-items:center;gap:8px">
          <input type="checkbox" id="cbRecorrente" ${c.recorrente ? "checked" : ""} style="width:16px;height:16px">
          <label for="cbRecorrente" style="font-size:13px;margin:0">Cobrança recorrente (mensalidade — só escolha o dia do vencimento, o sistema gera todo mês sozinho)</label>
        </div>
        <div class="two-col" id="cbVencimentoWrap">
          <div class="field" id="cbVencimentoUnicaWrap" style="${c.recorrente ? "display:none" : ""}">
            <label class="field-label">Vencimento</label>
            <input class="input" id="cbVencimento" type="date" value="${c.vencimento || ""}">
          </div>
          <div class="field" id="cbDiaMesWrap" style="${c.recorrente ? "" : "display:none"}">
            <label class="field-label">Todo dia (do mês)</label>
            <input class="input" id="cbDiaMes" type="number" min="1" max="28" value="${c.diaVencimento || (c.vencimento || "").slice(8, 10) || 5}">
          </div>
          <div class="field">
            <label class="field-label">Data de pagamento</label>
            <input class="input" id="cbDataPagamento" type="date" value="${c.dataPagamento || ""}">
          </div>
        </div>
        <div id="cbLembretesWrap">${lembretesCheckboxesHtml(c)}</div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Lançar cobrança"}</button>
        </div>
      </form>
    `);

    bindLembretesToggle();

    document.getElementById("cbRecorrente").addEventListener("change", (e) => {
      document.getElementById("cbVencimentoUnicaWrap").style.display = e.target.checked ? "none" : "";
      document.getElementById("cbDiaMesWrap").style.display = e.target.checked ? "" : "none";
    });

    document.getElementById("cbForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const eraPago = c.status === "Pago";
      const recorrente = document.getElementById("cbRecorrente").checked;
      const diaMes = parseInt(document.getElementById("cbDiaMes").value) || 5;
      const vencimentoUnico = document.getElementById("cbVencimento").value;
      const mesReferencia = (c.vencimento || todayISO()).slice(0, 7);
      const vencimento = recorrente ? `${mesReferencia}-${String(diaMes).padStart(2, "0")}` : vencimentoUnico;

      const lembretes = {};
      LEMBRETE_OPCOES.forEach(o => { lembretes[o.key] = !!document.querySelector(`.cb-lembrete-opt[data-key="${o.key}"]`)?.checked; });

      const payload = {
        clienteNome: document.getElementById("cbCliente").value.trim(),
        descricao: document.getElementById("cbDescricao").value.trim(),
        valor: parseFloat(document.getElementById("cbValor").value) || 0,
        status: document.getElementById("cbStatus").value,
        vencimento,
        dataPagamento: document.getElementById("cbDataPagamento").value,
        recorrente,
        lembretes,
      };
      if (recorrente) {
        payload.diaVencimento = diaMes;
      } else if (isEdit) {
        payload.diaVencimento = firebase.firestore.FieldValue.delete();
      }
      if (!payload.clienteNome) { showToast("Selecione um cliente cadastrado.", "error"); return; }
      try {
        let novoId = existing?.id;
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
        } else {
          const ref = await fsAdd(COLLECTION, payload);
          novoId = ref.id;
        }
        if (payload.status === "Pago" && !eraPago) {
          await lancarNoFinanceiro({ ...payload, id: novoId });
        }
        if (payload.recorrente && payload.status === "Pago" && !eraPago) {
          const proxVencimento = addMonths(payload.vencimento || todayISO(), 1);
          await fsAdd(COLLECTION, {
            clienteNome: payload.clienteNome, descricao: payload.descricao, valor: payload.valor,
            vencimento: proxVencimento, status: "Pendente", dataPagamento: "", recorrente: true,
            diaVencimento: diaMes, lembretes,
          });
          showToast("Cobrança paga — próxima mensalidade já foi gerada.");
        } else {
          showToast(isEdit ? "Cobrança atualizada!" : "Cobrança lançada!");
        }
        closeModal();
        APP_DATA.cobrancas = await fsGetAll(COLLECTION, "vencimento", "asc");
        render();
        if (window.DashboardModule) DashboardModule.render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar cobrança.", "error");
      }
    });
  }

  // Lança automaticamente uma receita no Financeiro quando uma cobrança é
  // marcada como Paga — assim Financeiro e Cobranças ficam amarrados.
  async function lancarNoFinanceiro(cobranca) {
    if (!window.FinanceiroModule || !FinanceiroModule.lancarReceitaDeCobranca) return;
    try {
      await FinanceiroModule.lancarReceitaDeCobranca(cobranca);
    } catch (err) {
      console.error("Erro ao lançar cobrança no financeiro:", err);
    }
  }

  async function marcarPaga(id) {
    const c = APP_DATA.cobrancas.find(x => x.id === id);
    if (!c) return;
    const eraPago = c.status === "Pago";
    if (eraPago) return;
    try {
      const dataPagamento = todayISO();
      await fsUpdate(COLLECTION, id, { status: "Pago", dataPagamento });
      await lancarNoFinanceiro({ ...c, status: "Pago", dataPagamento, id });
      if (c.recorrente) {
        const diaMes = c.diaVencimento || parseInt((c.vencimento || "").slice(8, 10), 10) || 5;
        const proxVencimento = addMonths(c.vencimento || todayISO(), 1);
        const jaExisteProx = APP_DATA.cobrancas.some(x => chaveRecorrencia(x) === chaveRecorrencia(c) && x.vencimento === proxVencimento);
        if (!jaExisteProx) {
          await fsAdd(COLLECTION, {
            clienteNome: c.clienteNome, descricao: c.descricao, valor: c.valor,
            vencimento: proxVencimento, status: "Pendente", dataPagamento: "", recorrente: true,
            diaVencimento: diaMes, lembretes: c.lembretes || { antesDia: true, noDia: true, atraso: true },
          });
        }
      }
      APP_DATA.cobrancas = await fsGetAll(COLLECTION, "vencimento", "asc");
      if (window.FinanceiroModule) {
        APP_DATA.transacoes = await fsGetAll("transacoes", "data", "desc");
        FinanceiroModule.render();
      }
      render();
      if (window.DashboardModule) DashboardModule.render();
      showToast(c.recorrente ? "Cobrança paga — próxima mensalidade gerada e lançada no Financeiro." : "Cobrança marcada como paga e lançada no Financeiro.");
    } catch (err) {
      console.error(err);
      showToast("Erro ao marcar cobrança como paga.", "error");
    }
  }

  function addMonths(dateStr, n) {
    const d = dateStr ? new Date(dateStr + "T00:00:00") : new Date();
    d.setMonth(d.getMonth() + n);
    return d.toISOString().slice(0, 10);
  }

  function enviarLembrete(id) {
    const c = APP_DATA.cobrancas.find(x => x.id === id);
    if (!c) return;
    const dias = daysUntil(c.vencimento);
    const atrasada = dias !== null && dias < 0;
    const msg = atrasada
      ? `Olá, ${c.clienteNome}! Passando para lembrar que "${c.descricao}" no valor de ${formatBRL(c.valor)}, com vencimento em ${formatDate(c.vencimento)}, ainda consta em aberto. Se já foi pago, pode desconsiderar. Qualquer dúvida, estamos à disposição! — GG Tech`
      : `Olá, ${c.clienteNome}! Passando para lembrar que "${c.descricao}" no valor de ${formatBRL(c.valor)} vence em ${formatDate(c.vencimento)}. — GG Tech`;
    abrirWhatsappCliente(c.clienteNome, msg);
  }

  function edit(id) {
    const c = APP_DATA.cobrancas.find(x => x.id === id);
    if (c) openForm(c);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.cobrancas = APP_DATA.cobrancas.filter(x => x.id !== id);
    render();
    if (window.DashboardModule) DashboardModule.render();
    showToast("Cobrança excluída.");
  }

  return { init, render, edit, remove, openForm, enviarLembrete, marcarPaga };
})();
