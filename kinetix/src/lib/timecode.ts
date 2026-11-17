const pad = (n: number) => (n < 10 ? "0" : "") + n;

/** Secondes → « HH:MM:SS » (valeurs négatives ou invalides ramenées à 0). */
export function formatTimecode(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${pad(h)}:${pad(m)}:${pad(s % 60)}`;
}

/** « HH:MM:SS » → secondes, ou null si le format est invalide. */
export function parseTimecode(value: unknown): number | null {
  const match = /^(\d{2,}):([0-5]\d):([0-5]\d)$/.exec(String(value).trim());
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}
