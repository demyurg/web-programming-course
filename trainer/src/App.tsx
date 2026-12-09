import { useState, useEffect } from "react";
import type { TrainingSet, Answer } from "./domain";
import { TaskList } from "./TaskList";
import { Overview } from "./Overview";
import { SkipWarning } from "./SkipWarning";
import {
  fetchSetById,
  createAttempt,
  fetchAttempt,
  saveAnswer,
  submitAttempt,
  fetchResult,
  type ApiAttempt,
  type ApiResult,
} from "./api";

const SET_ID = "web-basics";

type RequestState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success" }
  | { status: "error"; message: string };

export function App() {
  const [set, setSet] = useState<TrainingSet | null>(null);
  const [attempt, setAttempt] = useState<ApiAttempt | null>(null);
  const [result, setResult] = useState<ApiResult | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [requestState, setRequestState] = useState<RequestState>({ status: "idle" });
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [showSkipWarning, setShowSkipWarning] = useState(false);

  useEffect(() => {
    async function loadSet() {
      setRequestState({ status: "loading" });
      try {
        const data = await fetchSetById(SET_ID);
        setSet(data);
        setRequestState({ status: "success" });
      } catch (error) {
        setRequestState({ status: "error", message: "Не удалось загрузить модуль" });
      }
    }
    loadSet();
  }, []);

  useEffect(() => {
    if (attemptId !== null) {
      async function restoreAttempt() {
        try {
          const data = await fetchAttempt(attemptId as string);
          setAttempt(data);
          if (data.status === "submitted") {
            const res = await fetchResult(attemptId as string);
            setResult(res);
          }
        } catch (error) {
          console.error("Не удалось восстановить попытку:", error);
        }
      }
      restoreAttempt();
    }
  }, [attemptId]);

  const handleStartAttempt = async () => {
    if (!set) return;
    setRequestState({ status: "loading" });
    try {
      const data = await createAttempt(set.id);
      setAttempt(data);
      setAttemptId(data.id);
      setRequestState({ status: "success" });
    } catch (error) {
      setRequestState({ status: "error", message: "Не удалось создать попытку" });
    }
  };

  const handleAnswerChange = async (answer: Answer) => {
    if (!attempt || attempt.status === "submitted") return;
    setRequestState({ status: "loading" });
    try {
      const updated = await saveAnswer(attempt.id, answer);
      setAttempt(updated);
      setRequestState({ status: "success" });
    } catch (error) {
      setRequestState({ status: "error", message: "Не удалось сохранить ответ" });
    }
  };

  const getProgress = () => {
    if (!set || !attempt) return { filled: 0, total: 0 };
    const total = set.tasks.length;
    const filled = set.tasks.filter((task) => {
      const ans = attempt.answers.find((a) => a.taskId === task.id);
      if (!ans) return false;
      if (ans.kind === "short-text") return ans.text.trim().length > 0;
      return true;
    }).length;
    return { filled, total };
  };

  const getSkippedIds = () => {
    if (!set || !attempt) return [];
    return set.tasks
      .filter((task) => {
        const ans = attempt.answers.find((a) => a.taskId === task.id);
        if (!ans) return true;
        if (ans.kind === "short-text") return ans.text.trim().length === 0;
        return false;
      })
      .map((task) => task.id);
  };

  const handleFinishClick = () => {
    const skipped = getSkippedIds();
    if (skipped.length > 0) {
      setShowSkipWarning(true);
    } else {
      handleConfirmFinish();
    }
  };

  const handleConfirmFinish = async () => {
    setShowSkipWarning(false);
    if (!attempt) return;
    setRequestState({ status: "loading" });
    try {
      const res = await submitAttempt(attempt.id);
      setResult(res);
      setAttempt((prev) => (prev ? { ...prev, status: "submitted" } : null));
      setRequestState({ status: "success" });
    } catch (error) {
      setRequestState({ status: "error", message: "Не удалось завершить попытку" });
    }
  };

  const handleCancelFinish = () => {
    setShowSkipWarning(false);
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    }
  };

  const handleNext = () => {
    if (set && currentIndex < set.tasks.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handleRestart = () => {
    setAttempt(null);
    setResult(null);
    setCurrentIndex(0);
    setAttemptId(null);
    setRequestState({ status: "idle" });
  };

  if (requestState.status === "loading") {
    return <div style={{ padding: 24, textAlign: "center" }}>Загрузка...</div>;
  }

  if (requestState.status === "error") {
    return (
      <div style={{ padding: 24, textAlign: "center" }}>
        <p>Ошибка: {requestState.message}</p>
        <button onClick={() => setRequestState({ status: "idle" })}>Повторить</button>
      </div>
    );
  }

  if (!set) {
    return <div style={{ padding: 24 }}>Модуль не загружен</div>;
  }

  if (!attempt) {
    return (
      <div style={{ maxWidth: 800, margin: "0 auto", padding: 24 }}>
        <h1>{set.title}</h1>
        <button
          onClick={handleStartAttempt}
          style={{ padding: "12px 24px", fontSize: "1.1em", cursor: "pointer" }}
        >
          Начать попытку
        </button>
      </div>
    );
  }

  const progress = getProgress();
  const isSubmitted = attempt.status === "submitted";

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: 24 }}>
      <h1>{set.title}</h1>

      {/* Прогресс-бар */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span>Прогресс</span>
          <span>
            {progress.filled} из {progress.total}
          </span>
        </div>
        <progress
          value={progress.filled}
          max={progress.total}
          style={{ width: "100%", height: 20 }}
        />
      </div>

      {isSubmitted && result ? (
        <Overview set={set} result={result} onRestart={handleRestart} />
      ) : (
        <TaskList
          task={set.tasks[currentIndex]}
          answer={attempt.answers.find((a) => a.taskId === set.tasks[currentIndex].id)}
          onAnswerChange={handleAnswerChange}
          onPrev={handlePrev}
          onNext={handleNext}
          onFinish={handleFinishClick}
          canGoPrev={currentIndex > 0}
          canGoNext={currentIndex < set.tasks.length - 1}
          currentIndex={currentIndex}
          total={set.tasks.length}
          loading={requestState.status === "loading"}
        />
      )}

      {/* Модальное окно предупреждения */}
      {showSkipWarning && (
        <SkipWarning
          skippedIds={getSkippedIds()}
          onConfirm={handleConfirmFinish}
          onCancel={handleCancelFinish}
        />
      )}
    </div>
  );
}