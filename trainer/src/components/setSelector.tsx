import { useState, useEffect } from "react";
import { AvailableSetSummary } from "../domain";

type SetSelectorProps = {
  sets: readonly AvailableSetSummary[];
  isLoading: boolean;
  onStartAttempt: (setId: string) => void;
};

export function SetSelector({ sets, isLoading, onStartAttempt }: SetSelectorProps) {
  const [selectedSetId, setSelectedSetId] = useState<string>(sets[0]?.id ?? "");

  useEffect(() => {
    setSelectedSetId(sets[0]?.id ?? "");
  }, [sets]);

  return (
    <section style={{ border: "1px solid #ccc", padding: "1.5rem", borderRadius: "8px" }}>
      <h2 style={{ marginTop: 0 }}>Доступные учебные модули</h2>
      {sets.length === 0 ? (
        <p>Нет доступных модулей для этого кода доступа.</p>
      ) : (
        <div>
          <ul style={{ listStyleType: "none", paddingLeft: 0 }}>
            {sets.map((setItem) => (
              <li
                key={setItem.id}
                style={{
                  padding: "10px",
                  border: "1px solid #e0e0e0",
                  borderRadius: "6px",
                  marginBottom: "8px",
                  backgroundColor: selectedSetId === setItem.id ? "#e6f7ff" : "#fff",
                }}
              >
                <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="available-set"
                    checked={selectedSetId === setItem.id}
                    onChange={() => setSelectedSetId(setItem.id)}
                  />
                  <span>
                    <strong>{setItem.title}</strong> — заданий: {setItem.taskCount}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          <button
            type="button"
            disabled={isLoading || !selectedSetId}
            onClick={() => onStartAttempt(selectedSetId)}
            style={{
              marginTop: "10px",
              padding: "10px 20px",
              backgroundColor: isLoading ? "#ccc" : "#52c41a",
              color: "#fff",
              border: "none",
              borderRadius: "4px",
              cursor: isLoading ? "not-allowed" : "pointer",
              fontWeight: "bold",
            }}
          >
            {isLoading ? "Запуск..." : "Начать попытку"}
          </button>
        </div>
      )}
    </section>
  );
}
