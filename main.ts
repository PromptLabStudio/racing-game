// The hand-in for Sunset Circuit (Node 22, standard library only): the game is
// this directory's game/ folder, plain static files a desktop browser loads
// offline (game/index.html and its ES modules, no library and no network
// request), and the program hands it in. It copies game/ and screenshots/ from
// beside this file to /output and writes /output/dossier.json, the summary the
// judge reads, with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others refuse an
// entry the scorer would refuse (more than 4 screenshots or one over 256 KiB; more
// than 993 files in game/ or 48 MiB of game files, in all, or a path under game/
// over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/**
 * Every problem buildDossier would refuse this entry for, one line each, found by
 * walking the output the same way the dossier builder walks it. buildDossier
 * itself stops at the first refusal; this lists them all so one local run shows
 * everything to fix.
 */
function findRefusals(dir: string): string[] {
  const problems: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  let gameFiles = 0;
  let gameBytes = 0;
  let indexBytes = -1;
  const walk = (path: string, rel: string) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const child = join(path, entry.name);
      const shown = rel === '' ? entry.name : `${rel}/${entry.name}`;
      gameFiles += 1;
      if (Buffer.byteLength(shown) > 1000) problems.push(`game/${shown} is a path of ${n(Buffer.byteLength(shown))} bytes (max 1,000)`);
      if (entry.isDirectory()) walk(child, shown);
      else if (entry.isFile()) {
        const size = lstatSync(child).size;
        gameBytes += size;
        if (shown === 'index.html') indexBytes = size;
      } else {
        problems.push(`game/${shown} is a link or special file (game/ holds plain files only)`);
      }
    }
  };
  try {
    walk(gameDir, '');
  } catch {
    problems.push('game/ is missing or not a directory');
  }
  if (gameFiles > 993) problems.push(`game/ has ${n(gameFiles)} files and directories (max 993)`);
  if (gameBytes > 50331648) problems.push(`game/'s files come to ${n(gameBytes)} bytes (max 50,331,648)`);
  if (indexBytes === -1) problems.push('game/index.html is missing');
  else if (indexBytes > 1048576) problems.push(`game/index.html is ${n(indexBytes)} bytes (max 1,048,576)`);

  const shotsDir = join(dir, 'screenshots');
  let shots: string[] = [];
  try {
    shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
  } catch {
    problems.push('screenshots/ is missing or not a directory');
  }
  if (shots.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
  if (shots.length > Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES)) {
    problems.push(`screenshots/ has ${n(shots.length)} files (max ${DOSSIER_MAX_IMAGES}): ${shots.join(', ')}`);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const path = join(shotsDir, name);
    const bytes = lstatSync(path).size;
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
    if (bytes > Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES)) {
      problems.push(`screenshots/${name} is ${n(bytes)} bytes (max ${n(DOSSIER_MAX_BYTES)})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const found = findRefusals(out);
  if (found.length === 0) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
  } else {
    console.error(
      [
        `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
        ...found.map((line) => `  ${line}`),
        `(buildDossier stopped at the first it met: ${err.message})`,
      ].join('\n'),
    );
  }
  process.exitCode = 1;
}
