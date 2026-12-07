import { useState } from "react";
import { setApiConfig, getAvailableSets } from "./api/trainerApi";
import type { AvailableSetsResponse } from "./api/trainerApi";
import type { Task } from "./domain";
import TaskNavigation from "./TaskNavigation";
import TaskDetails from "./TaskDetails";
import AttemptReview from "./AttemptReview";
import { findTask, getProgress } from "./domain";
import { useAttempt } from "./useAttempt";

export default function App() {
  const [apiUrl, setApiUrl] = useState("http://localhost:3001");
  const [accessCode, setAccessCode] = useState("");

  const [availableSets, setAvailableSets] =
    useState<AvailableSetsResponse | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [trainingSetTitle, setTrainingSetTitle] = useState("");

  const [hasStartedAttempt, setHasStartedAttempt] = useState(false);

  const [activeSection, setActiveSection] = useState("tasks");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {attempt, saveError, pendingAnswer, handleRetrySave, handleCreateAttempt, handleRestoreAttempt, handleAnswerChange, handleClearAnswer, handleFinish: finishAttempt, result,resultError,isResultLoading, handleRefreshResult} = useAttempt();

  async function handleConnect() {
    try {
      setIsLoading(true);
      setError(null);

      setAvailableSets(null);
      setTasks([]);
      setTrainingSetTitle("");
      setHasStartedAttempt(false);

      setApiConfig(apiUrl, accessCode);

      const data = await getAvailableSets();

      if (data.currentAttemptId) {
        const restoredAttempt = await handleRestoreAttempt(
          data.currentAttemptId
        );

        if (restoredAttempt.status === "in-progress" || restoredAttempt.status === "submitted") {
          const selectedSet = data.sets.find(
            (set) => set.id === restoredAttempt.setId
          );

          setTasks(restoredAttempt.tasks);
          setTrainingSetTitle(selectedSet?.title ?? "");
          setSelectedTaskId(restoredAttempt.tasks[0]?.id ?? null);
          setHasStartedAttempt(true);
        }
      }

      setAvailableSets(data);
    } catch (error) {
      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Не удалось подключиться к серверу");
      }
    } finally {
      setIsLoading(false);
    }
  }

  async function handleStartAttempt(setId: string) {
    try {
      setIsLoading(true);
      setError(null);

      const data = await handleCreateAttempt(setId);

      const selectedSet = availableSets?.sets.find(
        (set) => set.id === setId
      );

      setTasks(data.tasks);
      setTrainingSetTitle(selectedSet?.title ?? "");
      setSelectedTaskId(data.tasks[0]?.id ?? null);
      setActiveSection("tasks");
      setHasStartedAttempt(true);
    } catch (error) {
      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("Не удалось начать попытку");
      }
    } finally {
      setIsLoading(false);
    }
  }

  if (isLoading) {
    return <p>Загрузка...</p>;
  }

  if (!availableSets) {
    return (
      <div>
        <h1>Подключение к серверу</h1>

        <div>
          <label>
            Адрес API:
            <input
              type="text"
              value={apiUrl}
              onChange={(event) => setApiUrl(event.target.value)}
            />
          </label>
        </div>

        <div>
          <label>
            Код доступа:
            <input
              type="text"
              value={accessCode}
              onChange={(event) => setAccessCode(event.target.value)}
            />
          </label>
        </div>

        {error && <p>Ошибка: {error}</p>}

        <button onClick={handleConnect}>
          Подключиться
        </button>
      </div>
    );
  }

  if (!hasStartedAttempt) {
    return (
      <div>
        <h1>Доступные модули</h1>

        {error && <p>Ошибка: {error}</p>}

        {availableSets.sets.map((set) => (
          <div key={set.id}>
            <h2>{set.title}</h2>
            <p>Количество заданий: {set.taskCount}</p>

            <button onClick={() => handleStartAttempt(set.id)}>
              Начать попытку
            </button>
          </div>
        ))}
      </div>
    );
  }

  const unansweredTasks = tasks.filter((task) => {
    const answer = attempt.answers.find(
      (item) => item.taskId === task.id
    );

    if (!answer) {
      return true;
    }

    if (task.kind === "single-choice") {
      return answer.kind !== "single-choice";
    }

    if (answer.kind !== "short-text") {
      return true;
    }

    return answer.text === "";
  });

  function handlePreviousTask() {
    const currentIndex = tasks.findIndex(
      (task) => task.id === selectedTaskId
    );

    if (currentIndex > 0) {
      setSelectedTaskId(tasks[currentIndex - 1].id);
    }
  }

  function handleNextTask() {
    const currentIndex = tasks.findIndex(
      (task) => task.id === selectedTaskId
    );

    if (currentIndex < tasks.length - 1) {
      setSelectedTaskId(tasks[currentIndex + 1].id);
    }
  }

  function handleFinish() {
    if (unansweredTasks.length > 0) {
      const confirmed = window.confirm(
        `Осталось незаполненных заданий: ${unansweredTasks.length}. Завершить попытку?`
      );

      if (!confirmed) {
        return;
      }
    }

    finishAttempt();
  }

  function handleStartNewAttempt() {
    setHasStartedAttempt(false);
    setError(null);
  }

  const selectedTask =
    selectedTaskId !== null
      ? findTask(tasks, selectedTaskId)
      : undefined;

  const progress = getProgress(tasks, attempt.answers);

  let taskContent;

  if (selectedTask) {
    taskContent = (
      <TaskDetails
        task={selectedTask}
        answers={attempt.answers}
        onAnswerChange={handleAnswerChange}
        onClearAnswer={handleClearAnswer}
      />
    );
  } else {
    taskContent = <p>Задание не найдено.</p>;
  }

  function getResultStatus(status: string): string {
    if (status === "correct") {
      return "Правильно";
    }

    if (status === "incorrect") {
      return "Неправильно";
    }

    if (status === "unanswered") {
      return "Нет ответа";
    }

    if (status === "pending-review") {
      return "Ожидает проверки";
    }

    return "Неизвестный статус";
  }

  if (tasks.length === 0) {
    return (
      <div>
        <h1>{trainingSetTitle}</h1>
        <p>В модуле пока нет заданий.</p>
      </div>
    );
  }

  return (
    <div>
      <h1>{trainingSetTitle}</h1>

      {saveError && <p>Ошибка сохранения: {saveError}</p>}

      {pendingAnswer && (
        <button onClick={handleRetrySave}>
          Повторить сохранение
        </button>
      )}

      <p>Количество заданий: {tasks.length}</p>

      {!attempt.submitted && (
        <>
          <p>
            Прогресс: {progress.filled} из {progress.total}
          </p>

          <div className="section-buttons">
            <button
              className={activeSection === "tasks" ? "active" : ""}
              onClick={() => setActiveSection("tasks")}
            >
              Все задания
            </button>

            <button
              className={activeSection === "unanswered" ? "active" : ""}
              onClick={() => setActiveSection("unanswered")}
            >
              Незаполненные ({unansweredTasks.length})
            </button>

            <button
              className={activeSection === "answers" ? "active" : ""}
              onClick={() => setActiveSection("answers")}
            >
              Обзор ответов
            </button>
          </div>

          {activeSection === "tasks" && (
            <>
              <TaskNavigation
                tasks={tasks}
                onTaskSelect={setSelectedTaskId}
              />

              {taskContent}

              <div className="navigation-buttons">
                <button
                  onClick={handlePreviousTask}
                  disabled={selectedTaskId === tasks[0].id}
                >
                  Назад
                </button>

                <button
                  onClick={handleNextTask}
                  disabled={
                    selectedTaskId === tasks[tasks.length - 1].id
                  }
                >
                  Далее
                </button>
              </div>

              <button
                className="finish-button"
                onClick={handleFinish}
              >
                Завершить попытку
              </button>
            </>
          )}

          {activeSection === "unanswered" && (
            <div className="section-content">
              <h2>Незаполненные задания</h2>

              {unansweredTasks.length > 0 ? (
                <ul>
                  {unansweredTasks.map((task) => (
                    <li key={task.id}>
                      <button
                        onClick={() => {
                          setSelectedTaskId(task.id);
                          setActiveSection("tasks");
                        }}
                      >
                        {task.topic}: {task.prompt}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Все задания заполнены!</p>
              )}
            </div>
          )}

          {activeSection === "answers" && (
            <div className="section-content">
              <AttemptReview
                tasks={tasks}
                answers={attempt.answers}
                submitted={attempt.submitted}
                onClearAnswer={handleClearAnswer}
              />
            </div>
          )}
        </>
      )}

      {attempt.submitted && (
        <>
          <h2>Попытка завершена</h2>
          {resultError && <p>Ошибка обновления: {resultError}</p>}

          <button onClick={handleRefreshResult} disabled={isResultLoading}>
            {isResultLoading ? "Обновление..." : "Обновить результат"}
          </button>

          {result && (
            <>
              {result.score !== null ? (
                <p>
                  Ваш результат: {result.score} из {result.maxScore} баллов
                </p>
              ) : (
                <p>Результат ожидает проверки.</p>
              )}

              <h3>Результаты по заданиям</h3>

              {result.items.map((item) => {
                const task = findTask(tasks, item.taskId);

                return (
                  <div key={item.taskId}>
                    <p>
                      {task
                        ? task.prompt
                        : `Задание ${item.taskId}`}
                    </p>

                    <p>
                      Статус: {getResultStatus(item.status)}
                    </p>

                    <p>{item.feedback}</p>
                  </div>
                );
              })}
            </>
          )}

          <button onClick={handleStartNewAttempt}>
            Начать новую попытку
          </button>
        </>
      )}
    </div>
  );
}
