"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App error boundary:", error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle size={28} />
      </div>
      <h2 className="text-lg font-medium text-ink">Что-то пошло не так</h2>
      <p className="mt-1 max-w-md text-sm text-ink-muted">
        Произошла непредвиденная ошибка. Попробуйте повторить действие.
      </p>
      <button onClick={reset} className="gc-btn-primary mt-4">
        <RotateCcw size={16} /> Повторить
      </button>
    </div>
  );
}
