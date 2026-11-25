import {
  FINISHED_STATUSES,
  PriorityLevelEnum,
  RoleEnum,
  StatusEnum,
  type Comment,
  type Ticket,
  type TicketStatusLog,
  type TicketVariable,
  type User,
  type Variable,
} from "../models";
import { calculateScore, priorityFromScore } from "../priority";

/**
 * Dados em memória usados quando VITE_USE_MOCK="true".
 * Seguem as mesmas regras do back-end: pesos das variáveis do TCC (soma 1.00),
 * weightApplied = peso da variável na criação, score = Σ(valor × peso).
 */

const now = () => new Date().toISOString();
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

export const mockUsers: User[] = [
  { id: "u-001", name: "Ana Souza", email: "ana.souza@empresa.com", role: RoleEnum.Admin, createdAt: daysAgo(120), updatedAt: daysAgo(2) },
  { id: "u-002", name: "Bruno Lima", email: "bruno.lima@empresa.com", role: RoleEnum.Manager, createdAt: daysAgo(90), updatedAt: daysAgo(5) },
  { id: "u-003", name: "Carla Mendes", email: "carla.mendes@empresa.com", role: RoleEnum.User, createdAt: daysAgo(60), updatedAt: daysAgo(1) },
  { id: "u-004", name: "Diego Ferreira", email: "diego.ferreira@empresa.com", role: RoleEnum.User, createdAt: daysAgo(45), updatedAt: daysAgo(3) },
  { id: "u-005", name: "Eduarda Pires", email: "eduarda.pires@empresa.com", role: RoleEnum.Manager, createdAt: daysAgo(30), updatedAt: daysAgo(7) },
];

export const mockVariables: Variable[] = [
  { id: "v-impacto", name: "Impacto", description: "Alcance do problema: de 1 (apenas um usuário) a 5 (empresa inteira).", weight: 0.35, createdAt: daysAgo(150), updatedAt: daysAgo(30) },
  { id: "v-urgencia", name: "Urgência", description: "Necessidade de rapidez: de 1 (pode esperar dias) a 5 (resolver imediatamente).", weight: 0.3, createdAt: daysAgo(150), updatedAt: daysAgo(30) },
  { id: "v-criticidade", name: "Criticidade", description: "Criticidade do serviço: de 1 (sistema secundário) a 5 (financeiro/operacional).", weight: 0.2, createdAt: daysAgo(150), updatedAt: daysAgo(30) },
  { id: "v-solucao", name: "Solução alternativa", description: "Existe workaround? 1 = existe solução alternativa, 5 = não existe alternativa.", weight: 0.15, createdAt: daysAgo(150), updatedAt: daysAgo(30) },
];

const userById = (id: string | null) => mockUsers.find((u) => u.id === id) ?? null;

/** Valores na ordem: Impacto, Urgência, Criticidade, Solução alternativa */
function buildTicket(t: {
  id: string;
  name: string;
  description: string;
  userId: string;
  userUpdatedId: string | null;
  status: StatusEnum;
  values: [number, number, number, number];
  createdDaysAgo: number;
  updatedDaysAgo: number;
}): Ticket {
  const variables: TicketVariable[] = mockVariables.map((v, i) => ({
    id: `tv-${t.id}-${v.id}`,
    ticketId: t.id,
    variableId: v.id,
    variableName: v.name,
    value: t.values[i],
    weightApplied: v.weight,
    variableDeleted: false,
    createdAt: daysAgo(t.createdDaysAgo),
  }));

  const pending = t.status === StatusEnum.PENDENTE_PRIORIZACAO;
  const score = pending ? 0 : calculateScore(variables.map((v) => ({ value: v.value, weight: v.weightApplied })));
  const creator = userById(t.userId)!;
  const assignee = userById(t.userUpdatedId);

  return {
    id: t.id,
    name: t.name,
    description: t.description,
    userId: creator.id,
    userName: creator.name,
    userEmail: creator.email,
    userUpdatedId: assignee?.id ?? null,
    userUpdatedName: assignee?.name ?? null,
    userUpdatedEmail: assignee?.email ?? null,
    status: t.status,
    priorityLevel: pending ? PriorityLevelEnum.NAO_PRIORIZADO : priorityFromScore(score),
    priorityScore: score,
    variables,
    createdAt: daysAgo(t.createdDaysAgo),
    updatedAt: daysAgo(t.updatedDaysAgo),
  };
}

