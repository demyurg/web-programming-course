//доп проверки элементов интерфейса
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

//очистка интерфейса после каждого теста
afterEach(() => {
    cleanup();
});