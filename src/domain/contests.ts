import type { Draw, Mode } from "./lotteries";
import { isViradaContest, nextVirada, viradaResultCandidates, viradaEdition } from "./megaVirada";

export type ContestSelection = {
  contest: number;
  date: string;
  status: "completed" | "scheduled";
};

export function toDateInput(value?: string): string {
  if (!value) return "";
  const formatted = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value
    : /^\d{2}\/\d{2}\/\d{4}$/.test(value)
      ? value.split("/").reverse().join("-")
      : "";
  if (!formatted) return "";
  const date = new Date(formatted + "T00:00:00Z");
  return !Number.isNaN(date.valueOf()) &&
    date.toISOString().slice(0, 10) === formatted
    ? formatted
    : "";
}

export function formatDate(value?: string): string {
  const date = toDateInput(value);
  return date ? date.split("-").reverse().join("/") : "Data não divulgada";
}

export function scheduledContest(draw?: Draw): ContestSelection | undefined {
  if (
    !draw ||
    draw.source === "manual" ||
    !draw.nextContest ||
    draw.nextContest <= draw.contest
  )
    return undefined;
  return {
    contest: draw.nextContest,
    date: toDateInput(draw.nextDate),
    status: "scheduled",
  };
}

export function historicalNumbers(
  latest: number,
  page: number,
  size = 5,
  previous?: number,
): number[] {
  if (!Number.isInteger(latest) || latest < 1 || page < 1 || size < 1)
    return [];
  // Prefer the actual predecessor published by the API (some series skip numbers).
  const prior =
    previous && previous > 0 && previous < latest ? previous : latest - 1;
  const start = (page - 1) * size;
  return Array.from({ length: size }, (_, i) => {
    const offset = start + i;
    return offset === 0 ? latest : prior - offset + 1;
  }).filter((n) => n > 0);
}

export function upcomingForMode(mode: Mode, draw?: Draw): ContestSelection | undefined {
  if (mode === "megadavirada") {
    const edition = nextVirada(draw?.contest);
    return edition && { contest: edition.contest, date: edition.date, status: "scheduled" };
  }
  const next = scheduledContest(draw);
  return mode === "megasena" && next && isViradaContest(next.contest) ? undefined : next;
}

export function contestHistory(mode: Mode, latest: Draw | undefined, page: number, size = 5): number[] {
  if (mode === "megadavirada") {
    return viradaResultCandidates().map((edition) => edition.contest)
      .filter((contest) => !latest || contest <= latest.contest)
      .slice((page - 1) * size, page * size);
  }
  if (!latest) return [];
  if (mode !== "megasena") return historicalNumbers(latest.contest, page, size, latest.previousContest);
  const all = historicalNumbers(latest.contest, 1, page * size + 20, latest.previousContest)
    .filter((contest) => !isViradaContest(contest));
  return all.slice((page - 1) * size, page * size);
}

export const knownContestDate = (mode: Mode, contest: number) =>
  mode === "megadavirada" ? viradaEdition(contest)?.date : undefined;
