import assert from "node:assert/strict";
import test from "node:test";
import { normalizeHex, normalizeHexTree } from "../scripts/lib/hex.mjs";
import { generateCss, generateTs, generateDart } from "../scripts/lib/generate.mjs";
import { loadNormalizedTokens } from "../scripts/lib/flatten.mjs";

const fixture = loadNormalizedTokens({
  color: {
    action: {
      primary: "#0F766E",
      primaryHover: "#0D6660",
      primaryPressed: "#0B5C56",
      onPrimary: "#FFFFFF",
      primarySoft: "#E6F4F2",
      disabledBg: "#F1F5F9",
      disabledFg: "#475569",
      disabledBorder: "#E2E8F0"
    },
    text: {
      primary: "#13202B",
      secondary: "#475569",
      muted: "#475569",
      inverse: "#FFFFFF"
    },
    surface: {
      canvas: "#F4F6F8",
      card: "#FFFFFF",
      muted: "#F1F5F9"
    },
    border: { default: "#E2E8F0", strong: "#CBD5E1" },
    status: {
      success: "#0F6B46",
      warning: "#B45309",
      danger: "#BA1A1A",
      info: "#0369A1"
    },
    role: {
      agent: "#0F766E",
      expeditor: "#0E8A4F",
      supervisor: "#1FA855",
      cashier: "#0F766E",
      tezyukCover: "#0A6B3D"
    },
    soft: {
      primaryMax: "#D8EFEC",
      primaryForbidden: "#CCE9E5",
      success: "#EAFBEF",
      warning: "#FFF7ED",
      danger: "#FEE2E2",
      info: "#E0F2FE",
      onSuccess: "#064E3B",
      onWarning: "#78350F",
      onDanger: "#7F1D1D",
      onInfo: "#0C4A6E"
    }
  },
  typography: {
    fontFamilySans: "Inter",
    fontFamilyMono: "Mono",
    scale: {
      titleLg: "1.5rem",
      titleMd: "1.25rem",
      titleSm: "1.125rem",
      bodyMd: "0.875rem",
      bodySm: "0.8125rem",
      label: "0.75rem",
      caption: "0.6875rem"
    }
  },
  space: { "1": "0.25rem" },
  radius: { md: "0.5rem" },
  control: { heightMd: "2.25rem", touchMin: "2.75rem" },
  themes: {
    classic: {
      decor: { bg: "#F4F6F8", primary: "#0D9488", muted: "#64748B" }
    }
  }
});

test("normalizeHex lowercases", () => {
  assert.equal(normalizeHex("#0F766E"), "#0f766e");
  assert.equal(normalizeHex("#abc"), "#aabbcc");
});

test("normalizeHexTree lowercases nested hex", () => {
  const n = normalizeHexTree({ color: { action: { primary: "#0F766E" } } });
  assert.equal(n.color.action.primary, "#0f766e");
});

test("generateCss includes lowercase primary var", () => {
  const css = generateCss(fixture);
  assert.match(css, /--salec-color-action-primary:\s*#0f766e;/);
});

test("generateTs exports lowercase primary", () => {
  const ts = generateTs(fixture);
  assert.match(ts, /"primary": "#0f766e"/);
  assert.match(ts, /export const salecActionPrimary/);
});

test("generateDart includes Color(0xFF0F766E)", () => {
  const dart = generateDart(fixture);
  assert.match(dart, /actionPrimary = Color\(0xFF0F766E\)/);
  assert.match(dart, /'classic': SalecThemeDecor/);
});
