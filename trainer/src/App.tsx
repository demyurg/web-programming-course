import { useState, useEffect } from "react";
import type { TrainingSet, Task, Answer } from "./domain";
import { TaskList } from "./TaskList";
import { TaskCard } from "./TaskCard";
import * as api from "./api/trainerApi";

export default function App() {
  const searchParams = new URLSearchParams(window.location.search);
  const attemptIdFromUrl = searchParams.get("attemptId");
  const codeFromUrl = searchParams.get("code");

  const [apiUrl, setApiUrl] = useState(() => localStorage.getItem("apiUrl") || "http://localhost:3001");
  const [accessCode, setAccessCode] = useState(() => codeFromUrl || localStorage.getItem("accessCode") || "");
  const [isConnected, setIsConnected] = useState(false);
  const [availableSets, setAvailableSets] = useState<any[]>([]);

  const [trainingSet, setTrainingSet] = useState<TrainingSet | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [selectedId, setSelectedId] = useState("");
  
  const [isLoading, setIsLoading] = useState(true); 
  const [error, setError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    async function init() {
      const codeToUse = codeFromUrl || localStorage.getItem("accessCode");
      
      if (codeToUse) {
        try {
          setIsLoading(true);
          setError(null);
          
          localStorage.setItem("accessCode", codeToUse);

          const data = await api.fetchAvailableSets(apiUrl, codeToUse);
          setAvailableSets(data.sets);
          
          const idToRestore = attemptIdFromUrl || data.currentAttemptId;
          
          if (idToRestore) {
            try {
              const attempt = await api.fetchAttempt(apiUrl, codeToUse, idToRestore);
              setAttemptId(attempt.id);
              setTrainingSet({ id: attempt.setId, title: "Текущий модуль", tasks: attempt.tasks });
              setAnswers(attempt.answers);
              setSelectedId(attempt.tasks[0].id);
              
              window.history.replaceState(null, "", `?attemptId=${attempt.id}&code=${codeToUse}`);

              if (attempt.status === "submitted") {
                const res = await api.fetchResult(apiUrl, codeToUse, idToRestore);
                setResult(res);
                setIsSubmitted(true);
              }
            } catch (e) {
              console.warn("Не удалось восстановить попытку.");
              if (attemptIdFromUrl) {
                window.history.replaceState(null, "", window.location.pathname);
                setError("Попытка не найдена на сервере. Возможно, сервер был перезапущен.");
              }
            }
          }
          setIsConnected(true);
        } catch (err: any) {
          setError("Ошибка подключения: " + err.message);
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    }
    
    init();
  }, []);

  async function startAttempt(setId: string) {
    try {
      setIsLoading(true);
      setError(null);
      const attempt = await api.createAttempt(apiUrl, accessCode, setId);
      setAttemptId(attempt.id);
      setTrainingSet({ id: attempt.setId, title: "Текущий модуль", tasks: attempt.tasks });
      setSelectedId(attempt.tasks[0].id);
      window.history.replaceState(null, "", `?attemptId=${attempt.id}&code=${accessCode}`);
    } catch (err: any) {
      setError("Ошибка старта: " + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSaveAnswer(newAnswer: Answer) {
    if (!attemptId) return;
    try {
      setError(null);
      const filtered = answers.filter((a) => a.taskId !== newAnswer.taskId);
      setAnswers([...filtered, newAnswer]);
      await api.saveAnswer(apiUrl, accessCode, attemptId, newAnswer);
    } catch (err: any) {
      setError("Не удалось сохранить ответ: " + err.message);
    }
  }

  async function handleFinish() {
    if (!attemptId) return;
    try {
      setError(null);
      setIsLoading(true);
      await api.submitAttempt(apiUrl, accessCode, attemptId);
      const res = await api.fetchResult(apiUrl, accessCode, attemptId);
      setResult(res);
      setIsSubmitted(true);
    } catch (err: any) {
      setError("Ошибка при завершении: " + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  // Загрузка
  if (isLoading) {
    return <main className="center-screen"><p>Загрузка тренажёра...</p></main>;
  }

  // Ошибка подключения
  if (error && !isConnected) {
    return (
      <main className="center-screen">
        <h1>Ошибка</h1>
        <div className="error-banner">{error}</div>
        <button className="btn-finish" onClick={() => window.location.reload()}>Повторить</button>
      </main>
    );
  }

  // Экран подключения
  if (!isConnected) {
    return (
      <main className="center-screen">
        <h1>Подключение к тренажёру</h1>
        {error && <div className="error-banner">{error}</div>}
        
        <div className="form-group">
          <label>
            Адрес API
            <input value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} />
          </label>
          <label>
            Код доступа
            <input value={accessCode} onChange={(e) => setAccessCode(e.target.value)} placeholder="DEMO-A6" />
          </label>
          <button 
            className="btn-finish"
            onClick={async () => {
              localStorage.setItem("apiUrl", apiUrl);
              localStorage.setItem("accessCode", accessCode);
              
              try {
                setIsLoading(true);
                setError(null);
                const data = await api.fetchAvailableSets(apiUrl, accessCode);
                setAvailableSets(data.sets);
                setIsConnected(true);
                setIsLoading(false);
              } catch (err: any) {
                setError("Ошибка подключения: " + err.message);
                setIsLoading(false);
              }
            }} 
            disabled={isLoading}
          >
            {isLoading ? "Подключение..." : "Подключиться"}
          </button>
        </div>
      </main>
    );
  }

  // Выбор модуля
  if (isConnected && !attemptId) {
    return (
      <main className="center-screen" style={{ justifyContent: "flex-start", paddingTop: "40px" }}>
        <h1>Доступные модули</h1>
        {error && <div className="error-banner">{error}</div>}
        
        <div className="module-list">
          {availableSets.map((set) => (
            <div key={set.id} className="module-card">
              <div className="module-info">
                <h3>{set.title}</h3>
                <p>Заданий в модуле: {set.taskCount}</p>
              </div>
              <button onClick={() => startAttempt(set.id)} className="btn-secondary">
                Начать
              </button>
            </div>
          ))}
        </div>
      </main>
    );
  }

  if (!trainingSet || !attemptId) return null;

  let selectedTask: Task | undefined = trainingSet.tasks.find(t => t.id === selectedId);
  let currentAnswer: Answer | undefined = answers.find(a => a.taskId === selectedId);

  // Результат
  if (isSubmitted && result) {
    return (
      <main style={{ maxWidth: "800px", margin: "0 auto", padding: "20px" }}>
        <div className="result-header">
          <h1>{trainingSet.title}</h1>
          <div className="result-score">
            Баллы: {result.score !== null ? result.score : '—'} из {result.maxScore}
          </div>
          <div className="result-status">
            Статус: {result.status === 'pending-review' ? 'Ожидает ручной проверки' : 'Оценено'}
          </div>
        </div>

        <div className="review-list">
          {trainingSet.tasks.map((task) => {
            const item = result.items.find((i: any) => i.taskId === task.id);
            let badgeClass = "status-unanswered";
            let statusText = "Нет ответа";
            
            if (item) {
              if (item.status === "correct") { badgeClass = "status-correct"; statusText = "Верно"; }
              else if (item.status === "incorrect") { badgeClass = "status-incorrect"; statusText = "Неверно"; }
              else if (item.status === "pending-review") { badgeClass = "status-pending"; statusText = "Ожидает проверки"; }
            }

            return (
              <div key={task.id} className="review-card">
                <p><strong>{task.id}</strong>: {task.prompt}</p>
                <div>
                  <span className={`status-badge ${badgeClass}`}>{statusText}</span>
                  {item && item.score !== null && (
                    <span style={{ marginLeft: "10px", color: "#6d665e" }}>Оценка: {item.score}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        
        <div style={{ textAlign: "center", marginTop: "20px" }}>
          <button 
            onClick={() => {
              localStorage.removeItem("accessCode");
              window.location.href = window.location.pathname;
            }} 
            className="btn-finish"
          >
            Начать заново
          </button>
        </div>
      </main>
    );
  }

  // Прохождение
  return (
    <main>
      <h1>{trainingSet.title}</h1>
      {error && <p className="missed-warning">Ошибка: {error}</p>}
      <div className="task-layout">
        <TaskList tasks={trainingSet.tasks} selectedId={selectedId} onSelect={setSelectedId} />
        <div>
          {selectedTask ? (
            <TaskCard
              task={selectedTask}
              answer={currentAnswer}
              onAnswerChange={handleSaveAnswer} 
              onClear={() => {}} 
              disabled={isLoading}
            />
          ) : <p>Задание не найдено.</p>}
          <div className="action-buttons">
            <button onClick={handleFinish} className="btn-finish" disabled={isLoading}>
              {isLoading ? "Отправка..." : "Завершить попытку"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}