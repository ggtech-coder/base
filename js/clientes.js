// ============================================================
// BASE GG — Módulo Clientes (CRM)
// ============================================================

const ClientesModule = (() => {
  const COLLECTION = "clientes";

  async function init() {
    APP_DATA.clientes = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovoCliente").addEventListener("click", () => openForm());
    document.getElementById("clSearch").addEventListener("input", render);
    document.getElementById("btnExportarClientesCsv").addEventListener("click", exportCsv);
  }

  function exportCsv() {
    const rows = getFiltered();
    const header = ["Nome", "Empresa", "E-mail", "WhatsApp", "Contratos", "Sistemas", "Domínios", "Observações"];
    const linhas = rows.map(c => [
      c.nome || "", c.empresa || "", c.email || "", c.whatsapp || "",
      contratosDoCliente(c.nome).length, sistemasDoCliente(c.nome).length, dominiosDoCliente(c.nome).length,
      c.observacoes || "",
    ]);
    exportarCsv("base-gg-clientes", header, linhas);
  }

  function getFiltered() {
    const q = (document.getElementById("clSearch")?.value || "").toLowerCase();
    return APP_DATA.clientes.filter(c =>
      !q || (c.nome || "").toLowerCase().includes(q) || (c.empresa || "").toLowerCase().includes(q)
    );
  }

  function contratosDoCliente(nome) {
    return (APP_DATA.contratos || []).filter(c => mesmoCliente(c.clienteNome, nome));
  }

  function render() {
    const table = document.getElementById("clTable");
    const rows = getFiltered();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Empresa</th><th>Contato</th><th>Contratos</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="5"><div class="empty-state">Nenhum cliente cadastrado ainda.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(c => {
      const qtdContratos = contratosDoCliente(c.nome).length;
      return `
      <tr>
        <td style="display:flex;align-items:center;gap:10px;font-weight:700">
          <span class="user-chip"><span class="avatar" style="width:28px;height:28px;font-size:11px">${initials(c.nome)}</span></span>
          ${escapeHtml(c.nome)}
        </td>
        <td>${escapeHtml(c.empresa || "—")}</td>
        <td>
          ${c.whatsapp ? `<a href="https://wa.me/${c.whatsapp.replace(/\D/g,"")}" target="_blank" rel="noopener noreferrer" class="badge badge-green">WhatsApp</a>` : ""}
          ${c.email ? `<div style="color:var(--text-1);font-size:12px;margin-top:4px">${escapeHtml(c.email)}</div>` : ""}
        </td>
        <td><span class="badge badge-blue">${qtdContratos} contrato${qtdContratos === 1 ? "" : "s"}</span></td>
        <td class="row-actions">
          <button class="icon-btn" onclick="ClientesModule.verDetalhes('${c.id}')" title="Ver tudo deste cliente">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="icon-btn" onclick="ClientesModule.edit('${c.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="ClientesModule.remove('${c.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`;
    }).join("");
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const c = existing || {};
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar cliente" : "Novo cliente"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="clForm">
        <div class="two-col">
          <div class="field">
            <label class="field-label">Nome</label>
            <input class="input" id="clNome" value="${escapeHtml(c.nome || "")}" required>
          </div>
          <div class="field">
            <label class="field-label">Empresa</label>
            <input class="input" id="clEmpresa" value="${escapeHtml(c.empresa || "")}">
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">E-mail</label>
            <input class="input" id="clEmail" type="email" value="${escapeHtml(c.email || "")}">
          </div>
          <div class="field">
            <label class="field-label">WhatsApp (só números)</label>
            <input class="input" id="clWhats" value="${escapeHtml(c.whatsapp || "")}" placeholder="5511999999999">
          </div>
        </div>
        <div class="field">
          <label class="field-label">Endereço</label>
          <input class="input" id="clEndereco" value="${escapeHtml(c.endereco || "")}">
        </div>
        <div class="field">
          <label class="field-label">Observações</label>
          <textarea class="input" id="clObs" rows="2">${escapeHtml(c.observacoes || "")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Adicionar cliente"}</button>
        </div>
      </form>
    `);

    document.getElementById("clForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        nome: document.getElementById("clNome").value.trim(),
        empresa: document.getElementById("clEmpresa").value.trim(),
        email: document.getElementById("clEmail").value.trim(),
        whatsapp: document.getElementById("clWhats").value.trim(),
        endereco: document.getElementById("clEndereco").value.trim(),
        observacoes: document.getElementById("clObs").value.trim(),
      };
      try {
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Cliente atualizado!");
        } else {
          await fsAdd(COLLECTION, payload);
          showToast("Cliente adicionado!");
        }
        closeModal();
        APP_DATA.clientes = await fsGetAll(COLLECTION);
        render();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar cliente.", "error");
      }
    });
  }

  function sistemasDoCliente(nome) {
    return (APP_DATA.sistemas || []).filter(s => mesmoCliente(s.clienteNome, nome));
  }

  function dominiosDoCliente(nome) {
    return (APP_DATA.dominios || []).filter(d => mesmoCliente(d.clienteNome, nome));
  }

  function cobrancasDoCliente(nome) {
    return (APP_DATA.cobrancas || []).filter(c => mesmoCliente(c.clienteNome, nome));
  }

  function verDetalhes(id) {
    const c = APP_DATA.clientes.find(x => x.id === id);
    if (!c) return;
    const contratos = contratosDoCliente(c.nome);
    const sistemas = sistemasDoCliente(c.nome);
    const dominios = dominiosDoCliente(c.nome);
    const cobrancas = cobrancasDoCliente(c.nome);
    const totalFaturado = contratos.reduce((s, ct) => s + Number(ct.valor || 0), 0);

    const statusMap = { ativo: '<span class="badge badge-green">Ativo</span>', pendente: '<span class="badge badge-amber">Pendente</span>', encerrado: '<span class="badge badge-gray">Encerrado</span>' };
    const statusSisMap = { ativo: '<span class="badge badge-green">Ativo</span>', manutencao: '<span class="badge badge-amber">Manutenção</span>', descontinuado: '<span class="badge badge-gray">Descontinuado</span>' };

    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${escapeHtml(c.nome)}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <div style="display:flex;gap:16px;margin-bottom:18px;flex-wrap:wrap">
        <span class="badge badge-blue">${formatBRL(totalFaturado)} faturados</span>
        <span class="badge badge-gray">${contratos.length} contrato(s)</span>
        <span class="badge badge-gray">${sistemas.length} sistema(s)</span>
        <span class="badge badge-gray">${dominios.length} domínio(s)</span>
        <span class="badge badge-gray">${cobrancas.length} cobrança(s)</span>
      </div>

      <div style="font-size:12px;color:var(--text-2);text-transform:uppercase;font-weight:700;letter-spacing:.4px;margin-bottom:8px">Contratos</div>
      ${contratos.length ? contratos.map(ct => `
        <div class="alert-item" style="margin-bottom:8px">
          <div style="flex:1">
            <div class="alert-text"><b>${escapeHtml(ct.tipoServico || "Serviço")}</b> — ${formatBRL(ct.valor)}</div>
            <div class="alert-when">${statusMap[ct.statusContrato] || ""} ${ct.linkAutentique ? `· <a href="${escapeHtml(ct.linkAutentique)}" target="_blank" rel="noopener noreferrer" style="color:var(--green)">Autentique ↗</a>` : ""}</div>
          </div>
        </div>`).join("") : `<div class="empty-state" style="padding:14px">Nenhum contrato ainda</div>`}

      <div style="font-size:12px;color:var(--text-2);text-transform:uppercase;font-weight:700;letter-spacing:.4px;margin:16px 0 8px">Sistemas</div>
      ${sistemas.length ? sistemas.map(s => `
        <div class="alert-item" style="margin-bottom:8px">
          <div style="flex:1">
            <div class="alert-text"><b>${escapeHtml(s.nome)}</b></div>
            <div class="alert-when">${statusSisMap[s.status] || ""} ${s.url ? `· <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--green)">Abrir ↗</a>` : ""}</div>
          </div>
        </div>`).join("") : `<div class="empty-state" style="padding:14px">Nenhum sistema vinculado</div>`}

      <div style="font-size:12px;color:var(--text-2);text-transform:uppercase;font-weight:700;letter-spacing:.4px;margin:16px 0 8px">Domínios</div>
      ${dominios.length ? dominios.map(d => `
        <div class="alert-item" style="margin-bottom:8px">
          <div style="flex:1">
            <div class="alert-text"><b>${escapeHtml(d.dominio)}</b></div>
            <div class="alert-when">Vence em ${formatDate(d.dataVencimento)}</div>
          </div>
        </div>`).join("") : `<div class="empty-state" style="padding:14px">Nenhum domínio vinculado</div>`}

      <div style="font-size:12px;color:var(--text-2);text-transform:uppercase;font-weight:700;letter-spacing:.4px;margin:16px 0 8px">Cobranças</div>
      ${cobrancas.length ? cobrancas.map(cb => `
        <div class="alert-item" style="margin-bottom:8px">
          <div style="flex:1">
            <div class="alert-text"><b>${escapeHtml(cb.descricao)}</b> — ${formatBRL(cb.valor)}</div>
            <div class="alert-when">${cb.status === "Pago" ? '<span class="badge badge-green">Pago</span>' : (daysUntil(cb.vencimento) < 0 ? '<span class="badge badge-red">Atrasada</span>' : '<span class="badge badge-amber">Pendente</span>')} · vence ${formatDate(cb.vencimento)}</div>
          </div>
        </div>`).join("") : `<div class="empty-state" style="padding:14px">Nenhuma cobrança vinculada</div>`}

      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-close-modal>Fechar</button>
      </div>
    `);
  }

  function edit(id) {
    const c = APP_DATA.clientes.find(x => x.id === id);
    if (c) openForm(c);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.clientes = APP_DATA.clientes.filter(x => x.id !== id);
    render();
    showToast("Cliente excluído.");
  }

  return { init, render, edit, remove, openForm, verDetalhes };
})();
