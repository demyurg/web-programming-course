import { fetchCatalogAttempt, fetchResult, type ApiConfig, type CatalogAttempt, type ModuleSummary } from "./api/trainerApi";
import type { Attempt, Result } from "./attempt";
import type { TrainingSet } from "./domain";

export type Session = { set: TrainingSet; attempt: Attempt | null; result: Result | null; notice: string | null };

export async function loadSession(config: ApiConfig, modules: ModuleSummary[], currentAttemptId: string | null, selectedId: string): Promise<Session> {
  if (currentAttemptId) {
    let saved: CatalogAttempt;
    try {
      saved = await fetchCatalogAttempt(config, currentAttemptId);
    } catch (error) {
      throw new Error(`Не удалось прочитать текущую попытку. Новая попытка не создавалась. ${error instanceof Error ? error.message : ""}`);
    }
    const module = modules.find(({ id }) => id === saved.setId);
    const set = { id: saved.setId, title: module?.title ?? "Текущая попытка", tasks: saved.tasks };
    const result = saved.status === "submitted" ? await fetchResult(config, set, saved.id) : null;
    return { set, attempt: saved, result, notice: "Подтверждённая попытка восстановлена с сервера." };
  }
  const module = modules.find(({ id }) => id === selectedId);
  if (!module) return { set: { id: "", title: "", tasks: [] }, attempt: null, result: null, notice: "Нет доступных модулей." };
  return { set: { id: module.id, title: module.title, tasks: [] }, attempt: null, result: null, notice: null };
}

export function storeAttemptId(attemptId: string, config: ApiConfig): boolean {
  try {
    window.localStorage.setItem("web-programming-course:trainer:attemptId", attemptId);
    window.localStorage.setItem("web-programming-course:trainer:server", config.baseUrl);
    return true;
  } catch {
    return false;
  }
}
