import { describe, expect, it } from "vitest";
import type { Answer } from "./domain";
import { attemptReducer, createAttempt, setAnswer, submitAttempt } from "./attempt";

describe("завершённая попытка", () => {
  it("не принимает изменения ответов после submitted", () => {
    const first: Answer = { taskId: "t-1", kind: "single-choice", optionId: "a" };
    const other: Answer = { taskId: "t-1", kind: "single-choice", optionId: "b" };

    const done = submitAttempt(setAnswer(createAttempt(), first));

    const afterSet = attemptReducer(done, { type: "set-answer", answer: other });
    const afterClear = attemptReducer(done, { type: "clear-answer", taskId: "t-1" });

    expect(afterSet).toBe(done);
    expect(afterClear).toBe(done);
    expect(done.answers).toEqual([first]);
  });
});