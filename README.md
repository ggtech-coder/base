# BASE GG — Painel Central da GG Tech (v2.0)

Sistema tipo ERP enxuto para centralizar a operação da GG Tech: leads, propostas,
contratos com **assinatura eletrônica própria**, clientes, cobranças, chamados,
financeiro, tarefas, sistemas entregues (com checklist de entrega) e
domínios/hospedagens — tudo em um só lugar, com o fluxo comercial totalmente
integrado de ponta a ponta.

## Stack
- HTML + CSS + JavaScript puro (sem build step)
- Firebase Authentication (e-mail/senha) + Firestore (banco de dados)
- Chart.js (gráficos)
- Hospedagem: GitHub Pages
- **100% no plano gratuito Spark do Firebase** (não usa Storage nem Cloud Functions, não precisa de cartão de crédito)

---

## 🩹 Correção do bug "Não foi possível carregar a proposta"

O link público de proposta (e agora também o de assinatura de contrato) só
funciona se as regras do Firestore liberarem a **leitura pública** dessas
coleções. É isso que estava faltando. Publique o arquivo **`firestore.rules`**
que está na raiz deste projeto:

1. Console do Firebase → **Firestore Database → Regras**.
2. Apague o conteúdo atual, cole o conteúdo de `firestore.rules` deste projeto.
3. Clique em **Publicar**.

Depois disso os links de proposta e de assinatura abrem normalmente para
qualquer pessoa, sem login — e o resto do sistema continua exigindo login
normalmente. O arquivo já cobre todas as coleções novas (cobranças, chamados,
assinaturas, usuários ativos/inativos).

**Se você já publicou as regras antes e o bug continua**, o mais provável é
que o arquivo publicado no console é uma versão antiga — publique de novo com
o `firestore.rules` desta versão (ele foi atualizado com o controle de
usuário ativo/inativo do item 8 abaixo).

---

## Novidades desta atualização (correção de bugs + pedidos)

1. **Proposta em branco** — regras do Firestore conferidas e comentadas (ver
   seção acima). É sempre um problema de regra não publicada.
2. **Cobranças ↔ Despesas/Financeiro** — cobrança recorrente agora só pede o
   **dia do vencimento** (ex: todo dia 5) e o sistema gera a cobrança do mês
   sozinho, igual às recorrências do Financeiro. Lembrete de WhatsApp agora é
   configurável por cobrança (1 dia antes / no dia / quando atrasar / todas).
   Ao marcar uma cobrança como paga, ela é **lançada automaticamente no
   Financeiro** (sem duplicar). O Financeiro ganhou um card "Cobranças
   recorrentes" (pago/atrasado/dentro do prazo) e um seletor de **mês** para
   ver o histórico.
3. **Dashboard customizável** — botão "Personalizar dashboard": escolha quais
   widgets aparecem (Meta, KPIs, Gráfico, Alertas, Cobranças recorrentes,
   Contratos, Sistemas & Domínios) e a ordem deles. Fica salvo por usuário.
4. **Clientes não mostravam sistemas/domínio/contratos vinculados** —
   corrigido: o problema era o "match" por nome de cliente (espaço a mais,
   acento, maiúscula diferente). Agora a comparação ignora isso, e os campos
   de cliente em Sistemas/Domínios/Cobranças viraram um `<select>` puxando
   direto da lista de Clientes, então não tem mais como digitar diferente.
5. **Checklist de entrega em Sistemas** — o botão "✅ Checklist de entrega"
   já abre a lista completa; se não abria pra você, era a mesma causa do item
   4 (link com o cadastro de Clientes) — já resolvido junto.
6. **Domínios & Hosting** — antecedência do aviso agora é configurável por
   domínio (3/7/15/30 dias), com opção de ligar/desligar o aviso automático
   por WhatsApp. O alerta no sistema (sino + dashboard) já respeita essa
   antecedência.
7. **Configurações → Usuários** — nova aba para admins: criar usuário (nome,
   e-mail, senha inicial, permissão), listar usuários, ativar/desativar
   acesso (sem apagar a conta), mudar permissão (Admin/Usuário) e reenviar
   e-mail de redefinição de senha. Qualquer usuário também pode trocar a
   própria senha em Configurações → "Minha senha".
8. **Exportar CSV** — agora disponível também em Clientes, Contratos e
   Cobranças (antes só existia em Financeiro).
9. **Assinatura eletrônica na Proposta** — o link público de proposta
   (`proposta.html?id=...`) agora tem, junto dos itens e condições, o mesmo
   fluxo de assinatura eletrônica dos Contratos: o cliente preenche nome e
   CPF, assina no quadro (mouse ou dedo) e confirma. Isso já marca a
   proposta como "Aceita" automaticamente e gera um comprovante de
   autenticidade (`verificar.html?id=...`) com hash SHA-256, IP, navegador
   e data/hora — a mesma trilha de auditoria usada nos contratos, só que
   valendo já na fase de proposta, antes mesmo do contrato existir.

