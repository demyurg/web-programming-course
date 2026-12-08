import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectionScreen } from "../components/ConnectionScreen";

describe("ConnectionScreen", () => {
  it("показывает текст загрузки в статусе loading", () => {
    render(<ConnectionScreen status="loading" />);
    expect(screen.getByText(/загрузка/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /повторить/i })).not.toBeInTheDocument();
  });

  it("показывает сообщение ошибки и кнопку повтора", () => {
    render(
      <ConnectionScreen
        status="error"
        message="HTTP 500"
        onRetry={() => {}}
      />
    );
    expect(screen.getByText(/HTTP 500/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /повторить/i })).toBeInTheDocument();
  });

  it("кнопка «Повторить» вызывает onRetry при клике", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    render(
      <ConnectionScreen status="error" message="HTTP 500" onRetry={onRetry} />
    );
    await user.click(screen.getByRole("button", { name: /повторить/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("в статусе ready рендерит children", () => {
    render(
      <ConnectionScreen status="ready">
        <p>Контент тренажёра</p>
      </ConnectionScreen>
    );
    expect(screen.getByText("Контент тренажёра")).toBeInTheDocument();
    expect(screen.queryByText(/загрузка/i)).not.toBeInTheDocument();
  });

  it("экран ошибки доступен для скринридеров (role=status)", () => {
    render(<ConnectionScreen status="error" message="HTTP 500" onRetry={() => {}} />);
    expect(screen.getByRole("status")).toBeInTheDocument();
  });
});