import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import { z } from "zod";
import { isViradaContest, viradaResultCandidates, previousRegularContest } from "../domain/megaVirada";
import {
  type Mode,
  drawSchema,
  isValidDraw,
  type Draw,
} from "../domain/lotteries";
const rawSchema = z.object({
  numero: z.number().int().positive(),
  dataApuracao: z.string(),
  listaDezenas: z.array(z.coerce.number()).min(1),
  listaDezenasSegundoSorteio: z.array(z.coerce.number()).nullish(),
  listaRateioPremio: z
    .array(
      z.object({
        descricaoFaixa: z.string(),
        valorPremio: z.number(),
        numeroDeGanhadores: z.number(),
      }),
    )
    .nullish(),
  dataProximoConcurso: z.string().nullish(),
  numeroConcursoProximo: z.number().int().nullish(),
  numeroConcursoAnterior: z.number().int().nullish(),
  valorEstimadoProximoConcurso: z.number().nullish(),
  acumulado: z.boolean().nullish(),
  nomeTimeCoracaoMesSorte: z.string().nullish(),
});
export const lotteryApi = createApi({
  reducerPath: "lotteryApi",
  baseQuery: fakeBaseQuery<{ message: string }>(),
  keepUnusedDataFor: 300,
  refetchOnReconnect: true,
  endpoints: (b) => ({
    getDraw: b.query<Draw, { mode: Mode; contest?: number }>({
      async queryFn({ mode, contest }, api) {
        const apiMode = mode === "megadavirada" ? "megasena" : mode;
        const candidates: (number | undefined)[] = contest !== undefined ? [contest]
          : mode === "megadavirada" ? viradaResultCandidates().slice(0, 2).map(e => e.contest)
          : [undefined];
        if (mode === "megasena" && contest && isViradaContest(contest))
          return { error: { message: "Este concurso pertence à Mega da Virada." } };
        for (const target of candidates) {
        const suffix = target ? String(target) : "";
        const urls = [
          [
            "caixa",
            "https://servicebus2.caixa.gov.br/portaldeloterias/api/" +
              apiMode +
              (suffix ? "/" + suffix : ""),
          ],
          [
            "guidi",
            "https://api.guidi.dev.br/loteria/" +
              apiMode +
              "/" +
              (suffix || "ultimo"),
          ],
        ] as const;
        for (const [source, url] of urls) {
          try {
            const response = await fetch(url, {
              headers: { Accept: "application/json" },
              signal: AbortSignal.any([api.signal, AbortSignal.timeout(9000)]),
            });
            if (!response.ok) continue;
            const d = rawSchema.parse(await response.json());
            if (target && d.numero !== target) continue;
            // An ordinary latest-result request may return the annual special.
            if (mode === "megasena" && isViradaContest(d.numero)) {
              if (!target) candidates.push(previousRegularContest(d.numero));
              break;
            }
            // Never award a regular draw to a ticket registered as Mega da Virada.
            if (mode === "megadavirada" && !isViradaContest(d.numero)) continue;
            const result = drawSchema.parse({
              mode,
              contest: d.numero,
              date: d.dataApuracao,
              numbers: d.listaDezenas,
              second: d.listaDezenasSegundoSorteio ?? [],
              prizes: (d.listaRateioPremio ?? []).map((p) => ({
                description: p.descricaoFaixa,
                amount: p.valorPremio,
                winners: p.numeroDeGanhadores,
              })),
              nextDate: d.dataProximoConcurso ?? "",
              nextContest:
                d.numeroConcursoProximo && d.numeroConcursoProximo > d.numero
                  ? d.numeroConcursoProximo
                  : undefined,
              previousContest:
                d.numeroConcursoAnterior &&
                d.numeroConcursoAnterior > 0 &&
                d.numeroConcursoAnterior < d.numero
                  ? d.numeroConcursoAnterior
                  : undefined,
              nextPrize: d.valorEstimadoProximoConcurso ?? 0,
              accumulated: d.acumulado ?? false,
              extra: d.nomeTimeCoracaoMesSorte ?? "",
              source,
              updatedAt: new Date().toISOString(),
            });
            if (!isValidDraw(result)) continue;
            return { data: result };
          } catch {
            if (api.signal.aborted) break;
          }
        }
        }
        return {
          error: {
            message:
              "Não foi possível consultar a fonte de resultados. Tente novamente ou registre o resultado manualmente.",
          },
        };
      },
    }),
  }),
});
export const { useGetDrawQuery } = lotteryApi;