> **Sobre criar/trocar senha de outro usuário:** o Firebase (no plano
> gratuito, sem servidor) não deixa um admin definir a senha de outra pessoa
> diretamente pelo navegador — isso exigiria um backend com Admin SDK. A
> solução usada aqui (e é o padrão do mercado): o admin cria a conta com uma
> senha inicial (ou clica em "Redefinir senha" a qualquer momento, o que
> manda um e-mail de redefinição para o usuário). A criação de usuário usa um
> "app Firebase secundário" só na hora de criar a conta, para não deslogar
> quem está criando.

---

## O que veio novo nesta versão

### 1. Fluxo integrado ponta a ponta (Lead → Cliente → Proposta → Contrato → Sistema)
- Ao marcar uma **proposta como "Aceita"**, o sistema oferece gerar o
  **contrato automaticamente** (cliente, valor total e itens já preenchidos).
- Ao marcar um **contrato como "Ativo"** (seja manualmente ou porque o cliente
  assinou eletronicamente), o sistema oferece criar o **Sistema vinculado**
  já com o **checklist de entrega padrão** anexado.
- No checklist de cada Sistema há um botão **"Criar tarefas no Kanban p/
  pendentes"**, que joga cada item não concluído como um card em Tarefas.

### 2. Templates de proposta por nicho
Em "Nova proposta" há um seletor **"Usar template por nicho"** com modelos
prontos: Clínica estética, Advocacia, Odontologia, Site institucional
genérico e E-commerce — já preenche itens e condições, só ajustar valores.

### 3. Lembrete de WhatsApp com 1 clique
Em **Contratos**, **Domínios** e **Cobranças**, qualquer registro vencendo ou
atrasado ganha um botão que abre o WhatsApp já com a mensagem de aviso pronta,
usando o telefone cadastrado no cliente (campo `whatsapp`).

### 4. Checklist de entrega padrão ("Projeto A") em cada Sistema
Todo sistema novo já nasce com o checklist fixo: Hero, SEO completo,
Schema.org, sitemap.xml, robots.txt, favicon, README.md, config.js, FAQ (10
perguntas), formulário de contato testado, SSL, Analytics/Search Console,
responsivo, cross-browser e backup do código. Marque o que já foi entregue
direto no card do sistema (botão "✅ Checklist de entrega").

### 5. Calculadora rápida de proposta
Botão **"Calculadora"** na tela de Propostas: informe páginas, se tem
e-commerce, SEO avançado, manutenção e urgência — o sistema sugere os itens
e o valor total, prontos para virar uma proposta. Os preços-base são
editáveis em **Configurações → Preços base**.

### 6. Assinatura eletrônica própria (padrão Autentique)
Cada contrato agora tem um campo de **texto do contrato** (com botão
"Gerar automático") e, a partir dele, um **link público de assinatura**
(`assinatura.html?contrato=ID`) que qualquer cliente abre sem login para:
nome completo, CPF, desenhar a assinatura na tela e confirmar. O sistema
registra automaticamente: nome, CPF, data/hora, IP, navegador e um **hash
SHA-256** do texto do contrato — criando uma trilha de auditoria que vincula
a assinatura a esse documento específico. Existe também uma página pública
de **verificação de autenticidade** (`verificar.html?id=...`), no mesmo
espírito da página de verificação do Autentique.

> **Importante sobre validade jurídica:** isso é uma **assinatura eletrônica
> simples**, válida entre as partes por consentimento mútuo (Lei nº
> 14.063/2020 e art. 10, §2º da MP 2.200-2/2001) — o mesmo nível que o
> Autentique oferece no plano padrão dele. Não é uma assinatura digital com
> certificado ICP-Brasil. Para contratos que exijam certificação ICP-Brasil
> (raro no seu caso), continue usando o campo "Link de contrato externo"
> para colar o link do Autentique como antes.

### 7. Cobranças e Chamados — CRM antigo migrado para cá
O projeto `crm-main` (cobranças recorrentes + chamados de suporte) agora é
parte do BASE GG, nas novas seções **Cobranças** e **Chamados** — usando o
mesmo cadastro de Clientes que o resto do sistema (não precisa mais manter
dois sistemas separados). O robô de WhatsApp (Baileys) que avisa
automaticamente sobre cobranças atrasadas foi trazido junto, na pasta
`whatsapp-bot/`, já adaptado para o schema do BASE GG.

---

