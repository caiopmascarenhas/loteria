import { beforeEach, describe, it, expect, vi } from "vitest";
const data = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => data.set(k, v),
  removeItem: (k: string) => data.delete(k),
});
import { store } from "../app/store";
import { saveGame, deleteGame, STORAGE, snapshotSchema } from "./vault";
import type { Game } from "../domain/lotteries";
const game: Game = {
  id: "abc",
  mode: "megasena",
  contest: 1,
  numbers: [1, 2, 3, 4, 5, 6],
  date: "2026-12-24",
  createdAt: "2026-12-24",
  cost: 6,
  source: "manual",
  note: "",
  extra: "",
};
describe("persistência", () => {
  beforeEach(() => {
    store.dispatch(deleteGame(game.id));
    data.clear();
  });
  it("persiste o registro via middleware e valida o snapshot", () => {
    store.dispatch(saveGame(game));
    expect(snapshotSchema.parse(JSON.parse(data.get(STORAGE)!)).games).toEqual([
      game,
    ]);
  });
  it("persiste exclusão", () => {
    store.dispatch(saveGame(game));
    store.dispatch(deleteGame(game.id));
    expect(snapshotSchema.parse(JSON.parse(data.get(STORAGE)!)).games).toEqual(
      [],
    );
  });
});
