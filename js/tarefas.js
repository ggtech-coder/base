// ============================================================
// BASE GG — Módulo Tarefas (Kanban)
// ============================================================

const TarefasModule = (() => {
  const COLLECTION = "tarefas";
  const COLUNAS = ["todo", "doing", "done"];

  async function init() {
    APP_DATA.tarefas = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovaTarefa").addEventListener("click", () => openForm());

    document.querySelectorAll("#sec-tarefas .kanban-col").forEach(col => {
      col.addEventListener("dragover", (e) => {
        e.preventDefault();
        col.classList.add("drag-over");
      });
      col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
      col.addEventListener("drop", async (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        const id = e.dataTransfer.getData("text/plain");
        const novaColuna = col.dataset.coluna;
        const tarefa = APP_DATA.tarefas.find(t => t.id === id);
        if (tarefa && tarefa.coluna !== novaColuna) {
          tarefa.coluna = novaColuna;
          render();
          await fsUpdate(COLLECTION, id, { coluna: novaColuna });
        }
      });
    });
  }

  function prioridadeBadge(p) {
    const map = {
      alta: '<span class="badge badge-red">Alta</span>',
      media: '<span class="badge badge-amber">Média</span>',
      baixa: '<span class="badge badge-gray">Baixa</span>',
    };
    return map[p] || map.media;
  }

  function cardHtml(t) {
    return `
      <div class="kanban-card" draggable="true" data-id="${t.id}">
        <div class="kanban-card-title">${escapeHtml(t.titulo)}</div>
        ${t.sistemaNome ? `<div style="font-size:11px;color:var(--purple);margin-bottom:2px">🖥️ ${escapeHtml(t.sistemaNome)}</div>` : ""}
        ${t.descricao ? `<div style="font-size:12.5px;color:var(--text-1)">${escapeHtml(t.descricao)}</div>` : ""}
        <div class="kanban-card-meta">
          ${prioridadeBadge(t.prioridade)}
          <div style="display:flex;gap:6px">
            ${t.prazo ? `<span style="font-size:11.5px;color:var(--text-2)">${formatDate(t.prazo)}</span>` : ""}
            <button class="icon-btn" style="width:24px;height:24px" onclick="TarefasModule.edit('${t.id}')" title="Editar">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
            </button>
            <button class="icon-btn" style="width:24px;height:24px" onclick="TarefasModule.remove('${t.id}')" title="Excluir">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
            </button>
          </div>
        </div>
      </div>`;
  }

  function render() {
    const map = { todo: [], doing: [], done: [] };
    APP_DATA.tarefas.forEach(t => { if (map[t.coluna]) map[t.coluna].push(t); });

    document.getElementById("listTodo").innerHTML = map.todo.map(cardHtml).join("") || `<div class="empty-state" style="padding:24px 10px">Sem tarefas</div>`;
    document.getElementById("listDoing").innerHTML = map.doing.map(cardHtml).join("") || `<div class="empty-state" style="padding:24px 10px">Sem tarefas</div>`;
    document.getElementById("listDone").innerHTML = map.done.map(cardHtml).join("") || `<div class="empty-state" style="padding:24px 10px">Sem tarefas</div>`;

    document.getElementById("countTodo").textContent = map.todo.length;
    document.getElementById("countDoing").textContent = map.doing.length;
    document.getElementById("countDone").textContent = map.done.length;

    document.querySelectorAll("#sec-tarefas .kanban-card").forEach(card => {
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", card.dataset.id);
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
    });
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const t = existing || { coluna: "todo", prioridade: "media" };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar tarefa" : "Nova tarefa"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="tfForm">
        <div class="field">
          <label class="field-label">Título</label>
          <input class="input" id="tfTitulo" value="${escapeHtml(t.titulo || "")}" required>
        </div>
        <div class="field">
          <label class="field-label">Descrição</label>
          <textarea class="input" id="tfDesc" rows="2">${escapeHtml(t.descricao || "")}</textarea>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Prioridade</label>
            <select class="input" id="tfPrioridade">
              <option value="alta" ${t.prioridade === "alta" ? "selected" : ""}>Alta</option>
              <option value="media" ${t.prioridade === "media" ? "selected" : ""}>Média</option>
              <option value="baixa" ${t.prioridade === "baixa" ? "selected" : ""}>Baixa</option>
            </select>
          </div>
          <div class="field">
            <label class="field-label">Prazo</label>
            <input class="input" id="tfPrazo" type="date" value="${t.prazo || ""}">
          </div>
        </div>
        <div class="field">
          <label class="field-label">Coluna</label>
          <select class="input" id="tfColuna">
            <option value="todo" ${t.coluna === "todo" ? "selected" : ""}>A fazer</option>
            <option value="doing" ${t.coluna === "doing" ? "selected" : ""}>Em andamento</option>
            <option value="done" ${t.coluna === "done" ? "selected" : ""}>Concluído</option>
          </select>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Criar tarefa"}</button>
        </div>
      </form>
    `);

    document.getElementById("tfForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        titulo: document.getElementById("tfTitulo").value.trim(),
        descricao: document.getElementById("tfDesc").value.trim(),
        prioridade: document.getElementById("tfPrioridade").value,
        prazo: document.getElementById("tfPrazo").value,
        coluna: document.getElementById("tfColuna").value,
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Tarefa atualizada!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Tarefa criada!");
        }
        closeModal();
        APP_DATA.tarefas = await fsGetAll(COLLECTION);
        render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar tarefa.", "error");
      }
    });
  }

  function edit(id) {
    const t = APP_DATA.tarefas.find(x => x.id === id);
    if (t) openForm(t);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.tarefas = APP_DATA.tarefas.filter(x => x.id !== id);
    render();
    showToast("Tarefa excluída.");
  }

  // Usado pelo SistemasModule: transforma itens pendentes do checklist de
  // entrega em cards no Kanban de Tarefas (coluna "A fazer").
  async function criarTarefasDoChecklist(sistemaId, sistemaNome, itens) {
    try {
      for (const item of itens) {
        await fsAdd(COLLECTION, {
          titulo: item,
          descricao: "",
          prioridade: "media",
          prazo: "",
          coluna: "todo",
          sistemaId,
          sistemaNome,
        });
      }
      APP_DATA.tarefas = await fsGetAll(COLLECTION);
      render();
      showToast(`${itens.length} tarefa(s) criada(s) no Kanban!`);
    } catch (err) {
      console.error(err);
      showToast("Erro ao criar tarefas do checklist.", "error");
    }
  }

  return { init, render, edit, remove, openForm, criarTarefasDoChecklist };
})();
