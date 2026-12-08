import type { Answer, Task } from "../model/domain";
import { isAnswerFilled } from "../model/attemptRules";

type Props = {
  tasks: Task[];
  answers: Answer[];
  loading: boolean;
  onClear: (taskId: string) => void;
  onBack: () => void;
  onSubmit: () => void;
};

export function AttemptReview({ tasks, answers, loading, onClear, onBack, onSubmit }: Props) {
  return (
    <>
      <section className="card">
        {tasks.map((task) => {
          const answer = answers.find((a) => a.taskId === task.id);
          const filled = isAnswerFilled(answer);
          return (
            <div key={task.id} className="review-item">
              <h3>{filled ? "✅" : "⚠️"} {task.topic}</h3>
              <p>{task.prompt}</p>
              <div className={`review-answer ${!filled ? "is-empty" : ""}`}>
                <strong>Ваш ответ: </strong>
                {answer
                  ? answer.kind === "single-choice"
                    ? task.kind === "single-choice"
                      ? task.options.find((o) => o.id === answer.optionId)?.label ?? "(не отвечено)"
                      : "(не отвечено)"
                    : answer.text || "(пусто)"
                  : "(не отвечено)"}
              </div>
              <button
                className="btn btn-danger"
                onClick={() => onClear(task.id)}
                disabled={loading}
              >
                Очистить ответ
              </button>
            </div>
          );
        })}
      </section>
      <div className="btn-row">
        <button className="btn" onClick={onBack}>
          ← Вернуться к заданиям
        </button>
        <span className="spacer" />
        <button className="btn btn-success" onClick={onSubmit} disabled={loading}>
          {loading ? <><span className="loading" /> Отправка…</> : "Подтвердить и завершить"}
        </button>
      </div>
    </>
  );
}