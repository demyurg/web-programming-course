// Отдельное хранение только attemptId (не ответов). Хранилище может быть недоступно — тогда id просто нет.
const KEY = "trainer.attemptId";

export function readSavedAttemptId(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function saveAttemptId(attemptId: string): void {
  try {
    window.localStorage.setItem(KEY, attemptId);
  } catch {
    // без хранилища восстановление после перезагрузки просто не сработает
  }
}

export function clearSavedAttemptId(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ничего не делаем
  }
}
