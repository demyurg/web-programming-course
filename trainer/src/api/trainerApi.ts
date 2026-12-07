import type { TrainingSet, Answer } from "../domain";

export async function fetchAvailableSets(apiUrl: string, code: string) {
  const response = await fetch(`${apiUrl}/api/available-sets`, {
    headers: { "X-Access-Code": code },
  });
  if (!response.ok) throw new Error("Ошибка получения модулей");
  return response.json();
}

export async function createAttempt(apiUrl: string, code: string, setId: string) {
  const response = await fetch(`${apiUrl}/api/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Access-Code": code },
    body: JSON.stringify({ setId }),
  });
  if (!response.ok) throw new Error("Ошибка создания попытки");
  return response.json();
}

export async function fetchAttempt(apiUrl: string, code: string, attemptId: string) {
  const response = await fetch(`${apiUrl}/api/attempts/${attemptId}`, {
    headers: { "X-Access-Code": code }, 
  });
  if (!response.ok) throw new Error("Попытка не найдена");
  return response.json();
}

export async function saveAnswer(apiUrl: string, code: string, attemptId: string, answer: Answer) {
  const response = await fetch(`${apiUrl}/api/attempts/${attemptId}/answers/${answer.taskId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Access-Code": code },
    body: JSON.stringify(answer),
  });
  if (!response.ok) throw new Error("Ошибка сохранения ответа");
  return response.json();
}

export async function deleteAnswer(apiUrl: string, code: string, attemptId: string, taskId: string) {
  const response = await fetch(`${apiUrl}/api/attempts/${attemptId}/answers/${taskId}`, {
    method: "DELETE",
    headers: { "X-Access-Code": code },
  });
  if (!response.ok) throw new Error("Ошибка удаления ответа");
  return response.json();
}

export async function submitAttempt(apiUrl: string, code: string, attemptId: string) {
  const response = await fetch(`${apiUrl}/api/attempts/${attemptId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Access-Code": code },
    body: JSON.stringify({}),
  });
  if (!response.ok) throw new Error("Ошибка завершения попытки");
  return response.json();
}

export async function fetchResult(apiUrl: string, code: string, attemptId: string) {
  const response = await fetch(`${apiUrl}/api/attempts/${attemptId}/result`, {
    headers: { "X-Access-Code": code },
  });
  if (!response.ok) throw new Error("Ошибка загрузки результата");
  return response.json();
}