import type { Option, SetSummary, TrainingSet, Task, Attempt, Answer, ResultItem, AttemptResult } from "./domain"

const API_BASE_URL = "http://localhost:3001"

async function requestJson(path: string, options?: RequestInit): Promise<unknown> {
    const response = await fetch(`${API_BASE_URL}${path}`, options)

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

export async function getSets(): Promise<SetSummary[]> {
    const data = await requestJson("/api/sets")

    if (!Array.isArray(data) || !data.every(isSetSummary)) {
        throw new Error("Сервер вернул некорректный список модулей")
    }

    return data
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

function isTrainingSet(value: unknown): value is TrainingSet {
    if (!isRecord(value)) return false

    return typeof value.id === "string" &&
        typeof value.title === "string" &&
        Array.isArray(value.tasks) &&
        value.tasks.every(isTask)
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

export async function getSet(id: string): Promise<TrainingSet> {
    const data = await requestJson(
        `/api/sets/${encodeURIComponent(id)}`
    )

    if (!isTrainingSet(data)) {
        throw new Error("Сервер вернул некорректный модуль")

    }

    return data
}

export async function createAttempt(setId: string): Promise<Attempt> {
    const data = await requestJson("/api/attempts", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ setId })
    })

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function getAttempt(id: string): Promise<Attempt> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(id)}`
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function saveAnswer(attemptId: string, answer: Answer): Promise<Attempt> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(answer.taskId)}`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(answer)
        }
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function clearAnswer(
    attemptId: string,
    taskId: string
): Promise<Attempt> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(taskId)}`,
        {
            method: "DELETE"
        }
    )

    if (!isAttempt(data)) {
        throw new Error("Сервер вернул некорректную попытку")
    }

    return data
}

export async function submitAttempt(attemptId: string): Promise<AttemptResult> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/submit`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({})
        }
    )

    if (!isAttemptResult(data)) {
        throw new Error("Сервер вернул некорректный результат")
    }

    return data
}

export async function getResult(attemptId: string): Promise<AttemptResult> {
    const data = await requestJson(
        `/api/attempts/${encodeURIComponent(attemptId)}/result`
    )

    if (!isAttemptResult(data)) {
        throw new Error("Сервер вернул некорректный результат")
    }

    return data
}