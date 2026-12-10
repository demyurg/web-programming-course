
import type { Answer, Task } from "../domain";

export type ApiConnection = {
  address: string;
  accessCode: string;
};

export type ModuleInfo = {
  id: string;
  title: string;
  taskCount: number;
};

export type AvailableSets = {
  sets: ModuleInfo[];
  currentAttemptId: string | null;
};

export type ServerAttempt = {
  id: string;
  setId: string;
  status: "in-progress" | "submitted";
  tasks: Task[];
  answers: Answer[];
};

export type ServerResultItem = {
  taskId: string;
  status: "correct" | "incorrect" | "unanswered" | "pending-review";
  score: number | null;
  maxScore: number;
  feedback: string;
};

export type ServerResult = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;
  maxScore: number;
  items: ServerResultItem[];
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

// Проверка данных сервера
function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isAnswer(v: unknown): v is Answer {
  return isObject(v) && typeof v.taskId === "string" &&
    ((v.kind === "single-choice" && typeof v.optionId === "string") ||
     (v.kind === "short-text" && typeof v.text === "string"));
}

function isTask(v: unknown): v is Task {
  return isObject(v) &&
    typeof v.id === "string" &&
    typeof v.topic === "string" &&
    typeof v.prompt === "string" &&
    (v.code === undefined || typeof v.code === "string") &&
    (v.kind === "short-text" ||
      (v.kind === "single-choice" && Array.isArray(v.options) &&
        v.options.every(o => isObject(o) &&
          typeof o.id === "string" && typeof o.label === "string")));
}

function isAvailableSets(v: unknown): v is AvailableSets {
  return isObject(v) &&
    Array.isArray(v.sets) &&
    v.sets.every(s =>
      isObject(s) &&
      typeof s.id === "string" &&
      typeof s.title === "string" &&
      typeof s.taskCount === "number" &&
      Number.isInteger(s.taskCount) &&
      s.taskCount >= 0
    ) &&
    (v.currentAttemptId === null ||
      typeof v.currentAttemptId === "string");
}

function isAttempt(v: unknown): v is ServerAttempt {
  return isObject(v) &&
    typeof v.id === "string" &&
    typeof v.setId === "string" &&
    (v.status === "in-progress" || v.status === "submitted") &&
    Array.isArray(v.tasks) &&
    v.tasks.every(isTask) &&
    Array.isArray(v.answers) &&
    v.answers.every(isAnswer);
}

function isResult(v: unknown): v is ServerResult {
  return isObject(v) && typeof v.attemptId === "string" &&
    (v.status === "graded" || v.status === "pending-review") &&
    (v.score === null || typeof v.score === "number") &&
    typeof v.maxScore === "number" && Array.isArray(v.items) &&
    v.items.every(i => isObject(i) && typeof i.taskId === "string" &&
      ["correct", "incorrect", "unanswered", "pending-review"].some(s => s === i.status) &&
      (i.score === null || typeof i.score === "number") &&
      typeof i.maxScore === "number" && typeof i.feedback === "string");
}

// Общая функция запроса
async function request<T>(
  connection: ApiConnection,
  path: string,
  validate: (v: unknown) => v is T,
  options: RequestInit = {},
  demoFail = false
): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");
  headers.set("X-Access-Code", connection.accessCode);

  if (demoFail) headers.set("X-Demo-Fail", "1");

  const address = connection.address.trim().replace(/\/+$/, "");

  let response: Response;

  try {
    response = await fetch(address + "/api" + path, {
      ...options,
      headers
    });
  } catch {
    throw new ApiError(
      0,
      "NETWORK_ERROR",
      "Нет соединения с сервером."
    );
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);

    throw new ApiError(
      response.status,
      data?.error?.code || "HTTP_ERROR",
      `HTTP ${response.status}: ${data?.error?.message || "Ошибка запроса"}`
    );
  }

  const data: unknown = await response.json().catch(() => null);

  if (!validate(data)) {
    throw new ApiError(
      response.status,
      "INVALID_DATA",
      "Некорректные данные сервера."
    );
  }

  return data;
}

// Получение доступных модулей
export function loadAvailableSets(connection: ApiConnection) {
  return request(connection, "/available-sets", isAvailableSets);
}

// Создание попытки выбранного модуля
export function createAttempt(
  connection: ApiConnection,
  setId: string
) {
  return request(connection, "/attempts", isAttempt, {
    method: "POST",
    body: JSON.stringify({ setId }),
  });
}

// Восстановление попытки
export function loadAttempt(
  connection: ApiConnection,
  attemptId: string
) {
  return request(
    connection,
    `/attempts/${attemptId}`,
    isAttempt
  );
}

// Сохранение ответа
export function saveAnswer(
  connection: ApiConnection,
  attemptId: string,
  answer: Answer,
  demoFail = false
) {
  return request(
    connection,
    `/attempts/${attemptId}/answers/${answer.taskId}`,
    isAttempt,
    {
      method: "PUT",
      body: JSON.stringify(answer),
    },
    demoFail
  );
}

// Удаление ответа
export function deleteAnswer(
  connection: ApiConnection,
  attemptId: string,
  taskId: string
) {
  return request(
    connection,
    `/attempts/${attemptId}/answers/${taskId}`,
    isAttempt,
    {
      method: "DELETE",
    }
  );
}

// Завершение попытки
export function submitAttempt(
  connection: ApiConnection,
  attemptId: string
) {
  return request(
    connection,
    `/attempts/${attemptId}/submit`,
    isResult,
    {
      method: "POST",
      body: JSON.stringify({}),
    }
  );
}

// Получение результата
export function loadResult(
  connection: ApiConnection,
  attemptId: string
) {
  return request(
    connection,
    `/attempts/${attemptId}/result`,
    isResult
  );
}
