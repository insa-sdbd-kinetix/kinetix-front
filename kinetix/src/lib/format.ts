/** Nombre avec virgule décimale (« 12,5 »). */
export function fr(n: number | string, digits = 0): string {
  return Number(n).toFixed(digits).replace(".", ",");
}

/** Mesure avec son unité (« 12,5 km ») ; « – » si elle est absente. */
export function mesure(
  n: number | null | undefined,
  digits = 0,
  unite = "",
): string {
  return n == null ? "–" : fr(n, digits) + (unite && " " + unite);
}

/** Nombre arrondi au dixième, sans décimale inutile (« 53,5 », « 57 »). */
export function auDixieme(n: number): string {
  const arrondi = Math.round(n * 10) / 10;
  return fr(arrondi, Number.isInteger(arrondi) ? 0 : 1);
}

/** Taux de 0 à 1 en pourcentage arrondi (« 82 % ») ; « – » s'il est absent. */
export function pourcentage(taux: number | null | undefined): string {
  return taux == null ? "–" : Math.round(taux * 100) + " %";
}

/** « AAAA-MM-JJ » ou « AAAA-MM-JJTHH:MM[:SS] » (heure locale) → Date. */
function dateLocale(iso: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
    iso,
  );
  if (!m) return new Date(iso);
  return new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4] ?? 0),
    Number(m[5] ?? 0),
    Number(m[6] ?? 0),
  );
}

/** Date courte de la maquette (« 9 nov. 2026 ») à partir d'une date ISO. */
export function formatDate(iso: string): string {
  return dateLocale(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Date et heure de la maquette (« 10 nov. 2026, 09:12 ») à partir d'une date-heure ISO. */
export function formatDateHeure(iso: string): string {
  const d = dateLocale(iso);
  return (
    d.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }) +
    ", " +
    d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
  );
}

/**
 * Taille de fichier : Ko sous 1 Mo, Mo avec une décimale au-delà ;
 * `enGo` (vidéo MP4 annotée) : Go à partir de 1 Go, Mo en dessous.
 * Le seuil se juge sur la valeur arrondie : jamais « 1000 Ko » ni
 * « 1000,0 Mo », mais « 1,0 Mo » et « 1,0 Go ». 1 Ko = 1 000 octets.
 */
export function formatTaille(octets: number, enGo = false): string {
  const ko = Math.round(octets / 1000);
  if (ko < 1000) return ko + " Ko";
  const mo = Math.round(octets / 1e5) / 10;
  if (enGo && mo >= 1000) return fr(octets / 1e9, 1) + " Go";
  return fr(mo, 1) + " Mo";
}

/** Durée lisible pour un nom accessible : « 42 min 18 s », « 1 h 5 min 3 s ». */
export function formatDureeLisible(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parties: string[] = [];
  if (h) parties.push(`${h} h`);
  if (m) parties.push(`${m} min`);
  if (s % 60 || parties.length === 0) parties.push(`${s % 60} s`);
  return parties.join(" ");
}
