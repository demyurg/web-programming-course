import { useState, useEffect, useCallback } from 'react';
import {
  getSet,
  createAttempt,
  saveAnswer,
  clearAnswer,
  submitAttempt,
  getResult,
  getAttempt,
  type ServerAnswer,
  type ServerAttempt,
  type ServerResult,
} from './api/trainerApi';
import { TaskList } from './components/TaskList';
import { TaskCard } from './components/TaskCard';
import { AnswerInput } from './components/AnswerInput';
import { AttemptReview } from './components/AttemptReview';

// ID модуля (можно получить с сервера через getSets)
const SET_ID = 'web-basics';

type RequestStatus = 'idle' | 'loading' | 'success' | 'error';

export function App() {
  // Состояние данных
  const [tasks, setTasks] = useState<any[]>([]);
  const [setTitle, setSetTitle] = useState('');
  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<ServerResult | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | undefined>();
  const [viewMode, setViewMode] = useState<'task' | 'review'>('task');

  // Состояния запросов
  const [loadStatus, setLoadStatus] = useState<RequestStatus>('idle');
  const [saveStatus, setSaveStatus] = useState<RequestStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string>('');

  // Загрузка модуля при старте
  useEffect(() => {
    async function loadData() {
      setLoadStatus('loading');
      try {
        const setData = await getSet(SET_ID);
        setTasks(setData.tasks);
        setSetTitle(setData.title);
        setLoadStatus('success');
      } catch (error) {
        setErrorMessage('Не удалось загрузить модуль. Убедитесь, что сервер запущен.');
        setLoadStatus('error');
      }
    }
    loadData();
  }, []);

  // Создание попытки
  const startAttempt = useCallback(async () => {
    setLoadStatus('loading');
    try {
      const newAttempt = await createAttempt(SET_ID);
      setAttempt(newAttempt);
      setSelectedTaskId(tasks.length > 0 ? tasks[0].id : undefined);
      setLoadStatus('success');
    } catch (error) {
      setErrorMessage('Не удалось создать попытку.');
      setLoadStatus('error');
    }
  }, [tasks]);

  // Сохранение ответа
  const handleSaveAnswer = useCallback(
    async (answer: ServerAnswer) => {
      if (!attempt) return;
      
      setSaveStatus('loading');
      try {
        const updatedAttempt = await saveAnswer(attempt.id, answer.taskId, answer);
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
        const updatedAttempt = await clearAnswer(attempt.id, taskId);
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
    
    const unansweredCount = tasks.filter((task) => {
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
      await submitAttempt(attempt.id);
      const attemptResult = await getResult(attempt.id);
      setResult(attemptResult);
      setAttempt((prev) => (prev ? { ...prev, status: 'submitted' } : null));
      setSaveStatus('success');
    } catch (error) {
      setErrorMessage('Не удалось завершить попытку.');
      setSaveStatus('error');
    }
  }, [attempt, tasks]);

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

  // Экран выбора попытки (если ещё не создана)
  if (!attempt) {
    return (
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
        <h1>{setTitle}</h1>
        <p>Загружено заданий: {tasks.length}</p>
        <button
          onClick={startAttempt}
          disabled={loadStatus === 'loading'}
          style={{ padding: '12px 24px', fontSize: '16px', cursor: 'pointer' }}
        >
          Начать попытку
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
  const currentTask = tasks.find((t) => t.id === selectedTaskId);
  const currentAnswer = attempt.answers.find((a) => a.taskId === selectedTaskId);
  const isSubmitted = attempt.status === 'submitted';
  const canEdit = !isSubmitted && saveStatus !== 'loading';

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <header style={{ borderBottom: '2px solid #eee', paddingBottom: '10px', marginBottom: '20px' }}>
        <h1 style={{ margin: 0 }}>{setTitle}</h1>
        <p style={{ margin: '5px 0 0', color: '#666' }}>
          Попытка: {attempt.id} | Ответов: {attempt.answers.length} из {tasks.length}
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
            tasks={tasks}
            selectedId={selectedTaskId}
            onSelect={setSelectedTaskId}
            answeredIds={attempt.answers.map((a) => a.taskId)}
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

      {viewMode === 'review' && (
        <AttemptReview
          tasks={tasks}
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