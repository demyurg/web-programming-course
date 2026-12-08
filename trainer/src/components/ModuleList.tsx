export type SetSummary = { id: string; title: string; taskCount: number };

type Props = {
  sets: SetSummary[];
  onSelect: (setId: string) => void;
};

export function ModuleList({ sets, onSelect }: Props) {
  if (sets.length === 0) {
    return <p>Нет доступных наборов.</p>;
  }

  return (
    <main className="app">
      <h1>Выберите модуль</h1>
      <div className="task-list">
        {sets.map((set) => (
          <button
            key={set.id}
            className="task-item"
            onClick={() => onSelect(set.id)}
          >
            <span className="dot" />
            <span>
              <strong>{set.title}</strong> · {set.taskCount} заданий
            </span>
          </button>
        ))}
      </div>
    </main>
  );
}