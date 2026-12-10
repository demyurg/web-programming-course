import { calculateProgress, isAnswered } from "./domain";
import { ConnectionPanel } from "./components/ConnectionPanel";
import { DraftReview } from "./components/DraftReview";
import { ModulePicker } from "./components/ModulePicker";
import { SubmittedOverview } from "./components/SubmittedOverview";
import { TaskForm } from "./components/TaskForm";
import { TaskList } from "./components/TaskList";
import { useTrainerSession } from "./hooks/useTrainerSession";

export default function App() {
    const session = useTrainerSession();
    const {
        attempt,
        dispatch,
        trainingSet,
        availableSets,
        selectedSetId,
        setSelectedSetId,
        connection,
        setConnection,
        apiState,
        apiError,
        failedAction,
        isBusy,
        screen,
        setScreen,
        storageWarning,
        pendingCount,
    } = session;
    const { answers, confirmedAnswers, pendingChanges, currentIndex, status } = attempt;

    const currentTask = trainingSet.tasks[currentIndex];
    const currentAnswer = currentTask
        ? answers.find((answer) => answer.taskId === currentTask.id)
        : undefined;
    const progress = calculateProgress(trainingSet, answers);
    const unansweredTasks = trainingSet.tasks.filter(
        (task) => !isAnswered(answers.find((answer) => answer.taskId === task.id)),
    );

    return (
        <main className="app-shell">
            <header className="page-header">
                <a className="brand" href="#main" aria-label="Тренажёр — к содержимому">
                    <span className="brand-mark" aria-hidden="true">&lt;/&gt;</span>
                    <span>Тренажёр</span>
                </a>
                <span className="header-note">Практика веб-разработки</span>
            </header>

            {apiState === "catalog" ? (
                <ModulePicker
                    sets={availableSets}
                    selectedSetId={selectedSetId}
                    isBusy={isBusy}
                    error={apiError}
                    storageWarning={storageWarning}
                    onSelect={setSelectedSetId}
                    onStart={() => void session.startAttempt(selectedSetId)}
                    onChangeConnection={session.disconnect}
                />
            ) : apiState !== "ready" ? (
                <ConnectionPanel
                    connection={connection}
                    apiState={apiState}
                    error={apiError}
                    isBusy={isBusy}
                    storageWarning={storageWarning}
                    onChange={setConnection}
                    onConnect={() => void session.loadSession()}
                />
            ) : (
                <>
                    <section className="intro" id="main" aria-labelledby="set-title">
                        <div className="intro-copy">
                            <p className="eyebrow">Учебный API</p>
                            <h1 id="set-title">{trainingSet.title}</h1>
                            <p className="intro-description">
                                Неподтверждённый ввод остаётся доступен до подтверждения; ответы и результат берутся с сервера.
                            </p>
                        </div>
                        <div className="count-card" aria-label={`Прогресс: ${progress.answered} из ${progress.total}`}>
                            <span className="count-value">{progress.answered}/{progress.total}</span>
                            <span className="count-label">заполнено</span>
                        </div>
                    </section>

                    {storageWarning !== null && (
                        <p className="draft-notice" role="status">{storageWarning}</p>
                    )}

                    {status === "submitted" ? (
                        <>
                            <SubmittedOverview
                                trainingSet={trainingSet}
                                result={attempt.result}
                            />
                            <div className="finish-actions">
                                <button
                                    className="secondary-button"
                                    disabled={isBusy}
                                    onClick={session.disconnect}
                                    type="button"
                                >
                                    Сменить сервер
                                </button>
                            </div>
                        </>
                    ) : screen === "draft" ? (
                        <DraftReview
                            trainingSet={trainingSet}
                            answers={answers}
                            pendingCount={pendingCount}
                            isBusy={isBusy}
                            onClearAnswer={session.clearAnswer}
                            onEdit={(index) => {
                                dispatch({ type: "moved", index, maxIndex: trainingSet.tasks.length - 1 });
                                setScreen("questions");
                            }}
                            onReturn={() => setScreen("questions")}
                            onSubmit={() => void session.submitAttempt()}
                        />
                    ) : (
                        <>
                            <section className="progress-section" aria-label="Прогресс попытки">
                                <div className="progress-copy">
                                    <span>Прогресс</span>
                                    <span>{progress.answered} из {progress.total} ответов</span>
                                </div>
                                <progress
                                    aria-label="Заполненные задания"
                                    max={progress.total || 1}
                                    value={progress.answered}
                                />
                            </section>

                            <div className="workspace">
                                <section className="catalog-panel" aria-labelledby="catalog-title">
                                    <div className="section-heading">
                                        <h2 id="catalog-title">Задания</h2>
                                        <span>{trainingSet.tasks.length}</span>
                                    </div>
                                    <TaskList
                                        answers={answers}
                                        currentIndex={currentIndex}
                                        isBusy={isBusy}
                                        onChoose={(index) =>
                                            dispatch({
                                                type: "moved",
                                                index,
                                                maxIndex: trainingSet.tasks.length - 1,
                                            })
                                        }
                                        tasks={trainingSet.tasks}
                                    />
                                </section>

                                <section className="detail-panel" aria-label="Текущее задание" aria-live="polite">
                                    {currentTask ? (
                                        <>
                                            <p className="question-count">
                                                Задание {currentIndex + 1} из {trainingSet.tasks.length}
                                            </p>
                                            <TaskForm
                                                answer={currentAnswer}
                                                isPending={currentTask.id in pendingChanges}
                                                isConfirmed={confirmedAnswers.some(
                                                    (answer) => answer.taskId === currentTask.id,
                                                )}
                                                isBusy={isBusy}
                                                onAnswerChange={(answer) =>
                                                    dispatch({ type: "answerChanged", answer })
                                                }
                                                onSaveAnswer={() =>
                                                    void session.persistPendingChange(currentTask.id)
                                                }
                                                onClearAnswer={() => session.clearAnswer(currentTask.id)}
                                                task={currentTask}
                                            />
                                            <div className="task-navigation">
                                                <button
                                                    disabled={isBusy || currentIndex === 0}
                                                    onClick={() =>
                                                        dispatch({
                                                            type: "moved",
                                                            index: currentIndex - 1,
                                                            maxIndex: trainingSet.tasks.length - 1,
                                                        })
                                                    }
                                                    type="button"
                                                >
                                                    Назад
                                                </button>
                                                <button
                                                    disabled={
                                                        isBusy ||
                                                        currentIndex === trainingSet.tasks.length - 1
                                                    }
                                                    onClick={() =>
                                                        dispatch({
                                                            type: "moved",
                                                            index: currentIndex + 1,
                                                            maxIndex: trainingSet.tasks.length - 1,
                                                        })
                                                    }
                                                    type="button"
                                                >
                                                    {isAnswered(currentAnswer)
                                                        ? "Далее"
                                                        : "Пропустить задание"}
                                                </button>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="empty-state">
                                            <h2>В этом модуле пока нет заданий</h2>
                                        </div>
                                    )}
                                </section>
                            </div>

                            {unansweredTasks.length > 0 && (
                                <section className="skipped-section" aria-labelledby="skipped-title">
                                    <h2 id="skipped-title">Незаполненные задания</h2>
                                    <ul>
                                        {unansweredTasks.map((task) => {
                                            const index = trainingSet.tasks.indexOf(task);
                                            return (
                                                <li key={task.id}>
                                                    <button
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            dispatch({
                                                                type: "moved",
                                                                index,
                                                                maxIndex: trainingSet.tasks.length - 1,
                                                            })
                                                        }
                                                        type="button"
                                                    >
                                                        Задание {index + 1}: {task.topic}
                                                    </button>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            )}

                            <div className="finish-actions">
                                <button
                                    className="primary-button"
                                    disabled={isBusy}
                                    onClick={session.openDraftReview}
                                    type="button"
                                >
                                    Перейти к черновику
                                </button>
                                <button
                                    className="secondary-button"
                                    disabled={isBusy}
                                    onClick={session.disconnect}
                                    type="button"
                                >
                                    Сменить сервер
                                </button>
                            </div>
                        </>
                    )}

                    {apiError !== null && (
                        <section className="draft-notice draft-notice-error" role="alert">
                            <p>{apiError} Введённый ответ остаётся доступен; серверное подтверждение не заявлено.</p>
                            {failedAction && (
                                <button
                                    className="primary-button"
                                    disabled={isBusy}
                                    onClick={() => void session.retryFailedAction()}
                                    type="button"
                                >
                                    Повторить запрос
                                </button>
                            )}
                        </section>
                    )}
                </>
            )}

            <footer className="page-footer">
                <span>Обучение через практику</span>
                <span>Подтверждённые ответы хранятся на сервере</span>
            </footer>
        </main>
    );
}