export const mockTickets: Ticket[] = [
  buildTicket({ id: "t-1001", name: "Servidor de produção fora do ar", description: "O servidor principal de aplicação parou de responder por volta das 14h. Vários setores estão sem acesso ao sistema.", userId: "u-003", userUpdatedId: "u-002", status: StatusEnum.EM_PROGRESSO, values: [5, 5, 5, 4], createdDaysAgo: 1, updatedDaysAgo: 0 }),
  buildTicket({ id: "t-1002", name: "Erro ao gerar relatório mensal", description: "Ao tentar exportar o relatório de vendas em PDF, o sistema retorna erro 500.", userId: "u-004", userUpdatedId: null, status: StatusEnum.ABERTO, values: [4, 4, 4, 3], createdDaysAgo: 2, updatedDaysAgo: 2 }),
  buildTicket({ id: "t-1003", name: "Solicitação de novo acesso ao CRM", description: "Novo colaborador do time comercial precisa de acesso ao CRM com perfil vendedor.", userId: "u-003", userUpdatedId: null, status: StatusEnum.PENDENTE_PRIORIZACAO, values: [2, 1, 1, 2], createdDaysAgo: 0, updatedDaysAgo: 0 }),
  buildTicket({ id: "t-1004", name: "Lentidão no ERP financeiro", description: "Usuários do financeiro relatam lentidão ao abrir telas de contas a pagar desde ontem.", userId: "u-004", userUpdatedId: "u-002", status: StatusEnum.EM_PROGRESSO, values: [3, 3, 2, 2], createdDaysAgo: 3, updatedDaysAgo: 0 }),
  buildTicket({ id: "t-1005", name: "Atualização de impressora de etiquetas", description: "Driver da impressora Zebra do setor de logística desatualizado.", userId: "u-003", userUpdatedId: "u-002", status: StatusEnum.RESOLVIDO, values: [2, 1, 2, 1], createdDaysAgo: 8, updatedDaysAgo: 2 }),
  buildTicket({ id: "t-1006", name: "Erro de login no portal do cliente", description: "Vários clientes relatam erro 403 ao tentar logar no portal externo.", userId: "u-004", userUpdatedId: "u-005", status: StatusEnum.REPRIORIZADO, values: [4, 5, 4, 3], createdDaysAgo: 6, updatedDaysAgo: 0 }),
  buildTicket({ id: "t-1007", name: "Reset de senha do AD", description: "Usuário esqueceu a senha do domínio e não consegue acessar a estação.", userId: "u-003", userUpdatedId: null, status: StatusEnum.CANCELADO, values: [1, 1, 1, 1], createdDaysAgo: 15, updatedDaysAgo: 14 }),
];

export const mockComments: Comment[] = [
  { id: "c-1", content: "Time de infra já está investigando. Identificamos pico de CPU no host.", ticketId: "t-1001", userId: "u-002", userName: "Bruno Lima", createdAt: daysAgo(1), updatedAt: daysAgo(1) },
  { id: "c-2", content: "Reiniciamos o serviço de aplicação. Aguardando confirmação dos usuários.", ticketId: "t-1001", userId: "u-002", userName: "Bruno Lima", createdAt: daysAgo(0), updatedAt: daysAgo(0) },
  { id: "c-3", content: "Aqui no comercial voltou a funcionar, obrigada!", ticketId: "t-1001", userId: "u-003", userName: "Carla Mendes", createdAt: daysAgo(0), updatedAt: daysAgo(0) },
  { id: "c-4", content: "Consegui reproduzir o erro. Parece ser problema na query de agregação.", ticketId: "t-1002", userId: "u-005", userName: "Eduarda Pires", createdAt: daysAgo(1), updatedAt: daysAgo(1) },
];

