/* =========================================================
   BASE GG — Robô de avisos via WhatsApp (grátis, Baileys)
   =========================================================
   Adaptado para o schema do BASE GG (cobranças/domínios referenciam
   o cliente pelo campo "clienteNome", igual ao resto do sistema —
   não por ID).

   O que este arquivo faz:
   1. Conecta no WhatsApp usando o número que você escanear no QR Code
      (biblioteca Baileys — usa o WhatsApp Web "por baixo", de graça,
      sem precisar de conta comercial nem aprovação da Meta).
   2. Conecta no mesmo Firestore do BASE GG (usando a chave de serviço
      admin, que enxerga tudo, ignorando as regras do firestore.rules).
   3. De tempos em tempos (CRON_SCHEDULE):
        a) Varre "cobrancas" e respeita o lembrete configurado em CADA
           cobrança (campo "lembretes": antesDia / noDia / atraso) —
           definido na tela de Cobranças do painel. Cobranças antigas
           sem esse campo continuam se comportando como antes (avisa
           quando atrasar).
        b) Varre "dominios" e avisa quando entrar no período de
           antecedência configurado em cada domínio (campo
           "lembreteAntecedenciaDias", também definido no painel),
           desde que "avisoWhatsappAutomatico" não esteja desligado.

   IMPORTANTE: este processo precisa ficar rodando o tempo todo (24h)
   em algum computador/servidor — ele NÃO roda dentro do GitHub Pages,
   porque GitHub Pages só serve arquivos estáticos e não executa
   Node.js. Veja o README.md desta pasta para as opções de onde rodar
   isso de graça.
   ========================================================= */

const path = require('path');
const fs = require('fs');
const cron = require('node-cron');
const admin = require('firebase-admin');
const P = require('pino');
const qrcode = require('qrcode-terminal');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require('@whiskeysockets/baileys');

// ---------------------------------------------------------
// CONFIGURAÇÕES — ajuste aqui se quiser
// ---------------------------------------------------------
const SERVICE_ACCOUNT_PATH = path.join(__dirname, 'serviceAccountKey.json');
const AUTH_FOLDER = path.join(__dirname, 'auth_info_baileys');

// Roda a checagem às 9h e às 15h todo dia. Formato cron: min hora dia mes diaSemana
const CRON_SCHEDULE = process.env.CRON_SCHEDULE || '0 9,15 * * *';

// Não reenviar o MESMO aviso de atraso (cobrança ou domínio) em menos que esse intervalo (em dias)
const NOTIFY_INTERVAL_DIAS = parseInt(process.env.NOTIFY_INTERVAL_DIAS || '3', 10);

// Espera entre cada mensagem enviada (ms) — evita parecer "robô" enviando em massa
const DELAY_ENTRE_MENSAGENS_MS = 4000;

// Se true, roda uma checagem assim que o robô conectar (além do cron)
const RODAR_AO_CONECTAR = true;

// ---------------------------------------------------------
// Validações de arquivo de configuração
// ---------------------------------------------------------
if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error('\n❌ Não encontrei o arquivo serviceAccountKey.json nesta pasta.');
  console.error('   Veja o README.md: Firebase Console > Configurações do projeto >');
  console.error('   Contas de serviço > Gerar nova chave privada, e salve o arquivo');
  console.error('   baixado como "serviceAccountKey.json" dentro de whatsapp-bot/.\n');
  process.exit(1);
}

// ---------------------------------------------------------
// Firebase Admin (Firestore)
// ---------------------------------------------------------
const serviceAccount = require(SERVICE_ACCOUNT_PATH);
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

// ---------------------------------------------------------
// Utilitários
// ---------------------------------------------------------
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

function hojeISO() {
  return new Date().toISOString().slice(0, 10);
}

// Positivo = falta X dias pra vencer. Zero = vence hoje. Negativo = já venceu há X dias.
function diasAteVencimento(dataISO) {
  if (!dataISO) return null;
  const hoje = new Date(hojeISO() + 'T00:00:00');
  const alvo = new Date(dataISO + 'T00:00:00');
  if (isNaN(alvo.getTime())) return null;
  return Math.round((alvo - hoje) / (1000 * 60 * 60 * 24));
}

