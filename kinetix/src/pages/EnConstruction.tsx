/** Écran pas encore porté depuis la maquette. */
export function EnConstruction({ titre }: { titre: string }) {
  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header-text">
          <h1>{titre}</h1>
          <p className="page-subtitle">Écran en cours de reprise depuis la maquette.</p>
        </div>
      </header>
    </div>
  );
}
