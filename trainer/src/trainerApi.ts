import type { Option, SetSummary, Task, Attempt, Answer, ResultItem, AttemptResult, AvailableSets } from "./domain"

export type ApiConnection = {
    baseUrl: string
    accessCode: string
}

const connection = {
    baseUrl: "http://localhost:3001",
    accessCode: "DEMO-A6"
}

async function requestJson(path: string, options: RequestInit | undefined, connection: ApiConnection): Promise<unknown> {
    const response = await fetch(`${connection.baseUrl}${path}`, {
        ...options,
        headers: {
            ...options?.headers,
            "X-Access-Code": connection.accessCode
        }
    })

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
    }

    return response.json()
}

function isSetSummary(value: unknown): value is SetSummary {
    if (typeof value !== "object" || value === null) {
        return false
    }

    const item = value as Record<string, unknown>

    return typeof item.id === "string" &&
        typeof item.title === "string" &&
        typeof item.taskCount === "number"

}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null
}

function isOption(value: unknown): value is Option {
    if (!isRecord(value)) return false

    return typeof value.id === "string" &&
        typeof value.label === "string"
}

function isTask(value: unknown): value is Task {
    if (!isRecord(value)) return false

    const hasCommonFields =
        typeof value.id === "string" &&
        typeof value.topic === "string" &&
        typeof value.prompt === "string" &&
        (value.code === undefined || typeof value.code === "string")

    if (!hasCommonFields) return false

    if (value.kind === "single-choice") {
        return Array.isArray(value.options) &&
            value.options.every(isOption)
    }

    return value.kind === "short-text"
}


function isAnswer(value: unknown): value is Answer {
    if (!isRecord(value)) return false

    if (typeof value.taskId !== "string") return false

    if (value.kind === "single-choice") {
        return typeof value.optionId === "string"
    }

    if (value.kind === "short-text") {
        return typeof value.text === "string"
    }

    return false
}

function isAttempt(value: unknown): value is Attempt {
    if (!isRecord(value)) return false

    const hasValidStatus =
        value.status === "in-progress" ||
        value.status === "submitted"

    return typeof value.id === "string" &&
        typeof value.setId === "string" &&
        hasValidStatus &&
        Array.isArray(value.tasks) &&
        value.tasks.every(isTask) &&
        Array.isArray(value.answers) &&
        value.answers.every(isAnswer)
}

function isResultItem(value: unknown): value is ResultItem {
    if (!isRecord(value)) return false

    const hasValidStatus =
        value.status === "correct" ||
        value.status === "incorrect" ||
        value.status === "unanswered" ||
        value.status === "pending-review"

    return typeof value.taskId === "string" &&
        hasValidStatus &&
        (value.score === null || typeof value.score === "number") &&
        typeof value.maxScore === "number" &&
        typeof value.feedback === "string"
}

function isAttemptResult(value: unknown): value is AttemptResult {
    if (!isRecord(value)) return false

    const hasValidStatus =
        value.status === "graded" ||
        value.status === "pending-review"

    return typeof value.attemptId === "string" &&
        hasValidStatus &&
        (value.score === null || typeof value.score === "number") &&
        typeof value.maxScore === "number" &&
        Array.isArray(value.items) &&
        value.items.every(isResultItem)
}

export async function createAttempt(setId: string, connection: ApiConnection): Promise<Attempt> {
    const data = await requestJson("/api/attempts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ setId })
    },
        connection
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function getAttempt(id: string, connection: ApiConnection): Promise<Attempt> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(id)}`,
        undefined,
        connection
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function saveAnswer(attemptId: string, answer: Answer, connection: ApiConnection): Promise<Attempt> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(answer.taskId)}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(answer)
        },
        connection
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function clearAnswer(attemptId: string, taskId: string, connection: ApiConnection): Promise<Attempt> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(taskId)}`,
        {
            method: "DELETE"
        },
        connection
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function submitAttempt(attemptId: string, connection: ApiConnection): Promise<AttemptResult> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/submit`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        },
        connection
    )

    if (!isAttemptResult(data)) {
        throw new Error("Сервер вернул некорректный результат")
    }

    return data
}

export async function getResult(attemptId: string, connection: ApiConnection): Promise<AttemptResult> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/result`,
        undefined,
        connection
    )

    if (!isAttemptResult(data)) {
        throw new Error("Сервер вернул некорректный результат")
    }

    return data
}

function isAvailableSets(value: unknown): value is AvailableSets {
    if (!isRecord(value)) return false

    return Array.isArray(value.sets) &&
        value.sets.every(isSetSummary) &&
        (
            value.currentAttemptId === null ||
            typeof value.currentAttemptId === "string"
        )
}

export async function getAvailableSets(connection: ApiConnection): Promise<AvailableSets> {
    const data = await requestJson(
        "/api/available-sets",
        undefined,
        connection
    )

    if (!isAvailableSets(data)) {
        throw new Error("Сервер вернул некорректный каталог модулей")
    }

    return data
}
