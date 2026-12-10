import type {
  Answer, Result, AttemptA6, AvailableSetsResponse,
} from "../model/domain";

async function request<T>(
  baseUrl: string,
  code: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = { "X-Access-Code": code };
  if (init?.body) headers["Content-Type"] = "application/json";

  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Неверный код доступа или срок его действия истек");
    }
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export function getAvailableSets(baseUrl: string, code: string) {
  return request<AvailableSetsResponse>(baseUrl, code, "/api/available-sets");
}

export function createAttempt(baseUrl: string, code: string, setId: string) {
  return request<AttemptA6>(baseUrl, code, "/api/attempts", {
    method: "POST",
    body: JSON.stringify({ setId }),
  });
}

export function getAttempt(baseUrl: string, code: string, attemptId: string) {
  return request<AttemptA6>(baseUrl, code, `/api/attempts/${attemptId}`);
}

export function putAnswer(baseUrl: string, code: string, attemptId: string, answer: Answer) {
  return request<AttemptA6>(baseUrl, code, `/api/attempts/${attemptId}/answers/${answer.taskId}`, {
    method: "PUT",
    body: JSON.stringify(answer),
  });
}

export function deleteAnswer(baseUrl: string, code: string, attemptId: string, taskId: string) {
  return request<AttemptA6>(baseUrl, code, `/api/attempts/${attemptId}/answers/${taskId}`, {
    method: "DELETE",
  });
}

export function submitAttempt(baseUrl: string, code: string, attemptId: string) {
  return request<Result>(baseUrl, code, `/api/attempts/${attemptId}/submit`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}