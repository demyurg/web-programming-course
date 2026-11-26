import type { TrainingSet } from "../domain";
import type { AttemptResult } from "../types";

type Props = {
    trainingSet: TrainingSet;
    result: AttemptResult | null;
    isBusy: boolean;
    onRestart: () => void;
};

export function SubmittedOverview({ trainingSet, result, isBusy, onRestart }: Props) {
    return (
        <section className="submitted-view" aria-labelledby="submitted-title">
            <p className="eyebrow">Результат сервера</p>
            <h2 id="submitted-title">
                {result?.status === "pending-review" ? "Ожидает проверки" : "Попытка отправлена"}
            </h2>
            <p>Статус попытки: submitted. Статус результата: {result?.status ?? "недоступен"}.</p>
            <p>
                {result && result.score === null
                    ? `Оценка ожидает проверки. Максимум: ${result.maxScore}.`
                    : result
                      ? `Результат: ${result.score} из ${result.maxScore}.`
                      : "Результат загружается."}
            </p>
            <ol className="review-list">
                {trainingSet.tasks.map((task, index) => {
                    const item = result?.items.find((resultItem) => resultItem.taskId === task.id);
                    return (
                        <li className="review-item" key={task.id}>
                            <span className="review-topic">Задание {index + 1} · {task.topic}</span>
                            <h3>{task.prompt}</h3>
                            <p>
                                {item?.score === null
                                    ? "Ожидает проверки"
                                    : item
                                      ? `${item.score} из ${item.maxScore}`
                                      : "Результат недоступен"}
                            </p>
                            {item && <p>{item.feedback}</p>}
                        </li>
                    );
                })}
            </ol>
            <button className="primary-button" disabled={isBusy} onClick={onRestart} type="button">
                Начать новую попытку
            </button>
        </section>
    );
}
