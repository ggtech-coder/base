// ============================================================
// BASE GG — Utilitários compartilhados
// ============================================================

// Cache compartilhado entre módulos (populado por cada módulo no init)
const APP_DATA = {
  transacoes: [],
  contratos: [],
  clientes: [],
  tarefas: [],
  sistemas: [],
  dominios: [],
  leads: [],
  propostas: [],
  recorrencias: [],
  cobrancas: [],
  chamados: [],
  horas: [],
  metaMensal: 0,
  precos: {},
};

function formatBRL(valor) {
  const n = Number(valor) || 0;
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(dateStr) {
  if (!dateStr) return "—";
  const [y, m, d] = dateStr.split("-");
  if (!d) return dateStr;
  return `${d}/${m}/${y}`;
}

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + "T00:00:00");
  return Math.round((target - today) / 86400000);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function initials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
}

// ---------- Toast ----------
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.transition = "opacity .25s ease";
    el.style.opacity = "0";
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

// ---------- Modal ----------
function openModal(html) {
  const overlay = document.getElementById("modalOverlay");
  const content = document.getElementById("modalContent");
  content.innerHTML = html;
  overlay.classList.add("open");
}
function closeModal() {
  document.getElementById("modalOverlay").classList.remove("open");
  document.getElementById("modalContent").innerHTML = "";
}
document.addEventListener("click", (e) => {
  if (e.target.id === "modalOverlay") closeModal();
  if (e.target.closest("[data-close-modal]")) closeModal();
});

// ---------- Firestore CRUD genérico ----------
async function fsAdd(collection, data) {
  data.criadoEm = firebase.firestore.FieldValue.serverTimestamp();
  return db.collection(collection).add(data);
}
async function fsUpdate(collection, id, data) {
  return db.collection(collection).doc(id).update(data);
}
async function fsDelete(collection, id) {
  return db.collection(collection).doc(id).delete();
}
async function fsGetAll(collection, orderField = "criadoEm", direction = "desc") {
  try {
    const snap = await db.collection(collection).orderBy(orderField, direction).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) {
    // fallback sem orderBy (ex: campo ainda não existe em nenhum doc)
    const snap = await db.collection(collection).get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
}

function confirmDelete(msg = "Tem certeza que deseja excluir? Essa ação não pode ser desfeita.") {
  return window.confirm(msg);
}

// ---------- WhatsApp (lembretes 1 clique) ----------
function onlyDigits(s) { return (s || "").replace(/\D/g, ""); }

// Exportador de CSV genérico, usado em Financeiro, Clientes, Contratos e
// Cobranças — evita repetir a mesma lógica de gerar/baixar o arquivo em
// cada módulo. `linhas` já vem pronto como array de arrays (uma por coluna).
function exportarCsv(nomeArquivo, header, linhas) {
  if (!linhas.length) { showToast("Nada para exportar.", "error"); return; }
  const csv = [header, ...linhas]
    .map(l => l.map(v => String(v ?? "").replace(/;/g, ",").replace(/\n/g, " ")).join(";"))
    .join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${nomeArquivo}-${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("CSV exportado!");
}

// Normaliza nome de cliente pra comparação robusta (evita "não amarrar" por
// causa de espaço extra, acento ou maiúscula/minúscula diferente entre telas).
function normalizeNome(s) {
  return String(s || "")
    .trim()
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // remove acentos
    .replace(/\s+/g, " ");
}
function mesmoCliente(a, b) {
  return normalizeNome(a) !== "" && normalizeNome(a) === normalizeNome(b);
}

function getClientePorNome(nome) {
  if (!nome) return null;
  return (APP_DATA.clientes || []).find(c => mesmoCliente(c.nome, nome)) || null;
}

// Select de cliente padrão (dropdown de verdade, evita erro de digitação que
// quebra a vinculação com Sistemas/Domínios/Cobranças/Contratos).
function clienteSelectHtml(id, valorAtual, { permitirUsoInterno = false, rotuloUsoInterno = "Uso interno GG Tech", placeholder = "— Selecionar cliente —" } = {}) {
  const clientes = APP_DATA.clientes || [];
  const opcoes = clientes.map(cl => `<option value="${escapeHtml(cl.nome)}" ${mesmoCliente(cl.nome, valorAtual) ? "selected" : ""}>${escapeHtml(cl.nome)}</option>`).join("");
  const usoInternoSelecionado = permitirUsoInterno && valorAtual && normalizeNome(valorAtual) === normalizeNome(rotuloUsoInterno);
  return `
    <select class="input" id="${id}">
      <option value="" ${!valorAtual ? "selected" : ""}>${placeholder}</option>
      ${permitirUsoInterno ? `<option value="${escapeHtml(rotuloUsoInterno)}" ${usoInternoSelecionado ? "selected" : ""}>${escapeHtml(rotuloUsoInterno)}</option>` : ""}
      ${opcoes}
    </select>`;
}

function getClientePhone(nome) {
  const c = getClientePorNome(nome);
  return c ? onlyDigits(c.whatsapp) : "";
}

function waLink(phone, message) {
  const digits = onlyDigits(phone);
  const jid = digits.startsWith("55") ? digits : `55${digits}`;
  return `https://wa.me/${jid}?text=${encodeURIComponent(message)}`;
}

// Abre o WhatsApp Web/App já com a mensagem pronta pro cliente (busca telefone pelo nome cadastrado)
function abrirWhatsappCliente(nomeCliente, mensagem) {
  const phone = getClientePhone(nomeCliente);
  if (!phone) {
    showToast(`Cliente "${nomeCliente}" não tem WhatsApp cadastrado.`, "error");
    return;
  }
  window.open(waLink(phone, mensagem), "_blank", "noopener,noreferrer");
}

// ---------- Preços (usado por Propostas: templates + calculadora) ----------
function getPrecos() {
  return Object.assign({
    paginaBase: 900,       // site institucional até 3 páginas
    paginaExtra: 180,      // por página adicional
    ecommerce: 2200,       // adicional para loja virtual
    seoAvancado: 650,      // pacote de SEO avançado
    manutencaoMensal: 150, // mensalidade padrão
    dominioHospedagem: 120,// custo repassado de domínio+hospedagem no 1º ano
    taxaUrgencia: 0.20,    // 20% a mais se for urgente
  }, APP_DATA.precos || {});
}

// ---------- Hash SHA-256 (usado na assinatura eletrônica) ----------
async function sha256Hex(texto) {
  const enc = new TextEncoder().encode(texto || "");
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ---------- IP & Geolocalização (fins jurídicos) ----------
async function obterIPeGeoloc() {
  try {
    const res = await fetch("https://ipapi.co/json/");
    const data = await res.json();
    return {
      ip: data.ip,
      cidade: data.city,
      estado: data.region,
      pais: data.country_name,
      coordenadas: { lat: data.latitude, lng: data.longitude },
      timestamp: new Date().toISOString(),
    };
  } catch (err) {
    console.warn("Erro ao obter IP/Geoloc:", err);
    return {
      ip: "desconhecido",
      cidade: "desconhecida",
      estado: "desconhecido",
      pais: "desconhecido",
      coordenadas: null,
      timestamp: new Date().toISOString(),
    };
  }
}
