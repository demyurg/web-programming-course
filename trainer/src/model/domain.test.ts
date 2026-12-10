import { describe, expect, it } from "vitest";
import { attemptReducer } from "./domain";
import type { Attempt } from "./domain";

describe("attemptReducer", () => {
  it("не разрешает изменить ответ в завершённой попытке", () => {
    const submitted: Attempt = {
      setId: "s", taskId: "t1", answers: [], status: "submitted",
    };
    const next = attemptReducer(submitted, {
      type: "answerChanged",
      answer: { taskId: "t1", kind: "short-text", text: "новый" },
    });
    expect(next).toBe(submitted);
  });
});