import { expect, it } from "vitest";
import { longestTableRun } from "./receiptRaster";

it("separa os limites da tabela de linhas isoladas da interface", () => {
  expect(longestTableRun([100, 500, 1000, 1150, 1300, 1450, 1675, 1825, 1880, 2200], 800))
    .toEqual([1000,1150,1300,1450,1675,1825]);
});
