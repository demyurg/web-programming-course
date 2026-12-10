import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ModuleSelect } from "./ModuleSelect";

describe("ModuleSelect", () => {
  it("показывает названия и число заданий и запускает выбранный модуль", async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();

    render(
      <ModuleSelect
        sets={[
          { id: "web-basics", title: "Базовый модуль", taskCount: 4 },
          { id: "web-advanced", title: "Повышенный модуль", taskCount: 3 },
        ]}
        isBusy={false}
        error={null}
        onStart={onStart}
        onDisconnect={vi.fn()}
      />,
    );

    expect(screen.getByText("Базовый модуль")).toBeInTheDocument();
    expect(screen.getByText("Заданий: 4")).toBeInTheDocument();
    expect(screen.getByText("Повышенный модуль")).toBeInTheDocument();
    expect(screen.getByText("Заданий: 3")).toBeInTheDocument();

    const startButton = screen.getByRole("button", { name: "Начать попытку" });
    expect(startButton).toBeDisabled();

    await user.click(screen.getByLabelText(/Повышенный модуль/));
    expect(startButton).toBeEnabled();

    await user.click(startButton);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledWith("web-advanced");
  });

  it("не даёт запустить попытку при пустом списке модулей", () => {
    render(
      <ModuleSelect
        sets={[]}
        isBusy={false}
        error={null}
        onStart={vi.fn()}
        onDisconnect={vi.fn()}
      />,
    );

    expect(
      screen.getByText("Нет доступных модулей для этого кода доступа."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Начать попытку" })).toBeDisabled();
  });
});