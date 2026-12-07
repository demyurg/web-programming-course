import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { getProgress } from "./domain";
import type { Task, Answer } from "./domain";

const tasks: Task[] = [
  {
    id: "task-1",
    kind: "single-choice",
    topic: "JavaScript",
    prompt: "Выберите ответ",
    options: [
      { id: "a", label: "Ответ A" },
      { id: "b", label: "Ответ B" }
    ]
  },
  {
    id: "task-2",
    kind: "short-text",
    topic: "JavaScript",
    prompt: "Введите ответ"
  },
  {
    id: "task-3",
    kind: "short-text",
    topic: "JavaScript",
    prompt: "Введите ответ"
  },
  {
    id: "task-4",
    kind: "short-text",
    topic: "JavaScript",
    prompt: "Введите ответ"
  }
];

const answers: Answer[] = [
  {
    taskId: "task-1",
    kind: "single-choice",
    optionId: "a"
  },
  {
    taskId: "task-2",
    kind: "short-text",
    text: "Ответ"
  },
  {
    taskId: "task-3",
    kind: "short-text",
    text: "   "
  }
];

const availableSets = {
  sets: [
    {
      id: "basic",
      title: "Основы веб-программирования",
      taskCount: 2
    }
  ],
  currentAttemptId: null
};

const serverAttempt = {
  id: "attempt-1",
  setId: "basic",
  status: "in-progress",
  tasks: tasks.slice(0, 2),
  answers: []
};

function mockResponse(data: unknown) {
  return {
    ok: true,
    json: async () => data
  };
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getProgress", () => {
  it("считает только заполненные ответы", () => {
    const progress = getProgress(tasks, answers);

    expect(progress).toEqual({
      filled: 2,
      total: 4
    });
  });
});

describe("App", () => {
  it("показывает форму подключения и доступные модули", async () => {
    const user = userEvent.setup();

    fetchMock.mockResolvedValue(mockResponse(availableSets));

    render(<App />);

    expect(screen.getByRole("heading", {
      name: "Подключение к серверу"
    })).toBeInTheDocument();

    await user.click(screen.getByRole("button", {
      name: "Подключиться"
    }));

    expect(await screen.findByRole("heading", {
      name: "Доступные модули"
    })).toBeInTheDocument();

    expect(screen.getByText("Основы веб-программирования"))
      .toBeInTheDocument();

    expect(screen.getByText("Количество заданий: 2"))
      .toBeInTheDocument();
  });

  it("передает код доступа и правильный setId при создании попытки", async () => {
    const user = userEvent.setup();

    fetchMock
      .mockResolvedValueOnce(mockResponse(availableSets))
      .mockResolvedValueOnce(mockResponse(serverAttempt));

    render(<App />);

    await user.type(
      screen.getByLabelText("Код доступа:"),
      "DEMO-A6"
    );

    await user.click(screen.getByRole("button", {
      name: "Подключиться"
    }));

    await screen.findByRole("heading", {
      name: "Доступные модули"
    });

    await user.click(screen.getByRole("button", {
      name: "Начать попытку"
    }));

    await screen.findByText("Прогресс: 0 из 2");

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://localhost:3001/api/available-sets",
      {
        headers: {
          "X-Access-Code": "DEMO-A6",
          "Content-Type": "application/json"
        }
      }
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://localhost:3001/api/attempts",
      {
        method: "POST",
        headers: {
          "X-Access-Code": "DEMO-A6",
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ setId: "basic" })
      }
    );
  });
});
