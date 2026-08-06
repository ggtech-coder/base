// ============================================================
// BASE GG — Núcleo do app (auth + navegação)
// ============================================================

const SECTION_META = {
  dashboard:  { title: "Dashboard",           sub: "Visão geral do negócio em tempo real" },
  leads:      { title: "Leads",               sub: "Funil comercial — do primeiro contato ao fechamento" },
  propostas:  { title: "Propostas",           sub: "Propostas comerciais com link para o cliente" },
  financeiro: { title: "Financeiro",          sub: "Receitas, despesas e saúde do caixa" },
  contratos:  { title: "Contratos",           sub: "Contratos ativos, pendentes e encerrados — com assinatura eletrônica própria" },
  clientes:   { title: "Clientes",            sub: "Cadastro e histórico de clientes da GG Tech" },
  cobrancas:  { title: "Cobranças",           sub: "Parcelas e mensalidades por cliente, com lembrete de WhatsApp" },
  chamados:   { title: "Chamados",            sub: "Suporte e chamados abertos pelos clientes" },
  tarefas:    { title: "Tarefas",             sub: "Quadro Kanban de tarefas internas" },
  sistemas:   { title: "Sistemas",            sub: "Todos os sistemas desenvolvidos, em um só lugar" },
  dominios:   { title: "Domínios & Hosting",  sub: "Domínios, hospedagens e vencimentos" },
  timesheet:  { title: "Timesheet",           sub: "Cronômetro e lançamento de horas automático" },
  milestones: { title: "Planejamento",        sub: "Milestones e fases de projeto" },
  templates:  { title: "Templates",           sub: "Contratos, propostas e emails reutilizáveis" },
  github:     { title: "GitHub",              sub: "Issues, PRs e status de deploy" },
  configuracoes: { title: "Configurações",    sub: "Meta de faturamento, backup e preferências" },
};

let CURRENT_USER = { uid: null, nome: "", email: "", role: "usuario" };

function goToSection(name) {
  document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".nav-item[data-section]").forEach(n => n.classList.remove("active"));

  document.getElementById(`sec-${name}`).classList.add("active");
  document.querySelector(`.nav-item[data-section="${name}"]`).classList.add("active");

  document.getElementById("pageTitle").textContent = SECTION_META[name].title;
  document.getElementById("pageSub").textContent = SECTION_META[name].sub;

  document.getElementById("sidebar").classList.remove("open");
  window.location.hash = name;
}

function setupNav() {
  document.querySelectorAll(".nav-item[data-section]").forEach(item => {
    item.addEventListener("click", () => goToSection(item.dataset.section));
  });

  document.getElementById("mobileNavToggle").addEventListener("click", () => {
    document.getElementById("sidebar").classList.toggle("open");
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await auth.signOut();
    window.location.href = "index.html";
  });

  document.getElementById("notifBell").addEventListener("click", () => goToSection("dashboard"));

  const hash = window.location.hash.replace("#", "");
  if (hash && SECTION_META[hash]) goToSection(hash);
}

