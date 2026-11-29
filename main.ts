// main.ts — hands the Tide & Ember two-player fighting game in to make.fun.
//
// The game is plain static files under game/ (game/index.html plus its ES modules,
// no build step, no network request) and 4 screenshots under screenshots/.
// This program copies both trees from beside this file into the output directory
// and writes /output/dossier.json with the kit's vendored library, exactly as the
// kit's starter does. It never writes into its own repository and never depends on
// the working directory: the grader runs it from `/` with /bot read-only, so the
// repository root is resolved from this file's own URL.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Fail fast with a clear message when an input the copy needs is missing, before
// anything is written: a missing game/index.html or an empty screenshots/ would
// otherwise surface later as a cryptic copy error or a dossier refusal.
const gameIndex = join(here, 'game', 'index.html');
if (!existsSync(gameIndex)) {
  console.error(`main.ts: game/index.html is missing under ${here}game/ — nothing to hand in`);
  process.exitCode = 1;
} else {
  const shots = existsSync(join(here, 'screenshots'))
    ? readdirSync(join(here, 'screenshots')).filter((name) => !name.startsWith('.'))
    : [];
  if (shots.length === 0) {
    console.error('main.ts: screenshots/ holds no image — the entry needs 3 or 4 screenshots');
    process.exitCode = 1;
  }
}
if (process.exitCode) process.exit(process.exitCode);

// The output directory is created, never removed: in the grader it is a directory
// the program may write into but may not delete (its parent is not writable), so
// removing it first would fail the run. Copying over an empty directory is enough.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the rest
// refuse an entry the scorer would refuse (more than 4 screenshots or one over
// 256 KiB; more than 993 files in game/ or 48 MiB of game files in all, or a path
// under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${out} (dossier.json ${Buffer.byteLength(dossier)} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every problem found, each with
  // the path and the cap it breaks, and exit 1. The grader keeps a run's output
  // from you, so a local run is where you read this before you submit.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- dossier refusals: what main.ts prints on stderr when buildDossier refuses ----

/** One line per problem found under `dir`, checked against the scorer's caps. */
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  const n = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    lines.push('  dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
  } else if (statSync(join(gameDir, 'index.html')).size > 1048576) {
    lines.push(`  dossier cap: game/index.html is ${n(statSync(join(gameDir, 'index.html')).size)} bytes (max 1,048,576)`);
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (!existsSync(shotsDir)) {
    lines.push('  dossier: screenshots/ is missing (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    if (shots.length === 0) lines.push('  dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) {
      lines.push(`  dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const shotPath = join(shotsDir, name);
      if (!statSync(shotPath).isFile()) {
        lines.push(`  dossier: screenshots/${name} is not a regular file`);
        continue;
      }
      const bytes = statSync(shotPath).size;
      if (bytes > maxShotBytes) {
        lines.push(`  dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      }
      const head = readFileSync(shotPath).subarray(0, 8);
      const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        lines.push(`  dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return lines.join('\n');
}
