import { type AvailableSet } from '../api/trainerApi.js';

type ModuleListProps = {
  sets: AvailableSet[];
  onSelect: (setId: string) => void;
  isLoading: boolean;
  error: string | null;
};

export function ModuleList({ sets, onSelect, isLoading, error }: ModuleListProps) {
  if (isLoading) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Загрузка модулей...</div>;
  }

  if (error) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <p style={{ color: '#c62828' }}>Ошибка: {error}</p>
      </div>
    );
  }

  if (sets.length === 0) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Нет доступных модулей</div>;
  }

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
      <h2>Доступные модули</h2>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {sets.map((set) => (
          <li key={set.id} style={{ marginBottom: '12px' }}>
            <button
              onClick={() => onSelect(set.id)}
              style={{
                width: '100%',
                padding: '16px',
                border: '1px solid #ccc',
                borderRadius: '8px',
                background: 'white',
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <strong>{set.title}</strong>
              <div style={{ color: '#666', marginTop: '4px' }}>
                Заданий: {set.taskCount}
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}