async function bootstrapApp(user) {
  CURRENT_USER.uid = user.uid;
  CURRENT_USER.email = user.email;

  // Busca (ou cria) o perfil do usuário na coleção "usuarios"
  const ref = db.collection("usuarios").doc(user.uid);
  let doc = await ref.get();

  if (!doc.exists) {
    // Primeiro acesso: cria o perfil. O primeiro usuário do sistema vira admin.
    const totalUsers = await db.collection("usuarios").limit(1).get();
    const role = totalUsers.empty ? "admin" : "usuario";
    const novoPerfil = {
      nome: user.email.split("@")[0],
      email: user.email,
      role,
      criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
    };
    await ref.set(novoPerfil);
    doc = await ref.get();
  }

  const data = doc.data();

  if (data.ativo === false) {
    await auth.signOut();
    const screen = document.getElementById("loadingScreen");
    screen.innerHTML = `
      <div style="max-width:420px;text-align:center;padding:20px;color:#f2f5f9;font-family:Inter,sans-serif;">
        <div style="font-size:17px;font-weight:800;margin-bottom:10px;color:#ff5d7a;">Acesso desativado</div>
        <div style="font-size:13.5px;color:#a9b2c3;line-height:1.5;">Seu acesso ao BASE GG foi desativado. Fale com um administrador do sistema.</div>
      </div>`;
    screen.style.background = "#05060a";
    return;
  }

  CURRENT_USER.nome = data.nome || user.email;
  CURRENT_USER.role = data.role || "usuario";

  document.getElementById("userName").textContent = CURRENT_USER.nome;
  document.getElementById("userRole").textContent = CURRENT_USER.role === "admin" ? "Administrador" : "Usuário";
  document.getElementById("userAvatar").textContent = initials(CURRENT_USER.nome);

  if (CURRENT_USER.role !== "admin") {
    document.body.classList.add("role-usuario");
  }

  setupNav();

  document.getElementById("cfgUserInfo").textContent = `${CURRENT_USER.nome} (${CURRENT_USER.email})`;

  // Inicializa os módulos de dados primeiro (populam APP_DATA e renderizam suas seções)
  await Promise.all([
    FinanceiroModule.init(),
    ContratosModule.init(),
    ClientesModule.init(),
    TarefasModule.init(),
    SistemasModule.init(),
    DominiosModule.init(),
    LeadsModule.init(),
    PropostasModule.init(),
    CobrancasModule.init(),
    ChamadosModule.init(),
    TimesheetModule.init(),
    MilestonesModule.init(),
    TemplatesModule.init(),
  ]);

  // Módulos secundários
  AutomacoesModule.init();
  await DashboardsConfigModule.init();
  GitHubModule.init();

  // Alguns módulos (contratos, cobranças, domínios) mostram botões de WhatsApp
  // que dependem do telefone cadastrado em Clientes — como tudo acima carrega
  // em paralelo, redesenha essas telas agora que Clientes já está garantido.
  ContratosModule.render();
  CobrancasModule.render();
  DominiosModule.render();
  if (window.FinanceiroModule && FinanceiroModule.renderCobrancasRecorrentes) FinanceiroModule.renderCobrancasRecorrentes();
  if (window.FinanceiroModule && FinanceiroModule.renderRentabilidade) FinanceiroModule.renderRentabilidade();

  await ConfiguracoesModule.init();

  // Dashboard consome os dados já carregados pelos módulos acima
  await DashboardModule.init();

  document.getElementById("loadingScreen").style.display = "none";
  document.getElementById("appShell").style.display = "flex";

  // ============================================================
  // AUTOMAÇÕES & ALERTAS — Executar a cada minuto
  // ============================================================
  setInterval(() => {
    AutomacoesModule.runAutomacoes();
    CentroAlertas.atualizar();
  }, 60000); // 60 segundos

  // Atualizar alertas logo no início
  CentroAlertas.atualizar();
}

auth.onAuthStateChanged((user) => {
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  bootstrapApp(user).catch(err => {
    console.error("Erro ao inicializar BASE GG:", err);
    const screen = document.getElementById("loadingScreen");
    let hint = "Verifique sua conexão e tente novamente.";
    if (err && err.code === "permission-denied") {
      hint = "Permissão negada pelo Firestore. Confirme se as regras de segurança foram publicadas no console do Firebase (Firestore Database → Regras) e se o banco de dados já foi criado.";
    } else if (err && (err.code === "unavailable" || err.message?.includes("Firestore"))) {
      hint = "Não foi possível conectar ao Firestore. Confirme se o banco de dados foi criado no console do Firebase (Firestore Database → Criar banco de dados).";
    }
    screen.innerHTML = `
      <div style="max-width:420px;text-align:center;padding:20px;color:#f2f5f9;font-family:Inter,sans-serif;">
        <div style="font-size:17px;font-weight:800;margin-bottom:10px;color:#ff5d7a;">Não foi possível carregar o BASE GG</div>
        <div style="font-size:13.5px;color:#a9b2c3;line-height:1.5;margin-bottom:16px;">${hint}</div>
        <div style="font-size:11.5px;color:#6b7386;margin-bottom:18px;word-break:break-all;">Detalhe técnico: ${escapeHtml(err?.message || String(err))}</div>
        <button onclick="location.reload()" style="padding:10px 20px;border-radius:10px;border:none;background:linear-gradient(120deg,#1fae7c,#39ffb0);color:#04120c;font-weight:700;cursor:pointer;">Tentar novamente</button>
      </div>`;
    screen.style.background = "#05060a";
  });
});
