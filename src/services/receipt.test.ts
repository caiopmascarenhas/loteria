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

it("identifica Mega da Virada e vários jogos rotulados", () => {
  expect(parseReceipt("Mega da Virada\nConcurso 3100\nJogo 1: 01 02 03 04 05 06\nAposta B: 07 08 09 10 11 12", "megasena")).toEqual({
    mode: "megadavirada", contest: "3100", rows: ["1 2 3 4 5 6","7 8 9 10 11 12"],
  });
});
it("sinaliza arquivos com concursos diferentes", () => {
  expect(parseReceipt("Concurso 100\n01 02 03 04 05 06\nConcurso 101\n01 02 03 04 05 06","megasena").ambiguous).toBe(true);
});
