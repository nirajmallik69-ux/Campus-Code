import { createContext, useCallback, useContext, useRef, useState } from "react";
import { CheckCircle as CheckCircle2, XCircle, Info, X } from "@phosphor-icons/react";

const ToastContext = createContext(null);

let idCounter = 0;
const MAX_TOASTS = 2;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toastsRef = useRef([]);
  toastsRef.current = toasts;
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (timers.current[id]) {
      clearTimeout(timers.current[id]);
      delete timers.current[id];
    }
  }, []);

  const push = useCallback(
    (message, type = "info", duration = 3800) => {
      // 1. Deduplication: if exact same message & type is already active, don't spawn duplicate
      const existing = toastsRef.current.find((t) => t.message === message && t.type === type);
      if (existing) {
        // Refresh its timer so it stays visible
        if (timers.current[existing.id]) {
          clearTimeout(timers.current[existing.id]);
        }
        timers.current[existing.id] = setTimeout(() => dismiss(existing.id), duration);
        return existing.id;
      }

      // 2. Cap at MAX_TOASTS to avoid overwhelming stacks or UI collisions
      const id = ++idCounter;
      setToasts((prev) => {
        const trimmed = prev.length >= MAX_TOASTS ? prev.slice(prev.length - (MAX_TOASTS - 1)) : prev;
        return [...trimmed, { id, message, type }];
      });

      timers.current[id] = setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss]
  );

  const toast = {
    success: (message) => push(message, "success"),
    error: (message) => push(message, "error"),
    info: (message) => push(message, "info")
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-viewport" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.type === "success" && <CheckCircle2 size={18} color="var(--success)" />}
            {t.type === "error" && <XCircle size={18} color="var(--danger)" />}
            {t.type === "info" && <Info size={18} color="var(--accent)" />}
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", padding: 0 }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}
