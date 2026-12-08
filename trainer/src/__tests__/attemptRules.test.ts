import { describe, expect, it } from "vitest";
import { isAnswerFilled } from "../model/attemptRules";
import type { Answer } from "../model/domain";

describe("isAnswerFilled", () => {
  it("возвращает false для undefined", () => {
    expect(isAnswerFilled(undefined)).toBe(false);
  });

  it("возвращает false для пустой строки", () => {
    const answer: Answer = { taskId: "t1", kind: "short-text", text: "" };
    expect(isAnswerFilled(answer)).toBe(false);
  });

  it("возвращает false для строки из пробелов", () => {
    const answer: Answer = { taskId: "t1", kind: "short-text", text: "   " };
    expect(isAnswerFilled(answer)).toBe(false);
  });

  it("возвращает true для непустого текста", () => {
    const answer: Answer = { taskId: "t1", kind: "short-text", text: "useState" };
    expect(isAnswerFilled(answer)).toBe(true);
  });

  it("возвращает true для single-choice с optionId", () => {
    const answer: Answer = { taskId: "t1", kind: "single-choice", optionId: "a" };
    expect(isAnswerFilled(answer)).toBe(true);
  });
});