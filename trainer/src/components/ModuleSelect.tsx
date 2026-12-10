import { useState } from "react";
import type { TrainingSetSummary } from "../domain";

type ModuleSelectProps = {
  sets: TrainingSetSummary[];
  isBusy: boolean;
  error: string | null;
  onStart: (setId: string) => void;
  onDisconnect: () => void;
};

export function ModuleSelect({
  sets,
  isBusy,
  error,
  onStart,
  onDisconnect,
}: ModuleSelectProps) {
  const [selectedSetId, setSelectedSetId] = useState(
    sets.length === 1 ? sets[0].id : "",
  );

  const effectiveSelectedId = sets.some((set) => set.id === selectedSetId)
    ? selectedSetId
    : sets.length === 1
      ? sets[0].id
      : "";

  return (
    <section className="task-card">
      <h2>Доступные модули</h2>

      {sets.length === 0 ? (
        <p className="notice-text">Нет доступных модулей для этого кода доступа.</p>
      ) : (
        <fieldset className="options" disabled={isBusy}>
          <legend>Выберите модуль</legend>
          <div className="module-list">
            {sets.map((set) => (
              <label key={set.id} className="module-option">
                <input
                  type="radio"
                  name="training-module"
                  value={set.id}
                  checked={effectiveSelectedId === set.id}
                  onChange={() => setSelectedSetId(set.id)}
                />
                <span className="module-title">{set.title}</span>
                <span className="module-count">Заданий: {set.taskCount}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="card-actions">
        <button
          type="button"
          className="action-button primary"
          disabled={isBusy || !effectiveSelectedId}
          onClick={() => {
            if (effectiveSelectedId) onStart(effectiveSelectedId);
          }}
        >
          {isBusy ? "Запуск попытки..." : "Начать попытку"}
        </button>

        <button
          type="button"
          className="action-button"
          disabled={isBusy}
          onClick={onDisconnect}
        >
          Сменить сервер или код
        </button>
      </div>

      {error && (
        <div className="error-box" role="alert">
          <p>{error}</p>
        </div>
      )}
    </section>
  );
}