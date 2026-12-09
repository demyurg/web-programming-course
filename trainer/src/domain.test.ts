import { describe, expect, it } from "vitest";
import { isAnswered } from "./domain";
import type { ShortTextTask } from "./domain";

describe("Правило isAnswered", () => {
  it("считает строку из пробелов неотвеченной", () => {
    const task: ShortTextTask = {
      id: "q1",
      kind: "short-text",
      topic: "test",
      prompt: "Вопрос",
    };
    // Проверяем, что ответ из одних пробелов не считается заполненным
    expect(isAnswered(task, { taskId: "q1", kind: "short-text", text: "   " })).toBe(false);
    // А обычный текст — считается
    expect(isAnswered(task, { taskId: "q1", kind: "short-text", text: "Ответ" })).toBe(true);
  });
});