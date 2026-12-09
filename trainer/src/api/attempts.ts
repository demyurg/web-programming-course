import type { Answer, Attempt, AttemptResult } from "../model/domain";
import { request } from "./http";

export async function createAttempt(setId: string): Promise<Attempt> {
  return request<Attempt>("/attempts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ setId }),
  });
}

export async function saveAnswer(
  attemptId: string,
  answer: Answer,
): Promise<Answer> {
  return request<Answer>(`/attempts/${attemptId}/answers/${answer.taskId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(answer),
  });
}

export async function deleteAnswer(
  attemptId: string,
  taskId: string,
): Promise<void> {
  return request<void>(`/attempts/${attemptId}/answers/${taskId}`, {
    method: "DELETE",
  });
}

export async function submitAttempt(attemptId: string): Promise<AttemptResult> {
  return request<AttemptResult>(`/attempts/${attemptId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
}

export async function fetchResult(attemptId: string): Promise<AttemptResult> {
  return request<AttemptResult>(`/attempts/${attemptId}/result`);
}

export async function fetchAttempt(attemptId: string): Promise<Attempt> {
  return request<Attempt>(`/attempts/${attemptId}`);
}
