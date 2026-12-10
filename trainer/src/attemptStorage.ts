import type { ApiConnection } from "./api/http";
// Только на время текущей вкладки, чтобы обновление страницы продолжало попытку.
// Ответы и идентификатор попытки получаем с сервера, не из браузерного хранилища.
const KEY = "trainer.a6.connection";
export function readConnection(): ApiConnection | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    return value && typeof value.base === "string" && typeof value.code === "string" ? value : null;
  } catch { return null; }
}
export function saveConnection(connection: ApiConnection): void {
  try { sessionStorage.setItem(KEY, JSON.stringify(connection)); } catch { /* можно подключиться вручную */ }
}
export function clearConnection(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* хранилище недоступно */ }
}