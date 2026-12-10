import type { Answer, Task } from "../domain";
import type { AttemptStatus } from "../attempt";

/** Попытка в том виде, в каком её подтверждает сервер. */
export type ServerAttempt = {
  id: string;
  setId: string;
  tasks: Task[];
  status: AttemptStatus;
  answers: Answer[];
};

export type ResultItemStatus = "unanswered" | "pending-review" | "correct" | "incorrect";

export type ResultItem = {
  taskId: string;
  status: ResultItemStatus;
  score: number | null; // null — оценки ещё нет (ожидает проверки), это не ноль
  maxScore: number;
  feedback: string;
};

export type AttemptResult = {
  attemptId: string;
  status: "graded" | "pending-review";
  score: number | null;
  maxScore: number;
  items: ResultItem[];
};

export type ModuleSummary = { id: string; title: string; taskCount: number };
export type AvailableSets = { sets: ModuleSummary[]; currentAttemptId: string | null };