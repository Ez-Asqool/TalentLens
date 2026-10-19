"use client";

import { Check, type LucideIcon } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./Toast.module.css";

export type ToastMessage = {
  title: string;
  body?: string;
  icon?: LucideIcon;
  // Muted for "turned off" news (Spec 2 design); accent otherwise.
  tone?: "accent" | "muted";
};

type ShowToast = (toast: ToastMessage) => void;

// How long a toast stays, from the Spec 2 designs. Not a design token: a value of this
// component only.
const TOAST_VISIBLE_MILLISECONDS = 3200;

const ToastContext = createContext<ShowToast | null>(null);

// Toasts of the recruiter pages. The provider sits in the recruiter layout, so a toast survives
// a page change (for example "Role deleted" on the dashboard). One toast at a time; a new one
// replaces the last. The region is polite, so screen readers announce the toast.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastMessage & { id: number }) | null>(null);
  const toastId = useRef(0);

  const showToast = useCallback<ShowToast>((message) => {
    toastId.current += 1;
    setToast({ ...message, id: toastId.current });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_VISIBLE_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [toast]);

  const Icon = toast?.icon ?? Check;

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div aria-live="polite" className={styles.region}>
        {toast && (
          <div key={toast.id} role="status" className={styles.toast}>
            <span className={`${styles.icon} ${toast.tone === "muted" ? styles.muted : ""}`}>
              <Icon aria-hidden="true" size={12} />
            </span>
            <span className={styles.text}>
              <span className={styles.title}>{toast.title}</span>
              {toast.body && <span className={styles.body}>{toast.body}</span>}
            </span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error("useToast must be used inside ToastProvider.");
  return showToast;
}
