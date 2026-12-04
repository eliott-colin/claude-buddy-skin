import { atom, read, update } from "claude-code";
import type { Register } from "claude-code";

const frame = atom({ plugin: "claude-buddy-skin", key: "frame" } as const, 0);
const art = atom({ plugin: "claude-buddy-skin", key: "art" } as const, [] as string[]);
const effect = atom({ plugin: "claude-buddy-skin", key: "effect" } as const, "radial");
const palette = atom({ plugin: "claude-buddy-skin", key: "palette" } as const, [] as string[]);

// Palette de secours si aucun COLORn valide : argent → rose → lavande → bleu glacé.
const DEFAULT_PALETTE = [
  "#F4F5F7", "#F6C8DB", "#FFC4DD", "#DFC0E9",
  "#D1C1E8", "#B5D8EB", "#C4E4F5", "#E3E5EA",
];
const EFFECTS = ["radial", "vague", "diagonale", "verticale", "pulsation", "statique"];
const TICK_MS = 120;

const RADIALS = 3; // nombre de centres (effet radial)
const EPOCH = 40; // ticks avant de viser de nouveaux centres (~5 s)
const WAVELENGTH = 0.55; // resserrement des ondes
const SPEED = 0.7; // vitesse de déplacement des ondes
const CELL_RATIO = 0.5; // un caractère est ~2x plus haut que large
const BLANKS = new Set(["⠀", " "]); // caractères vides : leur couleur ne se voit pas
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

