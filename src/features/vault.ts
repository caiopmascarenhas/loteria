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
const adapter = createEntityAdapter<Game>({
  sortComparer: (a, b) => b.createdAt.localeCompare(a.createdAt),
});
export const snapshotSchema = z.object({
  version: z.literal(1),
  games: z.array(gameSchema),
  draws: z.array(drawSchema),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export const STORAGE = "loteria:v1";
export function loadSnapshot(): Snapshot {
  try {
    return snapshotSchema.parse(
      JSON.parse(localStorage.getItem(STORAGE) ?? "null"),
    );
  } catch {
    return { version: 1, games: [], draws: [] };
  }
}
const saved = loadSnapshot();
const initial = adapter.setAll(
  adapter.getInitialState({
    draws: Object.fromEntries(
      saved.draws.map((d) => [key(d.mode, d.contest), d]),
    ) as Record<string, Draw>,
    storageError: false,
  }),
  saved.games,
);
export const vault = createSlice({
  name: "vault",
  initialState: initial,
  reducers: {
    saveGame: adapter.upsertOne,
    deleteGame: adapter.removeOne,
    saveDraw: (s, a: PayloadAction<Draw>) => {
      s.draws[key(a.payload.mode, a.payload.contest)] = a.payload;
    },
    importSnapshot: (s, a: PayloadAction<Snapshot>) => {
      adapter.upsertMany(s, a.payload.games);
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
export const { saveGame, deleteGame, saveDraw, importSnapshot, storageFailed } =
  vault.actions;
export const gameSelectors = adapter.getSelectors();
