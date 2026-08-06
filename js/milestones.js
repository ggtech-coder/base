// ============================================================
// BASE GG — Milestones & Planejamento de Projeto
// ============================================================

const MilestonesModule = (() => {
  const COLLECTION = "milestones";

  async function init() {
    APP_DATA.milestones = await fsGetAll(COLLECTION, "data", "desc");
    render();
    bindEvents();
  }

  function bindEvents() {
    const btn = document.getElementById("btnNovoMilestone");
    if (btn) btn.addEventListener("click", () => openForm());
    const selSistema = document.getElementById("msFilterSistema");
    if (selSistema) selSistema.addEventListener("change", render);
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const m = existing || { status: "planejado", faseCount: 0 };
    
    const sistemasOpts = (APP_DATA.sistemas || [])
      .map(s => `<option value="${escapeHtml(s.nome)}" ${mesmoCliente(m.sistemaNome, s.nome) ? "selected" : ""}>${escapeHtml(s.nome)}</option>`)
      .join("");

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar projeto" : "Novo projeto com milestones"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="msForm">
        <div class="field">
          <label class="field-label">Sistema/Projeto</label>
          <select class="input" id="msSistema" required>
            <option value="">— Selecionar sistema —</option>
            ${sistemasOpts}
          </select>
        </div>
        <div class="field">
          <label class="field-label">Descrição</label>
          <textarea class="input" id="msDescricao" rows="2">${escapeHtml(m.descricao || "")}</textarea>
        </div>
        <div class="field" style="background:rgba(255,255,255,0.03);padding:14px;border-radius:10px;border:1px solid rgba(255,255,255,0.06)">
          <label class="field-label">Fases (uma por linha)</label>
          <textarea class="input" id="msFases" rows="5" placeholder="Design&#10;Desenvolvimento&#10;Testes&#10;Deploy&#10;Pós-venda" required>${(m.fases || []).join("\n")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar" : "Criar projeto"}</button>
        </div>
      </form>
    `);

    document.getElementById("msForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fases = document.getElementById("msFases").value.trim().split("\n").filter(Boolean);
      const payload = {
        sistemaNome: document.getElementById("msSistema").value,
        descricao: document.getElementById("msDescricao").value.trim(),
        fases: fases,
        faseAtual: existing?.faseAtual || 0,
        progresso: existing?.progresso || 0,
        data: existing?.data || todayISO(),
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Projeto atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Projeto criado!");
        }
        closeModal();
        APP_DATA.milestones = await fsGetAll(COLLECTION, "data", "desc");
        render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar projeto.", "error");
      }
    });
  }

  function render() {
    const container = document.getElementById("msMilestonesContainer");
    if (!container) return;

    const filtroSistema = document.getElementById("msFilterSistema")?.value || "";
    let milestones = APP_DATA.milestones || [];
    
    if (filtroSistema) {
      milestones = milestones.filter(m => mesmoCliente(m.sistemaNome, filtroSistema));
    }

    if (!milestones.length) {
      container.innerHTML = `<div class="empty-state">Nenhum projeto planejado. Crie um para começar.</div>`;
      return;
    }

    container.innerHTML = milestones.map(m => {
      const fases = m.fases || [];
      const pctPorFase = fases.length > 0 ? 100 / fases.length : 0;
      const progressoFase = (m.faseAtual || 0) * pctPorFase;

      return `
      <div class="glass card" style="margin-bottom:16px">
        <div class="card-head" style="justify-content:space-between;align-items:flex-start">
          <div style="flex:1">
            <h4 class="card-title">${escapeHtml(m.sistemaNome)}</h4>
            <div style="font-size:12px;color:var(--text-2);margin-top:4px">${escapeHtml(m.descricao || "—")}</div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="icon-btn" onclick="MilestonesModule.edit('${m.id}')" title="Editar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="icon-btn" onclick="MilestonesModule.remove('${m.id}')" title="Excluir">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
            </button>
          </div>
        </div>

        <div style="margin-bottom:16px">
          <div style="font-size:12px;font-weight:700;color:var(--text-1);margin-bottom:8px">Progresso: ${progressoFase.toFixed(0)}%</div>
          <div class="rent-bar" style="height:8px"><div class="rent-bar-fill" style="width:${progressoFase}%;background:var(--green)"></div></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px">
          ${fases.map((fase, idx) => {
            const ativo = idx === (m.faseAtual || 0);
            const completo = idx < (m.faseAtual || 0);
            return `
            <div style="display:flex;align-items:center;gap:12px;padding:10px;border-radius:8px;background:${ativo ? "rgba(57,255,176,0.1)" : completo ? "rgba(57,255,176,0.05)" : "rgba(255,255,255,0.02)"};border:1px solid ${ativo ? "rgba(57,255,176,0.3)" : "rgba(255,255,255,0.06)"}">
              <input type="checkbox" ${completo ? "checked disabled" : ""} ${ativo ? "style='cursor:pointer'" : ""} onchange="MilestonesModule.toggleFase('${m.id}', ${idx})" style="cursor:pointer;width:20px;height:20px">
              <span style="flex:1;${completo ? "text-decoration:line-through;color:var(--text-2)" : ativo ? "font-weight:700;color:var(--green)" : ""}">${escapeHtml(fase)}</span>
              ${ativo ? '<span class="badge badge-green" style="font-size:11px">Em andamento</span>' : ""}
              ${completo ? '<span class="badge badge-gray" style="font-size:11px">Concluído</span>' : ""}
            </div>
            `;
          }).join("")}
        </div>
      </div>`;
    }).join("");
  }

  async function toggleFase(id, idxFase) {
    const m = (APP_DATA.milestones || []).find(x => x.id === id);
    if (!m) return;
    
    const novaFase = (m.faseAtual || 0) === idxFase ? idxFase + 1 : idxFase;
    const novoPct = ((novaFase || 0) / (m.fases?.length || 1)) * 100;

    try {
      await fsUpdate(COLLECTION, id, { faseAtual: novaFase, progresso: novoPct });
      APP_DATA.milestones = APP_DATA.milestones.map(x => x.id === id ? { ...x, faseAtual: novaFase, progresso: novoPct } : x);
      render();
      showToast(`Fase avançada!`);
    } catch (err) {
      console.error(err);
      showToast("Erro ao atualizar fase.", "error");
    }
  }

  function edit(id) {
    const m = (APP_DATA.milestones || []).find(x => x.id === id);
    if (m) openForm(m);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.milestones = (APP_DATA.milestones || []).filter(x => x.id !== id);
    render();
    showToast("Projeto excluído.");
  }

  return { init, render, edit, remove, openForm, toggleFase };
})();
