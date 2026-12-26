import { describe, expect, it } from "vitest";
import {
  DUPLICATE_DIRECTION_HINT,
  directionCardTitle,
  duplicateDirectionKeys,
  slotHasDuplicateDirection,
  sortSlotsByDirectionForDisplay
} from "@/lib/client-direction-slots.pure";

describe("client-direction-slots", () => {
  it("directionCardTitle — yo‘nalish nomi yoki raqam", () => {
    expect(directionCardTitle("FOOD", 1)).toBe("Направление: FOOD");
    expect(directionCardTitle("  ", 2)).toBe("Направление 2");
    expect(directionCardTitle(null, 3)).toBe("Направление 3");
  });

  it("duplicateDirectionKeys — bir yo‘nalishda 2+ agent", () => {
    const dup = duplicateDirectionKeys([
      { agentId: "1", directionKey: "food", directionLabel: "FOOD" },
      { agentId: "2", directionKey: "FOOD", directionLabel: "Food" },
      { agentId: "3", directionKey: "hpc", directionLabel: "HPC" },
      { agentId: "", directionKey: "food", directionLabel: "FOOD" }
    ]);
    expect(dup.has("food")).toBe(true);
    expect(dup.has("hpc")).toBe(false);
    expect(DUPLICATE_DIRECTION_HINT.length).toBeGreaterThan(20);
  });

  it("slotHasDuplicateDirection", () => {
    const dup = new Set(["food"]);
    expect(
      slotHasDuplicateDirection({ agentId: "1", directionKey: "FOOD", directionLabel: "FOOD" }, dup)
    ).toBe(true);
    expect(
      slotHasDuplicateDirection({ agentId: "1", directionKey: "hpc", directionLabel: "HPC" }, dup)
    ).toBe(false);
  });

  it("sortSlotsByDirectionForDisplay — yo‘nalish bo‘yicha, bo‘sh oxirida", () => {
    const sorted = sortSlotsByDirectionForDisplay([
      { agentId: "2", directionKey: "z", directionLabel: "Zebra" },
      { agentId: "", directionKey: "", directionLabel: "" },
      { agentId: "1", directionKey: "a", directionLabel: "Alpha" },
      { agentId: "3", directionKey: "a", directionLabel: "Alpha" }
    ]);
    expect(sorted.map((s) => s.originalIndex)).toEqual([2, 3, 0, 1]);
  });
});
