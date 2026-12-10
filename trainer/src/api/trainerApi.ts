import type {
  Answer,
  ApiConnection,
  AttemptResult,
  AvailableSetsResponse,
  ServerAttempt,
  TrainingSetSummary,
} from "../domain";

export const DEFAULT_API_BASE_URL = "http://localhost:3001";

export class ApiError extends Error {
  status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.status = status;
  }
}

export function normalizeBaseUrl(rawUrl: string): string {
  return rawUrl.trim().replace(/\/+$/, "");
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function request(
  connection: ApiConnection,
  path: string,
  init: RequestInit = {},
  demoFail = false,
): Promise<unknown> {
  const baseUrl = normalizeBaseUrl(connection.baseUrl);
  const headers: Record<string, string> = {
    "X-Access-Code": connection.accessCode,
  };

  if (init.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (demoFail) {
    headers["X-Demo-Fail"] = "1";
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      `Нет соединения с сервером ${baseUrl}. Проверьте адрес API и доступность сервера.`,
    );
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    if (response.status === 401) {
      throw new ApiError(
        "Неверный код доступа (HTTP 401). Введите код заново.",
        401,
      );
    }
    if (!response.ok) {
      throw new ApiError(`Ошибка сервера (HTTP ${response.status}).`, response.status);
    }
    throw new ApiError("Сервер вернул некорректный JSON.", response.status);
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new ApiError(
        "Неверный код доступа (HTTP 401). Введите код заново.",
        401,
      );
    }
    const serverMessage =
      isObject(data) && isObject(data.error) && typeof data.error.message === "string"
        ? `HTTP ${response.status}: ${data.error.message}`
        : `Ошибка сервера (HTTP ${response.status}).`;
    throw new ApiError(serverMessage, response.status);
  }

  return data;
}

function assertSetSummary(item: unknown): item is TrainingSetSummary {
  return (
    isObject(item) &&
    typeof item.id === "string" &&
    typeof item.title === "string" &&
    typeof item.taskCount === "number"
  );
}

function assertAttempt(data: unknown): ServerAttempt {
  if (
    !isObject(data) ||
    typeof data.id !== "string" ||
    typeof data.setId !== "string" ||
    !Array.isArray(data.tasks) ||
    (data.status !== "in-progress" && data.status !== "submitted") ||
    !Array.isArray(data.answers)
  ) {
    throw new ApiError("Сервер вернул некорректные данные попытки.");
  }
  return data as ServerAttempt;
}

function assertResult(data: unknown): AttemptResult {
  if (
    !isObject(data) ||
    typeof data.attemptId !== "string" ||
    (data.status !== "graded" && data.status !== "pending-review") ||
    (data.score !== null && typeof data.score !== "number") ||
    typeof data.maxScore !== "number" ||
    !Array.isArray(data.items)
  ) {
    throw new ApiError("Сервер вернул некорректные данные результата.");
  }
  return data as AttemptResult;
}

export async function getAvailableSets(
  connection: ApiConnection,
): Promise<AvailableSetsResponse> {
  const data = await request(connection, "/api/available-sets");
  if (
    !isObject(data) ||
    !Array.isArray(data.sets) ||
    !data.sets.every(assertSetSummary) ||
    (data.currentAttemptId !== null && typeof data.currentAttemptId !== "string")
  ) {
    throw new ApiError("Сервер вернул некорректный список доступных модулей.");
  }
  return {
    sets: data.sets,
    currentAttemptId: data.currentAttemptId,
  };
}

export async function createAttempt(
  connection: ApiConnection,
  setId: string,
  demoFail = false,
): Promise<ServerAttempt> {
  const data = await request(
    connection,
    "/api/attempts",
    { method: "POST", body: JSON.stringify({ setId }) },
    demoFail,
  );
  return assertAttempt(data);
}

export async function getAttempt(
  connection: ApiConnection,
  attemptId: string,
): Promise<ServerAttempt> {
  const data = await request(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}`,
  );
  return assertAttempt(data);
}

export async function saveAnswer(
  connection: ApiConnection,
  attemptId: string,
  answer: Answer,
  demoFail = false,
): Promise<ServerAttempt> {
  const data = await request(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(answer.taskId)}`,
    { method: "PUT", body: JSON.stringify(answer) },
    demoFail,
  );
  return assertAttempt(data);
}

export async function deleteAnswer(
  connection: ApiConnection,
  attemptId: string,
  taskId: string,
  demoFail = false,
): Promise<ServerAttempt> {
  const data = await request(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(taskId)}`,
    { method: "DELETE" },
    demoFail,
  );
  return assertAttempt(data);
}

export async function submitAttempt(
  connection: ApiConnection,
  attemptId: string,
  demoFail = false,
): Promise<AttemptResult> {
  const data = await request(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/submit`,
    { method: "POST", body: JSON.stringify({}) },
    demoFail,
  );
  return assertResult(data);
}

export async function getAttemptResult(
  connection: ApiConnection,
  attemptId: string,
): Promise<AttemptResult> {
  const data = await request(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/result`,
  );
  return assertResult(data);
}