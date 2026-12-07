import { useReducer, useState } from "react";
import type { Answer, TrainingSet } from "./domain";
import { calculateProgress, isAnswered } from "./domain";
import { attemptReducer, initialAttemptState } from "./attempt";
import { AttemptReview } from "./AttemptReview";
import { ResultView } from "./ResultView";
import { TaskCard } from "./TaskCard";
import { TaskList } from "./TaskList";
import {
    configureApi, createAttempt, deleteAnswer, getAttempt, getAvailableSets, getResult, putAnswer, submitAttempt,
    type AvailableSet, type ServerAttempt, type ServerResult,
} from "./trainerApi";

export function App() {
    const [module, setModule] = useState<TrainingSet | null>(null);
    const [serverAttempt, setServerAttempt] = useState<ServerAttempt | null>(null);
    const [result, setResult] = useState<ServerResult | null>(null);
    const [state, dispatch] = useReducer(attemptReducer, initialAttemptState);
    const [address, setAddress] = useState("http://localhost:3001");
    const [code, setCode] = useState("");
    const [catalog, setCatalog] = useState<AvailableSet[]>([]);
    const [connected, setConnected] = useState(false);
    const [restoreBlocked, setRestoreBlocked] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [retry, setRetry] = useState<(() => Promise<void>) | null>(null);
    const [demoFailure, setDemoFailure] = useState(false);

    async function run(operation: () => Promise<void>) {
        setBusy(true);
        setError(null);
        try {
            await operation();
            setRetry(null);
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "Неизвестная ошибка запроса.");
            setRetry(() => operation);
        } finally {
            setBusy(false);
        }
    }

    function showAttempt(attempt: ServerAttempt, taskId: string) {
        const selected = catalog.find((set) => set.id === attempt.setId);
        setModule({ id: attempt.setId, title: selected?.title ?? "Выбранный модуль", tasks: attempt.tasks });
        dispatch({ type: "setLoaded", tasks: attempt.tasks });
        setServerAttempt(attempt);
        dispatch({ type: "restored", draft: {
            version: 1, setId: attempt.setId, taskId,
            answers: attempt.answers, status: attempt.status,
        } });
    }

    function connect() {
        setConnected(false);
        setNotice(null);
        setCatalog([]);
        setModule(null);
        setServerAttempt(null);
        setResult(null);
        setRestoreBlocked(false);
        void run(async () => {
            configureApi(address, code);
            const received = await getAvailableSets();
            setCatalog(received.sets);
            setConnected(true);
            if (received.currentAttemptId) {
                setRestoreBlocked(true);
                const attempt = await getAttempt(received.currentAttemptId);
                if (!received.sets.some((set) => set.id === attempt.setId)) throw new Error("Попытка относится к недоступному модулю.");
                setModule({ id: attempt.setId, title: received.sets.find((set) => set.id === attempt.setId)!.title, tasks: attempt.tasks });
                dispatch({ type: "setLoaded", tasks: attempt.tasks });
                setServerAttempt(attempt);
                dispatch({ type: "restored", draft: { version: 1, setId: attempt.setId, taskId: attempt.tasks[0]?.id ?? "", answers: attempt.answers, status: attempt.status } });
                if (attempt.status === "submitted") setResult(await getResult(attempt.id));
                setRestoreBlocked(false);
                setNotice("Подтверждённая попытка загружена с сервера.");
            }
        });
    }

    function start(set: AvailableSet) {
        void run(async () => {
            const attempt = await createAttempt(set.id);
            if (attempt.setId !== set.id) throw new Error("Сервер вернул попытку другого модуля.");
            setModule({ id: set.id, title: set.title, tasks: attempt.tasks });
            dispatch({ type: "setLoaded", tasks: attempt.tasks });
            setServerAttempt(attempt);
            dispatch({ type: "restored", draft: { version: 1, setId: attempt.setId, taskId: attempt.tasks[0]?.id ?? "", answers: attempt.answers, status: attempt.status } });
            setResult(null);
            setNotice("Попытка создана на сервере.");
        });
    }

    const tasks = module?.tasks ?? [];
    const { answers, currentIndex, status, confirming } = state;
    const currentTask = tasks[currentIndex];
    const currentAnswer = answers.find((answer) => answer.taskId === currentTask?.id);
    const confirmedAnswer = serverAttempt?.answers.find((answer) => answer.taskId === currentTask?.id);
    const currentDirty = JSON.stringify(currentAnswer) !== JSON.stringify(confirmedAnswer);
    const hasUnsaved = tasks.some((task) =>
        JSON.stringify(answers.find((answer) => answer.taskId === task.id)) !==
        JSON.stringify(serverAttempt?.answers.find((answer) => answer.taskId === task.id))
    );
    const progress = module ? calculateProgress(module, answers) : { answered: 0, total: 0 };
    const unanswered = tasks.filter((task) => !isAnswered(task, answers.find((answer) => answer.taskId === task.id)));
    const unansweredIds = new Set(unanswered.map((task) => task.id));

    function clearAnswer(taskId: string) {
        if (!serverAttempt) return;
        dispatch({ type: "answerCleared", taskId });
        const id = serverAttempt.id;
        void run(async () => {
            const confirmed = await deleteAnswer(id, taskId);
            showAttempt(confirmed, currentTask?.id ?? tasks[0]?.id ?? "");
            setNotice(`Сервер подтвердил очистку ответа ${taskId}.`);
        });
    }

    function changeAnswer(answer: Answer) {
        setError(null);
        setRetry(null);
        dispatch({ type: "answerChanged", answer });
    }

    function saveAnswer(answer: Answer) {
        if (!serverAttempt) return;
        const id = serverAttempt.id;
        let failOnce = demoFailure;
        setDemoFailure(false);
        void run(async () => {
            const injectFailure = failOnce;
            failOnce = false;
            const confirmed = await putAnswer(id, answer, injectFailure);
            showAttempt(confirmed, currentTask?.id ?? tasks[0]?.id ?? "");
            setNotice(`Сервер подтвердил ответ ${answer.taskId}.`);
        });
    }

    function finish() {
        if (!serverAttempt) return;
        const id = serverAttempt.id;
        void run(async () => {
            const received = await submitAttempt(id);
            setResult(received);
            setServerAttempt({ ...serverAttempt, status: "submitted" });
            dispatch({ type: "submitted" });
            setNotice("Сервер подтвердил завершение попытки.");
        });
    }

    return (
        <main>
            <h1>{module?.title ?? "Тренажёр веб-программирования"}</h1>
            <section aria-label="Подключение к серверу">
                <h2>Подключение</h2>
                <label>Адрес API <input value={address} disabled={busy} onChange={(event) => { setAddress(event.target.value); setConnected(false); setModule(null); setServerAttempt(null); }} /></label>
                <label>Код доступа <input value={code} disabled={busy} onChange={(event) => { setCode(event.target.value); setConnected(false); setModule(null); setServerAttempt(null); }} /></label>
                <button type="button" disabled={busy} onClick={connect}>Подключиться</button>
            </section>
            {notice && <p role="status">{notice}</p>}
            {error && <section className="storage-warning" role="alert">
                <p>Ошибка: {error} Действие не подтверждено сервером.</p>
                {retry && <button type="button" disabled={busy} onClick={() => void run(retry)}>Повторить запрос</button>}
            </section>}
            {busy && <p role="status">Идёт запрос к серверу…</p>}
            {connected && !serverAttempt && <section aria-label="Доступные модули">
                <h2>Доступные модули</h2>
                {restoreBlocked ? <p role="alert">Не удалось прочитать текущую попытку. Повторите подключение; новая попытка не будет выдана за продолжение.</p> :
                    catalog.length ? <ul>{catalog.map((set) => <li key={set.id}>{set.title} — заданий: {set.taskCount} <button type="button" disabled={busy} onClick={() => start(set)}>Начать модуль</button></li>)}</ul> : <p>Нет доступных модулей.</p>}
            </section>}
            {module && serverAttempt && <>
                <p>Количество заданий: {tasks.length}</p>
                <p aria-live="polite">Прогресс: {progress.answered} из {progress.total}</p>
                {status === "submitted" ? <>
                    <h2>Попытка завершена</h2>
                    <AttemptReview tasks={tasks} answers={answers} submitted onClear={clearAnswer} />
                    {result ? <ResultView result={result} tasks={tasks} /> :
                        <button type="button" disabled={busy} onClick={() => void run(async () => setResult(await getResult(serverAttempt.id)))}>Загрузить результат</button>}
                </> : <>
                    <TaskList tasks={tasks} currentId={currentTask?.id ?? ""} unansweredIds={unansweredIds}
                        onSelect={(id) => dispatch({ type: "moved", index: tasks.findIndex((task) => task.id === id) })} />
                    <section aria-label="Задания без ответа">
                        <h2>Без ответа: {unanswered.length}</h2>
                        {unanswered.length ? <ul>{unanswered.map((task) => <li key={task.id}>{task.prompt}</li>)}</ul> : <p>Все задания заполнены.</p>}
                    </section>
                    {currentTask && <>
                        <p>Задание {currentIndex + 1} из {tasks.length}</p>
                        <TaskCard task={currentTask} answer={currentAnswer} disabled={busy}
                            onAnswerChange={changeAnswer} onAnswerClear={clearAnswer} />
                        <p>{currentDirty ? "Есть изменение без подтверждения сервера." : "Ответ совпадает с подтверждённым сервером."}</p>
                        <label><input type="checkbox" checked={demoFailure} disabled={busy}
                            onChange={(event) => setDemoFailure(event.target.checked)} /> Проверить ошибку сервера при следующем сохранении</label>
                        <button type="button" disabled={busy || !currentDirty || !isAnswered(currentTask, currentAnswer)}
                            onClick={() => { if (currentAnswer) saveAnswer(currentAnswer); }}>Сохранить ответ на сервере</button>
                        <nav className="attempt-actions" aria-label="Навигация по заданиям">
                            <button type="button" disabled={currentIndex === 0 || busy} onClick={() => dispatch({ type: "moved", index: currentIndex - 1 })}>Назад</button>
                            <button type="button" disabled={currentIndex === tasks.length - 1 || busy} onClick={() => dispatch({ type: "moved", index: currentIndex + 1 })}>
                                {isAnswered(currentTask, currentAnswer) ? "Далее" : "Пропустить"}
                            </button>
                        </nav>
                    </>}
                    <AttemptReview tasks={tasks} answers={answers} submitted={false} disabled={busy} onClear={clearAnswer} />
                    {confirming ? <section className="confirmation" aria-label="Подтверждение завершения">
                        <h2>Завершить попытку?</h2>
                        <p>Без ответа: {unanswered.length}. {hasUnsaved ? "Сначала сохраните или очистите неподтверждённые ответы." : "Все локальные изменения подтверждены сервером."}</p>
                        <button type="button" disabled={busy} onClick={() => dispatch({ type: "finishCanceled" })}>Отмена</button>
                        <button type="button" disabled={busy || hasUnsaved} onClick={finish}>Подтвердить завершение</button>
                    </section> : <button type="button" disabled={busy} onClick={() => dispatch({ type: "finishRequested" })}>Завершить попытку</button>}
                </>}
            </>}
        </main>
    );
}
