import type {
  Answer,
  Attempt,
  Result,
  AvailableSetsResponse,
} from "../model/domain";

export type ApiConfig = {
  baseUrl: string;
  accessCode: string;
};

async function request<T>(
  config: ApiConfig,
  path: string,
  options?: RequestInit
): Promise<T> {
  const cleanBase = config.baseUrl.replace(/\/+$/, "");
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };

  if (config.accessCode.trim()) {
    headers["X-Access-Code"] = config.accessCode.trim();
  }

  const res = await fetch(`${cleanBase}/api${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errorData = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(errorData.error?.message || `Ошибка сервера: ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export const trainerApi = {
  // 1. Получить доступные модули и текущую попытку (A6)
  getAvailableSets: (config: ApiConfig) =>
    request<AvailableSetsResponse>(config, "/available-sets"),

  // 2. Создать или возобновить попытку выбранного модуля
  createAttempt: (config: ApiConfig, setId: string) =>
    request<Attempt>(config, "/attempts", {
      method: "POST",
      body: JSON.stringify({ setId }),
    }),

  // 3. Получить попытку по ID
  getAttempt: (config: ApiConfig, attemptId: string) =>
    request<Attempt>(config, `/attempts/${attemptId}`),

  // 4. Получить результат завершённой попытки
  getAttemptResult: (config: ApiConfig, attemptId: string) =>
    request<Result>(config, `/attempts/${attemptId}/result`),

  // 5. Сохранить ответ
  saveAnswer: (config: ApiConfig, attemptId: string, answer: Answer) =>
    request<Attempt>(config, `/attempts/${attemptId}/answers/${answer.taskId}`, {
      method: "PUT",
      body: JSON.stringify(answer),
    }),

  // 6. Удалить ответ
  deleteAnswer: (config: ApiConfig, attemptId: string, taskId: string) =>
    request<Attempt>(config, `/attempts/${attemptId}/answers/${taskId}`, {
      method: "DELETE",
    }),

  // 7. Завершить попытку
  submitAttempt: (config: ApiConfig, attemptId: string) =>
    request<Result>(config, `/attempts/${attemptId}/submit`, {
      method: "POST",
      body: JSON.stringify({}),
    }),
};