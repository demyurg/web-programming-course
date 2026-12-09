import type { Answer, TrainingSet } from "../domain";
import type { Attempt, Result } from "../model/apiTypes";
import { request } from "./http";

// Тип для параметров подключения
export type ConnectionConfig = {
  baseUrl: string;
  accessCode: string;
};

// Список доступных модулей (сокращенный формат для экрана выбора)
export type AvailableSet = {
  id: string;
  title: string;
  taskCount: number;
};

// Ответ от сервера на запрос доступных модулей
export type AvailableSetsResponse = {
  sets: AvailableSet[];
  currentAttemptId: string | null;
};

// Вспомогательная функция для заголовков
function getHeaders(config: ConnectionConfig) {
  return {
    "Content-Type": "application/json",
    "X-Access-Code": config.accessCode, // Передаем код доступа
  };
}

// 1. Получить список доступных модулей и указатель на текущую попытку
export async function getAvailableSets(config: ConnectionConfig) {
  return request<AvailableSetsResponse>(`${config.baseUrl}/api/available-sets`, {
    headers: getHeaders(config),
  });
}

// 2. Получить конкретный модуль (с заданиями)
export async function getSet(config: ConnectionConfig, id: string) {
  return request<TrainingSet>(`${config.baseUrl}/api/sets/${id}`, {
    headers: getHeaders(config),
  });
}

// 3. Создать попытку
export async function createAttempt(config: ConnectionConfig, setId: string) {
  return request<Attempt>(`${config.baseUrl}/api/attempts`, {
    method: "POST",
    headers: getHeaders(config),
    body: JSON.stringify({ setId }),
  });
}

// 4. Восстановить попытку
export async function getAttempt(config: ConnectionConfig, id: string) {
  return request<Attempt>(`${config.baseUrl}/api/attempts/${id}`, {
    headers: getHeaders(config),
  });
}

// 5. Сохранить ответ (PUT)
export async function saveAnswer(
  config: ConnectionConfig, 
  attemptId: string, 
  answer: Answer, 
  extraHeaders?: Record<string, string>
) {
  return request<Attempt>(
    `${config.baseUrl}/api/attempts/${attemptId}/answers/${answer.taskId}`,
    {
      method: "PUT",
      headers: { ...getHeaders(config), ...extraHeaders },
      body: JSON.stringify(answer),
    }
  );
}

// 6. Удалить ответ (DELETE)
export async function deleteAnswer(
  config: ConnectionConfig, 
  attemptId: string, 
  taskId: string, 
  extraHeaders?: Record<string, string>
) {
  return request<Attempt>(
    `${config.baseUrl}/api/attempts/${attemptId}/answers/${taskId}`,
    {
      method: "DELETE",
      headers: { ...getHeaders(config), ...extraHeaders },
    }
  );
}

// 7. Завершить попытку (Submit)
export async function submitAttempt(
  config: ConnectionConfig, 
  attemptId: string, 
  extraHeaders?: Record<string, string>
) {
  return request<Result>(
    `${config.baseUrl}/api/attempts/${attemptId}/submit`,
    {
      method: "POST",
      headers: { ...getHeaders(config), ...extraHeaders },
      body: JSON.stringify({}),
    }
  );
}

// 8. Получить результат попытки
export async function getResult(config: ConnectionConfig, attemptId: string) {
  return request<Result>(
    `${config.baseUrl}/api/attempts/${attemptId}/result`,
    {
      headers: getHeaders(config),
    }
  );
}