// Общий HTTP-код: один запрос, одна обработка ошибок. Знаний о заданиях и попытках здесь нет.

export const API_BASE = "http://localhost:3001";
export type ApiConnection = { base: string; code: string };

// Адрес задаётся в интерфейсе, а не при сборке Vite.
export function makeConnection(address: string, code: string): ApiConnection {
  let url: URL;
  try { url = new URL(address.trim()); }
  catch { throw new ApiError("invalid-response", "Введите корректный HTTP(S)-адрес API."); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new ApiError("invalid-response", "Введите HTTP(S)-адрес API без логина, параметров и фрагмента.");
  }
  if (!code.trim()) throw new ApiError("invalid-response", "Введите код доступа.");
  return { base: url.href.replace(/\/+$/, ""), code: code.trim() };
}

// Однократный учебный сбой следующего сохранения, чтобы повтор работал.
let failNextSave: ApiConnection | null = null;
export function simulateSaveFailure(connection: ApiConnection): void { failNextSave = connection; }


export type ApiErrorKind = "network" | "http" | "invalid-response";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status: number | undefined;
  readonly code: string | undefined;

  constructor(kind: ApiErrorKind, message: string, status?: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

function readServerError(payload: unknown): { code?: string; message?: string } {
  if (typeof payload !== "object" || payload === null) return {};
  const error = (payload as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return {};
  const { code, message } = error as { code?: unknown; message?: unknown };
  return {
    code: typeof code === "string" ? code : undefined,
    message: typeof message === "string" ? message : undefined,
  };
}

/** Отправляет запрос и возвращает разобранный JSON. Содержимое ответа здесь НЕ проверяется. */
export async function requestJson(
  connection: ApiConnection,
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<unknown> {
  const demoFail = failNextSave === connection && method === "PUT";
  if (demoFail) failNextSave = null;
  let response: Response;
  try {
    response = await fetch(`${connection.base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        "X-Access-Code": connection.code,
        ...(demoFail ? { "X-Demo-Fail": "1" } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "network",
      "Нет связи с API. Проверьте адрес, доступность сервера и CORS.",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const { code, message } = readServerError(payload);
    throw new ApiError(
      "http",
      `Сервер вернул ошибку ${response.status}${message ? `: ${message}` : "."}${response.status === 401 ? " Проверьте код доступа и подключитесь заново." : ""}`,
      response.status,
      code,
    );
  }
  if (payload === undefined) {
    throw new ApiError("invalid-response", "Сервер ответил не в формате JSON.");
  }
  return payload;
}

export function describeError(error: unknown): string {
  return error instanceof ApiError ? error.message : "Неизвестная ошибка. Повторите действие.";
}