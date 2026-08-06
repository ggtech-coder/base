// ============================================================
// BASE GG — Módulo Domínios & Hosting
// ============================================================

const DominiosModule = (() => {
  const COLLECTION = "dominios";

  async function init() {
    APP_DATA.dominios = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovoDominio").addEventListener("click", () => openForm());
    document.getElementById("domSearch").addEventListener("input", render);
  }

  function vencimentoBadge(dataVencimento, antecedencia) {
    const dias = daysUntil(dataVencimento);
    const limite = Number(antecedencia) || 7;
    if (dias === null) return '<span class="badge badge-gray">Sem data</span>';
    if (dias < 0) return `<span class="badge badge-red">Vencido</span>`;
    if (dias <= limite) return `<span class="badge badge-amber">Vence em ${dias}d</span>`;
    return `<span class="badge badge-green">Ok (${dias}d)</span>`;
  }

  function getFiltered() {
    const q = (document.getElementById("domSearch")?.value || "").toLowerCase();
    return APP_DATA.dominios.filter(d => !q || (d.dominio || "").toLowerCase().includes(q) || (d.clienteNome || "").toLowerCase().includes(q));
  }

  function colunaLembrete(d) {
    const dias = daysUntil(d.dataVencimento);
    const limite = Number(d.lembreteAntecedenciaDias) || 7;
    if (dias === null || dias > limite) return "—";
    if (!getClientePhone(d.clienteNome)) return `<span style="font-size:11px;color:var(--text-2)">Sem WhatsApp</span>`;
    const label = dias < 0 ? "Vencido" : `${dias}d`;
    return `<button class="btn btn-sm ${dias < 0 ? "btn-primary" : "btn-ghost"}" onclick="DominiosModule.enviarLembrete('${d.id}')" title="Abrir WhatsApp com aviso pronto">${label} · WhatsApp</button>`;
  }

  function render() {
    const table = document.getElementById("domTable");
    const rows = getFiltered().sort((a, b) => (a.dataVencimento || "9999").localeCompare(b.dataVencimento || "9999"));
    table.querySelector("thead").innerHTML = `<tr><th>Domínio</th><th>Cliente</th><th>Registrador</th><th>Hospedagem</th><th>Custo/ano</th><th>Vencimento</th><th>Lembrete</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="8"><div class="empty-state">Nenhum domínio cadastrado ainda.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(d => `
      <tr>
        <td style="font-weight:700">${escapeHtml(d.dominio)}</td>
        <td>${escapeHtml(d.clienteNome || "GG Tech")}</td>
        <td>${escapeHtml(d.registrador || "—")}</td>
        <td>${escapeHtml(d.hospedagem || "—")}</td>
        <td>${formatBRL(d.custoAnual)}</td>
        <td>${formatDate(d.dataVencimento)} ${vencimentoBadge(d.dataVencimento, d.lembreteAntecedenciaDias)}</td>
        <td>${colunaLembrete(d)}</td>
        <td class="row-actions">
          <button class="icon-btn" onclick="DominiosModule.edit('${d.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="DominiosModule.remove('${d.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function enviarLembrete(id) {
    const d = APP_DATA.dominios.find(x => x.id === id);
    if (!d) return;
    const dias = daysUntil(d.dataVencimento);
    const msg = dias < 0
      ? `Olá, ${d.clienteNome}! O domínio ${d.dominio} venceu em ${formatDate(d.dataVencimento)}. Vamos renovar para não correr o risco de sair do ar?`
      : `Olá, ${d.clienteNome}! Passando para lembrar que o domínio ${d.dominio} vence em ${dias} dia(s) (${formatDate(d.dataVencimento)}). Posso providenciar a renovação?`;
    abrirWhatsappCliente(d.clienteNome, msg);
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const d = existing || {};
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar domínio" : "Novo domínio"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="domForm">
        <div class="field">
          <label class="field-label">Domínio</label>
          <input class="input" id="domNome" value="${escapeHtml(d.dominio || "")}" placeholder="exemplo.com.br" required>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Cliente (ou "GG Tech")</label>
            ${clienteSelectHtml("domCliente", d.clienteNome || "", { permitirUsoInterno: true, rotuloUsoInterno: "GG Tech", placeholder: "— Selecionar cliente —" })}
          </div>
          <div class="field">
            <label class="field-label">Registrador</label>
            <input class="input" id="domRegistrador" value="${escapeHtml(d.registrador || "")}" placeholder="Registro.br, GoDaddy...">
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Hospedagem</label>
            <input class="input" id="domHospedagem" value="${escapeHtml(d.hospedagem || "")}" placeholder="GitHub Pages, Hostinger...">
          </div>
          <div class="field">
            <label class="field-label">Custo anual (R$)</label>
            <input class="input" id="domCusto" type="number" step="0.01" min="0" value="${d.custoAnual || ""}">
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Data de vencimento</label>
            <input class="input" id="domVencimento" type="date" value="${d.dataVencimento || ""}">
          </div>
          <div class="field">
            <label class="field-label">Avisar com quanto de antecedência?</label>
            <select class="input" id="domAntecedencia">
              <option value="3" ${Number(d.lembreteAntecedenciaDias) === 3 ? "selected" : ""}>3 dias antes</option>
              <option value="7" ${!d.lembreteAntecedenciaDias || Number(d.lembreteAntecedenciaDias) === 7 ? "selected" : ""}>1 semana antes</option>
              <option value="15" ${Number(d.lembreteAntecedenciaDias) === 15 ? "selected" : ""}>15 dias antes</option>
              <option value="30" ${Number(d.lembreteAntecedenciaDias) === 30 ? "selected" : ""}>30 dias antes</option>
            </select>
          </div>
        </div>
        <div class="field" style="display:flex;align-items:center;gap:8px">
          <input type="checkbox" id="domAvisoWhats" ${d.avisoWhatsappAutomatico !== false ? "checked" : ""} style="width:16px;height:16px">
          <label for="domAvisoWhats" style="font-size:13px;margin:0">Avisar automaticamente por WhatsApp quando entrar no período de antecedência (via robô, se estiver rodando)</label>
        </div>
        <div class="field">
          <label class="field-label">Observações</label>
          <textarea class="input" id="domObs" rows="2">${escapeHtml(d.observacoes || "")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Adicionar domínio"}</button>
        </div>
      </form>
    `);

    document.getElementById("domForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        dominio: document.getElementById("domNome").value.trim(),
        clienteNome: document.getElementById("domCliente").value.trim(),
        registrador: document.getElementById("domRegistrador").value.trim(),
        hospedagem: document.getElementById("domHospedagem").value.trim(),
        custoAnual: parseFloat(document.getElementById("domCusto").value) || 0,
        dataVencimento: document.getElementById("domVencimento").value,
        lembreteAntecedenciaDias: parseInt(document.getElementById("domAntecedencia").value) || 7,
        avisoWhatsappAutomatico: document.getElementById("domAvisoWhats").checked,
        observacoes: document.getElementById("domObs").value.trim(),
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Domínio atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Domínio adicionado!");
        }
        closeModal();
        APP_DATA.dominios = await fsGetAll(COLLECTION);
        render();
        if (window.DashboardModule) DashboardModule.render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar domínio.", "error");
      }
    });
  }

  function edit(id) {
    const d = APP_DATA.dominios.find(x => x.id === id);
    if (d) openForm(d);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.dominios = APP_DATA.dominios.filter(x => x.id !== id);
    render();
    if (window.DashboardModule) DashboardModule.render();
    showToast("Domínio excluído.");
  }

  return { init, render, edit, remove, openForm, enviarLembrete };
})();
