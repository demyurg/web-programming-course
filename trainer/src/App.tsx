
import { useReducer, useEffect, useState, useRef } from 'react';
import { getUnansweredTaskIds, type TrainingSet } from './domain.js';
import { attemptReducer, type AttemptState } from './attemptRules.js';
import { trainerApi, type AnswerPayload, type ApiConfig, type AvailableSet } from './api/trainerApi.js';
import { ConnectScreen } from './components/ConnectScreen.js';
import { ModuleList } from './components/ModuleList.js';
import { TaskList } from './components/TaskList.js';
import { TaskCard } from './components/TaskCard.js';
import { AnswerInput } from './components/AnswerInput.js';
import { AttemptReview } from './components/AttemptReview.js';

type Screen = 'connect' | 'modules' | 'trainer';

const initialState: AttemptState = {
  status: 'draft',
  answers: [],
  selectedTaskId: undefined,
  viewMode: 'task',
};

export function App() {
  const [state, dispatch] = useReducer(attemptReducer, initialState);


  const [screen, setScreen] = useState<Screen>('connect');

  
  const [apiConfig, setApiConfig] = useState<ApiConfig | null>(null);

  
  const [availableSets, setAvailableSets] = useState<AvailableSet[]>([]);
  const [isLoadingModules, setIsLoadingModules] = useState(false);
  const [modulesError, setModulesError] = useState<string | null>(null);

  
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [trainingSet, setTrainingSet] = useState<TrainingSet | null>(null);

  const initializedRef = useRef(false);


  const currentTask = trainingSet?.tasks.find((t) => t.id === state.selectedTaskId);
  const unansweredIds = trainingSet
    ? getUnansweredTaskIds(trainingSet.tasks, state.answers)
    : [];
  const progress = trainingSet
    ? trainingSet.tasks.length - unansweredIds.length
    : 0;
  const canEdit = state.status === 'draft';

  const handleConnect = async (baseUrl: string, accessCode: string) => {
    const config: ApiConfig = { baseUrl, accessCode };
    setIsLoadingModules(true);
    setModulesError(null);

    try {
      const sets = await trainerApi.getAvailableSets(config);
      setApiConfig(config);
      setAvailableSets(sets);
      setScreen('modules');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Ошибка подключения';
      setModulesError(message);
    } finally {
      setIsLoadingModules(false);
    }
  };

 const handleSelectModule = async (setId: string) => {
  if (!apiConfig) return;
  setIsLoading(true);
  setApiError(null);
  try {
    const attempt = await trainerApi.createAttempt(apiConfig, setId);
    setAttemptId(attempt.attemptId);  // ← теперь это строка, не undefined

    // trainingSet уже собран в normalizeAttempt, но title подставим из availableSets
    const chosen = availableSets.find((s) => s.id === setId);
    const trainingSetData: TrainingSet = {
      ...attempt.trainingSet!,
      title: attempt.trainingSet?.title || chosen?.title || setId,
    };
    setTrainingSet(trainingSetData);

    const attemptWithSet = { ...attempt, trainingSet: trainingSetData };
    dispatch({ type: 'SYNC_FROM_SERVER', attempt: attemptWithSet });
    setScreen('trainer');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ошибка создания попытки';
    setApiError(message);
  } finally {
    setIsLoading(false);
  }
};

  useEffect(() => {
  if (screen !== 'trainer' || initializedRef.current || !apiConfig || !attemptId) return;
  initializedRef.current = true;


  const cfg = apiConfig;
  const aid = attemptId;

  async function restore() {
  setIsLoading(true);
  setApiError(null);
  try {
    const attempt = await trainerApi.getAttempt(cfg, aid);
    const trainingSetData = attempt.trainingSet;
    if (!trainingSetData) throw new Error('Нет данных модуля в ответе сервера');
    setTrainingSet(trainingSetData);
    dispatch({ type: 'SYNC_FROM_SERVER', attempt });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Ошибка восстановления';
    setApiError(message);
  } finally {
    setIsLoading(false);
  }
}

  restore();
}, [screen, apiConfig, attemptId]);

  // === Обработчики ответов ===
  const handleSetAnswer = async (answer: AnswerPayload) => {
    console.log('111')
    console.log(apiConfig)
    console.log()
    if (!apiConfig || !attemptId) return;
    setApiError(null);
    try {
      await trainerApi.saveAnswer(apiConfig, attemptId, answer.taskId, answer);
      dispatch({ type: 'SET_ANSWER', answer });
    } catch (err) {
      setApiError('Не удалось сохранить ответ. Проверьте соединение.');
    }
  };

  const handleClearAnswer = async (taskId: string) => {
    if (!apiConfig || !attemptId) return;
    setApiError(null);
    try {
      await trainerApi.deleteAnswer(apiConfig, attemptId, taskId);
      dispatch({ type: 'CLEAR_ANSWER', taskId });
    } catch (err) {
      setApiError('Не удалось удалить ответ. Проверьте соединение.');
    }
  };

  const handleSubmit = async () => {
    if (!apiConfig || !attemptId) return;
    if (unansweredIds.length > 0) {
      const confirmed = window.confirm(
        `Осталось незаполненных заданий: ${unansweredIds.length}. Завершить попытку?`
      );
      if (!confirmed) return;
    }
    setIsSubmitting(true);
    setApiError(null);
    try {
      await trainerApi.submitAttempt(apiConfig, attemptId);
      dispatch({ type: 'SUBMIT' });
    } catch (err) {
      setApiError('Не удалось завершить попытку. Проверьте соединение.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetry = () => {
    setAttemptId(null);
    setTrainingSet(null);
    setScreen('connect');
    initializedRef.current = false;
  };

  // === ЭКРАН ПОДКЛЮЧЕНИЯ ===
  if (screen === 'connect') {
    return (
      <ConnectScreen
        onConnect={handleConnect}
        error={modulesError}
        isLoading={isLoadingModules}
      />
    );
  }

  // === ЭКРАН СПИСКА МОДУЛЕЙ ===
  if (screen === 'modules') {
    return (
      <ModuleList
        sets={availableSets}
        onSelect={handleSelectModule}
        isLoading={isLoadingModules}
        error={modulesError}
      />
    );
  }

  // === ЭКРАН ЗАГРУЗКИ ===
  if (isLoading) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Загрузка...</div>;
  }

  // === КРИТИЧЕСКАЯ ОШИБКА ===
  if (apiError && !trainingSet) {
    return (
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <p style={{ color: '#c62828' }}>Ошибка: {apiError}</p>
        <button onClick={handleRetry} style={{ padding: '10px 20px', cursor: 'pointer' }}>
          Вернуться к подключению
        </button>
      </div>
    );
  }

  if (!trainingSet) {
    return <div style={{ padding: '20px', textAlign: 'center' }}>Не удалось загрузить модуль.</div>;
  }

  // === ЭКРАН ЗАВЕРШЁННОЙ ПОПЫТКИ ===
  if (state.status === 'submitted') {
    return (
      <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
        <h2>Попытка завершена!</h2>
        <p>ID попытки: {attemptId}</p>
        <p>Прогресс: {progress} из {trainingSet.tasks.length}</p>
        <AttemptReview
          tasks={trainingSet.tasks}
          answers={state.answers}
          canEdit={false}
          onClear={handleClearAnswer}
          onBackToTask={(id) => dispatch({ type: 'SELECT_TASK', taskId: id })}
        />
        <button onClick={handleRetry} style={{ marginTop: '20px', padding: '10px 20px', cursor: 'pointer' }}>
          Вернуться к списку модулей
        </button>
      </div>
    );
  }
console.log('🔍 DEBUG status:', state.status, 'canEdit:', canEdit, 'attemptId:', attemptId);

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottom: '2px solid #eee',
          paddingBottom: '10px',
          marginBottom: '20px',
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>{trainingSet.title}</h1>
          <p style={{ margin: '5px 0 0', color: '#666' }}>
            Прогресс: {progress} из {trainingSet.tasks.length}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={() => dispatch({ type: 'SET_VIEW_MODE', mode: 'task' })}
            style={{ fontWeight: state.viewMode === 'task' ? 'bold' : 'normal', cursor: 'pointer' }}
          >
            Задание
          </button>
          <button
            onClick={() => dispatch({ type: 'SET_VIEW_MODE', mode: 'review' })}
            style={{ fontWeight: state.viewMode === 'review' ? 'bold' : 'normal', cursor: 'pointer' }}
          >
            Обзор ({state.answers.length}/{trainingSet.tasks.length})
          </button>
        </div>
      </header>

      {apiError && (
        <div
          style={{
            padding: '10px',
            background: '#ffebee',
            color: '#c62828',
            borderRadius: '4px',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{apiError}</span>
          <button onClick={() => setApiError(null)} style={{ cursor: 'pointer' }}>
            Закрыть
          </button>
        </div>
      )}

      <main>
        {state.viewMode === 'task' ? (
          <>
            <TaskList
              tasks={trainingSet.tasks}
              selectedId={state.selectedTaskId}
              onSelect={(id) => dispatch({ type: 'SELECT_TASK', taskId: id })}
              unansweredIds={unansweredIds}
            />
            {currentTask && (
              <div style={{ marginTop: '20px', padding: '16px', border: '1px solid #ccc', borderRadius: '8px' }}>
                <TaskCard task={currentTask} />
                <AnswerInput
                  task={currentTask}
                  currentAnswer={state.answers.find((a) => a.taskId === currentTask.id)}
                  canEdit={canEdit}
                  onChange={handleSetAnswer}
                  onClear={() => handleClearAnswer(currentTask.id)}
                />
              </div>
            )}
          </>
        ) : (
          <AttemptReview
            tasks={trainingSet.tasks}
            answers={state.answers}
            canEdit={canEdit}
            onClear={handleClearAnswer}
            onBackToTask={(id) => dispatch({ type: 'SELECT_TASK', taskId: id })}
          />
        )}

        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            style={{
              padding: '10px 20px',
              background: '#dc3545',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: isSubmitting ? 'not-allowed' : 'pointer',
              opacity: isSubmitting ? 0.6 : 1,
            }}
          >
            {isSubmitting ? 'Завершение...' : 'Завершить попытку'}
          </button>
        </div>
      </main>
    </div>
  );
}