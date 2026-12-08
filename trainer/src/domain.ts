export interface Option {
  id: string;
  label: string;
}

export interface BaseTask {
  id: string;
  prompt: string;
  topic: string;
  code?: string;
}

export interface SingleChoiceTask extends BaseTask {
  kind: 'single-choice';
  options: Option[];
}

export interface ShortTextTask extends BaseTask {
  kind: 'short-text';
}

export type Task = SingleChoiceTask | ShortTextTask;


export interface TrainingSet {
  id: string;
  title: string;
  tasks: Task[];
}

export interface SingleChoiceAnswer {
  taskId: string;
  kind: 'single-choice';
  optionId: string;
}

export interface ShortTextAnswer {
  taskId: string;
  kind: 'short-text';
  text: string;
}

export type Answer = SingleChoiceAnswer | ShortTextAnswer;

export function findTaskById(tasks: readonly Task[], id: string): Task | undefined {
  return tasks.find((task) => task.id === id);
}

export function filterTasksByTopic(tasks: readonly Task[], topic: string): Task[] {
  const lowerTopic = topic.toLowerCase();
  return tasks.filter((task) => task.topic.toLowerCase().includes(lowerTopic));
}

export interface ProgressResult {
  filled: number;
  total: number;
}

export function isAnswerFilled(
  answer: Answer | undefined
): boolean {
  if (!answer) return false;

  if (answer.kind === "short-text") {
    return answer.text.trim().length > 0;
  }

  if (answer.kind === "single-choice") {
    return !!answer.optionId;
  }

  return false;
}

export function calculateProgress(set: TrainingSet, answers: readonly Answer[]): ProgressResult {
  const total = set.tasks.length;
  if (total === 0) {
    return { filled: 0, total: 0 };
  }

  let filled = 0;

  for (const task of set.tasks) {
    const answer = answers.find((ans) => ans.taskId === task.id);

    if (answer && answer.kind === task.kind) {
      if (answer.kind === 'single-choice' && task.kind === 'single-choice') {
        const optionExists = task.options.some((opt) => opt.id === answer.optionId);
        if (optionExists) {
          filled++;
        }
      } else if (answer.kind === 'short-text' && task.kind === 'short-text') {
        if (answer.text.trim().length > 0) {
          filled++;
        }
      }
      
    }
  }

  return { filled, total };
}

export interface AttemptState {
  answers: readonly Answer[];
  isSubmitted: boolean;
}

export type AttemptUpdateResult =
  | { ok: true; state: AttemptState }
  | { ok: false; message: string };
  
export function updateTaskAnswer(state: AttemptState, newAnswer: Answer): AttemptUpdateResult {
  if (state.isSubmitted) {
    return { ok: false, message: "Попытка уже завершена. Изменения запрещены." };
  }

  const exists = state.answers.some((a) => a.taskId === newAnswer.taskId);
  const nextAnswers = exists
    ? state.answers.map((a) => (a.taskId === newAnswer.taskId ? newAnswer : a))
    : [...state.answers, newAnswer];

  return { ok: true, state: { ...state, answers: nextAnswers } };
}

export function clearTaskAnswer(state: AttemptState, taskId: string): AttemptUpdateResult {
  if (state.isSubmitted) {
    return { ok: false, message: "Попытка уже завершена. Удаление запрещено." };
  }

  const nextAnswers = state.answers.filter((a) => a.taskId !== taskId);
  return { ok: true, state: { ...state, answers: nextAnswers } };
}

export function submitAttempt(state: AttemptState): AttemptState {
  return { ...state, isSubmitted: true };
}

export type ViewMode =
  | { kind: 'task'; taskId: string }
  | { kind: 'overview' };

export type RequestState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success' }
  | { status: 'error'; message: string };

export interface ServerAttempt {
  id: string;
  setId: string;
  status: 'in-progress' | 'submitted';
  tasks: Task[];
  answers: Answer[];
}

export interface TaskEvaluation {
  taskId: string;
  status: 'correct' | 'incorrect' | 'unanswered' | 'pending-review';
  score: number | null;
  maxScore: number;
  feedback?: string;
}

export interface AttemptResult {
  attemptId: string;
  status: 'graded' | 'pending-review';
  score: number | null;
  maxScore: number;
  items?: TaskEvaluation[];
}

export interface AvailableSetSummary {
  id: string;
  title: string;
  taskCount: number;
}

export interface AvailableSetsResponse {
  sets: AvailableSetSummary[];
  currentAttemptId: string | null;
}
