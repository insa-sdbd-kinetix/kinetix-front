/** Crédit de la source des vidéos, exigé par la licence CC BY 4.0. Tous les
    résultats foot réels viennent de SoccerTrack v2 : à lier à l'analyse dès
    que l'API servira des matchs d'une autre source. */
export function CreditSoccerTrack() {
  return (
    <p className="muted text-sm">
      Données issues de{" "}
      <a href="https://atomscott.github.io/SoccerTrack-v2/">
        SoccerTrack v2
      </a>{" "}
      (Scott et al., 2025), sous licence{" "}
      <a href="https://creativecommons.org/licenses/by/4.0/deed.fr">
        CC BY 4.0
      </a>
      , transformées par Kinetix : positions et événements calculés à
      partir de la vidéo.
    </p>
  );
}
