import type { Answer } from "../domain";
import type { Connection } from "../connection";
import type { AvailableSets, Result, ServerAttempt } from "../server-model";
import {
  parseAttempt,
  parseAvailableSets,
  parseErrorMessage,
  parseResult,
} from "./parse";


export type ApiError = {
  kind: "network" | "http" | "invalid";
  status?: number;
  message: string;
};

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export function isUnauthorized(error: ApiError): boolean {
  return error.kind === "http" && error.status === 401;
}

let demoFail = false;
export function setDemoFail(enabled: boolean): void {
  demoFail = enabled;
}

function fail(
  kind: ApiError["kind"],
  message: string,
  status?: number,
): { ok: false; error: ApiError } {
  return { ok: false, error: { kind, message, status } };
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    const message = parseErrorMessage(body);
    if (message !== undefined) return `${message} (HTTP ${response.status})`;
  } catch {
  }
  return `Ошибка сервера (HTTP ${response.status})`;
}

async function request<T>(
  connection: Connection,
  path: string,
  method: "GET" | "POST" | "PUT" | "DELETE",
  body: unknown,
  parse: (value: unknown) => T | undefined,
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    "X-Access-Code": connection.code,
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (demoFail) headers["X-Demo-Fail"] = "1";

  let response: Response;
  try {
    response = await fetch(`${connection.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return fail(
      "network",
      `Нет соединения с сервером ${connection.baseUrl}. Проверьте адрес и что сервер запущен.`,
    );
  }

  if (!response.ok) {
    return fail("http", await readErrorMessage(response), response.status);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return fail("invalid", "Сервер вернул не JSON.", response.status);
  }

  const data = parse(json);
  if (data === undefined) {
    return fail("invalid", "Ответ сервера не соответствует контракту.", response.status);
  }
  return { ok: true, data };
}

function enc(part: string): string {
  return encodeURIComponent(part);
}


export function fetchAvailableSets(
  connection: Connection,
): Promise<ApiResult<AvailableSets>> {
  return request(connection, "/api/available-sets", "GET", undefined, parseAvailableSets);
}


export function startAttempt(
  connection: Connection,
  setId: string,
): Promise<ApiResult<ServerAttempt>> {
  return request(connection, "/api/attempts", "POST", { setId }, parseAttempt);
}

export function fetchAttempt(
  connection: Connection,
  attemptId: string,
): Promise<ApiResult<ServerAttempt>> {
  return request(connection, `/api/attempts/${enc(attemptId)}`, "GET", undefined, parseAttempt);
}

export function saveAnswer(
  connection: Connection,
  attemptId: string,
  answer: Answer,
): Promise<ApiResult<ServerAttempt>> {
  return request(
    connection,
    `/api/attempts/${enc(attemptId)}/answers/${enc(answer.taskId)}`,
    "PUT",
    answer,
    parseAttempt,
  );
}

export function deleteAnswer(
  connection: Connection,
  attemptId: string,
  taskId: string,
): Promise<ApiResult<ServerAttempt>> {
  return request(
    connection,
    `/api/attempts/${enc(attemptId)}/answers/${enc(taskId)}`,
    "DELETE",
    undefined,
    parseAttempt,
  );
}

export function submitServerAttempt(
  connection: Connection,
  attemptId: string,
): Promise<ApiResult<Result>> {
  return request(connection, `/api/attempts/${enc(attemptId)}/submit`, "POST", {}, parseResult);
}

export function fetchResult(
  connection: Connection,
  attemptId: string,
): Promise<ApiResult<Result>> {
  return request(
    connection,
    `/api/attempts/${enc(attemptId)}/result`,
    "GET",
    undefined,
    parseResult,
  );
}