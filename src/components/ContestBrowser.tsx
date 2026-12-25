import { DateField } from "./Pickers";
import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { lotteryApi, useGetDrawQuery } from "../services/lotteryApi";
import { type Draw, type Mode, key } from "../domain/lotteries";
import {
  formatDate,
  contestHistory,
  upcomingForMode,
  knownContestDate,
  toDateInput,
  type ContestSelection,
} from "../domain/contests";
import { ContestSkeleton, Skeleton } from "./Skeleton/Skeleton";
import { Balls } from "./Shared";
import { viradaEdition } from "../domain/megaVirada";

export function useLatestContest(mode: Mode) {
  const query = useGetDrawQuery({ mode }, { refetchOnMountOrArgChange: 120 });
  const cached = useAppSelector((s) =>
    Object.values(s.vault.draws)
      .filter((d) => d.mode === mode && d.source !== "manual")
      .reduce<Draw | undefined>(
        (latest, d) => (!latest || d.contest > latest.contest ? d : latest),
        undefined,
      ),
  );
  const latest = query.currentData ?? cached;
  return { latest, upcoming: upcomingForMode(mode, latest), query };
}

function ContestRow({
  mode,
  contest,
  latest,
  selected,
  onSelect,
  compact,
}: {
  mode: Mode;
  contest: number;
  latest?: Draw;
  selected?: number;
  onSelect: (s: ContestSelection) => void;
  compact?: boolean;
}) {
  const cached = useAppSelector((s) => s.vault.draws[key(mode, contest)]);
  const existing = contest === latest?.contest ? latest : cached;
  const query = useGetDrawQuery(
    { mode, contest },
    { skip: !!existing && existing.source !== "manual" },
  );
  const draw = query.currentData ?? existing;
  const loading = query.isFetching && !draw;
  return (
    <button
      type="button"
      aria-busy={loading}
      className={
        "contest-row " + (selected === contest ? "contest-selected" : "")
      }
      onClick={() =>
        onSelect({
          contest,
          date: toDateInput(draw?.date) || knownContestDate(mode, contest) || "",
          status: "completed",
        })
      }
    >
      <span className="contest-row-info">
        <b>{mode === "megadavirada" && viradaEdition(contest) ? "Edição " + viradaEdition(contest)?.year + " · " : ""}Concurso {contest}</b>
        <small>
          {draw
            ? formatDate(draw.date)
            : knownContestDate(mode, contest)
              ? formatDate(knownContestDate(mode, contest))
              : query.isFetching
              ? <Skeleton width={85} height={11} />
              : "Data indisponível"}
        </small>
      </span>
      {!compact && (draw ? <Balls mode={mode} numbers={draw.numbers} /> : loading &&
        <span className="balls">{Array.from({length: 6}, (_, i) => <Skeleton key={i} width={26} height={26} round />)}</span>)}
      <span className="contest-row-tail">
        {selected === contest ? (
          <Check size={17} />
        ) : loading ? (
          <Skeleton width={62} height={23} />
        ) : (
          <span className={"status " + (draw ? "won" : "pending")}>
            {draw ? "Realizado" : "Não consultado"}
          </span>
        )}
      </span>
    </button>
  );
}

