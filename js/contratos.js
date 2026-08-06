// ============================================================
// BASE GG — Módulo Contratos
// Assinatura eletrônica própria (com trilha de auditoria) +
// integração automática com Propostas (origem) e Sistemas (destino).
// ============================================================

const ContratosModule = (() => {
  const COLLECTION = "contratos";

  async function init() {
    APP_DATA.contratos = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovoContrato").addEventListener("click", () => openForm());
    document.getElementById("ctSearch").addEventListener("input", render);
    document.getElementById("ctFilterStatus").addEventListener("change", render);
    document.getElementById("btnExportarContratosCsv").addEventListener("click", exportCsv);
  }

  const STATUS_LABEL = { ativo: "Ativo", pendente: "Pendente assinatura", encerrado: "Encerrado" };

  function exportCsv() {
    const rows = getFiltered();
    const header = ["Cliente", "Serviço", "Valor", "Início", "Vencimento", "Status", "Assinado em"];
    const linhas = rows.map(c => [
      c.clienteNome || "", c.tipoServico || "", String(c.valor || 0).replace(".", ","),
      formatDate(c.dataInicio), formatDate(c.dataVencimento),
      STATUS_LABEL[c.statusContrato] || c.statusContrato || "", c.dataAssinatura ? formatDate(c.dataAssinatura) : "",
    ]);
    exportarCsv("base-gg-contratos", header, linhas);
  }

  function statusBadge(c) {
    const map = {
      ativo: '<span class="badge badge-green">Ativo</span>',
      pendente: '<span class="badge badge-amber">Pendente assinatura</span>',
      encerrado: '<span class="badge badge-gray">Encerrado</span>',
    };
    let html = map[c.statusContrato] || map.pendente;
    if (c.dataAssinatura) {
      html += `<div style="font-size:11px;color:var(--text-2);margin-top:3px">Assinado em ${formatDate(c.dataAssinatura)}</div>`;
    }
    return html;
  }

  function getFiltered() {
    const q = (document.getElementById("ctSearch")?.value || "").toLowerCase();
    const status = document.getElementById("ctFilterStatus")?.value || "";
    return APP_DATA.contratos.filter(c => {
      const matchQ = !q || (c.clienteNome || "").toLowerCase().includes(q) || (c.tipoServico || "").toLowerCase().includes(q);
      const matchStatus = !status || c.statusContrato === status;
      return matchQ && matchStatus;
    });
  }

  function assinaturaUrl(id) {
    const base = window.location.href.replace(/app\.html.*$/, "");
    return `${base}assinatura.html?contrato=${encodeURIComponent(id)}`;
  }

  function verificacaoUrl(assinaturaId) {
    const base = window.location.href.replace(/app\.html.*$/, "");
    return `${base}verificar.html?id=${encodeURIComponent(assinaturaId)}`;
  }

  function colunaAssinatura(c) {
    if (c.assinaturaId) {
      return `<a class="btn btn-sm btn-ghost" href="${verificacaoUrl(c.assinaturaId)}" target="_blank" rel="noopener noreferrer">✓ Ver comprovante</a>`;
    }
    if (!c.conteudoContrato) {
      return `<span style="font-size:11.5px;color:var(--text-2)">Adicione o texto do contrato para habilitar</span>`;
    }
    if (c.statusContrato !== "pendente") {
      return "—";
    }
    const btns = [
      `<button class="btn btn-sm btn-ghost" onclick="ContratosModule.copiarLinkAssinatura('${c.id}')">Copiar link</button>`,
      `<a class="btn btn-sm btn-ghost" href="${assinaturaUrl(c.id)}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>`,
    ];
    if (getClientePhone(c.clienteNome)) {
      btns.push(`<button class="btn btn-sm btn-ghost" onclick="ContratosModule.enviarAssinaturaWhatsapp('${c.id}')">WhatsApp</button>`);
    }
    btns.push(`<button class="btn btn-sm btn-ghost" onclick="ContratosModule.verificarStatusAssinatura('${c.id}')" title="Buscar se o cliente já assinou">🔄</button>`);
    return btns.join(" ");
  }

  function colunaLembrete(c) {
    const dias = daysUntil(c.dataVencimento);
    if (c.statusContrato !== "ativo" || dias === null || dias > 15) return "—";
    if (!getClientePhone(c.clienteNome)) return `<span style="font-size:11px;color:var(--text-2)">Sem WhatsApp</span>`;
    const label = dias < 0 ? "Vencido" : `Vence em ${dias}d`;
    return `<button class="btn btn-sm ${dias < 0 ? "btn-primary" : "btn-ghost"}" onclick="ContratosModule.enviarLembreteVencimento('${c.id}')" title="Abrir WhatsApp com aviso pronto">${label} · WhatsApp</button>`;
  }

  function render() {
    const table = document.getElementById("ctTable");
    const rows = getFiltered();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Serviço</th><th>Valor</th><th>Início</th><th>Vencimento</th><th>Status</th><th>Assinatura</th><th>Lembrete</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="9"><div class="empty-state">Nenhum contrato cadastrado ainda.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(c => `
      <tr>
        <td style="font-weight:700">${escapeHtml(c.clienteNome)}</td>
        <td>${escapeHtml(c.tipoServico || "—")}</td>
        <td>${formatBRL(c.valor)}</td>
        <td>${formatDate(c.dataInicio)}</td>
        <td>${formatDate(c.dataVencimento)}</td>
        <td>${statusBadge(c)}</td>
        <td>${colunaAssinatura(c)}</td>
        <td>${colunaLembrete(c)}</td>
        <td class="row-actions">
          ${c.statusContrato === "ativo" && !c.sistemaGeradoId ? `<button class="icon-btn" onclick="ContratosModule.criarSistemaVinculado('${c.id}')" title="Criar sistema vinculado com checklist de entrega"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg></button>` : ""}
          <button class="icon-btn" onclick="ContratosModule.edit('${c.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="ContratosModule.remove('${c.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function gerarTextoContratoPadrao(c) {
    const hoje = new Date().toLocaleDateString("pt-BR");
    return `CONTRATO DE PRESTAÇÃO DE SERVIÇOS

CONTRATANTE: ${c.clienteNome || "[cliente]"}
CONTRATADA: GG Tech

OBJETO: ${c.tipoServico || "[descrever o serviço]"}
VALOR: ${formatBRL(c.valor || 0)}
DATA DE INÍCIO: ${c.dataInicio ? formatDate(c.dataInicio) : hoje}
${c.dataVencimento ? `VIGÊNCIA/RENOVAÇÃO: ${formatDate(c.dataVencimento)}` : ""}

CONDIÇÕES: ${c.observacoes || c.condicoesOrigem || "A combinar entre as partes."}

Ao assinar eletronicamente este documento, o CONTRATANTE declara ter lido e concordado com todos os termos acima.`;
  }

  function openForm(existing = null) {
    const isEdit = !!existing;
    const c = existing || { statusContrato: "pendente", dataInicio: todayISO() };
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar contrato" : "Novo contrato"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="ctForm">
        <div class="field">
          <label class="field-label">Cliente</label>
          <input class="input" id="ctCliente" list="listaClientes" value="${escapeHtml(c.clienteNome || "")}" placeholder="Nome do cliente" required>
          <datalist id="listaClientes">${(APP_DATA.clientes || []).map(cl => `<option value="${escapeHtml(cl.nome)}">`).join("")}</datalist>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Serviço / Escopo</label>
            <input class="input" id="ctServico" value="${escapeHtml(c.tipoServico || "")}" placeholder="Ex: Site institucional">
          </div>
          <div class="field">
            <label class="field-label">Valor (R$)</label>
            <input class="input" id="ctValor" type="number" step="0.01" min="0" value="${c.valor || ""}">
          </div>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Data de início</label>
            <input class="input" id="ctInicio" type="date" value="${c.dataInicio || ""}">
          </div>
          <div class="field">
            <label class="field-label">Vencimento / Renovação</label>
            <input class="input" id="ctVencimento" type="date" value="${c.dataVencimento || ""}">
          </div>
        </div>
        <div class="field">
          <label class="field-label">Status</label>
          <select class="input" id="ctStatus">
            <option value="pendente" ${c.statusContrato === "pendente" ? "selected" : ""}>Pendente assinatura</option>
            <option value="ativo" ${c.statusContrato === "ativo" ? "selected" : ""}>Ativo</option>
            <option value="encerrado" ${c.statusContrato === "encerrado" ? "selected" : ""}>Encerrado</option>
          </select>
          ${c.assinaturaId ? `<p style="font-size:11.5px;color:var(--text-2);margin-top:6px">⚠️ Este contrato já foi assinado eletronicamente — mudar o status manualmente aqui não invalida o comprovante de assinatura já registrado.</p>` : ""}
        </div>
        <div class="field">
          <label class="field-label" style="display:flex;justify-content:space-between;align-items:center">
            <span>Texto do contrato (usado na assinatura eletrônica)</span>
            <button type="button" class="btn btn-sm btn-ghost" id="btnGerarTextoContrato">Gerar automático</button>
          </label>
          <textarea class="input" id="ctConteudo" rows="6" placeholder="Cole aqui o texto completo do contrato, ou clique em 'Gerar automático'.">${escapeHtml(c.conteudoContrato || "")}</textarea>
          <p style="font-size:11.5px;color:var(--text-2);margin-top:6px">Preencher este campo habilita o link público de assinatura eletrônica (equivalente ao Autentique, com nome, CPF, data/hora, IP e hash do documento registrados).</p>
        </div>
        <div class="field">
          <label class="field-label">Link de contrato externo (Autentique ou outro, opcional)</label>
          <input class="input" id="ctLink" type="url" value="${escapeHtml(c.linkAutentique || "")}" placeholder="https://app.autentique.com.br/...">
        </div>
        <div class="field">
          <label class="field-label">Observações</label>
          <textarea class="input" id="ctObs" rows="2">${escapeHtml(c.observacoes || "")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Criar contrato"}</button>
        </div>
      </form>
    `);

    document.getElementById("btnGerarTextoContrato").addEventListener("click", () => {
      const rascunho = {
        clienteNome: document.getElementById("ctCliente").value.trim(),
        tipoServico: document.getElementById("ctServico").value.trim(),
        valor: parseFloat(document.getElementById("ctValor").value) || 0,
        dataInicio: document.getElementById("ctInicio").value,
        dataVencimento: document.getElementById("ctVencimento").value,
        observacoes: document.getElementById("ctObs").value.trim(),
      };
      document.getElementById("ctConteudo").value = gerarTextoContratoPadrao(rascunho);
    });

    document.getElementById("ctForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const statusAnterior = c.statusContrato;
      const payload = {
        clienteNome: document.getElementById("ctCliente").value.trim(),
        tipoServico: document.getElementById("ctServico").value.trim(),
        valor: parseFloat(document.getElementById("ctValor").value) || 0,
        dataInicio: document.getElementById("ctInicio").value,
        dataVencimento: document.getElementById("ctVencimento").value,
        statusContrato: document.getElementById("ctStatus").value,
        conteudoContrato: document.getElementById("ctConteudo").value.trim(),
        linkAutentique: document.getElementById("ctLink").value.trim(),
        observacoes: document.getElementById("ctObs").value.trim(),
      };
      try {
        let id = existing?.id;
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Contrato atualizado!");
        } else {
          const ref = await fsAdd(COLLECTION, payload);
          id = ref.id;
          showToast("Contrato criado!");
        }
        closeModal();
        APP_DATA.contratos = await fsGetAll(COLLECTION);
        render();
        if (window.DashboardModule) DashboardModule.render();

        if (payload.statusContrato === "ativo" && statusAnterior !== "ativo") {
          offerCriarSistema(id);
        }
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar contrato.", "error");
      }
    });
  }

  // ---------- Integração: Proposta aceita -> Contrato automático ----------
  async function criarAPartirDaProposta(proposta) {
    const total = (proposta.itens || []).reduce((s, it) => s + Number(it.valor || 0), 0);
    const tipoServico = (proposta.itens || []).map(it => it.descricao).join(" + ");
    const payload = {
      clienteNome: proposta.clienteNome,
      tipoServico,
      valor: total,
      dataInicio: todayISO(),
      dataVencimento: "",
      statusContrato: "pendente",
      observacoes: proposta.condicoes || "",
      condicoesOrigem: proposta.condicoes || "",
      propostaOrigemId: proposta.id,
    };
    payload.conteudoContrato = gerarTextoContratoPadrao(payload);
    try {
      const ref = await fsAdd(COLLECTION, payload);
      APP_DATA.contratos = await fsGetAll(COLLECTION);
      if (window.PropostasModule) await PropostasModule.marcarContratoGerado(proposta.id, ref.id);
      if (window.goToSection) goToSection("contratos");
      render();
      if (window.DashboardModule) DashboardModule.render();
      showToast("Contrato gerado a partir da proposta! Já pode enviar o link de assinatura.");
    } catch (err) {
      console.error(err);
      showToast("Erro ao gerar contrato a partir da proposta.", "error");
    }
  }

  // ---------- Assinatura eletrônica ----------
  function copiarLinkAssinatura(id) {
    const url = assinaturaUrl(id);
    navigator.clipboard.writeText(url).then(() => {
      showToast("Link de assinatura copiado!");
    }).catch(() => showToast(url, "error"));
  }

  function enviarAssinaturaWhatsapp(id) {
    const c = APP_DATA.contratos.find(x => x.id === id);
    if (!c) return;
    const msg = `Olá, ${c.clienteNome}! Seu contrato com a GG Tech (${c.tipoServico || "serviço"}) já está pronto para assinatura eletrônica. Assine pelo link abaixo:\n${assinaturaUrl(id)}`;
    abrirWhatsappCliente(c.clienteNome, msg);
  }

  function enviarLembreteVencimento(id) {
    const c = APP_DATA.contratos.find(x => x.id === id);
    if (!c) return;
    const dias = daysUntil(c.dataVencimento);
    const msg = dias < 0
      ? `Olá, ${c.clienteNome}! Passando para avisar que o contrato de "${c.tipoServico || "serviço"}" venceu em ${formatDate(c.dataVencimento)}. Podemos renovar?`
      : `Olá, ${c.clienteNome}! Passando para lembrar que o contrato de "${c.tipoServico || "serviço"}" vence em ${dias} dia(s) (${formatDate(c.dataVencimento)}). Qualquer coisa é só chamar!`;
    abrirWhatsappCliente(c.clienteNome, msg);
  }

  // Confere no Firestore se a assinatura pública já foi concluída (o admin
  // pode não estar com a tela aberta no momento em que o cliente assina).
  async function verificarStatusAssinatura(id) {
    try {
      const doc = await db.collection(COLLECTION).doc(id).get();
      if (!doc.exists) return;
      const atualizado = { id: doc.id, ...doc.data() };
      const idx = APP_DATA.contratos.findIndex(x => x.id === id);
      if (idx > -1) APP_DATA.contratos[idx] = atualizado;
      render();
      if (atualizado.statusContrato === "ativo" && atualizado.assinaturaId) {
        showToast(`${atualizado.clienteNome} já assinou eletronicamente!`);
        if (!atualizado.sistemaGeradoId) offerCriarSistema(id);
      } else {
        showToast("Ainda sem assinatura registrada.");
      }
    } catch (err) {
      console.error(err);
      showToast("Erro ao verificar status.", "error");
    }
  }

  // ---------- Integração: Contrato ativo -> Sistema com checklist ----------
  function offerCriarSistema(contratoId) {
    if (window.confirm("Contrato ativo! Deseja criar automaticamente o registro do Sistema (com o checklist de entrega padrão)?")) {
      criarSistemaVinculado(contratoId);
    }
  }

  async function criarSistemaVinculado(contratoId) {
    const c = APP_DATA.contratos.find(x => x.id === contratoId);
    if (!c) return;
    if (!window.SistemasModule) { showToast("Módulo de sistemas não carregado.", "error"); return; }
    const sistemaId = await SistemasModule.criarComChecklist({
      nome: `${c.clienteNome} — ${c.tipoServico || "Sistema"}`,
      clienteNome: c.clienteNome,
      contratoId: c.id,
    });
    if (sistemaId) {
      await fsUpdate(COLLECTION, contratoId, { sistemaGeradoId: sistemaId });
      APP_DATA.contratos = await fsGetAll(COLLECTION);
      render();
      if (window.goToSection) goToSection("sistemas");
    }
  }

  function edit(id) {
    const c = APP_DATA.contratos.find(x => x.id === id);
    if (c) openForm(c);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.contratos = APP_DATA.contratos.filter(x => x.id !== id);
    render();
    if (window.DashboardModule) DashboardModule.render();
    showToast("Contrato excluído.");
  }

  return {
    init, render, edit, remove, openForm,
    criarAPartirDaProposta, copiarLinkAssinatura, enviarAssinaturaWhatsapp,
    enviarLembreteVencimento, verificarStatusAssinatura, criarSistemaVinculado,
  };
})();
