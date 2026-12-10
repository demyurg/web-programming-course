import { useState } from "react";

type Props = {
  defaultUrl: string;
  defaultCode: string;
  onConnect: (url: string, code: string) => void;
  loading: boolean;
  error: string | null;
};

export function ConnectScreen({ defaultUrl, defaultCode, onConnect, loading, error }: Props) {
  const [url, setUrl] = useState(defaultUrl);
  const [code, setCode] = useState(defaultCode);

  return (
    <div className="connect-screen">
      <h2>Подключение к серверу</h2>
      <label>
        Адрес API:
        <input value={url} onChange={(e) => setUrl(e.target.value)} />
      </label>
      <label>
        Код доступа:
        <input value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      <button onClick={() => onConnect(url, code)} disabled={loading}>
        {loading ? "Подключение..." : "Подключиться"}
      </button>
      {error && <p className="error">{error}</p>}
    </div>
  );
}