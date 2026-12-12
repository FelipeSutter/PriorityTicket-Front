// Enums espelhando o backend .NET

export enum RoleEnum {
  User = 0,
  Manager = 1,
  Admin = 2,
}

export enum StatusEnum {
  PENDENTE_PRIORIZACAO = 0,
  ABERTO = 1,
  EM_PROGRESSO = 2,
  RESOLVIDO = 3,
  FECHADO = 4,
  CANCELADO = 5,
  REPRIORIZADO = 6,
}

export enum PriorityLevelEnum {
  NAO_PRIORIZADO = -1,
  BAIXA = 0,
  MEDIA = 1,
  ALTA = 2,
  CRITICA = 3,
}

// Models

export interface User {
  id: string;
  name: string;
  email: string;
  role: RoleEnum;
  createdAt: string;
  updatedAt: string;
}

export interface Variable {
  id: string;
  name: string;
  description: string;
  weight: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketVariable {
  id: string;
  ticketId: string;
  variableId: string;
  variableName: string;
  value: number;
  /** Peso usado no último cálculo (criação ou repriorização): Σ(valor × weightApplied) = priorityScore */
  weightApplied: number;
  /** true quando a variável foi excluída depois da criação do chamado */
  variableDeleted?: boolean;
  createdAt: string;
}

export interface Ticket {
  id: string;
  name: string;
  description: string;
  userId: string;
  userName?: string | null;
  userEmail?: string | null;
  userUpdatedId?: string | null;
  userUpdatedName?: string | null;
  userUpdatedEmail?: string | null;
  status: StatusEnum;
  priorityLevel: PriorityLevelEnum;
  priorityScore: number;
  variables?: TicketVariable[];
  createdAt: string;
  updatedAt: string | null;
}

/** Item do histórico de status (tb_logs): quem fez a mudança e o período do status */
export interface TicketStatusLog {
  id: string;
  ticketId: string;
  status: StatusEnum;
  /** null = mudança feita pelo sistema (ou usuário excluído) */
  userId: string | null;
  userName: string | null;
  createdAt: string;
  /** null = status atual */
  endedAt: string | null;
}

// ---------------------------------------------------------------- Dashboards
/** Períodos do filtro dos dashboards (null = todo o período) */
export type DashboardPeriod = 7 | 30 | 90 | 365 | null;

export interface DashboardOverview {
  days: number | null;
  totalTickets: number;
  activeTickets: number;
  resolvedTickets: number;
  /** segundos; null = nenhum chamado resolvido */
  averageResolutionSeconds: number | null;
  byStatus: { status: StatusEnum; total: number }[];
  byPriorityLevel: { priorityLevel: PriorityLevelEnum; total: number }[];
  /** tempo médio em cada status (registros do histórico já encerrados) */
  timeInStatus: { status: StatusEnum; averageSeconds: number; samples: number }[];
  timeByPriorityLevel: {
    priorityLevel: PriorityLevelEnum;
    tickets: number;
    averageFirstResponseSeconds: number | null;
    averageResolutionSeconds: number | null;
    resolved: number;
  }[];
}

export interface ModelDivergence {
  ticketId: string;
  ticketName: string;
  weightedLevel: PriorityLevelEnum;
  weightedScore: number;
  matrixLevel: PriorityLevelEnum;
  impact: number;
  urgency: number;
  reason: string;
}

export interface ModelComparison {
  days: number | null;
  /** false quando as variáveis "Impacto" e "Urgência" não existem */
  available: boolean;
  message: string | null;
  impactVariableName: string | null;
  urgencyVariableName: string | null;
  comparedTickets: number;
  agreementCount: number;
  /** 0–100 */
  agreementPercent: number;
  weightedHigher: number;
  weightedLower: number;
  /** matrix[nível ponderado][nível da matriz], níveis 0 (Baixo) a 3 (Crítico) */
  matrix: number[][];
  divergences: ModelDivergence[];
}

export interface Comment {
  id: string;
  content: string;
  ticketId: string;
  userId: string;
  userName: string;
  createdAt: string;
  updatedAt: string;
}

// Auth payloads

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  userId: string;
  name: string;
  email: string;
  token: string;
  role: RoleEnum | string; // backend pode retornar string "User"/"Admin"
  expiresAt: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  role: RoleEnum;
  Password: string;
}

