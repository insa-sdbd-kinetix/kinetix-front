/** Étiquettes de cas d'utilisation. Chaque entrée : « CU-B08 P1 » (priorité facultative). */
export function CuTags({ ids }: { ids: readonly string[] }) {
  return (
    <span className="cu-tags">
      {ids.map((entry, i) => {
        const [id, prio] = entry.split(" ");
        return (
          <span
            key={`${entry}-${i}`}
            className="cu-tag"
            data-prio={prio || undefined}
            title={`Cas d'utilisation ${id}${prio ? `, priorité ${prio}` : ""}`}
          >
            {id}
            {prio ? ` · ${prio}` : ""}
          </span>
        );
      })}
    </span>
  );
}
