import React, { createContext, useCallback, useContext, useState } from 'react';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  kind: ToastKind;
}

const ToastCtx = createContext<(message: string, kind?: ToastKind) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, kind: ToastKind = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  return (
    <ToastCtx.Provider value={showToast}>
      {children}
      <div className="no-print fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-50 flex flex-col gap-2 pointer-events-none max-w-sm">
        {toasts.map((t) => {
          const border =
            t.kind === 'success'
              ? 'border-emerald-500'
              : t.kind === 'error'
              ? 'border-rose-500'
              : 'border-[#F5B700]';
          return (
            <div
              key={t.id}
              className={`pointer-events-auto bg-[#141619] text-white text-xs sm:text-sm font-semibold px-4 py-3 rounded-2xl shadow-xl border-l-4 ${border}`}
            >
              {t.message}
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}