// Ticket payloads

export interface CreateTicketRequest {
  name: string;
  description: string;
  userId: string;
  variables: { variableId: string; value: number }[];
}

export interface UpdateTicketRequest {
  name?: string;
  description?: string;
  status?: StatusEnum;
}

/** Filtros da listagem de chamados (aplicados no back-end, antes da paginação) */
export interface TicketListFilters {
  status?: StatusEnum;
  priorityLevel?: PriorityLevelEnum;
  search?: string;
}

// User payloads

/** Role é opcional: sem ela o back-end mantém a função atual. Só Admin altera role. */
export interface UpdateUserRequest {
  name: string;
  email: string;
  role?: RoleEnum;
}

// Paginação

export interface PageRequest {
  page?: number;
  pageSize?: number;
  /** Termo de busca aplicado à lista inteira, antes da paginação */
  search?: string;
}

/** Status que analistas/administradores podem escolher (os demais são definidos pelo sistema) */
export const MANUAL_STATUSES: StatusEnum[] = [
  StatusEnum.ABERTO,
  StatusEnum.EM_PROGRESSO,
  StatusEnum.RESOLVIDO,
  StatusEnum.FECHADO,
  StatusEnum.CANCELADO,
];

/** Status de chamados finalizados (não podem ser repriorizados; ficam no fim do ranking) */
export const FINISHED_STATUSES: StatusEnum[] = [
  StatusEnum.RESOLVIDO,
  StatusEnum.FECHADO,
  StatusEnum.CANCELADO,
];

/** Encerramento definitivo: o chamado não pode mais ser alterado */
export const FINAL_STATUSES: StatusEnum[] = [StatusEnum.FECHADO, StatusEnum.CANCELADO];

export interface PagedResult<T> {
  data: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

// Update de senha

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// Helpers de label

export const STATUS_LABELS: Record<StatusEnum, string> = {
  [StatusEnum.PENDENTE_PRIORIZACAO]: "Pendente priorização",
  [StatusEnum.ABERTO]: "Aberto",
  [StatusEnum.EM_PROGRESSO]: "Em progresso",
  [StatusEnum.RESOLVIDO]: "Resolvido",
  [StatusEnum.FECHADO]: "Fechado",
  [StatusEnum.CANCELADO]: "Cancelado",
  [StatusEnum.REPRIORIZADO]: "Repriorizado",
};

export const PRIORITY_LABELS: Record<PriorityLevelEnum, string> = {
  [PriorityLevelEnum.NAO_PRIORIZADO]: "Não priorizado",
  [PriorityLevelEnum.BAIXA]: "Baixo",
  [PriorityLevelEnum.MEDIA]: "Médio",
  [PriorityLevelEnum.ALTA]: "Alto",
  [PriorityLevelEnum.CRITICA]: "Crítico",
};

export const ROLE_LABELS: Record<RoleEnum, string> = {
  [RoleEnum.Admin]: "Administrador",
  [RoleEnum.User]: "Usuário",
  [RoleEnum.Manager]: "Analista",
};

export function normalizeRole(role: RoleEnum | string | number): RoleEnum {
  if (typeof role === "number") return role as RoleEnum;
  const map: Record<string, RoleEnum> = {
    Admin: RoleEnum.Admin,
    User: RoleEnum.User,
    Manager: RoleEnum.Manager,
    Analyst: RoleEnum.Manager,
  };
  return map[role] ?? RoleEnum.User;
}
