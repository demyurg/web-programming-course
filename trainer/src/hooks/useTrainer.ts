
import { useState } from "react";
import type { Answer, TrainingSet } from "../domain";
import { isAnswerFilled, calculateProgress } from "../domain";

import {
  loadAvailableSets,
  createAttempt,
  loadAttempt,
  saveAnswer,
  deleteAnswer,
  submitAttempt,
  loadResult,
  ApiError,
} from "../api/trainerApi";

import type {
  ApiConnection,
  ModuleInfo,
  ServerAttempt,
  ServerResult,
} from "../api/trainerApi";

export function useTrainer() {
  const [connection, setConnection] = useState<ApiConnection | null>(null);
  const [modules, setModules] = useState<ModuleInfo[]>([]);
  const [connected, setConnected] = useState(false);

  const [attempt, setAttempt] = useState<ServerAttempt | null>(null);
  const [result, setResult] = useState<ServerResult | null>(null);

  const [isActionLoading, setIsActionLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [retry, setRetry] = useState<(() => Promise<void>) | null>(null);

  // Общая обработка запросов
  async function run(
    action: () => Promise<void>,
    repeat = action
  ) {
    setIsActionLoading(true);
    setErrorMessage(null);
    setSuccessMessage("");
    setRetry(null);

    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setErrorMessage(
          "Неверный или истёкший код доступа. Введите код заново."
        );
      } else {
        setErrorMessage(
          e instanceof Error ? e.message : "Ошибка запроса"
        );

        setRetry(() => () => run(repeat));
      }
    } finally {
      setIsActionLoading(false);
    }
  }

  // Подключение к серверу
  async function connectAction(address: string, accessCode: string) {
    const newConnection: ApiConnection = {
      address: address.trim().replace(/\/+$/, ""),
      accessCode: accessCode.trim(),
    };

    setConnection(null);
    setConnected(false);
    setModules([]);
    setAttempt(null);
    setResult(null);

    await run(async () => {
      const available = await loadAvailableSets(newConnection);

      setConnection(newConnection);
      setModules(available.sets);

      // Восстановление существующей попытки
      if (available.currentAttemptId !== null) {
        let restored: ServerAttempt;

        try {
          restored = await loadAttempt(
            newConnection,
            available.currentAttemptId
          );
        } catch (e) {
          if (e instanceof ApiError && e.status === 401) {
            throw e;
          }

          throw new Error(
            "Не удалось восстановить попытку: " +
            (e instanceof Error ? e.message : "Ошибка запроса")
          );
        }

        setAttempt(restored);
        setConnected(true);

        if (restored.status === "submitted") {
          setResult(
            await loadResult(newConnection, restored.id)
          );
        }

        setSuccessMessage("Попытка восстановлена.");
      } else {
        setConnected(true);
        setSuccessMessage("Подключение выполнено.");
      }
    });
  }

  // Запуск выбранного модуля
  async function startAction(setId: string) {
    if (!connection || !connected || attempt) return;
    if (!modules.some(module => module.id === setId)) return;

    await run(async () => {
      const created = await createAttempt(connection, setId);

      setAttempt(created);
      setResult(null);
      setSuccessMessage("Попытка создана.");
    });
  }

  // Сохранение ответа
  async function saveAnswerAction(
    answer: Answer,
    demoFail = false
  ) {
    if (!connection || !attempt) return;
    if (attempt.status === "submitted") return;
    if (!isAnswerFilled(answer)) return;

    const save = async (fail = false) => {
      const updated = await saveAnswer(
        connection,
        attempt.id,
        answer,
        fail
      );

      setAttempt(updated);
      setSuccessMessage("Ответ сохранён сервером.");
    };

    await run(() => save(demoFail), () => save());
  }

  // Удаление ответа
  async function clearAnswerAction(taskId: string) {
    if (!connection || !attempt) return;
    if (attempt.status === "submitted") return;

    await run(async () => {
      const updated = await deleteAnswer(
        connection,
        attempt.id,
        taskId
      );

      setAttempt(updated);
      setSuccessMessage("Ответ удалён сервером.");
    });
  }

  // Завершение попытки
  async function submitAction() {
    if (!connection || !attempt) return;
    if (attempt.status === "submitted") return;

    await run(async () => {
      const res = await submitAttempt(
        connection,
        attempt.id
      );

      setAttempt({ ...attempt, status: "submitted" });
      setResult(res);
      setSuccessMessage("Попытка отправлена.");
    });
  }

  // Возврат к экрану подключения
  function disconnectAction() {
    if (isActionLoading) return;

    setConnection(null);
    setConnected(false);
    setModules([]);
    setAttempt(null);
    setResult(null);
    setErrorMessage(null);
    setSuccessMessage("");
    setRetry(null);
  }

  // Данные выбранного модуля
  const set: TrainingSet | null = attempt
    ? {
        id: attempt.setId,
        title:
          modules.find(module => module.id === attempt.setId)?.title
          ?? "Учебный модуль",
        tasks: attempt.tasks,
      }
    : null;

  // Производные данные
  const answersRecord: Record<string, Answer> = Object.fromEntries(
    (attempt?.answers || []).map(a => [a.taskId, a])
  );

  const tasks = set?.tasks || [];

  const progress = set
    ? calculateProgress(set, attempt?.answers || [])
    : { answered: 0, total: 0 };

  const missingTasks = tasks.filter(t =>
    !answersRecord[t.id] ||
    !isAnswerFilled(answersRecord[t.id])
  );

  return {
    connection,
    connected,
    modules,
    set,
    attempt,
    result,
    answersRecord,
    tasks,
    progress,
    missingTasks,
    isActionLoading,
    errorMessage,
    successMessage,
    retry,
    connect: connectAction,
    disconnect: disconnectAction,
    start: startAction,
    saveAnswer: saveAnswerAction,
    clearAnswer: clearAnswerAction,
    submit: submitAction,
  };
}
