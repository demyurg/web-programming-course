import { describe, expect, it } from "vitest";
import { attemptReducer, initialAttempt } from "../state/attemptReducer";

describe("attemptReducer", () => {
    it("не изменяет ответы завершённой попытки", () => {
        const submittedAttempt = {
            ...initialAttempt,
            status: "submitted" as const,
            answers: [{ taskId: "task-1", kind: "single-choice" as const, optionId: "a" }],
            confirmedAnswers: [
                { taskId: "task-1", kind: "single-choice" as const, optionId: "a" },
            ],
        };

        const next = attemptReducer(submittedAttempt, {
            type: "answerChanged",
            answer: { taskId: "task-1", kind: "single-choice", optionId: "b" },
        });

        expect(next).toBe(submittedAttempt);
        expect(next.answers[0]).toEqual({
            taskId: "task-1",
            kind: "single-choice",
            optionId: "a",
        });
    });
});
