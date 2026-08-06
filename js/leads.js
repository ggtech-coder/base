// ============================================================
// BASE GG — Módulo Leads (funil comercial)
// ============================================================

const LeadsModule = (() => {
  const COLLECTION = "leads";
  const COLUNAS = ["contato", "proposta", "negociacao", "fechado", "perdido"];
  const COL_IDS = { contato: "Contato", proposta: "Proposta", negociacao: "Negociacao", fechado: "Fechado", perdido: "Perdido" };

  async function init() {
    APP_DATA.leads = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovoLead").addEventListener("click", () => openForm());

    document.querySelectorAll("#sec-leads .kanban-col").forEach(col => {
      col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("drag-over"); });
      col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        const id = e.dataTransfer.getData("text/plain");
        const novaColuna = col.dataset.coluna;
        const lead = APP_DATA.leads.find(l => l.id === id);
        if (lead && lead.coluna !== novaColuna) {
          lead.coluna = novaColuna;
          render();
          await fsUpdate(COLLECTION, id, { coluna: novaColuna });
          if (novaColuna === "fechado") offerConvert(lead);
        }
      });
    });
  }

  function cardHtml(l) {
    return `
      <div class="kanban-card" draggable="true" data-id="${l.id}">
        <div class="kanban-card-title">${escapeHtml(l.nome)}</div>
        ${l.empresa ? `<div style="font-size:12px;color:var(--text-1)">${escapeHtml(l.empresa)}</div>` : ""}
        ${l.servicoInteresse ? `<div style="font-size:12px;color:var(--text-1);margin-top:4px">${escapeHtml(l.servicoInteresse)}</div>` : ""}
        <div class="kanban-card-meta">
          ${l.valorEstimado ? `<span class="badge badge-blue">${formatBRL(l.valorEstimado)}</span>` : "<span></span>"}
          <div style="display:flex;gap:6px">
            ${l.coluna === "fechado" ? `<button class="icon-btn" style="width:24px;height:24px" onclick="LeadsModule.convert('${l.id}')" title="Converter em cliente"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6 9 17l-5-5"/></svg></button>` : ""}
            <button class="icon-btn" style="width:24px;height:24px" onclick="LeadsModule.edit('${l.id}')" title="Editar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="icon-btn" style="width:24px;height:24px" onclick="LeadsModule.remove('${l.id}')" title="Excluir">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
            </button>
          </div>
        </div>
      </div>`;
  }

  function render() {
    const map = { contato: [], proposta: [], negociacao: [], fechado: [], perdido: [] };
    APP_DATA.leads.forEach(l => { if (map[l.coluna]) map[l.coluna].push(l); });

    COLUNAS.forEach(col => {
      const el = document.getElementById(`list${COL_IDS[col]}`);
      if (el) el.innerHTML = map[col].map(cardHtml).join("") || `<div class="empty-state" style="padding:20px 8px">Sem leads</div>`;
      const countEl = document.getElementById(`count${COL_IDS[col]}`);
      if (countEl) countEl.textContent = map[col].length;
    });

    document.querySelectorAll("#sec-leads .kanban-card").forEach(card => {
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", card.dataset.id);
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
    });
  }

  function offerConvert(lead) {
    if (window.confirm(`"${lead.nome}" foi marcado como Fechado. Deseja convertê-lo em cliente agora?`)) {
      convert(lead.id);
    }
  }

  async function convert(id) {
    const l = APP_DATA.leads.find(x => x.id === id);
    if (!l) return;
    const jaExiste = (APP_DATA.clientes || []).some(c => c.nome.toLowerCase() === l.nome.toLowerCase());
    if (jaExiste) { showToast("Já existe um cliente com esse nome."); return; }
    try {
      await fsAdd("clientes", {
        nome: l.nome,
        empresa: l.empresa || "",
        email: l.email || "",
        whatsapp: l.whatsapp || "",
        endereco: "",
        observacoes: `Convertido do funil de leads. Interesse original: ${l.servicoInteresse || "—"}`,
      });
      APP_DATA.clientes = await fsGetAll("clientes");
      if (window.ClientesModule) ClientesModule.render();
      showToast(`${l.nome} agora é cliente!`);
    } catch (err) {
      console.error(err);
      showToast("Erro ao converter lead em cliente.", "error");
    }
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const l = existing || { coluna: "contato" };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar lead" : "Novo lead"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="leadForm">
        <div class="two-col">
          <div class="field">
            <label class="field-label">Nome</label>
            <input class="input" id="ldNome" value="${escapeHtml(l.nome || "")}" required>
          </div>
          <div class="field">
            <label class="field-label">Empresa</label>
            <input class="input" id="ldEmpresa" value="${escapeHtml(l.empresa || "")}">
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">E-mail</label>
            <input class="input" id="ldEmail" type="email" value="${escapeHtml(l.email || "")}">
          </div>
          <div class="field">
            <label class="field-label">WhatsApp</label>
            <input class="input" id="ldWhats" value="${escapeHtml(l.whatsapp || "")}" placeholder="5511999999999">
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Serviço de interesse</label>
            <input class="input" id="ldServico" value="${escapeHtml(l.servicoInteresse || "")}" placeholder="Ex: Site institucional">
          </div>
          <div class="field">
            <label class="field-label">Valor estimado (R$)</label>
            <input class="input" id="ldValor" type="number" step="0.01" min="0" value="${l.valorEstimado || ""}">
          </div>
        </div>
        <div class="field">
          <label class="field-label">Etapa do funil</label>
          <select class="input" id="ldColuna">
            <option value="contato" ${l.coluna === "contato" ? "selected" : ""}>Contato</option>
            <option value="proposta" ${l.coluna === "proposta" ? "selected" : ""}>Proposta enviada</option>
            <option value="negociacao" ${l.coluna === "negociacao" ? "selected" : ""}>Negociação</option>
            <option value="fechado" ${l.coluna === "fechado" ? "selected" : ""}>Fechado</option>
            <option value="perdido" ${l.coluna === "perdido" ? "selected" : ""}>Perdido</option>
          </select>
        </div>
        <div class="field">
          <label class="field-label">Observações</label>
          <textarea class="input" id="ldObs" rows="2">${escapeHtml(l.observacoes || "")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Adicionar lead"}</button>
        </div>
      </form>
    `);

    document.getElementById("leadForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const novaColuna = document.getElementById("ldColuna").value;
      const payload = {
        nome: document.getElementById("ldNome").value.trim(),
        empresa: document.getElementById("ldEmpresa").value.trim(),
        email: document.getElementById("ldEmail").value.trim(),
        whatsapp: document.getElementById("ldWhats").value.trim(),
        servicoInteresse: document.getElementById("ldServico").value.trim(),
        valorEstimado: parseFloat(document.getElementById("ldValor").value) || 0,
        coluna: novaColuna,
        observacoes: document.getElementById("ldObs").value.trim(),
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Lead atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Lead adicionado!");
        }
        closeModal();
        APP_DATA.leads = await fsGetAll(COLLECTION);
        render();
        if (novaColuna === "fechado") {
          const saved = APP_DATA.leads.find(x => x.nome === payload.nome && x.coluna === "fechado");
          if (saved) offerConvert(saved);
        }
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar lead.", "error");
      }
    });
  }

  function edit(id) {
    const l = APP_DATA.leads.find(x => x.id === id);
    if (l) openForm(l);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.leads = APP_DATA.leads.filter(x => x.id !== id);
    render();
    showToast("Lead excluído.");
  }

  return { init, render, edit, remove, openForm, convert };
})();
