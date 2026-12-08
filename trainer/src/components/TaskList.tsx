import type { Task, Answer } from "../model/domain";
import { isAnswerFilled } from "../model/attemptRules";

type TaskListProps = {
  tasks: Task[];
  currentIndex: number;
  onSelect: (index: number) => void;
  answers: Answer[];
};

export function TaskList({ tasks, currentIndex, onSelect, answers }: TaskListProps) {
  if (tasks.length === 0) return <p>В этом модуле пока нет заданий.</p>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
      {tasks.map((task, index) => {
        const isSelected = index === currentIndex;
        const filled = isAnswerFilled(answers.find((a) => a.taskId === task.id));
        return (
          <button
            key={task.id}
            onClick={() => onSelect(index)}
            style={{
              textAlign: "left",
              padding: "10px",
              border: `1px solid ${isSelected ? "#3b82f6" : "#ccc"}`,
              borderRadius: "6px",
              background: isSelected ? "#e7f1ff" : "#fff",
              cursor: "pointer",
              fontWeight: isSelected ? "bold" : "normal",
              opacity: filled ? 1 : 0.6,
              textDecoration: filled ? "none" : "underline dotted #999",
            }}
          >
            {filled ? "✓ " : "○ "}
            {task.topic}: {task.prompt.substring(0, 30)}...
          </button>
        );
      })}
    </div>
  );
}