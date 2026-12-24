import { describe, it, expect } from "vitest";
import { parseReceipt } from "./receipt";
describe("importação", () => {
  it("reconhece modalidade, concurso e linhas de dezenas", () =>
    expect(
      parseReceipt(
        "MEGA-SENA\nConcurso 1234\nA 01 02 03 04 05 06\nB 03 04 05 06 07 08",
        "quina",
      ),
    ).toEqual({
      mode: "megasena",
      contest: "1234",
      rows: ["1 2 3 4 5 6", "3 4 5 6 7 8"],
    }));
  it("não interpreta números isolados como apostas", () =>
    expect(parseReceipt("Valor 20,00\n2026", "megasena").rows).toEqual([]));
});
