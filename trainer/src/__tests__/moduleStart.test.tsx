import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "../App";

describe("запуск выбранного модуля", () => {
    it("передаёт код доступа и setId выбранного модуля, затем показывает его задания", async () => {
        const requests: {
            url: string;
            method: string;
            headers: Headers;
            body: string | undefined;
        }[] = [];
        const mockFetch = vi.fn(
            async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
                const url = String(input);
                const headers = new Headers(init?.headers);
                const method = init?.method ?? "GET";
                requests.push({ url, method, headers, body: init?.body?.toString() });

                if (url.endsWith("/api/available-sets")) {
                    return new Response(
                        JSON.stringify({
                            sets: [
                                { id: "basic-set", title: "Базовый модуль", taskCount: 1 },
                                { id: "chosen-set", title: "Выбранный модуль", taskCount: 1 },
                            ],
                            currentAttemptId: null,
                        }),
                        { status: 200, headers: { "Content-Type": "application/json" } },
                    );
                }
                if (url.endsWith("/api/attempts") && method === "POST") {
                    return new Response(
                        JSON.stringify({
                            id: "attempt-1",
                            setId: "chosen-set",
                            status: "in-progress",
                            answers: [],
                            tasks: [
                                {
                                    id: "server-task",
                                    kind: "single-choice",
                                    topic: "HTTP",
                                    prompt: "Задание из ответа выбранного модуля",
                                    options: [{ id: "option-1", label: "Вариант" }],
                                },
                            ],
                        }),
                        { status: 201, headers: { "Content-Type": "application/json" } },
                    );
                }
                throw new Error(`Unexpected request: ${method} ${url}`);
            },
        );
        vi.stubGlobal("fetch", mockFetch);

        const user = userEvent.setup();
        render(<App />);

        await user.type(screen.getByLabelText("Код доступа"), "A6-TEST-CODE");
        await user.click(screen.getByRole("button", { name: "Подключиться" }));

        const moduleRadio = await screen.findByRole("radio", { name: /Выбранный модуль/ });
        await user.click(moduleRadio);
        await user.click(screen.getByRole("button", { name: "Начать модуль" }));

        const currentTask = await screen.findByRole("region", { name: "Текущее задание" });
        expect(within(currentTask).getByText("Задание из ответа выбранного модуля")).toBeVisible();

        const catalogRequest = requests.find((request) =>
            request.url.endsWith("/api/available-sets"),
        );
        const attemptRequest = requests.find(
            (request) => request.url.endsWith("/api/attempts") && request.method === "POST",
        );
        expect(catalogRequest?.headers.get("X-Access-Code")).toBe("A6-TEST-CODE");
        expect(attemptRequest?.headers.get("X-Access-Code")).toBe("A6-TEST-CODE");
        expect(JSON.parse(attemptRequest?.body ?? "{}")).toEqual({ setId: "chosen-set" });
    });
});
