const COMPOSER_MAX = 500;

export function applyRecognizedText(current: string, transcript: string): string {
  const spoken = transcript.replace(/\s+/g, " ").trim();
  if (!spoken) return current.slice(0, COMPOSER_MAX);
  const base = current.trim();
  const next = base ? `${base} ${spoken}` : spoken;
  return next.slice(0, COMPOSER_MAX);
}

export function speakableAnswerText(input: {
  title?: string;
  summary?: string[];
  lines?: string[];
  text?: string;
}): string {
  const parts = [input.title, ...(input.summary ?? []), ...(input.lines ?? [])]
    .map((part) => (part ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (parts.length) return parts.join(". ");
  return (input.text ?? "").replace(/\s+/g, " ").trim();
}
