import {
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
} from "obscenity";

const matcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

// A word-list filter is a first line of defence, not a substitute for review.
export function containsBlockedLanguage(content: string): boolean {
  return matcher.hasMatch(content);
}

export function prepareTimeoutDraft(content: string, maxWords: number):
  | { kind: "empty" | "blocked" | "too_long" }
  | { kind: "ready"; content: string } {
  const trimmed = content.trim();
  if (!trimmed) return { kind: "empty" };
  if (containsBlockedLanguage(content)) return { kind: "blocked" };
  if (trimmed.split(/\s+/).length > maxWords) return { kind: "too_long" };
  return { kind: "ready", content: trimmed };
}
