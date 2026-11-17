import { setAfficherCu, useAfficherCu } from "../lib/cu";

/** Interrupteur « Afficher les cas d'utilisation ». */
export function CuToggle() {
  const afficher = useAfficherCu();
  return (
    <label className="switch">
      <input
        type="checkbox"
        role="switch"
        id="cu-toggle"
        checked={afficher}
        onChange={(e) => setAfficherCu(e.target.checked)}
      />
      Afficher les cas d'utilisation
    </label>
  );
}
