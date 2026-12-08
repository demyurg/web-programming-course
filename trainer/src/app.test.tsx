import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { updateTaskAnswer, AttemptState } from "./domain";
import App from "./app";

describe("Доменное правило updateTaskAnswer", () => {
  it("сохраняет новый ответ в активной попытке и запрещает изменение после завершения", () => {
    const activeState: AttemptState = { answers: [], isSubmitted: false };
    const firstResult = updateTaskAnswer(activeState, {
      taskId: "ts-1",
      kind: "single-choice",
      optionId: "b",
    });

    expect(firstResult.ok).toBe(true);
    if (firstResult.ok) {
      expect(firstResult.state.answers).toHaveLength(1);
    }

    const submittedState: AttemptState = {
      answers: [{ taskId: "ts-1", kind: "single-choice", optionId: "b" }],
      isSubmitted: true,
    };
    const blockedResult = updateTaskAnswer(submittedState, {
      taskId: "ts-1",
      kind: "single-choice",
      optionId: "a",
    });

    expect(blockedResult.ok).toBe(false);
  });
});

describe("Экран подключения A6", () => {
  it("отображает адрес по умолчанию и показывает ошибку при попытке подключиться без кода", async () => {
    const user = userEvent.setup();
    render(<App />);

    const urlInput = screen.getByLabelText(/адрес api/i);
    expect(urlInput).toHaveValue("http://localhost:3001");

    const connectBtn = screen.getByRole("button", { name: /подключиться/i });
    await user.click(connectBtn);

    expect(screen.getByText(/укажите адрес api и код доступа/i)).toBeInTheDocument();
  });
});

describe("Связь кода доступа с запросами модулей и старта попытки", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("передаёт введённый код в X-Access-Code при загрузке модулей и создании попытки выбранного модуля", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);

      if (url.endsWith("/api/available-sets")) {
        return new Response(
          JSON.stringify({
            sets: [
              { id: "set-basic", title: "Базовый модуль", taskCount: 2 },
              { id: "set-adv", title: "Повышенный модуль", taskCount: 5 },
            ],
            currentAttemptId: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (url.endsWith("/api/attempts") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: "att-999",
            setId: "set-adv",
            status: "in-progress",
            tasks: [
              {
                id: "adv-1",
                kind: "short-text",
                topic: "HTTP",
                prompt: "Опишите идемпотентность PUT",
              },
            ],
            answers: [],
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response("Not Found", { status: 404 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<App />);


    await user.type(screen.getByLabelText(/код доступа/i), "TEST-CODE-77");
    await user.click(screen.getByRole("button", { name: /подключиться/i }));

    expect(await screen.findByText(/базовый модуль/i)).toBeInTheDocument();
    expect(screen.getByText(/повышенный модуль/i)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstCallHeaders = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(firstCallHeaders["X-Access-Code"]).toBe("TEST-CODE-77");

    await user.click(screen.getByRole("radio", { name: /повышенный модуль/i }));
    await user.click(screen.getByRole("button", { name: /начать попытку/i }));

    expect(await screen.findByText(/опишите идемпотентность put/i)).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondCallInit = fetchMock.mock.calls[1][1];
    const secondCallHeaders = secondCallInit?.headers as Record<string, string>;
    expect(secondCallHeaders["X-Access-Code"]).toBe("TEST-CODE-77");
    expect(JSON.parse(String(secondCallInit?.body))).toEqual({ setId: "set-adv" });
  });
});
