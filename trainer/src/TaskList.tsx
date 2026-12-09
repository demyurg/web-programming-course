import type { Task, Answer } from "./domain";
import { TaskCard } from "./TaskCard";

type TaskListProps = {
  task: Task;
  answer: Answer | undefined;
  onAnswerChange: (answer: Answer) => void;
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
  canGoPrev: boolean;
  canGoNext: boolean;
  currentIndex: number;
  total: number;
  loading: boolean;
};

export function TaskList({
  task,
  answer,
  onAnswerChange,
  onPrev,
  onNext,
  onFinish,
  canGoPrev,
  canGoNext,
  currentIndex,
  total,
  loading,
}: TaskListProps) {
  return (
    <div>
      <h2>
        Задание {currentIndex + 1} из {total}
      </h2>
      <TaskCard task={task} answer={answer} onChange={onAnswerChange} />
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button
          type="button"
          onClick={onPrev}
          disabled={!canGoPrev || loading}
          style={{ padding: "8px 16px", cursor: canGoPrev && !loading ? "pointer" : "not-allowed" }}
        >
          ← Назад
        </button>
        {canGoNext ? (
          <button
            type="button"
            onClick={onNext}
            disabled={loading}
            style={{ padding: "8px 16px", cursor: !loading ? "pointer" : "not-allowed" }}
          >
            Далее →
          </button>
        ) : (
          <button
            type="button"
            onClick={onFinish}
            disabled={loading}
            style={{
              padding: "8px 16px",
              cursor: !loading ? "pointer" : "not-allowed",
              fontWeight: "bold",
            }}
          >
            Завершить
          </button>
        )}
      </div>
      {loading && <p style={{ color: "#666", marginTop: 8 }}>Сохранение...</p>}
    </div>
  );
}