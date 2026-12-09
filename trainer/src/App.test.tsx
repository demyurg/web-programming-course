import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import App from "./App";

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it("при смене адреса требует код для нового сервера", async () => {
  const user = userEvent.setup();
  render(<App />);
  const address = screen.getByLabelText("Адрес API");
  const code = screen.getByLabelText("Код доступа");
  const connect = screen.getByRole("button", { name: "Подключиться" });
  await user.type(code, "ROOM-7");
  expect(connect).toBeEnabled();

  await user.clear(address);
  await user.type(address, "http://other.test");
  expect(code).toHaveValue("");
  expect(connect).toBeDisabled();
});

it("отправляет введённый код и запускает выбранный модуль из каталога", async () => {
  const url = "http://exam.test:4100";
  const code = "GROUP-42";
  const prompt = "Какие данные пришли в ответе?";
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({
      currentAttemptId: null,
      sets: [
        { id: "forms", title: "Формы", taskCount: 4 },
        { id: "requests", title: "Запросы", taskCount: 1 },
      ],
    }))
    .mockResolvedValueOnce(Response.json({
      id: "attempt-42", setId: "requests", status: "in-progress", answers: [],
      tasks: [{ id: "question-7", kind: "short-text", topic: "HTTP", prompt }],
    }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  const user = userEvent.setup();
  render(<App />);
  const address = screen.getByLabelText("Адрес API");
  await user.clear(address);
  await user.type(address, url);
  await user.type(screen.getByLabelText("Код доступа"), code);
  await user.click(screen.getByRole("button", { name: "Подключиться" }));

  expect(await screen.findByRole("button", { name: /Формы\. Заданий: 4/ })).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(prompt)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /Запросы\. Заданий: 1/ }));
  expect(await screen.findByText(prompt)).toBeVisible();

  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [[catalogUrl, catalog], [attemptUrl, attempt]] = fetchMock.mock.calls;
  expect([catalogUrl, catalog?.method]).toEqual([url + "/api/available-sets", "GET"]);
  expect([attemptUrl, attempt?.method]).toEqual([url + "/api/attempts", "POST"]);
  expect(new Headers(catalog?.headers).get("X-Access-Code")).toBe(code);
  expect(new Headers(attempt?.headers).get("X-Access-Code")).toBe(code);
  expect(JSON.parse(String(attempt?.body))).toEqual({ setId: "requests" });
});
