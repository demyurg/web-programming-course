import { describe, expect, it } from "vitest";
import {
  isAnswered,
  answeredCount,
  getMissingTasks,
  canFinish,
  createInitialState,
} from "./attempt";
import { reducer } from "./reducer";
import type { Task, Answer } from "./domain";

const sampleTasks: readonly Task[] = [
  {
    id: "t-1",
    kind: "single-choice",
    topic: "TS",
    prompt: "Вопрос 1",
    options: [
      { id: "a", label: "Вариант A" },
      { id: "b", label: "Вариант B" },
    ],
  },
  {
    id: "t-2",
    kind: "short-text",
    topic: "HTTP",
    prompt: "Вопрос 2",
  },
];

describe("Правило заполненности (isAnswered и подсчёт прогресса)", () => {
  it("считает пробельную или пустую строку в short-text незаполненным ответом", () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered({ kind: "short-text", taskId: "t-2", text: "" })).toBe(
      false,
    );
    expect(
      isAnswered({ kind: "short-text", taskId: "t-2", text: "   \n\t  " }),
    ).toBe(false);
  });

  it("считает непустой текст и выбранный optionId заполненными ответами", () => {
    expect(
      isAnswered({ kind: "short-text", taskId: "t-2", text: "  200 OK  " }),
    ).toBe(true);
    expect(
      isAnswered({ kind: "single-choice", taskId: "t-1", optionId: "a" }),
    ).toBe(true);
    expect(
      isAnswered({ kind: "single-choice", taskId: "t-1", optionId: "" }),
    ).toBe(false);
  });

  it("корректно вычисляет прогресс, пропущенные задания и готовность к завершению", () => {
    const answers: readonly Answer[] = [
      { kind: "single-choice", taskId: "t-1", optionId: "b" },
      { kind: "short-text", taskId: "t-2", text: "   " },
    ];

    expect(answeredCount(sampleTasks, answers)).toBe(1);
    expect(getMissingTasks(sampleTasks, answers).map((t) => t.id)).toEqual([
      "t-2",
    ]);
    expect(canFinish(sampleTasks, answers)).toBe(false);

    const completeAnswers: readonly Answer[] = [
      { kind: "single-choice", taskId: "t-1", optionId: "b" },
      { kind: "short-text", taskId: "t-2", text: "response.ok" },
    ];
    expect(answeredCount(sampleTasks, completeAnswers)).toBe(2);
    expect(canFinish(sampleTasks, completeAnswers)).toBe(true);
  });
});

describe("Переходы состояний попытки (reducer)", () => {
  it("переводит попытку в submitted, сохраняет серверный балл (включая null) и блокирует правки", () => {
    let state = createInitialState();

    state = reducer(state, {
      type: "attemptLoaded",
      attempt: {
        id: "att-1",
        setId: "web-basics",
        status: "in-progress",
        answers: [],
      },
    });
    expect(state.status).toBe("in-progress");

    state = reducer(state, {
      type: "answerSaved",
      answer: { kind: "single-choice", taskId: "t-1", optionId: "a" },
    });
    expect(state.answers).toHaveLength(1);

    state = reducer(state, { type: "attemptSubmitted" });
    state = reducer(state, {
      type: "resultLoaded",
      status: "pending-review",
      score: null,
    });
    expect(state.status).toBe("pending-review");
    expect(state.score).toBeNull();

    // Попытка изменить ответ после завершения должна игнорироваться
    const afterBlockedEdit = reducer(state, {
      type: "answerChanged",
      answer: { kind: "single-choice", taskId: "t-1", optionId: "b" },
    });
    expect(afterBlockedEdit).toBe(state);
  });
});
