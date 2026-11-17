import { courtPlayers, jitter } from "../lib/terrains";

/** Tracés de lignes d'un terrain (sport inconnu : basket), sans le fond. */
export function LignesTerrain({ sport }: { sport: string }) {
  switch (sport) {
    case "foot":
      return (
        <>
          <rect className="court-line" x="8" y="6" width="144" height="78" />
          <line className="court-line" x1="80" y1="6" x2="80" y2="84" />
          <circle className="court-line" cx="80" cy="45" r="11" />
          <rect className="court-line" x="8" y="24" width="22" height="42" />
          <rect className="court-line" x="8" y="36" width="8" height="18" />
          <path className="court-line" d="M30 39 A10 10 0 0 1 30 51" />
          <rect className="court-line" x="4" y="40" width="4" height="10" />
          <rect className="court-line" x="130" y="24" width="22" height="42" />
          <rect className="court-line" x="144" y="36" width="8" height="18" />
          <path className="court-line" d="M130 39 A10 10 0 0 0 130 51" />
          <rect className="court-line" x="152" y="40" width="4" height="10" />
        </>
      );
    case "tennis":
      return (
        <>
          <rect className="court-line" x="18" y="12" width="124" height="66" />
          <line className="court-line" x1="18" y1="20" x2="142" y2="20" />
          <line className="court-line" x1="18" y1="70" x2="142" y2="70" />
          <line className="court-line" x1="47" y1="20" x2="47" y2="70" />
          <line className="court-line" x1="113" y1="20" x2="113" y2="70" />
          <line className="court-line" x1="47" y1="45" x2="113" y2="45" />
          <line className="court-net" x1="80" y1="8" x2="80" y2="82" />
        </>
      );
    case "volley":
      return (
        <>
          <rect className="court-line" x="32" y="18" width="96" height="54" />
          <line className="court-line" x1="64" y1="18" x2="64" y2="72" />
          <line className="court-line" x1="96" y1="18" x2="96" y2="72" />
          <line className="court-net" x1="80" y1="12" x2="80" y2="78" />
        </>
      );
    default:
      return (
        <>
          <rect className="court-line" x="8" y="6" width="144" height="78" />
          <line className="court-line" x1="80" y1="6" x2="80" y2="84" />
          <circle className="court-line" cx="80" cy="45" r="10" />
          <rect className="court-line" x="8" y="33" width="28" height="24" />
          <circle className="court-line" cx="36" cy="45" r="8" />
          <path className="court-line" d="M8 12 H18 A33 33 0 0 1 18 78 H8" />
          <circle className="court-hoop" cx="13" cy="45" r="2" />
          <rect className="court-line" x="124" y="33" width="28" height="24" />
          <circle className="court-line" cx="124" cy="45" r="8" />
          <path className="court-line" d="M152 12 H142 A33 33 0 0 0 142 78 H152" />
          <circle className="court-hoop" cx="147" cy="45" r="2" />
        </>
      );
  }
}

interface TerrainProps {
  sport: string;
  seed?: number | string | null;
  /** Affiche joueurs et ballon (défaut : oui). */
  players?: boolean;
  className?: string;
}

/** Terrain vu de dessus (viewBox 160 x 90), joueurs fictifs facultatifs. */
export function Terrain({ sport, seed, players = true, className }: TerrainProps) {
  const s = Number(seed) || 0;
  const p = courtPlayers(sport);
  return (
    <svg
      className={className}
      viewBox="0 0 160 90"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="court-bg" x="0" y="0" width="160" height="90" />
      <LignesTerrain sport={sport} />
      {players && (
        <>
          {(["a", "b"] as const).map((team) =>
            p[team].map((pos, i) => {
              const x = pos[0] + (s ? jitter(s, i, team === "a" ? 1 : 2) : 0);
              const y = pos[1] + (s ? jitter(s, i, team === "a" ? 3 : 4) * 0.6 : 0);
              return (
                <circle key={team + i} className={`dot-${team}`} cx={x.toFixed(1)} cy={y.toFixed(1)} r="2.6" />
              );
            }),
          )}
          <circle
            className="dot-ball"
            cx={(p.ball[0] + (s ? jitter(s, 9, 5) : 0)).toFixed(1)}
            cy={p.ball[1]}
            r="1.6"
          />
        </>
      )}
    </svg>
  );
}
