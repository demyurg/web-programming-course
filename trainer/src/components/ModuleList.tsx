import type { SetSummary } from "../api/sets";

type ModuleListProps = {
  sets: SetSummary[];
  onSelect: (setId: string) => void;
};

export function ModuleList({ sets, onSelect }: ModuleListProps) {
  return (
    <main>
      <h1>Доступные модули</h1>
      <ul className="task-list">
        {sets.map((set) => (
          <li key={set.id}>
            <button onClick={() => onSelect(set.id)} className="btn-primary" style={{ padding: 20, flexDirection: "column", display: "flex" }}>
              <strong>{set.title}</strong>
              <small>Заданий: {set.taskCount}</small>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}