// ============================================================
// BASE GG — Módulo Chamados (suporte), migrado do CRM antigo
// ============================================================

const ChamadosModule = (() => {
  const COLLECTION = "chamados";
  const STATUS = ["Aberto", "Em andamento", "Resolvido"];

  async function init() {
    APP_DATA.chamados = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovoChamado").addEventListener("click", () => openForm());
    document.getElementById("chSearch").addEventListener("input", render);
    document.getElementById("chFilterStatus").addEventListener("change", render);
  }

  function statusBadge(status) {
    const map = {
      "Aberto": '<span class="badge badge-red">Aberto</span>',
      "Em andamento": '<span class="badge badge-amber">Em andamento</span>',
      "Resolvido": '<span class="badge badge-green">Resolvido</span>',
    };
    return map[status] || map["Aberto"];
  }

  function prioridadeBadge(p) {
    const map = {
      alta: '<span class="badge badge-red">Alta</span>',
      media: '<span class="badge badge-amber">Média</span>',
      baixa: '<span class="badge badge-gray">Baixa</span>',
    };
    return map[p] || map.media;
  }

  function getFiltered() {
    const q = (document.getElementById("chSearch")?.value || "").toLowerCase();
    const status = document.getElementById("chFilterStatus")?.value || "";
    return APP_DATA.chamados.filter(c => {
      const matchQ = !q || (c.clienteNome || "").toLowerCase().includes(q) || (c.titulo || "").toLowerCase().includes(q);
      const matchStatus = !status || c.status === status;
      return matchQ && matchStatus;
    });
  }

  function render() {
    const table = document.getElementById("chTable");
    const rows = getFiltered();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Assunto</th><th>Prioridade</th><th>Status</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="5"><div class="empty-state">Nenhum chamado aberto.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(c => `
      <tr>
        <td style="font-weight:700">${escapeHtml(c.clienteNome || "—")}</td>
        <td>${escapeHtml(c.titulo)}</td>
        <td>${prioridadeBadge(c.prioridade)}</td>
        <td>${statusBadge(c.status)}</td>
        <td class="row-actions">
          <button class="icon-btn" onclick="ChamadosModule.edit('${c.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="ChamadosModule.remove('${c.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const c = existing || { status: "Aberto", prioridade: "media" };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar chamado" : "Novo chamado"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="chForm">
        <div class="field">
          <label class="field-label">Cliente (ou deixe em branco para uso interno)</label>
          <input class="input" id="chCliente" list="listaClientesCh" value="${escapeHtml(c.clienteNome || "")}">
          <datalist id="listaClientesCh">${(APP_DATA.clientes || []).map(cl => `<option value="${escapeHtml(cl.nome)}">`).join("")}</datalist>
        </div>
        <div class="field">
          <label class="field-label">Assunto</label>
          <input class="input" id="chTitulo" value="${escapeHtml(c.titulo || "")}" required>
        </div>
        <div class="field">
          <label class="field-label">Descrição</label>
          <textarea class="input" id="chDescricao" rows="3">${escapeHtml(c.descricao || "")}</textarea>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Prioridade</label>
            <select class="input" id="chPrioridade">
              <option value="alta" ${c.prioridade === "alta" ? "selected" : ""}>Alta</option>
              <option value="media" ${c.prioridade === "media" ? "selected" : ""}>Média</option>
              <option value="baixa" ${c.prioridade === "baixa" ? "selected" : ""}>Baixa</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">Status</label>
            <select class="input" id="chStatus">${STATUS.map(s => `<option ${c.status === s ? "selected" : ""}>${s}</option>`).join("")}</select>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar" : "Abrir chamado"}</button>
        </div>
      </form>
    `);

    document.getElementById("chForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        clienteNome: document.getElementById("chCliente").value.trim(),
        titulo: document.getElementById("chTitulo").value.trim(),
        descricao: document.getElementById("chDescricao").value.trim(),
        prioridade: document.getElementById("chPrioridade").value,
        status: document.getElementById("chStatus").value,
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Chamado atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Chamado aberto!");
        }
        closeModal();
        APP_DATA.chamados = await fsGetAll(COLLECTION);
        render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar chamado.", "error");
      }
    });
  }

  function edit(id) {
    const c = APP_DATA.chamados.find(x => x.id === id);
    if (c) openForm(c);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.chamados = APP_DATA.chamados.filter(x => x.id !== id);
    render();
    showToast("Chamado excluído.");
  }

  return { init, render, edit, remove, openForm };
})();
