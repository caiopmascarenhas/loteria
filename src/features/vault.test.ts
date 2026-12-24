import { beforeEach, describe, it, expect, vi } from "vitest";
const data = new Map<string, string>();
vi.stubGlobal("localStorage", {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => data.set(k, v),
  removeItem: (k: string) => data.delete(k),
});
import { store } from "../app/store";
import {
  saveGame,
  deleteGame,
  deleteGames,
  savePool,
  deletePool,
  linkPoolGames,
  STORAGE,
  snapshotSchema,
} from "./vault";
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

describe("persistência de bolões", () => {
  const p = {
    id: "pool-test",
    name: "Grupo teste",
    totalShares: 2,
    participants: [
      { id: "p", name: "Teste", shares: 1, contributionPaid: false },
    ],
    createdAt: "2026-12-24",
    note: "",
  };
  beforeEach(() => {
    store.dispatch(deleteGame(game.id));
    store.dispatch(deletePool(p.id));
    data.clear();
  });
  it("aceita snapshots legados sem bolões", () =>
    expect(
      snapshotSchema.parse({ version: 1, games: [game], draws: [] }).pools,
    ).toEqual([]));
  it("salva participantes e vínculos no mesmo snapshot", () => {
    store.dispatch(savePool(p));
    store.dispatch(saveGame(game));
    store.dispatch(linkPoolGames({ poolId: p.id, gameIds: [game.id] }));
    const snap = snapshotSchema.parse(JSON.parse(data.get(STORAGE)!));
    expect(snap.pools).toEqual([p]);
    expect(snap.games[0]?.poolId).toBe(p.id);
  });
  it("limpeza em lote preserva bolões, participantes e jogos não selecionados", () => {
    const extra = { ...game, id: "extra", poolId: p.id };
    const keep = { ...game, id: "keep", poolId: p.id };
    try {
      store.dispatch(savePool(p));
      store.dispatch(saveGame({ ...game, poolId: p.id }));
      store.dispatch(saveGame(extra));
      store.dispatch(saveGame(keep));
      store.dispatch(deleteGames([game.id, extra.id]));
      const snap = snapshotSchema.parse(JSON.parse(data.get(STORAGE)!));
      expect(snap.games).toEqual([keep]);
      expect(snap.pools).toEqual([p]);
    } finally {
      store.dispatch(deleteGame(extra.id));
      store.dispatch(deleteGame(keep.id));
    }
  });
  it("excluir bolão desvincula, mas não apaga comprovante", () => {
    store.dispatch(savePool(p));
    store.dispatch(saveGame({ ...game, poolId: p.id }));
    store.dispatch(deletePool(p.id));
    const snap = snapshotSchema.parse(JSON.parse(data.get(STORAGE)!));
    expect(snap.pools).toEqual([]);
    expect(snap.games[0]?.id).toBe(game.id);
    expect(snap.games[0]?.poolId).toBeUndefined();
  });
});
