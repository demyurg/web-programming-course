import type { Answer, Task } from "../domain";
import { request, type ApiConfig } from "./http";

export type ResultItem = {
  taskId: string;
  status: "correct" | "incorrect" | "unanswered" | "pending-review";
  score: number | null;
  maxScore: number;
  feedback: string | null;
};

export type AttemptResultData = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;
  maxScore: number;
  items: ResultItem[];
};

export type ServerAttempt = {
  id: string;
  setId: string;
  status: "in-progress" | "submitted";
  answers: Answer[];
  tasks: Task[];
  result?: AttemptResultData | null;
};

export function createAttempt(config: ApiConfig, setId: string): Promise<ServerAttempt> {
  return request<ServerAttempt>(config, "/api/attempts", {
    method: "POST",
    body: JSON.stringify({ setId }),
  });
}

export function loadAttempt(config: ApiConfig, attemptId: string): Promise<ServerAttempt> {
  return request<ServerAttempt>(config, `/api/attempts/${attemptId}`);
}

export function saveAnswer(
  config: ApiConfig,
  attemptId: string,
  answer: Answer,
  fail = false
): Promise<ServerAttempt> {
  return request<ServerAttempt>(
    config,
    `/api/attempts/${attemptId}/answers/${answer.taskId}`,
    {
      method: "PUT",
      body: JSON.stringify(answer),
      headers: fail ? { "X-Demo-Fail": "1" } : undefined,
    }
  );
}

export function deleteAnswer(
  config: ApiConfig,
  attemptId: string,
  taskId: string
): Promise<ServerAttempt> {
  return request<ServerAttempt>(config, `/api/attempts/${attemptId}/answers/${taskId}`, {
    method: "DELETE",
  });
}

export function submitAttempt(config: ApiConfig, attemptId: string): Promise<AttemptResultData> {
  return request<AttemptResultData>(config, `/api/attempts/${attemptId}/submit`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function loadResult(config: ApiConfig, attemptId: string): Promise<AttemptResultData> {
  return request<AttemptResultData>(config, `/api/attempts/${attemptId}/result`);
}