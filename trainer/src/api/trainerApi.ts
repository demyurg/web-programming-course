// Базовый URL учебного сервера
const API_BASE = 'http://localhost:3001';

// Типы ответов сервера
export type ServerAnswer =
  | { taskId: string; kind: 'single-choice'; optionId: string }
  | { taskId: string; kind: 'short-text'; text: string };

export type ServerAttempt = {
  id: string;
  setId: string;
  status: 'in-progress' | 'submitted';
  answers: ServerAnswer[];
};

export type ServerResult = {
  attemptId: string;
  status: 'graded' | 'pending-review';
  score: number | null;
  maxScore: number;
  items: Array<{
    taskId: string;
    status: 'correct' | 'incorrect' | 'unanswered' | 'pending-review';
    score: number | null;
    maxScore: number;
    feedback: string | null;
  }>;
};

// Вспомогательная функция для запросов
async function request<T>(
  method: string,
  path: string,
  body?: unknown
): Promise<T> {
  const url = `${API_BASE}${path}`;
  
  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };

  if (body !== undefined) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
  }

  // Если нет тела ответа (например, 204 No Content)
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// Получить список модулей
export async function getSets(): Promise<Array<{ id: string; title: string; taskCount: number }>> {
  return request('GET', '/api/sets');
}

// Получить конкретный модуль
export async function getSet(setId: string): Promise<{ id: string; title: string; tasks: any[] }> {
  return request('GET', `/api/sets/${setId}`);
}

// Создать новую попытку
export async function createAttempt(setId: string): Promise<ServerAttempt> {
  return request('POST', '/api/attempts', { setId });
}

// Получить попытку по ID
export async function getAttempt(attemptId: string): Promise<ServerAttempt> {
  return request('GET', `/api/attempts/${attemptId}`);
}

// Сохранить ответ
export async function saveAnswer(
  attemptId: string,
  taskId: string,
  answer: ServerAnswer
): Promise<ServerAttempt> {
  return request('PUT', `/api/attempts/${attemptId}/answers/${taskId}`, answer);
}

// Очистить ответ
export async function clearAnswer(
  attemptId: string,
  taskId: string
): Promise<ServerAttempt> {
  return request('DELETE', `/api/attempts/${attemptId}/answers/${taskId}`);
}

// Завершить попытку
export async function submitAttempt(attemptId: string): Promise<ServerAttempt> {
  return request('POST', `/api/attempts/${attemptId}/submit`, {});
}

// Получить результат
export async function getResult(attemptId: string): Promise<ServerResult> {
  return request('GET', `/api/attempts/${attemptId}/result`);
}