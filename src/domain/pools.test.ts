import { describe, it, expect } from "vitest";
import { allocateCents, poolSchema, summarizePool, type Pool } from "./pools";
import type { Game, Draw } from "./lotteries";
const a = { id: "a", name: "A", shares: 2, contributionPaid: false };
const b = { id: "b", name: "B", shares: 1, contributionPaid: false };
const pool: Pool = {
  id: "pool",
  name: "Grupo",
  totalShares: 4,
  participants: [a, b],
  note: "",
  createdAt: "2026-12-24",
};
const game: Game = {
  id: "g",
  poolId: pool.id,
  mode: "megasena",
  contest: 1,
  numbers: [1, 2, 3, 4, 5, 6],
  date: "2026-12-24",
  createdAt: "2026-12-24",
  cost: 12,
  source: "manual",
  note: "",
  extra: "",
};
const draw: Draw = {
  mode: "megasena",
  contest: 1,
  date: "24/12/2026",
  numbers: [1, 2, 3, 4, 19, 20],
  second: [],
  prizes: [{ description: "4 acertos", amount: 100, winners: 3 }],
  nextDate: "",
  nextPrize: 0,
  accumulated: false,
  extra: "",
  source: "caixa",
  updatedAt: "2026-12-24",
};
describe("rateio de bolão", () => {
  it("divide proporcionalmente e reserva cotas não atribuídas", () =>
    expect(allocateCents(10000, 4, [a, b])).toEqual({
      byParticipant: { a: 5000, b: 2500 },
      unassigned: 2500,
    }));
  it("distribui diferença de centavos sem perder valor", () => {
    const x = allocateCents(100, 3, [{ ...a, shares: 1 }, b]);
    expect(x.byParticipant.a + x.byParticipant.b + x.unassigned).toBe(100);
    expect(x.byParticipant.a).toBe(34);
  });
  it("não redistribui cotas ausentes", () =>
    expect(allocateCents(10000, 4, []).unassigned).toBe(10000));
  it("rejeita cotas acima do total", () =>
    expect(poolSchema.safeParse({ ...pool, totalShares: 2 }).success).toBe(
      false,
    ));
  it("usa rateio da API no prêmio do grupo e calcula contribuição", () => {
    const s = summarizePool(pool, [game], { "megasena:1": draw });
    expect(s).toMatchObject({
      totalCost: 1200,
      knownPrize: 10000,
      completed: true,
      unassignedShares: 1,
      payout: { byParticipant: { a: 5000, b: 2500 }, unassigned: 2500 },
      contribution: { byParticipant: { a: 600, b: 300 }, unassigned: 300 },
    });
  });
  it("mantém rateio parcial se algum resultado ainda não estiver disponível", () => {
    const s = summarizePool(pool, [game, { ...game, id: "g2", contest: 2 }], {
      "megasena:1": draw,
    });
    expect(s).toMatchObject({ completed: false, knownPrize: 10000, open: 1 });
  });
  it("não estima valores quando o rateio oficial está ausente", () =>
    expect(
      summarizePool(pool, [game], { "megasena:1": { ...draw, prizes: [] } }),
    ).toMatchObject({ completed: false, knownPrize: 0, open: 1 }));
  it("não inclui jogo de outro bolão", () =>
    expect(
      summarizePool(pool, [{ ...game, poolId: "other" }], {
        "megasena:1": draw,
      }),
    ).toMatchObject({ linked: [], knownPrize: 0, completed: false }));
});
