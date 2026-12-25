import { displayLocale, translate } from "../i18n/format";
import { z } from "zod";

export const modes = {
  megasena: {
    name: "Mega-Sena",
    min: 6,
    max: 20,
    range: 60,
    first: 1,
    base: 6,
    tiers: [6, 5, 4],
    color: "#18865f",
  },
  megadavirada: {
    name: "Mega da Virada", min: 6, max: 20, range: 60, first: 1,
    base: 6, tiers: [6, 5, 4], color: "#a67c19",
  },
  lotofacil: {
    name: "Lotofácil",
    min: 15,
    max: 20,
    range: 25,
    first: 1,
    base: 15,
    tiers: [15, 14, 13, 12, 11],
    color: "#8c479c",
  },
  quina: {
    name: "Quina",
    min: 5,
    max: 15,
    range: 80,
    first: 1,
    base: 5,
    tiers: [5, 4, 3, 2],
    color: "#465bb4",
  },
  lotomania: {
    name: "Lotomania",
    min: 50,
    max: 50,
    range: 99,
    first: 0,
    base: 50,
    tiers: [20, 19, 18, 17, 16, 15, 0],
    color: "#c77925",
  },
  duplasena: {
    name: "Dupla Sena",
    min: 6,
    max: 15,
    range: 50,
    first: 1,
    base: 6,
    tiers: [6, 5, 4, 3],
    color: "#ad4152",
  },
  timemania: {
    name: "Timemania",
    min: 10,
    max: 10,
    range: 80,
    first: 1,
    base: 10,
    tiers: [7, 6, 5, 4, 3],
    color: "#597c39",
  },
  diadesorte: {
    name: "Dia de Sorte",
    min: 7,
    max: 15,
    range: 31,
    first: 1,
    base: 7,
    tiers: [7, 6, 5, 4],
    color: "#a47126",
  },
  supersete: {
    name: "Super Sete",
    min: 7,
    max: 21,
    range: 9,
    first: 0,
    base: 7,
    tiers: [7, 6, 5, 4, 3],
    color: "#56885d",
  },
  maismilionaria: {
    name: "+Milionária",
    min: 6,
    max: 12,
    range: 50,
    first: 1,
    base: 6,
    tiers: [],
    color: "#34548d",
  },
  federal: {
    name: "Federal",
    min: 1,
    max: 1,
    range: 99999,
    first: 0,
    base: 1,
    tiers: [],
    color: "#42649b",
  },
  loteca: {
    name: "Loteca",
    min: 14,
    max: 14,
    range: 3,
    first: 1,
    base: 14,
    tiers: [],
    color: "#b14e42",
  },
} as const;
export type Mode = keyof typeof modes;
const schemaModes = Object.keys(modes) as [Mode, ...Mode[]];
export const modeKeys = schemaModes.filter(m => m !== "megadavirada") as [Mode, ...Mode[]];
export const contestMode = (mode: Mode, _contest: number): Mode =>
  mode === "megadavirada" ? "megasena" : mode;
export const gameSchema = z
  .object({
    id: z.string().min(1),
    mode: z.enum(schemaModes),
    contest: z.number().int().positive(),
    numbers: z.array(z.number().int()),
    cost: z.number().finite().nonnegative(),
    date: z.string(),
    drawDate: z.string().optional(),
    poolId: z.string().min(1).optional(),
    note: z.string().max(1000),
    extra: z.string().max(100),
    source: z.enum(["manual", "image", "pdf"]),
    createdAt: z.string(),
    manual: z
      .object({
        status: z.enum(["won", "lost"]),
        prize: z.number().nonnegative().nullable(),
      })
      .optional(),
  })
  .superRefine((g, ctx) => {
    const m = modes[g.mode];
    const positional = g.mode === "supersete" || g.mode === "loteca";
    const max = g.mode === "supersete" ? 7 : m.max;
    if (
      g.numbers.length < m.min ||
      g.numbers.length > max ||
      g.numbers.some((n) => n < m.first || n > m.range) ||
      (!positional && new Set(g.numbers).size !== g.numbers.length)
    )
      ctx.addIssue({
        code: "custom",
        path: ["numbers"],
        message: "Confira a quantidade de dezenas, os limites e as repetições.",
      });
  }).transform((g) => ({ ...g, mode: contestMode(g.mode, g.contest) }));
