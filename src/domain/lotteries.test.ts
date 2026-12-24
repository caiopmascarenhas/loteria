import { describe, it, expect } from "vitest";
import { assess, gameSchema, type Game, type Draw } from "./lotteries";
const game: Game = {
  id: "a",
  mode: "megasena",
  contest: 123,
  numbers: [1, 2, 3, 4, 5, 6],
  cost: 6,
  date: "2026-12-24",
  note: "",
  extra: "",
  source: "manual",
  createdAt: "2026-12-24",
};
const draw: Draw = {
  mode: "megasena",
  contest: 123,
  date: "24/12/2026",
  numbers: [1, 2, 3, 4, 20, 30],
  second: [],
  prizes: [{ description: "4 acertos", amount: 100, winners: 100 }],
  nextDate: "",
  nextPrize: 0,
  accumulated: false,
  extra: "",
  source: "caixa",
  updatedAt: "2026-12-24",
};
describe("conferência", () => {
  it("marca pendente quando não há resultado", () =>
    expect(assess(game).status).toBe("pending"));
  it("confere quadra", () =>
    expect(assess(game, draw)).toMatchObject({
      status: "won",
      hits: 4,
      prize: 100,
    }));
  it("confere combinações múltiplas", () =>
    expect(
      assess({ ...game, numbers: [1, 2, 3, 4, 5, 6, 7] }, draw),
    ).toMatchObject({ status: "won", prize: 300 }));
  it("não inventa valor sem rateio", () =>
    expect(assess(game, { ...draw, prizes: [] }).prize).toBeNull());
  it("não usa concurso incorreto", () =>
    expect(assess(game, { ...draw, contest: 456 }).status).toBe("pending"));
  it("rejeita dezenas duplicadas", () =>
    expect(
      gameSchema.safeParse({ ...game, numbers: [1, 1, 2, 3, 4, 5] }).success,
    ).toBe(false));
  it("respeita conferência manual", () =>
    expect(
      assess({ ...game, manual: { status: "won", prize: 20 } }, draw).prize,
    ).toBe(20));
});
