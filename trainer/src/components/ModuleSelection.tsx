import type { ApiSetSummary } from "../api/trainerApi";

type ModuleSelectionProps = {
    sets: ApiSetSummary[];
    busy: boolean;
    onSelect: (setId: string) => void;
    onDisconnect: () => void;
};

export default function ModuleSelection({
    sets,
    busy,
    onSelect,
    onDisconnect
}: ModuleSelectionProps) {

    return (
        <section>
            <h1>Выбор модуля</h1>

            {sets.length === 0 && (
                <p>Нет доступных модулей.</p>
            )}

            {sets.map((set) => (
                <section key={set.id}>
                    <h2>{set.title}</h2>

                    <p>Количество заданий: {set.taskCount}</p>

                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onSelect(set.id)}
                    >
                        Начать попытку
                    </button>
                </section>
            ))}

            <button
                type="button"
                disabled={busy}
                onClick={onDisconnect}
            >
                Изменить подключение
            </button>
        </section>
    );
}