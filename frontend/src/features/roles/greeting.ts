import {
  GREETING_AFTERNOON_START_HOUR,
  GREETING_EVENING_START_HOUR,
  GREETING_MORNING_START_HOUR,
} from "@/lib/constants";

// The dashboard greeting (S1-B18, D-66). It runs in the browser only: the name is never sent or
// logged (S1-B17).

export type TimeOfDay = "morning" | "afternoon" | "evening";

// The local hour, 0 to 23. Evening runs from GREETING_EVENING_START_HOUR until the next morning.
export function timeOfDay(hour: number): TimeOfDay {
  if (hour >= GREETING_MORNING_START_HOUR && hour < GREETING_AFTERNOON_START_HOUR) return "morning";
  if (hour >= GREETING_AFTERNOON_START_HOUR && hour < GREETING_EVENING_START_HOUR) return "afternoon";
  return "evening";
}

// The first word of the full name, or null for an account without one (S1-E22).
export function firstNameOf(fullName: string | null): string | null {
  const firstWord = fullName?.trim().split(/\s+/)[0];
  return firstWord ? firstWord : null;
}

export function greetingFor(now: Date, fullName: string | null): string {
  const firstName = firstNameOf(fullName);
  if (firstName === null) return "Welcome back";
  return `Good ${timeOfDay(now.getHours())}, ${firstName}`;
}
