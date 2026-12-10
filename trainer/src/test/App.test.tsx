import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App";
import mockSet from "../data/training-set.json";

describe("Интеграция App", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn((url: string, init: RequestInit) => {
      const urlStr = url.toString();
      const headers = init.headers as Record<string, string>;
      
      expect(headers["X-Access-Code"]).toBe("TEST-CODE");

      if (urlStr.includes("/api/available-sets")) {
        return Promise.resolve(new Response(JSON.stringify({
          sets: [{ id: mockSet.id, title: mockSet.title, taskCount: mockSet.tasks.length }],
          currentAttemptId: null
        }), { status: 200 }));
      }

      if (urlStr.includes("/api/attempts") && init.method === "POST") {
        expect(JSON.parse(init.body as string).setId).toBe(mockSet.id);
        return Promise.resolve(new Response(JSON.stringify({
          id: "att-1", setId: mockSet.id, status: "in-progress", answers: [], tasks: mockSet.tasks
        }), { status: 200 }));
      }

      if (urlStr.includes(`/api/sets/${mockSet.id}`)) {
        return Promise.resolve(new Response(JSON.stringify(mockSet), { status: 200 }));
      }

      return Promise.reject(new Error("Unknown URL: " + urlStr));
    }));
  });

  it("передает код в заголовке и setId при старте модуля", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/Код доступа/i), "TEST-CODE");
    await user.click(screen.getByRole("button", { name: /Подключиться/i }));

    const setButton = await screen.findByText(mockSet.title);
    await user.click(setButton);

    expect(await screen.findByText("Что выведет этот JavaScript-код?")).toBeInTheDocument();
  });
});