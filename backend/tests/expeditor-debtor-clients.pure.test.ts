import { describe, expect, it } from "vitest";
import { mergeExpeditorClientIds } from "../src/modules/mobile/expeditor-debtor-clients.pure";

describe("mergeExpeditorClientIds", () => {
  it("zakazi yo‘q, lekin mijozga bog‘langan dastavchikni ham oladi", () => {
    expect(mergeExpeditorClientIds([], [14, 14, 20])).toEqual([14, 20]);
  });

  it("zakaz va bog‘lanishni takrorsiz birlashtiradi", () => {
    expect(mergeExpeditorClientIds([20, 0, -1], [20, 31])).toEqual([20, 31]);
  });

  it("aniq bog‘lanish qoida ro‘yxatisiz ham saqlanadi", () => {
    expect(mergeExpeditorClientIds([11], [22])).toEqual([11, 22]);
    expect(mergeExpeditorClientIds([11], [])).toEqual([11]);
  });
});
