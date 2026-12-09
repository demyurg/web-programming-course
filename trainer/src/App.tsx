import { useState } from "react";
import AttemptView from "./components/AttemptView";
import ModulePicker from "./components/ModulePicker";
import { createCatalogAttempt, fetchCatalogAttempt, getAvailableSets, type ApiConfig, type AvailableCatalog, type CatalogAttempt } from "./api/trainerApi";
import type { Session } from "./session";
import { storeAttemptId } from "./session";

const baseUrlKey = "web-programming-course:trainer:apiUrl";

function savedUrl() {
  try { return window.localStorage.getItem(baseUrlKey) || "http://localhost:3001"; }
  catch { return "http://localhost:3001"; }
}

function asSession(attempt: CatalogAttempt, catalog: AvailableCatalog): Session {
  const module = catalog.sets.find(({ id }) => id === attempt.setId);
  return {
    set: { id: attempt.setId, title: module?.title ?? "Текущая попытка", tasks: attempt.tasks },
    attempt,
    result: null,
    notice: "Подтверждённая попытка загружена с сервера.",
  };
}

export default function App() {
  const [url, setUrl] = useState(savedUrl);
  const [code, setCode] = useState("DEMO-A6");
  const [config, setConfig] = useState<ApiConfig | null>(null);
  const [catalog, setCatalog] = useState<AvailableCatalog | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function connect(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { baseUrl: url.trim().replace(/\/+$/, ""), accessCode: code.trim() };
    if (!/^https?:\/\//i.test(next.baseUrl) || !next.accessCode) {
      setError("Введите корректный адрес API и код доступа.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await getAvailableSets(next);
      const sameAttempt = session?.attempt?.id === result.currentAttemptId &&
        config?.baseUrl === next.baseUrl && config.accessCode === next.accessCode;
      let attempt: CatalogAttempt | null = null;
      if (result.currentAttemptId && !sameAttempt) {
        try {
          attempt = await fetchCatalogAttempt(next, result.currentAttemptId);
        } catch (cause) {
          throw new Error(`Не удалось прочитать текущую попытку. Новая попытка не создавалась. ${cause instanceof Error ? cause.message : ""}`);
        }
      }
      setConfig(next);
      setCatalog(result);
      setSelectedId(attempt?.setId ?? result.sets[0]?.id ?? "");
      try { window.localStorage.setItem(baseUrlKey, next.baseUrl); } catch { /* адрес остаётся в поле */ }
      if (!sameAttempt) setSession(attempt ? asSession(attempt, result) : null);
      if (result.sets.length === 0) setError("На сервере пока нет доступных модулей.");
    } catch (cause) {
      // Ошибка повторного подключения не удаляет текущий сеанс и введённые ответы.
      setError(cause instanceof Error ? cause.message : "Не удалось подключиться к серверу.");
    } finally {
      setBusy(false);
    }
  }

  async function start() {
    if (!config || !catalog || !selectedId) return;
    setBusy(true);
    setError("");
    try {
      const attempt = await createCatalogAttempt(config, selectedId);
      const updated = { ...catalog, currentAttemptId: attempt.id };
      const stored = storeAttemptId(attempt.id, config);
      setCatalog(updated);
      setSession({ ...asSession(attempt, updated), notice: stored ? "Попытка создана на сервере." : "Попытка создана, но браузер не смог сохранить её id." });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось начать попытку.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="trainer">
      <div className="brand"><span className="brand-mark" aria-hidden="true">W.</span> Учебный тренажёр</div>
      <form className="connection-panel" onSubmit={(event) => void connect(event)}>
        <h1>Подключение к серверу</h1>
        <label htmlFor="api-url">Адрес API</label>
        <input id="api-url" type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="http://localhost:3001" />
        <label htmlFor="access-code">Код доступа</label>
        <input id="access-code" value={code} onChange={(event) => setCode(event.target.value)} />
        <button className="primary-button" type="submit" disabled={busy}>{busy ? "Подключение…" : "Подключиться"}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {catalog && catalog.sets.length > 0 && (
        <section className="module-picker">
          <h2>Доступные модули</h2>
          <ModulePicker modules={catalog.sets} selectedId={selectedId} disabled={!!catalog.currentAttemptId || !!session} onSelect={setSelectedId} />
          {catalog.currentAttemptId && <p>Найдена текущая попытка. Продолжаем её, новый модуль не запускается.</p>}
          {!session && !catalog.currentAttemptId && <button className="primary-button" type="button" disabled={busy || !selectedId} onClick={() => void start()}>Начать выбранный модуль</button>}
          {session && config && <AttemptView session={session} config={config} onAttemptChange={() => undefined} />}
        </section>
      )}
      <footer className="footer">Веб-программирование <span>Учебный тренажёр</span></footer>
    </main>
  );
}
