// Правила границы «локальное / подтверждённое сервером». Без React и без сети.
import { findAnswer, isAnswerFilled, type Answer, type TrainingSet } from "./domain";
import { createAttempt, reduceAttempt, type Attempt, type AttemptStatus } from "./attempt";

/** empty — ответа нет нигде; synced — сервер подтвердил то же самое; unsaved — локально иначе, чем на сервере. */
export type SyncState = "empty" | "synced" | "unsaved";

export type SyncPlan =
  | { type: "put"; answer: Answer }
  | { type: "delete"; taskId: string }
  | { type: "none" };

/** Ответ, который имеет смысл отправлять: текст из одних пробелов — это «ответа нет». */
export function effectiveAnswer(answer: Answer | undefined): Answer | undefined {
  return answer !== undefined && isAnswerFilled(answer) ? answer : undefined;
}

export function sameAnswer(a: Answer | undefined, b: Answer | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  if (a.kind === "single-choice") return b.kind === "single-choice" && a.optionId === b.optionId;
  return b.kind === "short-text" && a.text === b.text;
}

export function syncStateOf(taskId: string, local: Answer[], confirmed: Answer[]): SyncState {
  const mine = effectiveAnswer(findAnswer(local, taskId));
  const theirs = findAnswer(confirmed, taskId);
  if (mine === undefined && theirs === undefined) return "empty";
  return sameAnswer(mine, theirs) ? "synced" : "unsaved";
}

export function getUnsyncedTaskIds(set: TrainingSet, local: Answer[], confirmed: Answer[]): string[] {
  return set.tasks
    .filter((task) => syncStateOf(task.id, local, confirmed) === "unsaved")
    .map((task) => task.id);
}

/** Что нужно сделать на сервере, чтобы он совпал с локальным ответом на это задание. */
export function planSync(taskId: string, local: Answer[], confirmed: Answer[]): SyncPlan {
  const mine = effectiveAnswer(findAnswer(local, taskId));
  const theirs = findAnswer(confirmed, taskId);
  if (mine !== undefined && !sameAnswer(mine, theirs)) return { type: "put", answer: mine };
  if (mine === undefined && theirs !== undefined) return { type: "delete", taskId };
  return { type: "none" };
}

/** Локальная попытка из подтверждённой: те же правила A4, ничего вручную не подставляем. */
export function restoreAttempt(set: TrainingSet, status: AttemptStatus, answers: Answer[]): Attempt {
  let attempt = createAttempt();
  for (const answer of answers) {
    attempt = reduceAttempt(set, attempt, { type: "answer", answer });
  }
  return status === "submitted" ? reduceAttempt(set, attempt, { type: "finish" }) : attempt;
}
