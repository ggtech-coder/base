// ============================================================
// BASE GG — Cronômetro & Timesheet Automático
// ============================================================

const TimesheetModule = (() => {
  const COLLECTION = "timesheet";
  let cronometroAtivo = null;
  let tempoInicio = null;
  let intervalo = null;

  async function init() {
    APP_DATA.timesheet = await fsGetAll(COLLECTION, "data", "desc");
    render();
    bindEvents();
  }

  function bindEvents() {
    const btnIniciar = document.getElementById("btnIniciarCronometro");
    if (btnIniciar) btnIniciar.addEventListener("click", iniciarCronometro);
    const btnParar = document.getElementById("btnPararCronometro");
    if (btnParar) btnParar.addEventListener("click", pararCronometro);
    const btnSalvar = document.getElementById("btnSalvarTimesheet");
    if (btnSalvar) btnSalvar.addEventListener("click", salvarTimesheet);
  }

  function iniciarCronometro() {
    const tarefaSelect = document.getElementById("tsSelTarefa");
    const clienteSelect = document.getElementById("tsSelCliente");
    
    if (!tarefaSelect?.value && !clienteSelect?.value) {
      showToast("Selecione uma tarefa ou cliente.", "error");
      return;
    }

    cronometroAtivo = {
      tarefaId: tarefaSelect?.value || "",
      tarefaTitulo: tarefaSelect?.options[tarefaSelect.selectedIndex]?.text || "Trabalho livre",
      clienteNome: clienteSelect?.value || "",
      dataInicio: new Date(),
    };

    tempoInicio = Date.now();
    
    document.getElementById("btnIniciarCronometro").disabled = true;
    document.getElementById("btnPararCronometro").disabled = false;
    document.getElementById("tsSelTarefa").disabled = true;
    document.getElementById("tsSelCliente").disabled = true;
    
    intervalo = setInterval(() => {
      const elapsed = Math.floor((Date.now() - tempoInicio) / 1000);
      const horas = Math.floor(elapsed / 3600);
      const minutos = Math.floor((elapsed % 3600) / 60);
      const segundos = elapsed % 60;
      document.getElementById("tsCronometro").textContent = 
        `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
    }, 1000);

    showToast("Cronômetro iniciado!");
  }

  function pararCronometro() {
    if (!cronometroAtivo) return;

    clearInterval(intervalo);
    const elapsed = Math.floor((Date.now() - tempoInicio) / 1000);
    const horas = elapsed / 3600;

    cronometroAtivo.horas = parseFloat(horas.toFixed(2));
    cronometroAtivo.dataFim = new Date();

    document.getElementById("btnIniciarCronometro").disabled = false;
    document.getElementById("btnPararCronometro").disabled = true;
    document.getElementById("tsSelTarefa").disabled = false;
    document.getElementById("tsSelCliente").disabled = false;
    document.getElementById("tsCronometro").textContent = `${horas.toFixed(2)}h`;

    showToast("Cronômetro parado. Agora é só apertar 'Lançar horas'!");
  }

  async function salvarTimesheet() {
    if (!cronometroAtivo || cronometroAtivo.horas <= 0) {
      showToast("Inicie e pare o cronômetro antes de salvar.", "error");
      return;
    }

    const payload = {
      tarefaId: cronometroAtivo.tarefaId,
      tarefaTitulo: cronometroAtivo.tarefaTitulo,
      clienteNome: cronometroAtivo.clienteNome,
      horas: cronometroAtivo.horas,
      data: todayISO(),
      dataInicio: cronometroAtivo.dataInicio.toISOString(),
      dataFim: cronometroAtivo.dataFim.toISOString(),
      descricao: document.getElementById("tsDescricao")?.value || "",
    };

    try {
      await fsAdd(COLLECTION, payload);

      // Também lança as horas na coleção "horas" do financeiro (custo interno padrão: R$ 60/h)
      if (payload.clienteNome) {
        await fsAdd("horas", {
          clienteNome: payload.clienteNome,
          descricao: payload.tarefaTitulo,
          data: payload.data,
          horas: payload.horas,
          valorHora: 60, // custo padrão
        });
      }

      showToast(`${payload.horas.toFixed(2)}h lançadas com sucesso!`);
      cronometroAtivo = null;
      document.getElementById("tsCronometro").textContent = "00:00:00";
      document.getElementById("tsDescricao").value = "";
      document.getElementById("tsSelTarefa").value = "";
      document.getElementById("tsSelCliente").value = "";
      
      APP_DATA.timesheet = await fsGetAll(COLLECTION, "data", "desc");
      APP_DATA.horas = await fsGetAll("horas", "data", "desc");
      
      render();
      if (window.FinanceiroModule) FinanceiroModule.renderHoras();
      if (window.FinanceiroModule) FinanceiroModule.renderRentabilidade();
    } catch (err) {
      console.error(err);
      showToast("Erro ao lançar horas.", "error");
    }
  }

  function render() {
    const container = document.getElementById("tsTimesheetList");
    if (!container) return;

    const hoje = todayISO();
    const hojeRegistros = (APP_DATA.timesheet || []).filter(t => t.data === hoje);

    if (!hojeRegistros.length) {
      container.innerHTML = `<div class="empty-state">Nenhuma hora lançada hoje.</div>`;
      return;
    }

    const totalHojas = hojeRegistros.reduce((s, t) => s + Number(t.horas || 0), 0);

    container.innerHTML = `
      <div class="alert-item" style="background:rgba(57,255,176,0.08);margin-bottom:12px">
        <div style="flex:1">
          <div style="font-weight:700;color:var(--green)">Total hoje: ${totalHojas.toFixed(2)}h</div>
        </div>
      </div>
      ${hojeRegistros.map(t => `
        <div class="alert-item" style="margin-bottom:8px">
          <div style="flex:1">
            <div style="font-weight:700">${escapeHtml(t.tarefaTitulo)}</div>
            <div style="font-size:12px;color:var(--text-2)">${escapeHtml(t.clienteNome || "—")} · ${t.horas.toFixed(2)}h</div>
          </div>
        </div>
      `).join("")}
    `;
  }

  return { init, render };
})();
