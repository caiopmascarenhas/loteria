import { describe, expect, it } from "vitest";
import {
  formatDate,
  historicalNumbers,
  scheduledContest,
  toDateInput,
} from "./contests";
import type { Draw } from "./lotteries";

const latest: Draw = {
  mode: "megasena",
  contest: 3099,
  date: "15/12/2026",
  numbers: [1, 2, 3, 4, 5, 6],
  second: [],
  prizes: [],
  nextDate: "01/01/2027",
  nextContest: 3100,
  nextPrize: 0,
  accumulated: false,
  extra: "",
  source: "caixa",
  updatedAt: "2026-12-24",
};

describe("calendário de concursos", () => {
  it("usa número e data publicados pela fonte", () =>
    expect(scheduledContest(latest)).toEqual({
      contest: 3100,
      date: "2027-01-01",
      status: "scheduled",
    }));
  it("não inventa concursos futuros", () =>
    expect(
      scheduledContest({ ...latest, nextContest: undefined }),
    ).toBeUndefined());
  it("não usa um registro manual como calendário oficial", () =>
    expect(scheduledContest({ ...latest, source: "manual" })).toBeUndefined());
  it("pagina concursos anteriores sem incluir números futuros", () =>
    expect(historicalNumbers(3099, 2)).toEqual([3094, 3093, 3092, 3091, 3090]));
  it("respeita o predecessor anunciado", () =>
    expect(historicalNumbers(10, 1, 5, 8)).toEqual([10, 8, 7, 6, 5]));
  it("termina no concurso 1", () =>
    expect(historicalNumbers(3, 1)).toEqual([3, 2, 1]));
  it("normaliza e valida datas", () => {
    expect(toDateInput("31/02/2026")).toBe("");
    expect(formatDate("2027-01-01")).toBe("01/01/2027");
  });
});
