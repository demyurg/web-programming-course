import { expect, it } from "vitest";
import { countProgress, type Answer, type Task } from "./domain";

it("считает только заполненные ответы на задания выбранного модуля", () => {
  const tasks: Task[] = [
    { id: "why", kind: "short-text", topic: "HTTP", prompt: "Почему?" },
    { id: "how", kind: "short-text", topic: "HTTP", prompt: "Как проверить?" },
  ];
  const answers: Answer[] = [
    { taskId: "why", kind: "short-text", text: "Сервер подтвердил запись" },
    { taskId: "how", kind: "short-text", text: "   " },
    { taskId: "other", kind: "single-choice", optionId: "a" },
  ];

  expect(countProgress({ tasks }, answers)).toEqual({ filled: 1, total: 2 });
});
