import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

// Чистое правило
function isFilledText(text: string) {
  return text.trim().length > 0;
}

describe("Правило проверки текста", () => {
  it("считает строку из пробелов пустой", () => {
    expect(isFilledText("   ")).toBe(false);
    expect(isFilledText("Привет")).toBe(true);
  });
});

// Экран подключения
describe("Экран подключения", () => {
  it("отображает поля для ввода", () => {
    render(<App />);
    expect(screen.getByLabelText(/Адрес API/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Код доступа/i)).toBeInTheDocument();
  });
});

// Взаимодействие с API
describe("Взаимодействие с API", () => {
  it("передает введенный код в заголовке", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ sets: [], currentAttemptId: null }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const user = userEvent.setup();
    render(<App />);

    await user.clear(screen.getByLabelText(/Адрес API/i));
    await user.type(screen.getByLabelText(/Адрес API/i), "http://test:3001");
    await user.type(screen.getByLabelText(/Код доступа/i), "DEMO-A6");
    await user.click(screen.getByRole("button", { name: /Подключиться/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "http://test:3001/api/available-sets",
        expect.objectContaining({
          headers: expect.objectContaining({ "X-Access-Code": "DEMO-A6" }),
        })
      );
    });
  });
});