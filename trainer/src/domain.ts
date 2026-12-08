export type SingleChoiceTask = {
    id: string,
    kind: "single-choice",
    topic: string,
    prompt: string,
    code?: string,
    options: Option[]
};

export type Option = {
    id: string,
    label: string
};

export type ShortTextTask = {
    id: string,
    kind: "short-text",
    topic: string,
    prompt: string,
    code?: string
};

export type Task = SingleChoiceTask | ShortTextTask;

export type TrainingSet = {
    id: string,
    title: string,
    tasks: Task[]
};

export type ChoiceAnswer = {
    kind: "single-choice",
    taskId: string,
    optionId: string
};

export type TextAnswer = {
    kind: "short-text",
    taskId: string,
    text: string
};

export type Answer = ChoiceAnswer | TextAnswer;

export type Attempt = {
    id: string
    setId: string
    tasks: Task[]
    status: "in-progress" | "submitted"
    answers: Answer[]
}

export type ResultItem = {
    taskId: string
    status: "correct" | "incorrect" | "unanswered" | "pending-review"
    score: number | null
    maxScore: number
    feedback: string
}

export type AttemptResult = {
    attemptId: string
    status: "graded" | "pending-review"
    score: number | null
    maxScore: number
    items: ResultItem[]
}

export type SetSummary = {
    id: string
    title: string
    taskCount: number
}

export type AvailableSets = {
    sets: SetSummary[]
    currentAttemptId: string | null
}


export function findTask(set: TrainingSet, id: string): Task | undefined {
    return set.tasks.find(task => task.id === id);
}

export function filterByTopic(set: TrainingSet, topic: string): Task[] | undefined {
    return set.tasks.filter(task => task.topic === topic);
}

export function isAnswerFilled(answer: Answer): boolean {
    if (answer.kind === "short-text") {
        return answer.text.trim() !== ""
    }
    return true
}

export function calcProgress(set: TrainingSet, answer: Answer[]): { filled: number, total: number } {
    const total = set.tasks.length;

    const filled = answer.filter(answer =>
        findTask(set, answer.taskId) !== undefined && isAnswerFilled(answer)
    ).length;

    return { filled, total };
}

