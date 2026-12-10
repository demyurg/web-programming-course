import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";
import { ModuleList } from "./ModuleList";

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

it("при пустом каталоге объясняет, почему нельзя начать попытку", () => {
  render(<ModuleList sets={[]} busy={false} onStart={vi.fn()} />);

  expect(screen.getByText("Нет доступных модулей.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Начать попытку" })).not.toBeInTheDocument();
});

it("передаёт введённый код при подключении и запускает выбранный модуль", async () => {
  const user = userEvent.setup();
  const api = "https://trainer.example";
  const code = "TEST-42";
  const task = { id: "reason", kind: "short-text", topic: "HTTP", prompt: "Зачем проверять статус?" };
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({
      sets: [
        { id: "intro", title: "Введение", taskCount: 3 },
        { id: "practice", title: "Практика", taskCount: 1 },
      ],
      currentAttemptId: null,
    }))
    .mockResolvedValueOnce(Response.json({
      id: "attempt-7", setId: "practice", status: "in-progress", tasks: [task], answers: [],
    }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);

  const address = screen.getByLabelText("Адрес API");
  await user.clear(address);
  await user.type(address, api);
  await user.type(screen.getByLabelText("Код доступа"), code);
  await user.click(screen.getByRole("button", { name: "Подключиться" }));

  expect(await screen.findByRole("radio", { name: "Введение (заданий: 3)" })).toBeVisible();
  const choice = screen.getByRole("radio", { name: "Практика (заданий: 1)" });
  expect(screen.queryByText(task.prompt)).not.toBeInTheDocument();
  await user.click(choice);
  await user.click(screen.getByRole("button", { name: "Начать попытку" }));

  expect(await screen.findByText(task.prompt)).toBeVisible();
  expect(screen.getByRole("textbox", { name: "Ваш ответ" })).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [[catalogUrl, catalog], [startUrl, start]] = fetchMock.mock.calls;
  expect(catalogUrl).toBe(`${api}/api/available-sets`);
  expect(catalog?.method).toBe("GET");
  expect(new Headers(catalog?.headers).get("X-Access-Code")).toBe(code);
  expect(startUrl).toBe(`${api}/api/attempts`);
  expect(start?.method).toBe("POST");
  expect(new Headers(start?.headers).get("X-Access-Code")).toBe(code);
  expect(JSON.parse(String(start?.body))).toEqual({ setId: "practice" });
});
