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
    <div className="task-list">
      {tasks.map((task, index) => {
        const isSelected = index === currentIndex;
        const filled = isAnswerFilled(answers.find((a) => a.taskId === task.id));
        return (
          <button
            key={task.id}
            onClick={() => onSelect(index)}
            className={`task-item ${isSelected ? "is-current" : ""} ${filled ? "is-filled" : "is-empty"}`}
          >
            <span className="dot" />
            <span>{task.topic}: {task.prompt.substring(0, 30)}…</span>
          </button>
        );
      })}
    </div>
  );
}