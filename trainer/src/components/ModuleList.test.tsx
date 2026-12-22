import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModuleList } from "./ModuleList";
import type { SetSummary } from "../api/trainerApi";

describe("ModuleList", () => {
  it("показывает названия и число заданий доступных модулей", () => {
    const modules: SetSummary[] = [
      { id: "basic", title: "Базовый модуль", taskCount: 4 },
      { id: "advanced", title: "Повышенный модуль", taskCount: 3 }
    ];

    render(
      <ModuleList
        modules={modules}
        onSelect={vi.fn()}
        isCreating={false}
      />
    );

    expect(screen.getByText("Базовый модуль")).toBeInTheDocument();
    expect(screen.getByText("Заданий: 4")).toBeInTheDocument();
    expect(screen.getByText("Повышенный модуль")).toBeInTheDocument();
    expect(screen.getByText("Заданий: 3")).toBeInTheDocument();
  });

  it("вызывает onSelect при клике на модуль", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();

    const modules: SetSummary[] = [
      { id: "basic", title: "Базовый модуль", taskCount: 4 }
    ];

    render(
      <ModuleList
        modules={modules}
        onSelect={onSelect}
        isCreating={false}
      />
    );

    const button = screen.getByRole("button", { name: /базовый модуль/i });
    await user.click(button);

    expect(onSelect).toHaveBeenCalledWith("basic");
  });

  it("блокирует кнопки во время создания попытки", () => {
    const modules: SetSummary[] = [
      { id: "basic", title: "Базовый модуль", taskCount: 4 }
    ];

    render(
      <ModuleList
        modules={modules}
        onSelect={vi.fn()}
        isCreating={true}
      />
    );

    const button = screen.getByRole("button", { name: /базовый модуль/i });
    expect(button).toBeDisabled();
  });
});