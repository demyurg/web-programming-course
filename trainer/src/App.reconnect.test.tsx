import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

const task = { id: "t1", kind: "short-text", topic: "API", prompt: "Напишите ответ" };

beforeEach(() => { vi.restoreAllMocks(); window.localStorage.clear(); });

describe("повторное подключение", () => {
  it("не теряет введённый, но не сохранённый ответ, если связь пропала", async () => {
    let calls = 0;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      calls += 1;
      if (calls === 1 && url.endsWith("/api/available-sets")) {
        return Response.json({ sets: [{ id: "m1", title: "Модуль", taskCount: 1 }], currentAttemptId: "a1" });
      }
      if (calls === 2 && url.endsWith("/api/attempts/a1")) {
        return Response.json({ id: "a1", setId: "m1", status: "in-progress", answers: [], tasks: [task] });
      }
      throw new TypeError("Failed to fetch");
    });

    render(<App />);
    fireEvent.change(screen.getByLabelText("Код доступа"), { target: { value: "DEMO-A6" } });
    fireEvent.click(screen.getByRole("button", { name: "Подключиться" }));
    const field = await screen.findByLabelText("Ваш ответ");
    fireEvent.change(field, { target: { value: "черновик ответа" } });

    fireEvent.click(screen.getByRole("button", { name: "Подключиться" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось связаться с учебным сервером.");
    expect(screen.getByLabelText("Ваш ответ")).toHaveValue("черновик ответа");
  });
});
