import { Segmented } from "../components/Segmented";
import { DAS, setDa, setMode, useTheme } from "./theme";

/** Réglages « Apparence » du panneau latéral : choix de la DA et mode jour/nuit. */
export function ThemeControls() {
  const { da, mode } = useTheme();
  return (
    <div className="theme-controls">
      <p className="nav-section-title" id="theme-title">
        Apparence
      </p>
      <div className="theme-row">
        <Segmented
          aria-labelledby="theme-title"
          options={DAS.map((d) => ({ value: d.id, label: d.nom }))}
          value={da}
          onChange={setDa}
        />
        <button
          type="button"
          className="btn btn-secondary btn-icon"
          id="mode-toggle"
          aria-label="Mode nuit"
          aria-pressed={mode === "sombre"}
          onClick={() => setMode(mode === "sombre" ? "clair" : "sombre")}
        >
          <svg className="icon-moon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />
          </svg>
          <svg className="icon-sun" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
          </svg>
        </button>
      </div>
    </div>
  );
}
