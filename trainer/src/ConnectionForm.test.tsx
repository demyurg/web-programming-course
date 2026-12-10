
import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConnectionForm from "./ConnectionForm";

it("Разрешает подключение только после ввода кода доступа", async () => {
  const user = userEvent.setup();

  render(
    <ConnectionForm
      onConnect={vi.fn()}
      disabled={false}
    />
  );

  const button = screen.getByRole("button", {
    name: "Подключиться",
  });

  expect(button).toBeDisabled();

  await user.type(
    screen.getByLabelText("Код доступа"),
    "DEMO-A6"
  );

  expect(button).toBeEnabled();
});
