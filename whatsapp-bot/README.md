# Robô de cobrança via WhatsApp — BASE GG

Envia automaticamente uma mensagem de WhatsApp para o cliente quando uma
parcela na aba **Cobranças** está atrasada. Usa a biblioteca **Baileys**
(WhatsApp Web por engenharia reversa) — **100% gratuito**, sem precisar de
conta comercial da Meta nem aprovação de nada.

## ⚠️ Importante entender antes de tudo

- Isso **não roda dentro do GitHub Pages**. O BASE GG (`app.html`, `js/`)
  continua um site estático, sem servidor. Este robô é um **programa Node.js
  separado**, que precisa ficar ligado 24 horas em algum computador —
  o seu PC, um Raspberry Pi, ou uma VPS gratuita (veja seção "Onde deixar
  rodando" abaixo). Se o processo for desligado, os avisos automáticos
  param até você ligar de novo.
- O Baileys **não é oficial** — ele simula o WhatsApp Web. Funciona bem e é
  usado por muita gente de graça, mas o WhatsApp pode, em tese, bloquear
  números que enviam volume alto/repetitivo de mensagens automáticas. Para
  o seu caso (lembretes pontuais para clientes que já te conhecem) o risco é
  baixo, mas recomendo:
  - Não usar um número pessoal importante como primeira opção — comece com
    o número de teste que você indicou, (11) 99907-0361, avalie por um
    tempo, e só depois decida se muda para o número oficial da empresa.
  - Não editar o `DELAY_ENTRE_MENSAGENS_MS` para um valor muito baixo.

## 1. Gerar a chave de administrador do Firebase

Este robô precisa de acesso de administrador ao Firestore (para ler todos
os clientes/cobranças e escrever nelas, ignorando as regras do site):

1. Abra https://console.firebase.google.com → projeto do seu BASE GG (o mesmo configurado em `js/firebase-config.js`).
2. Ícone de engrenagem → **Configurações do projeto** → aba **Contas de
   serviço**.
3. Clique em **Gerar nova chave privada** → confirma → baixa um arquivo
   `.json`.
4. Renomeie esse arquivo para `serviceAccountKey.json` e coloque **dentro
   desta pasta** (`whatsapp-bot/serviceAccountKey.json`).

**Nunca suba esse arquivo para o GitHub** — ele já está no `.gitignore`
desta pasta, mas fique atento.

## 2. Instalar

Precisa de [Node.js](https://nodejs.org) instalado (versão 18 ou superior)
na máquina que vai ficar ligada.

```bash
cd whatsapp-bot
npm install
```

## 3. Rodar e conectar o WhatsApp

```bash
node index.js
```

Vai aparecer um **QR Code no terminal**. Abra o WhatsApp no celular do
número (11) 99907-0361 (ou o número que você decidir usar) →
**Configurações → Aparelhos conectados → Conectar um aparelho** → escaneie
o QR Code.

Depois de conectado uma vez, a sessão fica salva na pasta
`auth_info_baileys/` — não precisa escanear de novo, mesmo reiniciando o
robô (só se você deslogar do WhatsApp Web pelo celular).

Assim que conectar, ele já roda uma checagem imediata das cobranças
atrasadas, e depois passa a checar automaticamente nos horários definidos.

## 4. Como ele decide o que está "atrasado"

Uma cobrança é considerada atrasada se:
- o `status` dela já está manualmente marcado como **"Atrasado"**, OU
- o `status` é diferente de **"Pago"** e a data de **vencimento** já passou.

Para não ficar mandando mensagem toda hora para a mesma cobrança, ele só
reenvia depois de `NOTIFY_INTERVAL_DIAS` dias (padrão: 3 dias) — isso fica
salvo no próprio Firestore, no campo `whatsappNotificadoEm` da cobrança.

O cliente é localizado pelo campo **`clienteNome`** da cobrança (igual ao
resto do BASE GG, sem usar ID) e o telefone usado é o campo **`whatsapp`**
cadastrado nesse cliente.

## 5. Personalizar

Tudo ajustável no topo do `index.js`:
- `CRON_SCHEDULE`: horários da checagem automática (formato cron). Padrão:
  `'0 9,15 * * *'` = todo dia às 9h e às 15h.
- `NOTIFY_INTERVAL_DIAS`: de quantos em quantos dias pode reenviar aviso
  para a mesma cobrança em aberto.
- `montarMensagem(...)`: o texto da mensagem enviada — edite à vontade.

## 6. Onde deixar rodando 24h de graça

Escolha uma:
- **Seu computador/PC da GG Tech**, ligado o dia todo. Mais simples, mas
  para
  ainda mandar avisos de madrugada ele precisa estar ligado.
- **Raspberry Pi** — consome pouquíssima energia, fica ligado o tempo
  todo, ótimo custo-benefício se já tiver um.
- **VPS gratuita** (ex: Oracle Cloud "Always Free" — dá uma máquina Linux
  pequena de graça para sempre). Instala Node lá e roda igual.

Em qualquer uma dessas, use o **PM2** para o robô reiniciar sozinho se cair
ou se a máquina reiniciar:

```bash
npm install -g pm2
pm2 start index.js --name whatsapp-bot
pm2 save
pm2 startup   # segue as instruções que ele mostrar, para iniciar com o SO
```

## 7. Ver os logs

Enquanto está rodando com `node index.js` direto, os logs aparecem no
próprio terminal. Com PM2: `pm2 logs whatsapp-bot`.
