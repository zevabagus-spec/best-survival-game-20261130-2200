// Ashenvale — hand-in program. Node 22, standard library only.
//
// Running this file copies the playable game (game/) and its screenshots
// (screenshots/) into the output directory and writes dossier.json there —
// the short summary of the entry that the judge reads first. The dossier is
// produced by the kit's vendored library, unchanged, in vendor/.
//
// In the grader's container the output is /output. Anywhere else, set
// MAKEFUN_OUTPUT_DIR to a scratch directory first:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the gate scores against, restated from the kit so a refusal can be
// explained in plain words below: dossier text, screenshot count and size,
// and the game tree's file count and total size.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(entryDir, 'screenshots'))) {
  cpSync(join(entryDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`main.ts: game/ and screenshots/ copied; dossier.json written (${dossier.length} bytes).`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier.json was not written: ${err.message}`);
  console.error(explainRefusal(outputDir));
  process.exitCode = 1;
}

/**
 * Walk the copied tree and name every cap it breaks, so a local run shows
 * exactly what a submission would be refused for — before submitting.
 */
function explainRefusal(root) {
  const problems = [];
  let nodes = 0;
  let bytes = 0;
  const visit = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      nodes += 1;
      const stat = lstatSync(join(dir, entry.name));
      if (stat.isDirectory()) visit(join(dir, entry.name), rel);
      else if (stat.isFile()) bytes += stat.size;
      else problems.push(`game/${rel} is not a regular file`);
      if (Buffer.byteLength(rel) > CAPS.game_path_max_bytes) {
        problems.push(`game/${rel} — path name over ${CAPS.game_path_max_bytes} bytes`);
      }
    }
  };
  try {
    visit(join(root, 'game'), '');
  } catch {
    problems.push('game/ could not be read');
  }
  if (nodes > CAPS.game_max_files) problems.push(`game/ holds ${nodes} files and folders (cap ${CAPS.game_max_files})`);
  if (bytes > CAPS.game_max_bytes) problems.push(`game/ is ${bytes} bytes (cap ${CAPS.game_max_bytes})`);
  if (!existsSync(join(root, 'game', 'index.html'))) problems.push('game/index.html is missing');
  try {
    const shots = readdirSync(join(root, 'screenshots'), { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > CAPS.screenshots.max) problems.push(`screenshots/ holds ${shots.length} images (cap ${CAPS.screenshots.max})`);
    for (const name of shots) {
      const size = lstatSync(join(root, 'screenshots', name)).size;
      if (size > CAPS.screenshots.max_bytes) problems.push(`screenshots/${name} is ${size} bytes (cap ${CAPS.screenshots.max_bytes})`);
    }
  } catch {
    problems.push('screenshots/ could not be read');
  }
  return problems.length > 0 ? problems.join('\n') : '(nothing else found locally)';
}
