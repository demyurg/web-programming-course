import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { attemptReducer, initialState } from "./model/attempt";
import { ConnectScreen } from "./components/ConnectScreen";
import App from "./App";

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ТЕСТ 1: Проверка типизированного правила без React
describe("attemptReducer: защита завершённой попытки", () => {
  it("запрещает изменять или удалять ответы после отправки попытки (status: submitted)", () => {
    const submittedState = attemptReducer(initialState, {
      type: "attemptLoaded",
      attemptId: "att-1",
      setTitle: "Тестовый модуль",
      tasks: [{ id: "ts-1", kind: "short-text", topic: "ts", prompt: "Вопрос" }],
      answers: {
        "ts-1": { taskId: "ts-1", kind: "short-text", text: "Исходный ответ" },
      },
      status: "submitted",
    });

    const afterChange = attemptReducer(submittedState, {
      type: "answerChanged",
      answer: { taskId: "ts-1", kind: "short-text", text: "Подмена ответа" },
    });
    const afterDelete = attemptReducer(submittedState, {
      type: "answerDeleted",
      taskId: "ts-1",
    });

    expect(afterChange.answers["ts-1"]).toEqual({
      taskId: "ts-1",
      kind: "short-text",
      text: "Исходный ответ",
    });
    expect(afterDelete.answers["ts-1"]).toBeDefined();
  });
});

// ТЕСТ 2: Видимое поведение экрана выбора модулей
describe("ConnectScreen: отображение списка модулей", () => {
  it("показывает названия и количество заданий для доступных модулей и кнопки запуска", () => {
    render(
      <ConnectScreen
        apiUrl="http://localhost:3001"
        accessCode="DEMO-A6"
        sets={[
          { id: "web-basics", title: "Базовый модуль", taskCount: 4 },
          { id: "web-advanced", title: "Повышенный модуль", taskCount: 3 },
        ]}
        step="select-set"
        loading={false}
        error={null}
        onChangeApiUrl={() => {}}
        onChangeAccessCode={() => {}}
        onConnect={() => {}}
        onSelectSet={() => {}}
        onResetConnection={() => {}}
      />
    );

    expect(screen.getByText("Базовый модуль")).toBeInTheDocument();
    expect(screen.getByText("Количество заданий: 4")).toBeInTheDocument();
    expect(screen.getByText("Повышенный модуль")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /начать модуль/i })).toHaveLength(2);
  });
});

// ТЕСТ 3: Взаимодействие ввода кода, запроса модулей и старта выбранного модуля через fetch
describe("App: передача X-Access-Code и setId при подключении и старте модуля", () => {
  it("передаёт введённый код в заголовке X-Access-Code при загрузке модулей и создании попытки выбранного модуля", async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/available-sets")) {
        return new Response(
          JSON.stringify({
            sets: [
              { id: "web-basics", title: "Базовый модуль", taskCount: 4 },
              { id: "web-advanced", title: "Повышенный модуль", taskCount: 3 },
            ],
            currentAttemptId: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.endsWith("/api/attempts") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: "att-adv-1",
            setId: "web-advanced",
            status: "in-progress",
            answers: [],
            tasks: [
              {
                id: "ts-advanced",
                kind: "short-text",
                topic: "typescript",
                prompt: "Вопрос повышенного уровня",
              },
            ],
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("{}", { status: 404 });
    });

    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText(/код доступа/i), "DEMO-A6");
    await user.click(screen.getByRole("button", { name: /подключиться/i }));

    expect(await screen.findByText("Повышенный модуль")).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const firstCall = fetchMock.mock.calls[0];
    expect(firstCall).toBeDefined();
    const [firstUrl, firstInit] = firstCall!;
    expect(String(firstUrl)).toBe("http://localhost:3001/api/available-sets");
    expect((firstInit?.headers as Record<string, string>)["X-Access-Code"]).toBe("DEMO-A6");

    const startButtons = screen.getAllByRole("button", { name: /начать модуль/i });
    const advancedButton = startButtons[1];
    expect(advancedButton).toBeDefined();
    await user.click(advancedButton!);

    expect(await screen.findByText("Вопрос повышенного уровня")).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondCall = fetchMock.mock.calls[1];
    expect(secondCall).toBeDefined();
    const [secondUrl, secondInit] = secondCall!;
    expect(String(secondUrl)).toBe("http://localhost:3001/api/attempts");
    expect((secondInit?.headers as Record<string, string>)["X-Access-Code"]).toBe("DEMO-A6");
    expect(JSON.parse(secondInit?.body as string)).toEqual({ setId: "web-advanced" });
  });
});