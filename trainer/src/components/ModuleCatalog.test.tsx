import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModuleCatalog } from "./ModuleCatalog";

describe("ModuleCatalog (каталог модулей A6)", () => {
  it("показывает только названия и число заданий и запускает выбранный модуль", async () => {
    const user = userEvent.setup();
    const onStart = vi.fn();

    render(
      <ModuleCatalog
        sets={[
          {
            id: "web-basics",
            title: "Основы веб-программирования — базовый модуль",
            taskCount: 4,
          },
          {
            id: "web-advanced",
            title: "Веб-программирование — повышенный модуль",
            taskCount: 3,
          },
        ]}
        isStarting={false}
        error={null}
        onStart={onStart}
        onChangeConnection={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/Основы веб-программирования — базовый модуль/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/заданий:\s*4/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Веб-программирование — повышенный модуль/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/заданий:\s*3/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole("radio", {
        name: /Веб-программирование — повышенный модуль/i,
      }),
    );
    await user.click(
      screen.getByRole("button", { name: /начать прохождение/i }),
    );

    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledWith("web-advanced");
  });
});
