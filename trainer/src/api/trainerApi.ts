import type { TrainingSet, Answer, Task, ApiAttempt, ApiResult, ApiSet } from "../model/domain";

// Серверные типы
type ServerTask = {
  id: string;
  kind: "single-choice" | "short-text";
  topic: string;
  prompt: string;
  options?: { id: string; label: string }[];
  code?: string;
};

type ServerSet = {
  id: string;
  title: string;
  tasks: ServerTask[];
};

type AvailableSetsResponse = {
  sets: { id: string; title: string; taskCount: number }[];
  currentAttemptId: string | null;
};

// Преобразователи
function mapServerTask(task: ServerTask): Task {
  return {
    id: task.id,
    kind: task.kind,
    topic: task.topic,
    text: task.prompt,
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

// Универсальная обработка ответа
async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: { message: "Unknown error" } }));
    throw new Error(error.error?.message || `HTTP ${response.status}`);
  }
  return response.json();
}

// === API ФУНКЦИИ С КОДОМ ДОСТУПА ===

// Получить доступные модули
export async function getAvailableSets(
  apiBase: string,
  accessCode: string
): Promise<AvailableSetsResponse> {
  const response = await fetch(`${apiBase}/api/available-sets`, {
    headers: { "X-Access-Code": accessCode },
  });
  return handleResponse<AvailableSetsResponse>(response);
}

// Создать попытку
export async function createAttempt(
  apiBase: string,
  accessCode: string,
  setId: string
): Promise<ApiAttempt> {
  const response = await fetch(`${apiBase}/api/attempts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Access-Code": accessCode,
    },
    body: JSON.stringify({ setId }),
  });
  return handleResponse<ApiAttempt>(response);
}

// Получить попытку по ID
export async function getAttempt(
  apiBase: string,
  accessCode: string,
  id: string
): Promise<ApiAttempt> {
  const response = await fetch(`${apiBase}/api/attempts/${id}`, {
    headers: { "X-Access-Code": accessCode },
  });
  return handleResponse<ApiAttempt>(response);
}

// Сохранить ответ
export async function saveAnswer(
  apiBase: string,
  accessCode: string,
  attemptId: string,
  taskId: string,
  answer: Answer
): Promise<ApiAttempt> {
  const response = await fetch(
    `${apiBase}/api/attempts/${attemptId}/answers/${taskId}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "X-Access-Code": accessCode,
      },
      body: JSON.stringify(answer),
    }
  );
  return handleResponse<ApiAttempt>(response);
}

// Очистить ответ
export async function deleteAnswer(
  apiBase: string,
  accessCode: string,
  attemptId: string,
  taskId: string
): Promise<ApiAttempt> {
  const response = await fetch(
    `${apiBase}/api/attempts/${attemptId}/answers/${taskId}`,
    {
      method: "DELETE",
      headers: { "X-Access-Code": accessCode },
    }
  );
  return handleResponse<ApiAttempt>(response);
}

// Завершить попытку
export async function submitAttempt(
  apiBase: string,
  accessCode: string,
  attemptId: string
): Promise<ApiResult> {
  const response = await fetch(`${apiBase}/api/attempts/${attemptId}/submit`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Access-Code": accessCode,
    },
    body: JSON.stringify({}),
  });
  return handleResponse<ApiResult>(response);
}

// Получить результат
export async function getResult(
  apiBase: string,
  accessCode: string,
  attemptId: string
): Promise<ApiResult> {
  const response = await fetch(`${apiBase}/api/attempts/${attemptId}/result`, {
    headers: { "X-Access-Code": accessCode },
  });
  return handleResponse<ApiResult>(response);
}