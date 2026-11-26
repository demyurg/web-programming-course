import { isAnswered, type Answer, type Task, type TrainingSet } from "../domain";

type Props = {
    trainingSet: TrainingSet;
    answers: Answer[];
    pendingCount: number;
    isBusy: boolean;
    onClearAnswer: (taskId: string) => void;
    onEdit: (index: number) => void;
    onReturn: () => void;
    onSubmit: () => void;
};

function getAnswerText(task: Task, answer: Answer | undefined): string {
    if (task.kind === "single-choice" && answer?.kind === "single-choice") {
        return task.options.find((option) => option.id === answer.optionId)?.label ?? "Не заполнено";
    }
    if (task.kind === "short-text" && answer?.kind === "short-text" && isAnswered(answer)) {
        return answer.text;
    }
    return "Не заполнено";
}

export function DraftReview({
    trainingSet,
    answers,
    pendingCount,
    isBusy,
    onClearAnswer,
    onEdit,
    onReturn,
    onSubmit,
}: Props) {
    return (
        <section className="submitted-view draft-review-view" aria-labelledby="draft-title">
            <p className="eyebrow">Черновик попытки</p>
            <h2 id="draft-title">Проверьте ответы перед завершением</h2>
            <p>Перед отправкой неподтверждённые изменения будут сохранены на сервере.</p>
            <ol className="review-list">
                {trainingSet.tasks.map((task, index) => {
                    const answer = answers.find((item) => item.taskId === task.id);
                    return (
                        <li className="review-item" key={task.id}>
                            <span className="review-topic">Задание {index + 1} · {task.topic}</span>
                            <h3>{task.prompt}</h3>
                            <p className={answer === undefined ? "is-unanswered" : ""}>
                                {getAnswerText(task, answer)}
                            </p>
                            <div className="review-item-actions">
                                <button
                                    className="secondary-button"
                                    disabled={isBusy}
                                    onClick={() => onEdit(index)}
                                    type="button"
                                >
                                    Изменить ответ
                                </button>
                                <button
                                    className="secondary-button"
                                    disabled={isBusy || answer === undefined}
                                    onClick={() => onClearAnswer(task.id)}
                                    type="button"
                                    aria-label={`Очистить ответ на задание ${index + 1}`}
                                >
                                    Очистить ответ
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ol>
            <div className="draft-review-actions">
                <button className="secondary-button" disabled={isBusy} onClick={onReturn} type="button">
                    Вернуться к заданиям
                </button>
                <button className="primary-button" disabled={isBusy} onClick={onSubmit} type="button">
                    {isBusy
                        ? "Отправка..."
                        : pendingCount > 0
                          ? "Сохранить ответы и отправить"
                          : "Отправить попытку"}
                </button>
            </div>
        </section>
    );
}
