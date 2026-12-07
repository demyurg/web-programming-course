import type { Answer, Result, Task } from "../model/domain";

type Props = {
  tasks: Task[];
  answers: Answer[];
  result: Result | null;
};

function answerText(task: Task, answer: Answer | undefined): string {
  if (!answer) return "";
  if (answer.kind === "single-choice" && task.kind === "single-choice") {
    const option = task.options.find((o) => o.id === answer.optionId);
    return option?.label ?? "";
  }
  if (answer.kind === "short-text") return answer.text.trim();
  return "";
}

export function AttemptReview({ tasks, answers, result }: Props) {
  return (
    <section className="review" aria-label="Обзор попытки">
      <h2>Обзор попытки</h2>
      <ul>
        {tasks.map((task) => {
          const answer = answers.find((a) => a.taskId === task.id);
          const value = answerText(task, answer);
          const item = result?.items.find((i) => i.taskId === task.id);

          let statusText = "";
          if (item) {
            if (item.status === "pending-review" || item.score === null) {
              statusText = "ожидает проверки";
            } else {
              statusText = `${item.status} · ${item.score}/${item.maxScore}`;
            }
          }

          return (
            <li key={task.id} className="review__item">
              <span className="review__id">{task.id}</span>
              <span>
                <span
                  className={
                    value ? "" : "review__value--empty"
                  }
                >
                  {value || "нет ответа"}
                </span>
                {statusText && (
                  <span className="muted"> · {statusText}</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {result && (
        <p>
          Статус: <strong>{result.status}</strong>
          {result.score === null
            ? " · балл: ожидание проверки"
            : ` · балл: ${result.score}/${result.maxScore}`}
        </p>
      )}
    </section>
  );
}