import { API_BASE_URL } from "./config";
import type { PagedResult } from "./models";

/**
 * Token JWT usado nas requisições. Definido pelo AuthProvider via setAuthToken().
 * O AuthProvider guarda a sessão em localStorage (compartilhada entre as abas) e
 * descarta o token quando ele expira.
 */
let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setOnUnauthorized(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T>(
  path: string,
  { method = "GET", body, signal }: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (err) {
    throw new ApiError(
      "Não foi possível conectar à API. Verifique se o backend está rodando e se o CORS está liberado para este domínio.",
      0,
      err,
    );
  }

  if (response.status === 401) {
    onUnauthorized?.();
    throw new ApiError("Sessão expirada. Faça login novamente.", 401);
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  let data: unknown = undefined;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(extractErrorMessage(data, response.status, path), response.status, data);
  }

  return data as T;
}

function extractErrorMessage(data: unknown, status: number, path: string): string {
  if (typeof data === "string" && data) return data;
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (typeof obj.message === "string" && obj.message) return obj.message;
    if (typeof obj.detail === "string" && obj.detail) return obj.detail;
    if (typeof obj.title === "string" && obj.title) return obj.title;
    if (obj.errors && typeof obj.errors === "object") {
      const first = Object.values(obj.errors as Record<string, unknown>)[0];
      if (Array.isArray(first) && typeof first[0] === "string") return first[0];
      if (typeof first === "string") return first;
    }
  }
  return `Erro ${status} ao chamar ${path}`;
}

/**
 * Normaliza diferentes formatos de paginação em `PagedResult<T>`:
 * - Envelope da API .NET: `{ data, page, pageSize, totalItems, totalPages, hasNextPage, hasPreviousPage }`
 * - Envelope legado/mock: `{ items, total, page, pageSize }`
 * - Array puro: `T[]`
 */
export function normalizePaged<T>(
  raw: unknown,
  page: number,
  pageSize: number,
): PagedResult<T> {
  if (Array.isArray(raw)) {
    // Endpoints sem paginação no servidor (ex.: /User/list, /Variable/list): pagina no cliente
    const total = raw.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const start = (page - 1) * pageSize;
    return {
      data: (raw as T[]).slice(start, start + pageSize),
      page,
      pageSize,
      totalItems: total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    };
  }
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const data: T[] = Array.isArray(obj.data)
      ? (obj.data as T[])
      : Array.isArray(obj.items)
        ? (obj.items as T[])
        : [];
    const totalItems =
      typeof obj.totalItems === "number"
        ? obj.totalItems
        : typeof obj.total === "number"
          ? obj.total
          : data.length;
    const resolvedPageSize =
      typeof obj.pageSize === "number" && obj.pageSize > 0 ? obj.pageSize : pageSize;
    const resolvedPage = typeof obj.page === "number" && obj.page > 0 ? obj.page : page;
    const totalPages =
      typeof obj.totalPages === "number" && obj.totalPages > 0
        ? obj.totalPages
        : Math.max(1, Math.ceil(totalItems / resolvedPageSize));
    const hasNextPage =
      typeof obj.hasNextPage === "boolean" ? obj.hasNextPage : resolvedPage < totalPages;
    const hasPreviousPage =
      typeof obj.hasPreviousPage === "boolean" ? obj.hasPreviousPage : resolvedPage > 1;
    return {
      data,
      page: resolvedPage,
      pageSize: resolvedPageSize,
      totalItems,
      totalPages,
      hasNextPage,
      hasPreviousPage,
    };
  }
  return {
    data: [],
    page,
    pageSize,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  };
}