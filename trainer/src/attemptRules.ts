import { type Answer, updateAnswer } from './domain.js';
import { type Attempt } from './api/trainerApi.js';

export type AttemptStatus = 'draft' | 'submitted';

export type AttemptState = {
  status: AttemptStatus;
  answers: Answer[];
  selectedTaskId: string | undefined;
  viewMode: 'task' | 'review';
};

export type AttemptAction =
  | { type: 'SET_ANSWER'; answer: Answer }
  | { type: 'CLEAR_ANSWER'; taskId: string }
  | { type: 'SUBMIT' }
  | { type: 'SELECT_TASK'; taskId: string }
  | { type: 'SET_VIEW_MODE'; mode: 'task' | 'review' }
  | { type: 'SYNC_FROM_SERVER'; attempt: Attempt };

export function attemptReducer(state: AttemptState, action: AttemptAction): AttemptState {
  if (
    state.status === 'submitted' &&
    action.type !== 'SELECT_TASK' &&
    action.type !== 'SET_VIEW_MODE' &&
    action.type !== 'SYNC_FROM_SERVER'
  ) {
    return state;
  }

  switch (action.type) {
    case 'SET_ANSWER':
      console.log("1")
      return {
        ...state,
        answers: updateAnswer(state.answers, action.answer),
      };
    case 'CLEAR_ANSWER':
      console.log("2")
      return {
        ...state,
        answers: state.answers.filter((a) => a.taskId !== action.taskId),
      };
    case 'SUBMIT':
      console.log("3")
      return { ...state, status: 'submitted', viewMode: 'review' };
    case 'SELECT_TASK':
      console.log("4")
      return { ...state, selectedTaskId: action.taskId, viewMode: 'task' };
    case 'SET_VIEW_MODE':
      console.log("5")
      return { ...state, viewMode: action.mode };
    case 'SYNC_FROM_SERVER': {
  const tasks = action.attempt.trainingSet?.tasks ?? [];
  const serverStatus = action.attempt.status;
  return {
    ...state,
    answers: action.attempt.answers ?? [],
    status: serverStatus === 'submitted' ? 'submitted' : 'draft',
    viewMode: serverStatus === 'submitted' ? 'review' : 'task',
    selectedTaskId: state.selectedTaskId ?? tasks[0]?.id,
  };
}
    default:
      return state;
  }
}

export function canEdit(state: AttemptState): boolean {
  return state.status === 'draft';
}