import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  LoaderCircle,
} from "lucide-react";
import { useAppSelector } from "../app/hooks";
import { useGetDrawQuery } from "../services/lotteryApi";
import { type Draw, type Mode, key } from "../domain/lotteries";
import {
  formatDate,
  contestHistory,
  upcomingForMode,
  knownContestDate,
  toDateInput,
  type ContestSelection,
} from "../domain/contests";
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
  return (
    <button
      type="button"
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
              ? "Consultando data…"
              : "Data indisponível"}
        </small>
      </span>
      {!compact && draw && <Balls mode={mode} numbers={draw.numbers} />}
      <span className="contest-row-tail">
        {selected === contest ? (
          <Check size={17} />
        ) : query.isFetching ? (
          <LoaderCircle size={17} className="spin" />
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
}: {
  mode: Mode;
  latest?: Draw;
  selected?: number;
  onSelect: (s: ContestSelection) => void;
  compact?: boolean;
}) {
  const [page, setPage] = useState(1);
  const next = upcomingForMode(mode, latest);
  const numbers = contestHistory(mode, latest, page);
  const hasMore = contestHistory(mode, latest, page + 1).length > 0;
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
      ) : (
        <p className="muted">Próximo concurso ainda não informado pela API.</p>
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
      ) : (
        <p className="muted">Aguardando os dados dos concursos.</p>
      )}
    </section>
  );
}
