import { describe, expect, it } from "vitest";
import { isAnswerFilled, setAnswer, clearAnswer, trySubmit } from "../model/attemptRules";
import type { Answer, Task } from "../model/domain";

describe("isAnswerFilled", () => {
  it("считает undefined незаполненным", () => {
    expect(isAnswerFilled(undefined)).toBe(false);
  });

  it("считает пустую строку незаполненной", () => {
    const a: Answer = { taskId: "t1", kind: "short-text", text: "" };
    expect(isAnswerFilled(a)).toBe(false);
  });

  it("считает пробельную строку незаполненной", () => {
    const a: Answer = { taskId: "t1", kind: "short-text", text: "   " };
    expect(isAnswerFilled(a)).toBe(false);
  });

  it("считает непустой текст заполненным", () => {
    const a: Answer = { taskId: "t1", kind: "short-text", text: "useState" };
    expect(isAnswerFilled(a)).toBe(true);
  });

  it("single-choice с optionId считается заполненным", () => {
    const a: Answer = { taskId: "t1", kind: "single-choice", optionId: "a" };
    expect(isAnswerFilled(a)).toBe(true);
  });
});

describe("setAnswer", () => {
  it("добавляет новый ответ, не мутируя исходный массив", () => {
    const prev: Answer[] = [{ taskId: "t1", kind: "short-text", text: "A" }];
    const next = setAnswer(prev, { taskId: "t2", kind: "short-text", text: "B" });
    expect(next).toHaveLength(2);
    expect(prev).toHaveLength(1);
  });

  it("заменяет ответ по тому же taskId, а не по позиции", () => {
    const prev: Answer[] = [
      { taskId: "t1", kind: "short-text", text: "A" },
      { taskId: "t2", kind: "short-text", text: "B" },
    ];
    const next = setAnswer(prev, { taskId: "t1", kind: "short-text", text: "A2" });

    const first = next[0];
    const second = next[1];
    expect(first.kind).toBe("short-text");
    expect(second.kind).toBe("short-text");
    if (first.kind === "short-text") expect(first.text).toBe("A2");
    if (second.kind === "short-text") expect(second.text).toBe("B");
  });
});

describe("clearAnswer", () => {
  it("удаляет только нужный taskId", () => {
    const prev: Answer[] = [
      { taskId: "t1", kind: "short-text", text: "A" },
      { taskId: "t2", kind: "short-text", text: "B" },
    ];
    const next = clearAnswer(prev, "t1");
    expect(next).toHaveLength(1);
    expect(next[0].taskId).toBe("t2");
  });
});

describe("trySubmit", () => {
  const tasks: Task[] = [
    { id: "t1", kind: "short-text", topic: "X", prompt: "P1" },
    { id: "t2", kind: "short-text", topic: "Y", prompt: "P2" },
  ];

  it("возвращает missingIds при пропуске", () => {
    const answers: Answer[] = [{ taskId: "t1", kind: "short-text", text: "A" }];
    const result = trySubmit(tasks, answers);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.missingIds).toEqual(["t2"]);
  });

  it("пробельный ответ считается пропуском", () => {
    const answers: Answer[] = [
      { taskId: "t1", kind: "short-text", text: "   " },
      { taskId: "t2", kind: "short-text", text: "B" },
    ];
    const result = trySubmit(tasks, answers);
    expect(result.ok).toBe(false);
  });
});