import type { ModuleSummary } from "../api/trainerApi";

type Props = {
  modules: ModuleSummary[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
};

export default function ModulePicker({ modules, selectedId, onSelect, disabled = false }: Props) {
  return (
    <div className="module-picker-control">
      <label htmlFor="module-choice">Выберите модуль</label>
      <select id="module-choice" value={selectedId} disabled={disabled} onChange={(event) => onSelect(event.target.value)}>
        {modules.map((module) => (
          <option key={module.id} value={module.id}>{module.title} — {module.taskCount} заданий</option>
        ))}
      </select>
    </div>
  );
}
