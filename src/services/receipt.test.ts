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

it("lê a tabela da Caixa com concurso ao lado de cada jogo e sugere data e valor", () => {
  const text = "Data da Compra: 24/12/2026\nMega-Sena | Concurso\nLinhas da tabela: 2\n01 02 03 04 05 06 3100\n07 08 09 10 11 12 3100\nTotal da Compra: R$ 12,00";
  expect(parseReceipt(text,"quina")).toEqual({
    mode:"megadavirada",contest:"3100",rows:["1 2 3 4 5 6","7 8 9 10 11 12"],
    expectedRows:2,purchaseDate:"2026-12-24",unitCost:"6",
  });
});
it("não estima valor quando faltam linhas", () => {
  expect(parseReceipt("Mega-Sena Concurso\nLinhas da tabela: 2\n01 02 03 04 05 06 3100\nTotal da Compra: R$ 12,00","megasena")).toMatchObject({expectedRows:2,rows:["1 2 3 4 5 6"]});
  expect(parseReceipt("Mega-Sena Concurso\nLinhas da tabela: 2\n01 02 03 04 05 06 3100\nTotal da Compra: R$ 12,00","megasena").unitCost).toBeUndefined();
});
it("não mistura concursos encontrados nas colunas da tabela", () => {
  expect(parseReceipt("Mega-Sena Concurso\nLinhas da tabela: 2\n01 02 03 04 05 06 3099\n07 08 09 10 11 12 3100","megasena").ambiguous).toBe(true);
});
