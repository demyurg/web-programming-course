
import { useState } from "react";

type Props = {
  onConnect: (address: string, accessCode: string) => void;
  disabled: boolean;
};

export default function ConnectionForm({
  onConnect,
  disabled,
}: Props) {
  const [address, setAddress] = useState("http://localhost:3001");
  const [accessCode, setAccessCode] = useState("");

  return (
    <section className="connection-panel">
      <h1>Подключение к тренажёру</h1>

      <form
        className="connection-form"
        onSubmit={e => {
          e.preventDefault();
          onConnect(address.trim(), accessCode.trim());
        }}
      >
        <label htmlFor="api-address">
          Адрес API
        </label>

        <input
          id="api-address"
          type="url"
          value={address}
          onChange={e => setAddress(e.target.value)}
          disabled={disabled}
          required
        />

        <label htmlFor="access-code">
          Код доступа
        </label>

        <input
          id="access-code"
          type="password"
          value={accessCode}
          onChange={e => setAccessCode(e.target.value)}
          disabled={disabled}
          required
        />

        <button
          type="submit"
          disabled={
            disabled ||
            !address.trim() ||
            !accessCode.trim()
          }
        >
          {disabled ? "Подключение..." : "Подключиться"}
        </button>
      </form>
    </section>
  );
}
