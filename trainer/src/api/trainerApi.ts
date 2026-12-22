import { type TrainingSet } from '../domain.js';

export type ApiConfig = {
  baseUrl: string;
  accessCode: string;
};

export type AnswerPayload =
  | { taskId: string; kind: 'single-choice'; optionId: string }
  | { taskId: string; kind: 'short-text'; text: string };

export type Attempt = {
  attemptId: string;
  setId: string;
  status: 'draft' | 'submitted' | 'pending-review';
  answers: AnswerPayload[];
  trainingSet?: TrainingSet;
};

export type AvailableSet = {
  id: string;
  title: string;
  taskCount: number;
};

async function request<T>(
  config: ApiConfig,
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${config.baseUrl}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'X-Access-Code': config.accessCode,
      ...options.headers,
    },
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Network error');
    throw new Error(`HTTP ${response.status}: ${errorText}`);
  }

  if (response.status === 204) return null as unknown as T;

  return response.json();
}

function normalizeStatus(raw: string): Attempt['status'] {
  if (raw === 'submitted' || raw === 'pending-review') return raw;
  return 'draft'; 
}


function normalizeAttempt(raw: any): Attempt {
  const attemptId = raw.attemptId ?? raw.id ?? raw.attempt_id;
  if (!attemptId) {
    throw new Error('Сервер не вернул ID попытки. Ключи: ' + Object.keys(raw).join(', '));
  }

  const tasks = raw.tasks ?? raw.trainingSet?.tasks ?? [];

  return {
    attemptId,
    setId: raw.setId ?? raw.set_id ?? '',
    status: normalizeStatus(raw.status ?? 'draft'),
    answers: raw.answers ?? [],
    trainingSet: {
      id: raw.setId ?? raw.trainingSet?.id ?? '',
      title: raw.trainingSet?.title ?? '',
      tasks,
    },
  };
}

export const trainerApi = {
  getAvailableSets: async (config: ApiConfig) => {
    const raw = await request<any>(config, '/api/available-sets');

    let items: any[] = [];
    if (Array.isArray(raw)) items = raw;
    else if (raw && Array.isArray(raw.sets)) items = raw.sets;
    else if (raw && Array.isArray(raw.availableSets)) items = raw.availableSets;
    else if (raw && Array.isArray(raw.modules)) items = raw.modules;
    else console.warn('⚠️ Неизвестная форма available-sets:', raw);

    return items.map((item: any) => ({
      id: item.id ?? item.setId ?? '',
      title: item.title ?? item.name ?? 'Без названия',
      taskCount: item.taskCount ?? item.tasks ?? item.count ?? 0,
    }));
  },

  createAttempt: async (config: ApiConfig, setId: string) => {
    const raw = await request<any>(config, '/api/attempts', {
      method: 'POST',
      body: JSON.stringify({ setId }),
    });
    return normalizeAttempt(raw);
  },


  getAttempt: async (config: ApiConfig, attemptId: string) => {
    const raw = await request<any>(config, `/api/attempts/${attemptId}`);
    const normalized = normalizeAttempt(raw);
    return { ...normalized, attemptId: normalized.attemptId ?? attemptId };
  },

  saveAnswer: (
    config: ApiConfig,
    attemptId: string,
    taskId: string,
    answer: AnswerPayload
  ) =>
    request(config, `/api/attempts/${attemptId}/answers/${taskId}`, {
      method: 'PUT',
      body: JSON.stringify(answer),
    }),

  deleteAnswer: (config: ApiConfig, attemptId: string, taskId: string) =>
    request(config, `/api/attempts/${attemptId}/answers/${taskId}`, {
      method: 'DELETE',
    }),

  submitAttempt: (config: ApiConfig, attemptId: string) =>
    request<{ status: string }>(config, `/api/attempts/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};