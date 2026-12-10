import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("App — подключение и запуск выбранного модуля", () => {
  it("передаёт X-Access-Code в /api/available-sets и POST /api/attempts с выбранным setId", async () => {
    const user = userEvent.setup();

    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.endsWith("/api/available-sets")) {
        return new Response(
          JSON.stringify({
            sets: [
              { id: "web-basics", title: "Базовый модуль", taskCount: 4 },
              { id: "web-advanced", title: "Повышенный модуль", taskCount: 3 },
            ],
            currentAttemptId: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      if (url.endsWith("/api/attempts")) {
        return new Response(
          JSON.stringify({
            id: "attempt-1",
            setId: "web-advanced",
            status: "in-progress",
            answers: [],
            tasks: [
              {
                id: "adv-1",
                kind: "single-choice",
                topic: "HTTP",
                prompt: "Какой статус означает ошибку авторизации?",
                options: [
                  { id: "a", label: "401" },
                  { id: "b", label: "404" },
                ],
              },
            ],
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }

      throw new Error(`Неожиданный запрос: ${url}`);
    });

    vi.stubGlobal("fetch", fetchMock);

    render(<App />);

    await user.type(screen.getByLabelText("Код доступа"), "TEST-CODE");
    await user.click(screen.getByRole("button", { name: "Подключиться" }));

    expect(await screen.findByText("Повышенный модуль")).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Повышенный модуль/));
    await user.click(screen.getByRole("button", { name: "Начать попытку" }));

    expect(
      await screen.findByText("Какой статус означает ошибку авторизации?"),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    const [firstUrl, firstInit] = fetchMock.mock.calls[0];
    expect(firstUrl).toBe("http://localhost:3001/api/available-sets");
    expect(new Headers(firstInit?.headers).get("X-Access-Code")).toBe("TEST-CODE");

    const [secondUrl, secondInit] = fetchMock.mock.calls[1];
    expect(secondUrl).toBe("http://localhost:3001/api/attempts");
    expect(secondInit?.method).toBe("POST");
    expect(new Headers(secondInit?.headers).get("X-Access-Code")).toBe("TEST-CODE");
    expect(JSON.parse(String(secondInit?.body))).toEqual({
      setId: "web-advanced",
    });
  });
});