function fmtMoney(v) {
  const n = parseFloat(v) || 0;
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function fmtDataBR(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

// Transforma qualquer telefone digitado (com parênteses, traço, espaço,
// com ou sem +55, com ou sem 9º dígito) no JID que o Baileys precisa:
// "55DDDNUMERO@s.whatsapp.net"
function telefoneParaJid(telefoneBruto) {
  if (!telefoneBruto) return null;
  let digitos = String(telefoneBruto).replace(/\D/g, '');
  if (!digitos) return null;

  // remove zero de discagem local, se algum cliente cadastrou "0 (11)..."
  digitos = digitos.replace(/^0+/, '');

  // já vem com código do país?
  if (digitos.startsWith('55') && digitos.length >= 12) {
    // ok, mantém
  } else {
    // assume Brasil se não tiver DDI
    digitos = '55' + digitos;
  }

  // 55 + DDD(2) + numero(8 ou 9) => tamanho válido: 12 ou 13
  if (digitos.length < 12 || digitos.length > 13) {
    return null; // número mal formatado, não arrisca mandar errado
  }

  return `${digitos}@s.whatsapp.net`;
}

function montarMensagemCobranca(cliente, cobranca, diasAte) {
  const nome = cliente?.nome || 'Cliente';
  const descricao = cobranca?.descricao || 'sua parcela';
  const valor = fmtMoney(cobranca?.valor);
  const vencimento = fmtDataBR(cobranca?.vencimento);

  if (diasAte < 0) {
    const atrasoDias = Math.abs(diasAte);
    return (
      `Olá, ${nome}! 👋\n\n` +
      `Passando para lembrar que *${descricao}* no valor de *${valor}*, ` +
      `com vencimento em *${vencimento}*, ainda consta em aberto ` +
      `(${atrasoDias} dia${atrasoDias === 1 ? '' : 's'} de atraso).\n\n` +
      `Se o pagamento já foi feito, pode desconsiderar esta mensagem. ` +
      `Qualquer dúvida, estamos à disposição.\n\n` +
      `— GG Tech`
    );
  }
  if (diasAte === 0) {
    return (
      `Olá, ${nome}! 👋\n\n` +
      `Passando para lembrar que *${descricao}* no valor de *${valor}* vence *hoje* (${vencimento}).\n\n` +
      `Qualquer dúvida, estamos à disposição.\n\n— GG Tech`
    );
  }
  return (
    `Olá, ${nome}! 👋\n\n` +
    `Passando para lembrar que *${descricao}* no valor de *${valor}* vence amanhã (${vencimento}).\n\n` +
    `Qualquer dúvida, estamos à disposição.\n\n— GG Tech`
  );
}

function montarMensagemDominio(cliente, dominio, diasAte) {
  const nome = cliente?.nome || dominio?.clienteNome || 'tudo bem';
  const dom = dominio?.dominio || 'seu domínio';
  const vencimento = fmtDataBR(dominio?.dataVencimento);
  if (diasAte < 0) {
    return (
      `Olá, ${nome}! 👋\n\n` +
      `O domínio *${dom}* venceu em ${vencimento}. Vamos providenciar a renovação para não correr o risco de sair do ar?\n\n— GG Tech`
    );
  }
  return (
    `Olá, ${nome}! 👋\n\n` +
    `Passando para lembrar que o domínio *${dom}* vence em ${diasAte} dia${diasAte === 1 ? '' : 's'} (${vencimento}). ` +
    `Posso providenciar a renovação?\n\n— GG Tech`
  );
}

// ---------------------------------------------------------
// Cache de clientes (evita ficar buscando o mesmo cliente várias vezes)
// ---------------------------------------------------------
function criarClientesCache() {
  const cache = new Map();
  return async function getClientePorNome(nome) {
    if (!nome) return null;
    const chave = nome.trim().toLowerCase();
    if (cache.has(chave)) return cache.get(chave);
    const snap = await db.collection('clientes').where('nome', '==', nome).limit(1).get();
    const cliente = snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
    cache.set(chave, cliente);
    return cliente;
  };
}

// ---------------------------------------------------------
// Checagem de cobranças (respeita o lembrete configurado em cada uma)
// ---------------------------------------------------------
async function checarCobrancasEEnviar(sock, getClientePorNome) {
  console.log(`\n[${new Date().toLocaleString('pt-BR')}] Checando cobranças...`);

  let cobrancasSnap;
  try {
    cobrancasSnap = await db.collection('cobrancas').get();
  } catch (err) {
    console.error('Erro ao ler "cobrancas" no Firestore:', err.message);
    return;
  }

  let enviadas = 0;

  for (const doc of cobrancasSnap.docs) {
    const cobranca = { id: doc.id, ...doc.data() };
    if (cobranca.status === 'Pago') continue;

    const diasAte = diasAteVencimento(cobranca.vencimento);
    if (diasAte === null) continue;

    // Cobrança sem configuração de lembrete (criada antes desse recurso)
    // continua se comportando como antes: só avisa quando atrasar.
    const cfg = cobranca.lembretes || { antesDia: false, noDia: false, atraso: true };

    const jaEnviados = cobranca.whatsappLembretesEnviados || {};
    let deveEnviar = false;
    let tipo = null;

    if (diasAte === 1 && cfg.antesDia && jaEnviados.antesDia !== cobranca.vencimento) {
      deveEnviar = true; tipo = 'antesDia';
    } else if (diasAte === 0 && cfg.noDia && jaEnviados.noDia !== cobranca.vencimento) {
      deveEnviar = true; tipo = 'noDia';
    } else if (diasAte < 0 && cfg.atraso) {
      // atraso pode repetir a cada NOTIFY_INTERVAL_DIAS dias
      if (cobranca.whatsappNotificadoEm) {
        const diasDesdeUltimoAviso = diasAteVencimento(cobranca.whatsappNotificadoEm.slice(0, 10));
        if (diasDesdeUltimoAviso !== null && Math.abs(diasDesdeUltimoAviso) < NOTIFY_INTERVAL_DIAS) {
          deveEnviar = false;
        } else {
          deveEnviar = true; tipo = 'atraso';
        }
      } else {
        deveEnviar = true; tipo = 'atraso';
      }
    }

    if (!deveEnviar) continue;

    const cliente = await getClientePorNome(cobranca.clienteNome);
    if (!cliente) {
      console.log(`  - Cobrança ${cobranca.id}: cliente "${cobranca.clienteNome}" não encontrado, pulando.`);
      continue;
    }
    const jid = telefoneParaJid(cliente.whatsapp);
    if (!jid) {
      console.log(`  - Cobrança ${cobranca.id}: telefone de "${cliente.nome}" inválido ou vazio, pulando.`);
      continue;
    }

    const mensagem = montarMensagemCobranca(cliente, cobranca, diasAte);

    try {
      await sock.sendMessage(jid, { text: mensagem });
      console.log(`  ✔ [${tipo}] Mensagem enviada para ${cliente.nome} (${jid.replace('@s.whatsapp.net', '')})`);
      enviadas++;

      const novosLembretesEnviados = { ...jaEnviados };
      if (tipo === 'antesDia' || tipo === 'noDia') novosLembretesEnviados[tipo] = cobranca.vencimento;

      await db.collection('cobrancas').doc(cobranca.id).update({
        whatsappNotificadoEm: new Date().toISOString(),
        whatsappNotificacoesEnviadas: admin.firestore.FieldValue.increment(1),
        whatsappLembretesEnviados: novosLembretesEnviados,
      });
    } catch (err) {
      console.error(`  ✘ Falha ao enviar para ${cliente.nome}:`, err.message);
    }

    await sleep(DELAY_ENTRE_MENSAGENS_MS);
  }

  console.log(`Checagem de cobranças concluída: ${enviadas} mensagem(ns) enviada(s).`);
}

// ---------------------------------------------------------
// Checagem de domínios vencendo (respeita a antecedência de cada um)
// ---------------------------------------------------------
async function checarDominiosEEnviar(sock, getClientePorNome) {
  console.log(`[${new Date().toLocaleString('pt-BR')}] Checando domínios...`);

  let dominiosSnap;
  try {
    dominiosSnap = await db.collection('dominios').get();
  } catch (err) {
    console.error('Erro ao ler "dominios" no Firestore:', err.message);
    return;
  }

  let enviadas = 0;

  for (const doc of dominiosSnap.docs) {
    const dominio = { id: doc.id, ...doc.data() };
    if (dominio.avisoWhatsappAutomatico === false) continue;

    const diasAte = diasAteVencimento(dominio.dataVencimento);
    if (diasAte === null) continue;

    const limite = Number(dominio.lembreteAntecedenciaDias) || 7;
    if (diasAte > limite) continue;

    if (dominio.whatsappNotificadoEm) {
      const diasDesdeUltimoAviso = diasAteVencimento(dominio.whatsappNotificadoEm.slice(0, 10));
      if (diasDesdeUltimoAviso !== null && Math.abs(diasDesdeUltimoAviso) < NOTIFY_INTERVAL_DIAS) continue;
    }

    const cliente = await getClientePorNome(dominio.clienteNome);
    const telefoneOrigem = cliente?.whatsapp || dominio.whatsapp;
    const jid = telefoneParaJid(telefoneOrigem);
    if (!jid) {
      console.log(`  - Domínio ${dominio.dominio}: sem telefone válido, pulando.`);
      continue;
    }

    const mensagem = montarMensagemDominio(cliente, dominio, diasAte);

    try {
      await sock.sendMessage(jid, { text: mensagem });
      console.log(`  ✔ Aviso de domínio enviado: ${dominio.dominio} (${jid.replace('@s.whatsapp.net', '')})`);
      enviadas++;
      await db.collection('dominios').doc(dominio.id).update({
        whatsappNotificadoEm: new Date().toISOString(),
      });
    } catch (err) {
      console.error(`  ✘ Falha ao enviar aviso de domínio ${dominio.dominio}:`, err.message);
    }

    await sleep(DELAY_ENTRE_MENSAGENS_MS);
  }

  console.log(`Checagem de domínios concluída: ${enviadas} mensagem(ns) enviada(s).`);
}

async function checarTudoEEnviar(sock) {
  const getClientePorNome = criarClientesCache();
  await checarCobrancasEEnviar(sock, getClientePorNome);
  await checarDominiosEEnviar(sock, getClientePorNome);
}

// ---------------------------------------------------------
// Conexão com o WhatsApp (Baileys)
// ---------------------------------------------------------
async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: P({ level: 'silent' }),
    printQRInTerminal: false, // controlamos a exibição do QR manualmente abaixo
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('\n📱 Escaneie o QR Code abaixo no WhatsApp do número que vai enviar os avisos:');
      console.log('   (WhatsApp no celular > Configurações > Aparelhos conectados > Conectar aparelho)\n');
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const deveReconectar = statusCode !== DisconnectReason.loggedOut;
      console.log('Conexão encerrada.', statusCode, '— reconectando?', deveReconectar);
      if (deveReconectar) {
        iniciar();
      } else {
        console.log('Sessão desconectada (logout). Apague a pasta auth_info_baileys e rode de novo para gerar um novo QR Code.');
      }
    } else if (connection === 'open') {
      console.log('✅ Conectado ao WhatsApp com sucesso!');

      if (RODAR_AO_CONECTAR) {
        checarTudoEEnviar(sock).catch((e) => console.error(e));
      }

      console.log(`⏰ Agendado para checar cobranças e domínios automaticamente: "${CRON_SCHEDULE}" (cron)`);
      cron.schedule(CRON_SCHEDULE, () => {
        checarTudoEEnviar(sock).catch((e) => console.error(e));
      });
    }
  });
}

iniciar().catch((err) => {
  console.error('Erro fatal ao iniciar o robô:', err);
  process.exit(1);
});
