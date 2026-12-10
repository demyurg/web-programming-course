
import { expect, it } from "vitest";
import { calculateProgress } from "./domain";
import type { TrainingSet, Answer } from "./domain";

it("Учитывает только заполненные ответы при расчёте прогресса", () => {
  const set: TrainingSet = {
    id: "test-module",
    title: "Тестовый модуль",
    tasks: [
      {
        id: "task-1",
        topic: "React",
        prompt: "Первое задание",
        kind: "short-text",
      },
      {
        id: "task-2",
        topic: "TypeScript",
        prompt: "Второе задание",
        kind: "short-text",
      },
      {
        id: "task-3",
        topic: "HTTP",
        prompt: "Третье задание",
        kind: "short-text",
      },
    ],
  };

  const answers: Answer[] = [
    {
      taskId: "task-1",
      kind: "short-text",
      text: "Мой ответ",
    },
    {
      taskId: "task-2",
      kind: "short-text",
      text: "   ",
    },
  ];

  const progress = calculateProgress(set, answers);

  expect(progress).toEqual({
    answered: 1,
    total: 3,
  });
});
