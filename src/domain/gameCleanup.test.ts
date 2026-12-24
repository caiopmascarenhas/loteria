import { describe, it, expect } from "vitest";
import { isGameCompleted, matchingGames } from "./gameCleanup";
import { key, type Game, type Draw } from "./lotteries";

const game: Game = { id:"a", mode:"megasena", contest:123, numbers:[1,2,3,4,5,6], cost:6, date:"2026-01-01", drawDate:"2026-01-02", note:"", extra:"", source:"manual", createdAt:"2026-01-01" };
const draw: Draw = { mode:"megasena", contest:123, date:"02/01/2026", numbers:[1,2,3,4,20,30], second:[], prizes:[], nextDate:"", nextPrize:0, accumulated:false, extra:"", source:"caixa", updatedAt:"2026-01-02" };
const draws = { [key(game.mode,game.contest)]:draw };
const manual: Game = {...game,id:"b",contest:124,manual:{status:"won",prize:20}};
const pending: Game = {...game,id:"c",contest:125,poolId:"pool"};
const quina: Game = {...game,id:"d",mode:"quina",numbers:[1,2,3,4,5]};

describe("limpeza seletiva",()=>{
  it("não apaga jogos antigos sem confirmação como realizados",()=>{
    expect(isGameCompleted(pending,draws)).toBe(false);
    expect(isGameCompleted(game,draws)).toBe(true);
    expect(isGameCompleted(manual,draws)).toBe(true);
  });
  it("não considera resultados inválidos ou de outra modalidade",()=>{
    expect(isGameCompleted(game,{[key(game.mode,game.contest)]:{...draw,numbers:[]}})).toBe(false);
    expect(isGameCompleted(quina,draws)).toBe(false);
  });
  it("combina situação e categorias sem alterar os registros",()=>{
    const games=[game,manual,pending,quina];
    expect(matchingGames(games,draws,{status:"all",modes:[]})).toEqual(games);
    expect(matchingGames(games,draws,{status:"completed",modes:["megasena"]})).toEqual([game,manual]);
    expect(matchingGames(games,draws,{status:"pending",modes:["megasena"]})).toEqual([pending]);
    expect(matchingGames(games,draws,{status:"pending",modes:["megasena","quina"]})).toEqual([pending,quina]);
    expect(pending.poolId).toBe("pool");
  });
});
