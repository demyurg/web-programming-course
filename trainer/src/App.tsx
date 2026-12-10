import { useState, useRef } from "react";
import type { TrainingSet, Answer } from "./domain";
import { findTaskById } from "./domain";
import type { ApiConfig } from "./api/http";
import { loadAvailableSets, type SetSummary } from "./api/sets";
import { createAttempt, saveAnswer, deleteAnswer, submitAttempt, type ServerAttempt} from "./api/attempts";
import { saveAttemptId, clearAttemptId, type RequestState} from "./model/attemptServer";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { TaskReview } from "./components/TaskReview";
import { AttemptResult } from "./components/AttemptResult";
import { ConnectScreen } from "./components/ConnectScreen";
import { ModuleList } from "./components/ModuleList";

export default function App() {
  const [config, setConfig] = useState<ApiConfig | null>(null);
  const [availableSets, setAvailableSets] = useState<SetSummary[]>([]);
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);

  const [set, setSet] = useState<TrainingSet | null>(null);
  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [showReview, setShowReview] = useState(false);
  const [requestState, setRequestState] = useState<RequestState>({ status: "idle" });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<ServerAttempt["result"]>(null);
  const [isPending, setIsPending] = useState(false);
  const [demoFail, setDemoFail] = useState(false);

  const saveTimer = useRef<number | null>(null);

  const handleConnect = async (url: string, code: string) => {
    setRequestState({ status: "loading" });
    setErrorMessage(null);
    const newConfig = { baseUrl: url.replace(/\/$/, ""), accessCode: code };

    try {
      const res = await loadAvailableSets(newConfig);
      setConfig(newConfig);
      setAvailableSets(res.sets);
      
      if (res.currentAttemptId) {
        saveAttemptId(res.currentAttemptId);
      }
      setRequestState({ status: "success" });
    } catch (err) {
      setRequestState({ status: "error", message: "Ошибка подключения" });
      setErrorMessage("Не удалось подключиться. Проверьте адрес и код.");
    }
  };

  const handleSelectModule = async (setId: string) => {
    if (!config) return;
    setSelectedSetId(setId);
    setRequestState({ status: "loading" });
    setErrorMessage(null);

    try {
      clearAttemptId();
      setAttempt(null);
      setSubmittedResult(null);

      const created = await createAttempt(config, setId);

      const trainingSet: TrainingSet = {
        id: created.setId,
        title: availableSets.find(s => s.id === setId)?.title || "Модуль",
        tasks: created.tasks
      };

      setSet(trainingSet);
      setSelectedId(created.tasks[0]?.id ?? "");
      saveAttemptId(created.id);
      setAttempt(created);
      setRequestState({ status: "success" });
      
    } catch (err) {
      setRequestState({ status: "error", message: "Ошибка загрузки модуля" });
      setErrorMessage("Не удалось загрузить модуль.");
    }
  };

  const handleSaveAnswer = (answer: Answer) => {
    if (!attempt || !config) return;
    setErrorMessage(null);

    const previous = attempt.answers;
    setAttempt({
      ...attempt,
      answers: previous.some((a) => a.taskId === answer.taskId)
        ? previous.map((a) => (a.taskId === answer.taskId ? answer : a))
        : [...previous, answer],
    });

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(async () => {
      setIsPending(true);
      try {
        await saveAnswer(config, attempt.id, answer, demoFail);
        setRequestState({ status: "success" });
      } catch (err) {
        setAttempt({ ...attempt, answers: previous });
        setErrorMessage("Не удалось сохранить ответ. Повторите.");
      } finally {
        setIsPending(false);
      }
    }, 500);
  };

  const handleClearAnswer = async (taskId: string) => {
    if (!attempt || !config) return;
    setIsPending(true);
    const previous = attempt.answers;
    setAttempt({ ...attempt, answers: previous.filter((a) => a.taskId !== taskId) });

    try {
      await deleteAnswer(config, attempt.id, taskId);
    } catch (err) {
      setAttempt({ ...attempt, answers: previous });
      setErrorMessage("Не удалось очистить ответ.");
    } finally {
      setIsPending(false);
    }
  };

  const handleSubmit = async () => {
    if (!attempt || !config) return;
    setIsPending(true);
    setErrorMessage(null);

    try {
      const result = await submitAttempt(config, attempt.id);
      setSubmittedResult(result);
      setAttempt({ ...attempt, status: "submitted", result });
    } catch (err) {
      setErrorMessage("Не удалось завершить попытку. Повторите.");
    } finally {
      setIsPending(false);
    }
  };

  const handleRestart = () => {
    clearAttemptId();
    window.location.reload();
  };

  if (!config) {
    return (
      <ConnectScreen
        onConnect={handleConnect}
        isLoading={requestState.status === "loading"}
        error={errorMessage}
      />
    );
  }

  if (!selectedSetId) {
    return <ModuleList sets={availableSets} onSelect={handleSelectModule} />;
  }

  if (requestState.status === "loading" && !attempt) {
    return <main><p>Загрузка модуля…</p></main>;
  }

  if (requestState.status === "error" && !attempt) {
    return (
      <main>
        <h1>Ошибка</h1>
        <p>{requestState.message}</p>
        <button onClick={() => window.location.reload()} className="btn-primary">Повторить</button>
      </main>
    );
  }

  if (!set || !attempt) {
    return <main><p>Нет данных.</p></main>;
  }

  if (attempt.status === "submitted") {
    if (!submittedResult) return <main><p>Загрузка результата…</p></main>;
    return <AttemptResult set={set} result={submittedResult} onRestart={handleRestart} />;
  }

  if (showReview) {
    return (
      <main>
        <h1>{set.title}</h1>
        <h2>Обзор ответов</h2>
        <TaskReview
          tasks={set.tasks}
          answers={attempt.answers}
          onClear={handleClearAnswer}
          onSelectTask={(id) => { setSelectedId(id); setShowReview(false); }}
          disabled={isPending}
        />
        <div style={{ marginTop: 20, display: "flex", gap: 10 }}>
          <button onClick={() => setShowReview(false)} className="btn-secondary" disabled={isPending}>Назад</button>
          <button onClick={handleSubmit} className="btn-success" disabled={isPending}>Завершить</button>
        </div>
      </main>
    );
  }

  const currentTask = findTaskById(set.tasks, selectedId);
  const currentIndex = set.tasks.findIndex((t) => t.id === selectedId);

  return (
    <main>
      <h1>{set.title}</h1>
      {errorMessage && <div style={{ color: "red", marginBottom: 12 }}>{errorMessage}</div>}
      <div className="progress-container">
        <div className="progress-text">Заполнено: {attempt.answers.length} из {set.tasks.length}</div>
        <progress value={attempt.answers.length} max={set.tasks.length} />
      </div>
      <TaskList 
        tasks={set.tasks} 
        selectedId={selectedId}
        answers={attempt.answers} 
        onSelect={setSelectedId} />
      {currentTask ? (
        <TaskCard 
         task={currentTask} 
         answer={attempt.answers.find((a) => a.taskId === currentTask.id)} 
         onChange={handleSaveAnswer} 
         disabled={isPending} />
      ) : (
        <p>Задание не найдено.</p>
      )}
      <div className="controls">
        <button onClick={() => currentIndex > 0 && setSelectedId(set.tasks[currentIndex - 1].id)} disabled={currentIndex <= 0 || isPending} className="btn-secondary">Назад</button>
        <button onClick={() => currentIndex < set.tasks.length - 1 && setSelectedId(set.tasks[currentIndex + 1].id)} disabled={currentIndex === set.tasks.length - 1 || isPending} className="btn-secondary">Далее</button>
        <button onClick={() => handleClearAnswer(selectedId)} className="btn-secondary btn-right" disabled={isPending}>Очистить</button>
        <button onClick={() => setShowReview(true)} className="btn-secondary" disabled={isPending}>Обзор</button>
        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input type="checkbox" checked={demoFail} onChange={(e) => setDemoFail(e.target.checked)} disabled={isPending} /> Ошибка сервера
        </label>
        <button onClick={handleSubmit} className="btn-success" disabled={isPending}>Завершить</button>
      </div>
    </main>
  );
}