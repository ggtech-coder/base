// ============================================================
// BASE GG — Módulo Configurações (meta de faturamento + preços +
// backup + minha senha + usuários e permissões)
// ============================================================

const ConfiguracoesModule = (() => {
  const CONFIG_DOC = db.collection("config").doc("geral");
  const USUARIOS_COLLECTION = "usuarios";
  let usuarios = [];

  async function init() {
    try {
      const doc = await CONFIG_DOC.get();
      const data = doc.exists ? doc.data() : {};
      APP_DATA.metaMensal = Number(data.metaMensal || 0);
      APP_DATA.precos = data.precos || {};
    } catch (e) {
      APP_DATA.metaMensal = 0;
      APP_DATA.precos = {};
    }
    document.getElementById("cfgMeta").value = APP_DATA.metaMensal || "";
    preencherCamposPrecos();
    bindEvents();
    await carregarUsuarios();
  }

  function preencherCamposPrecos() {
    const p = getPrecos();
    const map = {
      cfgPrecoPaginaBase: p.paginaBase,
      cfgPrecoPaginaExtra: p.paginaExtra,
      cfgPrecoEcommerce: p.ecommerce,
      cfgPrecoSeo: p.seoAvancado,
      cfgPrecoManutencao: p.manutencaoMensal,
      cfgPrecoDominio: p.dominioHospedagem,
      cfgPrecoUrgencia: Math.round(p.taxaUrgencia * 100),
    };
    Object.entries(map).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
  }

  function bindEvents() {
    document.getElementById("btnSalvarMeta").addEventListener("click", salvarMeta);
    document.getElementById("btnBackup").addEventListener("click", gerarBackup);
    const btnPrecos = document.getElementById("btnSalvarPrecos");
    if (btnPrecos) btnPrecos.addEventListener("click", salvarPrecos);
    document.getElementById("btnTrocarSenha").addEventListener("click", trocarSenha);
    const btnNovoUsuario = document.getElementById("btnNovoUsuario");
    if (btnNovoUsuario) btnNovoUsuario.addEventListener("click", abrirNovoUsuario);
  }

  async function salvarMeta() {
    const valor = parseFloat(document.getElementById("cfgMeta").value) || 0;
    try {
      await CONFIG_DOC.set({ metaMensal: valor }, { merge: true });
      APP_DATA.metaMensal = valor;
      showToast("Meta salva!");
      if (window.DashboardModule) DashboardModule.render();
    } catch (err) {
      console.error(err);
      showToast("Erro ao salvar meta.", "error");
    }
  }

  async function salvarPrecos() {
    const precos = {
      paginaBase: parseFloat(document.getElementById("cfgPrecoPaginaBase").value) || 0,
      paginaExtra: parseFloat(document.getElementById("cfgPrecoPaginaExtra").value) || 0,
      ecommerce: parseFloat(document.getElementById("cfgPrecoEcommerce").value) || 0,
      seoAvancado: parseFloat(document.getElementById("cfgPrecoSeo").value) || 0,
      manutencaoMensal: parseFloat(document.getElementById("cfgPrecoManutencao").value) || 0,
      dominioHospedagem: parseFloat(document.getElementById("cfgPrecoDominio").value) || 0,
      taxaUrgencia: (parseFloat(document.getElementById("cfgPrecoUrgencia").value) || 0) / 100,
    };
    try {
      await CONFIG_DOC.set({ precos }, { merge: true });
      APP_DATA.precos = precos;
      showToast("Preços salvos! Já valem para novos templates e para a calculadora.");
    } catch (err) {
      console.error(err);
      showToast("Erro ao salvar preços.", "error");
    }
  }

  function gerarBackup() {
    const backup = {
      geradoEm: new Date().toISOString(),
      metaMensal: APP_DATA.metaMensal,
      precos: APP_DATA.precos,
      transacoes: APP_DATA.transacoes,
      contratos: APP_DATA.contratos,
      clientes: APP_DATA.clientes,
      leads: APP_DATA.leads,
      propostas: APP_DATA.propostas,
      tarefas: APP_DATA.tarefas,
      sistemas: APP_DATA.sistemas,
      dominios: APP_DATA.dominios,
      cobrancas: APP_DATA.cobrancas,
      chamados: APP_DATA.chamados,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `base-gg-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup baixado!");
  }

  // ---------- Minha senha ----------
  async function trocarSenha() {
    const atual = document.getElementById("cfgSenhaAtual").value;
    const nova = document.getElementById("cfgSenhaNova").value;
    if (!atual || !nova) { showToast("Preencha a senha atual e a nova.", "error"); return; }
    if (nova.length < 6) { showToast("A nova senha precisa ter pelo menos 6 caracteres.", "error"); return; }
    try {
      const user = auth.currentUser;
      const cred = firebase.auth.EmailAuthProvider.credential(user.email, atual);
      await user.reauthenticateWithCredential(cred);
      await user.updatePassword(nova);
      document.getElementById("cfgSenhaAtual").value = "";
      document.getElementById("cfgSenhaNova").value = "";
      showToast("Senha atualizada com sucesso!");
    } catch (err) {
      console.error(err);
      const msg = err.code === "auth/wrong-password" ? "Senha atual incorreta." : "Erro ao trocar a senha.";
      showToast(msg, "error");
    }
  }

  // ---------- Usuários e permissões ----------
  async function carregarUsuarios() {
    try {
      const snap = await db.collection(USUARIOS_COLLECTION).orderBy("criadoEm", "asc").get();
      usuarios = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      try {
        const snap = await db.collection(USUARIOS_COLLECTION).get();
        usuarios = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      } catch (err) {
        usuarios = [];
      }
    }
    renderUsuarios();
  }

  function renderUsuarios() {
    const table = document.getElementById("cfgUsuariosTable");
    if (!table) return;
    table.querySelector("thead").innerHTML = `<tr><th>Nome</th><th>E-mail</th><th>Permissão</th><th>Status</th><th></th></tr>`;
    if (!usuarios.length) {
      table.querySelector("tbody").innerHTML = `<tr><td colspan="5"><div class="empty-state">Nenhum usuário encontrado.</div></td></tr>`;
      return;
    }
    table.querySelector("tbody").innerHTML = usuarios.map(u => {
      const souEu = u.id === CURRENT_USER.uid;
      const inativo = u.ativo === false;
      return `
      <tr>
        <td style="display:flex;align-items:center;gap:10px;font-weight:700">
          <span class="avatar" style="width:28px;height:28px;font-size:11px">${initials(u.nome || u.email)}</span>
          ${escapeHtml(u.nome || "—")} ${souEu ? '<span class="badge badge-blue" style="margin-left:4px">Você</span>' : ""}
        </td>
        <td>${escapeHtml(u.email || "—")}</td>
        <td>
          <select class="input" style="padding:6px 10px;font-size:12.5px" onchange="ConfiguracoesModule.mudarPermissao('${u.id}', this.value)" ${souEu ? "disabled title='Não é possível mudar sua própria permissão'" : ""}>
            <option value="usuario" ${u.role !== "admin" ? "selected" : ""}>Usuário</option>
            <option value="admin" ${u.role === "admin" ? "selected" : ""}>Administrador</option>
          </select>
        </td>
        <td>${inativo ? '<span class="badge badge-gray">Inativo</span>' : '<span class="badge badge-green">Ativo</span>'}</td>
        <td class="row-actions">
          <button class="btn btn-sm btn-ghost" onclick="ConfiguracoesModule.reenviarReset('${escapeHtml(u.email || "")}')" title="Enviar e-mail de redefinição de senha">Redefinir senha</button>
          ${!souEu ? `<button class="btn btn-sm btn-ghost" onclick="ConfiguracoesModule.toggleAtivo('${u.id}')">${inativo ? "Reativar" : "Desativar"}</button>` : ""}
        </td>
      </tr>`;
    }).join("");
  }

  async function mudarPermissao(uid, novaRole) {
    if (uid === CURRENT_USER.uid) { showToast("Você não pode mudar sua própria permissão.", "error"); return; }
    try {
      await db.collection(USUARIOS_COLLECTION).doc(uid).update({ role: novaRole });
      showToast("Permissão atualizada!");
      await carregarUsuarios();
    } catch (err) {
      console.error(err);
      showToast("Erro ao atualizar permissão (só administradores podem fazer isso).", "error");
    }
  }

  async function toggleAtivo(uid) {
    const u = usuarios.find(x => x.id === uid);
    if (!u) return;
    const novoAtivo = u.ativo === false;
    try {
      await db.collection(USUARIOS_COLLECTION).doc(uid).update({ ativo: novoAtivo });
      showToast(novoAtivo ? "Usuário reativado." : "Usuário desativado — ele perde acesso ao sistema no próximo login.");
      await carregarUsuarios();
    } catch (err) {
      console.error(err);
      showToast("Erro ao atualizar status do usuário.", "error");
    }
  }

  async function reenviarReset(email) {
    if (!email) { showToast("Este usuário não tem e-mail cadastrado.", "error"); return; }
    try {
      await auth.sendPasswordResetEmail(email);
      showToast(`E-mail de redefinição enviado para ${email}.`);
    } catch (err) {
      console.error(err);
      showToast("Erro ao enviar e-mail de redefinição.", "error");
    }
  }

  function abrirNovoUsuario() {
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Novo usuário</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="novoUsuarioForm">
        <div class="field">
          <label class="field-label">Nome</label>
          <input class="input" id="nuNome" required>
        </div>
        <div class="field">
          <label class="field-label">E-mail</label>
          <input class="input" id="nuEmail" type="email" required>
        </div>
        <div class="two-col">
          <div class="field">
            <label class="field-label">Senha inicial (mín. 6 caracteres)</label>
            <input class="input" id="nuSenha" type="password" minlength="6" required>
          </div>
          <div class="field">
            <label class="field-label">Permissão</label>
            <select class="input" id="nuRole">
              <option value="usuario" selected>Usuário</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
        </div>
        <p style="font-size:11.5px;color:var(--text-2);margin:0 0 8px">A pessoa poderá trocar essa senha depois em "Minha senha", ou você pode enviar um e-mail de redefinição a qualquer momento.</p>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">Criar usuário</button>
        </div>
      </form>
    `);

    document.getElementById("novoUsuarioForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const nome = document.getElementById("nuNome").value.trim();
      const email = document.getElementById("nuEmail").value.trim();
      const senha = document.getElementById("nuSenha").value;
      const role = document.getElementById("nuRole").value;
      try {
        // Cria a conta em um app Firebase SECUNDÁRIO, isolado da sessão atual —
        // assim criar um usuário novo não desloga quem está logado agora
        // (truque 100% client-side, funciona no plano gratuito Spark).
        const nomeApp = `criarUsuario-${Date.now()}`;
        const appSecundario = firebase.initializeApp(firebaseConfig, nomeApp);
        try {
          const cred = await appSecundario.auth().createUserWithEmailAndPassword(email, senha);
          await db.collection(USUARIOS_COLLECTION).doc(cred.user.uid).set({
            nome, email, role, ativo: true,
            criadoEm: firebase.firestore.FieldValue.serverTimestamp(),
          });
          await appSecundario.auth().signOut();
        } finally {
          await appSecundario.delete();
        }
        closeModal();
        showToast(`Usuário "${nome}" criado!`);
        await carregarUsuarios();
      } catch (err) {
        console.error(err);
        const msg = err.code === "auth/email-already-in-use" ? "Já existe uma conta com esse e-mail." : "Erro ao criar usuário.";
        showToast(msg, "error");
      }
    });
  }

  return { init, salvarMeta, gerarBackup, salvarPrecos, trocarSenha, mudarPermissao, toggleAtivo, reenviarReset, abrirNovoUsuario };
})();
