import { useEffect, useReducer, useState } from "react";
import {
    apiRequest,
    normalizeApiBaseUrl,
    parseApiAttempt,
    parseAttemptResult,
    parseAvailableSets,
} from "../api/trainerApi";
import { isAnswered, type Answer, type TrainingSet } from "../domain";
import {
    attemptReducer,
    initialAttempt,
} from "../state/attemptReducer";
import type {
    ApiAttempt,
    AttemptResult,
    AvailableSet,
    FailedAction,
} from "../types";

export type Screen = "questions" | "draft";
export type ApiConnection = { baseUrl: string; accessCode: string };
export type ApiState = "disconnected" | "loading" | "catalog" | "ready" | "error";

const connectionStorageKey = "trainer.api-connection";
const defaultConnection: ApiConnection = {
    baseUrl: "http://localhost:3001",
    accessCode: "",
};
const emptyTrainingSet: TrainingSet = { id: "", title: "", tasks: [] };

export function useTrainerSession() {
    const [attempt, dispatch] = useReducer(attemptReducer, initialAttempt);
    const [trainingSet, setTrainingSet] = useState<TrainingSet>(emptyTrainingSet);
    const [availableSets, setAvailableSets] = useState<AvailableSet[]>([]);
    const [selectedSetId, setSelectedSetId] = useState("");
    const [connection, setConnection] = useState<ApiConnection>(defaultConnection);
    const [apiState, setApiState] = useState<ApiState>("disconnected");
    const [apiError, setApiError] = useState<string | null>(null);
    const [failedAction, setFailedAction] = useState<FailedAction | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [screen, setScreen] = useState<Screen>("questions");
    const [storageWarning, setStorageWarning] = useState<string | null>(null);

    const { answers, confirmedAnswers, pendingChanges, currentIndex, status } = attempt;

    async function readResult(
        baseUrl: string,
        accessCode: string,
        serverAttempt: ApiAttempt,
        selectedSet: AvailableSet,
    ): Promise<AttemptResult | null> {
        if (serverAttempt.status !== "submitted") {
            return null;
        }
        const trainingSetForAttempt = {
            id: selectedSet.id,
            title: selectedSet.title,
            tasks: serverAttempt.tasks,
        };
        const result = parseAttemptResult(
            await apiRequest(
                baseUrl,
                accessCode,
                `/api/attempts/${encodeURIComponent(serverAttempt.id)}/result`,
            ),
            trainingSetForAttempt,
        );
        if (result.attemptId !== serverAttempt.id) {
            throw new Error("Сервер вернул результат для другой попытки.");
        }
        return result;
    }

    function clearActiveAttempt() {
        dispatch({ type: "reset" });
        setTrainingSet(emptyTrainingSet);
        setScreen("questions");
    }

    async function loadSession(target: ApiConnection = connection) {
        setIsBusy(true);
        setApiState("loading");
        setApiError(null);
        setFailedAction(null);
        clearActiveAttempt();
        setAvailableSets([]);
        setSelectedSetId("");

        try {
            const normalizedConnection = {
                baseUrl: normalizeApiBaseUrl(target.baseUrl),
                accessCode: target.accessCode.trim(),
            };
            setConnection(normalizedConnection);
            try {
                window.sessionStorage.setItem(
                    connectionStorageKey,
                    JSON.stringify(normalizedConnection),
                );
                setStorageWarning(null);
            } catch {
                setStorageWarning("Адрес и код не сохранены для восстановления после обновления страницы.");
            }

            const catalog = parseAvailableSets(
                await apiRequest(
                    normalizedConnection.baseUrl,
                    normalizedConnection.accessCode,
                    "/api/available-sets",
                ),
            );
            setAvailableSets(catalog.sets);
            setSelectedSetId(catalog.sets[0]?.id ?? "");

            if (catalog.currentAttemptId !== null) {
                const serverAttempt = parseApiAttempt(
                    await apiRequest(
                        normalizedConnection.baseUrl,
                        normalizedConnection.accessCode,
                        `/api/attempts/${encodeURIComponent(catalog.currentAttemptId)}`,
                    ),
                );
                if (serverAttempt.id !== catalog.currentAttemptId) {
                    throw new Error("Сервер вернул не ту попытку, на которую указывал каталог.");
                }
                const selectedSet = catalog.sets.find((set) => set.id === serverAttempt.setId);
                if (!selectedSet) {
                    throw new Error("Текущая попытка относится к модулю, недоступному в каталоге.");
                }
                if (serverAttempt.tasks.length !== selectedSet.taskCount) {
                    throw new Error("Состав заданий попытки не совпадает с числом заданий в каталоге.");
                }
                const result = await readResult(
                    normalizedConnection.baseUrl,
                    normalizedConnection.accessCode,
                    serverAttempt,
                    selectedSet,
                );
                setTrainingSet({
                    id: selectedSet.id,
                    title: selectedSet.title,
                    tasks: serverAttempt.tasks,
                });
                dispatch({
                    type: "sessionReady",
                    attempt: serverAttempt,
                    pendingChanges: {},
                    currentIndex: 0,
                    result,
                });
                setApiState("ready");
            } else {
                setApiState("catalog");
            }
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось подключиться к API.");
            setApiState("error");
        } finally {
            setIsBusy(false);
        }
    }

    useEffect(() => {
        let storedConnection: ApiConnection | null = null;
        try {
            const stored = window.sessionStorage.getItem(connectionStorageKey);
            if (stored !== null) {
                const parsed: unknown = JSON.parse(stored);
                if (
                    typeof parsed === "object" &&
                    parsed !== null &&
                    "baseUrl" in parsed &&
                    typeof parsed.baseUrl === "string" &&
                    "accessCode" in parsed &&
                    typeof parsed.accessCode === "string"
                ) {
                    storedConnection = {
                        baseUrl: parsed.baseUrl,
                        accessCode: parsed.accessCode,
                    };
                } else {
                    setStorageWarning("Сохранённые параметры подключения повреждены; введите их заново.");
                }
            }
        } catch {
            setStorageWarning("Не удалось прочитать параметры подключения; введите их заново.");
        }
        if (storedConnection) {
            setConnection(storedConnection);
            void loadSession(storedConnection);
        }
    }, []);

    async function startAttempt(setId: string) {
        const selectedSet = availableSets.find((set) => set.id === setId);
        if (!selectedSet || isBusy) {
            return;
        }
        setIsBusy(true);
        setApiError(null);
        setFailedAction(null);
        try {
            const serverAttempt = parseApiAttempt(
                await apiRequest(connection.baseUrl, connection.accessCode, "/api/attempts", {
                    method: "POST",
                    body: JSON.stringify({ setId }),
                }),
                setId,
            );
            if (serverAttempt.tasks.length !== selectedSet.taskCount) {
                throw new Error("Состав заданий попытки не совпадает с числом заданий в каталоге.");
            }
            const result = await readResult(
                connection.baseUrl,
                connection.accessCode,
                serverAttempt,
                selectedSet,
            );
            setTrainingSet({
                id: selectedSet.id,
                title: selectedSet.title,
                tasks: serverAttempt.tasks,
            });
            dispatch({
                type: "sessionReady",
                attempt: serverAttempt,
                pendingChanges: {},
                currentIndex: 0,
                result,
            });
            setApiState("ready");
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось начать попытку.");
            setFailedAction(null);
        } finally {
            setIsBusy(false);
        }
    }

    async function performServerChange(taskId: string, change: Answer | null): Promise<boolean> {
        if (!attempt.attemptId) {
            return false;
        }
        setIsBusy(true);
        setApiError(null);
        setFailedAction(null);
        try {
            const updatedAttempt = parseApiAttempt(
                await apiRequest(
                    connection.baseUrl,
                    connection.accessCode,
                    `/api/attempts/${encodeURIComponent(attempt.attemptId)}/answers/${encodeURIComponent(taskId)}`,
                    change === null
                        ? { method: "DELETE" }
                        : { method: "PUT", body: JSON.stringify(change) },
                ),
                trainingSet.id,
            );
            if (updatedAttempt.id !== attempt.attemptId || updatedAttempt.status !== "in-progress") {
                throw new Error("Сервер вернул некорректное состояние попытки после сохранения.");
            }
            dispatch({ type: "serverSynced", attempt: updatedAttempt, taskId });
            return true;
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось сохранить ответ.");
            setFailedAction({ type: "save", taskId, change });
            return false;
        } finally {
            setIsBusy(false);
        }
    }

    async function persistPendingChange(taskId: string): Promise<boolean> {
        const change = pendingChanges[taskId];
        if (change === undefined) {
            setApiError(null);
            setFailedAction(null);
            return true;
        }
        if (change !== null && !isAnswered(change)) {
            setApiError("Пустой ответ не отправлен. Введите текст или очистите ответ.");
            setFailedAction(null);
            return false;
        }
        return performServerChange(taskId, change);
    }

    async function submitAttempt() {
        if (!attempt.attemptId || isBusy) {
            return;
        }
        setIsBusy(true);
        setApiError(null);
        setFailedAction(null);
        let savingChange: { taskId: string; change: Answer | null } | null = null;
        try {
            for (const taskId of Object.keys(pendingChanges)) {
                const change = pendingChanges[taskId];
                if (change !== null && !isAnswered(change)) {
                    setApiError("Пустой ответ не отправлен. Введите текст или очистите ответ.");
                    return;
                }
                savingChange = { taskId, change };
                const updatedAttempt = parseApiAttempt(
                    await apiRequest(
                        connection.baseUrl,
                        connection.accessCode,
                        `/api/attempts/${encodeURIComponent(attempt.attemptId)}/answers/${encodeURIComponent(taskId)}`,
                        change === null
                            ? { method: "DELETE" }
                            : { method: "PUT", body: JSON.stringify(change) },
                    ),
                    trainingSet.id,
                );
                if (updatedAttempt.id !== attempt.attemptId || updatedAttempt.status !== "in-progress") {
                    throw new Error("Сервер вернул некорректное состояние попытки после сохранения.");
                }
                dispatch({ type: "serverSynced", attempt: updatedAttempt, taskId });
            }
            savingChange = null;
            const result = parseAttemptResult(
                await apiRequest(
                    connection.baseUrl,
                    connection.accessCode,
                    `/api/attempts/${encodeURIComponent(attempt.attemptId)}/submit`,
                    {
                        method: "POST",
                        body: JSON.stringify({}),
                    },
                ),
                trainingSet,
            );
            if (result.attemptId !== attempt.attemptId) {
                throw new Error("Сервер вернул результат для другой попытки.");
            }
            dispatch({ type: "submitted", result });
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось отправить попытку.");
            setFailedAction(
                savingChange
                    ? { type: "save", ...savingChange }
                    : { type: "submit" },
            );
        } finally {
            setIsBusy(false);
        }
    }

    async function retryFailedAction() {
        if (failedAction?.type === "save") {
            await performServerChange(failedAction.taskId, failedAction.change);
        } else if (failedAction?.type === "submit") {
            await submitAttempt();
        }
    }

    function clearAnswer(taskId: string) {
        const isConfirmed = confirmedAnswers.some((answer) => answer.taskId === taskId);
        dispatch({ type: "answerCleared", taskId });
        if (isConfirmed) {
            void performServerChange(taskId, null);
        }
    }

    function disconnect() {
        clearActiveAttempt();
        setAvailableSets([]);
        setSelectedSetId("");
        setApiError(null);
        setFailedAction(null);
        setApiState("disconnected");
    }

    function openDraftReview() {
        const unansweredTasks = trainingSet.tasks.filter(
            (task) => !isAnswered(answers.find((answer) => answer.taskId === task.id)),
        );
        const missingTasks = unansweredTasks.map((task) => {
            const index = trainingSet.tasks.indexOf(task);
            return `${index + 1} (${task.id})`;
        });
        const message =
            missingTasks.length > 0
                ? `Без ответа остались задания: ${missingTasks.join(", ")}. Перейти к проверке черновика?`
                : null;
        if (message === null || window.confirm(message)) {
            setScreen("draft");
        }
    }

    return {
        attempt,
        dispatch,
        trainingSet,
        availableSets,
        selectedSetId,
        setSelectedSetId,
        connection,
        setConnection,
        apiState,
        apiError,
        failedAction,
        isBusy,
        screen,
        setScreen,
        storageWarning,
        pendingCount: Object.keys(pendingChanges).length,
        persistPendingChange,
        startAttempt,
        submitAttempt,
        retryFailedAction,
        clearAnswer,
        openDraftReview,
        loadSession,
        disconnect,
    };
}
