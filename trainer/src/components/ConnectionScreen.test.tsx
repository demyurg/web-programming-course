import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectionScreen } from "./ConnectionScreen";

describe("ConnectionScreen", () => {
  it("вызывает onConnect с введёнными данными при отправке формы", async () => {
    const user = userEvent.setup();
    const onConnect = vi.fn();

    render(
      <ConnectionScreen
        onConnect={onConnect}
        isConnecting={false}
        error={null}
      />
    );

    const apiUrlInput = screen.getByLabelText(/адрес api/i);
    const accessCodeInput = screen.getByLabelText(/код доступа/i);
    const submitButton = screen.getByRole("button", { name: /подключиться/i });

    await user.clear(apiUrlInput);
    await user.type(apiUrlInput, "http://localhost:3001");
    await user.clear(accessCodeInput);
    await user.type(accessCodeInput, "DEMO-A6");
    await user.click(submitButton);

    expect(onConnect).toHaveBeenCalledWith("http://localhost:3001", "DEMO-A6");
  });

  it("показывает ошибку при её наличии", () => {
    render(
      <ConnectionScreen
        onConnect={() => {}}
        isConnecting={false}
        error="Не удалось подключиться"
      />
    );

    expect(screen.getByText("Не удалось подключиться")).toBeInTheDocument();
  });

  it("блокирует кнопку во время подключения", () => {
    render(
      <ConnectionScreen
        onConnect={() => {}}
        isConnecting={true}
        error={null}
      />
    );

    const button = screen.getByRole("button", { name: /подключение/i });
    expect(button).toBeDisabled();
  });
});