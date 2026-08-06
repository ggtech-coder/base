// ============================================================
// BASE GG — Automações & Alertas Inteligentes
// ============================================================

const AutomacoesModule = (() => {
  const COLLECTION = "automacoes_log";

  async function init() {
    APP_DATA.automacoes_log = await fsGetAll(COLLECTION, "data", "desc");
    runAutomacoes();
  }

  // ============================================================
  // RULE 1: Cobrança automática quando contrato fica ATIVO
  // ============================================================
  async function criarCobrancaDeContrato(contrato) {
    if (contrato.statusContrato !== "ativo") return;
    if (!contrato.clienteNome || !contrato.valor) return;

    const jaExiste = (APP_DATA.cobrancas || []).some(c => c.contratoId === contrato.id);
    if (jaExiste) return;

    try {
      const proximoVencimento = new Date();
      proximoVencimento.setDate(proximoVencimento.getDate() + 30);
      
      await fsAdd("cobrancas", {
        clienteNome: contrato.clienteNome,
        descricao: `Fatura ${contrato.tipoServico || "Serviço"}`,
        valor: contrato.valor,
        vencimento: proximoVencimento.toISOString().split("T")[0],
        status: "Pendente",
        recorrente: true,
        contratoId: contrato.id,
      });

      await fsAdd(COLLECTION, {
        tipo: "cobranca_criada",
        descricao: `Cobrança automática criada para contrato ${contrato.id}`,
        data: todayISO(),
        relatedId: contrato.id,
      });

      APP_DATA.cobrancas = await fsGetAll("cobrancas");
      if (window.CobrancasModule) CobrancasModule.render();
    } catch (err) {
      console.error("Erro ao criar cobrança:", err);
    }
  }

  // ============================================================
  // RULE 2: Lead parado há X dias → alertar
  // ============================================================
  function verificarLeadsParados(diasLimite = 7) {
    const leads = APP_DATA.leads || [];
    const alertas = [];
    const agora = new Date();

    leads.forEach(lead => {
      if (lead.statusLead === "fechado" || lead.statusLead === "perdido") return;
      
      const dataCriacao = new Date(lead.criadoEm?.toDate?.() || lead.dataPrimeiro || todayISO());
      const diasPassados = Math.floor((agora - dataCriacao) / (1000 * 60 * 60 * 24));

      if (diasPassados >= diasLimite) {
        alertas.push({
          tipo: "lead_parado",
          lead: lead.nomeCliente,
          diasParado: diasPassados,
          descricao: `Lead "${lead.nomeCliente}" parado há ${diasPassados} dias`,
        });
      }
    });

    return alertas;
  }

  // ============================================================
  // RULE 3: Proposta sem resposta há X dias → alertar
  // ============================================================
  function verificarPropostasVencidas(diasLimite = 7) {
    const propostas = APP_DATA.propostas || [];
    const alertas = [];
    const agora = new Date();

    propostas.forEach(p => {
      if (p.status === "aceita" || p.status === "rejeitada") return;
      
      const dataCriacao = new Date(p.criadoEm?.toDate?.() || p.dataCriacao || todayISO());
      const diasPassados = Math.floor((agora - dataCriacao) / (1000 * 60 * 60 * 24));

      if (diasPassados >= diasLimite) {
        alertas.push({
          tipo: "proposta_vencida",
          proposta: p.clienteNome,
          diasPendente: diasPassados,
          descricao: `Proposta para ${p.clienteNome} sem resposta há ${diasPassados} dias`,
          link: `#propostas/${p.id}`,
        });
      }
    });

    return alertas;
  }

  // ============================================================
  // RULE 4: Cobrança vencida → alertar
  // ============================================================
  function verificarCobrancasVencidas() {
    const cobrancas = APP_DATA.cobrancas || [];
    const alertas = [];

    cobrancas.forEach(c => {
      if (c.status === "Pago") return;
      const dias = daysUntil(c.vencimento);
      if (dias !== null && dias < 0) {
        alertas.push({
          tipo: "cobranca_vencida",
          cliente: c.clienteNome,
          valor: c.valor,
          diasAtrasado: Math.abs(dias),
          descricao: `${c.clienteNome}: ${c.descricao} — ${Math.abs(dias)} dias atrasado`,
        });
      }
    });

    return alertas;
  }

  // ============================================================
  // RULE 5: Receita abaixo da meta mensal
  // ============================================================
  function verificarMetaMensal() {
    const metaMensal = APP_DATA.metaMensal || 0;
    if (!metaMensal) return [];

    const mes = new Date().toISOString().slice(0, 7);
    const receitaMes = (APP_DATA.transacoes || [])
      .filter(t => t.tipo === "receita" && t.status === "pago" && (t.data || "").startsWith(mes))
      .reduce((s, t) => s + Number(t.valor || 0), 0);

    const pctMeta = (receitaMes / metaMensal) * 100;
    const falta = metaMensal - receitaMes;

    if (pctMeta < 50) {
      return [{
        tipo: "meta_critica",
        descricao: `Receita ${pctMeta.toFixed(0)}% da meta — faltam R$ ${falta.toFixed(2)}`,
        severidade: "alta",
      }];
    } else if (pctMeta < 80) {
      return [{
        tipo: "meta_aviso",
        descricao: `Receita ${pctMeta.toFixed(0)}% da meta — faltam R$ ${falta.toFixed(2)}`,
        severidade: "media",
      }];
    }
    return [];
  }

  // ============================================================
  // RULE 6: Tarefa em "doing" há X dias → alertar (risco de atraso)
  // ============================================================
  function verificarTarefasEmAndamento(diasLimite = 3) {
    const tarefas = APP_DATA.tarefas || [];
    const alertas = [];
    const agora = new Date();

    tarefas.forEach(t => {
      if (t.coluna !== "doing") return;
      
      const dataCriacao = new Date(t.criadoEm?.toDate?.() || todayISO());
      const diasPassados = Math.floor((agora - dataCriacao) / (1000 * 60 * 60 * 24));

      if (diasPassados >= diasLimite) {
        const prazoAlerta = t.prazo ? ` — prazo ${formatDate(t.prazo)}` : "";
        alertas.push({
          tipo: "tarefa_longa",
          tarefa: t.titulo,
          diasAndamento: diasPassados,
          descricao: `"${t.titulo}" em andamento há ${diasPassados} dias${prazoAlerta}`,
        });
      }
    });

    return alertas;
  }

  // ============================================================
  // MASTER: Coletar todos os alertas
  // ============================================================
  function coletarTodosAlertasVivos() {
    const todos = [
      ...verificarLeadsParados(7),
      ...verificarPropostasVencidas(7),
      ...verificarCobrancasVencidas(),
      ...verificarMetaMensal(),
      ...verificarTarefasEmAndamento(3),
    ];

    return todos.sort((a, b) => {
      const severidadeMap = { alta: 0, media: 1, baixa: 2 };
      return (severidadeMap[a.severidade] || 2) - (severidadeMap[b.severidade] || 2);
    });
  }

  async function runAutomacoes() {
    // RULE 1: Criar cobrança de contratos novos assinados
    (APP_DATA.contratos || []).forEach(c => {
      if (c.statusContrato === "ativo") {
        criarCobrancaDeContrato(c);
      }
    });
  }

  return { init, coletarTodosAlertasVivos, runAutomacoes, criarCobrancaDeContrato };
})();
