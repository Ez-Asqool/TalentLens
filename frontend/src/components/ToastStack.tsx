"use client";

import { Check, CircleAlert, CirclePause, ArrowRight, Users, X, type LucideIcon } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type ReactNode,
} from "react";
import { MAX_VISIBLE_TOASTS, TOAST_ENTER_MILLISECONDS, TOAST_LIFETIME_SECONDS } from "@/lib/constants";
import styles from "./ToastStack.module.css";

// The kinds of the design's Toast Stack: a confirmation, an error, and the notices of a full role,
// a paused role, and anything else.
export type ToastKind = "success" | "error" | "full" | "paused" | "notice";

export type ToastRequest = {
  kind: ToastKind;
  title: string;
  body?: string;
};

type ShownToast = ToastRequest & { id: number };

type ShowToast = (toast: ToastRequest) => void;

const TOAST_ICONS: Record<ToastKind, LucideIcon> = {
  success: Check,
  error: CircleAlert,
  full: Users,
  paused: CirclePause,
  notice: ArrowRight,
};

const LIFETIME_MILLISECONDS = TOAST_LIFETIME_SECONDS * 1000;

// A body that is a link or a path, such as the copied public link, is set in the mono font.
function isAddress(body: string): boolean {
  return /^(https?:\/\/|\/)/.test(body);
}

// How far the bottom stack must rise to sit above the page's floating action bar (D-70): the
// bar's distance from the bottom of the viewport, or 0 when the page has none or hides it.
function floatBarClearance(): number {
  const bar = document.querySelector("[data-float-bar]");
  if (!bar || bar.getClientRects().length === 0) return 0;
  return Math.max(0, window.innerHeight - bar.getBoundingClientRect().top);
}

const ShowToastContext = createContext<ShowToast | null>(null);

// One toast stack for the recruiter pages (UI-B8, UI-B9, D-70). It keeps at most
// MAX_VISIBLE_TOASTS, the newest first; a newer one makes the oldest leave. Placement by width is
// in the CSS module: top centre of the viewport on desktop, bottom of the content below 960px.
export function ToastStackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ShownToast[]>([]);
  const [barClearance, setBarClearance] = useState(0);
  const nextId = useRef(0);

  const showToast = useCallback<ShowToast>((request) => {
    nextId.current += 1;
    const toast = { ...request, id: nextId.current };
    setToasts((shown) => [toast, ...shown].slice(0, MAX_VISIBLE_TOASTS));
    // Measured when a toast is shown: the page's action bar is already on screen by then.
    setBarClearance(floatBarClearance());
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((shown) => shown.filter((toast) => toast.id !== id));
  }, []);

  const stackStyle = { "--tl-toast-bar-clearance": `${barClearance}px` } as CSSProperties;

  return (
    <ShowToastContext.Provider value={showToast}>
      {children}
      <div aria-live="polite" className={styles.stack} style={stackStyle}>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ShowToastContext.Provider>
  );
}

// The time left runs only while the toast is neither hovered nor focused. The progress bar is a
// CSS animation of the same length, paused at the same moments, so bar and timer stay together.
function useToastLifetime(isHeld: boolean, onExpire: () => void) {
  const remaining = useRef(LIFETIME_MILLISECONDS);

  useEffect(() => {
    if (isHeld) return;
    const startedAt = Date.now();
    const timer = setTimeout(onExpire, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt));
    };
  }, [isHeld, onExpire]);
}

function ToastItem({ toast, onDismiss }: { toast: ShownToast; onDismiss: (id: number) => void }) {
  const [isHovered, setIsHovered] = useState(false);
  const [hasFocus, setHasFocus] = useState(false);
  const isHeld = isHovered || hasFocus;
  const dismissThis = useCallback(() => onDismiss(toast.id), [onDismiss, toast.id]);
  useToastLifetime(isHeld, dismissThis);

  const Icon = TOAST_ICONS[toast.kind];
  const timing = {
    "--tl-toast-enter": `${TOAST_ENTER_MILLISECONDS}ms`,
    "--tl-toast-lifetime": `${LIFETIME_MILLISECONDS}ms`,
  } as CSSProperties;

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setHasFocus(false);
  }

  // No exit animation: a toast leaves at once (owner decision, Day 18; no exit constant exists).
  return (
    <div
      role={toast.kind === "error" ? "alert" : "status"}
      data-held={isHeld || undefined}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setHasFocus(true)}
      onBlur={handleBlur}
      className={`${styles.toast} ${styles[toast.kind]}`}
      style={timing}
    >
      <span className={styles.icon}>
        <Icon aria-hidden="true" size={14} />
      </span>
      <span className={styles.text}>
        <span className={styles.title}>{toast.title}</span>
        {toast.body && (
          <span className={`${styles.body} ${isAddress(toast.body) ? styles.address : ""}`}>{toast.body}</span>
        )}
      </span>
      <button
        type="button"
        onClick={dismissThis}
        aria-label="Dismiss notification"
        title="Dismiss notification"
        className={styles.dismiss}
      >
        <X aria-hidden="true" size={14} />
      </button>
      <span aria-hidden="true" data-testid="toast-progress" className={styles.progress} />
    </div>
  );
}

export function useShowToast(): ShowToast {
  const showToast = useContext(ShowToastContext);
  if (!showToast) throw new Error("useShowToast must be used inside ToastStackProvider.");
  return showToast;
}
