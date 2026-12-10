import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectForm } from "./ConnectForm";

describe("экран подключения", () => {
  it("не подключается без кода доступа и объясняет причину", async () => {
    const user = userEvent.setup();
    const onConnect = vi.fn();
    render(<ConnectForm busy={false} error={null} onConnect={onConnect} />);

    await user.click(screen.getByRole("button", { name: "Подключиться" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Введите код доступа");
    expect(onConnect).not.toHaveBeenCalled();
  });
});