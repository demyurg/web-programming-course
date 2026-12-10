
import { afterEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("Передаёт код доступа и запускает выбранный модуль", async () => {
  const user = userEvent.setup();

  // Ответ сервера со списком модулей
  const availableSets = {
    sets: [
      {
        id: "test-basic",
        title: "Тестовый базовый модуль",
        taskCount: 1,
      },
      {
        id: "test-advanced",
        title: "Тестовый повышенный модуль",
        taskCount: 1,
      },
    ],
    currentAttemptId: null,
  };

  // Ответ сервера после создания попытки
  const attempt = {
    id: "attempt-test",
    setId: "test-advanced",
    status: "in-progress",
    tasks: [
      {
        id: "test-task",
        topic: "React",
        prompt: "Тестовое задание с сервера",
        kind: "short-text",
      },
    ],
    answers: [],
  };

  // Подмена настоящих ответов сервера
  const fetchMock = vi.fn<typeof fetch>();

  fetchMock
    .mockResolvedValueOnce(
      new Response(JSON.stringify(availableSets), {
        status: 200,
      })
    )
    .mockResolvedValueOnce(
      new Response(JSON.stringify(attempt), {
        status: 201,
      })
    );

  vi.stubGlobal("fetch", fetchMock);

  render(<App />);

  // Ввод адреса и кода доступа
  const addressInput = screen.getByLabelText("Адрес API");

  await user.clear(addressInput);
  await user.type(addressInput, "http://localhost:4000");

  await user.type(
    screen.getByLabelText("Код доступа"),
    "TEST-A6"
  );

  await user.click(
    screen.getByRole("button", {
      name: "Подключиться",
    })
  );

  // Проверка отображения модулей
  expect(
    await screen.findByText("Тестовый базовый модуль")
  ).toBeInTheDocument();

  expect(
    screen.getByText("Тестовый повышенный модуль")
  ).toBeInTheDocument();

  // Проверка первого запроса
  const [firstUrl, firstOptions] = fetchMock.mock.calls[0];

  expect(firstUrl).toBe(
    "http://localhost:4000/api/available-sets"
  );

  expect(firstOptions?.method ?? "GET").toBe("GET");

  expect(
    new Headers(firstOptions?.headers).get("X-Access-Code")
  ).toBe("TEST-A6");

  // Выбор повышенного модуля
  await user.click(
    screen.getByRole("radio", {
      name: /Тестовый повышенный модуль/i,
    })
  );

  await user.click(
    screen.getByRole("button", {
      name: "Начать попытку",
    })
  );

  // Проверка отображения выбранного модуля
  expect(
    await screen.findByRole("heading", {
      name: "Тестовый повышенный модуль",
    })
  ).toBeInTheDocument();

  expect(
    screen.getByRole("heading", {
      name: "Тестовое задание с сервера",
    })
  ).toBeInTheDocument();

  // Проверка второго запроса
  const [secondUrl, secondOptions] = fetchMock.mock.calls[1];

  expect(secondUrl).toBe(
    "http://localhost:4000/api/attempts"
  );

  expect(secondOptions?.method).toBe("POST");

  expect(
    new Headers(secondOptions?.headers).get("X-Access-Code")
  ).toBe("TEST-A6");

  expect(
    JSON.parse(String(secondOptions?.body))
  ).toEqual({
    setId: "test-advanced",
  });

  expect(fetchMock).toHaveBeenCalledTimes(2);
});
