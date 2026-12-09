export type AttemptRef = {
  baseUrl: string;
  setId: string;
  attemptId: string;
};

const REF_KEY = "trainer-a6-attempt-ref";

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function readAttemptRef(baseUrl: string): AttemptRef | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (
      typeof obj.baseUrl !== "string" ||
      typeof obj.setId !== "string" ||
      typeof obj.attemptId !== "string"
    ) {
      return null;
    }
    if (normalizeBaseUrl(obj.baseUrl) !== normalizeBaseUrl(baseUrl)) {
      return null;
    }
    return {
      baseUrl: normalizeBaseUrl(obj.baseUrl),
      setId: obj.setId,
      attemptId: obj.attemptId,
    };
  } catch {
    return null;
  }
}

export function writeAttemptRef(ref: AttemptRef): void {
  try {
    localStorage.setItem(
      REF_KEY,
      JSON.stringify({
        baseUrl: normalizeBaseUrl(ref.baseUrl),
        setId: ref.setId,
        attemptId: ref.attemptId,
      }),
    );
  } catch {
    // игнорируем ошибки квоты хранилища
  }
}

export function clearAttemptRef(): void {
  try {
    localStorage.removeItem(REF_KEY);
  } catch {
    // игнорируем
  }
}
