
import { useState } from "react";
import type { ModuleInfo } from "./api/trainerApi";

type Props = {
  modules: ModuleInfo[];
  onStart: (setId: string) => void;
  onDisconnect: () => void;
  disabled: boolean;
};

export default function ModuleList({
  modules,
  onStart,
  onDisconnect,
  disabled,
}: Props) {
  const [selectedId, setSelectedId] = useState(
    modules[0]?.id ?? ""
  );

  return (
    <section className="module-panel">
      <h1>Доступные модули</h1>

      {modules.length === 0 ? (
        <p>Нет доступных модулей.</p>
      ) : (
        <>
          <p>Выберите модуль для прохождения.</p>

          <div className="module-list">
            {modules.map(module => (
              <label
                className="module-option"
                key={module.id}
              >
                <input
                  type="radio"
                  name="module"
                  value={module.id}
                  checked={selectedId === module.id}
                  onChange={() => setSelectedId(module.id)}
                  disabled={disabled}
                />

                <span>
                  <strong>{module.title}</strong>
                  <span className="module-count">
                    Количество заданий: {module.taskCount}
                  </span>
                </span>
              </label>
            ))}
          </div>

          <button
            disabled={
              disabled ||
              !modules.some(m => m.id === selectedId)
            }
            onClick={() => onStart(selectedId)}
          >
            Начать попытку
          </button>
        </>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={onDisconnect}
      >
        Изменить подключение
      </button>
    </section>
  );
}
