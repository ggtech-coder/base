// ============================================================
// BASE GG — Integração GitHub
// ============================================================

const GitHubModule = (() => {
  const COLLECTION = "github_config";

  async function init() {
    const config = await getGitHubConfig();
    APP_DATA.github_config = config;
    if (config && config.token) {
      await renderGitHubStatus();
    }
  }

  async function getGitHubConfig() {
    try {
      const doc = await db.collection(COLLECTION).doc("config").get();
      return doc.exists ? doc.data() : null;
    } catch (err) {
      console.error(err);
      return null;
    }
  }

  function openConfigModal() {
    const cfg = APP_DATA.github_config || {};
    
    openModal(`
      <div class="modal-head">
        <h3 class="modal-title">Configuração GitHub</h3>
        <button class="modal-close" data-close-modal>&times;</button>
      </div>
      <form id="githubConfigForm">
        <div class="field">
          <label class="field-label">Token GitHub (Personal Access Token)</label>
          <input class="input" id="ghToken" type="password" value="${cfg.token || ""}" placeholder="ghp_..." required>
          <div style="font-size:11px;color:var(--text-2);margin-top:6px">Gere em: github.com/settings/tokens (escopo: repo, read:user)</div>
        </div>
        <div class="field">
          <label class="field-label">Usuário GitHub</label>
          <input class="input" id="ghUser" value="${cfg.user || ""}" placeholder="seu-usuario" required>
        </div>
        <div class="field">
          <label class="field-label">Repositórios (separado por vírgula)</label>
          <input class="input" id="ghRepos" value="${(cfg.repos || []).join(", ")}" placeholder="nome-projeto-1, nome-projeto-2" required>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-close-modal>Cancelar</button>
          <button type="submit" class="btn btn-primary">Salvar & Testar</button>
        </div>
      </form>
    `);

    document.getElementById("githubConfigForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        token: document.getElementById("ghToken").value,
        user: document.getElementById("ghUser").value,
        repos: document.getElementById("ghRepos").value.split(",").map(r => r.trim()),
      };

      try {
        await db.collection(COLLECTION).doc("config").set(payload);
        APP_DATA.github_config = payload;
        showToast("GitHub configurado!");
        closeModal();
        await renderGitHubStatus();
      } catch (err) {
        console.error(err);
        showToast("Erro ao salvar configuração.", "error");
      }
    });
  }

  async function fetchGitHubData() {
    const cfg = APP_DATA.github_config;
    if (!cfg || !cfg.token || !cfg.user) return null;

    const header = { Authorization: `token ${cfg.token}` };
    const data = {
      issues: [],
      pullRequests: [],
      status: [],
    };

    try {
      for (const repo of cfg.repos) {
        const owner = cfg.user;
        
        // Issues abertas
        const issuesRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/issues?state=open&per_page=10`,
          { headers: header }
        );
        if (issuesRes.ok) {
          const issues = await issuesRes.json();
          data.issues.push(...issues.map(i => ({ repo, ...i })));
        }

        // Pull Requests abertos
        const prsRes = await fetch(
          `https://api.github.com/repos/${owner}/${repo}/pulls?state=open&per_page=5`,
          { headers: header }
        );
        if (prsRes.ok) {
          const prs = await prsRes.json();
          data.pullRequests.push(...prs.map(pr => ({ repo, ...pr })));
        }
      }
    } catch (err) {
      console.error("Erro ao buscar GitHub:", err);
    }

    return data;
  }

  async function renderGitHubStatus() {
    const container = document.getElementById("githubStatusContainer");
    if (!container) return;

    const data = await fetchGitHubData();
    if (!data) {
      container.innerHTML = `<div class="empty-state">GitHub não configurado. Clique no ícone de engrenagem.</div>`;
      return;
    }

    const totalIssues = data.issues.length;
    const totalPRs = data.pullRequests.length;

    container.innerHTML = `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
        <div class="glass card" style="padding:16px;text-align:center">
          <div style="font-size:28px;font-weight:700;color:var(--purple)">${totalIssues}</div>
          <div style="font-size:12px;color:var(--text-2)">Issues abertas</div>
        </div>
        <div class="glass card" style="padding:16px;text-align:center">
          <div style="font-size:28px;font-weight:700;color:var(--blue)">${totalPRs}</div>
          <div style="font-size:12px;color:var(--text-2)">PRs abertas</div>
        </div>
      </div>

      ${data.issues.length ? `
        <div style="margin-bottom:16px">
          <div style="font-size:12px;font-weight:700;color:var(--text-2);text-transform:uppercase;margin-bottom:8px">Issues</div>
          ${data.issues.slice(0, 5).map(i => `
            <a href="${i.html_url}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;background:rgba(160,107,255,0.08);margin-bottom:6px;color:var(--text-0);text-decoration:none">
              <span style="flex:1">
                <div style="font-weight:600;font-size:13px">${escapeHtml(i.title)}</div>
                <div style="font-size:11px;color:var(--text-2)">#${i.number} · ${i.repository_url?.split("/").pop() || i.repo}</div>
              </span>
              <svg style="width:16px;height:16px;opacity:0.6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10M17 7L7 17"/></svg>
            </a>
          `).join("")}
        </div>
      ` : ""}

      ${data.pullRequests.length ? `
        <div>
          <div style="font-size:12px;font-weight:700;color:var(--text-2);text-transform:uppercase;margin-bottom:8px">Pull Requests</div>
          ${data.pullRequests.slice(0, 5).map(pr => `
            <a href="${pr.html_url}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;background:rgba(77,199,255,0.08);margin-bottom:6px;color:var(--text-0);text-decoration:none">
              <span style="flex:1">
                <div style="font-weight:600;font-size:13px">${escapeHtml(pr.title)}</div>
                <div style="font-size:11px;color:var(--text-2)">#${pr.number} · ${pr.repository_url?.split("/").pop() || pr.repo}</div>
              </span>
              <svg style="width:16px;height:16px;opacity:0.6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10M17 7L7 17"/></svg>
            </a>
          `).join("")}
        </div>
      ` : ""}
    `;
  }

  return { init, openConfigModal, renderGitHubStatus };
})();
