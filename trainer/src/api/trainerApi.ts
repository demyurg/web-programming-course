import {
  Answer,
  ServerAttempt,
  AttemptResult,
  AvailableSetsResponse,
} from "../domain";

export interface ApiConfig {
  baseUrl: string;
  accessCode: string;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  config: ApiConfig,
  path: string,
  options?: RequestInit,
  simulateFail = false
): Promise<T> {
  const cleanBaseUrl = config.baseUrl.replace(/\/+$/, "");
  const headers: Record<string, string> = {
    "X-Access-Code": config.accessCode,
    ...(options?.headers as Record<string, string>),
  };

  if (options?.body) {
    headers["Content-Type"] = "application/json";
  }

  if (simulateFail) {
    headers["X-Demo-Fail"] = "1";
  }

  const response = await fetch(`${cleanBaseUrl}/api${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetails = `Ошибка сервера (HTTP ${response.status})`;
    let errorCode: string | undefined;

    try {
      const errBody = await response.json();
      if (errBody?.error && typeof errBody.error === "object") {
        errorCode = errBody.error.code;
        if (typeof errBody.error.message === "string") {
          errorDetails = `${errorDetails}: ${errBody.error.message}`;
        }
      } else if (typeof errBody?.error === "string") {
        errorDetails = `${errorDetails}: ${errBody.error}`;
      }
    } catch {

    }

    throw new ApiError(errorDetails, response.status, errorCode);
  }

  return response.json() as Promise<T>;
}

export const trainerApi = {
  getAvailableSets(config: ApiConfig): Promise<AvailableSetsResponse> {
    return request(config, "/available-sets");
  },

  createAttempt(config: ApiConfig, setId: string): Promise<ServerAttempt> {
    return request(config, "/attempts", {
      method: "POST",
      body: JSON.stringify({ setId }),
    });
  },

  getAttempt(config: ApiConfig, attemptId: string): Promise<ServerAttempt> {
    return request(config, `/attempts/${attemptId}`);
  },

  saveAnswer(
    config: ApiConfig,
    attemptId: string,
    answer: Answer,
    simulateFail = false
  ): Promise<ServerAttempt> {
    return request(
      config,
      `/attempts/${attemptId}/answers/${answer.taskId}`,
      {
        method: "PUT",
        body: JSON.stringify(answer),
      },
      simulateFail
    );
  },

  deleteAnswer(
    config: ApiConfig,
    attemptId: string,
    taskId: string,
    simulateFail = false
  ): Promise<ServerAttempt> {
    return request(
      config,
      `/attempts/${attemptId}/answers/${taskId}`,
      {
        method: "DELETE",
      },
      simulateFail
    );
  },

  submitAttempt(
    config: ApiConfig,
    attemptId: string,
    simulateFail = false
  ): Promise<AttemptResult> {
    return request(
      config,
      `/attempts/${attemptId}/submit`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
      simulateFail
    );
  },

  getResult(config: ApiConfig, attemptId: string): Promise<AttemptResult> {
    return request(config, `/attempts/${attemptId}/result`);
  },
};
