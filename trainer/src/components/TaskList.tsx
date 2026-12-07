import type { Task } from "../model/domain";

type Props = {
  tasks: Task[];
  selectedId: string;
  disabled: boolean;
  onSelect: (id: string) => void;
};

export function TaskList({ tasks, selectedId, disabled, onSelect }: Props) {
  if (tasks.length === 0) {
    return <p className="muted">В этом наборе пока нет заданий.</p>;
  }

  return (
    <nav className="task-list" aria-label="Список заданий">
      <p className="task-list__title">Задания</p>
      <ul>
        {tasks.map((task) => (
          <li key={task.id} className="task-list__row">
            <button
              type="button"
              className="task-list__item"
              onClick={() => onSelect(task.id)}
              aria-current={task.id === selectedId}
              disabled={disabled}
            >
              <span className="task-list__id">{task.id}</span>
              {task.prompt}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}