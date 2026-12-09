import { useState } from "react";
import type { ConnectionConfig } from "../api/trainerApi";

type ConnectionScreenProps = {
  onConnect: (config: ConnectionConfig) => void;
  isLoading: boolean;
  error: string | null;
};

export function ConnectionScreen({ onConnect, isLoading, error }: ConnectionScreenProps) {
  // Начальные значения по умолчанию из задания
  const [url, setUrl] = useState("http://localhost:3001");
  const [code, setCode] = useState("DEMO-A6");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // берем первое истинное (если хотя бы одно поле не заполнено - выходим из функции)
    if (!url.trim() || !code.trim()) return;
    // Убираем лишние слэши в конце URL, если они есть
    const cleanUrl = url.trim().replace(/\/$/, "");
    onConnect({ baseUrl: cleanUrl, accessCode: code.trim() });
  };

  return (
    <div style={{ maxWidth: "400px", margin: "2rem auto", padding: "2rem", border: "1px solid #ccc", borderRadius: "8px" }}>
      <h2>Подключение к серверу</h2>
      
      {error && <p style={{ color: "red", padding: "0.5rem", border: "1px solid red" }}>{error}</p>}

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
        <label>
          Адрес API:
          <input 
            type="text" 
            value={url} 
            onChange={(e) => setUrl(e.target.value)} 
            disabled={isLoading}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.5rem" }}
          />
        </label>
        <label>
          Код доступа:
          <input 
            type="text" 
            value={code} 
            onChange={(e) => setCode(e.target.value)} 
            disabled={isLoading}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.5rem" }}
          />
        </label>
        <button type="submit" disabled={isLoading} style={{ padding: "0.5rem", cursor: isLoading ? "not-allowed" : "pointer" }}>
          {isLoading ? "Подключение..." : "Подключиться"}
        </button>
      </form>
    </div>
  );
}