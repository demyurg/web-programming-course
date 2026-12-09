import { useState, useEffect } from "react";
import type { TrainingSet, Answer, ApiAttempt, ApiResult, ApiSet } from "./model/domain";
import { ConnectionScreen } from "./components/ConnectionScreen";
import { ModuleList } from "./components/ModuleList";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";
import {
  getAvailableSets,
  createAttempt,
  getAttempt,
  saveAnswer,
  deleteAnswer,
  submitAttempt,
  getResult,
} from "./api/trainerApi";

type AppScreen = "connection" | "modules" | "attempt" | "result";

type SavedConnection = {
  apiBase: string;
  accessCode: string;
  attemptId: string | null;
};

export default function App() {
  const [screen, setScreen] = useState<AppScreen>("connection");
  const [connection, setConnection] = useState<SavedConnection | null>(null);
  const [sets, setSets] = useState<ApiSet[]>([]);
  const [trainingSet, setTrainingSet] = useState<TrainingSet | null>(null);
  const [attempt, setAttempt] = useState<ApiAttempt | null>(null);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showReview, setShowReview] = useState(false);

  const [isConnecting, setIsConnecting] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Восстановление подключения из localStorage
  useEffect(() => {
    const saved = localStorage.getItem("connection");
    if (saved) {
      try {
        const parsed: SavedConnection = JSON.parse(saved);
        if (parsed.apiBase && parsed.accessCode) {
          setConnection(parsed);
          if (parsed.attemptId) {
            restoreAttempt(parsed);
          } else {
            loadModules(parsed.apiBase, parsed.accessCode);
          }
        }
      } catch {
        localStorage.removeItem("connection");
      }
    }
  }, []);

  async function loadModules(apiBase: string, accessCode: string) {
    setIsConnecting(true);
    setError(null);
    try {
      const response = await getAvailableSets(apiBase, accessCode);
      setSets(response.sets);
      setConnection({ apiBase, accessCode, attemptId: response.currentAttemptId });
      localStorage.setItem("connection", JSON.stringify({ apiBase, accessCode, attemptId: response.currentAttemptId }));
      setScreen("modules");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка подключения");
    } finally {
      setIsConnecting(false);
    }
  }

  async function restoreAttempt(saved: SavedConnection) {
    setIsConnecting(true);
    setError(null);
    try {
      const restored = await getAttempt(saved.apiBase, saved.accessCode, saved.attemptId!);
      setAttempt(restored);
      
      // Загружаем задания из попытки (сервер возвращает tasks внутри Attempt)
      if (restored.tasks) {
        setTrainingSet({
          id: restored.setId,
          title: "Восстановленная попытка",
          tasks: restored.tasks.map((t: any) => ({ ...t, text: t.prompt ?? t.text })),
        });
      }
      
      if (restored.status === "submitted") {
        const res = await getResult(saved.apiBase, saved.accessCode, saved.attemptId!);
        setResult(res);
        setScreen("result");
      } else {
        setScreen("attempt");
      }
    } catch (err) {
      setError("Не удалось восстановить попытку. Начните новую.");
      localStorage.removeItem("connection");
      setConnection(null);
      setScreen("connection");
    } finally {
      setIsConnecting(false);
    }
  }

  async function handleStartAttempt(setId: string) {
    if (!connection) return;
    setIsStarting(true);
    setError(null);
    try {
      const newAttempt = await createAttempt(connection.apiBase, connection.accessCode, setId);
      setAttempt(newAttempt);
      
      // Сервер возвращает tasks внутри Attempt
      if (newAttempt.tasks) {
        setTrainingSet({
          id: newAttempt.setId,
          title: "Попытка",
          tasks: newAttempt.tasks.map((t: any) => ({ ...t, text: t.prompt ?? t.text })),
        });
      }
      
      const updatedConnection = { ...connection, attemptId: newAttempt.id };
      setConnection(updatedConnection);
      localStorage.setItem("connection", JSON.stringify(updatedConnection));
      setScreen("attempt");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка создания попытки");
    } finally {
      setIsStarting(false);
    }
  }

  async function handleAnswerChange(answer: Answer) {
    if (!attempt || !connection) return;
    setIsSaving(true);
    setError(null);
    try {
      const updated = await saveAnswer(
        connection.apiBase,
        connection.accessCode,
        attempt.id,
        answer.taskId,
        answer
      );
      setAttempt(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClearAnswer(taskId: string) {
    if (!attempt || !connection) return;
    setIsSaving(true);
    setError(null);
    try {
      const updated = await deleteAnswer(
        connection.apiBase,
        connection.accessCode,
        attempt.id,
        taskId
      );
      setAttempt(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка очистки");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSubmit() {
    if (!attempt || !connection) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await submitAttempt(connection.apiBase, connection.accessCode, attempt.id);
      setResult(res);
      setAttempt({ ...attempt, status: "submitted" });
      setScreen("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка завершения");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleDisconnect() {
    localStorage.removeItem("connection");
    setConnection(null);
    setSets([]);
    setTrainingSet(null);
    setAttempt(null);
    setResult(null);
    setCurrentIndex(0);
    setShowReview(false);
    setError(null);
    setScreen("connection");
  }

  // ЭКРАН 1: Подключение
  if (screen === "connection") {
    return (
      <ConnectionScreen
        onConnect={loadModules}
        isConnecting={isConnecting}
        error={error}
      />
    );
  }

  // ЭКРАН 2: Список модулей
  if (screen === "modules") {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
        <h1>Доступные модули</h1>
        <button onClick={handleDisconnect} style={{ marginBottom: "20px", padding: "8px 16px", cursor: "pointer" }}>
          Сменить подключение
        </button>
        
        {error && (
          <div style={{ padding: "10px", background: "#ffebee", border: "1px solid #d32f2f", borderRadius: "4px", color: "#d32f2f", marginBottom: "20px" }}>
            {error}
          </div>
        )}
        
        <ModuleList sets={sets} onSelect={handleStartAttempt} isStarting={isStarting} />
      </main>
    );
  }

  // ЭКРАН 3: Результат (попытка завершена)
  if (screen === "result" && attempt && result) {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
        <h1>{trainingSet?.title || "Попытка завершена"}</h1>
        <h2>Результат</h2>
        
        <div style={{ padding: "20px", background: "#e3f2fd", borderRadius: "8px", marginBottom: "20px" }}>
          <p><strong>Статус:</strong> {result.status === "graded" ? "Оценено" : "Ожидает проверки"}</p>
          <p><strong>Балл:</strong> {result.score !== null ? `${result.score} / ${result.maxScore}` : "Ожидает проверки"}</p>
        </div>
        
        <AttemptReview tasks={trainingSet?.tasks || []} answers={attempt.answers} result={result} isSubmitted={true} />
        
        <button onClick={handleDisconnect} style={{ marginTop: "20px", padding: "10px 20px", cursor: "pointer" }}>
          Новое подключение
        </button>
      </main>
    );
  }

  // ЭКРАН 4: Прохождение попытки
  if (!trainingSet || !attempt) {
    return <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}><h1>Загрузка...</h1></main>;
  }

  const currentTask = trainingSet.tasks[currentIndex];
  const currentAnswer = attempt.answers.find((a) => a.taskId === currentTask?.id);

  return (
    <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
      <h1>{trainingSet.title}</h1>
      
      {error && (
        <div style={{ padding: "10px", background: "#ffebee", border: "1px solid #d32f2f", borderRadius: "4px", color: "#d32f2f", marginBottom: "20px" }}>
          {error}
        </div>
      )}
      
      <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: "30px" }}>
        <aside>
          <h2>Список заданий</h2>
          <TaskList
            tasks={trainingSet.tasks}
            currentIndex={currentIndex}
            onSelect={setCurrentIndex}
            answers={attempt.answers}
          />
        </aside>

        <section>
          <h2>Задание {currentIndex + 1} из {trainingSet.tasks.length}</h2>
          
          {currentTask && (
            <TaskCard
              task={currentTask}
              answer={currentAnswer}
              onAnswerChange={handleAnswerChange}
              onClearAnswer={() => handleClearAnswer(currentTask.id)}
              disabled={false}
              isSaving={isSaving}
              error={error}
              onRetry={() => currentAnswer && handleAnswerChange(currentAnswer)}
            />
          )}

          <div style={{ marginTop: "20px", display: "flex", gap: "10px" }}>
            <button onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))} disabled={currentIndex === 0} style={{ padding: "10px 20px", cursor: "pointer" }}>Назад</button>
            <button onClick={() => setCurrentIndex(Math.min(trainingSet.tasks.length - 1, currentIndex + 1))} disabled={currentIndex === trainingSet.tasks.length - 1} style={{ padding: "10px 20px", cursor: "pointer" }}>Далее</button>
            <button onClick={() => setShowReview(!showReview)} style={{ padding: "10px 20px", marginLeft: "auto", cursor: "pointer" }}>{showReview ? "К заданиям" : "Обзор"}</button>
            <button onClick={handleSubmit} disabled={isSubmitting} style={{ padding: "10px 20px", cursor: "pointer", background: "#4caf50", color: "white", border: "none" }}>
              {isSubmitting ? "Завершение..." : "Завершить"}
            </button>
          </div>
        </section>
      </div>

      {showReview && (
        <div style={{ marginTop: "30px" }}>
          <AttemptReview tasks={trainingSet.tasks} answers={attempt.answers} result={null} isSubmitted={false} />
        </div>
      )}
    </main>
  );
}