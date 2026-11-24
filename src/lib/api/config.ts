/**
 * Base URL da API .NET do PriorityTicket.
 * Pode ser sobrescrita via VITE_API_BASE_URL para apontar
 * para um túnel (ngrok) ou ambiente publicado (Azure, etc.).
 */
export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ||
  "https://localhost:7263/api";

/**
 * Quando true, todos os services retornam dados mockados em vez
 * de chamar a API real. Útil para visualizar o layout antes do
 * backend estar acessível. Padrão: true.
 * Para desligar: defina VITE_USE_MOCK="false" no .env.
 */
export const USE_MOCK =
  (import.meta.env.VITE_USE_MOCK as string | undefined)?.toLowerCase() !== "false";