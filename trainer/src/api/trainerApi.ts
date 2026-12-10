import type { Answer, Task, TrainingSet } from "../domain";
import type {
    ApiAttempt,
    AttemptResult,
    AvailableSetsResponse,
} from "../types";

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTasks(value: unknown): Task[] {
    if (!Array.isArray(value)) {
        throw new Error("Сервер вернул список заданий в неверном формате.");
    }

    return value.map((item) => {
        if (
            !isRecord(item) ||
            typeof item.id !== "string" ||
            typeof item.kind !== "string" ||
            typeof item.topic !== "string" ||
            typeof item.prompt !== "string" ||
            (item.code !== undefined && typeof item.code !== "string")
        ) {
            throw new Error("Сервер вернул задание в неверном формате.");
        }

        if (item.kind === "single-choice" && Array.isArray(item.options)) {
            const options = item.options.map((option) => {
                if (
                    !isRecord(option) ||
                    typeof option.id !== "string" ||
                    typeof option.label !== "string"
                ) {
                    throw new Error("Сервер вернул вариант ответа в неверном формате.");
                }
                return { id: option.id, label: option.label };
            });
            return {
                id: item.id,
                kind: "single-choice",
                topic: item.topic,
                prompt: item.prompt,
                ...(item.code === undefined ? {} : { code: item.code }),
                options,
            };
        }

        if (item.kind === "short-text" && item.options === undefined) {
            return {
                id: item.id,
                kind: "short-text",
                topic: item.topic,
                prompt: item.prompt,
                ...(item.code === undefined ? {} : { code: item.code }),
            };
        }

        throw new Error("Сервер вернул задание с неизвестным типом.");
    });
}

export function parseTrainingSet(value: unknown): TrainingSet {
    if (
        !isRecord(value) ||
        typeof value.id !== "string" ||
        typeof value.title !== "string"
    ) {
        throw new Error("Сервер вернул набор заданий в неверном формате.");
    }
    return { id: value.id, title: value.title, tasks: parseTasks(value.tasks) };
}

export function parseAvailableSets(value: unknown): AvailableSetsResponse {
    if (
        !isRecord(value) ||
        !Array.isArray(value.sets) ||
        (value.currentAttemptId !== null && typeof value.currentAttemptId !== "string")
    ) {
        throw new Error("Сервер вернул каталог модулей в неверном формате.");
    }

    const sets = value.sets.map((set) => {
        if (
            !isRecord(set) ||
            typeof set.id !== "string" ||
            typeof set.title !== "string" ||
            typeof set.taskCount !== "number" ||
            !Number.isInteger(set.taskCount) ||
            set.taskCount < 0
        ) {
            throw new Error("Сервер вернул модуль каталога в неверном формате.");
        }
        return { id: set.id, title: set.title, taskCount: set.taskCount };
    });
    if (new Set(sets.map((set) => set.id)).size !== sets.length) {
        throw new Error("Сервер вернул повторяющиеся модули.");
    }

    return { sets, currentAttemptId: value.currentAttemptId };
}

export function parseAnswer(value: unknown, trainingSet: TrainingSet): Answer | undefined {
    if (!isRecord(value) || typeof value.taskId !== "string") {
        return undefined;
    }

    const task = trainingSet.tasks.find((candidate) => candidate.id === value.taskId);
    if (
        task?.kind === "single-choice" &&
        value.kind === "single-choice" &&
        typeof value.optionId === "string" &&
        task.options.some((option) => option.id === value.optionId)
    ) {
        return { taskId: task.id, kind: "single-choice", optionId: value.optionId };
    }
    if (
        task?.kind === "short-text" &&
        value.kind === "short-text" &&
        typeof value.text === "string"
    ) {
        return { taskId: task.id, kind: "short-text", text: value.text };
    }
    return undefined;
}

export function parseApiAttempt(value: unknown, expectedSetId?: string): ApiAttempt {
    if (
        !isRecord(value) ||
        typeof value.id !== "string" ||
        typeof value.setId !== "string" ||
        (expectedSetId !== undefined && value.setId !== expectedSetId) ||
        (value.status !== "in-progress" && value.status !== "submitted") ||
        !Array.isArray(value.answers)
    ) {
        throw new Error("Сервер вернул попытку в неверном формате.");
    }

    const trainingSet = parseTrainingSet({
        id: value.setId,
        title: "",
        tasks: value.tasks,
    });
    const answers: Answer[] = [];
    for (const item of value.answers) {
        const answer = parseAnswer(item, trainingSet);
        if (!answer || answers.some((existing) => existing.taskId === answer.taskId)) {
            throw new Error("Сервер вернул некорректный или повторный ответ.");
        }
        answers.push(answer);
    }
    return {
        id: value.id,
        setId: value.setId,
        status: value.status,
        answers,
        tasks: trainingSet.tasks,
    };
}

export function parseAttemptResult(value: unknown, trainingSet: TrainingSet): AttemptResult {
    if (
        !isRecord(value) ||
        typeof value.attemptId !== "string" ||
        (value.status !== "graded" && value.status !== "pending-review") ||
        (value.score !== null && typeof value.score !== "number") ||
        typeof value.maxScore !== "number" ||
        !Array.isArray(value.items)
    ) {
        throw new Error("Сервер вернул результат в неверном формате.");
    }

    const items: AttemptResult["items"] = [];
    for (const item of value.items) {
        if (
            !isRecord(item) ||
            typeof item.taskId !== "string" ||
            !trainingSet.tasks.some((task) => task.id === item.taskId) ||
            (item.status !== "correct" &&
                item.status !== "incorrect" &&
                item.status !== "unanswered" &&
                item.status !== "pending-review") ||
            (item.score !== null && typeof item.score !== "number") ||
            typeof item.maxScore !== "number" ||
            typeof item.feedback !== "string"
        ) {
            throw new Error("Сервер вернул элемент результата в неверном формате.");
        }
        items.push({
            taskId: item.taskId,
            status: item.status,
            score: item.score,
            maxScore: item.maxScore,
            feedback: item.feedback,
        });
    }
    return {
        attemptId: value.attemptId,
        status: value.status,
        score: value.score,
        maxScore: value.maxScore,
        items,
    };
}

export function normalizeApiBaseUrl(value: string): string {
    let url: URL;
    try {
        url = new URL(value.trim());
    } catch {
        throw new Error("Введите корректный адрес API, включая http:// или https://.");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Адрес API должен использовать HTTP или HTTPS.");
    }
    return url.toString().replace(/\/+$/, "");
}

export async function apiRequest(
    baseUrl: string,
    accessCode: string,
    path: string,
    init?: RequestInit,
): Promise<unknown> {
    const normalizedBaseUrl = normalizeApiBaseUrl(baseUrl);
    let response: Response;
    try {
        const headers = new Headers(init?.headers);
        if (init?.body && !headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
        }
        headers.set("X-Access-Code", accessCode);
        response = await fetch(`${normalizedBaseUrl}${path}`, {
            ...init,
            headers,
        });
    } catch (error) {
        const detail = error instanceof Error ? ` ${error.message}` : "";
        throw new Error(`Не удалось связаться с сервером.${detail}`);
    }

    let body: unknown;
    try {
        body = await response.json();
    } catch {
        throw new Error(`Сервер вернул некорректный JSON (HTTP ${response.status}).`);
    }
    if (!response.ok) {
        const message =
            isRecord(body) &&
            isRecord(body.error) &&
            typeof body.error.message === "string"
                ? body.error.message
                : "Запрос отклонён сервером.";
        throw new Error(`HTTP ${response.status}: ${message}`);
    }
    return body;
}
