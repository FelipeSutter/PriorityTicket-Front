# PriorityTicket — Front-end

Interface web do **PriorityTicket**, sistema de priorização de chamados de TI por soma ponderada (TCC Faeterj). Consome a API .NET do projeto `PriorityTicket`.

## Tecnologias

- React 18 + TypeScript + Vite
- Tailwind CSS + shadcn/ui (Radix UI)
- React Router, lucide-react
- Vitest + Testing Library

## Como executar

```powershell
npm install
npm run dev
```

A aplicação sobe em `http://localhost:8080`.

## Configuração (`.env`)

| Variável | Padrão | Descrição |
| -------- | ------ | --------- |
| `VITE_API_BASE_URL` | `https://localhost:7263/api` | URL da API .NET |
| `VITE_USE_MOCK` | `false` | `"true"` usa dados em memória, sem back-end |

Use o `.env.example` como modelo.

## Scripts

| Comando | O que faz |
| ------- | --------- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Serve o build localmente |
| `npm run test` | Testes unitários (Vitest) |
| `npm run lint` | ESLint |

## Estrutura

```text
src/
├── pages/        # telas (login, cadastro, chamados, detalhe, administração)
├── components/   # layout, chamados, variáveis, perfil e componentes de UI
├── contexts/     # autenticação (sessão JWT)
├── lib/api/      # services da API, modelos, cálculo de prioridade e dados mock
└── test/         # testes unitários
```

Mais detalhes em `docs/specs/03-frontend.md` e `TCC-Faeterj.md`, na raiz do projeto.