## Módulos incluídos
1. **Dashboard** — KPIs, meta de faturamento, gráfico financeiro, alertas (contratos, domínios, cobranças, chamados) e relatório mensal exportável
2. **Leads** — funil comercial em Kanban, com conversão automática em cliente
3. **Propostas** — templates por nicho, calculadora rápida, link público, geração automática de contrato
4. **Financeiro** — receitas/despesas, recorrências automáticas, exportação CSV
5. **Contratos** — assinatura eletrônica própria com trilha de auditoria + lembrete de vencimento por WhatsApp
6. **Clientes** — CRM com visão 360° (contratos, sistemas, domínios, cobranças)
7. **Cobranças** — parcelas/mensalidades por cliente, recorrência automática, lembrete WhatsApp e robô Baileys
8. **Chamados** — suporte e chamados abertos pelos clientes
9. **Tarefas** — Kanban com drag-and-drop, incluindo tarefas geradas do checklist de entrega
10. **Sistemas** — catálogo de sistemas entregues, checklist de entrega padrão, cofre simples de credenciais
11. **Domínios & Hosting** — vencimentos com lembrete WhatsApp
12. **Configurações** — meta de faturamento, preços base (templates/calculadora) e backup completo em .json

---

## 1. Configurar o Firebase

1. Acesse [console.firebase.google.com](https://console.firebase.google.com/) e crie/abra seu projeto (já configurado em `js/firebase-config.js`).
2. Ative **Authentication** → método **E-mail/senha**.
3. Ative **Firestore Database** → modo produção → região `southamerica-east1` (São Paulo).
4. Em **Configurações do projeto → Seus apps → Web (`</>`)**, confirme que o `firebaseConfig` bate com o de `js/firebase-config.js`.
5. Publique as regras: **Firestore Database → Regras** → cole o conteúdo de `firestore.rules` (na raiz deste projeto) → **Publicar**.

### Criar seu usuário
No próprio site: acesse `index.html`, tente logar — se der erro de usuário não encontrado, crie manualmente em **Authentication → Users → Add user**.

> O **primeiro usuário que logar** vira automaticamente **admin**. Os próximos entram como **usuário comum** (promova editando o campo `role` na coleção `usuarios`, de `"usuario"` para `"admin"`).

---

## 2. Publicar no GitHub Pages

1. Suba todos os arquivos deste projeto num repositório (idealmente **privado**, já que há dados sensíveis).
2. **Settings → Pages** → Source: `main`, pasta `/ (root)`.
3. O site fica em `https://seu-usuario.github.io/base-gg/`.

---

## 3. Assinatura eletrônica — como usar no dia a dia

1. Crie o contrato normalmente (ou deixe o sistema gerar automático a partir de uma proposta aceita).
2. No campo **"Texto do contrato"**, clique em **"Gerar automático"** (ou cole seu próprio texto).
3. Copie o link de assinatura ou mande direto pelo botão de WhatsApp na tabela de Contratos.
4. O cliente abre o link, lê o contrato, assina na tela e confirma — o contrato vira **"Ativo"** sozinho.
5. Use o botão 🔄 na tabela para verificar se um cliente específico já assinou, ou apenas recarregue a página.
6. Depois de assinado, o sistema oferece criar o **Sistema vinculado com o checklist de entrega**.

Se preferir continuar usando o Autentique para algum cliente específico, o
campo **"Link de contrato externo"** continua disponível para colar o link
de lá, como antes.

---

## 4. Robô de WhatsApp para cobranças (opcional)

Fica na pasta `whatsapp-bot/` — veja o `README.md` de dentro dela para o
passo a passo (gerar chave de admin do Firebase, escanear o QR Code, onde
deixar rodando de graça). Ele varre a coleção `cobrancas` e manda lembrete
automático via WhatsApp (usando Baileys, sem custo) para cobranças
atrasadas, evitando reenviar antes de alguns dias.

---

## 5. Estrutura de arquivos

```
base-gg/
├── index.html            → tela de login
├── app.html               → painel principal (SPA)
├── proposta.html           → página pública da proposta (link enviado ao cliente)
├── assinatura.html         → página pública de assinatura eletrônica de contrato
├── verificar.html          → página pública de verificação de autenticidade
├── firestore.rules         → regras de segurança consolidadas (publique no console)
├── css/style.css
├── js/
│   ├── firebase-config.js
│   ├── utils.js              → inclui helpers de WhatsApp, preços e hash SHA-256
│   ├── main.js
│   ├── dashboard.js
│   ├── financeiro.js
│   ├── contratos.js           → assinatura eletrônica + integração proposta/sistema
│   ├── clientes.js
│   ├── cobrancas.js            → migrado do crm-main
│   ├── chamados.js             → migrado do crm-main
│   ├── tarefas.js
│   ├── sistemas.js             → checklist de entrega padrão
│   ├── dominios.js
│   ├── leads.js
│   ├── propostas.js            → templates por nicho + calculadora
│   └── configuracoes.js        → preços base + backup
├── whatsapp-bot/            → robô Baileys para cobranças (migrado do crm-main)
├── assets/favicon.svg
└── README.md
```

## 6. Próximas ideias em aberto
- Multiusuário com permissão por módulo (hoje é admin/usuário geral)
- Modo claro/escuro
- Gráfico de rentabilidade por cliente/sistema
- Envio automático de e-mail (além do WhatsApp) quando algo vence — precisaria de Cloud Functions (sai do plano 100% gratuito sem cartão)
