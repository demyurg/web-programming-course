import type { Task } from "../domain";
import type { AttemptResult, ResultItem as ResultItemData, ResultItemStatus } from "../api/types";

const STATUS_LABEL: Record<ResultItemStatus, string> = {
  correct: "Верно",
  incorrect: "Неверно",
  "pending-review": "Ожидает проверки",
  unanswered: "Ответа нет",
};

// null — это не «0 баллов», а «оценки пока нет».
function scoreText(score: number | null, maxScore: number): string {
  return score === null ? "ожидание проверки" : `${score} из ${maxScore}`;
}

type ResultItemProps = { item: ResultItemData; task: Task | undefined };

function ResultItem({ item, task }: ResultItemProps) {
  return (
    <li className={`result-item result-${item.status}`}>
      <strong>{task?.prompt ?? item.taskId}</strong>
      <p>
        {STATUS_LABEL[item.status]} · {scoreText(item.score, item.maxScore)}
      </p>
      <p className="note">{item.feedback}</p>
    </li>
  );
}

type ResultViewProps = { result: AttemptResult; tasks: Task[] };

export default function ResultView({ result, tasks }: ResultViewProps) {
  return (
    <section className="card result">
      <p className="meta">Результат с сервера</p>
      <h2>
        {result.status === "pending-review" ? "Ожидает проверки" : "Проверено"}
      </h2>
      <p>Итог: {scoreText(result.score, result.maxScore)}</p>
      {result.status === "pending-review" && (
        <p className="note">Часть ответов проверяет человек, поэтому итоговой оценки пока нет.</p>
      )}
      <ol className="review-list">
        {result.items.map((item) => (
          <ResultItem
            key={item.taskId}
            item={item}
            task={tasks.find((task) => task.id === item.taskId)}
          />
        ))}
      </ol>
    </section>
  );
}
