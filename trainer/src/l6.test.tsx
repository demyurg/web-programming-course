import { afterEach, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { attemptReducer, initialAttemptState } from "./attempt";
import { App } from "./App";

const reply = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

afterEach(() => vi.unstubAllGlobals());

it("не изменяет ответ после завершения попытки", () => {
    const task = { id: "one", kind: "short-text" as const, topic: "test", prompt: "Вопрос" };
    const state = { ...initialAttemptState, tasks: [task], status: "submitted" as const };
    const changed = attemptReducer(state, { type: "answerChanged", answer: { taskId: "one", kind: "short-text", text: "Поздний ответ" } });
    expect(changed.answers).toEqual([]);
    expect(changed).toBe(state);
});

it("показывает пустой каталог после подключения", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ sets: [], currentAttemptId: null })));
    render(<App />);
    const user = userEvent.setup();
    expect(screen.getByRole("textbox", { name: /адрес api/i })).toHaveValue("http://localhost:3001");
    await user.type(screen.getByRole("textbox", { name: /код доступа/i }), "DEMO-A6");
    await user.click(screen.getByRole("button", { name: "Подключиться" }));
    expect(await screen.findByText("Нет доступных модулей.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Начать модуль" })).not.toBeInTheDocument();
});

it("передаёт код для каталога и выбранный setId при создании попытки", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
        calls.push({ url, init });
        if (url.endsWith("/available-sets")) return reply({ sets: [
            { id: "easy", title: "Базовый", taskCount: 1 },
            { id: "hard", title: "Повышенный", taskCount: 1 },
        ], currentAttemptId: null });
        return reply({ id: "attempt-1", setId: "hard", status: "in-progress", answers: [], tasks: [
            { id: "task-1", kind: "short-text", topic: "react", prompt: "Объясните props" },
        ] });
    }));
    render(<App />);
    const user = userEvent.setup();
    const address = screen.getByRole("textbox", { name: /адрес api/i });
    await user.clear(address);
    await user.type(address, "http://localhost:3001");
    await user.type(screen.getByRole("textbox", { name: /код доступа/i }), "DEMO-A6");
    await user.click(screen.getByRole("button", { name: "Подключиться" }));
    const catalog = await screen.findByRole("region", { name: "Доступные модули" });
    expect(within(catalog).queryByText("Объясните props")).not.toBeInTheDocument();
    await user.click(within(catalog).getAllByRole("button", { name: "Начать модуль" })[1]);
    expect(await screen.findByRole("heading", { name: "Объясните props" })).toBeInTheDocument();
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe("http://localhost:3001/api/available-sets");
    expect(calls[1].url).toBe("http://localhost:3001/api/attempts");
    expect(new Headers(calls[0].init.headers).get("X-Access-Code")).toBe("DEMO-A6");
    expect(new Headers(calls[1].init.headers).get("X-Access-Code")).toBe("DEMO-A6");
    expect(JSON.parse(String(calls[1].init.body))).toEqual({ setId: "hard" });
});
