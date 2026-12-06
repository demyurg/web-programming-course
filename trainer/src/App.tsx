import "./App.css";

import TaskCard from "./components/TaskCard";
import TaskList from "./components/TaskList";
import AttemptReview from "./components/AttemptReview";

import ConnectionForm from "./components/ConnectionForm";
import ModuleSelection from "./components/ModuleSelection";

import { useEffect, useMemo, useRef, useState } from "react";

import type { ApiAnswer, ApiAttempt, ApiResult, ApiSet, ApiTask, ApiSetSummary } from "./api/trainerApi";
import { ApiError, createAttempt, deleteAnswer, getAttempt, getResult, putAnswer, submitAttempt, configureApi, fetchAvailableSets } from "./api/trainerApi";
import { isLocalSaveEnabled, setLocalSaveEnabled, saveCachedAttempt, readCachedAttempt, clearCachedAttempt } from "./storage";

function describeError(error: unknown): string {                        //ошибка в понятный текст
    if (error instanceof ApiError) {
        if (error.code === "NETWORK_ERROR") {
            return "Нет соединения с учебным сервером. Проверьте, запущен ли сервер, и повторите.";
        }
        return error.message;
    }
    return "Неизвестная ошибка.";
}

export default function App() {
    //текущий экран приложения
    const [screen, setScreen] = useState<
        "connection" | "modules" | "trainer"
    >("connection");

    //доступные модули
    const [availableSets, setAvailableSets] =
        useState<ApiSetSummary[]>([]);

    //параметры подключения
    const [apiUrl, setApiUrl] = useState("");
    const [accessCode, setAccessCode] = useState("");

    //ошибка подключения
    const [connectionError, setConnectionError] =
        useState<string | null>(null);

    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

    const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    //данные модуля с сервера
    const [set, setSet] = useState<ApiSet | null>(null);

    //попытка на сервере
    const [attempt, setAttempt] = useState<ApiAttempt | null>(null);
    const [confirmedAttempt, setConfirmedAttempt] = useState<ApiAttempt | null>(null);  //последняя попытка на сервере
    const [attemptError, setAttemptError] = useState<string | null>(null);

    //результат после submit
    const [result, setResult] = useState<ApiResult | null>(null);
    const [resultError, setResultError] = useState<string | null>(null);

    //во время любого запроса блокируем кнопки
    const [busy, setBusy] = useState(false);

    //повтор последнего действия
    const [retry, setRetry] = useState<(() => void) | null>(null);

    const [showReview, setShowReview] = useState(false);

    const [saveLocally, setSaveLocally] = useState(isLocalSaveEnabled);                   //состояние галочки
    const [offlineMode, setOfflineMode] = useState(false);                 //показывает, что сейчас отображаются локальные данные, а не серверные

    const answers: ApiAnswer[] = attempt?.answers ?? [];
    const submitted = attempt?.status === "submitted";

    //проверяем наличие неподтверждённых ответов
    const hasUnsavedAnswers =
        JSON.stringify(attempt?.answers ?? []) !==
        JSON.stringify(confirmedAttempt?.answers ?? []);

    const selectedTask: ApiTask | undefined = useMemo(() => {
        if (!set || !selectedTaskId) return undefined;
        return set.tasks.find((task) => task.id === selectedTaskId);
    }, [set, selectedTaskId]);

    const selectedTaskIndex = useMemo(() => {
        if (!set || !selectedTaskId) return -1;
        return set.tasks.findIndex((task) => task.id === selectedTaskId);
    }, [set, selectedTaskId]);

    const progress = useMemo(() => {
        const total = set?.tasks.length ?? 0;
        const completed = answers.length;
        return { completed, total };
    }, [set, answers]);

    useEffect(() => {
        if (saveLocally && set && confirmedAttempt && apiUrl && accessCode) {            //локальное сохранение
            void saveCachedAttempt(apiUrl, accessCode, {
                set: set,
                attempt: confirmedAttempt,
                result: result
            }).catch(console.error);
        }
    }, [saveLocally, set, confirmedAttempt, result, apiUrl, accessCode]);

    const connect = async (url: string, code: string) => {
        if (busy) return;

        setBusy(true);
        setConnectionError(null);
        setAttemptError(null);
        setResultError(null);
        setRetry(null);

        // Сбрасываем данные предыдущего подключения
        setSet(null);
        setAttempt(null);
        setConfirmedAttempt(null);
        setResult(null);
        setSelectedTaskId(null);
        setAvailableSets([]);
        setOfflineMode(false);
        setShowReview(false);

        try {
            // Настраиваем адрес API и код доступа
            configureApi(url, code);

            // Получаем доступные модули
            const data = await fetchAvailableSets();

            setApiUrl(url);
            setAccessCode(code);
            setAvailableSets(data.sets);

            // Проверяем наличие существующей попытки
            if (data.currentAttemptId) {
                const restored = await getAttempt(
                    data.currentAttemptId
                );

                const module = data.sets.find(
                    (item) => item.id === restored.setId
                );

                setSet({
                    id: restored.setId,
                    title: module?.title ?? restored.setId,
                    tasks: restored.tasks
                });

                setAttempt(restored);
                setConfirmedAttempt(restored);
                setSelectedTaskId(
                    restored.tasks[0]?.id ?? null
                );

                // Получаем результат завершённой попытки
                if (restored.status === "submitted") {
                    const restoredResult = await getResult(
                        restored.id
                    );

                    setResult(restoredResult);
                }

                setScreen("trainer");
            } else {
                setScreen("modules");
            }
        } catch (error) {

            //Восстанавливаем локальную копию только при сетевой ошибке
            if (error instanceof ApiError && error.code === "NETWORK_ERROR") {
                const cached = await readCachedAttempt(url, code);

                if (cached) {
                    setApiUrl(url);
                    setAccessCode(code);
                    setSet(cached.set);
                    setAttempt(cached.attempt);
                    setConfirmedAttempt(cached.attempt);
                    setResult(cached.result);
                    setSelectedTaskId(cached.set.tasks[0]?.id ?? null);
                    setOfflineMode(true);
                    setScreen("trainer");
                    return;
                }
            }

            setConnectionError(describeError(error));
            setScreen("connection");

        } finally {
            setBusy(false);
        }
    };

    const startAttempt = async (setId: string) => {
        if (busy) return;

        setBusy(true);
        setAttemptError(null);
        setResultError(null);
        setRetry(null);

        try {
            // Создаём попытку для выбранного модуля
            const data = await createAttempt(setId);

            // Получаем название модуля
            const module = availableSets.find(
                (item) => item.id === setId
            );

            // Формируем набор заданий из ответа сервера
            setSet({
                id: data.setId,
                title: module?.title ?? data.setId,
                tasks: data.tasks
            });

            setAttempt(data);
            setConfirmedAttempt(data);
            setResult(null);
            setShowReview(false);
            setOfflineMode(false);

            // Выбираем первое задание
            setSelectedTaskId(data.tasks[0]?.id ?? null);

            clearCachedAttempt();
            setScreen("trainer");

        } catch (error) {
            setAttemptError(describeError(error));
            setRetry(() => () => void startAttempt(setId));
        } finally {
            setBusy(false);
        }
    };

    const saveAnswer = async (answer: ApiAnswer) => {
        if (!attempt || busy) return;

        const optimistic: ApiAttempt = {
            ...attempt,
            answers: [
                ...attempt.answers.filter((a) => a.taskId !== answer.taskId),
                answer,
            ],
        };
        setAttempt(optimistic);

        //если это текстовый ответ — ждем, пока пользователь перестанет печатать
        if (answer.kind === "short-text") {
            if (saveTimeout.current) clearTimeout(saveTimeout.current);

            saveTimeout.current = setTimeout(async () => {
                setBusy(true);
                setAttemptError(null);
                try {
                    const updated = await putAnswer(attempt.id, answer);
                    setAttempt(updated);
                    setConfirmedAttempt(updated);
                    setRetry(null);
                } catch (error) {
                    setAttemptError(describeError(error));
                    setRetry(() => () => void saveAnswer(answer));
                } finally {
                    setBusy(false);
                }
            }, 500);                                        //ждем полсекунды после последней буквы

            return;                                         //выходим, чтобы не отправлять сразу
        }

        //если это выбор варианта — отправляем сразу
        setBusy(true);
        setAttemptError(null);

        try {
            const updated = await putAnswer(attempt.id, answer);
            setAttempt(updated);
            setConfirmedAttempt(updated);
            setRetry(null);
        } catch (error) {
            setAttemptError(describeError(error));
            setRetry(() => () => void saveAnswer(answer));
        } finally {
            setBusy(false);
        }
    };

    const clearAnswer = async (taskId: string) => {
        if (!attempt || busy) return;

        const previousAttempt = attempt;
        const optimistic: ApiAttempt = {
            ...attempt,
            answers: attempt.answers.filter((a) => a.taskId !== taskId),
        };
        setAttempt(optimistic);
        setBusy(true);
        setAttemptError(null);

        try {
            const updated = await deleteAnswer(attempt.id, taskId);
            setAttempt(updated);
            setConfirmedAttempt(updated);
            setRetry(null);
        } catch (error) {
            setAttempt(previousAttempt);
            setAttemptError(describeError(error));
            setRetry(() => () => void clearAnswer(taskId));
        } finally {
            setBusy(false);
        }
    };

    const finishAttempt = async () => {
        if (!attempt || busy || hasUnsavedAnswers) return;

        const completed = attempt.answers.length;
        const total = set?.tasks.length ?? 0;
        if (completed < total) {
            const confirmed = window.confirm(
                `Осталось неотвеченных заданий: ${total - completed}. Завершить попытку?`
            );
            if (!confirmed) return;
        }

        setBusy(true);
        setAttemptError(null);
        setResultError(null);

        try {
            const r = await submitAttempt(attempt.id);
            setResult(r);
            setAttempt((prev) => (prev ? { ...prev, status: "submitted" } : prev));
            setConfirmedAttempt((prev) => prev ? { ...prev, status: "submitted" } : prev);
            setRetry(null);
        } catch (error) {
            setAttemptError(describeError(error));
            setRetry(() => finishAttempt);
        } finally {
            setBusy(false);
        }
    };

    const changeModule = () => {
        if (busy) return;

        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
            saveTimeout.current = null;
        }

        setAttemptError(null);
        setResultError(null);
        setRetry(null);
        setScreen("modules");
    };

    const disconnect = () => {
        if (busy) return;

        if (saveTimeout.current) {
            clearTimeout(saveTimeout.current);
            saveTimeout.current = null;
        }

        setSet(null);
        setAttempt(null);
        setConfirmedAttempt(null);
        setResult(null);
        setAvailableSets([]);
        setSelectedTaskId(null);
        setConnectionError(null);
        setAttemptError(null);
        setResultError(null);
        setRetry(null);
        setShowReview(false);
        setOfflineMode(false);

        setScreen("connection");
    };

    const restart = async () => {
        if (!set) return;

        await startAttempt(set.id);
    };

    if (screen === "connection") {
        return (
            <main>
                <ConnectionForm
                    busy={busy}
                    error={connectionError}
                    onConnect={connect}
                />
            </main>
        );
    }

    if (screen === "modules") {
        return (
            <main>
                <ModuleSelection
                    sets={availableSets}
                    busy={busy}
                    onSelect={startAttempt}
                    onDisconnect={disconnect}
                />

                {attemptError && (
                    <p role="alert">{attemptError}</p>
                )}

                {retry && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={retry}
                    >
                        Повторить
                    </button>
                )}
            </main>
        );
    }

    return (
        <main>
            <button
                type="button"
                disabled={busy}
                onClick={disconnect}
            >
                Изменить подключение
            </button>

            <button
                type="button"
                disabled={busy || offlineMode}
                onClick={changeModule}
            >
                Выбрать другой модуль
            </button>

            {(!set) && (
                <section>
                    <h1>Не удалось загрузить модуль</h1>
                    <p>{"Модуль не найден."}</p>
                    <button type="button" onClick={() => window.location.reload()}>
                        Повторить
                    </button>
                </section>
            )}

            {set && (
                <>
                    <h1>{set.title}</h1>
                    <p>Всего заданий: {set.tasks.length}</p>

                    <label>
                        <input
                            type="checkbox"
                            checked={saveLocally}
                            disabled={busy}
                            onChange={(event) => {
                                const enabled = event.target.checked;
                                setSaveLocally(enabled);
                                setLocalSaveEnabled(enabled);
                            }}
                        />
                        Сохранять попытку локально
                    </label>

                    {offlineMode && (
                        <section>
                            <p role="status">
                                Восстановлена локальная копия попытки.
                                Доступен только просмотр.
                            </p>

                            <button
                                type="button"
                                onClick={() => window.location.reload()}
                            >
                                Повторить подключение
                            </button>

                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => void restart()}
                            >
                                Начать новую попытку
                            </button>
                        </section>
                    )}

                    {attemptError && (
                        <section role="alert">
                            <p>{attemptError}</p>
                            {retry && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                        const action = retry;
                                        setRetry(null);
                                        action();
                                    }}
                                >
                                    Повторить
                                </button>
                            )}
                        </section>
                    )}

                    {!attempt && (
                        <section>
                            <p>Попытка ещё не создана.</p>
                            <button type="button" disabled={busy} onClick={() => void restart()}>
                                Начать попытку
                            </button>
                        </section>
                    )}

                    {attempt && submitted && result && (
                        <section>
                            <h2>Попытка завершена</h2>
                            <p>
                                Статус:{" "}
                                {result.status === "pending-review"
                                    ? "ожидает проверки"
                                    : "проверено"}
                            </p>
                            <p>
                                Результат:{" "}
                                {result.score === null
                                    ? "ожидает проверки"
                                    : `${result.score} из ${result.maxScore}`}
                            </p>

                            <h2>Ответы:</h2>
                            {set.tasks.map((task) => {
                                const item = result.items.find((i) => i.taskId === task.id);
                                return (
                                    <section key={task.id}>
                                        <h3>{task.prompt}</h3>
                                        <p>
                                            {item
                                                ? item.status === "pending-review"
                                                    ? "Ожидает проверки"
                                                    : `${item.status}, ${item.score ?? 0} из ${item.maxScore}`
                                                : "Нет данных"}
                                        </p>
                                        {item && <p>{item.feedback}</p>}
                                    </section>
                                );
                            })}

                            <button type="button" disabled={busy || offlineMode} onClick={() => void restart()}>
                                Начать новую попытку
                            </button>
                        </section>
                    )}

                    {attempt && submitted && !result && (
                        <section>
                            <h2>Попытка отправлена</h2>
                            {resultError && <p>{resultError}</p>}
                            <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                    setBusy(true);
                                    setResultError(null);
                                    try {
                                        const r = await getResult(attempt.id);
                                        setResult(r);
                                    } catch (error) {
                                        setResultError(describeError(error));
                                    } finally {
                                        setBusy(false);
                                    }
                                }}
                            >
                                Получить результат
                            </button>
                        </section>
                    )}

                    {attempt && !submitted && (
                        <>
                            <p>
                                Прогресс: {progress.completed} из {progress.total}
                            </p>
                            <h2>Неотвеченные задания: {progress.total - progress.completed}</h2>
                            <div className="trainer-layout">

                                <aside className="trainer-sidebar">
                                    <h2>Список заданий</h2>
                                    <TaskList
                                        tasks={set.tasks}
                                        answers={answers}
                                        selectedTaskId={selectedTaskId}
                                        onSelect={setSelectedTaskId}
                                    />
                                </aside>

                                <div className="trainer-content">
                                    {selectedTask ? (
                                        <>
                                            <TaskCard
                                                task={selectedTask}
                                                disabled={busy || offlineMode}
                                                answer={answers.find((a) => a.taskId === selectedTask.id)}
                                                onAnswerChange={(newAnswer) => void saveAnswer(newAnswer)}
                                                onClearAnswer={(taskId) => void clearAnswer(taskId)}
                                            />

                                            <div>
                                                <button
                                                    type="button"
                                                    disabled={selectedTaskIndex <= 0}
                                                    onClick={() => {
                                                        const previousTask = set.tasks[selectedTaskIndex - 1];
                                                        if (previousTask) setSelectedTaskId(previousTask.id);
                                                    }}
                                                >
                                                    Предыдущее
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={selectedTaskIndex >= set.tasks.length - 1}
                                                    onClick={() => {
                                                        const nextTask = set.tasks[selectedTaskIndex + 1];
                                                        if (nextTask) setSelectedTaskId(nextTask.id);
                                                    }}
                                                >
                                                    Следующее
                                                </button>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => setShowReview((v) => !v)}
                                            >
                                                {showReview ? "Скрыть обзор" : "Обзор ответов"}
                                            </button>

                                            <button
                                                type="button"
                                                disabled={busy || offlineMode || hasUnsavedAnswers}
                                                onClick={() => void finishAttempt()}
                                            >
                                                Завершить попытку
                                            </button>

                                            {hasUnsavedAnswers && attemptError && (
                                                <p role="status">
                                                    Не все ответы сохранены на сервере.
                                                    Дождитесь сохранения или повторите отправку.
                                                </p>
                                            )}
                                        </>
                                    ) : (
                                        <p>Задание не найдено. Выберите другое из списка.</p>
                                    )}

                                    {showReview && (
                                        <AttemptReview
                                            tasks={set.tasks}
                                            answers={answers}
                                            canClear={!submitted && !offlineMode}
                                            busy={busy || offlineMode}
                                            onClearAnswer={(taskId) => void clearAnswer(taskId)}
                                        />
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </>
            )}
        </main>
    );
}