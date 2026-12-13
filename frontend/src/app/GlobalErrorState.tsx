import { RefreshCw, TriangleAlert } from "lucide-react";

// "Something went wrong" for app/global-error.tsx, the last resort when the root layout itself
// fails (NFR-26). That page replaces the root layout, so nothing the layout loads is there: no
// tokens.css, no globals.css, no next/font, no CSS modules of the shared StateBlock, no providers.
// The page-level state block is drawn again here with plain class names and the styles below.
// Every value is a literal copy of a token in src/styles/tokens.css (named in the comment beside
// it); the fonts fall back to the system fonts of --tl-font-sans. Same copy as
// components/UnexpectedErrorState, with Try again only.
export const GLOBAL_ERROR_STYLES = `
body {
  margin: 0;
  background: #FCEFE5; /* --tl-canvas (--tl-bg-app) */
  color: #1C1B19; /* --tl-ink */
  font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; /* --tl-font-sans without its web font */
  font-size: 15px; /* --tl-body-size */
  line-height: 24px; /* --tl-body-lh */
}
.tl-global-error-page {
  display: flex;
  justify-content: center;
  padding: 64px 40px; /* --tl-space-8, --tl-gutter-lg */
}
.tl-global-error-card {
  width: min(560px, 100%); /* --tl-width-form */
}
.tl-global-error-block {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px; /* --tl-space-1_5 */
  width: 100%;
  max-width: 640px; /* --tl-state-width */
  margin: 0 auto;
  padding: 48px 24px; /* --tl-state-pad */
  text-align: center;
  background: #FFFFFF; /* --tl-surface */
  border: 1px solid rgba(150, 96, 56, 0.10); /* --tl-card-edge */
  border-radius: 22px; /* --tl-radius-card */
  box-shadow: 0 1px 2px rgba(150, 80, 40, 0.04), 0 18px 44px -18px rgba(150, 80, 40, 0.22); /* --tl-shadow-card */
}
.tl-global-error-tile {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 48px; /* --tl-state-tile */
  height: 48px;
  border-radius: 14px; /* --tl-radius-xl */
  background: #FCEAEE; /* --tl-error-tint */
  color: #B4233F; /* --tl-error */
}
.tl-global-error-tile svg {
  width: 22px; /* --tl-state-icon */
  height: 22px;
}
.tl-global-error-title {
  margin: 8px 0 0; /* --tl-space-1 */
  font-size: 30px; /* --tl-title-size-sm */
  line-height: 36px; /* --tl-title-lh-sm */
  font-weight: 600;
  letter-spacing: -0.005em; /* --tl-h2-track */
  color: #AE4F1E; /* --tl-accent */
  overflow-wrap: break-word;
  text-wrap: balance;
}
.tl-global-error-text {
  margin: 0;
  max-width: 44ch; /* --tl-state-measure */
  color: #5F5A52; /* --tl-ink-muted */
  text-wrap: balance;
}
.tl-global-error-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 8px; /* --tl-space-1 */
}
.tl-global-error-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px; /* --tl-space-1 */
  height: 40px; /* --tl-control-h */
  padding: 0 18px; /* --tl-button-pad-x */
  border: 1px solid #AE4F1E; /* --tl-accent */
  border-radius: 999px; /* --tl-radius-pill */
  background: #AE4F1E; /* --tl-accent */
  color: #FFFFFF; /* --tl-text-on-accent */
  font-family: inherit;
  font-size: 14px; /* --tl-state-btn-size */
  font-weight: 600;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
}
.tl-global-error-button:hover {
  background: #933F15; /* --tl-accent-hover */
  border-color: #933F15;
}
.tl-global-error-button:focus-visible {
  outline: 2px solid #AE4F1E; /* --tl-focus-outline */
  outline-offset: 2px; /* --tl-focus-offset */
}
@media (max-width: 959px) {
  .tl-global-error-page {
    padding-inline: 24px; /* --tl-gutter-md */
  }
  .tl-global-error-button {
    height: 48px; /* --tl-control-h-lg */
  }
}
@media (max-width: 599px) {
  .tl-global-error-page {
    padding: 40px 20px; /* --tl-space-5, --tl-gutter-sm */
  }
  .tl-global-error-actions {
    align-self: stretch;
  }
  .tl-global-error-button {
    width: 100%;
  }
}
`;

// The page's one h1; the sentence is announced as the state blocks announce errors (isAlert).
export function GlobalErrorState({ retry }: { retry: () => void }) {
  return (
    <main className="tl-global-error-page">
      <div className="tl-global-error-card">
        <section role="alert" className="tl-global-error-block">
          <span className="tl-global-error-tile">
            <TriangleAlert aria-hidden="true" />
          </span>
          <h1 className="tl-global-error-title">Something went wrong</h1>
          <p className="tl-global-error-text">This page couldn’t be loaded. Nothing you’ve saved has been lost.</p>
          <div className="tl-global-error-actions">
            <button type="button" onClick={retry} className="tl-global-error-button">
              <RefreshCw aria-hidden="true" size={16} />
              Try again
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
