import type { Task, Answer } from "../model/domain";

type TaskListProps = {
  tasks: Task[];
  currentIndex: number;
  answers: Record<string, Answer>;
  pendingAnswers: Record<string, Answer | null>;
  onSelect: (index: number) => void;
};

export function TaskList({
  tasks,
  currentIndex,
  answers,
  pendingAnswers,
  onSelect,
}: TaskListProps) {
  return (
    <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
      {tasks.map((task, index) => {
        const isActive = index === currentIndex;
        const ans = answers[task.id];
        const isPending = Object.prototype.hasOwnProperty.call(pendingAnswers, task.id);
        const isFilled =
          ans !== undefined &&
          (ans.kind === "short-text" ? ans.text.trim().length > 0 : true);

        const icon = isPending ? "⏳ " : isFilled ? "✅ " : "⬜ ";

        return (
          <li key={task.id} style={{ marginBottom: "8px" }}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              style={{
                width: "100%",
                textAlign: "left",
                backgroundColor: isActive ? "#007bff" : isFilled ? "#e2e3e5" : "#fff",
                color: isActive ? "#fff" : "#333",
                border: "1px solid #ccc",
              }}
            >
              {icon} Задание {index + 1}
            </button>
          </li>
        );
      })}
    </ul>
  );
}