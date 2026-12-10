// Общий HTTP-код: один запрос, одна обработка ошибок. Знаний о заданиях и попытках здесь нет.

export const API_BASE = "http://localhost:3001";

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

// Для показа ошибки на защите: откройте клиент с ?demoFail=1 — сервер ответит 500.
function demoFailHeaders(): Record<string, string> {
  try {
    return new URLSearchParams(window.location.search).get("demoFail") === "1"
      ? { "X-Demo-Fail": "1" }
      : {};
  } catch {
    return {};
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
  method: "GET" | "POST" | "PUT" | "DELETE",
  path: string,
  body?: unknown,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...demoFailHeaders(),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "network",
      "Нет связи с сервером. Проверьте, что он запущен: node course/server/server.mjs.",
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
      `Сервер вернул ошибку ${response.status}${message ? `: ${message}` : "."}`,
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
