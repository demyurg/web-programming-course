import type { Answer, Task, TrainingSet } from "../domain";
import type { ApiAttempt, AttemptResult, Draft } from "../types";

const apiBaseUrl = "http://localhost:3001";
export const draftStorageKey = "trainer.attempt-draft";

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseTrainingSet(value: unknown): TrainingSet {
    if (
        !isRecord(value) ||
        typeof value.id !== "string" ||
        typeof value.title !== "string" ||
        !Array.isArray(value.tasks)
    ) {
        throw new Error("Сервер вернул набор заданий в неверном формате.");
    }

    const tasks: Task[] = value.tasks.map((item) => {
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

    return { id: value.id, title: value.title, tasks };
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
    if (task?.kind === "short-text" && value.kind === "short-text" && typeof value.text === "string") {
        return { taskId: task.id, kind: "short-text", text: value.text };
    }
    return undefined;
}

export function parseApiAttempt(value: unknown, trainingSet: TrainingSet): ApiAttempt {
    if (
        !isRecord(value) ||
        typeof value.id !== "string" ||
        value.setId !== trainingSet.id ||
        (value.status !== "in-progress" && value.status !== "submitted") ||
        !Array.isArray(value.answers)
    ) {
        throw new Error("Сервер вернул попытку в неверном формате.");
    }

    const answers: Answer[] = [];
    for (const item of value.answers) {
        const answer = parseAnswer(item, trainingSet);
        if (!answer || answers.some((existing) => existing.taskId === answer.taskId)) {
            throw new Error("Сервер вернул некорректный или повторный ответ.");
        }
        answers.push(answer);
    }
    return { id: value.id, setId: value.setId, status: value.status, answers };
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

export async function apiRequest(path: string, init?: RequestInit): Promise<unknown> {
    let response: Response;
    try {
        response = await fetch(`${apiBaseUrl}${path}`, {
            ...init,
            headers: {
                ...(init?.body ? { "Content-Type": "application/json" } : {}),
                ...init?.headers,
            },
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

export function validateDraft(
    value: unknown,
    trainingSet: TrainingSet,
): { valid: true; draft: Draft } | { valid: false; message: string } {
    if (!isRecord(value)) {
        return { valid: false, message: "Черновик повреждён: ожидался объект с данными попытки." };
    }
    if (value.version !== 1) {
        return { valid: false, message: "Черновик использует неизвестную версию формата." };
    }
    if (value.setId !== trainingSet.id) {
        return { valid: false, message: "Черновик относится к другому набору заданий." };
    }
    if (value.status !== "in-progress" && value.status !== "submitted") {
        return { valid: false, message: "В черновике указан недопустимый статус попытки." };
    }
    if (
        typeof value.taskId !== "string" ||
        (trainingSet.tasks.length > 0 &&
            !trainingSet.tasks.some((task) => task.id === value.taskId)) ||
        (trainingSet.tasks.length === 0 && value.taskId !== "")
    ) {
        return { valid: false, message: "Текущее задание из черновика отсутствует в этом наборе." };
    }
    if (!Array.isArray(value.answers)) {
        return { valid: false, message: "Черновик повреждён: список ответов имеет неверный формат." };
    }

    const answers: Answer[] = [];
    const seenTaskIds = new Set<string>();
    for (const item of value.answers) {
        if (!isRecord(item) || typeof item.taskId !== "string" || seenTaskIds.has(item.taskId)) {
            return { valid: false, message: "Черновик содержит некорректный или повторный ответ." };
        }
        const answer = parseAnswer(item, trainingSet);
        if (!answer) {
            return { valid: false, message: "Черновик содержит ответ неподходящего формата." };
        }
        answers.push(answer);
        seenTaskIds.add(item.taskId);
    }

    const pendingChanges: Record<string, Answer | null> = {};
    if (value.pendingChanges !== undefined) {
        if (!isRecord(value.pendingChanges)) {
            return { valid: false, message: "Черновик содержит некорректные неподтверждённые ответы." };
        }
        for (const [taskId, item] of Object.entries(value.pendingChanges)) {
            if (!trainingSet.tasks.some((task) => task.id === taskId)) {
                return { valid: false, message: "Черновик содержит ответ на задание из другого набора." };
            }
            if (item === null) {
                pendingChanges[taskId] = null;
                continue;
            }
            const answer = parseAnswer(item, trainingSet);
            if (!answer || answer.taskId !== taskId) {
                return { valid: false, message: "Черновик содержит ответ неподходящего формата." };
            }
            pendingChanges[taskId] = answer;
        }
    }
    if (value.attemptId !== undefined && typeof value.attemptId !== "string") {
        return { valid: false, message: "Черновик содержит некорректный идентификатор попытки." };
    }

    return {
        valid: true,
        draft: {
            version: 1,
            setId: trainingSet.id,
            taskId: value.taskId,
            answers,
            status: value.status,
            ...(typeof value.attemptId === "string" ? { attemptId: value.attemptId } : {}),
            ...(value.pendingChanges === undefined ? {} : { pendingChanges }),
        },
    };
}
