import { useState } from "react";

type ConnectionScreenProps = {
  onConnect: (apiBase: string, accessCode: string) => void;
  isConnecting: boolean;
  error: string | null;
};

export function ConnectionScreen({ onConnect, isConnecting, error }: ConnectionScreenProps) {
  const [apiBase, setApiBase] = useState("http://localhost:3001");
  const [accessCode, setAccessCode] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect(apiBase, accessCode);
  };

  return (
    <main style={{ maxWidth: "500px", margin: "40px auto", padding: "0 20px" }}>
      <h1>Подключение к тренажёру</h1>
      
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
        <div>
          <label htmlFor="api-base" style={{ display: "block", marginBottom: "5px", fontWeight: "bold" }}>
            Адрес API:
          </label>
          <input
            id="api-base"
            type="text"
            value={apiBase}
            onChange={(e) => setApiBase(e.target.value)}
            style={{ width: "100%", padding: "10px", fontSize: "16px", boxSizing: "border-box" }}
            required
          />
        </div>

        <div>
          <label htmlFor="access-code" style={{ display: "block", marginBottom: "5px", fontWeight: "bold" }}>
            Код доступа:
          </label>
          <input
            id="access-code"
            type="text"
            value={accessCode}
            onChange={(e) => setAccessCode(e.target.value)}
            placeholder="Например, DEMO-A6"
            style={{ width: "100%", padding: "10px", fontSize: "16px", boxSizing: "border-box" }}
            required
          />
        </div>

        {error && (
          <div style={{ padding: "10px", background: "#ffebee", border: "1px solid #d32f2f", borderRadius: "4px", color: "#d32f2f" }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={isConnecting}
          style={{ padding: "12px 20px", fontSize: "16px", cursor: isConnecting ? "not-allowed" : "pointer" }}
        >
          {isConnecting ? "Подключение..." : "Подключиться"}
        </button>
      </form>
    </main>
  );
}