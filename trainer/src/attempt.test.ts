import { describe, expect, it } from "vitest";
import { isFilled } from "./attempt";
import type { Task } from "./domain";

const task: Task = { id: "answer-1", kind: "short-text", topic: "Тест", prompt: "Ваш ответ" };

describe("isFilled", () => {
  it("считает ответ только из пробелов незаполненным", () => {
    expect(isFilled(task, { taskId: task.id, kind: "short-text", text: "  \n " })).toBe(false);
  });
});
