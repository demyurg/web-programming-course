import type { ApiSet } from "../model/domain";

type ModuleListProps = {
  sets: ApiSet[];
  onSelect: (setId: string) => void;
  isStarting: boolean;
};

export function ModuleList({ sets, onSelect, isStarting }: ModuleListProps) {
  if (sets.length === 0) {
    return <p>Нет доступных модулей.</p>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
      {sets.map((set) => (
        <button
          key={set.id}
          onClick={() => onSelect(set.id)}
          disabled={isStarting}
          style={{
            padding: "15px",
            textAlign: "left",
            border: "1px solid #ccc",
            borderRadius: "6px",
            background: "#fff",
            cursor: isStarting ? "not-allowed" : "pointer",
            fontSize: "16px",
          }}
        >
          <strong>{set.title}</strong>
          <br />
          <span style={{ color: "#666" }}>Заданий: {set.taskCount}</span>
        </button>
      ))}
    </div>
  );
}