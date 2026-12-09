import { applyFault } from "./fault";

export const DEFAULT_SERVER_URL = "http://localhost:3001";

let currentServerUrl = DEFAULT_SERVER_URL;
let currentAccessCode = "";

export function setApiConnection(serverUrl: string, accessCode: string): void {
  currentServerUrl = serverUrl.trim().replace(/\/+$/, "") || DEFAULT_SERVER_URL;
  currentAccessCode = accessCode.trim();
}

export function getApiBase(): string {
  return `${currentServerUrl}/api`;
}

export function getAccessCode(): string {
  return currentAccessCode;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  method: string;
  url: string;
  status: number | "error" | "pending";
  duration: number;
  error?: string;
}

export type HttpErrorKind = "client" | "server";

export class HttpError extends Error {
  readonly status: number;
  readonly kind: HttpErrorKind;

  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.kind = status >= 500 ? "server" : "client";
  }
}

const CLIENT_ERROR_MESSAGES: Record<number, string> = {
  400: "некорректный запрос",
  401: "неверный или истёкший код доступа",
  403: "доступ к модулю или попытке запрещён",
  404: "ресурс не найден",
  409: "конфликт состояния попытки",
  413: "слишком большое тело запроса",
  422: "данные не прошли проверку",
  429: "слишком много запросов",
};

const SERVER_ERROR_MESSAGES: Record<number, string> = {
  500: "внутренняя ошибка сервера",
  502: "неверный ответ вышестоящего сервиса",
  503: "сервер временно недоступен",
  504: "превышено время ожидания сервера",
};

function describeHttpError(status: number): string {
  if (status >= 500) {
    const known = SERVER_ERROR_MESSAGES[status] ?? "ошибка сервера";
    return `Ошибка сервера (HTTP ${status}): ${known}`;
  }
  const known = CLIENT_ERROR_MESSAGES[status] ?? "ошибка запроса";
  return `Ошибка клиента (HTTP ${status}): ${known}`;
}

export function describeError(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    return error.kind === "server"
      ? `${error.message} Попробуйте повторить позже.`
      : error.message;
  }
  if (error instanceof Error) {
    if (error.name === "TimeoutError") {
      return "Превышено время ожидания ответа сервера. Попробуйте повторить позже.";
    }
    if (error.name === "TypeError") {
      return "Не удалось подключиться к серверу. Проверьте адрес API и запуск сервера.";
    }
    return error.message;
  }
  return fallback;
}

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    const base = describeHttpError(response.status);
    throw new HttpError(
      response.status,
      detail ? `${base}. Ответ сервера: ${detail}` : base,
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (currentAccessCode) {
    headers.set("X-Access-Code", currentAccessCode);
  }

  const url = path.startsWith("http") ? path : `${getApiBase()}${path}`;
  const fault = applyFault(method);
  if (fault === "skip") {
    const response = await fetch(url, { ...init, headers });
    return handleResponse<T>(response);
  }
  return handleResponse<T>(fault);
}
