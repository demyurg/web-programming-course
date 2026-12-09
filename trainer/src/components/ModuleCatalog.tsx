import { useState } from "react";
import type { SetSummary } from "../model/domain";

interface ModuleCatalogProps {
  readonly sets: readonly SetSummary[];
  readonly isStarting: boolean;
  readonly error: string | null;
  readonly onStart: (setId: string) => void;
  readonly onChangeConnection: () => void;
}

export function ModuleCatalog({
  sets,
  isStarting,
  error,
  onStart,
  onChangeConnection,
}: ModuleCatalogProps) {
  const [selectedSetId, setSelectedSetId] = useState<string>(sets[0]?.id ?? "");

  const activeSetId = sets.some((s) => s.id === selectedSetId)
    ? selectedSetId
    : (sets[0]?.id ?? "");

  return (
    <section
      style={{
        padding: "1.5rem",
        border: "1px solid #ccc",
        borderRadius: "8px",
        marginTop: "1rem",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
          flexWrap: "wrap",
        }}
      >
        <h2 style={{ margin: 0 }}>Доступные модули</h2>
        <button
          type="button"
          onClick={onChangeConnection}
          disabled={isStarting}
          style={{ padding: "0.35rem 0.75rem" }}
        >
          Сменить сервер или код
        </button>
      </div>

      {sets.length === 0 ? (
        <p style={{ marginTop: "1rem", color: "#555" }}>
          Сейчас нет доступных модулей для этого кода доступа.
        </p>
      ) : (
        <>
          <fieldset
            style={{ border: "none", padding: 0, margin: "1rem 0" }}
            disabled={isStarting}
          >
            <legend style={{ fontWeight: "bold", marginBottom: "0.5rem" }}>
              Выберите модуль для прохождения:
            </legend>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.5rem",
              }}
            >
              {sets.map((item) => (
                <label
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    padding: "0.6rem 0.75rem",
                    border:
                      activeSetId === item.id
                        ? "2px solid #1976d2"
                        : "1px solid #bbb",
                    borderRadius: "6px",
                    background: activeSetId === item.id ? "#e3f2fd" : "#fff",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="radio"
                    name="available-module"
                    value={item.id}
                    checked={activeSetId === item.id}
                    onChange={() => setSelectedSetId(item.id)}
                  />
                  <span>
                    <strong>{item.title}</strong> — заданий: {item.taskCount}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {error && (
            <div
              role="alert"
              style={{
                padding: "0.75rem",
                background: "#ffebee",
                border: "1px solid #c62828",
                borderRadius: "4px",
                color: "#c62828",
                marginBottom: "1rem",
              }}
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={() => activeSetId && onStart(activeSetId)}
            disabled={!activeSetId || isStarting}
            style={{
              padding: "0.65rem 1.25rem",
              fontSize: "1rem",
              cursor: "pointer",
            }}
          >
            {isStarting ? "Запуск модуля..." : "Начать прохождение"}
          </button>
        </>
      )}
    </section>
  );
}
