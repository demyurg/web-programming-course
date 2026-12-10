import { useState } from "react";
import type { FormEvent } from "react";
import { DEFAULT_API_URL, normalizeBaseUrl } from "../connection";

type ConnectFormProps = {
  busy: boolean;
  error: string | null;
  onConnect: (baseUrl: string, code: string) => void;
};

export function ConnectForm({ busy, error, onConnect }: ConnectFormProps) {
  const [address, setAddress] = useState(DEFAULT_API_URL);
  const [code, setCode] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const baseUrl = normalizeBaseUrl(address);
    if (baseUrl === undefined) {
      setLocalError("Адрес должен выглядеть так: http://localhost:3001");
      return;
    }
    const trimmedCode = code.trim();
    if (trimmedCode === "") {
      setLocalError("Введите код доступа.");
      return;
    }
    setLocalError(null);
    onConnect(baseUrl, trimmedCode);
  }

  const message = localError ?? error;

  return (
    <form className="connect-form" onSubmit={handleSubmit}>
      <h2>Подключение к серверу</h2>
      <label>
        Адрес API
        <input
          type="text"
          value={address}
          autoComplete="off"
          onChange={(event) => setAddress(event.target.value)}
        />
      </label>
      <label>
        Код доступа
        <input
          type="password"
          value={code}
          autoComplete="off"
          onChange={(event) => setCode(event.target.value)}
        />
      </label>
      <button type="submit" disabled={busy}>
        {busy ? "Подключение…" : "Подключиться"}
      </button>
      {message !== null && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
    </form>
  );
}