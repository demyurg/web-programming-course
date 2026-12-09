import type { AvailableSet } from "../api/trainerApi";

type ModuleSelectionScreenProps = {
  sets: AvailableSet[];
  onSelect: (setId: string) => void;
  isLoading: boolean;
  error: string | null;
};

export function ModuleSelectionScreen({ sets, onSelect, isLoading, error }: ModuleSelectionScreenProps) {
  return (
    <div style={{ maxWidth: "600px", margin: "2rem auto", padding: "2rem" }}>
      <h2>Доступные модули</h2>
      <p>Выберите модуль для прохождения:</p>

      {error && <p style={{ color: "red", padding: "0.5rem", border: "1px solid red" }}>{error}</p>}

      {sets.length === 0 ? (
        <p>Нет доступных модулей.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "1rem" }}>
          {sets.map((set) => (
            <li key={set.id} style={{ border: "1px solid #ccc", padding: "1rem", borderRadius: "8px" }}>
              <h3>{set.title}</h3>
              <p>Количество заданий: {set.taskCount}</p>
              <button 
                type="button" 
                onClick={() => onSelect(set.id)}
                disabled={isLoading}
                style={{ padding: "0.5rem 1rem", cursor: isLoading ? "not-allowed" : "pointer" }}
              >
                {isLoading ? "Запуск..." : "Начать попытку"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}