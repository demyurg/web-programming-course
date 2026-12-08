import { afterEach, describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import App from "./App"

function jsonResponse(data: unknown): Response {
    return {
        ok: true,
        json: async () => data
    } as Response
}

afterEach(() => {
    vi.unstubAllGlobals()
})

describe("App", () => {
    it("передаёт код доступа и запускает выбранный модуль", async () => {
        const user = userEvent.setup()

        const fetchMock = vi.fn()

        fetchMock.mockResolvedValueOnce(
            jsonResponse({
                sets: [
                    {
                        id: "basic",
                        title: "Базовый модуль",
                        taskCount: 1
                    },
                    {
                        id: "advanced",
                        title: "Повышенный модуль",
                        taskCount: 1
                    }
                ],
                currentAttemptId: null
            })
        )

        fetchMock.mockResolvedValueOnce(
            jsonResponse({
                id: "attempt-1",
                setId: "advanced",
                status: "in-progress",
                answers: [],
                tasks: [
                    {
                        id: "task-1",
                        kind: "single-choice",
                        topic: "API",
                        prompt: "Что такое API?",
                        options: [
                            {
                                id: "a",
                                label: "Интерфейс взаимодействия"
                            },
                            {
                                id: "b",
                                label: "CSS-класс"
                            }
                        ]
                    }
                ]
            })
        )

        vi.stubGlobal("fetch", fetchMock)

        render(<App />)

        await user.type(
            screen.getByLabelText("Код доступа"),
            "TEST-CODE"
        )

        await user.click(
            screen.getByRole("button", { name: "Подключиться" })
        )

        expect(
            await screen.findByRole(
                "heading",
                { name: "Повышенный модуль" }
            )
        ).toBeInTheDocument()

        await user.click(
            screen.getByRole("button", {
                name: "Начать: Повышенный модуль"
            })
        )

        expect(
            await screen.findByText("Вопрос: Что такое API?")
        ).toBeInTheDocument()

        expect(fetchMock).toHaveBeenCalledTimes(2)

        expect(fetchMock).toHaveBeenNthCalledWith(
            1,
            "http://localhost:3001/api/available-sets",
            expect.objectContaining({
                headers: expect.objectContaining({
                    "X-Access-Code": "TEST-CODE"
                })
            })
        )

        expect(fetchMock).toHaveBeenNthCalledWith(
            2,
            "http://localhost:3001/api/attempts",
            expect.objectContaining({
                method: "POST",
                headers: expect.objectContaining({
                    "X-Access-Code": "TEST-CODE"
                }),
                body: JSON.stringify({ setId: "advanced" })
            })
        )
    })
})