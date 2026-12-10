import type { Answer, TrainingSet } from "./domain";

export type AttemptState = {
    answers: Answer[];
    confirmedAnswers: Answer[];
    pendingChanges: Record<string, Answer | null>;
    attemptId: string | null;
    result: AttemptResult | null;
    currentIndex: number;
    status: "in-progress" | "submitted";
};

export type Draft = {
    version: 1;
    setId: string;
    taskId: string;
    answers: Answer[];
    status: "in-progress" | "submitted";
    attemptId?: string;
    pendingChanges?: Record<string, Answer | null>;
};

export type ApiAttempt = {
    id: string;
    setId: string;
    status: "in-progress" | "submitted";
    answers: Answer[];
    tasks: TrainingSet["tasks"];
};

export type AvailableSet = {
    id: string;
    title: string;
    taskCount: number;
};

export type AvailableSetsResponse = {
    sets: AvailableSet[];
    currentAttemptId: string | null;
};

export type AttemptResult = {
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

export type AttemptEvent =
    | { type: "answerChanged"; answer: Answer }
    | { type: "answerCleared"; taskId: string }
    | { type: "moved"; index: number; maxIndex: number }
    | {
          type: "sessionReady";
          attempt: ApiAttempt;
          pendingChanges: Record<string, Answer | null>;
          currentIndex: number;
          result: AttemptResult | null;
      }
    | { type: "serverSynced"; attempt: ApiAttempt; taskId: string }
    | { type: "submitted"; result: AttemptResult }
    | { type: "reset" };

export type FailedAction =
    | { type: "save"; taskId: string; change: Answer | null }
    | { type: "submit" };
