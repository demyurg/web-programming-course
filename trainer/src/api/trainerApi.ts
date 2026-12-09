import type { Answer, AttemptResult, AttemptStatus, Task } from "../domain";

export type Connection = {
  apiUrl: string;
  accessCode: string;
};

export type ServerAttempt = {
  id: string;
  setId: string;
  tasks: Task[];
  status: AttemptStatus;
  answers: Answer[];
};

export type SetInfo = {
  id: string;
  title: string;
  taskCount: number;
};

type Catalog = {
  sets: SetInfo[];
  currentAttemptId: string | null;
};

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

async function send<T>(
  connection: Connection,
  path: string,
  method: string,
  body?: unknown,
  demoFail = false
): Promise<T> {
  const headers: Record<string, string> = { "X-Access-Code": connection.accessCode };

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  if (demoFail) {
    headers["X-Demo-Fail"] = "1";
  }

  let response: Response;

  try {
    response = await fetch(connection.apiUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Нет соединения с сервером. Проверьте адрес API и доступность сервера.");
  }

  if (!response.ok) {
    const details = await response.json().catch(() => null);
    const message = response.status === 401
      ? "Введите действующий код доступа заново."
      : details?.error?.message || response.statusText;
    throw new ApiError(response.status, `Ошибка HTTP ${response.status}: ${message}`);
  }

  return response.json();
}

export function getAvailableSets(connection: Connection): Promise<Catalog> {
  return send(connection, "/api/available-sets", "GET");
}

export function createAttempt(
  connection: Connection,
  setId: string
): Promise<ServerAttempt> {
  return send(connection, "/api/attempts", "POST", { setId });
}

export function getAttempt(
  connection: Connection,
  attemptId: string
): Promise<ServerAttempt> {
  return send(connection, "/api/attempts/" + attemptId, "GET");
}

export function putAnswer(
  connection: Connection,
  attemptId: string,
  answer: Answer,
  demoFail = false
): Promise<ServerAttempt> {
  return send(
    connection,
    "/api/attempts/" + attemptId + "/answers/" + answer.taskId,
    "PUT",
    answer,
    demoFail
  );
}

export function deleteAnswer(
  connection: Connection,
  attemptId: string,
  taskId: string,
  demoFail = false
): Promise<ServerAttempt> {
  return send(
    connection,
    "/api/attempts/" + attemptId + "/answers/" + taskId,
    "DELETE",
    undefined,
    demoFail
  );
}

export function submitAttempt(
  connection: Connection,
  attemptId: string,
  demoFail = false
): Promise<AttemptResult> {
  return send(connection, "/api/attempts/" + attemptId + "/submit", "POST", {}, demoFail);
}

export function getResult(
  connection: Connection,
  attemptId: string
): Promise<AttemptResult> {
  return send(connection, "/api/attempts/" + attemptId + "/result", "GET");
}
