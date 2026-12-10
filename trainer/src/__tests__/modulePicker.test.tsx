import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ModulePicker } from "../components/ModulePicker";

describe("ModulePicker", () => {
    it("показывает один доступный модуль и разрешает его запустить", () => {
        render(
            <ModulePicker
                sets={[{ id: "basics", title: "Основы веб-разработки", taskCount: 4 }]}
                selectedSetId="basics"
                isBusy={false}
                error={null}
                storageWarning={null}
                onSelect={vi.fn()}
                onStart={vi.fn()}
                onChangeConnection={vi.fn()}
            />,
        );

        expect(screen.getByText("Основы веб-разработки")).toBeVisible();
        expect(screen.getByText("4 заданий")).toBeVisible();
        expect(screen.getByRole("button", { name: "Начать модуль" })).toBeEnabled();
    });
});
