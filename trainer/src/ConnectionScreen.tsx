import { useState } from "react"
import type { FormEvent } from "react"
import type { SetSummary } from "./domain"
import type { ApiConnection } from "./trainerApi"

type ConnectionScreenProps = {
    onConnect: (connection: ApiConnection) => void
    isConnecting: boolean
    error: string
}

export function ConnectionScreen({
    onConnect,
    isConnecting,
    error
}: ConnectionScreenProps) {
    const [baseUrl, setBaseUrl] = useState("http://localhost:3001")
    const [accessCode, setAccessCode] = useState("")

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        onConnect({
            baseUrl: baseUrl.trim(),
            accessCode: accessCode.trim()
        })
    }

    return (
        <main>
            <h1>Подключение к тренажёру</h1>

            <form onSubmit={handleSubmit}>
                <label htmlFor="api-url">Адрес API</label>
                <input
                    id="api-url"
                    value={baseUrl}
                    onChange={(event) => setBaseUrl(event.target.value)}
                    required
                />

                <label htmlFor="access-code">Код доступа</label>
                <input
                    id="access-code"
                    value={accessCode}
                    onChange={(event) => setAccessCode(event.target.value)}
                    required
                />

                <button type="submit" disabled={isConnecting}>
                    {isConnecting ? "Подключение..." : "Подключиться"}
                </button>
            </form>

            {error !== "" && <p role="alert">{error}</p>}
        </main>
    )
}

type ModuleListProps = {
    sets: SetSummary[]
    onSelect: (setId: string) => void
    onChangeServer: () => void
    isStarting: boolean
    error: string
}

export function ModuleList({
    sets,
    onSelect,
    onChangeServer,
    isStarting,
    error
}: ModuleListProps) {
    return (
        <main>
            <h1>Доступные модули</h1>

            {sets.length === 0 ? (
                <p>Нет доступных модулей</p>
            ) : (
                <ul>
                    {sets.map((set) => (
                        <li key={set.id}>
                            <h2>{set.title}</h2>
                            <p>Заданий: {set.taskCount}</p>

                            <button
                                onClick={() => onSelect(set.id)}
                                disabled={isStarting}
                            >
                                Начать: {set.title}
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <button onClick={onChangeServer}>
                Сменить сервер
            </button>

            {error !== "" && <p role="alert">{error}</p>}
        </main>
    )
}