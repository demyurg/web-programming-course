import type { Answer, TrainingSet } from "../model/domain";

export type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success" }
  | { status: "error"; message: string };

// Контракт Attempt: {id, setId, status, answers}
export type Attempt = {
  id: string;
  setId: string;
  status: "in-progress" | "submitted";
  answers: Answer[];
};

// Контракт Result: {attemptId, status, score, maxScore, items}
export type Result = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;
  maxScore: number;
  items: {
    taskId: string;
    status: "correct" | "incorrect" | "unanswered" | "pending-review";
    score: number | null;
    maxScore: number;
    feedback: string;
  }[];
};

const BASE = "http://localhost:3001";

async function jsonRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export function fetchSet(id: string) {
  return jsonRequest<TrainingSet>(`${BASE}/api/sets/${id}`);
}

export function createAttempt(setId: string) {
  return jsonRequest<Attempt>(`${BASE}/api/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ setId }),
  });
}

export function fetchAttempt(id: string) {
  return jsonRequest<Attempt>(`${BASE}/api/attempts/${id}`);
}

export function saveAnswer(attemptId: string, taskId: string, answer: Answer) {
  return jsonRequest<Attempt>(
    `${BASE}/api/attempts/${attemptId}/answers/${taskId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answer),
    }
  );
}

export function deleteAnswer(attemptId: string, taskId: string) {
  return jsonRequest<Attempt>(
    `${BASE}/api/attempts/${attemptId}/answers/${taskId}`,
    { method: "DELETE" }
  );
}

// submit возвращает Result (а не Attempt!)
export function submitAttempt(attemptId: string) {
  return jsonRequest<Result>(`${BASE}/api/attempts/${attemptId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
}

export function fetchResult(attemptId: string) {
  return jsonRequest<Result>(`${BASE}/api/attempts/${attemptId}/result`);
}