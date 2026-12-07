import type { Answer, Result, ServerAttempt} from "../domain";

let API_URL = "http://localhost:3001";
let accessCode = "";

export function setApiConfig(url: string, code: string) {
  API_URL = url.trim().replace(/\/+$/, "");
  accessCode = code.trim();
}

function getHeaders() {
  return {
    "X-Access-Code": accessCode,
    "Content-Type": "application/json"
  };
}

type TrainingSetInfo = {
  id: string;
  title: string;
  taskCount: number;
};

export type AvailableSetsResponse = {
  sets: TrainingSetInfo[];
  currentAttemptId: string | null;
};

export async function getAvailableSets(): Promise<AvailableSetsResponse> {
  const response = await fetch(`${API_URL}/api/available-sets`, {
    headers: getHeaders()
  });

  if (!response.ok) {
    throw new Error("Не удалось загрузить доступные модули");
  }

  const data: AvailableSetsResponse = await response.json();

  return data;
}

export async function createAttempt(setId: string): Promise<ServerAttempt> {
  const response = await fetch(`${API_URL}/api/attempts`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ setId: setId })
  });

  if (!response.ok) {
    throw new Error("Не удалось создать попытку");
  }

  const data: ServerAttempt = await response.json();

  return data;
}

export async function getAttempt(attemptId: string): Promise<ServerAttempt> {
  const response = await fetch(`${API_URL}/api/attempts/${attemptId}`, {
    headers: getHeaders()
  });

  if (!response.ok) {
    throw new Error("Не удалось загрузить попытку");
  }

  const data: ServerAttempt = await response.json();

  return data;
}

export async function saveAnswer(attemptId: string, answer: Answer): Promise<ServerAttempt> {
  const response = await fetch(`${API_URL}/api/attempts/${attemptId}/answers/${answer.taskId}`,
    {
      method: "PUT",
      headers: getHeaders(),
      body: JSON.stringify(answer)
    }
  );

  if (!response.ok) {
    throw new Error("Не удалось сохранить ответ");
  }

  const data: ServerAttempt = await response.json();

  return data;
}

export async function deleteAnswer(attemptId: string, taskId: string): Promise<ServerAttempt> {
  const response = await fetch(`${API_URL}/api/attempts/${attemptId}/answers/${taskId}`,
    {
      method: "DELETE",
      headers: getHeaders()
    }
  );

  if (!response.ok) {
    throw new Error("Не удалось удалить ответ");
  }

  const data: ServerAttempt = await response.json();

  return data;
}

export async function submitAttempt(attemptId: string): Promise<Result> {
  const response = await fetch(`${API_URL}/api/attempts/${attemptId}/submit`,
    {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify({})
    }
  );

  if (!response.ok) {
    throw new Error("Не удалось завершить попытку");
  }

  const data: Result = await response.json();

  return data;
}

export async function getResult(attemptId: string): Promise<Result> {
  const response = await fetch(`${API_URL}/api/attempts/${attemptId}/result`, {
    headers: getHeaders()
  });

  if (!response.ok) {
    throw new Error("Не удалось загрузить результат попытки");
  }

  const data: Result = await response.json();

  return data;
}
