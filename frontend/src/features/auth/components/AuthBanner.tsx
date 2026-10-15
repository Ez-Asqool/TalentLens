import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./AuthBanner.module.css";

type AuthBannerProps = {
  // An error is announced at once (role="alert"); a notice politely (role="status").
  tone: "error" | "notice";
  icon: LucideIcon;
  children: ReactNode;
  action?: ReactNode;
};

// The single message above the form (Spec 1 UI states: auth error, rate limited, session
// expired, unexpected error).
export function AuthBanner({ tone, icon: Icon, children, action }: AuthBannerProps) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`tl-fade-in ${styles.banner} ${styles[tone]}`}
    >
      <span className={styles.iconBox}>
        <Icon aria-hidden="true" size={16} className={styles.icon} />
      </span>
      <div className={styles.body}>
        <p className={styles.text}>{children}</p>
        {action}
      </div>
    </div>
  );
}
