/** Normalize hex to lowercase #rrggbb. */
export function normalizeHex(value) {
  if (typeof value !== "string") {
    throw new Error(`Expected hex string, got ${typeof value}`);
  }
  const raw = value.trim().toLowerCase();
  const m = raw.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (!m) {
    throw new Error(`Invalid hex color: ${value}`);
  }
  if (m[1].length === 3) {
    const [r, g, b] = m[1];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return `#${m[1]}`;
}

/** Deep-walk object; normalize every string that looks like a hex color. */
export function normalizeHexTree(node) {
  if (typeof node === "string") {
    if (/^#[0-9a-fA-F]{3,8}$/.test(node.trim())) {
      return normalizeHex(node);
    }
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(normalizeHexTree);
  }
  if (node && typeof node === "object") {
    const out = {};
    for (const [k, v] of Object.entries(node)) {
      out[k] = normalizeHexTree(v);
    }
    return out;
  }
  return node;
}
