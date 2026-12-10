import type { Answer, Task } from "../domain";

type Props = {
    task: Task;
    answer: Answer | undefined;
    isPending: boolean;
    isConfirmed: boolean;
    isBusy: boolean;
    onAnswerChange: (answer: Answer) => void;
    onSaveAnswer: () => void;
    onClearAnswer: () => void;
};

export function TaskForm({
    task,
    answer,
    isPending,
    isConfirmed,
    isBusy,
    onAnswerChange,
    onSaveAnswer,
    onClearAnswer,
}: Props) {
    return (
        <article className="task-card">
            <div className="task-card-meta">
                <span className="eyebrow">{task.topic}</span>
                <span className="kind-label">
                    {task.kind === "single-choice" ? "Выбор ответа" : "Короткий ответ"}
                </span>
            </div>
            <h2>{task.prompt}</h2>
            {task.code !== undefined && (
                <pre className="code-sample"><code>{task.code}</code></pre>
            )}
            {task.kind === "single-choice" ? (
                <fieldset className="answer-fieldset">
                    <legend>Выберите один вариант</legend>
                    <div className="options-list">
                        {task.options.map((option) => (
                            <label className="option" key={option.id}>
                                <input
                                    checked={answer?.kind === "single-choice" && answer.optionId === option.id}
                                    name={`answer-${task.id}`}
                                    disabled={isBusy}
                                    onChange={() =>
                                        onAnswerChange({
                                            taskId: task.id,
                                            kind: "single-choice",
                                            optionId: option.id,
                                        })
                                    }
                                    type="radio"
                                />
                                <span>{option.label}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            ) : (
                <label className="text-answer-label" htmlFor={`answer-${task.id}`}>
                    Ваш ответ
                    <textarea
                        id={`answer-${task.id}`}
                        disabled={isBusy}
                        onChange={(event) =>
                            onAnswerChange({
                                taskId: task.id,
                                kind: "short-text",
                                text: event.currentTarget.value,
                            })
                        }
                        placeholder="Введите короткий ответ"
                        rows={5}
                        value={answer?.kind === "short-text" ? answer.text : ""}
                    />
                </label>
            )}
            <button
                className="secondary-button clear-answer-button"
                disabled={isBusy || answer === undefined}
                onClick={onClearAnswer}
                type="button"
            >
                Очистить ответ
            </button>
            <div className="answer-save-row">
                <button
                    className="primary-button"
                    disabled={isBusy || !isPending}
                    onClick={onSaveAnswer}
                    type="button"
                >
                    {isBusy ? "Сохранение..." : "Сохранить на сервере"}
                </button>
                <span role="status">
                    {isPending
                        ? "Есть локальные изменения, не подтверждённые сервером."
                        : isConfirmed
                          ? "Ответ подтверждён сервером."
                          : "Ответ пока не сохранён."}
                </span>
            </div>
        </article>
    );
}
