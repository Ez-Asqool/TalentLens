"use client";

import { GLOBAL_ERROR_STYLES, GlobalErrorState } from "./GlobalErrorState";

type GlobalErrorPageProps = {
  error: Error & { digest?: string };
  // Next.js gives both. Try again uses retry, as app/error.tsx and (recruiter)/error.tsx do: it
  // asks the server again before it renders again, where reset only renders again.
  reset: () => void;
  retry: () => void;
};

// The last resort: an exception in the root layout itself, which app/error.tsx cannot catch
// because it sits inside that layout. It replaces the layout, so it renders its own html and body
// and brings its own styles (GlobalErrorState). The error is not shown (NFR-26).
export default function GlobalErrorPage({ retry }: GlobalErrorPageProps) {
  return (
    <html lang="en">
      <head>
        <title>TalentLens</title>
        <style>{GLOBAL_ERROR_STYLES}</style>
      </head>
      <body>
        <GlobalErrorState retry={retry} />
      </body>
    </html>
  );
}
