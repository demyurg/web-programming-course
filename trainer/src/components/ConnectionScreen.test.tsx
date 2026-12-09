import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectionScreen } from "./ConnectionScreen";

describe("Экран подключения", () => {
  it("вызывает onConnect с введенными данными", async () => {
    const user = userEvent.setup();
    const handleConnect = vi.fn(); // Создаем "шпиона" (mock) для функции
    
    render(<ConnectionScreen onConnect={handleConnect} isLoading={false} error={null} />);

    // Находим поля по label (доступные для пользователя)
    const urlInput = screen.getByLabelText(/Адрес API/i);
    const codeInput = screen.getByLabelText(/Код доступа/i);
    const submitButton = screen.getByRole("button", { name: /Подключиться/i });

    // Очищаем поля (там есть значения по умолчанию) и вводим новые
    await user.clear(urlInput);
    await user.type(urlInput, "http://test.com");
    await user.clear(codeInput);
    await user.type(codeInput, "12345");
    
    // Нажимаем кнопку
    await user.click(submitButton);

    // Проверяем, что функция была вызвана с правильными данными
    expect(handleConnect).toHaveBeenCalledTimes(1);
    expect(handleConnect).toHaveBeenCalledWith({
      baseUrl: "http://test.com",
      accessCode: "12345",
    });
  });
});