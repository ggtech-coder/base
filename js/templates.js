// ============================================================
// BASE GG — Templates Reutilizáveis
// ============================================================

const TemplatesModule = (() => {
  const COLLECTION = "templates";

  const TIPOS_TEMPLATE = ["contrato", "proposta", "email", "checklist"];

  async function init() {
    APP_DATA.templates = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    const btn = document.getElementById("btnNovoTemplate");
    if (btn) btn.addEventListener("click", () => openForm());
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const t = existing || { tipo: "proposta" };

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar template" : "Novo template"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="tplForm">
        <div class="two-col">
          <div class="field">
            <label class="field-label">Tipo</label>
            <select class="input" id="tplTipo" ${isEdit ? "disabled" : ""}>
              ${TIPOS_TEMPLATE.map(tipo => `<option value="${tipo}" ${t.tipo === tipo ? "selected" : ""}>${tipo}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label class="field-label">Nome</label>
            <input class="input" id="tplNome" value="${escapeHtml(t.nome || "")}" placeholder="Ex: Proposta padrão" required>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Descrição (para encontrar depois)</label>
          <input class="input" id="tplDesc" value="${escapeHtml(t.descricao || "")}" placeholder="Ex: Usado para site institucional">
        </div>
        <div class="field">
          <label class="field-label">Conteúdo (use {{cliente}}, {{valor}}, {{data}} como variáveis)</label>
          <textarea class="input" id="tplConteudo" rows="8" required>${escapeHtml(t.conteudo || "")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar" : "Criar template"}</button>
        </div>
      </form>
    `);

    document.getElementById("tplForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        tipo: document.getElementById("tplTipo").value,
        nome: document.getElementById("tplNome").value.trim(),
        descricao: document.getElementById("tplDesc").value.trim(),
        conteudo: document.getElementById("tplConteudo").value.trim(),
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Template atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Template criado!");
        }
        closeModal();
        APP_DATA.templates = await fsGetAll(COLLECTION);
        render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar template.", "error");
      }
    });
  }

  function render() {
    const container = document.getElementById("tplListContainer");
    if (!container) return;

    if (!APP_DATA.templates || !APP_DATA.templates.length) {
      container.innerHTML = `<div class="empty-state">Nenhum template criado. Crie um para reutilizar!</div>`;
      return;
    }

    const porTipo = {};
    (APP_DATA.templates || []).forEach(t => {
      if (!porTipo[t.tipo]) porTipo[t.tipo] = [];
      porTipo[t.tipo].push(t);
    });

    container.innerHTML = Object.entries(porTipo).map(([tipo, templates]) => `
      <div style="margin-bottom:24px">
        <div style="font-size:12px;font-weight:700;color:var(--text-2);text-transform:uppercase;margin-bottom:12px">${tipo}</div>
        ${templates.map(t => `
          <div class="glass card" style="padding:14px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:flex-start">
            <div style="flex:1">
              <div style="font-weight:700">${escapeHtml(t.nome)}</div>
              <div style="font-size:12px;color:var(--text-2);margin-top:4px">${escapeHtml(t.descricao || "—")}</div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="icon-btn" onclick="TemplatesModule.copiarParaPaste('${t.id}')" title="Copiar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 9h6M9 13h6"/></svg>
              </button>
              <button class="icon-btn" onclick="TemplatesModule.edit('${t.id}')" title="Editar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
              </button>
              <button class="icon-btn" onclick="TemplatesModule.remove('${t.id}')" title="Excluir">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
              </button>
            </div>
          </div>
        `).join("")}
      </div>
    `).join("");
  }

  function copiarParaPaste(id) {
    const t = (APP_DATA.templates || []).find(x => x.id === id);
    if (!t) return;
    navigator.clipboard.writeText(t.conteudo);
    showToast("Conteúdo copiado!");
  }

  function edit(id) {
    const t = (APP_DATA.templates || []).find(x => x.id === id);
    if (t) openForm(t);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.templates = (APP_DATA.templates || []).filter(x => x.id !== id);
    render();
    showToast("Template excluído.");
  }

  return { init, render, edit, remove, openForm, copiarParaPaste };
})();
