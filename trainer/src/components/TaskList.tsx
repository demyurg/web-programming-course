import type { Task } from "../domain";
import type { SyncState } from "../sync";

type TaskListProps = {
  tasks: Task[];
  states: Record<string, SyncState>;
  selectedId: string;
  onSelect: (id: string) => void;
};

const STATE_LABEL: Record<SyncState, string> = {
  empty: " — не заполнено",
  synced: " — сохранено",
  unsaved: " — не сохранено",
};

export default function TaskList({ tasks, states, selectedId, onSelect }: TaskListProps) {
  return (
    <ul className="task-list">
      {tasks.map((task, index) => (
        <li key={task.id}>
          <button
            type="button"
            className={task.id === selectedId ? "task-button active" : "task-button"}
            aria-current={task.id === selectedId ? "true" : undefined}
            onClick={() => onSelect(task.id)}
          >
            {index + 1}. {task.topic}
            <span className="task-state">{STATE_LABEL[states[task.id] ?? "empty"]}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
