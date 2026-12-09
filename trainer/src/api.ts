import type { TrainingSet, Answer } from "./domain";

const API_BASE = "http://localhost:3001";

export type ApiSet = { id: string; title: string; taskCount: number };
export type ApiAttempt = {
  id: string;
  setId: string;
  status: "in-progress" | "submitted";
  answers: Answer[];
};
export type ApiResult = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;
  maxScore: number;
  items: ResultItem[];
};
export type ResultItem = {
  taskId: string;
  status: "correct" | "incorrect" | "unanswered" | "pending-review";
  score: number | null;
  maxScore: number;
  feedback?: string;
};

async function checkResponse(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return response.json();
}

export async function fetchSets(): Promise<ApiSet[]> {
  const response = await fetch(`${API_BASE}/api/sets`);
  return (await checkResponse(response)) as ApiSet[];
}

export async function fetchSetById(id: string): Promise<TrainingSet> {
  const response = await fetch(`${API_BASE}/api/sets/${id}`);
  return (await checkResponse(response)) as TrainingSet;
}

export async function createAttempt(setId: string): Promise<ApiAttempt> {
  const response = await fetch(`${API_BASE}/api/attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ setId }),
  });
  return (await checkResponse(response)) as ApiAttempt;
}

export async function fetchAttempt(id: string): Promise<ApiAttempt> {
  const response = await fetch(`${API_BASE}/api/attempts/${id}`);
  return (await checkResponse(response)) as ApiAttempt;
}

export async function saveAnswer(
  attemptId: string,
  answer: Answer
): Promise<ApiAttempt> {
  const response = await fetch(
    `${API_BASE}/api/attempts/${attemptId}/answers/${answer.taskId}`,
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(answer),
    }
  );
  return (await checkResponse(response)) as ApiAttempt;
}

export async function deleteAnswer(
  attemptId: string,
  taskId: string
): Promise<ApiAttempt> {
  const response = await fetch(
    `${API_BASE}/api/attempts/${attemptId}/answers/${taskId}`,
    { method: "DELETE" }
  );
  return (await checkResponse(response)) as ApiAttempt;
}

export async function submitAttempt(attemptId: string): Promise<ApiResult> {
  const response = await fetch(
    `${API_BASE}/api/attempts/${attemptId}/submit`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }
  );
  return (await checkResponse(response)) as ApiResult;
}

export async function fetchResult(attemptId: string): Promise<ApiResult> {
  const response = await fetch(
    `${API_BASE}/api/attempts/${attemptId}/result`
  );
  return (await checkResponse(response)) as ApiResult;
}