import {
  PriorityLevelEnum,
  RoleEnum,
  StatusEnum,
  type Comment,
  type Ticket,
  type User,
  type Variable,
} from "../models";

const now = () => new Date().toISOString();
const daysAgo = (n: number) =>
  new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

export const mockUsers: User[] = [
  {
    id: "u-001",
    name: "Ana Souza",
    email: "ana.souza@empresa.com",
    role: RoleEnum.Admin,
    createdAt: daysAgo(120),
    updatedAt: daysAgo(2),
  },
  {
    id: "u-002",
    name: "Bruno Lima",
    email: "bruno.lima@empresa.com",
    role: RoleEnum.Manager,
    createdAt: daysAgo(90),
    updatedAt: daysAgo(5),
  },
  {
    id: "u-003",
    name: "Carla Mendes",
    email: "carla.mendes@empresa.com",
    role: RoleEnum.User,
    createdAt: daysAgo(60),
    updatedAt: daysAgo(1),
  },
  {
    id: "u-004",
    name: "Diego Ferreira",
    email: "diego.ferreira@empresa.com",
    role: RoleEnum.User,
    createdAt: daysAgo(45),
    updatedAt: daysAgo(3),
  },
  {
    id: "u-005",
    name: "Eduarda Pires",
    email: "eduarda.pires@empresa.com",
    role: RoleEnum.Manager,
    createdAt: daysAgo(30),
    updatedAt: daysAgo(7),
  },
];

export const mockVariables: Variable[] = [
  {
    id: "v-impacto",
    name: "Impacto no negócio",
    description: "Quantos usuários ou processos são afetados",
    weight: 0.4,
    createdAt: daysAgo(150),
    updatedAt: daysAgo(30),
  },
  {
    id: "v-urgencia",
    name: "Urgência",
    description: "Tempo máximo aceitável para resolução",
    weight: 0.3,
    createdAt: daysAgo(150),
    updatedAt: daysAgo(30),
  },
  {
    id: "v-criticidade",
    name: "Criticidade do sistema",
    description: "O quanto o sistema afetado é crítico",
    weight: 0.2,
    createdAt: daysAgo(150),
    updatedAt: daysAgo(30),
  },
  {
    id: "v-sla",
    name: "Risco de SLA",
    description: "Probabilidade de violar o SLA do contrato",
    weight: 0.1,
    createdAt: daysAgo(150),
    updatedAt: daysAgo(30),
  },
];

function tv(ticketId: string, varId: string, value: number) {
  const v = mockVariables.find((x) => x.id === varId)!;
  return {
    id: `tv-${ticketId}-${varId}`,
    ticketId,
    variableId: varId,
    variableName: v.name,
    value,
    weightApplied: +(value * v.weight).toFixed(2),
    createdAt: daysAgo(5),
  };
}

