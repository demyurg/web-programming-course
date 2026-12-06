import type {
    ApiAttempt,
    ApiSet,
    ApiResult
} from "./api/trainerApi";

const CACHE_KEY = "trainer.cachedAttempt";
const SAVE_ENABLED_KEY = "trainer.saveLocally";

export type CachedAttempt = {
    apiUrl: string;
    accessCodeHash: string;
    set: ApiSet;
    attempt: ApiAttempt;
    result: ApiResult | null;
};

//нормализация адреса сервера
function normalizeUrl(url: string): string {
    return url.trim().replace(/\/+$/, "");
}

//получение хеша кода доступа
async function hashAccessCode(code: string): Promise<string> {
    const data = new TextEncoder().encode(code.trim());
    const hash = await crypto.subtle.digest("SHA-256", data);

    return Array.from(new Uint8Array(hash))
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
}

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
export async function saveCachedAttempt(
    apiUrl: string,
    accessCode: string,
    data: {
        set: ApiSet;
        attempt: ApiAttempt;
        result: ApiResult | null;
    }
): Promise<void> {
    if (!isLocalSaveEnabled()) return;

    const cached: CachedAttempt = {
        apiUrl: normalizeUrl(apiUrl),
        accessCodeHash: await hashAccessCode(accessCode),
        ...data
    };

    if (!isLocalSaveEnabled()) return;

    localStorage.setItem(CACHE_KEY, JSON.stringify(cached));
}

//восстановление попытки
export async function readCachedAttempt(
    apiUrl: string,
    accessCode: string
): Promise<CachedAttempt | null> {
    if (!isLocalSaveEnabled()) return null;

    try {
        const data = localStorage.getItem(CACHE_KEY);

        if (!data) return null;

        const cached: CachedAttempt = JSON.parse(data);

        if (cached.apiUrl !== normalizeUrl(apiUrl)) {
            return null;
        }

        if (cached.accessCodeHash !== await hashAccessCode(accessCode)) {
            return null;
        }

        return cached;
    } catch {
        return null;
    }
}

//удаление сохранённой попытки
export function clearCachedAttempt(): void {
    localStorage.removeItem(CACHE_KEY);
}