/**
 * Histórico coerente com o status atual de cada chamado (mesma lógica da carga de exemplo da API):
 * abertura e priorização são do sistema; as demais mudanças, do analista responsável
 * (ou da administradora, na repriorização sem responsável).
 */
function buildLogs(t: Ticket): TicketStatusLog[] {
  const paths: Record<StatusEnum, StatusEnum[]> = {
    [StatusEnum.PENDENTE_PRIORIZACAO]: [StatusEnum.PENDENTE_PRIORIZACAO],
    [StatusEnum.ABERTO]: [StatusEnum.PENDENTE_PRIORIZACAO, StatusEnum.ABERTO],
    [StatusEnum.EM_PROGRESSO]: [StatusEnum.PENDENTE_PRIORIZACAO, StatusEnum.ABERTO, StatusEnum.EM_PROGRESSO],
    [StatusEnum.RESOLVIDO]: [StatusEnum.PENDENTE_PRIORIZACAO, StatusEnum.ABERTO, StatusEnum.EM_PROGRESSO, StatusEnum.RESOLVIDO],
    [StatusEnum.FECHADO]: [StatusEnum.PENDENTE_PRIORIZACAO, StatusEnum.ABERTO, StatusEnum.EM_PROGRESSO, StatusEnum.RESOLVIDO, StatusEnum.FECHADO],
    [StatusEnum.CANCELADO]: [StatusEnum.PENDENTE_PRIORIZACAO, StatusEnum.ABERTO, StatusEnum.CANCELADO],
    [StatusEnum.REPRIORIZADO]: [StatusEnum.PENDENTE_PRIORIZACAO, StatusEnum.ABERTO, StatusEnum.REPRIORIZADO],
  };
  const path = paths[t.status];
  const start = new Date(t.createdAt).getTime();
  const end = new Date(t.updatedAt ?? t.createdAt).getTime();
  const at = (i: number) =>
    new Date(i === 0 ? start : i === 1 ? start + 60_000 : start + 60_000 + ((end - start - 60_000) * (i - 1)) / (path.length - 2)).toISOString();
  return path.map((status, i) => {
    const user =
      i < 2 ? null : status === StatusEnum.REPRIORIZADO && !t.userUpdatedId ? userById("u-001") : userById(t.userUpdatedId ?? null);
    return {
      id: `log-${t.id}-${i}`,
      ticketId: t.id,
      status,
      userId: user?.id ?? null,
      userName: user?.name ?? null,
      createdAt: at(i),
      endedAt: i < path.length - 1 ? at(i + 1) : null,
    };
  });
}

export const mockState = {
  users: [...mockUsers],
  variables: [...mockVariables],
  tickets: [...mockTickets],
  comments: [...mockComments],
  logs: mockTickets.flatMap(buildLogs),
  // usuário "logado" por padrão no mock
  currentUserId: "u-001",
};

const FINISHED = new Set(FINISHED_STATUSES);

/**
 * Mesma ordenação do back-end: ativos antes dos finalizados, depois nível,
 * score e, em empate, o mais antigo primeiro.
 */
export function rankTickets(items: Ticket[]): Ticket[] {
  return [...items].sort(
    (a, b) =>
      Number(FINISHED.has(a.status)) - Number(FINISHED.has(b.status)) ||
      b.priorityLevel - a.priorityLevel ||
      b.priorityScore - a.priorityScore ||
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

/** Registra uma mudança de status no mock (encerra o status anterior, como a API) */
export function addMockLog(ticketId: string, status: StatusEnum, userId: string | null) {
  const now = new Date().toISOString();
  mockState.logs.forEach((l) => {
    if (l.ticketId === ticketId && l.endedAt === null) l.endedAt = now;
  });
  const user = userId ? mockState.users.find((u) => u.id === userId) ?? null : null;
  mockState.logs.push({
    id: `log-${ticketId}-${mockState.logs.length}`,
    ticketId,
    status,
    userId: user?.id ?? null,
    userName: user?.name ?? null,
    createdAt: now,
    endedAt: null,
  });
}

export function mockNow() {
  return now();
}

export function genId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function delay<T>(value: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
