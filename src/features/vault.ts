import {
  createSlice,
  createEntityAdapter,
  type PayloadAction,
} from "@reduxjs/toolkit";
import { z } from "zod";
import {
  gameSchema,
  drawSchema,
  key,
  type Game,
  type Draw,
} from "../domain/lotteries";
import { lotteryApi } from "../services/lotteryApi";
import { poolSchema, type Pool } from "../domain/pools";
const poolAdapter = createEntityAdapter<Pool>({
  sortComparer: (a, b) => b.createdAt.localeCompare(a.createdAt),
});
const adapter = createEntityAdapter<Game>({
  sortComparer: (a, b) => b.createdAt.localeCompare(a.createdAt),
});
export const snapshotSchema = z.object({
  version: z.literal(1),
  games: z.array(gameSchema),
  draws: z.array(drawSchema),
  pools: z.array(poolSchema).default([]),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export const STORAGE = "loteria:v1";
export function loadSnapshot(): Snapshot {
  try {
    return snapshotSchema.parse(
      JSON.parse(localStorage.getItem(STORAGE) ?? "null"),
    );
  } catch {
    return { version: 1, games: [], draws: [], pools: [] };
  }
}
const saved = loadSnapshot();
const initial = adapter.setAll(
  adapter.getInitialState({
    draws: Object.fromEntries(
      saved.draws.map((d) => [key(d.mode, d.contest), d]),
    ) as Record<string, Draw>,
    storageError: false,
    pools: poolAdapter.setAll(poolAdapter.getInitialState(), saved.pools),
  }),
  saved.games,
);
export const vault = createSlice({
  name: "vault",
  initialState: initial,
  reducers: {
    saveGame: adapter.upsertOne,
    deleteGame: adapter.removeOne,
    deleteGames: adapter.removeMany,
    savePool: (s, a: PayloadAction<Pool>) => {
      poolAdapter.upsertOne(s.pools, a.payload);
    },
    deletePool: (s, a: PayloadAction<string>) => {
      poolAdapter.removeOne(s.pools, a.payload);
      for (const g of Object.values(s.entities))
        if (g.poolId === a.payload) delete g.poolId;
    },
    linkPoolGames: (
      s,
      a: PayloadAction<{ poolId: string; gameIds: string[] }>,
    ) => {
      if (!s.pools.entities[a.payload.poolId]) return;
      const selected = new Set(a.payload.gameIds);
      for (const g of Object.values(s.entities)) {
        if (g.poolId === a.payload.poolId && !selected.has(g.id))
          delete g.poolId;
        else if (
          selected.has(g.id) &&
          (!g.poolId || g.poolId === a.payload.poolId)
        )
          g.poolId = a.payload.poolId;
      }
    },
    saveDraw: (s, a: PayloadAction<Draw>) => {
      s.draws[key(a.payload.mode, a.payload.contest)] = a.payload;
    },
    importSnapshot: (s, a: PayloadAction<Snapshot>) => {
      poolAdapter.upsertMany(s.pools, a.payload.pools);
      adapter.upsertMany(s, a.payload.games);
      for (const g of Object.values(s.entities))
        if (g.poolId && !s.pools.entities[g.poolId]) delete g.poolId;
      for (const d of a.payload.draws) s.draws[key(d.mode, d.contest)] = d;
    },
    storageFailed: (s, a: PayloadAction<boolean>) => {
      s.storageError = a.payload;
    },
  },
  extraReducers: (b) =>
    b.addMatcher(lotteryApi.endpoints.getDraw.matchFulfilled, (s, a) => {
      s.draws[key(a.payload.mode, a.payload.contest)] = a.payload;
    }),
});
export const {
  saveGame,
  deleteGame,
  deleteGames,
  saveDraw,
  importSnapshot,
  storageFailed,
  savePool,
  deletePool,
  linkPoolGames,
} = vault.actions;
export const gameSelectors = adapter.getSelectors();

export const poolSelectors = poolAdapter.getSelectors();
