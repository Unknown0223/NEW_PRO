import { normalizeHexTree } from "./hex.mjs";

/**
 * Flatten nested token object into dotted leaf paths.
 * Skips meta.
 */
export function flattenLeaves(obj, prefix = "") {
  const out = {};
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return out;
  for (const [key, value] of Object.entries(obj)) {
    if (key === "meta") continue;
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      Object.assign(out, flattenLeaves(value, path));
    } else if (typeof value === "string" || typeof value === "number") {
      out[path] = value;
    }
  }
  return out;
}

export function loadNormalizedTokens(raw) {
  return normalizeHexTree(raw);
}

/** CSS custom property: color.action.disabledBg → --salec-color-action-disabled-bg */
export function toCssVarName(dotted) {
  return `--salec-${dotted
    .replace(/\./g, "-")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()}`;
}

/** TS / JS key: color.action.primary → color.action.primary stays nested in object */
export function pathToSegments(dotted) {
  return dotted.split(".");
}

export function setDeep(target, segments, value) {
  let cur = target;
  for (let i = 0; i < segments.length - 1; i++) {
    const s = segments[i];
    if (!cur[s] || typeof cur[s] !== "object") cur[s] = {};
    cur = cur[s];
  }
  cur[segments[segments.length - 1]] = value;
}
