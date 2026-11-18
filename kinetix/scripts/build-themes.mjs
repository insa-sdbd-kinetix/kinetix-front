// Génère src/styles/themes.generated.css à partir de themes/*.json.
// Les JSON sont la source des valeurs thématiques : ne pas modifier le CSS généré à la main.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "themes");
const out = join(root, "src", "styles", "themes.generated.css");

const ORDER = ["kinetix", "parquet", "labo"];
const rank = (id) => (ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length);

const block = (selector, entries) =>
  `${selector} {\n${entries.map(([k, v]) => `  ${k}: ${v};`).join("\n")}\n}\n`;

const themes = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")))
  // La DA par défaut d'abord, puis l'ordre de présentation de la direction artistique.
  .sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));

let css = "/* Fichier généré par scripts/build-themes.mjs depuis themes/*.json. Ne pas modifier. */\n\n";
for (const t of themes) {
  css += block(`[data-da="${t.id}"]`, Object.entries(t.commun).map(([k, v]) => [`--${k}`, v]));
  for (const [mode, def] of Object.entries(t.modes)) {
    css += block(`[data-da="${t.id}"][data-mode="${mode}"]`, [
      ["color-scheme", def["color-scheme"]],
      ...Object.entries(def.couleurs).map(([k, v]) => [`--${k}`, v]),
    ]);
  }
  css += "\n";
}
// Une seule fin de ligne finale : pre-commit (end-of-file-fixer) refuse les lignes vides en fin de fichier.
writeFileSync(out, `${css.trimEnd()}\n`);

// Liste des DA pour l'interface (identifiant + nom affiché).
writeFileSync(
  join(root, "src", "theme", "themes.generated.ts"),
  `// Fichier généré par scripts/build-themes.mjs. Ne pas modifier.\nexport const DAS = ${JSON.stringify(
    themes.map((t) => ({ id: t.id, nom: t.nom })),
    null,
    2,
  )} as const;\n`,
);
console.log(`${themes.length} thèmes générés : ${themes.map((t) => t.id).join(", ")}`);
