// Tumbleyard hand-in (Node 22, standard library only).
// The game is plain static files in game/ beside this file, plus 3 or 4
// screenshots in screenshots/. This program copies both into the output
// directory and writes dossier.json with the kit's vendored library, the
// summary the judge reads. Run locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

function checkTree() {
  // Refuse early, with a readable reason, when the entry would break the
  // scorer's own caps: too many files, too many bytes, or a bad screenshot.
  const problems = [];
  const gameDir = join(here, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (dir, rel) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      const shown = rel ? `${rel}/${name}` : name;
      const st = statSync(path);
      entries += 1;
      if (st.isDirectory()) walk(path, shown);
      else if (st.isFile()) bytes += st.size;
      else problems.push(`game/${shown} is not a plain file or directory`);
      if (Buffer.byteLength(shown) > 1000) problems.push(`game/${shown} has a path over 1000 bytes`);
    }
  };
  if (!existsSync(join(gameDir, 'index.html'))) problems.push('game/index.html is missing');
  else walk(gameDir, '');
  if (entries > 993) problems.push(`game/ has ${entries} files and directories (max 993)`);
  if (bytes > 50331648) problems.push(`game/ is ${bytes} bytes (max 50331648)`);
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort()
    : [];
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name} has a bad name`);
    if (statSync(join(shotsDir, name)).size > 262144) problems.push(`screenshots/${name} is over 256 KiB`);
  }
  return problems;
}

const problems = checkTree();
if (problems.length > 0) {
  fail(`entry refused before the dossier:\n  - ${problems.join('\n  - ')}`);
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`main.ts: wrote ${out}/dossier.json, game/ and screenshots/`);
  } catch (err) {
    if (err instanceof DossierError) fail(`no dossier.json written: ${err.message}`);
    else throw err;
  }
}