export const mockTickets: Ticket[] = [
  {
    id: "t-1001",
    name: "Servidor de produção fora do ar",
    description:
      "O servidor principal de aplicação parou de responder por volta das 14h. Vários setores estão sem acesso ao sistema.",
    userId: "u-003",
    userName: "Carla Mendes",
    userEmail: "carla.mendes@empresa.com",
    userUpdatedId: "u-002",
    userUpdatedName: "Bruno Lima",
    userUpdatedEmail: "bruno.lima@empresa.com",
    status: StatusEnum.EM_PROGRESSO,
    priorityLevel: PriorityLevelEnum.CRITICA,
    priorityScore: 4.7,
    variables: [
      tv("t-1001", "v-impacto", 5),
      tv("t-1001", "v-urgencia", 5),
      tv("t-1001", "v-criticidade", 5),
      tv("t-1001", "v-sla", 4),
    ],
    createdAt: daysAgo(1),
    updatedAt: daysAgo(0),
  },
  {
    id: "t-1002",
    name: "Erro ao gerar relatório mensal",
    description:
      "Ao tentar exportar o relatório de vendas em PDF, o sistema retorna erro 500.",
    userId: "u-004",
    userName: "Diego Ferreira",
    userEmail: "diego.ferreira@empresa.com",
    userUpdatedId: null,
    userUpdatedName: null,
    userUpdatedEmail: null,
    status: StatusEnum.ABERTO,
    priorityLevel: PriorityLevelEnum.ALTA,
    priorityScore: 3.8,
    variables: [
      tv("t-1002", "v-impacto", 4),
      tv("t-1002", "v-urgencia", 4),
      tv("t-1002", "v-criticidade", 4),
      tv("t-1002", "v-sla", 3),
    ],
    createdAt: daysAgo(2),
    updatedAt: daysAgo(2),
  },
  {
    id: "t-1003",
    name: "Solicitação de novo acesso ao CRM",
    description: "Novo colaborador do time comercial precisa de acesso ao CRM com perfil vendedor.",
    userId: "u-003",
    userName: "Carla Mendes",
    userEmail: "carla.mendes@empresa.com",
    userUpdatedId: "u-005",
    userUpdatedName: "Eduarda Pires",
    userUpdatedEmail: "eduarda.pires@empresa.com",
    status: StatusEnum.PENDENTE_PRIORIZACAO,
    priorityLevel: PriorityLevelEnum.BAIXA,
    priorityScore: 1.4,
    variables: [
      tv("t-1003", "v-impacto", 2),
      tv("t-1003", "v-urgencia", 1),
      tv("t-1003", "v-criticidade", 1),
      tv("t-1003", "v-sla", 2),
    ],
    createdAt: daysAgo(4),
    updatedAt: daysAgo(1),
  },
  {
    id: "t-1004",
    name: "Lentidão no ERP financeiro",
    description:
      "Usuários do financeiro relatam lentidão ao abrir telas de contas a pagar desde ontem.",
    userId: "u-004",
    userName: "Diego Ferreira",
    userEmail: "diego.ferreira@empresa.com",
    userUpdatedId: "u-002",
    userUpdatedName: "Bruno Lima",
    userUpdatedEmail: "bruno.lima@empresa.com",
    status: StatusEnum.EM_PROGRESSO,
    priorityLevel: PriorityLevelEnum.MEDIA,
    priorityScore: 2.6,
    variables: [
      tv("t-1004", "v-impacto", 3),
      tv("t-1004", "v-urgencia", 3),
      tv("t-1004", "v-criticidade", 2),
      tv("t-1004", "v-sla", 2),
    ],
    createdAt: daysAgo(3),
    updatedAt: daysAgo(0),
  },
  {
    id: "t-1005",
    name: "Atualização de impressora de etiquetas",
    description: "Driver da impressora Zebra do setor de logística desatualizado.",
    userId: "u-003",
    userName: "Carla Mendes",
    userEmail: "carla.mendes@empresa.com",
    userUpdatedId: "u-002",
    userUpdatedName: "Bruno Lima",
    userUpdatedEmail: "bruno.lima@empresa.com",
    status: StatusEnum.RESOLVIDO,
    priorityLevel: PriorityLevelEnum.BAIXA,
    priorityScore: 1.5,
    variables: [
      tv("t-1005", "v-impacto", 2),
      tv("t-1005", "v-urgencia", 1),
      tv("t-1005", "v-criticidade", 2),
      tv("t-1005", "v-sla", 1),
    ],
    createdAt: daysAgo(8),
    updatedAt: daysAgo(2),
  },
  {
    id: "t-1006",
    name: "Erro de login no portal do cliente",
    description: "Vários clientes relatam erro 403 ao tentar logar no portal externo.",
    userId: "u-004",
    userName: "Diego Ferreira",
    userEmail: "diego.ferreira@empresa.com",
    userUpdatedId: "u-002",
    userUpdatedName: "Bruno Lima",
    userUpdatedEmail: "bruno.lima@empresa.com",
    status: StatusEnum.REPRIORIZADO,
    priorityLevel: PriorityLevelEnum.ALTA,
    priorityScore: 4.0,
    variables: [
      tv("t-1006", "v-impacto", 4),
      tv("t-1006", "v-urgencia", 5),
      tv("t-1006", "v-criticidade", 4),
      tv("t-1006", "v-sla", 3),
    ],
    createdAt: daysAgo(6),
    updatedAt: daysAgo(0),
  },
  {
    id: "t-1007",
    name: "Reset de senha do AD",
    description: "Usuário esqueceu a senha do domínio.",
    userId: "u-003",
    userName: "Carla Mendes",
    userEmail: "carla.mendes@empresa.com",
    userUpdatedId: null,
    userUpdatedName: null,
    userUpdatedEmail: null,
    status: StatusEnum.CANCELADO,
    priorityLevel: PriorityLevelEnum.BAIXA,
    priorityScore: 0.7,
    variables: [
      tv("t-1007", "v-impacto", 1),
      tv("t-1007", "v-urgencia", 1),
      tv("t-1007", "v-criticidade", 1),
      tv("t-1007", "v-sla", 1),
    ],
    createdAt: daysAgo(15),
    updatedAt: daysAgo(14),
  },
];

export const mockComments: Comment[] = [
  {
    id: "c-1",
    content: "Time de infra já está investigando. Identificamos pico de CPU no host.",
    ticketId: "t-1001",
    userId: "u-002",
    userName: "Bruno Lima",
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
  {
    id: "c-2",
    content: "Reiniciamos o serviço de aplicação. Aguardando confirmação dos usuários.",
    ticketId: "t-1001",
    userId: "u-002",
    userName: "Bruno Lima",
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
  {
    id: "c-3",
    content: "Aqui no comercial voltou a funcionar, obrigada!",
    ticketId: "t-1001",
    userId: "u-003",
    userName: "Carla Mendes",
    createdAt: daysAgo(0),
    updatedAt: daysAgo(0),
  },
  {
    id: "c-4",
    content: "Consegui reproduzir o erro. Parece ser problema na query de agregação.",
    ticketId: "t-1002",
    userId: "u-005",
    userName: "Eduarda Pires",
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },
];

export const mockState = {
  users: [...mockUsers],
  variables: [...mockVariables],
  tickets: [...mockTickets],
  comments: [...mockComments],
  // usuário "logado" por padrão no mock
  currentUserId: "u-001",
};

export function mockNow() {
  return now();
}

export function genId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

export function delay<T>(value: T, ms = 250): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}