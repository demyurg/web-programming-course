import type { ApiConnection, ApiState } from "../hooks/useTrainerSession";

type Props = {
    connection: ApiConnection;
    apiState: ApiState;
    error: string | null;
    isBusy: boolean;
    storageWarning: string | null;
    onChange: (connection: ApiConnection) => void;
    onConnect: () => void;
};

export function ConnectionPanel({
    connection,
    apiState,
    error,
    isBusy,
    storageWarning,
    onChange,
    onConnect,
}: Props) {
    return (
        <section className="connection-panel" aria-labelledby="connection-title">
            <p className="eyebrow">Подключение к учебному API</p>
            <h1 id="connection-title">Подключитесь к тренажёру</h1>
            <form
                onSubmit={(event) => {
                    event.preventDefault();
                    onConnect();
                }}
            >
                <label className="connection-field">
                    Адрес API
                    <input
                        autoComplete="url"
                        disabled={isBusy}
                        onChange={(event) =>
                            onChange({ ...connection, baseUrl: event.currentTarget.value })
                        }
                        type="url"
                        value={connection.baseUrl}
                    />
                </label>
                <label className="connection-field">
                    Код доступа
                    <input
                        autoComplete="off"
                        disabled={isBusy}
                        onChange={(event) =>
                            onChange({ ...connection, accessCode: event.currentTarget.value })
                        }
                        type="password"
                        value={connection.accessCode}
                    />
                </label>
                <button className="primary-button" disabled={isBusy} type="submit">
                    {isBusy
                        ? "Подключение..."
                        : apiState === "error"
                          ? "Повторить подключение"
                          : "Подключиться"}
                </button>
            </form>
            {error !== null && <p className="draft-notice draft-notice-error" role="alert">{error}</p>}
            {storageWarning !== null && <p className="draft-notice" role="status">{storageWarning}</p>}
        </section>
    );
}