export default function ContestBrowser({
  mode,
  latest,
  selected,
  onSelect,
  compact = false,
  loading = false,
  error = false,
}: {
  mode: Mode;
  latest?: Draw;
  selected?: number;
  onSelect: (s: ContestSelection) => void;
  compact?: boolean;
  loading?: boolean;
  error?: boolean;
}) {
  const [page, setPage] = useState(1);
  const dispatch = useAppDispatch();
  const cache = useAppSelector(s => s.vault.draws);
  const [month, setMonth] = useState("");
  const [found, setFound] = useState<number[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  async function searchMonth() {
    if (!latest || !month) return;
    setSearching(true); setFound(null); setSearchError("");
    const matches: number[] = [];
    try {
      let n = latest.contest, attempts = 0;
      while (n > 0 && attempts++ < 6000) {
        let d = cache[key(mode,n)] ?? (n === latest.contest ? latest : undefined);
        if (!d || d.source === "manual") {
          const req = dispatch(lotteryApi.endpoints.getDraw.initiate({mode,contest:n},{subscribe:false}));
          try { d = await req.unwrap(); } finally { req.unsubscribe(); }
        }
        const date = toDateInput(d.date);
        if (!date) throw Error("Data indisponível para o concurso " + n);
        if (date.slice(0,7) < month) break;
        if (date.startsWith(month)) matches.push(n);
        n = d.previousContest && d.previousContest < n ? d.previousContest : n-1;
      }
      if (attempts >= 6000) setSearchError("Limite de consulta atingido; resultados parciais.");
    } catch { setSearchError("Consulta incompleta. Alguns resultados não puderam ser carregados."); }
    finally { setFound(matches); setPage(1); setSearching(false); }
  }
  const next = upcomingForMode(mode, latest);
  const numbers = searching ? [] : found === null ? contestHistory(mode, latest, page) : found.slice((page-1)*5,page*5);
  const hasMore = found === null ? contestHistory(mode, latest, page + 1).length > 0 : found.length > page*5;
  return (
    <section className={"contest-browser " + (compact ? "compact" : "")}>
      <div className="spread">
        <h3>
          <CalendarDays size={18} /> Próximos concursos
        </h3>
        <span className="muted">Calendário</span>
      </div>
      {next ? (
        <button
          type="button"
          className={
            "contest-row upcoming-row " +
            (selected === next.contest ? "contest-selected" : "")
          }
          onClick={() => onSelect(next)}
        >
          <span className="contest-row-info">
            <b>{mode === "megadavirada" && viradaEdition(next.contest) ? "Edição " + viradaEdition(next.contest)?.year + " · " : ""}Concurso {next.contest}</b>
            <small>Sorteio: {formatDate(next.date)}</small>
          </span>
          <span className="contest-row-tail">
            <span className="status pending">
              <Clock size={13} /> Previsto
            </span>
            {selected === next.contest && <Check size={17} />}
          </span>
        </button>
      ) : loading ? (
        <div role="status" aria-label="Carregando próximo concurso"><ContestSkeleton compact /></div>
      ) : (
        <p className="muted">{error ? "Não foi possível consultar o calendário." : "Próximo concurso ainda não informado pela API."}</p>
      )}
      <small>
        Datas posteriores:{" "}
        <a
          href="https://loterias.caixa.gov.br/Paginas/regras-sorteios.aspx"
          target="_blank"
          rel="noreferrer"
        >
          calendário oficial <ExternalLink size={12} />
        </a>
        .
      </small>
      <div className="form">
        <label>Mês e ano do sorteio<DateField type="month" value={month} disabled={searching} onChange={e=>setMonth(e.target.value)}/></label>
        <button type="button" className="secondary" disabled={!month||!latest||searching} onClick={()=>void searchMonth()}>Buscar concursos</button>
        <button type="button" className="text-btn" disabled={searching} onClick={()=>{setFound(null);setMonth("");setPage(1);setSearchError("");}}>Limpar período</button>
        {searching && <ContestSkeleton compact/>}
        {searchError && <p role="alert" className="error">{searchError}</p>}
        {!searchError && found?.length===0 && <p>Nenhum concurso encontrado no período consultado.</p>}
      </div>
      <div className="spread contest-list-heading">
        <h3>Concursos anteriores</h3>
        {numbers.length > 0 && <small>Mais recentes primeiro</small>}
      </div>
      {numbers.length > 0 ? (
        <>
          <div className="contest-list">
            {numbers.map((contest) => (
              <ContestRow
                key={contest}
                mode={mode}
                contest={contest}
                latest={latest}
                selected={selected}
                onSelect={onSelect}
                compact={compact}
              />
            ))}
          </div>
          <div className="pagination contest-pagination">
            <button
              type="button"
              className="secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Concursos mais recentes"
            >
              <ChevronLeft size={18} />
            </button>
            <span>Página {page}</span>
            <button
              type="button"
              className="secondary"
              disabled={!hasMore}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Concursos mais antigos"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </>
      ) : loading ? (
        <div className="contest-list" role="status" aria-label="Carregando concursos anteriores">
          {Array.from({length: 5}, (_, i) => <ContestSkeleton key={i} compact={compact} />)}
        </div>
      ) : (
        <p className="muted">{error ? "Não foi possível consultar concursos anteriores." : "Nenhum concurso anterior disponível."}</p>
      )}
    </section>
  );
}
