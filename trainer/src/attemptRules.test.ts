import { describe, expect, it } from "vitest";
import { attemptReducer } from "./attemptRules";
import type { AttemptState, AttemptAction } from "./attemptRules";
import type { Answer } from "./domain";

describe("attemptReducer", () => {
  it("заменяет ответ с тем же taskId без дублирования", () => {
    const firstAnswer: Answer = {
      taskId: "task-1",
      kind: "single-choice",
      optionId: "a"
    };

    const replacementAnswer: Answer = {
      taskId: "task-1",
      kind: "single-choice",
      optionId: "b"
    };

    const stateWithAnswer = attemptReducer(
      { status: "draft", answers: [], selectedTaskId: undefined, viewMode: "task" },
      { type: "SET_ANSWER", answer: firstAnswer }
    );

    const nextState = attemptReducer(
      stateWithAnswer,
      { type: "SET_ANSWER", answer: replacementAnswer }
    );

    expect(nextState.answers).toEqual([replacementAnswer]);
    expect(nextState.answers.length).toBe(1);
  });

  it("блокирует изменения после submit", () => {
    const submittedState: AttemptState = {
      status: "submitted",
      answers: [{ taskId: "task-1", kind: "single-choice", optionId: "a" }],
      selectedTaskId: "task-1",
      viewMode: "task"
    };

    const nextState = attemptReducer(
      submittedState,
      { type: "SET_ANSWER", answer: { taskId: "task-2", kind: "single-choice", optionId: "b" } }
    );

    expect(nextState).toEqual(submittedState);
  });
});