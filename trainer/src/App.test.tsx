import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const base = "http://localhost:3001";
const modules = [
  { id: "basics", title: "Базовый модуль", taskCount: 2 },
  { id: "advanced", title: "Повышенный модуль", taskCount: 1 },
];
const task = { id: "task-advanced", kind: "short-text", topic: "API", prompt: "Объясните ответ" };

beforeEach(() => { vi.restoreAllMocks(); window.localStorage.clear(); });

describe("подключение и выбор модуля", () => {
  it("передаёт введённый код в каталог и выбранный setId при старте", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (url.endsWith("/api/available-sets")) {
        return Response.json({ sets: modules, currentAttemptId: null });
      }
      if (url.endsWith("/api/attempts")) {
        expect(headers.get("X-Access-Code")).toBe("MY-CLASS-CODE");
        expect(JSON.parse(String(init?.body))).toEqual({ setId: "advanced" });
        return Response.json({
          id: "attempt-1", setId: "advanced", status: "in-progress", answers: [], tasks: [task],
        }, { status: 201 });
      }
      throw new Error(`Неожиданный запрос: ${url}`);
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText("Код доступа"), { target: { value: "MY-CLASS-CODE" } });
    fireEvent.click(screen.getByRole("button", { name: "Подключиться" }));
    await screen.findByRole("option", { name: "Повышенный модуль — 1 заданий" });
    fireEvent.change(screen.getByLabelText("Выберите модуль"), { target: { value: "advanced" } });
    fireEvent.click(screen.getByRole("button", { name: "Начать выбранный модуль" }));
    await screen.findByRole("heading", { name: "Объясните ответ" });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("X-Access-Code")).toBe("MY-CLASS-CODE");
  });
});
