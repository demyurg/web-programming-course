import type { TrainingSet, Answer, Task, ApiAttempt, ApiResult } from "../model/domain";

const API_BASE = "http://localhost:3001";

// === СЕРВЕРНЫЕ ТИПЫ (то, что реально приходит с сервера) ===
type ServerTask = {
  id: string;
  kind: "single-choice" | "short-text";
  topic: string;
  prompt: string;  // ← сервер называет поле prompt, а не text
  options?: { id: string; label: string }[];
  code?: string;
};

type ServerSet = {
  id: string;
  title: string;
  tasks: ServerTask[];
};

// === ПРЕОБРАЗОВАТЕЛИ (маппинг серверного формата во внутренний) ===
function mapServerTask(task: ServerTask): Task {
  return {
    id: task.id,
    kind: task.kind,
    topic: task.topic,
    text: task.prompt,  // ← вот здесь магия: prompt → text
    options: task.options ?? [],
    code: task.code,
  };
}

function mapServerSet(serverSet: ServerSet): TrainingSet {
  return {
    id: serverSet.id,
    title: serverSet.title,
    tasks: serverSet.tasks.map(mapServerTask),
  };
}

// === УНИВЕРСАЛЬНАЯ ОБРАБОТКА ОТВЕТА ===
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: "Unknown error" } }));
    throw new Error(error.error?.message || `HTTP ${response.status}`);
  }
  return response.json();
}

// === API ФУНКЦИИ ===

// Получить модуль по ID (с преобразованием prompt → text)
export async function getSet(id: string): Promise<TrainingSet> {
  const response = await fetch(`${API_BASE}/api/sets/${id}`);
  const serverSet = await handleResponse<ServerSet>(response);
  return mapServerSet(serverSet);  // ← преобразуем серверный формат во внутренний
}

// Создать попытку
export async function createAttempt(setId: string): Promise<ApiAttempt> {
  const response = await fetch(`${API_BASE}/api/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ setId }),
  });
  return handleResponse<ApiAttempt>(response);
}

// Получить попытку по ID (для восстановления)
export async function getAttempt(id: string): Promise<ApiAttempt> {
  const response = await fetch(`${API_BASE}/api/attempts/${id}`);
  return handleResponse<ApiAttempt>(response);
}

// Сохранить ответ
export async function saveAnswer(
  attemptId: string,
  taskId: string,
  answer: Answer
): Promise<ApiAttempt> {
  const response = await fetch(
    `${API_BASE}/api/attempts/${attemptId}/answers/${taskId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answer),
    }
  );
  return handleResponse<ApiAttempt>(response);
}

// Очистить ответ
export async function deleteAnswer(
  attemptId: string,
  taskId: string
): Promise<ApiAttempt> {
  const response = await fetch(
    `${API_BASE}/api/attempts/${attemptId}/answers/${taskId}`,
    { method: "DELETE" }
  );
  return handleResponse<ApiAttempt>(response);
}

// Завершить попытку
export async function submitAttempt(attemptId: string): Promise<ApiResult> {
  const response = await fetch(`${API_BASE}/api/attempts/${attemptId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  return handleResponse<ApiResult>(response);
}

// Получить результат
export async function getResult(attemptId: string): Promise<ApiResult> {
  const response = await fetch(`${API_BASE}/api/attempts/${attemptId}/result`);
  return handleResponse<ApiResult>(response);
}