"use client";
import { useSyncExternalStore } from "react";
import {
  CHECK_SETTINGS_KEY,
  getCheckSettings,
  parseCheckSettings,
  setCheckSettings,
  subscribeCheckSettings,
  type CheckSettings,
} from "@/lib/check-settings";
import { ONLINE, supabase } from "@/lib/supabase";

/** Client side of lib/check-settings: loads it from the account, keeps a copy in this browser, saves changes. */
const CACHE_KEY = "daybook:check-reminders";

let started = false;
let dirty = false;

async function refresh() {
  const { data, error } = await supabase().auth.getUser();
  if (error || !data.user || dirty) return;
  setCheckSettings(parseCheckSettings(data.user.user_metadata?.[CHECK_SETTINGS_KEY]));
  cache();
}

function cache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(getCheckSettings()));
  } catch {
    /* storage blocked: keep it in memory */
  }
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) setCheckSettings(parseCheckSettings(JSON.parse(raw)));
  } catch {
    /* no cache */
  }
  if (!ONLINE) return;
  refresh();
  supabase().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") setTimeout(refresh, 0);
    if (event === "SIGNED_OUT") setCheckSettings(parseCheckSettings(undefined));
  });
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && refresh());
}

let timer: ReturnType<typeof setTimeout> | undefined;
let saving: Promise<void> = Promise.resolve();

export function saveCheckSettings(next: CheckSettings, toast: (t: string) => void) {
  setCheckSettings(next);
  cache();
  if (!ONLINE) return;
  dirty = true;
  clearTimeout(timer);
  timer = setTimeout(() => {
    saving = saving.then(async () => {
      const sent = getCheckSettings();
      const { error } = await supabase().auth.updateUser({ data: { [CHECK_SETTINGS_KEY]: sent } });
      if (error) toast(`Couldn't save this setting: ${error.message}`);
      else if (sent === getCheckSettings()) dirty = false;
    });
  }, 400);
}

const subscribe = (f: () => void) => {
  const off = subscribeCheckSettings(f);
  start();
  return off;
};

export function useCheckSettings(): CheckSettings {
  return useSyncExternalStore(subscribe, getCheckSettings, getCheckSettings);
}
