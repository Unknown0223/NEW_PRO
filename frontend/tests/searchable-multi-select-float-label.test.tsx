import { describe, expect, it } from "vitest";
import { render, within } from "@testing-library/react";
import {
  SearchableMultiSelectPanel,
  multiSelectShowFloatLabel
} from "@/components/ui/searchable-multi-select-panel";

const items = [
  { id: 1, title: "One" },
  { id: 2, title: "Two" }
];

function triggerButton(container: HTMLElement) {
  const btn = container.querySelector('button[aria-haspopup="listbox"]');
  if (!btn) throw new Error("trigger button not found");
  return btn as HTMLElement;
}

function absoluteFloatLabels(trigger: HTMLElement) {
  return trigger.querySelectorAll("span.pointer-events-none.absolute");
}

describe("multiSelectShowFloatLabel", () => {
  it("keeps always-float when floatLabelWhenSelected is false", () => {
    expect(multiSelectShowFloatLabel(true, "Label", false, 0)).toBe(true);
    expect(multiSelectShowFloatLabel(true, "Label", false, 2)).toBe(true);
  });

  it("floats only after selection when floatLabelWhenSelected is true", () => {
    expect(multiSelectShowFloatLabel(true, "Label", true, 0)).toBe(false);
    expect(multiSelectShowFloatLabel(true, "Label", true, 1)).toBe(true);
  });

  it("never floats without hideOuterLabel", () => {
    expect(multiSelectShowFloatLabel(false, "Label", false, 0)).toBe(false);
    expect(multiSelectShowFloatLabel(false, "Label", true, 3)).toBe(false);
  });
});

describe("SearchableMultiSelectPanel floatLabelWhenSelected", () => {
  it("default (portal): empty floats only after selection (no double label)", () => {
    const { container } = render(
      <SearchableMultiSelectPanel
        label="Филиал"
        hideOuterLabel
        triggerPlaceholder="Филиал"
        items={items}
        selected={new Set<number>()}
        onSelectedChange={() => {}}
      />
    );
    const trigger = triggerButton(container);
    expect(absoluteFloatLabels(trigger).length).toBe(0);
    expect(within(trigger).getAllByText("Филиал").length).toBe(1);
  });

  it("opt-out: empty keeps always-float + triggerPlaceholder", () => {
    const { container } = render(
      <SearchableMultiSelectPanel
        label="Филиал"
        hideOuterLabel
        floatLabelWhenSelected={false}
        triggerPlaceholder="Все"
        items={items}
        selected={new Set<number>()}
        onSelectedChange={() => {}}
      />
    );
    const trigger = triggerButton(container);
    expect(absoluteFloatLabels(trigger).length).toBe(1);
    expect(within(trigger).getByText("Все")).toBeTruthy();
    expect(within(trigger).getByText("Филиал")).toBeTruthy();
  });

  it("portal: empty + floatLabelWhenSelected — no absolute label, single label text", () => {
    const { container } = render(
      <SearchableMultiSelectPanel
        label="Филиал"
        hideOuterLabel
        floatLabelWhenSelected
        triggerPlaceholder="Все"
        items={items}
        selected={new Set<number>()}
        onSelectedChange={() => {}}
      />
    );
    const trigger = triggerButton(container);
    expect(absoluteFloatLabels(trigger).length).toBe(0);
    expect(within(trigger).queryAllByText("Филиал").length).toBe(0);
    expect(within(trigger).getByText("Все")).toBeTruthy();
  });

  it("portal: selected + floatLabelWhenSelected — float label and summary", () => {
    const { container } = render(
      <SearchableMultiSelectPanel
        label="Филиал"
        hideOuterLabel
        floatLabelWhenSelected
        items={items}
        selected={new Set([1])}
        onSelectedChange={() => {}}
      />
    );
    const trigger = triggerButton(container);
    expect(absoluteFloatLabels(trigger).length).toBe(1);
    expect(within(trigger).getByText("Филиал")).toBeTruthy();
    expect(within(trigger).getByText("One")).toBeTruthy();
  });

  it("inline: empty + floatLabelWhenSelected — no absolute float", () => {
    const { container } = render(
      <SearchableMultiSelectPanel
        inline
        label="Филиал"
        hideOuterLabel
        floatLabelWhenSelected
        triggerPlaceholder=""
        items={items}
        selected={new Set<number>()}
        onSelectedChange={() => {}}
      />
    );
    const trigger = triggerButton(container);
    expect(absoluteFloatLabels(trigger).length).toBe(0);
    expect(within(trigger).getAllByText("Филиал").length).toBe(1);
  });

  it("inline: selected + floatLabelWhenSelected — absolute float present", () => {
    const { container } = render(
      <SearchableMultiSelectPanel
        inline
        label="Филиал"
        hideOuterLabel
        floatLabelWhenSelected
        items={items}
        selected={new Set([2])}
        onSelectedChange={() => {}}
      />
    );
    const trigger = triggerButton(container);
    expect(absoluteFloatLabels(trigger).length).toBe(1);
    expect(within(trigger).getByText("Two")).toBeTruthy();
  });
});