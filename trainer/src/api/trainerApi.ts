let baseUrl = "http://localhost:3001";
let accessCode = "";

export function configureApi(url: string, code: string): void {
    baseUrl = url.trim().replace(/\/+$/, "");
    accessCode = code.trim();
}

export type ApiOption = {
  id: string;
  label: string;
};

export type ApiSingleChoiceTask = {
  id: string;
  kind: "single-choice";
  topic: string;
  prompt: string;
  code?: string;
  options: ApiOption[];
};

export type ApiShortTextTask = {
  id: string;
  kind: "short-text";
  topic: string;
  prompt: string;
  code?: string;
};

export type ApiTask = ApiSingleChoiceTask | ApiShortTextTask;

export type ApiSetSummary = {
  id: string;
  title: string;
  taskCount: number;
};

export type ApiAvailableSets = {
    sets: ApiSetSummary[];
    currentAttemptId: string | null;
};

export type ApiSet = {
  id: string;
  title: string;
  tasks: ApiTask[];
};

export type ApiSingleChoiceAnswer = {
  taskId: string;
  kind: "single-choice";
  optionId: string;
};

export type ApiShortTextAnswer = {
  taskId: string;
  kind: "short-text";
  text: string;
};

export type ApiAnswer = ApiSingleChoiceAnswer | ApiShortTextAnswer;

export type ApiAttempt = {
  id: string;
  setId: string;
  status: "in-progress" | "submitted";
  answers: ApiAnswer[];
  tasks: ApiTask[];
};

export type ApiResultItem = {
  taskId: string;
  status: "correct" | "incorrect" | "unanswered" | "pending-review";
  score: number | null;       //null - «ожидает проверки» (общий балл)
  maxScore: number;           //максимально возможный балл
  feedback: string;           //текст статуса
};

export type ApiResult = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;                      
  maxScore: number;
  items: ApiResultItem[];
};

//свой класс ошибки, чтобы отделять сетевые сбои (нет связи) от ошибок самого сервера (400 или 500).
class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export {ApiError};                      //экспортируем ошибку, чтобы App.tsx мог её использовать для проверки типа

//универсальный запрос, единая функция для всех запросов (ловит сетевые ошибки - если сервер выключен)
//ассинхронная - внутри будут запросы по сети, нужно время

async function request<T>(
  path: string,                                                    //путь на сервере
  init?: RequestInit & { demoFail?: boolean }                      //настройки запроса (стандартные настройки браузера + поле для проверки ошибки)
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",                            //заголовки добавляем
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (accessCode) {
    headers["X-Access-Code"] = accessCode;
  }

  if (init?.demoFail) {
    headers["X-Demo-Fail"] = "1";
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers,
    });
  } catch {
    //при отсутствии соединения / сервер не запущен
    throw new ApiError(0, "NETWORK_ERROR", "Нет соединения с учебным сервером.");
  }

  //если сервер вернул ошибку — вытаскивает её из JSON
  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = `Ошибка сервера (${response.status}).`;
    try {
      const body = (await response.json()) as {
        error?: { code?: string; message?: string };
      };
      if (body?.error?.code) code = body.error.code;
      if (body?.error?.message) message = body.error.message;
    } catch {
      //тело не JSON — оставляем сообщение по умолчанию
    }
    throw new ApiError(response.status, code, message);
  }

  //204 без тела
  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;    //ждем пока действие не завершится - await
}

//публичные методы API (каждая отвечает за строго один эндпоинт/маршрут, внутри передает нужный метод (GET, POST, PUT, DELETE)
export function fetchSets(): Promise<ApiSetSummary[]> {
  return request<ApiSetSummary[]>("/api/sets");
}

export function fetchAvailableSets(): Promise<ApiAvailableSets> {
    return request<ApiAvailableSets>("/api/available-sets");
}

export function fetchSet(setId: string): Promise<ApiSet> {
  return request<ApiSet>(`/api/sets/${encodeURIComponent(setId)}`);
}

export function createAttempt(setId: string): Promise<ApiAttempt> {                  //создание попытки
  return request<ApiAttempt>("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ setId }),
  });
}

export function getAttempt(attemptId: string): Promise<ApiAttempt> {                       //восстановление попытки
  return request<ApiAttempt>(`/api/attempts/${encodeURIComponent(attemptId)}`);
}

export function putAnswer(                                                                //сохранение ответа
  attemptId: string,
  answer: ApiAnswer,
  options?: { demoFail?: boolean }
): Promise<ApiAttempt> {
  return request<ApiAttempt>(
    `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(
      answer.taskId
    )}`,
    {
      method: "PUT",
      body: JSON.stringify(answer),
      demoFail: options?.demoFail,
    }
  );
}

export function deleteAnswer(
  attemptId: string,
  taskId: string,
  options?: { demoFail?: boolean }
): Promise<ApiAttempt> {
  return request<ApiAttempt>(
    `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(
      taskId
    )}`,
    {
      method: "DELETE",
      demoFail: options?.demoFail,
    }
  );
}

export function submitAttempt(attemptId: string): Promise<ApiResult> {                          //завершение попытки
  return request<ApiResult>(
    `/api/attempts/${encodeURIComponent(attemptId)}/submit`,
    {
      method: "POST",
      body: JSON.stringify({}),
    }
  );
}

export function getResult(attemptId: string): Promise<ApiResult> {
  return request<ApiResult>(
    `/api/attempts/${encodeURIComponent(attemptId)}/result`
  );
}