// Lit KEY=valeur et KEY="valeur multiligne" ; ignore commentaires et lignes vides.
function parseEnv(text: string): Map<string, string> {
  const vars = new Map<string, string>();
  const re = /^([A-Za-z_][A-Za-z0-9_]*)=(?:"([\s\S]*?)"|([^\r\n]*))/gm;
  for (const m of text.matchAll(re)) {
    vars.set(m[1]!.toUpperCase(), m[2] ?? (m[3] ?? "").replace(/\s+#.*$/, "").trim());
  }
  return vars;
}

// COLOR1, COLOR2, … COLORn dans l'ordre numérique, sans limite ; les trous sont tolérés.
function parseColors(vars: Map<string, string>): string[] {
  return [...vars]
    .map(([k, v]) => ({ n: Number(/^COLOR(\d+)$/.exec(k)?.[1]), v: v.trim() }))
    .filter(({ n, v }) => Number.isFinite(n) && HEX.test(v))
    .sort((a, b) => a.n - b.n)
    .map(({ v }) => v);
}

// Bit de chaque point braille, indexé [colonne][rangée] (2 × 4 points par caractère).
const BRAILLE_BITS = [
  [0x01, 0x02, 0x04, 0x40],
  [0x08, 0x10, 0x20, 0x80],
];
const isBraille = (ch: string) => ch >= "⠀" && ch <= "⣿";

// Réduit le dessin d'un facteur `divide` (entier ou décimal, > 1).
function shrink(rows: string[], divide: number): string[] {
  if (!(divide > 1) || rows.length === 0) return rows;
  const grid = rows.map((r) => Array.from(r));
  const width = Math.max(...grid.map((r) => r.length));
  const span = (i: number, len: number) =>
    [Math.floor(i * divide), Math.min(len, Math.floor((i + 1) * divide))] as const;

  // Dessin non braille : échantillonnage d'un caractère sur `divide`.
  if (!grid.every((r) => r.every((ch) => ch === " " || isBraille(ch)))) {
    const out: string[] = [];
    for (let y = 0; Math.floor(y * divide) < grid.length; y++) {
      const src = grid[Math.floor(y * divide)]!;
      let line = "";
      for (let x = 0; Math.floor(x * divide) < width; x++) line += src[Math.floor(x * divide)] ?? " ";
      out.push(line.trimEnd());
    }
    return out;
  }

  // Dessin braille : réduction au niveau des points.
  const dotW = width * 2;
  const dotH = grid.length * 4;
  const on = (x: number, y: number) => {
    const ch = grid[y >> 2]?.[x >> 1];
    return !!ch && ch !== " " && ((ch.codePointAt(0)! - 0x2800) & BRAILLE_BITS[x & 1]![y & 3]!) !== 0;
  };
  const outW = Math.ceil(dotW / divide);
  const outH = Math.ceil(dotH / divide);
  const lit = (X: number, Y: number) => {
    if (X >= outW || Y >= outH) return false;
    const [x0, x1] = span(X, dotW);
    const [y0, y1] = span(Y, dotH);
    for (let y = y0; y < Math.max(y1, y0 + 1); y++) {
      for (let x = x0; x < Math.max(x1, x0 + 1); x++) if (on(x, y)) return true;
    }
    return false;
  };

  const out: string[] = [];
  for (let cy = 0; cy * 4 < outH; cy++) {
    let line = "";
    for (let cx = 0; cx * 2 < outW; cx++) {
      let code = 0;
      for (let dx = 0; dx < 2; dx++) {
        for (let dy = 0; dy < 4; dy++) {
          if (lit(cx * 2 + dx, cy * 4 + dy)) code |= BRAILLE_BITS[dx]![dy]!;
        }
      }
      line += String.fromCodePoint(0x2800 + code);
    }
    out.push(line);
  }
  return out;
}

// Hasard déterministe : même tick, même image (rendu pur, testable).
function rand(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

function centers(n: number, width: number, height: number) {
  const epoch = Math.floor(n / EPOCH);
  const t = (n % EPOCH) / EPOCH;
  const ease = t * t * (3 - 2 * t);
  return Array.from({ length: RADIALS }, (_, k) => {
    const at = (e: number) => ({
      x: rand(e * 7 + k * 3 + 1) * width,
      y: rand(e * 7 + k * 3 + 2) * height,
    });
    const a = at(epoch);
    const b = at(epoch + 1);
    return { x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * ease };
  });
}

// Renvoie, pour une cellule, une valeur dans [0, 1] qui choisit la couleur.
function shader(name: string, n: number, width: number, height: number) {
  const wave = (phase: number) => (Math.sin(phase * WAVELENGTH - n * SPEED) + 1) / 2;
  switch (name) {
    case "vague":
      return (x: number, y: number) => wave(x * CELL_RATIO + Math.sin(y * 0.35 + n * 0.15) * 2);
    case "diagonale":
      return (x: number, y: number) => wave(x * CELL_RATIO + y);
    case "verticale":
      return (_x: number, y: number) => wave(y);
    case "pulsation":
      return () => (Math.sin(n * SPEED * 0.3) + 1) / 2;
    case "statique":
      return (x: number, y: number) => (x * CELL_RATIO + y) / (width * CELL_RATIO + height);
    default: {
      const points = centers(n, width, height);
      return (x: number, y: number) => {
        let v = 0;
        for (const p of points) {
          v += Math.sin(Math.hypot((x - p.x) * CELL_RATIO, y - p.y) * WAVELENGTH - n * SPEED);
        }
        return (v + RADIALS) / (2 * RADIALS);
      };
    }
  }
}

type Run = { color: string; text: string };

// Découpe une ligne en segments de même couleur pour limiter le nombre de nœuds.
function colorRows(rows: string[], n: number, name: string, colors: string[]): Run[][] {
  const width = Math.max(1, ...rows.map((r) => Array.from(r).length));
  const height = Math.max(1, rows.length);
  const shade = shader(name, n, width, height);

  return rows.map((row, y) => {
    const runs: Run[] = [];
    for (const [x, ch] of Array.from(row).entries()) {
      const idx = Math.floor(shade(x, y) * colors.length);
      const color = colors[Math.min(colors.length - 1, Math.max(0, idx))]!;
      const last = runs[runs.length - 1];
      if (last && (last.color === color || BLANKS.has(ch))) {
        last.text += ch;
      } else {
        runs.push({ color, text: ch });
      }
    }
    return runs;
  });
}

export const register: Register = (on) => {
  on("session.start", async ($, e, next) => {
    // .env.example fournit les valeurs par défaut ; .env (local, non versionné) les remplace.
    const files: Map<string, string>[] = [];
    for (const file of [".env.example", ".env"]) {
      try {
        files.push(parseEnv(await $.fs.read(`${$.plugin.root}/${file}`)));
      } catch {
        // fichier absent : ignoré
      }
    }
    const merged = new Map(files.flatMap((f) => [...f]));
    // Les couleurs viennent d'un seul fichier : le dernier qui en définit au moins une.
    const colors = files.map(parseColors).filter((c) => c.length > 0).pop() ?? DEFAULT_PALETTE;
    const name = (merged.get("EFFECT") ?? "radial").trim().toLowerCase();
    const divide = Number((merged.get("DIVIDE") ?? "1").replace(",", "."));
    const rows = shrink(
      (merged.get("SKIN") ?? "").split(/\r?\n/).filter((r, i, all) => r !== "" || (i > 0 && i < all.length - 1)),
      Number.isFinite(divide) ? divide : 1,
    );

    await update($, art, () => rows);
    await update($, palette, () => colors);
    await update($, effect, () => (EFFECTS.includes(name) ? name : "radial"));

    if (name !== "statique") {
      $.clock.every(TICK_MS, () => {
        void update($, frame, (n) => (n + 1) % 1_000_000);
      });
    }
    return next(e);
  });

  on("ui.render", { component: "Welcome" }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e);
    const n = await read($, frame);
    const rows = await read($, art);
    const name = await read($, effect);
    const stored = await read($, palette);
    const colors = stored.length > 0 ? stored : DEFAULT_PALETTE;
    const { version, model, plan, cwd } = e.props;
    const colorAt = (offset: number) => colors[(n + offset) % colors.length];

    return (
      <Box flexDirection="column">
        <Box flexDirection="column">
          {colorRows(rows, n, name, colors).map((runs, y) => (
            <Box key={String(y)} flexDirection="row">
              {runs.map((run, i) => (
                <Text key={String(i)} color={run.color}>
                  {run.text}
                </Text>
              ))}
            </Box>
          ))}
        </Box>
        <Box flexDirection="column">
          <Text color={colorAt(0)} bold>
            Claude Code v{version}
          </Text>
          <Text color={colorAt(Math.floor(colors.length / 2))}>
            {model} · {plan}
          </Text>
          {cwd ? <Text dimColor>{cwd}</Text> : null}
        </Box>
      </Box>
    );
  });
};
