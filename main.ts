// main.ts — the entry's hand-in program (Node 22, standard library only).
// It copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts, unchanged. It runs twice in the grader and
// must write the same bytes both times.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The gate's own caps, from the bounty rules: the dossier text holds at
// most 160 KiB, screenshots are 3-4 images of at most 256 KiB each, game/
// holds at most 993 entries and 48 MiB, paths at most 1000 bytes.
const dossier = buildDossier(repoRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const sub of ['game', 'screenshots']) {
  const src = join(repoRoot, sub);
  if (!existsSync(src)) throw new Error(`main.ts: missing ${sub}/ in ${repoRoot}`);
  cpSync(src, join(outDir, sub), { recursive: true });
}
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`main.ts: wrote ${outDir} (dossier.json ${dossier.length} bytes)`);
