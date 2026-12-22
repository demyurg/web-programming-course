import type { SetSummary } from '../api/trainerApi';

type ModuleListProps = {
  modules: SetSummary[];
  onSelect: (setId: string) => void;
  isCreating: boolean;
};

export function ModuleList({ modules, onSelect, isCreating }: ModuleListProps) {
  return (
    <main style={{ maxWidth: '600px', margin: '50px auto', padding: '20px' }}>
      <h1>Доступные модули</h1>

      {modules.length === 0 ? (
        <p>Нет доступных модулей</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {modules.map((module) => (
            <li key={module.id} style={{ marginBottom: '12px' }}>
              <button
                onClick={() => onSelect(module.id)}
                disabled={isCreating}
                style={{
                  width: '100%',
                  padding: '12px',
                  textAlign: 'left',
                  cursor: isCreating ? 'not-allowed' : 'pointer',
                  border: '1px solid #ccc',
                  borderRadius: '4px',
                  background: 'white'
                }}
              >
                <strong>{module.title}</strong>
                <br />
                <span style={{ color: '#666' }}>
                  Заданий: {module.taskCount}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {isCreating && <p>Создание попытки...</p>}
    </main>
  );
}