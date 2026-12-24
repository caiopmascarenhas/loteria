import { useState } from "react";
import {
  RefreshCw,
  Calendar,
  ExternalLink,
  Search,
  LoaderCircle,
  Database,
} from "lucide-react";
import { useGetDrawQuery } from "../services/lotteryApi";
import {
  modeKeys,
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
import { Balls, ModeTag, Modal, Pagination } from "./Shared";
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
          <input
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
      <h2>{d.date || "Data não informada"}</h2>
      <Balls mode={d.mode} numbers={d.numbers} />
      {d.second.length > 0 && (
        <>
          <small>Segundo sorteio</small>
          <Balls mode={d.mode} numbers={d.second} />
        </>
      )}
      <div className="draw-meta">
        <Calendar size={17} />
        <span>Próximo sorteio: {d.nextDate || "—"}</span>
      </div>
      {d.nextPrize > 0 && (
        <p>
          Estimativa divulgada: <b>{money(d.nextPrize)}</b>
        </p>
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
    [manual, setManual] = useState(false),
    [page, setPage] = useState(1);
  const draws = useAppSelector((s) => s.vault.draws);
  const query = useGetDrawQuery({ mode, contest });
  const current =
    query.currentData ??
    (contest
      ? draws[key(mode, contest)]
      : Object.values(draws)
          .filter((d) => d.mode === mode)
          .sort((a, b) => b.contest - a.contest)[0]);
  const history = Object.values(draws)
    .filter((d) => d.mode === mode && d.contest !== current?.contest)
    .sort((a, b) => b.contest - a.contest);
  const p = Math.min(page, Math.max(1, Math.ceil(history.length / 5)));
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
          setContest(input ? Number(input) : undefined);
        }}
      >
        <label>
          Modalidade
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              setPage(1);
              setContest(undefined);
              setInput("");
            }}
          >
            {modeKeys.map((k) => (
              <option key={k} value={k}>
                {modes[k].name}
              </option>
            ))}
          </select>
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
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw size={20} />
        </button>
      </form>
      {query.isFetching && (
        <div role="status" className="notice">
          <LoaderCircle className="spin" />
          Consultando resultado…
        </div>
      )}
      {query.isError && (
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
      {current && <DrawCard d={current} />}
      <h2 className="section-title">Histórico de consultas</h2>
      {history.length ? (
        history.slice((p - 1) * 5, p * 5).map((d) => (
          <button
            key={key(d.mode, d.contest)}
            className="history-row panel"
            onClick={() => {
              setContest(d.contest);
              setInput(String(d.contest));
            }}
          >
            <span>
              <b>Concurso {d.contest}</b>
              <small>{d.date}</small>
            </span>
            <Balls mode={d.mode} numbers={d.numbers} />
          </button>
        ))
      ) : (
        <div className="empty panel">
          Os concursos consultados ficarão disponíveis aqui.
        </div>
      )}
      <Pagination page={p} total={history.length} size={5} onChange={setPage} />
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
