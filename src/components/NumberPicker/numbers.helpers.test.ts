import { describe, expect, it } from "vitest";
import { makeDraft, ticketNumbers, toggleNumber, validDraft } from "./numbers.helpers";
describe("seleção visual de jogos", () => {
  it("não duplica números nem ultrapassa o máximo", () => {
    expect(toggleNumber([1,2], 3, 2)).toEqual([1,2]);
    expect(toggleNumber([1,2], 1, 2)).toEqual([2]);
    expect(toggleNumber([3,4], 1, 3)).toEqual([1,3,4]);
  });
  it("valida modalidades regulares", () => {
    expect(validDraft("megadavirada", [1,2,3,4,5,6])).toBe(true);
    expect(validDraft("lotofacil", [1,2,3])).toBe(false);
  });
  it("mantém posições do Super Sete, Loteca e Federal", () => {
    expect(makeDraft("supersete", [0,2])).toEqual([0,2,-1,-1,-1,-1,-1]);
    expect(validDraft("loteca", Array(14).fill(2))).toBe(true);
    expect(makeDraft("federal", [123])).toEqual([0,0,1,2,3]);
    expect(ticketNumbers("federal", [0,0,1,2,3])).toEqual([123]);
    expect(validDraft("federal", [0,0,1,-1,3])).toBe(false);
  });
});
