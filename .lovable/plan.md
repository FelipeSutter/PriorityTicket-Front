## Objetivo

Alinhar o front-end com os enums e regras reais do back-end .NET, garantindo que tanto o modo **mock** quanto o modo **API real** se comportem de forma idêntica em relação a:

- Numeração e semântica dos enums (`RoleEnum`, `StatusEnum`, `PriorityLevelEnum`)
- Cálculo/limites de score (máx **5**) e mapeamento score → nível
- Validação de soma de pesos de variáveis (≤ **1.0**)

---

## 1. Enums (`src/lib/api/models.ts`)

Realinhar valores numéricos exatamente como o back-end:

```ts
export enum RoleEnum {
  User = 0,
  Manager = 1,   // "Analista" no UI
  Admin = 2,
}

export enum PriorityLevelEnum {
  NAO_PRIORIZADO = -1, // NotPrioritized
  BAIXA   = 0,
  MEDIA   = 1,
  ALTA    = 2,
  CRITICA = 3,
}

export enum StatusEnum {
  PENDENTE_PRIORIZACAO = 0, // PendingPrioritization
  ABERTO               = 1, // Open
  EM_PROGRESSO         = 2, // InProgress
  RESOLVIDO            = 3, // Resolved
  FECHADO              = 4, // Closed
  CANCELADO            = 5, // Cancelled
  REPRIORIZADO         = 6, // Reprioritized
}
```

Atualizar `STATUS_LABELS`, `PRIORITY_LABELS`, `ROLE_LABELS` e `normalizeRole` (mapa string `"Analyst"` → `Manager`, e remover qualquer referência a status removidos como `ATRIBUIDO`, `AGUARDANDO`, `REABERTO`).

---

## 2. Cálculo de prioridade (`src/lib/api/ticket.service.ts`)

O score máximo agora é **5**. Substituir `priorityFromScore`:

```ts
function priorityFromScore(score: number): PriorityLevelEnum {
  if (score <  0)   return PriorityLevelEnum.NAO_PRIORIZADO;
  if (score >= 4.5) return PriorityLevelEnum.CRITICA;
  if (score >= 3.5) return PriorityLevelEnum.ALTA;
  if (score >  2)   return PriorityLevelEnum.MEDIA;
  return PriorityLevelEnum.BAIXA;
} # Alterar essa função para utilizar switch case ao invés de vários ifs igual no back-end
        return score switch
        {
            >= 4.5m => PriorityLevelEnum.Critical,
            >= 3.5m => PriorityLevelEnum.High,
            >= 2m => PriorityLevelEnum.Medium,
            _ => PriorityLevelEnum.Low
        };
```

No mock do `create`:

- Inicializar ticket com `status: PENDENTE_PRIORIZACAO` e `priorityLevel: NAO_PRIORIZADO`.
- Em seguida calcular score (via mesma lógica do `reprioritize`) e definir `status: ABERTO` + nível derivado — replicando o comportamento do back.

`reprioritize` no mock define `status: REPRIORIZADO` ao final, alinhado ao enum.

---

## 3. Mock data (`src/lib/api/mock/db.ts`)

Reescrever os 7 tickets de exemplo para usar **somente** os novos status (`ABERTO`, `EM_PROGRESSO`, `RESOLVIDO`, `FECHADO`, `CANCELADO`, `REPRIORIZADO`, `PENDENTE_PRIORIZACAO`) e ajustar `priorityScore` para a faixa **0–5** (recalcular a partir de `value * weight` com valores 1–5). Garantir que pelo menos um exemplo de cada status apareça.

Pesos das 4 variáveis padrão já somam 1.0 — manter.

---

## 4. Componente de status (`src/components/tickets/TicketStatusLabel.tsx`)

Atualizar mapas `COLOR` e `PILL_BG` para os novos 7 status:


| Status               | Cor                             |
| -------------------- | ------------------------------- |
| PENDENTE_PRIORIZACAO | `text-muted-foreground` (cinza) |
| ABERTO               | `feedback-open`                 |
| EM_PROGRESSO         | `feedback-progress`             |
| RESOLVIDO / FECHADO  | `feedback-done`                 |
| CANCELADO            | `feedback-danger`               |
| REPRIORIZADO         | `amber-600`                     |


