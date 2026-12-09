import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectionScreen } from "../components/ConnectionScreen";

describe("ConnectionScreen", () => {
  it("показывает поля ввода и кнопку подключения", async () => {
    const user = userEvent.setup();
    const onConnect = vi.fn();

    render(
      <ConnectionScreen onConnect={onConnect} isConnecting={false} error={null} />
    );

    // Проверяем наличие полей и кнопки
    expect(screen.getByLabelText(/адрес api/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/код доступа/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /подключиться/i })).toBeInTheDocument();

    // Очищаем поле адреса (там уже есть значение по умолчанию) и вводим нужное
    const apiInput = screen.getByLabelText(/адрес api/i);
    await user.clear(apiInput);
    await user.type(apiInput, "http://localhost:3001");

    // Вводим код доступа
    await user.type(screen.getByLabelText(/код доступа/i), "DEMO-A6");

    // Нажимаем кнопку
    await user.click(screen.getByRole("button", { name: /подключиться/i }));

    // Проверяем вызов callback
    expect(onConnect).toHaveBeenCalledWith("http://localhost:3001", "DEMO-A6");
  });

  it("показывает ошибку при наличии", () => {
    render(
      <ConnectionScreen onConnect={vi.fn()} isConnecting={false} error="Ошибка сети" />
    );
    expect(screen.getByText("Ошибка сети")).toBeInTheDocument();
  });

  it("блокирует кнопку во время подключения", () => {
    render(
      <ConnectionScreen onConnect={vi.fn()} isConnecting={true} error={null} />
    );
    expect(screen.getByRole("button", { name: /подключение/i })).toBeDisabled();
  });
});