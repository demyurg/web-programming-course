import type { Connection } from "../api/trainerApi";

type ConnectionFormProps = {
  connection: Connection;
  busy: boolean;
  onChange: (value: Connection) => void;
  onConnect: (value: Connection) => void;
};

export function ConnectionForm({ connection, busy, onChange, onConnect }: ConnectionFormProps) {
  const { apiUrl, accessCode } = connection;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onConnect({
          apiUrl: apiUrl.trim().replace(/\/+$/, ""),
          accessCode: accessCode.trim(),
        });
      }}
    >
      <label>
        Адрес API
        <input
          type="url"
          required
          pattern="https?://.+"
          value={apiUrl}
          disabled={busy}
          onChange={(event) => onChange({ apiUrl: event.target.value, accessCode: "" })}
        />
      </label>
      <label>
        Код доступа
        <input
          type="password"
          required
          autoComplete="off"
          value={accessCode}
          disabled={busy}
          onChange={(event) => onChange({ apiUrl, accessCode: event.target.value })}
        />
      </label>
      <button type="submit" disabled={busy || !apiUrl.trim() || !accessCode.trim()}>
        Подключиться
      </button>
    </form>
  );
}
