import { describe, expect, it } from "vitest";
import { countProgress, type Answer, type Task } from "./domain.js";
import { attemptReducer, createInitialAttempt } from "./reducer.js";
import { isAnswered } from "./types.js";

const tasks: Task[] = [
  {
    id: "ts-1",
    kind: "single-choice",
    topic: "typescript",
    question: "Что выведет код?",
    options: [
      { id: "a", text: "105" },
      { id: "b", text: "50" },
    ],
  },
  {
    id: "react-1",
    kind: "short-text",
    topic: "react",
    question: "Чем props отличаются от state?",
  },
];

describe("Правила модели тренажёра (без React)", () => {
  it("игнорирует пробельный short-text и неизвестный taskId в прогрессе, а также блокирует изменения после submitted", () => {
    expect(
      isAnswered({ taskId: "react-1", kind: "short-text", text: "   " }),
    ).toBe(false);
    expect(
      isAnswered({
        taskId: "react-1",
        kind: "short-text",
        text: "props read-only",
      }),
    ).toBe(true);

    const answers: Answer[] = [
      { taskId: "ts-1", kind: "single-choice", optionId: "b" },
      { taskId: "react-1", kind: "short-text", text: "   " },
      { taskId: "foreign-id", kind: "short-text", text: "чужой ответ" },
    ];
    expect(countProgress(tasks, answers)).toEqual({ filled: 1, total: 2 });

    let state = createInitialAttempt();
    state = attemptReducer(state, {
      type: "answerChanged",
      answer: { taskId: "ts-1", kind: "single-choice", optionId: "b" },
    });
    state = attemptReducer(state, { type: "submitted" });

    const afterSubmit = attemptReducer(state, {
      type: "answerChanged",
      answer: { taskId: "ts-1", kind: "single-choice", optionId: "a" },
    });
    expect(afterSubmit).toBe(state);
    expect(afterSubmit.answers[0]).toEqual({
      taskId: "ts-1",
      kind: "single-choice",
      optionId: "b",
    });
  });
});
