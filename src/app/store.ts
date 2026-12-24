import {
  configureStore,
  createListenerMiddleware,
  isAnyOf,
} from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import {
  vault,
  saveGame,
  deleteGame,
  deleteGames,
  saveDraw,
  importSnapshot,
  storageFailed,
  gameSelectors,
  poolSelectors,
  savePool,
  deletePool,
  linkPoolGames,
  STORAGE,
} from "../features/vault";
import { lotteryApi } from "../services/lotteryApi";
const listener = createListenerMiddleware();
export const store = configureStore({
  reducer: {
    vault: vault.reducer,
    [lotteryApi.reducerPath]: lotteryApi.reducer,
  },
  middleware: (g) =>
    g().prepend(listener.middleware).concat(lotteryApi.middleware),
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
const start = listener.startListening.withTypes<RootState, AppDispatch>();
start({
  matcher: isAnyOf(
    saveGame,
    deleteGame,
    deleteGames,
    savePool,
    deletePool,
    linkPoolGames,
    saveDraw,
    importSnapshot,
    lotteryApi.endpoints.getDraw.matchFulfilled,
  ),
  effect: (_, api) => {
    const v = api.getState().vault;
    try {
      localStorage.setItem(
        STORAGE,
        JSON.stringify({
          version: 1,
          games: gameSelectors.selectAll(v),
          draws: Object.values(v.draws),
          pools: poolSelectors.selectAll(v.pools),
        }),
      );
      if (v.storageError) api.dispatch(storageFailed(false));
    } catch {
      api.dispatch(storageFailed(true));
    }
  },
});
setupListeners(store.dispatch);
