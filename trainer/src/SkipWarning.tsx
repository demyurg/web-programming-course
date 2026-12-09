type SkipWarningProps = {
  skippedIds: string[];
  onConfirm: () => void;
  onCancel: () => void;
};

export function SkipWarning({ skippedIds, onConfirm, onCancel }: SkipWarningProps) {
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div
        style={{
          background: "white",
          color: "black",
          padding: 24,
          borderRadius: 8,
          maxWidth: 400,
          boxShadow: "0 4px 6px rgba(0,0,0,0.1)",
        }}
      >
        <h3 style={{ marginTop: 0 }}>Не все задания заполнены</h3>
        <p>Пропущены задания:</p>
        <ul>
          {skippedIds.map((id) => (
            <li key={id}>{id}</li>
          ))}
        </ul>
        <p>Завершить попытку всё равно?</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 16 }}>
          <button
            type="button"
            onClick={onCancel}
            style={{ padding: "8px 16px", cursor: "pointer" }}
          >
            Отмена
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{ padding: "8px 16px", cursor: "pointer", fontWeight: "bold" }}
          >
            Завершить
          </button>
        </div>
      </div>
    </div>
  );
}