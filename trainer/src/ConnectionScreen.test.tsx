import { describe, expect, it, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { ModuleList } from "./ConnectionScreen"
import type { SetSummary } from "./domain"

describe("ModuleList", () => {
    it("показывает названия и число заданий доступных модулей", () => {
        const sets: SetSummary[] = [
            {
                id: "basic",
                title: "Базовый модуль",
                taskCount: 4
            },
            {
                id: "advanced",
                title: "Повышенный модуль",
                taskCount: 3
            }
        ]

        render(
            <ModuleList
                sets={sets}
                onSelect={vi.fn()}
                onChangeServer={vi.fn()}
                isStarting={false}
                error=""
            />
        )

        expect(
            screen.getByRole("heading", { name: "Базовый модуль" })
        ).toBeInTheDocument()

        expect(
            screen.getByRole("heading", { name: "Повышенный модуль" })
        ).toBeInTheDocument()

        expect(screen.getByText("Заданий: 4")).toBeInTheDocument()
        expect(screen.getByText("Заданий: 3")).toBeInTheDocument()
    })
})