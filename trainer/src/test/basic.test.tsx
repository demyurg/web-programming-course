import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectScreen } from "../components/ConnectScreen";
import { saveAttemptId, readAttemptId, clearAttemptId } from "../model/attemptServer";

describe("Базовые проверки A6", () => {
  
  it("корректно сохраняет и очищает ID попытки в памяти браузера", () => {
    clearAttemptId();
    expect(readAttemptId()).toBe(null);

    saveAttemptId("123-456-abc");
    expect(readAttemptId()).toBe("123-456-abc");

    clearAttemptId();
    expect(readAttemptId()).toBe(null);
  });

  it("показывает ошибку при сбое подключения, но не стирает введенный код", async () => {
    render(
      <ConnectScreen 
        onConnect={vi.fn()} 
        isLoading={false} 
        error="Неверный код доступа. Проверьте адрес и код." 
      />
    );

    const user = userEvent.setup();
    const codeInput = screen.getByLabelText(/Код доступа/i) as HTMLInputElement;

    await user.type(codeInput, "CODE");
    
    expect(screen.getByText(/Неверный код доступа/i)).toBeInTheDocument();
    expect(codeInput.value).toBe("CODE");
  });
});