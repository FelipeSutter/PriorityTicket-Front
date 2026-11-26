# PriorityTicket — Front-end

> **Sistema de Priorização de Chamados de TI com Base em Critérios Inteligentes**
> Trabalho de Conclusão de Curso — FAETERJ

Interface web do **PriorityTicket**: usuários abrem chamados avaliando critérios de 1 a 5, e analistas e administradores trabalham sobre um **ranking automático**, do chamado mais crítico para o mais simples, calculado pela [API .NET](https://github.com/FelipeSutter/PriorityTicket) por soma ponderada.

![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![shadcn/ui](https://img.shields.io/badge/UI-shadcn%2Fui-black)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)

|                         |                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| **Aplicação publicada** | <https://priority-ticket-front.vercel.app>                                                             |
| **API**                 | <https://priorityticket-api.onrender.com> ([Swagger](https://priorityticket-api.onrender.com/swagger)) |
| **Repositório da API**  | [PriorityTicket](https://github.com/FelipeSutter/PriorityTicket)                                       |

> A API está no plano gratuito do Render e “dorme” após 15 minutos sem acessos: o primeiro login do dia pode levar cerca de 1 minuto.

---

## Sumário

1. [Sobre o sistema](#1-sobre-o-sistema)
2. [Perfis de acesso](#2-perfis-de-acesso)
3. [Telas e funcionalidades](#3-telas-e-funcionalidades)
4. [Tecnologias](#4-tecnologias)
5. [Estrutura de pastas](#5-estrutura-de-pastas)
6. [Rotas](#6-rotas)
7. [Integração com a API](#7-integração-com-a-api)
8. [Como executar](#8-como-executar)
9. [Configuração](#9-configuração)
10. [Testes](#10-testes)
11. [Deploy](#11-deploy)

---

## 1. Sobre o sistema

Em muitas equipes de suporte, os chamados são atendidos por ordem de chegada. O PriorityTicket muda isso:

1. Ao abrir um chamado, o usuário dá uma **nota de 1 a 5** para cada critério de priorização (ex.: Impacto, Urgência, Criticidade, Solução alternativa).
2. A API calcula o **score** (`Σ nota × peso`, de 0 a 5) e classifica o chamado em **Baixa, Média, Alta ou Crítica**.
3. A listagem mostra os chamados em **ranking**: ativos primeiro, depois nível, score e o mais antigo.

Status e níveis aparecem em todo o sistema como **badges** (componente `Badge` do shadcn/ui) com cor e ícone próprios, inclusive dentro dos filtros e do seletor de status.

**Níveis de prioridade**

| Score | Nível | Badge |
| ----- | ----- | ----- |
| 4.5 a 5 | Crítico | ⚠️ vermelho sólido |
| 3.5 a < 4.5 | Alto | ↑ laranja |
| 2 a < 3.5 | Médio | = amarelo |
| 0 a < 2 | Baixo | ↓ verde |
| — | Não priorizado | ◌ cinza (aguardando o cálculo) |

**Status do chamado**

| Status | Badge | Significado |
| ------ | ----- | ----------- |
| Pendente priorização | ⏳ cinza | Acabou de ser aberto; a API está calculando o score. |
| Aberto | ◉ azul-claro | Priorizado e aguardando atendimento (ou devolvido à fila, sem analista responsável). |
| Em progresso | ▶ índigo | Um analista assumiu e está trabalhando. |
| Repriorizado | ↻ âmbar | Teve o score recalculado com os pesos atuais. |
| Resolvido | ✔ verde | A solução foi aplicada; aguarda a confirmação de quem abriu. |
| Fechado | 🔒 cinza-escuro | Encerrado de vez: solução confirmada (ou resolvido sem retorno). **Definitivo**: não pode mais ser alterado. |
| Cancelado | ✖ vermelho | Encerrado sem solução (duplicado, aberto por engano, deixou de ser necessário). **Definitivo**: não pode mais ser alterado. |

> **Resolvido × Fechado** (conceito do ITIL): *resolvido* significa que a solução foi aplicada, mas o chamado ainda pode voltar se o usuário disser que o problema continua; *fechado* é o encerramento definitivo. No sistema, os dois são status finais (vão para o fim do ranking e não podem ser repriorizados), e a passagem de um para o outro é feita manualmente pelo analista. Um chamado resolvido ainda pode voltar ao atendimento; depois de **Fechado** ou **Cancelado**, não.

## 2. Perfis de acesso

| Funcionalidade                                    |        Usuário        |    Analista     |  Administrador  |
| ------------------------------------------------- | :-------------------: | :-------------: | :-------------: |
| Login, cadastro, perfil e troca de senha          |           ✔           |        ✔        |        ✔        |
| Abrir chamado                                     |           ✔           |        ✔        |        ✔        |
| Ver chamados                                      |    só os próprios     | todos (ranking) | todos (ranking) |
| Comentar (editar/excluir os próprios comentários) | nos próprios chamados |        ✔        |        ✔        |
| Alterar status e assumir chamado                  |           —           |        ✔        |        ✔        |
| Repriorizar chamado                               |           —           |        ✔        |        ✔        |
| Dashboards (gerais e comparação de modelos)       |           —           |        ✔        |        ✔        |
| Gerenciar variáveis de priorização                |           —           |        —        |        ✔        |
| Gerenciar usuários                                |           —           |        —        |        ✔        |

Regras importantes (aplicadas na tela **e** na API):

- quem **criou** o chamado não pode assumi-lo;
- um chamado **já atribuído** a outro analista não pode ser transferido;
- voltar o status para **Aberto** devolve o chamado à fila, **sem** analista responsável, e outro analista pode assumi-lo;
- chamados **Fechados** ou **Cancelados** não podem mais ser alterados;
- chamados **finalizados** (Resolvido, Fechado, Cancelado) não podem ser repriorizados.

## 3. Telas e funcionalidades

> As capturas foram geradas com os dados de exemplo da API (`seed-chamados-exemplo.sql`).

### 3.1 Login

Tela inicial com o formulário de acesso à esquerda e a apresentação do sistema à direita. A sessão fica salva no navegador (vale para todas as abas) até o usuário sair ou o token expirar. Depois de entrar, o usuário vai sempre para a tela de chamados (Meus chamados ou o ranking, conforme o perfil), nunca para a última página visitada por quem usou o navegador antes. Um link direto para um chamado abre normalmente, em qualquer aba, quando o usuário já está logado.

![Tela de login](docs/screenshots/01-login.png)

### 3.2 Cadastro

Cadastro com nome, e-mail, função (**Usuário** ou **Analista**) e senha forte (maiúscula, minúscula, número e caractere especial). Após cadastrar, o login é automático. Administradores só são criados por outro administrador.

![Tela de cadastro](docs/screenshots/02-cadastro.png)

### 3.3 Ranking de chamados (Analista / Administrador)

Lista paginada no **ranking de prioridade**, com colunas de atualização, analista responsável, título (e quem abriu), status, nível e score. Chamados sem analista aparecem como “Sem analista”.

![Ranking de chamados](docs/screenshots/03-ranking-chamados.png)

### 3.4 Filtros e busca

Filtros por **status** e **nível de prioridade** e busca por título ou descrição. Os filtros são aplicados **no servidor**, antes da paginação, e a busca espera o usuário parar de digitar para consultar.

![Filtro por status](docs/screenshots/04-filtro-status.png)

### 3.5 Detalhe do chamado

Dados do chamado, nível e score, criador e analista responsável e a lista de **variáveis com o cálculo de cada uma** (`nota × peso aplicado`), cuja soma é o score. Abaixo, o **histórico de status** — uma linha do tempo com cada mudança, quem a fez (“Sistema” na abertura e na priorização automática) e quanto tempo o chamado ficou em cada status — e os comentários.

![Detalhe do chamado](docs/screenshots/05-detalhe-chamado.png)

### 3.6 Alterar status (assumir o chamado)

O analista escolhe o novo status (Aberto, Em progresso, Resolvido, Fechado ou Cancelado) e passa a ser o **responsável** pelo chamado. Escolher **Aberto** devolve o chamado à fila sem responsável. Antes de **Fechar** ou **Cancelar**, a tela pede confirmação, porque esses status são definitivos: depois deles o chamado mostra o aviso de encerrado e não pode mais ser alterado. A opção não aparece para o criador do chamado nem quando ele já é de outro analista.

![Alteração de status](docs/screenshots/06-alterar-status.png)

### 3.7 Repriorizar

Quando o administrador muda os pesos das variáveis, os chamados existentes podem ser **repriorizados**. Antes de confirmar, o diálogo mostra uma **prévia** (score e nível atuais → novos) e quantas variáveis tiveram o peso alterado. Ao confirmar, aparece um aviso com o resultado, por exemplo “Score 4.80 (Crítico) → 4.30 (Alto)”.

![Repriorização com prévia](docs/screenshots/07-repriorizar.png)

### 3.8 Variáveis de priorização (Administrador)

Cadastro dos critérios usados no cálculo, com nome, descrição e peso.

![Listagem de variáveis](docs/screenshots/08-variaveis.png)

Ao criar ou editar, a tela mostra o **peso disponível**, porque a soma dos pesos das variáveis ativas não pode passar de **1.00**. A exclusão é **lógica**: a variável some dos novos chamados, mas continua nos chamados antigos (marcada como “variável excluída”).

![Edição de variável](docs/screenshots/09-editar-variavel.png)

### 3.9 Usuários (Administrador)

Listagem com busca por nome ou e-mail e exclusão de usuários (o administrador não pode excluir a si mesmo). Ao excluir um analista, os chamados que ele assumiu ficam **sem analista responsável**.

![Gestão de usuários](docs/screenshots/10-usuarios.png)

### 3.10 Perfil e troca de senha

Pelo menu do usuário (canto inferior da barra lateral), qualquer perfil edita **nome e e-mail** e **troca a senha**. A função é exibida, mas só um administrador pode alterá-la.

| Perfil                                    | Alterar senha                                           |
| ----------------------------------------- | ------------------------------------------------------- |
| ![Perfil](docs/screenshots/11-perfil.png) | ![Alterar senha](docs/screenshots/12-alterar-senha.png) |

### 3.11 Meus chamados (Usuário)

O usuário comum vê apenas os chamados que abriu, com os mesmos filtros e a mesma ordenação.

![Meus chamados](docs/screenshots/13-meus-chamados.png)

### 3.12 Abrir chamado

Título, descrição e uma **nota de 1 (muito baixo) a 5 (muito alto)** para cada variável ativa; a descrição de cada variável orienta a escolha da nota. O chamado é criado como “Pendente priorização” e recebe o score em segundos.

![Criação de chamado](docs/screenshots/14-novo-chamado.png)

### 3.13 Detalhe na visão do usuário

O criador acompanha o andamento: status, analista responsável, cálculo da prioridade, histórico de status e comentários. Ele pode comentar e editar ou excluir os próprios comentários, mas não altera o status.

![Detalhe na visão do usuário](docs/screenshots/15-detalhe-usuario.png)

### 3.14 Dashboards gerais (Analista / Administrador)

No menu lateral, **Dashboards** é um grupo com seta que abre dois itens. Em **Dashboards gerais**: chamados ativos, abertos e resolvidos no período, tempo médio de resolução, volume por status (barras) e por nível (rosca), tempo médio em cada status (onde os chamados ficam parados) e tempo médio até o 1º atendimento e até a resolução em cada nível. O filtro de período vai de 7 dias a todo o período.

![Dashboards gerais](docs/screenshots/16-dashboards-gerais.png)

### 3.15 Comparação de modelos (Analista / Administrador)

Compara o nível dado pelo modelo ponderado (todas as variáveis com seus pesos) com o da matriz tradicional Impacto × Urgência (estilo ITIL: soma ≥ 9 Crítico, ≥ 7 Alto, ≥ 5 Médio, senão Baixo). Mostra o % de concordância, quantos chamados o modelo ponderado priorizou acima e abaixo, a matriz de concordância (diagonal = os dois concordam) e as divergências, com o motivo e o link para o chamado.

![Comparação de modelos](docs/screenshots/17-comparacao-modelos.png)

## 4. Tecnologias

| Tecnologia                            | Uso                                 |
| ------------------------------------- | ----------------------------------- |
| React 18 + TypeScript 5               | Interface e tipagem                 |
| Vite 5 (SWC)                          | Servidor de desenvolvimento e build |
| React Router 6                        | Rotas e rotas protegidas por perfil |
| TanStack Query (React Query) 5        | Cache e sincronização dos dados da API |
| Tailwind CSS 3 + shadcn/ui (Radix UI) | Estilo e componentes acessíveis     |
| lucide-react                          | Ícones                              |
| Vitest + Testing Library              | Testes unitários                    |
| Playwright                            | Geração das capturas de tela        |
| Nginx / Vercel                        | Publicação                          |

Paleta da marca: `#361eb1`, `#2f18b0`, `#1f1084`, `#100859`, `#00002d`.

## 5. Estrutura de pastas

```text
PriorityTicket-Front/
├── Dockerfile, nginx.conf        # imagem de produção (build estático servido pelo Nginx)
├── vercel.json                   # configuração de deploy na Vercel (rotas da SPA)
├── docs/screenshots/             # imagens deste README
├── scripts/capture-screenshots.mjs  # gera as capturas com o Playwright
├── public/favicon.svg
└── src/
    ├── App.tsx                   # rotas
    ├── assets/                   # ilustração da tela de login
    ├── contexts/AuthContext.tsx  # sessão (JWT), login/logout, perfil do usuário
    ├── components/
    │   ├── ProtectedRoute.tsx    # exige login e, opcionalmente, um perfil
    │   ├── layout/               # layout com barra lateral e menu do usuário
    │   ├── profile/              # diálogos de perfil e troca de senha
    │   ├── tickets/              # comentários, histórico e rótulos de status/prioridade
    │   ├── variables/            # diálogo de criação/edição de variável
    │   ├── dashboard/            # partes dos dashboards (cartões, barras, rosca, filtro de período)
    │   └── ui/                   # componentes shadcn/ui
    ├── lib/
    │   ├── api/                  # cliente HTTP, services, modelos e modo mock
    │   │   ├── http.ts           # fetch + token + tratamento de erros + paginação
    │   │   ├── models.ts         # tipos, enums e rótulos (espelham a API)
    │   │   ├── priority.ts       # cálculo do score/nível (igual ao da API)
    │   │   ├── dashboard.ts      # cálculos dos dashboards (iguais aos da API), usados no modo mock
    │   │   ├── queries.ts        # React Query: cliente, chaves de cache e invalidação
    │   │   ├── *.service.ts      # auth, user, ticket, variable, comment
    │   │   └── mock/db.ts        # dados em memória para o modo mock
    │   └── utils/                # iniciais do avatar, formatação de datas
    ├── pages/                    # Login, Register, Tickets, CreateTicket, TicketDetail, AdminVariables, AdminUsers, DashboardOverview, ModelComparison
    └── test/                     # testes unitários
```

## 6. Rotas

| Rota               | Tela                                                | Acesso                                  |
| ------------------ | --------------------------------------------------- | --------------------------------------- |
| `/`                | Login                                               | público                                 |
| `/register`        | Cadastro                                            | público                                 |
| `/chamados`        | Ranking (Analista/Admin) ou Meus chamados (Usuário) | autenticado                             |
| `/chamados/novo`   | Abrir chamado                                       | autenticado                             |
| `/chamados/:id`    | Detalhe do chamado                                  | autenticado (criador ou Analista/Admin) |
| `/admin/variaveis` | Variáveis de priorização                            | Administrador                           |
| `/admin/usuarios`  | Usuários                                            | Administrador                           |
| `/dashboards/gerais` | Dashboards gerais                                 | Analista e Administrador                |
| `/dashboards/comparacao` | Comparação de modelos                         | Analista e Administrador                |

## 7. Integração com a API

- **Cliente HTTP** (`src/lib/api/http.ts`): envia o token JWT em `Authorization: Bearer`, faz logout automático em respostas `401` e mostra ao usuário a mensagem de erro devolvida pela API (`{ "message": "..." }`).
- **Services** (`src/lib/api/*.service.ts`), um por recurso:

  | Service           | Endpoints usados                                                                                                                                   |
  | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `authService`     | `POST /Authorization/login`                                                                                                                        |
  | `userService`     | `POST /User/register`, `GET /User/{id}`, `GET /User/list`, `PUT /User/{id}`, `PUT /User/change-password`, `DELETE /User/{id}`                      |
  | `ticketService`   | `POST /Ticket`, `GET /Ticket`, `GET /Ticket/user`, `GET /Ticket/{id}`, `PUT /Ticket/{id}`, `POST /Ticket/{id}/reprioritize`, `GET /Ticket/{id}/history`, `DELETE /Ticket/{id}` |
  | `variableService` | `GET /Variable/list`, `GET /Variable/{id}`, `POST /Variable`, `PUT /Variable/{id}`, `DELETE /Variable/{id}`                                        |
  | `commentService`  | `POST /Comment`, `GET /Comment/ticket/{ticketId}`, `PUT /Comment/{id}`, `DELETE /Comment/{id}`                                                     |
  | `dashboardService` | `GET /Dashboard/overview`, `GET /Dashboard/model-comparison`                                                                                     |

- **Cache (React Query)** (`src/lib/api/queries.ts`): as telas carregam os dados com `useQuery`. Ao voltar para uma tela já visitada (ex.: do detalhe para o ranking), os dados aparecem na hora, sem nova requisição, e só são atualizados em segundo plano depois de 30 s. Cada alteração (mudar status, repriorizar, abrir chamado, comentar, editar variável, excluir usuário, editar o perfil) invalida os dados afetados, então nada fica desatualizado. Chamados aguardando priorização são reconsultados sozinhos até a API terminar o cálculo, e o cache inteiro é descartado no login e no logout. A API tem o próprio cache (Redis); este evita até a requisição.
- **Sessão**: o token, a expiração e os dados do usuário ficam no `localStorage`, compartilhados por todas as abas do navegador. A sessão sobrevive ao recarregar a página e ao fechar o navegador, e termina no logout ou quando o token expira. Sair (ou entrar com outro usuário) em uma aba vale para todas as outras.
- **Modo mock**: com `VITE_USE_MOCK="true"`, todos os services usam dados em memória (`mock/db.ts`), com as mesmas regras de cálculo, ordenação e permissão da API. Serve para ver as telas sem o back-end. No mock, `admin@admin.com` entra como Administrador, `analista@analista.com` como Analista e qualquer outro e-mail como Usuário, com qualquer senha.

## 8. Como executar

### Pré-requisitos

- [Node.js 20+](https://nodejs.org/) e npm
- A [API](https://github.com/FelipeSutter/PriorityTicket) rodando (ou o modo mock)

### Passo a passo

```powershell
npm install
```

```powershell
npm run dev
```

A aplicação abre em <http://localhost:8080>. Por padrão ela usa a API em `https://localhost:7263/api` (ajuste no `.env`).

Para ver as telas **sem a API**:

```powershell
$env:VITE_USE_MOCK="true"; npm run dev
```

### Usuários de exemplo (com a carga de exemplo da API)

| Perfil        | E-mail                            | Senha       |
| ------------- | --------------------------------- | ----------- |
| Administrador | `admin@priorityticket.com`        | `Admin@123` |
| Analista      | `bruno.lima@priorityticket.com`   | `Teste@123` |
| Usuário       | `carla.mendes@priorityticket.com` | `Teste@123` |

### Scripts

| Comando               | O que faz                                                                            |
| --------------------- | ------------------------------------------------------------------------------------ |
| `npm run dev`         | Servidor de desenvolvimento (porta 8080)                                             |
| `npm run build`       | Build de produção em `dist/`                                                         |
| `npm run preview`     | Serve o build localmente                                                             |
| `npm run test`        | Testes unitários (Vitest)                                                            |
| `npm run lint`        | ESLint                                                                               |
| `npm run screenshots` | Regera as capturas do README (veja o cabeçalho de `scripts/capture-screenshots.mjs`) |

## 9. Configuração

Arquivo `.env` (modelo em `.env.example`):

| Variável            | Padrão                       | Descrição                                   |
| ------------------- | ---------------------------- | ------------------------------------------- |
| `VITE_API_BASE_URL` | `https://localhost:7263/api` | URL da API                                  |
| `VITE_USE_MOCK`     | `false`                      | `"true"` usa dados em memória, sem back-end |

> As variáveis `VITE_*` são embutidas no build: ao mudar a URL da API, gere o build de novo.

## 10. Testes

```powershell
npm run test
```

Os testes unitários (`src/test/`) garantem que o front calcula e ordena **exatamente como a API**:

- fórmula do score com os pesos do modelo (ex.: 5, 4, 3, 1 → 3.70);
- faixas de nível, inclusive as fronteiras 2.00, 3.50 e 4.50;
- paginação de listas devolvidas sem paginação pelo servidor;
- ordenação do ranking (ativos → nível → score → mais antigo).

## 11. Deploy

### Vercel (produção)

1. Importe o repositório na Vercel (o framework Vite é detectado).
2. Em **Environment Variables**, defina `VITE_API_BASE_URL` (ex.: `https://priorityticket-api.onrender.com/api`) e `VITE_USE_MOCK=false`.
3. Cada `git push` na `main` gera um novo deploy. O `vercel.json` redireciona todas as rotas da SPA para o `index.html`.
4. Na API, a URL do front precisa estar em `Cors__AllowedOrigins__0`.

### Docker / Nginx

```powershell
docker build --build-arg VITE_API_BASE_URL=http://localhost:5000/api -t priorityticket-front .
```

```powershell
docker run -p 8080:80 priorityticket-front
```

O `nginx.conf` serve o build com fallback da SPA, gzip e cache longo para os arquivos com hash.
