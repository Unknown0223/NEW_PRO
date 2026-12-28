export type CollapsedPersonName = {
  first_name: string;
  last_name: string;
  middle_name: string;
  display: string;
};

function tidy(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function sameWord(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** Familiya yoki sharif boshqa maydonda qayta yozilgan bo‘lsa, takrorni olib tashlaydi. */
export function collapsePersonNameParts(input: {
  first_name?: string | null;
  last_name?: string | null;
  middle_name?: string | null;
  name?: string | null;
}): CollapsedPersonName {
  let first = tidy(input.first_name);
  const last = tidy(input.last_name);
  let middle = tidy(input.middle_name);

  if (last && (sameWord(first, last) || first.toLowerCase().startsWith(`${last.toLowerCase()} `))) {
    first = sameWord(first, last) ? "" : first.slice(last.length).trim();
  }
  if (middle && first && (sameWord(first, middle) || first.toLowerCase().endsWith(` ${middle.toLowerCase()}`))) {
    if (sameWord(first, middle)) middle = "";
    else first = first.slice(0, first.length - middle.length).trim();
  }

  const display = [last, first, middle].filter(Boolean).join(" ") || tidy(input.name);
  return { first_name: first, last_name: last, middle_name: middle, display };
}
