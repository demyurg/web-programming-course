import type { SetSummary } from "../server-model";

type ModuleListProps = {
  sets: SetSummary[];
  busy: boolean;
  onStart: (set: SetSummary) => void;
};

export function ModuleList({ sets, busy, onStart }: ModuleListProps) {
  if (sets.length === 0) {
    return <p>Для этого кода нет доступных модулей.</p>;
  }
  return (
    <section>
      <h2>Доступные модули</h2>
      <ul className="module-list">
        {sets.map((set) => (
          <li key={set.id}>
            <p>
              <strong>{set.title}</strong>, заданий: {set.taskCount}
            </p>
            <button type="button" disabled={busy} onClick={() => onStart(set)}>
              Начать: {set.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}