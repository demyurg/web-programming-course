export type Connection = {
  baseUrl: string; 
  code: string;
};

export const DEFAULT_API_URL = "http://localhost:3001";

export function normalizeBaseUrl(input: string): string | undefined {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+$/i.test(trimmed)) return undefined;
  return trimmed;
}