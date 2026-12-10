import type { Problem } from "../useRequest";

type ErrorNoticeProps = {
  problem: Problem | null;
  busy: boolean;
  onDismiss: () => void;
};

export default function ErrorNotice({ problem, busy, onDismiss }: ErrorNoticeProps) {
  if (problem === null) return null;
  return (
    <div className="notice" role="alert">
      <p>{problem.message}</p>
      <div className="notice-actions">
        {problem.retry !== undefined && (
          <button type="button" className="primary" onClick={problem.retry} disabled={busy}>
            Повторить
          </button>
        )}
        <button type="button" onClick={onDismiss} disabled={busy}>
          Скрыть
        </button>
      </div>
    </div>
  );
}
