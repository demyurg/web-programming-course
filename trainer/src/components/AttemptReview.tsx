import type { Task, Answer, ResultItem } from "../model/domain";

type AttemptReviewProps = {
  tasks: Task[];
  answers: Answer[];
  result: { items: ResultItem[] } | null;
  isSubmitted: boolean;
};

export function AttemptReview({ tasks, answers, result, isSubmitted }: AttemptReviewProps) {
  return (
    <section style={{ background: "#fff", padding: "20px", borderRadius: "8px", border: "1px solid #ccc" }}>
      <h2>{isSubmitted ? "Результат попытки" : "Обзор ответов"}</h2>
      
      {tasks.map((task) => {
        const answer = answers.find((a) => a.taskId === task.id);
        const resultItem = result?.items.find((item) => item.taskId === task.id);
        
        return (
          <div key={task.id} style={{ marginBottom: "20px", paddingBottom: "20px", borderBottom: "1px solid #eee" }}>
            <h3>{task.topic}</h3>
            <p>{task.text}</p>
            
            <div style={{ background: "#f4f4f4", padding: "10px", borderRadius: "4px", marginBottom: "10px" }}>
              <strong>Ваш ответ: </strong>
              {answer
                ? answer.kind === "single-choice"
                  ? answer.optionId
                  : answer.text || "(пусто)"
                : "(не отвечено)"}
            </div>

            {resultItem && (
              <div style={{ padding: "10px", background: "#e3f2fd", borderRadius: "4px" }}>
                <strong>Статус: </strong>
                {resultItem.status === "correct" && <span style={{ color: "#4caf50" }}>✓ Верно</span>}
                {resultItem.status === "incorrect" && <span style={{ color: "#d32f2f" }}>✗ Неверно</span>}
                {resultItem.status === "unanswered" && <span style={{ color: "#ff9800" }}>○ Не отвечено</span>}
                {resultItem.status === "pending-review" && <span style={{ color: "#2196f3" }}>⏳ Ожидает проверки</span>}
                
                {resultItem.score !== null && (
                  <span style={{ marginLeft: "10px" }}>Балл: {resultItem.score} / {resultItem.maxScore}</span>
                )}
                
                {resultItem.feedback && (
                  <p style={{ marginTop: "10px", fontStyle: "italic" }}>{resultItem.feedback}</p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}