import { translate } from "../i18n/format";
import { z } from "zod";
import { assess, key, type Draw, type Game } from "./lotteries";

const sharesSchema = z.number().int().positive().max(1000000);
export const participantSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(100),
  shares: sharesSchema,
  contributionPaid: z.boolean().default(false),
});
export const poolSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().trim().min(1).max(120),
    totalShares: sharesSchema,
    participants: z.array(participantSchema).max(500),
    note: z.string().max(1000),
    createdAt: z.string(),
  })
  .superRefine((pool, ctx) => {
    if (pool.participants.reduce((s, p) => s + p.shares, 0) > pool.totalShares)
      ctx.addIssue({
        code: "custom",
        path: ["participants"],
        message: "As cotas dos participantes ultrapassam o total do bolão.",
      });
    if (
      new Set(pool.participants.map((p) => p.id)).size !==
      pool.participants.length
    )
      ctx.addIssue({
        code: "custom",
        path: ["participants"],
        message: "Identificadores de participantes duplicados.",
      });
  });
export type Participant = z.infer<typeof participantSchema>;
export type Pool = z.infer<typeof poolSchema>;

export const cents = (amount: number) => Math.round(amount * 100);
export function allocateCents(
  total: number,
  totalShares: number,
  participants: Participant[],
) {
  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    !Number.isInteger(totalShares) ||
    totalShares < 1
  )
    throw Error(translate("Valor ou cotas inválidos."));
  const assigned = participants.reduce((s, p) => s + p.shares, 0);
  if (
    assigned > totalShares ||
    participants.some((p) => !Number.isInteger(p.shares) || p.shares < 1)
  )
    throw Error(translate("Cotas inválidas."));
  const groups = [
    ...participants.map((p) => ({ id: p.id, shares: p.shares })),
    ...(assigned < totalShares
      ? [{ id: null, shares: totalShares - assigned }]
      : []),
  ];
  const divisor = BigInt(totalShares);
  const allocations = groups.map((g, index) => {
    const product = BigInt(total) * BigInt(g.shares);
    return {
      ...g,
      index,
      amount: Number(product / divisor),
      remainder: product % divisor,
    };
  });
  const remaining = total - allocations.reduce((s, p) => s + p.amount, 0);
  const order = [...allocations].sort((a, b) =>
    a.remainder === b.remainder
      ? a.index - b.index
      : a.remainder > b.remainder
        ? -1
        : 1,
  );
  order.slice(0, remaining).forEach((p) => p.amount++);
  return {
    byParticipant: Object.fromEntries(
      allocations.filter((p) => p.id !== null).map((p) => [p.id!, p.amount]),
    ) as Record<string, number>,
    unassigned: allocations.find((p) => p.id === null)?.amount ?? 0,
  };
}

export function summarizePool(
  pool: Pool,
  games: Game[],
  draws: Record<string, Draw>,
) {
  const linked = games.filter((g) => g.poolId === pool.id);
  const assessments = linked.map((g) => ({
    game: g,
    result: assess(g, draws[key(g.mode, g.contest)]),
  }));
  const totalCost = linked.reduce((s, g) => s + cents(g.cost), 0);
  const knownPrize = assessments.reduce(
    (s, { result }) =>
      s +
      (result.status === "won" && result.prize !== null
        ? cents(result.prize)
        : 0),
    0,
  );
  const open = assessments.filter(
    ({ result }) =>
      result.status === "pending" ||
      result.status === "review" ||
      (result.status === "won" && result.prize === null),
  ).length;
  const completed = linked.length > 0 && open === 0;
  const assigned = pool.participants.reduce((s, p) => s + p.shares, 0);
  return {
    linked,
    assessments,
    totalCost,
    knownPrize,
    open,
    completed,
    assigned,
    unassignedShares: pool.totalShares - assigned,
    payout: allocateCents(knownPrize, pool.totalShares, pool.participants),
    contribution: allocateCents(totalCost, pool.totalShares, pool.participants),
  };
}
