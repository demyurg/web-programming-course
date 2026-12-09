// @vitest-environment node
import { expect, it } from "vitest";
import { applyAttemptAction, type AttemptState } from "./domain";

it("не меняет ответ после завершения попытки", () => {
  const state: AttemptState = {
    currentIndex: 0,
    status: "submitted",
    answers: [{ taskId: "note", kind: "short-text", text: "Первый ответ" }],
  };

  const next = applyAttemptAction(state, {
    type: "answer-changed",
    answer: { taskId: "note", kind: "short-text", text: "Другой ответ" },
  });

  expect(next.answers).toEqual([{ taskId: "note", kind: "short-text", text: "Первый ответ" }]);
});
