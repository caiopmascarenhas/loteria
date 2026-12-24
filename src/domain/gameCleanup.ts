import { isValidDraw, key, type Draw, type Game, type Mode } from "./lotteries";

export type CleanupStatus = "all" | "completed" | "pending";
export type CleanupFilter = { status: CleanupStatus; modes: Mode[] };

export function isGameCompleted(game: Game, draws: Record<string, Draw>): boolean {
  if (game.manual) return true;
  const draw = draws[key(game.mode, game.contest)];
  return !!draw && draw.mode === game.mode && draw.contest === game.contest && isValidDraw(draw);
}

export function matchingGames(games: Game[], draws: Record<string, Draw>, filter: CleanupFilter) {
  return games.filter(game =>
    (!filter.modes.length || filter.modes.includes(game.mode)) &&
    (filter.status === "all" || (filter.status === "completed") === isGameCompleted(game, draws)),
  );
}
