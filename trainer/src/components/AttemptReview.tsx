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
      <section style={{ background: "#fff", padding: 20, borderRadius: 8, border: "1px solid #ccc" }}>
        {tasks.map((task) => {
          const answer = answers.find((a) => a.taskId === task.id);
          const filled = isAnswerFilled(answer);
          return (
            <div key={task.id} style={{ marginBottom: 20, paddingBottom: 20, borderBottom: "1px solid #eee" }}>
              <h3>{filled ? "✅" : "⚠️"} {task.topic}</h3>
              <p>{task.prompt}</p>
              <div style={{ background: "#f4f4f4", padding: 10, borderRadius: 4, marginBottom: 10 }}>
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
                onClick={() => onClear(task.id)}
                disabled={loading}
                style={{ padding: "8px 16px", cursor: "pointer", color: "#d32f2f", background: "#fff", border: "1px solid #d32f2f", borderRadius: 4 }}
              >
                Очистить ответ
              </button>
            </div>
          );
        })}
      </section>
      <div style={{ marginTop: 20, display: "flex", gap: 10 }}>
        <button onClick={onBack} style={{ padding: "10px 20px", cursor: "pointer" }}>← Вернуться к заданиям</button>
        <button
          onClick={onSubmit}
          disabled={loading}
          style={{ padding: "10px 20px", marginLeft: "auto", cursor: "pointer", background: "#4caf50", color: "white", border: "none", borderRadius: 4 }}
        >
          {loading ? "Отправка…" : "Подтвердить и завершить"}
        </button>
      </div>
    </>
  );
}