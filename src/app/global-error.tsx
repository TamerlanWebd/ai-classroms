"use client";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="ru">
      <body
        style={{
          fontFamily: "Roboto, Arial, sans-serif",
          display: "flex",
          minHeight: "100vh",
          alignItems: "center",
          justifyContent: "center",
          background: "#f1f3f4",
          margin: 0,
        }}
      >
        <div style={{ textAlign: "center", padding: 24 }}>
          <h2 style={{ color: "#202124" }}>Критическая ошибка</h2>
          <p style={{ color: "#5f6368" }}>
            Приложение столкнулось с серьёзной проблемой.
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: 16,
              background: "#1a73e8",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "8px 16px",
              cursor: "pointer",
            }}
          >
            Перезагрузить
          </button>
        </div>
      </body>
    </html>
  );
}
