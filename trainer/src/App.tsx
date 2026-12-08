import { useState, useEffect } from "react";
import type { TrainingSet, Answer, ApiAttempt, ApiResult } from "./model/domain";
import { TaskList } from "./components/TaskList";
import { TaskCard } from "./components/TaskCard";
import { AttemptReview } from "./components/AttemptReview";
import {
  getSet,
  createAttempt,
  getAttempt,
  saveAnswer,
  deleteAnswer,
  submitAttempt,
  getResult,
} from "./api/trainerApi";

const SET_ID = "web-basics";

type RequestState = {
  status: "idle" | "loading" | "error";
  message: string | null;
};

export default function App() {
  const [trainingSet, setTrainingSet] = useState<TrainingSet | null>(null);
  const [attempt, setAttempt] = useState<ApiAttempt | null>(null);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showReview, setShowReview] = useState(false);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Загрузка модуля при старте
  useEffect(() => {
    loadTrainingSet();
  }, []);

  // Восстановление попытки из localStorage
  useEffect(() => {
    const savedId = localStorage.getItem("attemptId");
    if (savedId) {
      restoreAttempt(savedId);
    }
  }, []);

  async function loadTrainingSet() {
    try {
      const set = await getSet(SET_ID);
      setTrainingSet(set);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Ошибка загрузки модуля");
    }
  }

  async function restoreAttempt(attemptId: string) {
    try {
      const restored = await getAttempt(attemptId);
      setAttempt(restored);
      if (restored.status === "submitted") {
        const res = await getResult(attemptId);
        setResult(res);
      }
    } catch (error) {
      localStorage.removeItem("attemptId");
    }
  }

  async function handleStartAttempt() {
    if (!trainingSet) return;
    try {
      const newAttempt = await createAttempt(trainingSet.id);
      setAttempt(newAttempt);
      localStorage.setItem("attemptId", newAttempt.id);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Ошибка создания попытки");
    }
  }

  async function handleAnswerChange(answer: Answer) {
    if (!attempt) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const updated = await saveAnswer(attempt.id, answer.taskId, answer);
      setAttempt(updated);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Ошибка сохранения");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleClearAnswer(taskId: string) {
    if (!attempt) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const updated = await deleteAnswer(attempt.id, taskId);
      setAttempt(updated);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Ошибка очистки");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSubmit() {
    if (!attempt) return;
    setIsSubmitting(true);
    try {
      const res = await submitAttempt(attempt.id);
      setResult(res);
      setAttempt({ ...attempt, status: "submitted" });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Ошибка завершения");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleNewAttempt() {
    localStorage.removeItem("attemptId");
    setAttempt(null);
    setResult(null);
    setCurrentIndex(0);
    setShowReview(false);
    setLoadError(null);
    setSaveError(null);
  }

  // Экран ошибки загрузки
  if (loadError && !trainingSet) {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
        <h1>Ошибка</h1>
        <div style={{ padding: "20px", background: "#ffebee", border: "1px solid #d32f2f", borderRadius: "8px" }}>
          <p>{loadError}</p>
          <button onClick={loadTrainingSet} style={{ padding: "10px 20px", cursor: "pointer" }}>Повторить</button>
        </div>
      </main>
    );
  }

  // Экран загрузки
  if (!trainingSet) {
    return <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}><h1>Загрузка модуля...</h1></main>;
  }

  // Экран старта (нет попытки)
  if (!attempt) {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
        <h1>{trainingSet.title}</h1>
        <p>Всего заданий: {trainingSet.tasks.length}</p>
        <button onClick={handleStartAttempt} style={{ padding: "15px 30px", fontSize: "18px", cursor: "pointer" }}>
          Начать попытку
        </button>
      </main>
    );
  }

  // Экран результата (попытка завершена)
  if (attempt.status === "submitted" && result) {
    return (
      <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
        <h1>{trainingSet.title}</h1>
        <h2>Попытка завершена</h2>
        
        <div style={{ padding: "20px", background: "#e3f2fd", borderRadius: "8px", marginBottom: "20px" }}>
          <p><strong>Статус:</strong> {result.status === "graded" ? "Оценено" : "Ожидает проверки"}</p>
          <p><strong>Балл:</strong> {result.score !== null ? `${result.score} / ${result.maxScore}` : "Ожидает проверки"}</p>
        </div>
        
        <AttemptReview tasks={trainingSet.tasks} answers={attempt.answers} result={result} isSubmitted={true} />
        
        <button onClick={handleNewAttempt} style={{ marginTop: "20px", padding: "10px 20px", cursor: "pointer" }}>
          Новая попытка
        </button>
      </main>
    );
  }

  // Основной экран прохождения
  const currentTask = trainingSet.tasks[currentIndex];
  const currentAnswer = attempt.answers.find((a) => a.taskId === currentTask?.id);

  return (
    <main style={{ maxWidth: "800px", margin: "40px auto", padding: "0 20px" }}>
      <h1>{trainingSet.title}</h1>
      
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
              error={saveError}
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