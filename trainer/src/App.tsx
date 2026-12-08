import { useState, useReducer, useEffect } from "react";
import { getAttempt, getResult, createAttempt, getSet, saveAnswer as saveAnswerRequest, clearAnswer as clearAnswerRequest, submitAttempt } from "./trainerApi";
import { attemptReducer, initialAttemptState } from "./attempt";
import { isAnswerFilled, calcProgress } from "./domain";
import type { Answer, Attempt, TrainingSet, AttemptResult } from "./domain";
import { TaskList } from "./TaskList";
import { TaskCard } from "./TaskCard";
import { Review } from "./Review";

const ATTEMPT_STORAGE_KEY = "trainer.attemptId"


type AnswerSaveState =
    | { status: "idle" }
    | { status: "saving"; taskId: string }
    | { status: "saved"; taskId: string }
    | { status: "error"; taskId: string; message: string }

export default function App() {
    const [attempt, dispatch] = useReducer(attemptReducer, initialAttemptState)
    const { answers, status } = attempt
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isReviewOpen, setIsReviewOpen] = useState(false)
    const [serverAttempt, setServerAttempt] = useState<Attempt | null>(null)
    const [trainingSet, setTrainingSet] = useState<TrainingSet | null>(null)
    const [startError, setStartError] = useState<string | null>(null)
    const [answerSaveState, setAnswerSaveState] = useState<AnswerSaveState>({ status: "idle" })
    const [isClearing, setIsClearing] = useState(false)
    const [clearError, setClearError] = useState("")
    const [result, setResult] = useState<AttemptResult | null>(null)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [submitError, setSubmitError] = useState("")
    const [restoreNotice, setRestoreNotice] = useState("")

    useEffect(() => {
        let cancelled = false

        async function startAttempt() {
            try {
                const loadedSet = await getSet("web-basics")
                const savedAttemptId = localStorage.getItem(
                    ATTEMPT_STORAGE_KEY
                )

                let activeAttempt: Attempt

                if (savedAttemptId === null) {
                    activeAttempt = await createAttempt(loadedSet.id)

                    localStorage.setItem(
                        ATTEMPT_STORAGE_KEY,
                        activeAttempt.id
                    )
                } else {
                    try {
                        activeAttempt = await getAttempt(savedAttemptId)
                    } catch {
                        throw new Error(
                            "Не удалось восстановить сохранённую попытку. Повторите запрос или начните новую попытку."
                        )
                    }
                }

                let restoredResult: AttemptResult | null = null

                if (activeAttempt.status === "submitted") {
                    restoredResult = await getResult(activeAttempt.id)
                }

                if (!cancelled) {
                    setRestoreNotice(
                        savedAttemptId === null
                            ? "Сохранённой попытки не было. Создана новая."
                            : ""
                    )
                    setTrainingSet(loadedSet)
                    setServerAttempt(activeAttempt)

                    for (const answer of activeAttempt.answers) {
                        dispatch({ type: "answerChanged", answer })
                    }

                    if (restoredResult !== null) {
                        setResult(restoredResult)
                        dispatch({ type: "submitted" })
                    }
                }
            } catch (error) {
                if (!cancelled) {
                    setStartError(
                        error instanceof Error
                            ? error.message
                            : "Не удалось загрузить модуль"
                    )
                }
            }
        }

        void startAttempt()

        return () => {
            cancelled = true
        }
    }, [])

    if (startError !== null) {
        return (
            <main>
                <h1>Ошибка загрузки</h1>
                <p>{startError}</p>

                <button onClick={() => window.location.reload()}>
                    Повторить
                </button>

                <button
                    onClick={() => {
                        localStorage.removeItem(ATTEMPT_STORAGE_KEY)
                        window.location.reload()
                    }}
                >
                    Начать новую попытку
                </button>
            </main>
        )
    }

    if (trainingSet === null) {
        return (
            <main>
                <p>Загрузка модуля...</p>
            </main>
        )
    }

    const currentSet = trainingSet
    const currentTask = currentSet.tasks[currentIndex]
    const lastIndex = currentSet.tasks.length - 1

    const currentAnswer = answers.find((answer) => answer.taskId === currentTask.id)
    const progress = calcProgress(currentSet, answers)

    const unfilledTasks = currentSet.tasks.filter((task) => {
        const answer = answers.find((answer) => answer.taskId === task.id)
        return answer === undefined || !isAnswerFilled(answer)
    })

    function goPrev() {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1)
        }
    }

    function goNext() {
        if (currentIndex < lastIndex) {
            setCurrentIndex(currentIndex + 1)
        }
    }

    function selectTask(id: string) {
        const indexTask = currentSet.tasks.findIndex((task) => task.id === id)
        if (indexTask !== -1) {
            setCurrentIndex(indexTask)
        }
    }

    function saveAnswer(newAnswer: Answer) {
        dispatch({ type: "answerChanged", answer: newAnswer })
        setAnswerSaveState({ status: "idle" })
    }

    async function saveCurrentAnswer() {
        if (serverAttempt === null || currentAnswer === undefined) return
        if (answerSaveState.status === "saving") return
        if (!isAnswerFilled(currentAnswer)) return

        const taskId = currentTask.id
        const answerToSave = currentAnswer

        setAnswerSaveState({ status: "saving", taskId })

        try {
            const confirmedAttempt = await saveAnswerRequest(
                serverAttempt.id,
                answerToSave
            )

            setServerAttempt(confirmedAttempt)
            setAnswerSaveState({ status: "saved", taskId })
        } catch (error) {
            setAnswerSaveState({
                status: "error",
                taskId,
                message: error instanceof Error
                    ? error.message
                    : "Не удалось сохранить ответ"
            })
        }
    }

    async function clearAnswers(taskId: string) {
        if (serverAttempt === null || isClearing) return

        setIsClearing(true)
        setClearError("")

        try {
            const confirmedAttempt = await clearAnswerRequest(
                serverAttempt.id,
                taskId
            )

            setServerAttempt(confirmedAttempt)
            dispatch({ type: "answerCleared", taskId })
            setAnswerSaveState({ status: "idle" })
        } catch (error) {
            setClearError(
                `Ошибка очистки: ${error instanceof Error ? error.message : "Неизвестная ошибка"
                }. Нажмите кнопку ещё раз.`
            )
        } finally {
            setIsClearing(false)
        }
    }

    async function finishAttempt() {
        if (serverAttempt === null || isSubmitting) return

        if (unfilledTasks.length > 0) {
            const numbers = unfilledTasks
                .map((task) => currentSet.tasks.indexOf(task) + 1)
                .join(", ")

            const ok = window.confirm(
                `Не заполнены задания: ${numbers}. Всё равно завершить?`
            )

            if (!ok) return
        }

        setIsSubmitting(true)
        setSubmitError("")

        try {
            const serverResult = await submitAttempt(serverAttempt.id)

            setResult(serverResult)
            dispatch({ type: "submitted" })
        } catch (error) {
            setSubmitError(
                `Ошибка завершения: ${error instanceof Error ? error.message : "Неизвестная ошибка"
                }. Нажмите кнопку ещё раз.`
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    async function startNewAttempt() {
        if (isSubmitting) return

        setIsSubmitting(true)
        setSubmitError("")

        try {
            const createdAttempt = await createAttempt(currentSet.id)
            localStorage.setItem(ATTEMPT_STORAGE_KEY, createdAttempt.id)

            setServerAttempt(createdAttempt)
            setResult(null)
            dispatch({ type: "reset" })
            setCurrentIndex(0)
            setIsReviewOpen(false)
            setAnswerSaveState({ status: "idle" })
            setClearError("")
        } catch (error) {
            setSubmitError(
                `Ошибка создания попытки: ${error instanceof Error ? error.message : "Неизвестная ошибка"
                }. Нажмите кнопку ещё раз.`
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    if (status === "submitted") {
        return (
            <main>
                <h1>{currentSet.title}</h1>

                {result === null ? (
                    <p>Результат пока не загружен</p>
                ) : (
                    <section>
                        <h2>Результат попытки</h2>
                        <p>Статус: {result.status}</p>
                        <p>
                            Общий результат:{" "}
                            {result.score === null
                                ? "Ожидает проверки"
                                : `${result.score} из ${result.maxScore}`}
                        </p>

                        <ol>
                            {result.items.map((item) => {
                                const task = currentSet.tasks.find(
                                    (task) => task.id === item.taskId
                                )

                                return (
                                    <li key={item.taskId}>
                                        <p>{task?.prompt ?? item.taskId}</p>
                                        <p>Статус: {item.status}</p>
                                        <p>
                                            Баллы:{" "}
                                            {item.score === null
                                                ? "Ожидает проверки"
                                                : `${item.score} из ${item.maxScore}`}
                                        </p>
                                        <p>{item.feedback}</p>
                                    </li>
                                )
                            })}
                        </ol>
                    </section>
                )}

                <button
                    onClick={startNewAttempt}
                    disabled={isSubmitting}
                >
                    {isSubmitting ? "Создание..." : "Новая попытка"}
                </button>

                {submitError !== "" && <p>{submitError}</p>}
            </main>
        )
    }

    if (isReviewOpen) {
        return (
            <main>
                <h1>{currentSet.title}</h1>
                <Review
                    tasks={currentSet.tasks}
                    answers={answers}
                    onBack={() => setIsReviewOpen(false)}
                    onClear={clearAnswers}
                    isClearing={isClearing}
                />
                {clearError !== "" && <p>{clearError}</p>}
            </main>
        )
    }

    return (
        <main>
            <h1>{currentSet.title} - {currentSet.tasks.length} заданий</h1>
            {restoreNotice !== "" && <p>{restoreNotice}</p>}
            <TaskList tasks={currentSet.tasks} onSelect={selectTask} />
            <TaskCard task={currentTask}
                answer={currentAnswer}
                onAnswer={saveAnswer}
                onClear={clearAnswers}
                isClearing={isClearing}
            />
            <button
                onClick={saveCurrentAnswer}
                disabled={
                    serverAttempt === null ||
                    currentAnswer === undefined ||
                    answerSaveState.status === "saving" ||
                    !isAnswerFilled(currentAnswer) ||
                    isClearing
                }
            >
                {answerSaveState.status === "saving"
                    ? "Сохранение..."
                    : answerSaveState.status === "error"
                        ? "Повторить сохранение"
                        : "Сохранить ответ"}
            </button>

            {answerSaveState.status === "saved" &&
                answerSaveState.taskId === currentTask.id && (
                    <p>Ответ сохранён на сервере</p>
                )}
            {clearError !== "" && <p>{clearError}</p>}

            {answerSaveState.status === "error" &&
                answerSaveState.taskId === currentTask.id && (
                    <p>Ошибка сохранения: {answerSaveState.message}</p>
                )}
            {startError !== null ? (
                <p>Ошибка создания попытки: {startError}</p>
            ) : serverAttempt === null ? (
                <p>Создание попытки на сервере...</p>
            ) : (
                <p>Серверная попытка: {serverAttempt.id}</p>
            )}

            <section>
                <p>Заполнено: {progress.filled} из {progress.total}</p>
                {unfilledTasks.length > 0 ? (
                    <>
                        <p>Не заполнены:</p>
                        <ul>
                            {unfilledTasks.map((task) => (
                                <li key={task.id}>
                                    Задание {trainingSet.tasks.indexOf(task) + 1}: {task.prompt}
                                </li>
                            ))}
                        </ul>
                    </>
                ) : (
                    <p>Все задания заполнены</p>
                )}
            </section>

            <nav>
                <button onClick={goPrev} disabled={currentIndex === 0}>Назад</button>
                <span>Задание {currentIndex + 1} из {currentSet.tasks.length}</span>
                <button onClick={goNext} disabled={currentIndex === lastIndex}>Вперёд</button>
            </nav>
            <button onClick={() => setIsReviewOpen(true)}>
                Обзор ответов
            </button>
            <button
                onClick={finishAttempt}
                disabled={
                    serverAttempt === null ||
                    isSubmitting ||
                    isClearing ||
                    answerSaveState.status === "saving"
                }
            >
                {isSubmitting ? "Завершение..." : "Завершить попытку"}
            </button>

            {submitError !== "" && <p>{submitError}</p>}
        </main>
    )
}