// ============================================================
// BASE GG — Módulo Propostas comerciais
// Templates por nicho + calculadora rápida + geração automática
// de contrato quando a proposta é marcada como "Aceita".
// ============================================================

const PropostasModule = (() => {
  const COLLECTION = "propostas";

  const TEMPLATES = {
    clinica: {
      label: "Clínica estética",
      itens: [
        { descricao: "Site institucional (até 6 páginas) com identidade visual", valor: 2200 },
        { descricao: "Formulário de agendamento/contato integrado ao WhatsApp", valor: 350 },
        { descricao: "Galeria de procedimentos + antes/depois", valor: 300 },
        { descricao: "SEO local (Google Meu Negócio + palavras-chave da região)", valor: 500 },
        { descricao: "Domínio + hospedagem (1º ano)", valor: 120 },
        { descricao: "Manutenção mensal", valor: 150 },
      ],
      condicoes: "50% na aprovação da proposta, 50% na entrega. Prazo estimado de 15 dias úteis. Manutenção mensal cobrada a partir do 2º mês.",
    },
    advocacia: {
      label: "Advocacia",
      itens: [
        { descricao: "Site institucional sóbrio (até 5 páginas: Home, Áreas de atuação, Sobre, Blog, Contato)", valor: 2000 },
        { descricao: "Área de artigos/blog jurídico (SEO de conteúdo)", valor: 400 },
        { descricao: "Formulário de consulta com LGPD (termo de consentimento)", valor: 300 },
        { descricao: "Domínio + hospedagem (1º ano)", valor: 120 },
        { descricao: "Manutenção mensal", valor: 150 },
      ],
      condicoes: "50% na aprovação da proposta, 50% na entrega. Prazo estimado de 12 dias úteis.",
    },
    odontologia: {
      label: "Odontologia",
      itens: [
        { descricao: "Site institucional (até 6 páginas) com especialidades e equipe", valor: 2100 },
        { descricao: "Botão de agendamento via WhatsApp fixo", valor: 200 },
        { descricao: "SEO local (Google Meu Negócio + palavras-chave da região)", valor: 500 },
        { descricao: "Domínio + hospedagem (1º ano)", valor: 120 },
        { descricao: "Manutenção mensal", valor: 150 },
      ],
      condicoes: "50% na aprovação da proposta, 50% na entrega. Prazo estimado de 15 dias úteis.",
    },
    institucional: {
      label: "Site institucional genérico",
      itens: [
        { descricao: "Site institucional (até 5 páginas)", valor: 1800 },
        { descricao: "SEO básico (meta tags, sitemap, robots.txt)", valor: 300 },
        { descricao: "Domínio + hospedagem (1º ano)", valor: 120 },
        { descricao: "Manutenção mensal", valor: 150 },
      ],
      condicoes: "50% na aprovação da proposta, 50% na entrega. Prazo estimado de 10 dias úteis.",
    },
    ecommerce: {
      label: "E-commerce / loja virtual",
      itens: [
        { descricao: "Loja virtual completa (catálogo, carrinho, checkout)", valor: 4200 },
        { descricao: "Integração com meio de pagamento", valor: 600 },
        { descricao: "SEO avançado para produtos", valor: 650 },
        { descricao: "Domínio + hospedagem (1º ano)", valor: 120 },
        { descricao: "Manutenção mensal", valor: 250 },
      ],
      condicoes: "50% na aprovação da proposta, 30% na entrega da loja funcional, 20% após o primeiro pedido de teste. Prazo estimado de 25 dias úteis.",
    },
  };

  async function init() {
    APP_DATA.propostas = await fsGetAll(COLLECTION);
    render();
    bindEvents();
  }

  function bindEvents() {
    document.getElementById("btnNovaProposta").addEventListener("click", () => openForm());
    document.getElementById("prSearch").addEventListener("input", render);
    const btnCalc = document.getElementById("btnCalculadoraProposta");
    if (btnCalc) btnCalc.addEventListener("click", () => openCalculadora());
  }

  function statusBadge(status) {
    const map = {
      rascunho: '<span class="badge badge-gray">Rascunho</span>',
      enviada: '<span class="badge badge-blue">Enviada</span>',
      aceita: '<span class="badge badge-green">Aceita</span>',
      recusada: '<span class="badge badge-red">Recusada</span>',
    };
    return map[status] || map.rascunho;
  }

  function proposalUrl(id) {
    const base = window.location.href.replace(/app\.html.*$/, "");
    return `${base}proposta.html?id=${encodeURIComponent(id)}`;
  }

  function verificacaoUrl(assinaturaId) {
    const base = window.location.href.replace(/app\.html.*$/, "");
    return `${base}verificar.html?id=${encodeURIComponent(assinaturaId)}`;
  }

  function getFiltered() {
    const q = (document.getElementById("prSearch")?.value || "").toLowerCase();
    return APP_DATA.propostas.filter(p => !q || (p.clienteNome || "").toLowerCase().includes(q));
  }

  function totalDaProposta(p) {
    return (p.itens || []).reduce((s, it) => s + Number(it.valor || 0), 0);
  }

  function render() {
    const table = document.getElementById("prTable");
    const rows = getFiltered();
    table.querySelector("thead").innerHTML = `<tr><th>Cliente</th><th>Itens</th><th>Total</th><th>Status</th><th>Link</th><th></th></tr>`;
    if (!rows.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="6"><div class="empty-state">Nenhuma proposta criada ainda.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = rows.map(p => `
      <tr>
        <td style="font-weight:700">${escapeHtml(p.clienteNome)}</td>
        <td>${(p.itens || []).length} item(ns)</td>
        <td>${formatBRL(totalDaProposta(p))}</td>
        <td>${statusBadge(p.status)}${p.assinaturaId ? `<div style="margin-top:4px"><a href="${verificacaoUrl(p.assinaturaId)}" target="_blank" rel="noopener noreferrer" class="badge badge-purple" style="text-decoration:none">✓ Assinada por ${escapeHtml(p.assinanteNome || "")}</a></div>` : ""}</td>
        <td>
          <button class="btn btn-sm btn-ghost" onclick="PropostasModule.copyLink('${p.id}')">Copiar link</button>
          <a class="btn btn-sm btn-ghost" href="${proposalUrl(p.id)}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
          ${getClientePhone(p.clienteNome) ? `<button class="btn btn-sm btn-ghost" onclick="PropostasModule.enviarWhatsapp('${p.id}')" title="Enviar link por WhatsApp">WhatsApp</button>` : ""}
        </td>
        <td class="row-actions">
          ${p.status === "aceita" && !p.contratoGeradoId ? `<button class="icon-btn" onclick="PropostasModule.gerarContrato('${p.id}')" title="Gerar contrato a partir desta proposta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/></svg></button>` : ""}
          <button class="icon-btn" onclick="PropostasModule.edit('${p.id}')" title="Editar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
          <button class="icon-btn" onclick="PropostasModule.remove('${p.id}')" title="Excluir">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6"/></svg>
          </button>
        </td>
      </tr>`).join("");
  }

  function copyLink(id) {
    const url = proposalUrl(id);
    navigator.clipboard.writeText(url).then(() => {
      showToast("Link copiado! Já pode mandar pro cliente.");
    }).catch(() => {
      showToast(url, "error");
    });
  }

  function enviarWhatsapp(id) {
    const p = APP_DATA.propostas.find(x => x.id === id);
    if (!p) return;
    const msg = `Olá, ${p.clienteNome}! Segue o link da sua proposta comercial com a GG Tech:\n${proposalUrl(id)}\n\nQualquer dúvida, é só chamar por aqui.`;
    abrirWhatsappCliente(p.clienteNome, msg);
  }

  function itensToText(itens) {
    return (itens || []).map(it => `${it.descricao} - ${it.valor}`).join("\n");
  }

  function parseItensText(text) {
    return text.split("\n").map(l => l.trim()).filter(Boolean).map(line => {
      const idx = line.lastIndexOf(" - ");
      if (idx === -1) return { descricao: line, valor: 0 };
      return { descricao: line.slice(0, idx).trim(), valor: parseFloat(line.slice(idx + 3).replace(",", ".")) || 0 };
    });
  }

  function openForm(existing = null, prefill = null) {
    const isEdit = !!existing;
    const p = existing || prefill || { status: "rascunho", validadeDias: 7 };
    const statusAnterior = existing ? existing.status : null;
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${isEdit ? "Editar proposta" : "Nova proposta"}</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="prForm">
        ${!isEdit ? `
        <div class="field">
          <label class="field-label">Usar template por nicho (opcional)</label>
          <select class="input" id="prTemplate">
            <option value="">— Selecionar template —</option>
            ${Object.entries(TEMPLATES).map(([key, t]) => `<option value="${key}">${t.label}</option>`).join("")}
          </select>
        </div>` : ""}
        <div class="field">
          <label class="field-label">Cliente</label>
          <input class="input" id="prCliente" list="listaClientesPr" value="${escapeHtml(p.clienteNome || "")}" required>
          <datalist id="listaClientesPr">${(APP_DATA.clientes || []).map(cl => `<option value="${escapeHtml(cl.nome)}">`).join("")}</datalist>
        </div>
        <div class="field">
          <label class="field-label">Itens da proposta (um por linha: descrição - valor)</label>
          <textarea class="input" id="prItens" rows="5" placeholder="Site institucional 5 páginas - 2500&#10;Manutenção mensal - 150" required>${escapeHtml(itensToText(p.itens))}</textarea>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Validade (dias)</label>
            <input class="input" id="prValidade" type="number" min="1" value="${p.validadeDias || 7}">
          </div>
          <div class="field">
            <label class="field-label">Status</label>
            <select class="input" id="prStatus">
              <option value="rascunho" ${p.status === "rascunho" ? "selected" : ""}>Rascunho</option>
              <option value="enviada" ${p.status === "enviada" ? "selected" : ""}>Enviada</option>
              <option value="aceita" ${p.status === "aceita" ? "selected" : ""}>Aceita</option>
              <option value="recusada" ${p.status === "recusada" ? "selected" : ""}>Recusada</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label class="field-label">Condições / observações</label>
          <textarea class="input" id="prCondicoes" rows="2" placeholder="Ex: 50% na aprovação, 50% na entrega. Prazo de 15 dias úteis.">${escapeHtml(p.condicoes || "")}</textarea>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">${isEdit ? "Salvar alterações" : "Criar proposta"}</button>
        </div>
      </form>
    `);

    const tplSelect = document.getElementById("prTemplate");
    if (tplSelect) {
      tplSelect.addEventListener("change", () => {
        const tpl = TEMPLATES[tplSelect.value];
        if (!tpl) return;
        document.getElementById("prItens").value = itensToText(tpl.itens);
        document.getElementById("prCondicoes").value = tpl.condicoes;
        showToast(`Template "${tpl.label}" aplicado — ajuste os valores se precisar.`);
      });
    }

    document.getElementById("prForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const novoStatus = document.getElementById("prStatus").value;
      const payload = {
        clienteNome: document.getElementById("prCliente").value.trim(),
        itens: parseItensText(document.getElementById("prItens").value),
        validadeDias: parseInt(document.getElementById("prValidade").value) || 7,
        status: novoStatus,
        condicoes: document.getElementById("prCondicoes").value.trim(),
      };
      try {
        let id = existing?.id;
        if (isEdit) {
          await fsUpdate(COLLECTION, existing.id, payload);
          showToast("Proposta atualizada!");
        } else {
          const ref = await fsAdd(COLLECTION, payload);
          id = ref.id;
          showToast("Proposta criada!");
        }
        closeModal();
        APP_DATA.propostas = await fsGetAll(COLLECTION);
        render();
        if (!isEdit) copyLink(id);

        if (novoStatus === "aceita" && statusAnterior !== "aceita") {
          offerGerarContrato(id);
        }
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar proposta.", "error");
      }
    });
  }

  function offerGerarContrato(id) {
    if (window.confirm("Proposta marcada como Aceita! Deseja gerar o contrato automaticamente (cliente, valor e itens já preenchidos)?")) {
      gerarContrato(id);
    }
  }

  function gerarContrato(id) {
    const p = APP_DATA.propostas.find(x => x.id === id);
    if (!p) return;
    if (!window.ContratosModule) { showToast("Módulo de contratos não carregado.", "error"); return; }
    ContratosModule.criarAPartirDaProposta(p);
  }

  function openCalculadora() {
    const preco = getPrecos();
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Calculadora rápida de proposta</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="calcForm">
        <div class="two-col">
          <div class="field">
            <label class="field-label">Quantas páginas o site tem?</label>
            <input class="input" id="calcPaginas" type="number" min="1" value="5">
          </div>
          <div class="field">
            <label class="field-label">Prazo é urgente?</label>
            <select class="input" id="calcUrgente"><option value="nao">Não</option><option value="sim">Sim (+${Math.round(preco.taxaUrgencia * 100)}%)</option></select>
          </div>
        </div>
        <div class="field checkbox-row" style="display:flex;gap:18px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="calcEcommerce"> Tem e-commerce/loja virtual</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="calcSeo"> SEO avançado</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="calcManutencao" checked> Manutenção mensal</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="calcDominio" checked> Domínio + hospedagem (1º ano)</label>
        </div>
        <div class="glass card" style="margin-top:4px;padding:16px 18px">
          <div style="font-size:12px;color:var(--text-2);text-transform:uppercase;font-weight:700;margin-bottom:8px">Itens sugeridos</div>
          <div id="calcItensPreview" style="font-size:13px;line-height:1.7;color:var(--text-1)"></div>
          <div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:1px solid var(--border)">
            <b>Total sugerido</b><b id="calcTotal" style="font-size:18px">R$ 0,00</b>
          </div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Fechar</button>
          <button type="button" class="btn btn-primary" id="btnUsarValorCalc">Usar nesta proposta</button>
        </div>
      </form>
    `);

    function itensCalculados() {
      const paginas = Math.max(1, parseInt(document.getElementById("calcPaginas").value) || 1);
      const urgente = document.getElementById("calcUrgente").value === "sim";
      const itens = [];
      const paginasExtras = Math.max(0, paginas - 3);
      itens.push({ descricao: `Site institucional (${paginas} página${paginas === 1 ? "" : "s"})`, valor: preco.paginaBase + paginasExtras * preco.paginaExtra });
      if (document.getElementById("calcEcommerce").checked) itens.push({ descricao: "E-commerce / loja virtual", valor: preco.ecommerce });
      if (document.getElementById("calcSeo").checked) itens.push({ descricao: "SEO avançado", valor: preco.seoAvancado });
      if (document.getElementById("calcDominio").checked) itens.push({ descricao: "Domínio + hospedagem (1º ano)", valor: preco.dominioHospedagem });
      if (document.getElementById("calcManutencao").checked) itens.push({ descricao: "Manutenção mensal", valor: preco.manutencaoMensal });
      if (urgente) {
        const subtotal = itens.reduce((s, it) => s + it.valor, 0);
        itens.push({ descricao: "Taxa de urgência (prazo reduzido)", valor: Math.round(subtotal * preco.taxaUrgencia) });
      }
      return itens;
    }

    function atualizarPreview() {
      const itens = itensCalculados();
      const total = itens.reduce((s, it) => s + it.valor, 0);
      document.getElementById("calcItensPreview").innerHTML = itens.map(it => `<div style="display:flex;justify-content:space-between"><span>${escapeHtml(it.descricao)}</span><span>${formatBRL(it.valor)}</span></div>`).join("");
      document.getElementById("calcTotal").textContent = formatBRL(total);
    }

    document.getElementById("calcForm").addEventListener("input", atualizarPreview);
    atualizarPreview();

    document.getElementById("btnUsarValorCalc").addEventListener("click", () => {
      const itens = itensCalculados();
      closeModal();
      openForm(null, { status: "rascunho", validadeDias: 7, itens });
      showToast("Valores da calculadora aplicados — só falta escolher o cliente.");
    });
  }

  function edit(id) {
    const p = APP_DATA.propostas.find(x => x.id === id);
    if (p) openForm(p);
  }

  async function remove(id) {
    if (!confirmDelete()) return;
    await fsDelete(COLLECTION, id);
    APP_DATA.propostas = APP_DATA.propostas.filter(x => x.id !== id);
    render();
    showToast("Proposta excluída.");
  }

  async function marcarContratoGerado(propostaId, contratoId) {
    await fsUpdate(COLLECTION, propostaId, { contratoGeradoId: contratoId });
    APP_DATA.propostas = await fsGetAll(COLLECTION);
    render();
  }

  return { init, render, edit, remove, openForm, copyLink, enviarWhatsapp, gerarContrato, marcarContratoGerado, openCalculadora };
})();
