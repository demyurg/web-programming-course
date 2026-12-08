type Props = {
  status: "loading" | "error" | "ready";
  message?: string;
  onRetry?: () => void;
  children?: React.ReactNode;
};

export function ConnectionScreen({ status, message, onRetry, children }: Props) {
  if (status === "ready") return <>{children}</>;

  return (
    <main className="app" role="status" aria-live="polite">
      <h1>Тренажёр</h1>

      {status === "loading" && (
        <div className="banner banner-info">
          <span className="loading" /> Загрузка…
        </div>
      )}

      {status === "error" && (
        <div className="banner banner-error">
          {message ?? "Не удалось связаться с сервером."}
          <span className="spacer" />
          <button className="btn" onClick={onRetry}>
            Повторить
          </button>
        </div>
      )}

      {children}
    </main>
  );
}