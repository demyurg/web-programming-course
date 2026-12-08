import { describe, expect, it } from "vitest"
import { attemptReducer, initialAttemptState } from "./attempt"
import type { Answer } from "./domain"

describe("attemptReducer", () => {
    it("заменяет ответ с тем же taskId без дублирования", () => {
        const firstAnswer: Answer = {
            taskId: "task-1",
            kind: "single-choice",
            optionId: "a"
        }

        const replacementAnswer: Answer = {
            taskId: "task-1",
            kind: "single-choice",
            optionId: "b"
        }

        const stateWithAnswer = attemptReducer(
            initialAttemptState,
            {
                type: "answerChanged",
                answer: firstAnswer
            }
        )

        const nextState = attemptReducer(
            stateWithAnswer,
            {
                type: "answerChanged",
                answer: replacementAnswer
            }
        )

        expect(nextState.answers).toEqual([replacementAnswer])
        expect(stateWithAnswer.answers).toEqual([firstAnswer])
    })
})