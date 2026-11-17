import { useState } from "react";
import type { Equipe, InfosEquipe } from "../../../api/types";
import { Segmented } from "../../Segmented";

/** Nom d'équipe à la couleur de son camp (teamName() de la maquette). */
export function NomEquipe({
  equipe,
  equipes,
}: {
  equipe: Equipe;
  equipes: Record<Equipe, InfosEquipe>;
}) {
  return <span className={`text-${equipe}`}>{equipes[equipe].nom}</span>;
}

export type FiltreEquipeValeur = "all" | Equipe;

/**
 * Choix de l'équipe affichée sur une carte (teamFilter() de la maquette).
 * `avecLesDeux` à false : seulement les deux équipes (carte des zones de
 * possession au football). `annonce` : texte lu par les technologies
 * d'assistance après un changement de choix (description de la carte
 * mise à jour) ; corrigé par rapport à la maquette, où le changement
 * n'était pas annoncé.
 */
export function FiltreEquipe({
  equipes,
  valeur,
  onChange,
  avecLesDeux = true,
  annonce,
}: {
  equipes: Record<Equipe, InfosEquipe>;
  valeur: FiltreEquipeValeur;
  onChange: (v: FiltreEquipeValeur) => void;
  avecLesDeux?: boolean;
  annonce?: (v: FiltreEquipeValeur) => string;
}) {
  const [message, setMessage] = useState("");
  const options = [
    ...(avecLesDeux ? [{ value: "all" as const, label: "Les deux" }] : []),
    { value: "a" as const, label: equipes.a.court },
    { value: "b" as const, label: equipes.b.court },
  ];
  return (
    <>
      <Segmented
        options={options}
        value={valeur}
        onChange={(v) => {
          onChange(v);
          if (annonce) setMessage(annonce(v));
        }}
        aria-label="Équipe affichée"
      />
      {annonce && (
        <p className="visually-hidden" aria-live="polite" aria-atomic="true">
          {message}
        </p>
      )}
    </>
  );
}
