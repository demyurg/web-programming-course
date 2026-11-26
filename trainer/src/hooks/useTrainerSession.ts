import { useEffect, useReducer, useState } from "react";
import {
    apiRequest,
    draftStorageKey,
    isRecord,
    parseApiAttempt,
    parseAttemptResult,
    parseTrainingSet,
    validateDraft,
} from "../api/trainerApi";
import { isAnswered, type Answer, type TrainingSet } from "../domain";
import {
    attemptReducer,
    initialAttempt,
    reconcilePendingChanges,
} from "../state/attemptReducer";
import type { ApiAttempt, AttemptResult, Draft, FailedAction } from "../types";

export type Screen = "questions" | "draft";

const emptyTrainingSet: TrainingSet = { id: "", title: "", tasks: [] };

export function useTrainerSession() {
    const [attempt, dispatch] = useReducer(attemptReducer, initialAttempt);
    const [trainingSet, setTrainingSet] = useState<TrainingSet>(emptyTrainingSet);
    const [apiState, setApiState] = useState<"loading" | "ready" | "error">("loading");
    const [apiError, setApiError] = useState<string | null>(null);
    const [failedAction, setFailedAction] = useState<FailedAction | null>(null);
    const [isBusy, setIsBusy] = useState(false);
    const [screen, setScreen] = useState<Screen>("questions");
    const [draftIssue, setDraftIssue] = useState<string | null>(null);
    const [storageWarning, setStorageWarning] = useState<string | null>(null);

    const { answers, confirmedAnswers, pendingChanges, currentIndex, status } = attempt;

    async function loadSession() {
        setIsBusy(true);
        setApiState("loading");
        setApiError(null);
        setFailedAction(null);
        try {
            const setsResponse = await apiRequest("/api/sets");
            if (
                !Array.isArray(setsResponse) ||
                setsResponse.length === 0 ||
                !isRecord(setsResponse[0]) ||
                typeof setsResponse[0].id !== "string"
            ) {
                throw new Error("Сервер не предоставил доступных наборов заданий.");
            }
            const selectedSet = parseTrainingSet(
                await apiRequest(`/api/sets/${encodeURIComponent(setsResponse[0].id)}`),
            );
            setTrainingSet(selectedSet);

            let draft: Draft | null = null;
            let stored: string | null = null;
            try {
                stored = window.localStorage.getItem(draftStorageKey);
            } catch {
                setStorageWarning("Хранилище недоступно. Ввод сохранится только в этой вкладке.");
            }
            if (stored !== null) {
                let parsed: unknown;
                try {
                    parsed = JSON.parse(stored);
                } catch {
                    setDraftIssue("Черновик повреждён: не удалось прочитать JSON.");
                }
                if (parsed !== undefined) {
                    const validation = validateDraft(parsed, selectedSet);
                    if (validation.valid) {
                        draft = validation.draft;
                    } else {
                        setDraftIssue(validation.message);
                    }
                }
            }

            let serverAttempt: ApiAttempt;
            if (draft?.attemptId) {
                serverAttempt = parseApiAttempt(
                    await apiRequest(`/api/attempts/${encodeURIComponent(draft.attemptId)}`),
                    selectedSet,
                );
            } else {
                serverAttempt = parseApiAttempt(
                    await apiRequest("/api/attempts", {
                        method: "POST",
                        body: JSON.stringify({ setId: selectedSet.id }),
                    }),
                    selectedSet,
                );
            }

            const localChanges =
                draft?.pendingChanges ??
                (draft && !draft.attemptId
                    ? Object.fromEntries(draft.answers.map((answer) => [answer.taskId, answer]))
                    : {});
            const reconciledChanges = reconcilePendingChanges(serverAttempt.answers, localChanges);
            let result: AttemptResult | null = null;
            if (serverAttempt.status === "submitted") {
                result = parseAttemptResult(
                    await apiRequest(`/api/attempts/${encodeURIComponent(serverAttempt.id)}/result`),
                    selectedSet,
                );
            }

            dispatch({
                type: "sessionReady",
                attempt: serverAttempt,
                pendingChanges: serverAttempt.status === "submitted" ? {} : reconciledChanges,
                currentIndex: Math.max(
                    0,
                    selectedSet.tasks.findIndex((task) => task.id === draft?.taskId),
                ),
                result,
            });
            setApiState("ready");
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось загрузить данные API.");
            setApiState("error");
        } finally {
            setIsBusy(false);
        }
    }

    useEffect(() => {
        void loadSession();
    }, []);

    useEffect(() => {
        if (apiState !== "ready" || draftIssue !== null || !attempt.attemptId) {
            return;
        }
        const draft: Draft = {
            version: 1,
            setId: trainingSet.id,
            taskId: trainingSet.tasks[currentIndex]?.id ?? "",
            answers,
            status,
            attemptId: attempt.attemptId,
            pendingChanges,
        };
        try {
            window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
            setStorageWarning(null);
        } catch {
            setStorageWarning("Черновик не сохранён: хранилище недоступно. Ввод продолжается.");
        }
    }, [answers, apiState, attempt.attemptId, currentIndex, draftIssue, pendingChanges, status, trainingSet]);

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
                    `/api/attempts/${encodeURIComponent(attempt.attemptId)}/answers/${encodeURIComponent(taskId)}`,
                    change === null
                        ? { method: "DELETE" }
                        : { method: "PUT", body: JSON.stringify(change) },
                ),
                trainingSet,
            );
            dispatch({ type: "serverSynced", attempt: updatedAttempt, taskId });
            return true;
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось сохранить ответ.");
            setFailedAction({ type: "save", taskId });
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
        let savingTaskId: string | null = null;
        try {
            for (const taskId of Object.keys(pendingChanges)) {
                const change = pendingChanges[taskId];
                if (change !== null && !isAnswered(change)) {
                    setApiError("Пустой ответ не отправлен. Введите текст или очистите ответ.");
                    return;
                }
                savingTaskId = taskId;
                const updatedAttempt = parseApiAttempt(
                    await apiRequest(
                        `/api/attempts/${encodeURIComponent(attempt.attemptId)}/answers/${encodeURIComponent(taskId)}`,
                        change === null
                            ? { method: "DELETE" }
                            : { method: "PUT", body: JSON.stringify(change) },
                    ),
                    trainingSet,
                );
                dispatch({ type: "serverSynced", attempt: updatedAttempt, taskId });
            }
            savingTaskId = null;
            const result = parseAttemptResult(
                await apiRequest(`/api/attempts/${encodeURIComponent(attempt.attemptId)}/submit`, {
                    method: "POST",
                    body: JSON.stringify({}),
                }),
                trainingSet,
            );
            dispatch({ type: "submitted", result });
        } catch (error) {
            setApiError(error instanceof Error ? error.message : "Не удалось отправить попытку.");
            setFailedAction(savingTaskId ? { type: "save", taskId: savingTaskId } : { type: "submit" });
        } finally {
            setIsBusy(false);
        }
    }

    async function retryFailedAction() {
        if (failedAction?.type === "save") {
            await persistPendingChange(failedAction.taskId);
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

    async function resetAttempt() {
        dispatch({ type: "reset" });
        setScreen("questions");
        setDraftIssue(null);
        try {
            window.localStorage.removeItem(draftStorageKey);
            setStorageWarning(null);
        } catch {
            setStorageWarning("Память сброшена; хранилище сейчас недоступно.");
        }
        await loadSession();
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
        apiState,
        apiError,
        failedAction,
        isBusy,
        screen,
        setScreen,
        draftIssue,
        storageWarning,
        pendingCount: Object.keys(pendingChanges).length,
        persistPendingChange,
        submitAttempt,
        retryFailedAction,
        clearAnswer,
        resetAttempt,
        openDraftReview,
        loadSession,
    };
}
