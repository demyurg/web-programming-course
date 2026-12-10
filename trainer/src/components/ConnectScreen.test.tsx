import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConnectScreen } from "./ConnectScreen";

describe("ConnectScreen", () => {
  it("передаёт введённый адрес и код в onConnect", async () => {
    const onConnect = vi.fn();
    render(
      <ConnectScreen
        defaultUrl="http://localhost:3001"
        defaultCode=""
        onConnect={onConnect}
        loading={false}
        error={null}
      />,
    );
    await userEvent.type(screen.getByLabelText(/код доступа/i), "DEMO-A6");
    await userEvent.click(screen.getByRole("button", { name: /подключиться/i }));
    expect(onConnect).toHaveBeenCalledWith("http://localhost:3001", "DEMO-A6");
  });
});