import type {
    ApiAttempt,
    ApiSet,
    ApiResult
} from "./api/trainerApi";

const CACHE_KEY = "trainer.cachedAttempt";
const SAVE_ENABLED_KEY = "trainer.saveLocally";

export type CachedAttempt = {
    set: ApiSet;
    attempt: ApiAttempt;
    result: ApiResult | null;
};

//проверка состояния галочки
export function isLocalSaveEnabled(): boolean {
    return localStorage.getItem(SAVE_ENABLED_KEY) === "true";
}

//сохранение состояния галочки
export function setLocalSaveEnabled(enabled: boolean): void {
    localStorage.setItem(SAVE_ENABLED_KEY, String(enabled));

    if (!enabled) {
        clearCachedAttempt();
    }
}

//сохранение попытки
export function saveCachedAttempt(data: CachedAttempt): void {
    if (!isLocalSaveEnabled()) return;

    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
}

//восстановление попытки
export function readCachedAttempt(): CachedAttempt | null {
    if (!isLocalSaveEnabled()) return null;

    try {
        const data = localStorage.getItem(CACHE_KEY);

        return data ? JSON.parse(data) : null;
    } catch {
        return null;
    }
}

//удаление сохранённой попытки
export function clearCachedAttempt(): void {
    localStorage.removeItem(CACHE_KEY);
}