export type Game = z.infer<typeof gameSchema>;
export const drawSchema = z.object({
  mode: z.enum(schemaModes),
  contest: z.number().int().positive(),
  date: z.string(),
  numbers: z.array(z.number().int()).min(1),
  second: z.array(z.number().int()),
  prizes: z.array(
    z.object({
      description: z.string(),
      amount: z.number().nonnegative(),
      winners: z.number().nonnegative(),
    }),
  ),
  nextDate: z.string(),
  nextContest: z.number().int().positive().optional(),
  previousContest: z.number().int().positive().optional(),
  nextPrize: z.number().nonnegative(),
  accumulated: z.boolean(),
  extra: z.string(),
  source: z.enum(["caixa", "guidi", "manual"]),
  updatedAt: z.string(),
}).transform((d) => ({ ...d, mode: contestMode(d.mode, d.contest) }));
export type Draw = z.infer<typeof drawSchema>;
export const drawCounts: Partial<Record<Mode, number>> = {
  megasena: 6,
  megadavirada: 6,
  lotofacil: 15,
  quina: 5,
  lotomania: 20,
  duplasena: 6,
  timemania: 7,
  diadesorte: 7,
  supersete: 7,
  maismilionaria: 6,
};
export function isValidDraw(d: Draw): boolean {
  const m = modes[d.mode],
    count = drawCounts[d.mode];
  if (!count) return d.numbers.length > 0;
  return (
    d.numbers.length === count &&
    d.numbers.every((n) => n >= m.first && n <= m.range) &&
    (d.mode === "supersete" || new Set(d.numbers).size === d.numbers.length)
  );
}
export const key = (mode: Mode, contest: number) => contestMode(mode, contest) + ":" + contest;
export const money = (n: number) =>
  n.toLocaleString(displayLocale(), { style: "currency", currency: "BRL" });
export const num = (n: number, mode?: Mode) =>
  String(n).padStart(mode === "federal" ? 5 : 2, "0");
export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let out = 1;
  for (let i = 1; i <= k; i++) out = (out * (n - i + 1)) / i;
  return Math.round(out);
}
export function assess(game: Game, draw?: Draw) {
  if (game.manual)
    return {
      ...game.manual,
      hits: null,
      detail: "Conferência manual",
    } as const;
  if (!draw || contestMode(draw.mode, draw.contest) !== contestMode(game.mode, game.contest) || draw.contest !== game.contest)
    return {
      status: "pending",
      prize: null,
      hits: null,
      detail: "Aguardando resultado",
    } as const;
  if (!isValidDraw(draw))
    return {
      status: "review",
      prize: null,
      hits: null,
      detail: "Resultado incompleto ou inválido",
    } as const;
  const m = modes[game.mode];
  if (
    [
      "federal",
      "loteca",
      "maismilionaria",
      "timemania",
      "diadesorte",
      "duplasena",
    ].includes(game.mode)
  )
    return {
      status: "review",
      prize: null,
      hits: game.numbers.filter((n) => draw.numbers.includes(n)).length,
      detail: "Confira as regras adicionais e os rateios oficiais",
    } as const;
  const hits =
    game.mode === "supersete"
      ? game.numbers.filter((n, i) => n === draw.numbers[i]).length
      : game.numbers.filter((n) => draw.numbers.includes(n)).length;
  const tiers = m.tiers as readonly number[];
  const payouts = tiers
    .map((t) => ({
      t,
      count:
        game.mode === "lotomania" || game.mode === "supersete"
          ? hits === t
            ? 1
            : 0
          : choose(hits, t) * choose(game.numbers.length - hits, m.base - t),
    }))
    .filter((a) => a.count > 0);
  if (!payouts.length)
    return { status: "lost", prize: 0, hits, detail: "Sem premiação" } as const;
  let total = 0,
    unknown = false;
  for (const { t, count } of payouts) {
    const p = draw.prizes.find((p) =>
      new RegExp("^" + t + "\\s+(acerto|ponto)", "i").test(
        p.description.trim().replace(/^Faixa\s*\d+\s*[-:]\s*/i, ""),
      ),
    );
    if (!p || p.winners === 0 || p.amount <= 0) unknown = true;
    else total += p.amount * count;
  }
  return {
    status: "won",
    prize: unknown ? null : total,
    hits,
    detail: payouts.map((p) => p.count + "× " + p.t + " acertos").join(" · "),
  } as const;
}

/** Render assessment details in the active language without changing cached domain data. */
export function translateAssessmentDetail(detail: string): string {
  return detail.split(" · ").map(part => {
    const match = part.match(/^(\d+)× (\d+) acertos$/);
    return match ? translate("{{count}}× {{hits}} acertos", { count: Number(match[1]), hits: Number(match[2]) }) : translate(part);
  }).join(" · ");
}
