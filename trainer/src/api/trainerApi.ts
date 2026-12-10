// Обращения к учебному API и проверка того, что пришло из сети.
// Данные извне не считаются правильными: каждый ответ проверяется перед использованием.
import type { Answer, ChoiceOption, Task, TrainingSet } from "../domain";
import { ApiError, requestJson } from "./http";
import type { AttemptResult, ResultItem, ResultItemStatus, ServerAttempt } from "./types";

type Rec = Record<string, unknown>;

function isRecord(value: unknown): value is Rec {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function bad(where: string): never {
  throw new ApiError("invalid-response", `Сервер вернул неожиданные данные (${where}).`);
}

function str(rec: Rec, key: string, where: string): string {
  const value = rec[key];
  return typeof value === "string" ? value : bad(`${where}.${key}`);
}

function list(value: unknown, where: string): unknown[] {
  return Array.isArray(value) ? value : bad(where);
}

function parseOption(value: unknown, where: string): ChoiceOption {
  if (!isRecord(value)) return bad(where);
  return { id: str(value, "id", where), label: str(value, "label", where) };
}

function parseTask(value: unknown, where: string): Task {
  if (!isRecord(value)) return bad(where);
  if (value.code !== undefined && typeof value.code !== "string") return bad(`${where}.code`);
  const base = {
    id: str(value, "id", where),
    topic: str(value, "topic", where),
    prompt: str(value, "prompt", where),
    ...(typeof value.code === "string" ? { code: value.code } : {}),
  };
  if (value.kind === "short-text") return { ...base, kind: "short-text" };
  if (value.kind === "single-choice") {
    const options = list(value.options, `${where}.options`).map((item, i) =>
      parseOption(item, `${where}.options[${i}]`),
    );
    return { ...base, kind: "single-choice", options };
  }
  return bad(`${where}.kind`);
}

function parseSet(value: unknown): TrainingSet {
  if (!isRecord(value)) return bad("set");
  return {
    id: str(value, "id", "set"),
    title: str(value, "title", "set"),
    tasks: list(value.tasks, "set.tasks").map((item, i) => parseTask(item, `set.tasks[${i}]`)),
  };
}

function parseAnswer(value: unknown, where: string): Answer {
  if (!isRecord(value)) return bad(where);
  const taskId = str(value, "taskId", where);
  if (value.kind === "single-choice") {
    return { taskId, kind: "single-choice", optionId: str(value, "optionId", where) };
  }
  if (value.kind === "short-text") {
    return { taskId, kind: "short-text", text: str(value, "text", where) };
  }
  return bad(`${where}.kind`);
}

function parseAttempt(value: unknown): ServerAttempt {
  if (!isRecord(value)) return bad("attempt");
  const status = value.status;
  if (status !== "in-progress" && status !== "submitted") return bad("attempt.status");
  return {
    id: str(value, "id", "attempt"),
    setId: str(value, "setId", "attempt"),
    status,
    answers: list(value.answers, "attempt.answers").map((item, i) =>
      parseAnswer(item, `attempt.answers[${i}]`),
    ),
  };
}

const ITEM_STATUSES: ResultItemStatus[] = ["unanswered", "pending-review", "correct", "incorrect"];

function numberOrNull(rec: Rec, key: string, where: string): number | null {
  const value = rec[key];
  if (value === null) return null;
  return typeof value === "number" ? value : bad(`${where}.${key}`);
}

function parseResultItem(value: unknown, where: string): ResultItem {
  if (!isRecord(value)) return bad(where);
  const status = ITEM_STATUSES.find((s) => s === value.status);
  const maxScore = value.maxScore;
  if (status === undefined) return bad(`${where}.status`);
  if (typeof maxScore !== "number") return bad(`${where}.maxScore`);
  return {
    taskId: str(value, "taskId", where),
    status,
    score: numberOrNull(value, "score", where),
    maxScore,
    feedback: str(value, "feedback", where),
  };
}

function parseResult(value: unknown): AttemptResult {
  if (!isRecord(value)) return bad("result");
  const status = value.status;
  if (status !== "graded" && status !== "pending-review") return bad("result.status");
  if (typeof value.maxScore !== "number") return bad("result.maxScore");
  return {
    attemptId: str(value, "attemptId", "result"),
    status,
    score: numberOrNull(value, "score", "result"),
    maxScore: value.maxScore,
    items: list(value.items, "result.items").map((item, i) =>
      parseResultItem(item, `result.items[${i}]`),
    ),
  };
}

// ---- Операции API ----

/** Первый модуль из списка: GET /api/sets, затем GET /api/sets/:id. */
export async function loadTrainingSet(): Promise<TrainingSet> {
  const summaries = list(await requestJson("GET", "/api/sets"), "sets");
  const first = summaries[0];
  if (!isRecord(first)) throw new ApiError("invalid-response", "Сервер не вернул ни одного модуля.");
  const setId = str(first, "id", "sets[0]");
  return parseSet(await requestJson("GET", `/api/sets/${encodeURIComponent(setId)}`));
}

export async function createAttempt(setId: string): Promise<ServerAttempt> {
  return parseAttempt(await requestJson("POST", "/api/attempts", { setId }));
}

export async function fetchAttempt(attemptId: string): Promise<ServerAttempt> {
  return parseAttempt(await requestJson("GET", `/api/attempts/${encodeURIComponent(attemptId)}`));
}

/** PUT заменяет ответ на то же задание. Тело — ровно Answer из контракта. */
export async function saveAnswer(attemptId: string, answer: Answer): Promise<ServerAttempt> {
  const path = `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(answer.taskId)}`;
  return parseAttempt(await requestJson("PUT", path, answer));
}

export async function removeAnswer(attemptId: string, taskId: string): Promise<ServerAttempt> {
  const path = `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(taskId)}`;
  return parseAttempt(await requestJson("DELETE", path));
}

/** submit отправляет пустой объект; оценку считает только сервер. */
export async function submitAttempt(attemptId: string): Promise<AttemptResult> {
  return parseResult(
    await requestJson("POST", `/api/attempts/${encodeURIComponent(attemptId)}/submit`, {}),
  );
}

export async function fetchResult(attemptId: string): Promise<AttemptResult> {
  return parseResult(
    await requestJson("GET", `/api/attempts/${encodeURIComponent(attemptId)}/result`),
  );
}
