import { describe, expect, it } from "vitest";
import { key, contestMode, gameSchema, drawSchema, assess, type Game, type Draw } from "./lotteries";
import { nextVirada, viradaResultCandidates, previousRegularContest } from "./megaVirada";
import { contestHistory } from "./contests";

const game: Game = { id: "g", mode: "megasena", contest: 3100, numbers: [1, 2, 3, 4, 5, 6], cost: 6, date: "2026-12-24", note: "", extra: "", source: "manual", createdAt: "2026-12-24" };
const draw: Draw = { mode: "megasena", contest: 3100, date: "2027-01-01", numbers: [1,2,3,4,5,6], second: [], prizes: [{ description: "6 acertos", amount: 100, winners: 1 }], nextDate: "", nextPrize: 0, accumulated: false, extra: "", source: "caixa", updatedAt: "2027-01-01" };

describe("Mega da Virada", () => {
  it("migrates saved special tickets and draws without losing identifiers", () => {
    const ticket = gameSchema.parse({ ...game, mode: "megadavirada" });
    const result = drawSchema.parse({ ...draw, mode: "megadavirada" });
    expect(ticket.mode).toBe("megasena");
    expect(ticket.id).toBe(game.id);
    expect(result.mode).toBe("megasena");
    expect(assess(ticket, result).status).toBe("won");
    expect(assess(ticket, { ...result, mode: "megadavirada" }).status).toBe("won");
    expect(assess(ticket, { ...result, contest: 3099 }).status).toBe("pending");
    expect(key("megadavirada", 3100)).toBe(key("megasena", 3100));
  });
  it("includes special contests in the unified history", () => {
    expect(contestMode("megasena", 3099)).toBe("megasena");
    expect(previousRegularContest(3101)).toBe(3099);
    expect(contestHistory("megasena", { ...draw, contest: 3101 }, 1)).toEqual([3101,3100,3099,3098,3097]);
  });
  it("identifies the published 2026 schedule without treating it as a result", () => {
    expect(nextVirada(2955, "2026-12-24")).toEqual({ year: 2026, contest: 3100, date: "2027-01-01" });
    expect(viradaResultCandidates("2026-12-24")[0].contest).toBe(2955);
  });
});
