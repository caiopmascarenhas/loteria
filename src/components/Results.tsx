import { Select, DateField } from "./Pickers";
import { useState } from "react";
import {
  RefreshCw,
  Calendar,
  ExternalLink,
  Search,
  Database,
} from "lucide-react";
import { useGetDrawQuery } from "../services/lotteryApi";
import {
  modeKeys,
  contestMode,
  modes,
  key,
  money,
  drawSchema,
  isValidDraw,
  type Mode,
  type Draw,
} from "../domain/lotteries";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { saveDraw } from "../features/vault";
import { Balls, ModeTag, Modal } from "./Shared";
import { ResultSkeleton, LoadingHint } from "./Skeleton/Skeleton";
import ContestBrowser, { useLatestContest } from "./ContestBrowser";
import { formatDate, knownContestDate } from "../domain/contests";
export function ManualDraw({
  mode,
  contest,
  close,
}: {
  mode: Mode;
  contest?: number;
  close: () => void;
}) {
  const [n, setN] = useState(String(contest ?? "")),
    [date, setDate] = useState(""),
    [numbers, setNumbers] = useState(""),
    [error, setError] = useState("");
  const dispatch = useAppDispatch();
  return (
    <Modal title="Registrar resultado manual" close={close}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          const d = drawSchema.safeParse({
            mode,
            contest: Number(n),
            date,
            numbers: numbers
              .trim()
              .split(/[\s,;]+/)
              .map(Number),
            second: [],
            prizes: [],
            nextDate: "",
            nextPrize: 0,
            accumulated: false,
            extra: "",
            source: "manual",
            updatedAt: new Date().toISOString(),
          });
          const m = modes[mode];
          if (
            !d.success ||
            !numbers.trim() ||
            !isValidDraw(d.data) ||
            d.data.numbers.some((v) => v < m.first || v > m.range)
          ) {
            setError("Confira o resultado digitado.");
            return;
          }
          dispatch(saveDraw(d.data));
          close();
        }}
      >
        <p>
          Use exclusivamente dezenas de um resultado oficial. O rateio não será
          estimado.
        </p>
        <label>
          Concurso
          <input
            required
            type="number"
            min="1"
            value={n}
            onChange={(e) => setN(e.target.value)}
          />
        </label>
        <label>
          Data do sorteio
          <DateField
            required
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          Dezenas sorteadas
          <textarea
            required
            value={numbers}
            onChange={(e) => setNumbers(e.target.value)}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary">Salvar resultado</button>
      </form>
    </Modal>
  );
}
function DrawCard({ d }: { d: Draw }) {
  return (
    <article className="draw-card">
      <div className="spread">
        <ModeTag mode={d.mode} />
        <span className="muted">Concurso {d.contest}</span>
      </div>
      <h2>{formatDate(d.date)}</h2>
      <Balls mode={d.mode} numbers={d.numbers} />
      {d.second.length > 0 && (
        <>
          <small>Segundo sorteio</small>
          <Balls mode={d.mode} numbers={d.second} />
        </>
      )}
      {d.prizes.length > 0 && (
        <div className="prize-table">
          <div>
            <b>Faixa</b>
            <b>Ganhadores</b>
            <b>Prêmio</b>
          </div>
          {d.prizes.map((p, i) => (
            <div key={i}>
              <span>{p.description}</span>
              <span>{p.winners.toLocaleString("pt-BR")}</span>
              <span>{money(p.amount)}</span>
            </div>
          ))}
        </div>
      )}
      <small className="muted">
        Fonte:{" "}
        {d.source === "manual"
          ? "Registro manual"
          : d.source === "caixa"
            ? "Portal da Caixa"
            : "API Guidi"}{" "}
        · {new Date(d.updatedAt).toLocaleString("pt-BR")}
      </small>
    </article>
  );
}
export default function Results() {
  const [mode, setMode] = useState<Mode>("megasena"),
    [input, setInput] = useState(""),
    [contest, setContest] = useState<number>(),
    [manual, setManual] = useState(false);
  const draws = useAppSelector((s) => s.vault.draws);
  const { latest, upcoming, query: latestQuery } = useLatestContest(mode);
  const future = !!contest && (contest === upcoming?.contest ||
    (mode !== "megadavirada" && !!latest && contest > latest.contest));
  const specific = useGetDrawQuery(
    { mode, contest },
    { skip: !contest || future || contest === latest?.contest },
  );
  const query =
    !contest || contest === latest?.contest ? latestQuery : specific;
  const current = future
    ? undefined
    : !contest || contest === latest?.contest
      ? latest
      : (specific.currentData ?? draws[key(mode, contest)]);
  const nextDate = upcoming?.contest === contest ? upcoming?.date : knownContestDate(mode, contest ?? 0);
  const selectContest = (selection: { contest: number }) => {
    setContest(selection.contest);
    setInput(String(selection.contest));
    document
      .getElementById("contest-detail")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Resultados</h1>
          <p>Consulte concursos e confira o rateio divulgado.</p>
        </div>
        <button className="secondary" onClick={() => setManual(true)}>
          <Database size={18} /> Registrar resultado
        </button>
      </div>
      <form
        className="searchbar panel"
        onSubmit={(e) => {
          e.preventDefault();
          if (input) setMode(contestMode(mode, Number(input)));
          setContest(input ? Number(input) : undefined);
        }}
      >
        <label>
          Modalidade
          <Select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              setContest(undefined);
              setInput("");
            }}
          >
            {modeKeys.map((k) => (
              <option key={k} value={k}>
                {modes[k].name}
              </option>
            ))}
          </Select>
        </label>
        <label>
          Concurso
          <input
            type="number"
            min="1"
            placeholder="Último concurso"
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
        </label>
        <button className="primary" type="submit">
          <Search size={18} /> Consultar
        </button>
        <button
          className="icon-btn"
          type="button"
          aria-label="Atualizar"
          disabled={latestQuery.isFetching || query.isFetching}
          onClick={() => {
            void latestQuery.refetch();
            if (contest && !future && contest !== latest?.contest)
              void specific.refetch();
          }}
        >
          <RefreshCw size={20} />
        </button>
      </form>
      {upcoming && latest && <article className="draw-card scheduled-card" style={{marginBottom:16}}>
        <div className="spread"><strong>Próximo sorteio</strong><span className="status pending">Aguardando sorteio</span></div>
        <div className="spread"><ModeTag mode={mode}/><span>Concurso {upcoming.contest}</span></div>
        {latest.nextContest === upcoming.contest && latest.nextPrize > 0 && <div><small>Prêmio estimado</small><h2>{money(latest.nextPrize)}</h2></div>}
        <div className="draw-meta"><Calendar size={18}/><span>{formatDate(upcoming.date)}</span></div>
      </article>}
      <section id="contest-detail" className="contest-detail">
        {!future && query.isFetching && (current
          ? <LoadingHint label="Atualizando resultado…" />
          : <ResultSkeleton />)}
        {!future && query.isError && (
          <div className="notice warning">
            A consulta online não respondeu.{" "}
            {current
              ? "Exibindo resultado salvo."
              : "Você pode inserir um resultado manualmente."}{" "}
            <a
              href="https://loterias.caixa.gov.br"
              target="_blank"
              rel="noreferrer"
            >
              Portal da Caixa <ExternalLink size={13} />
            </a>
          </div>
        )}
        {future && contest !== upcoming?.contest && (
          <article className="draw-card scheduled-card">
            <div className="spread">
              <ModeTag mode={mode} />
              <span className="status pending">Aguardando sorteio</span>
            </div>
            <h2>Concurso {contest}</h2>
            <div className="draw-meta">
              <Calendar size={18} />
              <span>Data prevista: {formatDate(nextDate)}</span>
            </div>
            {upcoming?.contest === contest &&
              latest?.nextContest === contest &&
              latest.nextPrize > 0 && (
                <p>
                  Estimativa divulgada pela Caixa:{" "}
                  <b>{money(latest.nextPrize)}</b>
                </p>
              )}
            <p className="muted">
              Resultado e premiação disponíveis somente após a apuração oficial.
            </p>
          </article>
        )}
        {current && <><h3>{current.contest === latest?.contest ? "Último resultado" : "Resultado do concurso consultado"}</h3><DrawCard d={current} /></>}
      </section>
      <div className="panel contest-panel">
        <ContestBrowser
          key={mode}
          mode={mode}
          latest={latest}
          loading={latestQuery.isFetching && !latest}
          error={latestQuery.isError && !latest}
          selected={contest ?? latest?.contest}
          onSelect={selectContest}
        />
      </div>
      {manual && (
        <ManualDraw
          mode={mode}
          contest={contest}
          close={() => setManual(false)}
        />
      )}
    </>
  );
}
