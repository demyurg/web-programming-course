import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import ConnectionForm from "../components/ConnectionForm";

describe("Подключение к серверу", () => {                      //название группы тестов
    it("Передаёт адрес API и код доступа", async () => {       //описание проверяемого сценария
        const user = userEvent.setup();                     
        const onConnect = vi.fn();                             //создание тестовой функции подключения

        render(                                                //отображение компонента
            <ConnectionForm
                busy={false}
                error={null}
                onConnect={onConnect}
            />
        );

        await user.type(                                       //иммитация ввода текста
            screen.getByLabelText("Код доступа:"),
            "DEMO-A6"
        );

        await user.click(                                     //иммитация нажатия кнопки
            screen.getByRole("button", {
                name: "Подключиться"
            })
        );

        expect(onConnect).toHaveBeenCalledWith(              //проверка ожидаемого результата
            "http://localhost:3001",
            "DEMO-A6"
        );
    });
});