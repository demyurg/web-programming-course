import { describe, expect, it } from "vitest";
import { attemptReducer, emptyAttempt } from "./attempt";

describe("attemptReducer", () => {
  it("обновляет ответ и запрещает изменения после завершения попытки", () => {
    const withFirstAnswer = attemptReducer(emptyAttempt, {
      type: "answer",
      answer: { taskId: "task-1", kind: "single-choice", optionId: "a" },
    });

    const withUpdatedAnswer = attemptReducer(withFirstAnswer, {
      type: "answer",
      answer: { taskId: "task-1", kind: "single-choice", optionId: "b" },
    });

    expect(withUpdatedAnswer.answers).toEqual([
      { taskId: "task-1", kind: "single-choice", optionId: "b" },
    ]);

    const submitted = attemptReducer(withUpdatedAnswer, { type: "submit" });
    expect(submitted.status).toBe("submitted");

    const afterEdit = attemptReducer(submitted, {
      type: "answer",
      answer: { taskId: "task-1", kind: "single-choice", optionId: "a" },
    });
    const afterClear = attemptReducer(submitted, {
      type: "clear",
      taskId: "task-1",
    });

    expect(afterEdit).toBe(submitted);
    expect(afterClear).toBe(submitted);
  });
});