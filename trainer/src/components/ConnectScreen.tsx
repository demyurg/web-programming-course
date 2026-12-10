import { useState, type FormEvent } from "react";
import type { ApiConnection } from "../domain";
import { normalizeBaseUrl } from "../api/trainerApi";

type ConnectScreenProps = {
  initialBaseUrl: string;
  isLoading: boolean;
  error: string | null;
  onConnect: (connection: ApiConnection) => void;
};

export function ConnectScreen({
  initialBaseUrl,
  isLoading,
  error,
  onConnect,
}: ConnectScreenProps) {
  const [baseUrl, setBaseUrl] = useState(initialBaseUrl);
  const [accessCode, setAccessCode] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanUrl = normalizeBaseUrl(baseUrl);
    const cleanCode = accessCode.trim();

    if (!cleanUrl) {
      setValidationError("Укажите адрес API.");
      return;
    }
    if (!cleanCode) {
      setValidationError("Введите код доступа.");
      return;
    }

    setValidationError(null);
    onConnect({ baseUrl: cleanUrl, accessCode: cleanCode });
  }

  const shownError = validationError ?? error;

  return (
    <section className="task-card connect-card">
      <h2>Подключение к серверу</h2>
      <form className="connect-form" onSubmit={handleSubmit}>
        <div className="field-group">
          <label htmlFor="api-base-url">Адрес API</label>
          <input
            id="api-base-url"
            type="text"
            value={baseUrl}
            disabled={isLoading}
            onChange={(event) => {
              setBaseUrl(event.target.value);
              if (validationError) setValidationError(null);
            }}
          />
        </div>

        <div className="field-group">
          <label htmlFor="access-code">Код доступа</label>
          <input
            id="access-code"
            type="text"
            value={accessCode}
            placeholder="Введите код доступа"
            disabled={isLoading}
            onChange={(event) => {
              setAccessCode(event.target.value);
              if (validationError) setValidationError(null);
            }}
          />
        </div>

        <div className="card-actions">
          <button
            type="submit"
            className="action-button primary"
            disabled={isLoading}
          >
            {isLoading ? "Подключение..." : "Подключиться"}
          </button>
        </div>
      </form>

      {shownError && (
        <div className="error-box" role="alert">
          <p>{shownError}</p>
        </div>
      )}
    </section>
  );
}