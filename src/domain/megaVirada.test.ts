import { describe, expect, it } from "vitest";
import { contestMode, gameSchema, drawSchema, assess, type Game, type Draw } from "./lotteries";
import { nextVirada, viradaResultCandidates, previousRegularContest } from "./megaVirada";
import { contestHistory } from "./contests";

const game: Game = { id: "g", mode: "megasena", contest: 3100, numbers: [1, 2, 3, 4, 5, 6], cost: 6, date: "2026-12-24", note: "", extra: "", source: "manual", createdAt: "2026-12-24" };
const draw: Draw = { mode: "megasena", contest: 3100, date: "2027-01-01", numbers: [1,2,3,4,5,6], second: [], prizes: [{ description: "6 acertos", amount: 100, winners: 1 }], nextDate: "", nextPrize: 0, accumulated: false, extra: "", source: "caixa", updatedAt: "2027-01-01" };

describe("Mega da Virada", () => {
  it("migrates saved special tickets and draws without losing identifiers", () => {
    const ticket = gameSchema.parse(game);
    const result = drawSchema.parse(draw);
    expect(ticket.mode).toBe("megadavirada");
    expect(ticket.id).toBe(game.id);
    expect(result.mode).toBe("megadavirada");
    expect(assess(ticket, result).status).toBe("won");
    expect(assess(ticket, { ...result, mode: "megasena" }).status).toBe("pending");
  });
  it("keeps regular contests separate", () => {
    expect(contestMode("megasena", 3099)).toBe("megasena");
    expect(previousRegularContest(3101)).toBe(3099);
    expect(contestHistory("megasena", { ...draw, contest: 3101 }, 1)).toEqual([3101,3099,3098,3097,3096]);
  });
  it("identifies the published 2026 schedule without treating it as a result", () => {
    expect(nextVirada(2955, "2026-12-24")).toEqual({ year: 2026, contest: 3100, date: "2027-01-01" });
    expect(viradaResultCandidates("2026-12-24")[0].contest).toBe(2955);
  });
});
