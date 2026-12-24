import { modes, type Mode } from "../../domain/lotteries";

export const positionalCount = (mode: Mode) =>
  mode === "supersete" ? 7 : mode === "loteca" ? 14 : mode === "federal" ? 5 : 0;

export function makeDraft(mode: Mode, numbers: number[] = []): number[] {
  const count = positionalCount(mode);
  if (mode === "federal" && numbers.length === 1)
    return String(numbers[0]).padStart(5, "0").split("").map(Number);
  if (count) return Array.from({ length: count }, (_, i) => numbers[i] ?? -1);
  return [...numbers].sort((a, b) => a - b);
}

export const ticketNumbers = (mode: Mode, draft: number[]) =>
  mode === "federal" && draft.length === 5 && draft.every(n => n >= 0 && n <= 9)
    ? [Number(draft.join(""))] : [...draft];

export function validDraft(mode: Mode, draft: number[]) {
  const count = positionalCount(mode);
  const m = modes[mode];
  if (count) return draft.length === count && draft.every(n =>
    n >= (mode === "loteca" ? 1 : 0) && n <= (mode === "loteca" ? 3 : 9));
  return draft.length >= m.min && draft.length <= m.max &&
    new Set(draft).size === draft.length && draft.every(n => n >= m.first && n <= m.range);
}

export function toggleNumber(draft: number[], number: number, max: number) {
  if (draft.includes(number)) return draft.filter(n => n !== number);
  return draft.length >= max ? draft : [...draft, number].sort((a,b) => a-b);
}
