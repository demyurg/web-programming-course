export type ApiConfig = {
  baseUrl: string;
  accessCode: string;
};

export async function request<T>(
  config: ApiConfig,
  path: string,
  init?: RequestInit
): Promise<T> {
  const response = await fetch(`${config.baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Access-Code": config.accessCode,
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}