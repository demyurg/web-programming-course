import { useState } from "react";
import { RequestState } from "../domain";

type ConnectionPanelProps = {
  defaultUrl: string;
  connectState: RequestState;
  onConnect: (url: string, accessCode: string) => void;
};

export function ConnectionPanel({
  defaultUrl,
  connectState,
  onConnect,
}: ConnectionPanelProps) {
  const [apiUrlInput, setApiUrlInput] = useState<string>(defaultUrl);
  const [accessCodeInput, setAccessCodeInput] = useState<string>("");

  const isConnecting = connectState.status === "loading";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConnect(apiUrlInput, accessCodeInput);
  };

  return (
    <section
      style={{
        background: "#f9f9f9",
        padding: "15px",
        borderRadius: "8px",
        border: "1px solid #ddd",
        marginBottom: "20px",
      }}
    >
      <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Подключение к учебному тренажёру</h2>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "flex-end" }}
      >
        <div style={{ flex: "1 1 250px" }}>
          <label
            htmlFor="api-url-input"
            style={{ display: "block", fontSize: "0.85rem", marginBottom: "4px" }}
          >
            Адрес API
          </label>
          <input
            id="api-url-input"
            type="text"
            value={apiUrlInput}
            disabled={isConnecting}
            onChange={(e) => setApiUrlInput(e.target.value)}
            style={{ width: "100%", padding: "6px 8px", boxSizing: "border-box" }}
          />
        </div>

        <div style={{ flex: "1 1 180px" }}>
          <label
            htmlFor="access-code-input"
            style={{ display: "block", fontSize: "0.85rem", marginBottom: "4px" }}
          >
            Код доступа
          </label>
          <input
            id="access-code-input"
            type="text"
            value={accessCodeInput}
            disabled={isConnecting}
            onChange={(e) => setAccessCodeInput(e.target.value)}
            placeholder="Введите код доступа"
            style={{ width: "100%", padding: "6px 8px", boxSizing: "border-box" }}
          />
        </div>

        <button
          type="submit"
          disabled={isConnecting}
          style={{
            padding: "7px 16px",
            backgroundColor: isConnecting ? "#ccc" : "#1890ff",
            color: "#fff",
            border: "none",
            borderRadius: "4px",
            cursor: isConnecting ? "not-allowed" : "pointer",
            fontWeight: "bold",
          }}
        >
          {isConnecting ? "Подключение..." : "Подключиться"}
        </button>
      </form>

      {connectState.status === "error" && (
        <p style={{ color: "#cf1322", marginTop: "10px", marginBottom: 0 }}>
           {connectState.message}
        </p>
      )}
    </section>
  );
}
