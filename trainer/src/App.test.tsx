import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App.js";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("Новый интерфейс A6: подключение и выбор модуля", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("Тест 2: показывает названия и число заданий доступных модулей без раскрытия условий и обрабатывает пустой список", async () => {
    const user = userEvent.setup();
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      jsonResponse({
        sets: [
          {
            id: "web-basics",
            title: "Основы веб-программирования — базовый модуль",
            taskCount: 4,
          },
          {
            id: "web-advanced",
            title: "Веб-программирование — повышенный модуль",
            taskCount: 3,
          },
        ],
        currentAttemptId: null,
      }),
    );

    render(<App />);

    await user.type(
      screen.getByRole("textbox", { name: /код доступа/i }),
      "DEMO-A6",
    );
    await user.click(screen.getByRole("button", { name: /подключиться/i }));

    expect(
      await screen.findByText("Основы веб-программирования — базовый модуль"),
    ).toBeInTheDocument();
    expect(screen.getByText("Заданий: 4")).toBeInTheDocument();
    expect(
      screen.getByText("Веб-программирование — повышенный модуль"),
    ).toBeInTheDocument();
    expect(screen.getByText("Заданий: 3")).toBeInTheDocument();

    // Условия заданий до старта попытки не раскрыты
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /начать модуль/i }),
    ).toHaveLength(2);
  });

  it("Тест 3: передаёт введённый код в X-Access-Code при запросе модулей и в создании попытки выбранного модуля", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({
          sets: [
            {
              id: "web-basics",
              title: "Основы веб-программирования — базовый модуль",
              taskCount: 4,
            },
            {
              id: "web-advanced",
              title: "Веб-программирование — повышенный модуль",
              taskCount: 3,
            },
          ],
          currentAttemptId: null,
        }),
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: "attempt-99",
            setId: "web-advanced",
            status: "in-progress",
            answers: [],
            tasks: [
              {
                id: "ts-advanced",
                kind: "single-choice",
                topic: "typescript",
                prompt:
                  "Что сообщит TypeScript при включённом strictNullChecks?",
                options: [
                  { id: "a", label: "Предупредит о возможном undefined" },
                  { id: "b", label: "Вернётся пустая строка" },
                ],
              },
            ],
          },
          201,
        ),
      );

    render(<App />);

    const urlInput = screen.getByRole("textbox", { name: /адрес api/i });
    await user.clear(urlInput);
    await user.type(urlInput, "http://localhost:3001");
    await user.type(
      screen.getByRole("textbox", { name: /код доступа/i }),
      "DEMO-A6",
    );
    await user.click(screen.getByRole("button", { name: /подключиться/i }));

    // Выбираем второй модуль («повышенный модуль», id: web-advanced)
    const startButtons = await screen.findAllByRole("button", {
      name: /начать модуль/i,
    });
    await user.click(startButtons[1]);

    // Проверяем отображение задания выбранного модуля из ответа сервера
    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Что сообщит TypeScript при включённом strictNullChecks?",
      }),
    ).toBeInTheDocument();

    // Проверяем оба вызова fetch: заголовки X-Access-Code и тело POST /api/attempts
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const [firstUrl, firstInit] = fetchSpy.mock.calls[0];
    expect(firstUrl).toBe("http://localhost:3001/api/available-sets");
    expect(
      (firstInit?.headers as Record<string, string>)["X-Access-Code"],
    ).toBe("DEMO-A6");

    const [secondUrl, secondInit] = fetchSpy.mock.calls[1];
    expect(secondUrl).toBe("http://localhost:3001/api/attempts");
    expect(secondInit?.method).toBe("POST");
    expect(
      (secondInit?.headers as Record<string, string>)["X-Access-Code"],
    ).toBe("DEMO-A6");
    expect(JSON.parse(String(secondInit?.body))).toEqual({
      setId: "web-advanced",
    });
  });
});
