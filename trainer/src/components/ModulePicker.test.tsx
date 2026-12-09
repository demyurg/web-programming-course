import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ModulePicker from "./ModulePicker";

describe("ModulePicker", () => {
  it("показывает только название модуля и число заданий", () => {
    render(<ModulePicker modules={[{ id: "basic", title: "Базовый модуль", taskCount: 4 }]} selectedId="basic" onSelect={vi.fn()} />);
    expect(screen.getByRole("option", { name: "Базовый модуль — 4 заданий" })).toBeInTheDocument();
  });
});
