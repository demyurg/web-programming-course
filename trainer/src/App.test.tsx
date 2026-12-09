import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

describe("Подключение по коду доступа и запуск выбранного модуля (A6)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("передаёт X-Access-Code в запрос доступных модулей и в создание попытки с выбранным setId", async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        const headers = new Headers(init?.headers);
        const accessCode = headers.get("X-Access-Code");

        if (url.endsWith("/api/available-sets")) {
          if (accessCode !== "DEMO-A6") {
            return new Response(
              JSON.stringify({
                error: { code: "INVALID_ACCESS_CODE", message: "Неверный код" },
              }),
              { status: 401, headers: { "Content-Type": "application/json" } },
            );
          }
          return new Response(
            JSON.stringify({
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
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }

        if (url.endsWith("/api/attempts") && init?.method === "POST") {
          const body = JSON.parse(String(init.body)) as { setId: string };
          return new Response(
            JSON.stringify({
              id: "attempt-a6-77",
              setId: body.setId,
              status: "in-progress",
              answers: [],
              tasks: [
                {
                  id: "ts-advanced",
                  kind: "single-choice",
                  topic: "typescript",
                  prompt: "Что сообщит TypeScript при strictNullChecks?",
                  options: [
                    {
                      id: "a",
                      label: "TypeScript предупредит о возможном undefined",
                    },
                    { id: "b", label: "Всегда вернётся пустая строка" },
                  ],
                },
              ],
            }),
            { status: 201, headers: { "Content-Type": "application/json" } },
          );
        }

        return new Response("Not Found", { status: 404 });
      },
    );

    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    // 1. Вводим код доступа на экране подключения и нажимаем «Подключиться»
    await user.type(screen.getByLabelText(/код доступа/i), "DEMO-A6");
    await user.click(screen.getByRole("button", { name: /подключиться/i }));

    // Ждём появления списка модулей
    const advancedRadio = await screen.findByRole("radio", {
      name: /Веб-программирование — повышенный модуль/i,
    });

    // Проверяем первый запрос: GET /api/available-sets с заголовком X-Access-Code
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [firstUrl, firstInit] = fetchMock.mock.calls[0];
    expect(String(firstUrl)).toBe("http://localhost:3001/api/available-sets");
    expect(new Headers(firstInit?.headers).get("X-Access-Code")).toBe(
      "DEMO-A6",
    );

    // 2. Выбираем повышенный модуль и запускаем попытку
    await user.click(advancedRadio);
    await user.click(
      screen.getByRole("button", { name: /начать прохождение/i }),
    );

    // Появилось задание из ответа API выбранного модуля
    expect(
      await screen.findByText("Что сообщит TypeScript при strictNullChecks?"),
    ).toBeInTheDocument();

    // Проверяем второй запрос: POST /api/attempts с тем же X-Access-Code и выбранным setId
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [secondUrl, secondInit] = fetchMock.mock.calls[1];
    expect(String(secondUrl)).toBe("http://localhost:3001/api/attempts");
    expect(secondInit?.method).toBe("POST");
    expect(new Headers(secondInit?.headers).get("X-Access-Code")).toBe(
      "DEMO-A6",
    );
    expect(JSON.parse(String(secondInit?.body))).toEqual({
      setId: "web-advanced",
    });
  });
});
