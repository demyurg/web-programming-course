import type { Answer, Task } from "./domain";
import type { AttemptStatus } from "./attempt";


export type SetSummary = { id: string; title: string; taskCount: number };

export type AvailableSets = {
  sets: SetSummary[];
  currentAttemptId: string | null; 
};

export type ServerAttempt = {
  id: string;
  setId: string;
  status: AttemptStatus;
  answers: Answer[];
  tasks: Task[] | undefined; 
};

export type ResultStatus = "graded" | "pending-review";
export type ItemStatus = "correct" | "incorrect" | "unanswered" | "pending-review";

export type ResultItem = {
  taskId: string;
  status: ItemStatus;
  score: number | null;
  maxScore: number;
  feedback: string;
};

export type Result = {
  attemptId: string;
  status: ResultStatus;
  score: number | null;
  maxScore: number;
  items: ResultItem[];
};