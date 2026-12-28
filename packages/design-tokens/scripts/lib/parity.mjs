export function parseAppThemeIds(source) {
  const m = source.match(
    /export const APP_THEME_IDS\s*=\s*\[([\s\S]*?)\]\s*as const/
  );
  if (!m) {
    throw new Error("APP_THEME_IDS not found in app-theme.ts");
  }
  const ids = [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  if (ids.length === 0) {
    throw new Error("APP_THEME_IDS empty");
  }
  return ids;
}

export function assertThemeParity(tokens, appThemeIds) {
  const tokenIds = Object.keys(tokens.themes);
  const missingInTokens = appThemeIds.filter((id) => !tokenIds.includes(id));
  const extraInTokens = tokenIds.filter((id) => !appThemeIds.includes(id));
  if (missingInTokens.length || extraInTokens.length) {
    const parts = [];
    if (missingInTokens.length) {
      parts.push(`missing in tokens.json: ${missingInTokens.join(", ")}`);
    }
    if (extraInTokens.length) {
      parts.push(`extra in tokens.json: ${extraInTokens.join(", ")}`);
    }
    throw new Error(`Theme ID parity failed — ${parts.join("; ")}`);
  }
  if (tokenIds.length !== 17) {
    throw new Error(`Expected 17 theme IDs, got ${tokenIds.length}`);
  }
}
