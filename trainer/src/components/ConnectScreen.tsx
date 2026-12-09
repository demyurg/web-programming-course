import { useState, type FormEvent } from "react";

interface ConnectScreenProps {
  readonly initialServerUrl: string;
  readonly initialAccessCode: string;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly onConnect: (serverUrl: string, accessCode: string) => void;
}

export function ConnectScreen({
  initialServerUrl,
  initialAccessCode,
  isLoading,
  error,
  onConnect,
}: ConnectScreenProps) {
  const [serverUrl, setServerUrl] = useState(initialServerUrl);
  const [accessCode, setAccessCode] = useState(initialAccessCode);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!serverUrl.trim()) {
      setValidationError("Укажите адрес сервера API.");
      return;
    }
    if (!accessCode.trim()) {
      setValidationError("Введите код доступа (например, DEMO-A6).");
      return;
    }
    setValidationError(null);
    onConnect(serverUrl.trim(), accessCode.trim());
  };

  return (
    <section
      style={{
        padding: "1.5rem",
        border: "1px solid #ccc",
        borderRadius: "8px",
        marginTop: "1rem",
      }}
    >
      <h2>Подключение к серверу тренажёра</h2>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexDirection: "column", gap: "1rem" }}
      >
        <div>
          <label
            htmlFor="api-server-url"
            style={{
              display: "block",
              fontWeight: "bold",
              marginBottom: "0.25rem",
            }}
          >
            Адрес API
          </label>
          <input
            id="api-server-url"
            type="text"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            disabled={isLoading}
            style={{
              width: "100%",
              padding: "0.5rem",
              boxSizing: "border-box",
            }}
            placeholder="http://localhost:3001"
          />
        </div>

        <div>
          <label
            htmlFor="api-access-code"
            style={{
              display: "block",
              fontWeight: "bold",
              marginBottom: "0.25rem",
            }}
          >
            Код доступа
          </label>
          <input
            id="api-access-code"
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            disabled={isLoading}
            style={{
              width: "100%",
              padding: "0.5rem",
              boxSizing: "border-box",
            }}
            placeholder="DEMO-A6"
          />
        </div>

        {(validationError || error) && (
          <div
            role="alert"
            style={{
              padding: "0.75rem",
              background: "#ffebee",
              border: "1px solid #c62828",
              borderRadius: "4px",
              color: "#c62828",
            }}
          >
            {validationError ?? error}
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={isLoading}
            style={{
              padding: "0.6rem 1.25rem",
              fontSize: "1rem",
              cursor: "pointer",
            }}
          >
            {isLoading ? "Подключение..." : "Подключиться"}
          </button>
        </div>
      </form>
    </section>
  );
}
