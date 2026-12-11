/**
 * Stage 5 — Salec DS hardcode policy (pure helpers, unit-tested).
 */

/** Tailwind teal/emerald utility classes (legacy brand leftovers). */
export const COLOR_HARDCODE_RE =
  /\b(?:bg|text|border|ring|from|to|via|outline|decoration|caret|accent|fill|stroke)-?(?:teal|emerald)(?:-\d{2,3})?\b/;

/** Forbidden transition shorthand. */
export const TRANSITION_ALL_RE = /transition-all\b|transition\s*:\s*all\b/;

/** Paths that must stay clean (no allowlist escape). */
export const STRICT_PREFIXES = [
  "frontend/components/design-system/",
  "frontend/lib/design-system/",
  "frontend/app/design-system.css",
  "frontend/app/generated/",
  "packages/design-tokens/"
];

export function toPosix(p) {
  return String(p).replace(/\\/g, "/");
}

export function isStrictPath(relPosix) {
  const p = toPosix(relPosix);
  return STRICT_PREFIXES.some((prefix) => (prefix.endsWith("/") ? p.startsWith(prefix) : p === prefix));
}

export function findHardcodeHits(source) {
  const hits = [];
  const lines = String(source).split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (COLOR_HARDCODE_RE.test(line)) hits.push({ line: i + 1, kind: "color", text: line.trim().slice(0, 160) });
    if (TRANSITION_ALL_RE.test(line)) hits.push({ line: i + 1, kind: "transition-all", text: line.trim().slice(0, 160) });
  }
  return hits;
}

/**
 * @param {Map<string, Array<{line:number,kind:string,text:string}>>} fileHits
 * @param {Set<string>} allowlist
 */
export function classifyViolations(fileHits, allowlist) {
  const violations = [];
  const staleAllow = [];
  const used = new Set();

  for (const [file, hits] of fileHits) {
    const rel = toPosix(file);
    if (!hits.length) continue;
    if (isStrictPath(rel)) {
      violations.push({ file: rel, reason: "strict-zone", hits });
      continue;
    }
    if (allowlist.has(rel)) {
      used.add(rel);
      continue;
    }
    violations.push({ file: rel, reason: "not-allowlisted", hits });
  }

  for (const entry of allowlist) {
    if (!used.has(entry) && !fileHits.has(entry)) staleAllow.push(entry);
  }

  return { violations, staleAllow };
}
