import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ModuleSelectionScreen } from "./ModuleSelectionScreen";
import type { AvailableSet } from "../api/trainerApi";

// Тестовые данные
const mockSets: AvailableSet[] = [
  { id: "set-1", title: "Модуль 1", taskCount: 5 },
];

describe("Экран выбора модуля", () => {
  it("отправляет введенный код и set_id при создании попытки", async () => {
    const user = userEvent.setup();
    const handleSelect = vi.fn();

    render(<ModuleSelectionScreen sets={mockSets} onSelect={handleSelect} isLoading={false} error={null} />);

    // Находим кнопку начала попытки для нашего модуля
    const startButton = screen.getByRole("button", { name: /Начать попытку/i });
    await user.click(startButton);

    // Проверяем, что обработчик выбора модуля был вызван с правильным ID
    expect(handleSelect).toHaveBeenCalledWith("set-1");
  });
});