// Lance Vitest depuis le chemin réel du projet.
// Sous Windows, un terminal ouvert sur « d:\… » (lettre de lecteur en minuscule,
// cas de VS Code) fait charger Vitest sous deux chemins différents : tous les
// tests échouent avec « Vitest failed to find the current suite ».
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { join } from "node:path";

const cwd = realpathSync.native(process.cwd());
const vitest = join(cwd, "node_modules", "vitest", "vitest.mjs");
const resultat = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
process.exit(resultat.status ?? 1);
