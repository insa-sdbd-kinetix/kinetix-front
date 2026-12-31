import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { useModeDemo } from "../lib/parametresUrl";
import { ThemeControls } from "../theme/ThemeControls";

function BrandLogo() {
  return (
    <svg className="brand-logo" viewBox="0 0 28 28" aria-hidden="true">
      <rect className="logo-frame" x="2" y="2" width="24" height="24" />
      <path className="logo-trace" d="M7 20 Q11 9 15 15 T21 8" />
      <circle className="logo-dot" cx="21" cy="8" r="2.5" />
    </svg>
  );
}

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

const NAV: { id: string; title: string; items: NavItem[] }[] = [
  {
    id: "nav-analyse",
    title: "Analyse",
    items: [
      {
        to: "/nouvelle-analyse",
        label: "Nouvelle analyse",
        icon: (
          <>
            <rect x="4" y="4" width="16" height="16" rx="3" />
            <path d="M12 8v8M8 12h8" />
          </>
        ),
      },
      {
        to: "/historique",
        label: "Historique des analyses",
        icon: (
          <>
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4l3 2" />
          </>
        ),
      },
    ],
  },
  {
    id: "nav-donnees",
    title: "Données",
    items: [
      {
        to: "/tracking",
        label: "Tracking",
        icon: (
          <>
            <path d="M4 18c3-8 7-1 9-6s4-6 7-6" />
            <circle cx="20" cy="6" r="1.5" />
            <circle cx="4" cy="18" r="1.5" />
          </>
        ),
      },
      { to: "/donnees-generales", label: "Données générales", icon: <path d="M6 19V11M12 19V5M18 19v-6" /> },
      {
        to: "/donnees-specifiques",
        label: "Données spécifiques",
        icon: (
          <>
            <circle cx="12" cy="8" r="3.5" />
            <path d="M5 20c1.2-3.6 3.8-5.5 7-5.5s5.8 1.9 7 5.5" />
          </>
        ),
      },
      { to: "/export", label: "Exporter les données", icon: <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" /> },
    ],
  },
];

export function AppLayout() {
  const demo = useModeDemo();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>('[aria-current="page"], a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header className="app-topbar">
        <button
          ref={toggleRef}
          className="btn btn-ghost btn-icon"
          type="button"
          aria-controls="sidepanel"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          <span className="visually-hidden">{open ? "Fermer le menu" : "Ouvrir le menu"}</span>
        </button>
        <span className="brand">
          <BrandLogo />
          Kinetix
        </span>
      </header>
      <div
        className="sidepanel-backdrop"
        hidden={!open}
        onClick={() => {
          setOpen(false);
          toggleRef.current?.focus();
        }}
      />

      <aside
        ref={panelRef}
        className={"sidepanel" + (open ? " is-open" : "")}
        id="sidepanel"
        aria-label="Menu principal"
      >
        <Link className="brand" to="/nouvelle-analyse" onClick={() => setOpen(false)}>
          <BrandLogo />
          Kinetix
        </Link>
        <nav className="sidepanel-nav" aria-label="Navigation principale">
          {NAV.map((section) => (
            <div key={section.id}>
              <p className="nav-section-title" id={section.id}>
                {section.title}
              </p>
              <ul className="nav-list" aria-labelledby={section.id}>
                {section.items.map((item) => (
                  <li key={item.to}>
                    <NavLink className="nav-link" to={item.to} onClick={() => setOpen(false)}>
                      <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true">
                        {item.icon}
                      </svg>
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <ThemeControls />
        <div className="sidepanel-footer">
          <strong>BC Villeurbanne Sud</strong>
          Espace analystes · Saison 2026-2027
        </div>
      </aside>

      <main className="main" id="contenu">
        {demo && <p className="demo-banner">Données de démonstration · Aucun résultat de match réel sur cet écran</p>}
        <Outlet />
      </main>
    </>
  );
}
