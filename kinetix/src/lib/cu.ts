import { useSyncExternalStore } from "react";

const KEY = "kinetix.afficherCU";

function read(): boolean {
  try {
    return window.localStorage.getItem(KEY) !== "0";
  } catch {
    return true; // stockage indisponible
  }
}

let afficher = read();
const listeners = new Set<() => void>();

function apply(show: boolean) {
  afficher = show;
  document.documentElement.classList.toggle("cu-hidden", !show);
  listeners.forEach((l) => l());
}

apply(afficher);

window.addEventListener("storage", (e) => {
  if (e.key === KEY) apply(read());
});

export function setAfficherCu(show: boolean) {
  try {
    window.localStorage.setItem(KEY, show ? "1" : "0");
  } catch {
    /* stockage indisponible */
  }
  apply(show);
}

export function useAfficherCu(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => afficher,
    () => true,
  );
}