---

## 5. Componente de prioridade (`src/components/tickets/TicketPriorityLabel.tsx`)

Adicionar entrada para `NAO_PRIORIZADO` (label "Não priorizado", cor `text-muted-foreground`).

---

## 6. Validação de peso de variáveis (`src/components/variables/VariableFormDialog.tsx`)

Buscar a lista atual de variáveis (`variableService.list()`) ao abrir o diálogo e calcular:

```
sumOthers = sum(weights) - (variavelEditadaAtual?.weight ?? 0)
maxAllowed = +(1 - sumOthers).toFixed(2)
```

Regras:

- Bloquear submit se `weightNum > maxAllowed` ou se `maxAllowed <= 0` (mostrar erro: "Soma dos pesos não pode ultrapassar 1.0. Disponível: X").
- Mostrar texto de ajuda dinâmico abaixo do input: "Peso disponível: **X.XX** (soma atual das outras variáveis: Y.YY)".
- Ajustar `min` para `0.01` e `max={maxAllowed}` no input.
- Continuar exigindo `weight >= 0.01` e `<= 1.0`.

---

## 7. TicketDetail — opções de status (`src/pages/TicketDetail.tsx`)

No `<Select>` de mudança de status, **filtrar** `PENDENTE_PRIORIZACAO` e `REPRIORIZADO` (são definidos pelo sistema, não por usuário). Restante segue como hoje.

Manter regra "criador não pode assumir" para mock e API.

---

## 8. Permissões por role (mock e API)

Garantir comportamento idêntico baseado em `RoleEnum` (já é o caso, mas validar após renumeração):

- **User (0)**: vê apenas `listMine`, cria chamados, comenta nos próprios; **sem** acesso a `/admin/*`.
- **Manager/Analista (1)**: vê `listAll`, pode mudar status de chamados que não criou; **sem** acesso a `/admin/*`.
- **Admin (2)**: tudo + `/admin/variaveis` e `/admin/usuarios`.

Pontos de verificação:

- `AppSidebar` já condiciona itens admin a `RoleEnum.Admin` ✓
- `AdminUsers` / `AdminVariables` redirecionam se não-admin ✓
- `Tickets.tsx` chama `listAll` para `Admin || Manager`, senão `listMine` ✓
- `TicketDetail.canChangeStatus` já exige `Admin || Manager` ✓
- `auth.service` mock (`roleFromEmail`) — manter mapeamento `admin@admin.com → Admin (2)`, `analista@analista.com → Manager (1)`, demais `User (0)`.

Como os números mudam, basta a renumeração no enum — todo o código continua referenciando `RoleEnum.X` por nome.

Adicionar `<ProtectedRoute roles={[RoleEnum.Admin]}>` envolvendo as rotas `/admin/*` em `App.tsx` para reforçar a proteção tanto no mock quanto na API real (defesa em profundidade, sem depender só do redirect interno das páginas).

---

## 9. Páginas com filtros de status (`Tickets.tsx`)

`STATUS_LABELS` agora tem 7 entradas novas — o `Object.entries(STATUS_LABELS)` no filtro continuará funcionando automaticamente; nada a mudar além de testar visualmente.

---

## Arquivos a editar

- `src/lib/api/models.ts`
- `src/lib/api/ticket.service.ts`
- `src/lib/api/mock/db.ts`
- `src/components/tickets/TicketStatusLabel.tsx`
- `src/components/tickets/TicketPriorityLabel.tsx`
- `src/components/variables/VariableFormDialog.tsx`
- `src/pages/TicketDetail.tsx`
- `src/App.tsx` (adicionar `roles={[RoleEnum.Admin]}` nas rotas `/admin/*`)

## Sem mudanças

- `auth.service.ts`, `user.service.ts`, `variable.service.ts` (rotas), `comment.service.ts`, `http.ts` — contratos com a API permanecem.