import { useEffect, useState } from "react";
import type { TrainingSet } from "./domain";
import { API_BASE, ApiError, makeConnection, type ApiConnection } from "./api/http";
import { createAttempt, fetchAttempt, fetchResult, loadAvailableSets } from "./api/trainerApi";
import type { AttemptResult, ModuleSummary, ServerAttempt } from "./api/types";
import { clearConnection, readConnection, saveConnection } from "./attemptStorage";
import { useRequest } from "./useRequest";
import ErrorNotice from "./components/ErrorNotice";
import ConnectionForm from "./components/ConnectionForm";
import ModuleList from "./components/ModuleList";
import Session from "./Session";
import "./App.css";

type Stage =
  | { name: "connect" }
  | { name: "catalog"; connection: ApiConnection; modules: ModuleSummary[] }
  | { name: "session"; connection: ApiConnection; set: TrainingSet; attempt: ServerAttempt; result: AttemptResult | null };

export default function App() {
  const request = useRequest();
  const [stage, setStage] = useState<Stage>({ name: "connect" });
  const [address, setAddress] = useState(() => readConnection()?.base ?? API_BASE);

  async function openAttempt(connection: ApiConnection, modules: ModuleSummary[], attempt: ServerAttempt) {
    const set = { id: attempt.setId, title: modules.find((module) => module.id === attempt.setId)?.title ?? attempt.setId, tasks: attempt.tasks };
    const result = attempt.status === "submitted" ? await fetchResult(connection, attempt.id) : null;
    setStage({ name: "session", connection, set, attempt, result });
  }

  async function connect(rawAddress: string, code: string) {
    const connection = makeConnection(rawAddress, code);
    setAddress(connection.base);
    try {
      const catalog = await loadAvailableSets(connection);
      saveConnection(connection);
      if (catalog.currentAttemptId !== null) {
        const attempt = await fetchAttempt(connection, catalog.currentAttemptId);
        if (attempt.id !== catalog.currentAttemptId) throw new ApiError("invalid-response", "Сервер вернул другую попытку.");
        await openAttempt(connection, catalog.sets, attempt);
      } else {
        setStage({ name: "catalog", connection, modules: catalog.sets });
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clearConnection();
      throw error;
    }
  }

  useEffect(() => {
    const saved = readConnection();
    if (saved) void request.run(() => connect(saved.base, saved.code));
  }, []);

  function start(module: ModuleSummary) {
    if (stage.name !== "catalog") return;
    const { connection, modules } = stage;
    void request.run(async () => {
      const attempt = await createAttempt(connection, module.id);
      if (attempt.setId !== module.id) throw new ApiError("invalid-response", "Сервер вернул попытку другого модуля.");
      await openAttempt(connection, modules, attempt);
    });
  }

  function disconnect() {
    if (stage.name === "session" && !window.confirm("Сменить подключение? Неподтверждённый ввод будет потерян.")) return;
    clearConnection();
    request.dismiss();
    setStage({ name: "connect" });
  }

  return <main className="app">
    <h1>{stage.name === "session" ? stage.set.title : "Тренажёр"}</h1>
    <p className="request-status" aria-live="polite">{request.busy ? "Запрос к серверу…" : ""}</p>
    <ErrorNotice problem={request.problem} busy={request.busy} onDismiss={request.dismiss} />
    {stage.name === "connect" && <ConnectionForm initialAddress={address} busy={request.busy} onConnect={(base, code) => void request.run(() => connect(base, code))} />}
    {stage.name !== "connect" && <div className="nav connection-bar"><span>API: {stage.connection.base}</span><button type="button" onClick={disconnect} disabled={request.busy}>Сменить подключение</button></div>}
    {stage.name === "catalog" && <ModuleList modules={stage.modules} busy={request.busy} onStart={start} />}
    {stage.name === "session" && <>
      <Session key={`${stage.connection.base}:${stage.attempt.id}`} connection={stage.connection} set={stage.set} attemptId={stage.attempt.id} initial={stage.attempt} initialResult={stage.result} request={request} />
    </>}
  </main>;
}
