import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import App from "../App";
import * as api from "../api/trainerApi";

vi.mock("../api/trainerApi", async (importOriginal) => {         //иммитация работы API без запуска сервера
    const actual = await importOriginal<                         //получаем исходные функции API
        typeof import("../api/trainerApi")
    >();

    return {                                                    //заменяем нужные функции тестовыми
        ...actual,
        configureApi: vi.fn(),
        fetchAvailableSets: vi.fn(),
        getAttempt: vi.fn(),
        putAnswer: vi.fn()
    };
});

describe("Восстановление попытки", () => {
    it("Восстанавливает текущую попытку после подключения", async () => {
        const user = userEvent.setup();

        localStorage.clear();                                                    //очищаем локальное хранилище перед тестом

        vi.mocked(api.fetchAvailableSets).mockResolvedValue({                   //иммитируем получение модулей и ID попытки
            sets: [
                {
                    id: "web-basics",
                    title: "Основы веб-программирования",
                    taskCount: 1
                }
            ],
            currentAttemptId: "attempt-1"
        });

        vi.mocked(api.getAttempt).mockResolvedValue({                       //иммитируем получение ранее сохраненной попытки
            id: "attempt-1",
            setId: "web-basics",
            status: "in-progress",
            tasks: [
                {
                    id: "task-1",
                    kind: "short-text",
                    topic: "TypeScript",
                    prompt: "Что такое TypeScript?"
                }
            ],
            answers: [
                {
                    taskId: "task-1",
                    kind: "short-text",
                    text: "Язык программирования"
                }
            ]
        });

        render(<App />);                                                 //отображаем приложение

        await user.type(
            screen.getByLabelText("Код доступа:"),
            "DEMO-A6"
        );

        await user.click(
            screen.getByRole("button", {
                name: "Подключиться"
            })
        );

        expect(                                                            //проверка восстановления ранее введенного ответа
            await screen.findByDisplayValue("Язык программирования")
        ).toBeInTheDocument();

        expect(api.getAttempt).toHaveBeenCalledWith("attempt-1");         //проверка запроса нужной попытки по ID

        expect(
            screen.queryByText("Выбор модуля")                          //проверка пропуска экрана выбора модуля
        ).not.toBeInTheDocument();
    });
});

//сетевая ошибка
describe("Ошибка сохранения ответа", () => {
    it("Сохраняет введённый текст и позволяет повторить отправку", async () => {
        const user = userEvent.setup();

        localStorage.clear();

        vi.mocked(api.fetchAvailableSets).mockResolvedValue({
            sets: [
                {
                    id: "web-basics",
                    title: "Основы веб-программирования",
                    taskCount: 1
                }
            ],
            currentAttemptId: "attempt-2"
        });

        const attempt: api.ApiAttempt = {                   //создаем тестовую попытку без ответов
            id: "attempt-2",
            setId: "web-basics",
            status: "in-progress",
            tasks: [
                {
                    id: "task-1",
                    kind: "short-text",
                    topic: "TypeScript",
                    prompt: "Что такое TypeScript?"
                }
            ],
            answers: []
        };

        const answer: api.ApiAnswer = {                    //создаем тестовй ответ пользователя
            taskId: "task-1",
            kind: "short-text",
            text: "Язык программирования"
        };

        vi.mocked(api.getAttempt).mockResolvedValue(attempt);      //имитируем получение текущей попытки

        vi.mocked(api.putAnswer)
            .mockReset()                                          //сброс предыдущих настроек тестовой функции
            .mockRejectedValueOnce(                               //при первой отправке имитируем сетевую ошибку
                new api.ApiError(
                    0,
                    "NETWORK_ERROR",
                    "Нет соединения с сервером"
                )
            )
            .mockResolvedValueOnce({                             //при повторной отправке возвращаем сохраненный ответ
                ...attempt,
                answers: [answer]
            });

        render(<App />);

        await user.type(
            screen.getByLabelText("Код доступа:"),
            "DEMO-A6"
        );

        await user.click(
            screen.getByRole("button", {
                name: "Подключиться"
            })
        );

        const input = await screen.findByRole("textbox");             //находим поле текстового ответа

        await user.type(input, "Язык программирования");             //имитируем ввод ответа

        const retryButton = await screen.findByRole(                //ожидаем появление кнопки после ошибки
            "button",
            { name: "Повторить" }
        );

        expect(input).toHaveValue("Язык программирования");          //проверяем что текст не исчез после ошибки

        await user.click(retryButton);                               //повторяем отправку ответа

        await waitFor(() => {                                         //ожидаем завершения повторного запроса
            expect(api.putAnswer).toHaveBeenCalledTimes(2);                  //количество отправок ответа
            expect(api.putAnswer).toHaveBeenLastCalledWith(                  //данные повторного запроса
                "attempt-2",
                answer
            );
            expect(screen.queryByRole("alert"))                             //исчезновение сообщения об ошибке
                .not.toBeInTheDocument();
        });

        expect(input).toHaveValue("Язык программирования");         ///проверяем сохранность текста после повторной отправки
    });
});