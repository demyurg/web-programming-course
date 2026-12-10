import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const hardAttempt = {
  id: "att-1",
  setId: "hard",
  status: "in-progress",
  answers: [],
  tasks: [
    {
      id: "h-1",
      kind: "short-text",
      topic: "http",
      prompt: "Что проверить в ответе fetch?",
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("подключение и запуск модуля", () => {
  it("передаёт введённый код в оба запроса и запускает выбранный модуль", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith("/api/available-sets")) {
          return jsonResponse({
            sets: [
              { id: "easy", title: "Лёгкий", taskCount: 1 },
              { id: "hard", title: "Сложный", taskCount: 1 },
            ],
            currentAttemptId: null,
          });
        }
        if (url.endsWith("/api/attempts") && method === "POST") {
          return jsonResponse(hardAttempt, 201);
        }
        return jsonResponse({ error: { code: "not-found", message: "unexpected" } }, 404);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText("Код доступа"), "DEMO-A6");
    await user.click(screen.getByRole("button", { name: "Подключиться" }));

    // Список модулей построен по ответу API: названия и число заданий.
    await user.click(await screen.findByRole("button", { name: /Начать: Сложный/ }));
    await screen.findByRole("heading", { name: "Что проверить в ответе fetch?" });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [listUrl, listInit] = fetchMock.mock.calls[0];
    expect(listUrl).toBe("http://localhost:3001/api/available-sets");
    expect(new Headers(listInit?.headers).get("X-Access-Code")).toBe("DEMO-A6");

    const [startUrl, startInit] = fetchMock.mock.calls[1];
    expect(startUrl).toBe("http://localhost:3001/api/attempts");
    expect(startInit?.method).toBe("POST");
    expect(new Headers(startInit?.headers).get("X-Access-Code")).toBe("DEMO-A6");
    expect(JSON.parse(String(startInit?.body))).toEqual({ setId: "hard" });
  });
});