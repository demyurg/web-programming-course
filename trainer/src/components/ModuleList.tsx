import type { ModuleSummary } from "../api/types";

type Props = { modules: ModuleSummary[]; busy: boolean; onStart: (module: ModuleSummary) => void };
export default function ModuleList({ modules, busy, onStart }: Props) {
  return <section className="card connection">
    <h2>Доступные модули</h2>
    {modules.length === 0 ? <p>Нет доступных модулей.</p> : <ul className="module-list">
      {modules.map((module) => <li key={module.id}>
        <h3>{module.title}</h3><p>Заданий: {module.taskCount}</p>
        <button type="button" className="primary" disabled={busy} onClick={() => onStart(module)}>Начать: {module.title}</button>
      </li>)}
    </ul>}
  </section>;
}