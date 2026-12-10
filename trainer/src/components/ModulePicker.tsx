import type { AvailableSet } from "../types";

type Props = {
    sets: AvailableSet[];
    selectedSetId: string;
    isBusy: boolean;
    error: string | null;
    storageWarning: string | null;
    onSelect: (setId: string) => void;
    onStart: () => void;
    onChangeConnection: () => void;
};

export function ModulePicker({
    sets,
    selectedSetId,
    isBusy,
    error,
    storageWarning,
    onSelect,
    onStart,
    onChangeConnection,
}: Props) {
    return (
        <section className="module-picker" aria-labelledby="module-picker-title">
            <p className="eyebrow">Доступные модули</p>
            <h1 id="module-picker-title">Выберите модуль</h1>
            {sets.length === 0 ? (
                <p>Сейчас для этого кода нет доступных модулей.</p>
            ) : (
                <fieldset className="module-options">
                    <legend>До запуска показаны только название и число заданий</legend>
                    {sets.map((set) => (
                        <label className="module-option" key={set.id}>
                            <input
                                checked={selectedSetId === set.id}
                                disabled={isBusy}
                                name="available-set"
                                onChange={() => onSelect(set.id)}
                                type="radio"
                                value={set.id}
                            />
                            <span className="module-option-copy">
                                <span>{set.title}</span>
                                <span>{set.taskCount} заданий</span>
                            </span>
                        </label>
                    ))}
                </fieldset>
            )}
            {error !== null && <p className="draft-notice draft-notice-error" role="alert">{error}</p>}
            {storageWarning !== null && <p className="draft-notice" role="status">{storageWarning}</p>}
            <div className="module-picker-actions">
                <button
                    className="primary-button"
                    disabled={isBusy || selectedSetId === ""}
                    onClick={onStart}
                    type="button"
                >
                    {isBusy ? "Запуск..." : "Начать модуль"}
                </button>
                <button className="secondary-button" disabled={isBusy} onClick={onChangeConnection} type="button">
                    Сменить сервер
                </button>
            </div>
        </section>
    );
}
