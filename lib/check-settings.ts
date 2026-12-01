/**
 * Whether Daybook adds a "Check <student>" reminder before each class, and when. Saved on the account
 * (user_metadata.check_reminders) so it follows you between devices. An account that never chose keeps
 * the old behaviour (on, 22:30) so nothing disappears; new sign-ups are created with it off.
 * Held here as plain module state so the pure schedule code (lib/teaching.ts) works the same in the
 * browser and in the server routes that send push and Android reminders.
 */
export type CheckSettings = { on: boolean; time: string };

export const DEFAULT_CHECK_TIME = "22:30";
export const CHECK_SETTINGS_KEY = "check_reminders";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Reads the saved value from user_metadata; anything unreadable falls back to the old default. */
export function parseCheckSettings(raw: unknown): CheckSettings {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  if (!o) return { on: true, time: DEFAULT_CHECK_TIME };
  return {
    on: o.on !== false && o.on !== "false",
    time: typeof o.time === "string" && TIME_RE.test(o.time) ? o.time : DEFAULT_CHECK_TIME,
  };
}

let current: CheckSettings = { on: true, time: DEFAULT_CHECK_TIME };
const listeners = new Set<() => void>();

export const getCheckSettings = () => current;

export function setCheckSettings(next: CheckSettings) {
  if (next.on === current.on && next.time === current.time) return;
  current = { on: next.on, time: next.time };
  listeners.forEach((f) => f());
}

export function subscribeCheckSettings(f: () => void) {
  listeners.add(f);
  return () => {
    listeners.delete(f);
  };
}
