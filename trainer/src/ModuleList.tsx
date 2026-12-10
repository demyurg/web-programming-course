import { useState } from "react";
import type { SetSummary } from "./api/trainerApi";

type ModuleListProps = {
  sets: SetSummary[];
  busy: boolean;
  onStart: (setId: string) => void;
};

export function ModuleList({ sets, busy, onStart }: ModuleListProps) {
  const [selectedId, setSelectedId] = useState(sets.length === 1 ? sets[0].id : "");

  if (sets.length === 0) return <p>Нет доступных модулей.</p>;

  return (
    <fieldset disabled={busy}>
      <legend>Доступные модули</legend>
      {sets.map((set) => (
        <label key={set.id}>
          <input
            type="radio"
            name="module"
            checked={selectedId === set.id}
            onChange={() => setSelectedId(set.id)}
          />{" "}
          {set.title} (заданий: {set.taskCount})
        </label>
      ))}
      <button type="button" disabled={!selectedId} onClick={() => onStart(selectedId)}>
        Начать попытку
      </button>
    </fieldset>
  );
}
