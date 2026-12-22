import { useState, useEffect, useCallback } from 'react';
import {
  getAvailableSets,
  getSet,
  createAttempt,
  saveAnswer as saveAnswerRequest,
  clearAnswer as clearAnswerRequest,
  submitAttempt,
  getResult,
  getAttempt,
  setApiBaseUrl,
  setAccessCode,
  type ServerAnswer,
  type ServerAttempt,
  type ServerResult,
  type SetSummary,
} from './api/trainerApi';
import { ConnectionScreen } from './components/ConnectionScreen';
import { ModuleList } from './components/ModuleList';
import { TaskList } from './components/TaskList';
import { TaskCard } from './components/TaskCard';
import { AnswerInput } from './components/AnswerInput';
import { AttemptReview } from './components/AttemptReview';

type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

type AppScreen =
  | { type: 'connection' }
  | { type: 'moduleList'; modules: SetSummary[] }
  | { type: 'attempt'; setTitle: string; tasks: any[] };

export function App() {
  // Состояние данных
  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<ServerResult | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>();
  const [viewMode, setViewMode] = useState<'task' | 'review'>('task');

  // Состояния запросов
  const [loadStatus, setLoadStatus] = useState<RequestStatus>('idle');
  const [saveStatus, setSaveStatus] = useState<RequestStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Состояния для L6
  const [screen, setScreen] = useState<AppScreen>({ type: 'connection' });
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Подключение к серверу
  const handleConnect = useCallback(async (apiUrl: string, accessCode: string) => {
    setIsConnecting(true);
    setConnectionError(null);

    try {
      setApiBaseUrl(apiUrl);
      setAccessCode(accessCode);

      const availableSets = await getAvailableSets();

      setScreen({ type: 'moduleList', modules: availableSets.sets });
    } catch (error) {
      setConnectionError(
        error instanceof Error ? error.message : 'Не удалось подключиться к серверу'
      );
    } finally {
      setIsConnecting(false);
    }
  }, []);

  // Выбор модуля и создание попытки
  const handleSelectModule = useCallback(async (setId: string) => {
    setIsCreating(true);
    setErrorMessage('');

    try {
      const setData = await getSet(setId);
      const newAttempt = await createAttempt(setId);

      setAttempt(newAttempt);
      setSelectedTaskId(setData.tasks.length > 0 ? setData.tasks[0].id : undefined);
      setScreen({ type: 'attempt', setTitle: setData.title, tasks: setData.tasks });
      setLoadStatus('success');
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Не удалось создать попытку'
      );
    } finally {
      setIsCreating(false);
    }
  }, []);

  // Сохранение ответа
  const handleSaveAnswer = useCallback(
    async (answer: ServerAnswer) => {
      if (!attempt) return;

      setSaveStatus('loading');
      try {
        const updatedAttempt = await saveAnswerRequest(attempt.id, answer.taskId, answer);
        setAttempt(updatedAttempt);
        setSaveStatus('success');
      } catch (error) {
        setErrorMessage('Не удалось сохранить ответ. Попробуйте ещё раз.');
        setSaveStatus('error');
      }
    },
    [attempt]
  );

  // Очистка ответа
  const handleClearAnswer = useCallback(
    async (taskId: string) => {
      if (!attempt) return;

      setSaveStatus('loading');
      try {
        const updatedAttempt = await clearAnswerRequest(attempt.id, taskId);
        setAttempt(updatedAttempt);
        setSaveStatus('success');
      } catch (error) {
        setErrorMessage('Не удалось очистить ответ.');
        setSaveStatus('error');
      }
    },
    [attempt]
  );

  // Завершение попытки
  const handleSubmit = useCallback(async () => {
    if (!attempt) return;

    if (screen.type !== 'attempt') return;

    const unansweredCount = screen.tasks.filter((task) => {
      const answer = attempt.answers.find((a) => a.taskId === task.id);
      if (!answer) return true;
      if (answer.kind === 'short-text' && answer.text.trim() === '') return true;
      return false;
    }).length;

    if (unansweredCount > 0) {
      if (!window.confirm(`Осталось незаполненных заданий: ${unansweredCount}. Завершить?`)) {
        return;
      }
    }

    setSaveStatus('loading');
    try {
      const attemptResult = await submitAttempt(attempt.id);
      setResult(attemptResult);
      setAttempt((prev) => (prev ? { ...prev, status: 'submitted' } : null));
      setSaveStatus('success');
    } catch (error) {
      setErrorMessage('Не удалось завершить попытку.');
      setSaveStatus('error');
    }
  }, [attempt, screen]);

  // Экран подключения
  if (screen.type === 'connection') {
    return (
      <ConnectionScreen
        onConnect={handleConnect}
        isConnecting={isConnecting}
        error={connectionError}
      />
    );
  }

  // Экран списка модулей
  if (screen.type === 'moduleList') {
    return (
      <ModuleList
        modules={screen.modules}
        onSelect={handleSelectModule}
        isCreating={isCreating}
      />
    );
  }

  // Экран загрузки
  if (loadStatus === 'loading' && !attempt) {
    return <div style={{ padding: '20px' }}>Загрузка модуля...</div>;
  }

  // Экран ошибки загрузки
  if (loadStatus === 'error' && !attempt) {
    return (
      <div style={{ padding: '20px' }}>
        <h2>Ошибка загрузки</h2>
        <p>{errorMessage}</p>
        <button onClick={() => window.location.reload()} style={{ padding: '10px' }}>
          Попробовать снова
        </button>
      </div>
    );
  }

  // Экран результата после завершения
  if (result) {
    return (
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
        <h2>Попытка завершена</h2>
        <p>
          Статус: {result.status === 'graded' ? 'Оценено' : 'Ожидает проверки'}
        </p>
        <p>
          Результат:{' '}
          {result.score !== null ? `${result.score} из ${result.maxScore}` : 'Ожидает проверки'}
        </p>

        <h3>Детализация:</h3>
        <ul style={{ listStyle: 'none', padding: 0 }}>
          {result.items.map((item) => (
            <li
              key={item.taskId}
              style={{
                padding: '12px',
                marginBottom: '8px',
                border: '1px solid #ddd',
                borderRadius: '4px',
              }}
            >
              <strong>{item.taskId}:</strong>{' '}
              {item.status === 'correct' && <span style={{ color: 'green' }}>Верно</span>}
              {item.status === 'incorrect' && <span style={{ color: 'red' }}>Неверно</span>}
              {item.status === 'unanswered' && <span style={{ color: 'gray' }}>Нет ответа</span>}
              {item.status === 'pending-review' && <span style={{ color: 'orange' }}>Ожидает проверки</span>}
              {item.score !== null && <span> ({item.score}/{item.maxScore})</span>}
              {item.feedback && <div style={{ marginTop: '4px', fontStyle: 'italic' }}>{item.feedback}</div>}
            </li>
          ))}
        </ul>

        <button
          onClick={() => window.location.reload()}
          style={{ marginTop: '20px', padding: '10px', cursor: 'pointer' }}
        >
          Начать новую попытку
        </button>
      </div>
    );
  }

  // Основной экран прохождения
  const currentTask = screen.tasks.find((t: any) => t.id === selectedTaskId);
  const currentAnswer = attempt?.answers.find((a) => a.taskId === selectedTaskId);
  const isSubmitted = attempt?.status === 'submitted';
  const canEdit = !isSubmitted && saveStatus !== 'loading';

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <header style={{ borderBottom: '2px solid #eee', paddingBottom: '10px', marginBottom: '20px' }}>
        <h1 style={{ margin: 0 }}>{screen.setTitle}</h1>
        <p style={{ margin: '5px 0 0', color: '#666' }}>
          Попытка: {attempt?.id} | Ответов: {attempt?.answers.length} из {screen.tasks.length}
        </p>
        {errorMessage && (
          <p style={{ color: 'red', margin: '10px 0 0' }}>{errorMessage}</p>
        )}
      </header>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button
          onClick={() => setViewMode('task')}
          style={{ fontWeight: viewMode === 'task' ? 'bold' : 'normal', cursor: 'pointer' }}
        >
          Задание
        </button>
        <button
          onClick={() => setViewMode('review')}
          style={{ fontWeight: viewMode === 'review' ? 'bold' : 'normal', cursor: 'pointer' }}
        >
          Обзор
        </button>
      </div>

      {viewMode === 'task' && currentTask && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px' }}>
          <TaskList
            tasks={screen.tasks}
            selectedId={selectedTaskId}
            onSelect={setSelectedTaskId}
            answeredIds={attempt?.answers.map((a) => a.taskId) || []}
          />
          <div>
            <TaskCard task={currentTask} />
            <AnswerInput
              task={currentTask}
              currentAnswer={currentAnswer}
              canEdit={canEdit}
              onChange={handleSaveAnswer}
              onClear={() => handleClearAnswer(currentTask.id)}
            />
            {saveStatus === 'loading' && (
              <p style={{ color: 'blue', marginTop: '10px' }}>Сохранение...</p>
            )}
          </div>
        </div>
      )}

      {viewMode === 'review' && attempt && (
        <AttemptReview
          tasks={screen.tasks}
          answers={attempt.answers}
          canEdit={canEdit}
          onClear={handleClearAnswer}
          onBackToTask={(id) => {
            setSelectedTaskId(id);
            setViewMode('task');
          }}
        />
      )}

      <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
        <button
          onClick={handleSubmit}
          disabled={!canEdit}
          style={{
            padding: '10px 20px',
            background: '#dc3545',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: canEdit ? 'pointer' : 'not-allowed',
          }}
        >
          Завершить попытку
        </button>
      </div>
    </div>
  );
}