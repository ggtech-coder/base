// ============================================================
// BASE GG — Módulo Sistemas (painel de todos os sistemas)
// Inclui checklist de entrega padrão ("Projeto A") por sistema.
// ============================================================

const SistemasModule = (() => {
  const COLLECTION = "sistemas";

  // Checklist fixo de entrega — os itens obrigatórios de todo projeto,
  // pra nunca esquecer nada na hora de entregar pro cliente.
  const CHECKLIST_PADRAO = [
    "Hero / seção principal revisada",
    "SEO completo (title, description, OG tags)",
    "Schema.org (dados estruturados)",
    "Sitemap.xml gerado e enviado ao Search Console",
    "robots.txt configurado",
    "Favicon em todos os tamanhos",
    "README.md do projeto",
    "config.js / variáveis de ambiente revisadas",
    "FAQ com pelo menos 10 perguntas",
    "Formulário de contato testado (envio real)",
    "Certificado SSL / HTTPS ativo",
    "Google Analytics ou Search Console configurado",
    "Responsivo testado em mobile",
    "Testado em pelo menos 2 navegadores",
    "Backup do código-fonte feito",
  ];

  async function init() {
    APP_DATA.sistemas = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovoSistema").addEventListener("click", () => openForm());
    document.getElementById("sisSearch").addEventListener("input", render);
    document.getElementById("sisFilterStatus").addEventListener("change", render);
  }

  function statusBadge(status) {
    const map = {
      ativo: '<span class="badge badge-green">Ativo</span>',
      manutencao: '<span class="badge badge-amber">Em manutenção</span>',
      descontinuado: '<span class="badge badge-gray">Descontinuado</span>',
    };
    return map[status] || map.ativo;
  }

  function getFiltered() {
    const q = (document.getElementById("sisSearch")?.value || "").toLowerCase();
    const status = document.getElementById("sisFilterStatus")?.value || "";
    return APP_DATA.sistemas.filter(s => {
      const matchQ = !q || (s.nome || "").toLowerCase().includes(q) || (s.clienteNome || "").toLowerCase().includes(q);
      const matchStatus = !status || s.status === status;
      return matchQ && matchStatus;
    });
  }

  function checklistProgresso(s) {
    const lista = s.checklist || [];
    if (!lista.length) return null;
    const feitos = lista.filter(i => i.feito).length;
    return { feitos, total: lista.length, pct: Math.round((feitos / lista.length) * 100) };
  }

  function render() {
    const grid = document.getElementById("sisGrid");
    const rows = getFiltered();
    if (!rows.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">Nenhum sistema cadastrado ainda.</div>`;
      return;
    }
    grid.innerHTML = rows.map(s => {
      const prog = checklistProgresso(s);
      return `
      <div class="glass tile">
        <div class="tile-head">
          <div>
            <div class="tile-name">${escapeHtml(s.nome)}</div>
            <div class="tile-meta">${escapeHtml(s.clienteNome || "Uso interno GG Tech")}</div>
          </div>
          ${statusBadge(s.status)}
        </div>
        ${s.tipoStack ? `<div class="tile-row"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>${escapeHtml(s.tipoStack)}</div>` : ""}
        ${s.observacoes ? `<div class="tile-row">${escapeHtml(s.observacoes)}</div>` : ""}
        ${prog ? `
        <div style="margin-top:2px">
          <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-1);margin-bottom:4px">
            <span>Checklist de entrega</span><span>${prog.feitos}/${prog.total}</span>
          </div>
          <div style="height:6px;border-radius:999px;background:rgba(255,255,255,0.06);overflow:hidden">
            <div style="height:100%;width:${prog.pct}%;border-radius:999px;background:linear-gradient(90deg,var(--green-dim),var(--green))"></div>
          </div>
        </div>` : ""}
        <div class="tile-actions">
          ${s.url ? `<a class="btn btn-sm btn-ghost" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">Abrir site ↗</a>` : ""}
          ${s.linkRepo ? `<a class="btn btn-sm btn-ghost" href="${escapeHtml(s.linkRepo)}" target="_blank" rel="noopener noreferrer">Repositório ↗</a>` : ""}
          ${s.linkPainel ? `<a class="btn btn-sm btn-ghost" href="${escapeHtml(s.linkPainel)}" target="_blank" rel="noopener noreferrer">Painel ↗</a>` : ""}
        </div>
        <div class="tile-actions">
          <button class="btn btn-sm btn-ghost" onclick="SistemasModule.abrirChecklist('${s.id}')">✅ Checklist de entrega</button>
          ${(s.acessos || []).length ? `<button class="btn btn-sm btn-ghost" onclick="SistemasModule.verAcessos('${s.id}')">🔐 ${s.acessos.length} acesso(s)</button>` : ""}
          <button class="icon-btn" onclick="SistemasModule.edit('${s.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="SistemasModule.remove('${s.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </div>
      </div>`;
    }).join("");
  }

  function acessoRowHtml(a) {
    return `
      <div class="acesso-row" style="display:flex;gap:6px;margin-bottom:6px">
        <input class="input ac-servico" placeholder="Serviço (ex: Firebase)" value="${escapeHtml(a.servico || "")}" style="flex:1">
        <input class="input ac-usuario" placeholder="Usuário/e-mail" value="${escapeHtml(a.usuario || "")}" style="flex:1">
        <input class="input ac-senha" placeholder="Senha" value="${escapeHtml(a.senha || "")}" style="flex:1">
        <button type="button" class="icon-btn btn-remove-acesso" title="Remover" style="flex-shrink:0">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </button>
      </div>`;
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const s = existing || { status: "ativo" };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar sistema" : "Novo sistema"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="sisForm">
        <div class="field">
          <label class="field-label">Nome do sistema</label>
          <input class="input" id="sisNome" value="${escapeHtml(s.nome || "")}" required>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Cliente (ou "Uso interno")</label>
            ${clienteSelectHtml("sisCliente", s.clienteNome || "", { permitirUsoInterno: true, placeholder: "— Selecionar cliente —" })}
          </div>
          <div class="field">
            <label class="field-label">Status</label>
            <select class="input" id="sisStatus">
              <option value="ativo" ${s.status === "ativo" ? "selected" : ""}>Ativo</option>
              <option value="manutencao" ${s.status === "manutencao" ? "selected" : ""}>Em manutenção</option>
              <option value="descontinuado" ${s.status === "descontinuado" ? "selected" : ""}>Descontinuado</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Stack / Tecnologia</label>
          <input class="input" id="sisStack" value="${escapeHtml(s.tipoStack || "")}" placeholder="Ex: Firebase + GitHub Pages">
        </div>
        <div class="field">
          <label class="field-label">URL do site/sistema</label>
          <input class="input" id="sisUrl" type="url" value="${escapeHtml(s.url || "")}">
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Link do repositório</label>
            <input class="input" id="sisRepo" type="url" value="${escapeHtml(s.linkRepo || "")}">
          </div>
          <div class="field">
            <label class="field-label">Link do painel/admin</label>
            <input class="input" id="sisPainel" type="url" value="${escapeHtml(s.linkPainel || "")}">
          </div>
        </div>
        <div class="field">
          <label class="field-label">Observações</label>
          <textarea class="input" id="sisObs" rows="2">${escapeHtml(s.observacoes || "")}</textarea>
        </div>
        <div class="field">
          <label class="field-label">Acessos e credenciais</label>
          <div id="acessosContainer">
            ${(s.acessos && s.acessos.length ? s.acessos : [{}]).map(acessoRowHtml).join("")}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" id="btnAddAcesso" style="margin-top:6px">+ Adicionar acesso</button>
          <p style="font-size:11.5px;color:var(--text-2);margin-top:8px">⚠️ Guardado sem criptografia extra — use só para credenciais de baixo risco (ex: contas de teste, painéis internos).</p>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Adicionar sistema"}</button>
        </div>
      </form>
    `);

    document.getElementById("btnAddAcesso").addEventListener("click", () => {
      document.getElementById("acessosContainer").insertAdjacentHTML("beforeend", acessoRowHtml({}));
    });
    document.getElementById("acessosContainer").addEventListener("click", (e) => {
      if (e.target.closest(".btn-remove-acesso")) e.target.closest(".acesso-row").remove();
    });

    document.getElementById("sisForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const acessos = Array.from(document.querySelectorAll("#acessosContainer .acesso-row")).map(row => ({
        servico: row.querySelector(".ac-servico").value.trim(),
        usuario: row.querySelector(".ac-usuario").value.trim(),
        senha: row.querySelector(".ac-senha").value.trim(),
      })).filter(a => a.servico || a.usuario || a.senha);
      const payload = {
        nome: document.getElementById("sisNome").value.trim(),
        clienteNome: document.getElementById("sisCliente").value.trim(),
        status: document.getElementById("sisStatus").value,
        tipoStack: document.getElementById("sisStack").value.trim(),
        url: document.getElementById("sisUrl").value.trim(),
        linkRepo: document.getElementById("sisRepo").value.trim(),
        linkPainel: document.getElementById("sisPainel").value.trim(),
        observacoes: document.getElementById("sisObs").value.trim(),
        acessos,
      };
      if (!isEdit) {
        payload.checklist = CHECKLIST_PADRAO.map(item => ({ item, feito: false }));
      }
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Sistema atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Sistema adicionado com o checklist de entrega padrão!");
        }
        closeModal();
        APP_DATA.sistemas = await fsGetAll(COLLECTION);
        render();
        if (window.DashboardModule) DashboardModule.render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar sistema.", "error");
      }
    });
  }

  // Usado pelo ContratosModule quando um contrato vira "ativo"
  async function criarComChecklist({ nome, clienteNome, contratoId }) {
    const payload = {
      nome: nome || clienteNome || "Novo sistema",
      clienteNome: clienteNome || "",
      status: "ativo",
      tipoStack: "Firebase + GitHub Pages",
      contratoId: contratoId || "",
      checklist: CHECKLIST_PADRAO.map(item => ({ item, feito: false })),
    };
    try {
      const ref = await fsAdd(COLLECTION, payload);
      APP_DATA.sistemas = await fsGetAll(COLLECTION);
      render();
      if (window.DashboardModule) DashboardModule.render();
      showToast(`Sistema "${payload.nome}" criado com o checklist de entrega!`);
      return ref.id;
    } catch (err) {
      console.error(err);
      showToast("Erro ao criar sistema automaticamente.", "error");
      return null;
    }
  }

  function abrirChecklist(id) {
    const s = APP_DATA.sistemas.find(x => x.id === id);
    if (!s) return;
    const lista = s.checklist && s.checklist.length ? s.checklist : CHECKLIST_PADRAO.map(item => ({ item, feito: false }));
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Checklist de entrega — ${escapeHtml(s.nome)}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <div id="checklistItens">
        ${lista.map((it, i) => `
          <label style="display:flex;align-items:center;gap:10px;padding:9px 4px;border-bottom:1px solid rgba(255,255,255,0.045);font-size:13.5px;cursor:pointer">
            <input type="checkbox" class="chk-item" data-i="${i}" ${it.feito ? "checked" : ""} style="width:16px;height:16px;flex-shrink:0">
            <span style="${it.feito ? "text-decoration:line-through;color:var(--text-2)" : ""}">${escapeHtml(it.item)}</span>
          </label>`).join("")}
      </div>
      <div class="modal-foot" style="justify-content:space-between">
        <button type="button" class="btn btn-ghost" id="btnTarefasChecklist">Criar tarefas no Kanban p/ pendentes</button>
        <div style="display:flex;gap:10px">
          <button type="button" class="btn btn-ghost" data-close-modal>Fechar</button>
          <button type="button" class="btn btn-primary" id="btnSalvarChecklist">Salvar checklist</button>
        </div>
      </div>
    `);

    document.getElementById("btnSalvarChecklist").addEventListener("click", async () => {
      const novaLista = lista.map((it, i) => ({
        item: it.item,
        feito: document.querySelector(`.chk-item[data-i="${i}"]`).checked,
      }));
      try {
        await fsUpdate(COLLECTION, id, { checklist: novaLista });
        APP_DATA.sistemas = await fsGetAll(COLLECTION);
        render();
        closeModal();
        showToast("Checklist atualizado!");
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar checklist.", "error");
      }
    });

    document.getElementById("btnTarefasChecklist").addEventListener("click", async () => {
      const pendentes = lista.filter(it => !it.feito).map(it => it.item);
      if (!pendentes.length) { showToast("Não há itens pendentes."); return; }
      if (!window.TarefasModule) { showToast("Módulo de tarefas não carregado.", "error"); return; }
      await TarefasModule.criarTarefasDoChecklist(id, s.nome, pendentes);
      closeModal();
      if (window.goToSection) goToSection("tarefas");
    });
  }

  function verAcessos(id) {
    const s = APP_DATA.sistemas.find(x => x.id === id);
    if (!s) return;
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Acessos — ${escapeHtml(s.nome)}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      ${(s.acessos || []).map((a, i) => `
        <div class="alert-item" style="margin-bottom:8px;align-items:flex-start">
          <div style="flex:1">
            <div class="alert-text"><b>${escapeHtml(a.servico || "—")}</b></div>
            <div class="alert-when">Usuário: ${escapeHtml(a.usuario || "—")}</div>
            <div class="alert-when" style="display:flex;align-items:center;gap:8px;margin-top:2px">
              Senha: <span class="senha-mask" id="senha-${i}" data-senha="${escapeHtml(a.senha || "")}">••••••••</span>
              <button class="btn btn-sm btn-ghost" onclick="SistemasModule.toggleSenha(${i})" style="padding:2px 8px">mostrar</button>
            </div>
          </div>
        </div>`).join("") || `<div class="empty-state">Nenhum acesso cadastrado.</div>`}
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-close-modal>Fechar</button>
      </div>
    `);
  }

  function toggleSenha(i) {
    const el = document.getElementById(`senha-${i}`);
    if (!el) return;
    el.textContent = el.textContent === "••••••••" ? el.dataset.senha || "—" : "••••••••";
  }

  function edit(id) {
    const s = APP_DATA.sistemas.find(x => x.id === id);
    if (s) openForm(s);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.sistemas = APP_DATA.sistemas.filter(x => x.id !== id);
    render();
    if (window.DashboardModule) DashboardModule.render();
    showToast("Sistema excluído.");
  }

  return { init, render, edit, remove, openForm, verAcessos, toggleSenha, abrirChecklist, criarComChecklist };
})();
