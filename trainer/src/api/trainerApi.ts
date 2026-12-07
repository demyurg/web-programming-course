import type { Answer, Result, ServerAttempt, TrainingSet } from "../model/domain";

const BASE = "http://localhost:3001";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export function loadSet(setId: string): Promise<TrainingSet> {
  return request<TrainingSet>(`/api/sets/${setId}`);
}

export function createAttempt(setId: string): Promise<ServerAttempt> {
  return request<ServerAttempt>("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ setId }),
  });
}

export function getAttempt(attemptId: string): Promise<ServerAttempt> {
  return request<ServerAttempt>(`/api/attempts/${attemptId}`);
}

export function putAnswer(attemptId: string, answer: Answer): Promise<ServerAttempt> {
  return request<ServerAttempt>(
    `/api/attempts/${attemptId}/answers/${answer.taskId}`,
    { method: "PUT", body: JSON.stringify(answer) },
  );
}

export function deleteAnswer(attemptId: string, taskId: string): Promise<ServerAttempt> {
  return request<ServerAttempt>(
    `/api/attempts/${attemptId}/answers/${taskId}`,
    { method: "DELETE" },
  );
}

export function submitAttempt(attemptId: string): Promise<Result> {
  return request<Result>(`/api/attempts/${attemptId}/submit`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function getResult(attemptId: string): Promise<Result> {
  return request<Result>(`/api/attempts/${attemptId}/result`);
}