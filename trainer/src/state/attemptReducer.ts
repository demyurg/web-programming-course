import type { Answer } from "../domain";
import type { AttemptEvent, AttemptState } from "../types";

export const initialAttempt: AttemptState = {
    answers: [],
    confirmedAnswers: [],
    pendingChanges: {},
    attemptId: null,
    result: null,
    currentIndex: 0,
    status: "in-progress",
};

export function mergeAnswers(
    confirmedAnswers: Answer[],
    pendingChanges: Record<string, Answer | null>,
): Answer[] {
    const answers = new Map(confirmedAnswers.map((answer) => [answer.taskId, answer]));
    for (const [taskId, answer] of Object.entries(pendingChanges)) {
        if (answer === null) {
            answers.delete(taskId);
        } else {
            answers.set(taskId, answer);
        }
    }
    return [...answers.values()];
}

export function answerEquals(left: Answer | undefined, right: Answer | undefined): boolean {
    if (!left || !right || left.kind !== right.kind || left.taskId !== right.taskId) {
        return left === right;
    }
    return left.kind === "single-choice"
        ? right.kind === "single-choice" && left.optionId === right.optionId
        : right.kind === "short-text" && left.text === right.text;
}

export function reconcilePendingChanges(
    confirmedAnswers: Answer[],
    pendingChanges: Record<string, Answer | null>,
): Record<string, Answer | null> {
    return Object.fromEntries(
        Object.entries(pendingChanges).filter(([taskId, change]) => {
            const confirmed = confirmedAnswers.find((answer) => answer.taskId === taskId);
            return change === null ? confirmed !== undefined : !answerEquals(change, confirmed);
        }),
    );
}

export function attemptReducer(state: AttemptState, event: AttemptEvent): AttemptState {
    if (event.type === "reset") {
        return initialAttempt;
    }

    if (event.type === "sessionReady") {
        return {
            ...initialAttempt,
            answers: mergeAnswers(event.attempt.answers, event.pendingChanges),
            confirmedAnswers: event.attempt.answers,
            pendingChanges: event.pendingChanges,
            attemptId: event.attempt.id,
            currentIndex: event.currentIndex,
            status: event.attempt.status,
            result: event.result,
        };
    }

    if (state.status === "submitted") {
        return state;
    }

    switch (event.type) {
        case "answerChanged": {
            const confirmed = state.confirmedAnswers.find(
                (answer) => answer.taskId === event.answer.taskId,
            );
            const pendingChanges = { ...state.pendingChanges };
            if (answerEquals(confirmed, event.answer)) {
                delete pendingChanges[event.answer.taskId];
            } else {
                pendingChanges[event.answer.taskId] = event.answer;
            }
            return {
                ...state,
                answers: [
                    ...state.answers.filter((answer) => answer.taskId !== event.answer.taskId),
                    event.answer,
                ],
                pendingChanges,
            };
        }
        case "answerCleared": {
            const pendingChanges = { ...state.pendingChanges };
            if (state.confirmedAnswers.some((answer) => answer.taskId === event.taskId)) {
                pendingChanges[event.taskId] = null;
            } else {
                delete pendingChanges[event.taskId];
            }
            return {
                ...state,
                answers: state.answers.filter((answer) => answer.taskId !== event.taskId),
                pendingChanges,
            };
        }
        case "serverSynced": {
            const pendingChanges = { ...state.pendingChanges };
            delete pendingChanges[event.taskId];
            return {
                ...state,
                answers: mergeAnswers(event.attempt.answers, pendingChanges),
                confirmedAnswers: event.attempt.answers,
                pendingChanges,
            };
        }
        case "moved":
            return {
                ...state,
                currentIndex: Math.max(0, Math.min(event.index, event.maxIndex)),
            };
        case "submitted":
            return { ...state, status: "submitted", result: event.result };
    }
}
