"use client";

import { useEffect, useMemo, useState } from "react";
import { parseCubicBezier, parseDurationMs, type Easing } from "@/lib/motionTiming";

// The count-up of the score inside the ring (S5-B25, D-65 amendment): the number rises from `from`
// to `to` over --tl-dur-ring with --tl-ease-ring, the same timing as the ring's fill, and starts
// --tl-stagger × staggerIndex later, as the fill does. It is a text change on each animation frame,
// not an animated CSS property (NFR-28).

type CountUpTiming = { durationMs: number; delayMs: number; ease: Easing };

type CountUpOptions = {
  from: number;
  to: number;
  // False when the ring is drawn full at once (already played, or no fill).
  isAnimated: boolean;
  staggerIndex: number;
  // A new key starts the count again (a new evaluation in the same ring).
  runKey: string;
};

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The final number at once is the safe fallback, but it hides a broken token, so the development
// server says so. Next.js replaces process.env.NODE_ENV when it builds, so a production build
// drops this call; the tests (NODE_ENV "test", where no CSS is loaded) stay quiet.
function warnUnreadableToken(name: string, rawValue: string) {
  if (process.env.NODE_ENV === "development") {
    console.warn(`Score count-up: ${name} could not be read (${JSON.stringify(rawValue)}); the final score is shown at once.`);
  }
}

function readToken<Value>(rootStyle: CSSStyleDeclaration, name: string, parse: (raw: string) => Value | null): Value | null {
  const rawValue = rootStyle.getPropertyValue(name);
  const value = parse(rawValue);
  if (value === null) warnUnreadableToken(name, rawValue);
  return value;
}

// The motion tokens live on :root (tokens.css). Null when any is missing or unreadable, or under
// reduced motion: the number is then final at once.
function readCountUpTiming(staggerIndex: number): CountUpTiming | null {
  if (typeof document === "undefined" || prefersReducedMotion()) return null;
  const rootStyle = getComputedStyle(document.documentElement);
  const durationMs = readToken(rootStyle, "--tl-dur-ring", parseDurationMs);
  const ease = readToken(rootStyle, "--tl-ease-ring", parseCubicBezier);
  const staggerMs = staggerIndex === 0 ? 0 : readToken(rootStyle, "--tl-stagger", parseDurationMs);
  if (durationMs === null || durationMs === 0 || ease === null || staggerMs === null) return null;
  return { durationMs, delayMs: staggerMs * staggerIndex, ease };
}

export function useCountUp({ from, to, isAnimated, staggerIndex, runKey }: CountUpOptions): number {
  // A new evaluation (runKey) restarts the effect below; the timing tokens themselves do not change.
  const timing = useMemo(() => (isAnimated ? readCountUpTiming(staggerIndex) : null), [isAnimated, staggerIndex]);
  const [frame, setFrame] = useState<{ runKey: string; value: number } | null>(null);

  useEffect(() => {
    if (timing === null) return;
    const startedAt = performance.now();
    // The elapsed time is measured on every frame, so a frame after a pause (a hidden tab) jumps
    // straight to where the fill is.
    const step = () => {
      const progress = Math.min(1, Math.max(0, (performance.now() - startedAt - timing.delayMs) / timing.durationMs));
      setFrame({ runKey, value: Math.round(from + (to - from) * timing.ease(progress)) });
      if (progress < 1) frameId = requestAnimationFrame(step);
    };
    let frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [timing, runKey, from, to]);

  if (timing === null) return to;
  return frame?.runKey === runKey ? frame.value : from;
}
