import { useSyncExternalStore } from "react";
import { DAS } from "./themes.generated";

export type DaId = (typeof DAS)[number]["id"];
export type Mode = "sombre" | "clair";
export interface ThemeState {
  da: DaId;
  mode: Mode;
}

const KEY_DA = "kinetix.da";
const KEY_MODE = "kinetix.mode";
const DEFAULT_DA: DaId = DAS[0].id;

const isDa = (v: unknown): v is DaId => DAS.some((d) => d.id === v);
const isMode = (v: unknown): v is Mode => v === "sombre" || v === "clair";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null; // stockage indisponible (navigation privée, application de bureau)
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* stockage indisponible */
  }
}

function systemMode(): Mode {
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "clair" : "sombre";
}

function resolve(): ThemeState {
  const da = read(KEY_DA);
  const mode = read(KEY_MODE);
  return { da: isDa(da) ? da : DEFAULT_DA, mode: isMode(mode) ? mode : systemMode() };
}

let state: ThemeState = resolve();
const listeners = new Set<() => void>();

function apply(next: ThemeState) {
  state = next;
  const root = document.documentElement;
  root.setAttribute("data-da", next.da);
  root.setAttribute("data-mode", next.mode);
  listeners.forEach((l) => l());
}

apply(state);

// Synchronise les autres onglets ouverts.
window.addEventListener("storage", (e) => {
  if (e.key === KEY_DA || e.key === KEY_MODE) apply(resolve());
});

export function setDa(da: DaId) {
  write(KEY_DA, da);
  apply({ ...state, da });
}

export function setMode(mode: Mode) {
  write(KEY_MODE, mode);
  apply({ ...state, mode });
}

export function useTheme(): ThemeState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export { DAS };
