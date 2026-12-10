import { useState, type SyntheticEvent  } from "react";

type ConnectScreenProps = {
  onConnect: (url: string, code: string) => void;
  isLoading: boolean;
  error: string | null;
};

export function ConnectScreen({ onConnect, isLoading, error }: ConnectScreenProps) {
  const [url, setUrl] = useState("http://localhost:3001");
  const [code, setCode] = useState("");

  const handleSubmit = (e: SyntheticEvent ) => {
    e.preventDefault();
    if (url && code) onConnect(url, code);
  };
  
  return (
    <main>
      <h1>Подключение к тренажёру</h1>
      {error && <p style={{ color: "red" }}>{error}</p>}
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 300 }}>
        <label>
          Адрес API:
          <input value={url} onChange={(e) => setUrl(e.target.value)} disabled={isLoading} />
        </label>
        <label>
          Код доступа:
          <input value={code} onChange={(e) => setCode(e.target.value)} disabled={isLoading} />
        </label>
        <button type="submit" disabled={isLoading || !url || !code} className="btn-primary">
          {isLoading ? "Подключение..." : "Подключиться"}
        </button>
      </form>
    </main>
  );
}