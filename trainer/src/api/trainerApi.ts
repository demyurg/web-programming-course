import type { Answer, Task } from "../domain";

export type Connection = {
  baseUrl: string;
  accessCode: string;
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export type SetSummary = {
  id: string;
  title: string;
  taskCount: number;
};

export type ServerAttempt = {
  id: string;
  setId: string;
  tasks: Task[];
  status: "in-progress" | "submitted";
  answers: Answer[];
};

export type ResultItem = {
  taskId: string;
  status: "correct" | "incorrect" | "unanswered" | "pending-review";
  score: number | null;
  maxScore: number;
  feedback: string;
};

export type AttemptResult = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;
  maxScore: number;
  items: ResultItem[];
};

async function request<T>(
  connection: Connection,
  path: string,
  method = "GET",
  body?: unknown,
  demoFail = false,
): Promise<T> {
  const headers: Record<string, string> = { "X-Access-Code": connection.accessCode };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (demoFail) headers["X-Demo-Fail"] = "1";

  let response: Response;
  try {
    response = await fetch(connection.baseUrl + path, {
      method,
      headers,
      redirect: "error",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Нет соединения. Проверьте адрес API и доступность сервера.");
  }

  if (!response.ok) {
    let message = "Ошибка запроса";
    try {
      const data = await response.json();
      if (data?.error?.message) message = data.error.message;
    } catch {}
    throw new ApiError(response.status, `HTTP ${response.status}: ${message}`);
  }

  return response.json() as Promise<T>;
}

export function getAvailableSets(connection: Connection) {
  return request<{ sets: SetSummary[]; currentAttemptId: string | null }>(
    connection, "/api/available-sets",
  );
}

export function createAttempt(connection: Connection, setId: string) {
  return request<ServerAttempt>(connection, "/api/attempts", "POST", { setId });
}

export function getAttempt(connection: Connection, id: string) {
  return request<ServerAttempt>(connection, `/api/attempts/${encodeURIComponent(id)}`);
}

export function putAnswer(
  connection: Connection,
  attemptId: string,
  answer: Answer,
  demoFail: boolean,
) {
  return request<ServerAttempt>(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(answer.taskId)}`,
    "PUT",
    answer,
    demoFail,
  );
}

export function deleteAnswer(
  connection: Connection,
  attemptId: string,
  taskId: string,
  demoFail: boolean,
) {
  return request<ServerAttempt>(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(taskId)}`,
    "DELETE",
    undefined,
    demoFail,
  );
}

export function submitAttempt(
  connection: Connection,
  attemptId: string,
  demoFail: boolean,
) {
  return request<AttemptResult>(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/submit`,
    "POST",
    {},
    demoFail,
  );
}

export function getResult(connection: Connection, attemptId: string) {
  return request<AttemptResult>(
    connection,
    `/api/attempts/${encodeURIComponent(attemptId)}/result`,
  );
}
