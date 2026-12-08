import type { FormEvent } from "react";
import type { AvailableSetSummary } from "../model/domain";

type Props = {
  apiUrl: string;
  accessCode: string;
  sets: AvailableSetSummary[];
  step: "connect" | "select-set";
  loading: boolean;
  error: string | null;
  onChangeApiUrl: (val: string) => void;
  onChangeAccessCode: (val: string) => void;
  onConnect: () => void;
  onSelectSet: (setId: string) => void;
  onResetConnection: () => void;
};

export function ConnectScreen({
  apiUrl,
  accessCode,
  sets,
  step,
  loading,
  error,
  onChangeApiUrl,
  onChangeAccessCode,
  onConnect,
  onSelectSet,
  onResetConnection,
}: Props) {
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onConnect();
  }

  return (
    <div>
      <h1>Учебный тренажёр</h1>

      {error && (
        <div
          role="alert"
          style={{
            background: "#f8d7da",
            color: "#721c24",
            padding: "10px",
            marginBottom: "15px",
            borderRadius: "4px",
          }}
        >
          {error}
        </div>
      )}

      {step === "connect" ? (
        <form onSubmit={handleSubmit} className="card">
          <h2>Подключение к серверу</h2>
          <div style={{ marginBottom: "12px" }}>
            <label htmlFor="api-url-input" style={{ display: "block", fontWeight: "bold" }}>
              Адрес API
            </label>
            <input
              id="api-url-input"
              type="text"
              value={apiUrl}
              onChange={(e) => onChangeApiUrl(e.target.value)}
              placeholder="http://localhost:3001"
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            />
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label htmlFor="access-code-input" style={{ display: "block", fontWeight: "bold" }}>
              Код доступа
            </label>
            <input
              id="access-code-input"
              type="text"
              value={accessCode}
              onChange={(e) => onChangeAccessCode(e.target.value)}
              placeholder="Например: DEMO-A6"
              style={{ width: "100%", padding: "8px", marginTop: "4px" }}
            />
          </div>

          <button type="submit" disabled={loading || !apiUrl.trim() || !accessCode.trim()}>
            {loading ? "Подключение..." : "Подключиться"}
          </button>
        </form>
      ) : (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "16px",
            }}
          >
            <p style={{ margin: 0 }}>
              Сервер: <strong>{apiUrl}</strong>
            </p>
            <button type="button" className="btn-secondary" onClick={onResetConnection}>
              Сменить сервер / код
            </button>
          </div>

          <h2>Доступные модули</h2>
          {sets.length === 0 ? (
            <div className="card">
              <p>Нет доступных модулей для этого кода доступа.</p>
            </div>
          ) : (
            sets.map((item) => (
              <div key={item.id} className="card">
                <h3>{item.title}</h3>
                <p>Количество заданий: {item.taskCount}</p>
                <button
                  type="button"
                  onClick={() => onSelectSet(item.id)}
                  disabled={loading}
                >
                  Начать модуль
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}