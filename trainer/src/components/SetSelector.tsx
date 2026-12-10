import type { AvailableSet } from "../model/domain";

type Props = {
  sets: AvailableSet[];
  onSelect: (setId: string) => void;
  loading: boolean;
};

export function SetSelector({ sets, onSelect, loading }: Props) {
  if (sets.length === 0) {
    return <p className="muted">Нет доступных модулей.</p>;
  }
  return (
    <section aria-label="Доступные модули">
      <h2>Выберите модуль</h2>
      <ul>
        {sets.map((set) => (
          <li key={set.id}>
            <button
              className="btn"
              disabled={loading}
              onClick={() => onSelect(set.id)}
            >
              {set.title} · заданий: {set.taskCount}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}