import { useState, type FormEvent } from "react";
import { Camera, FileText, ScanLine, Plus, Check } from "lucide-react";
import {
  gameSchema,
  contestMode,
  modes,
  modeKeys,
  type Game,
  type Mode,
} from "../domain/lotteries";
import { readReceipt, parseReceipt } from "../services/receipt";
import { useAppDispatch } from "../app/hooks";
import { saveGame, poolSelectors } from "../features/vault";
import { Modal } from "./Shared";
import ContestBrowser, { useLatestContest } from "./ContestBrowser";
import { toDateInput, knownContestDate } from "../domain/contests";
import { useGetDrawQuery } from "../services/lotteryApi";
import { useAppSelector } from "../app/hooks";
import { key } from "../domain/lotteries";
import NumberPicker from "./NumberPicker/NumberPicker";
import { makeDraft, ticketNumbers, validDraft } from "./NumberPicker/numbers.helpers";
export default function GameForm({
  existing,
  initialPoolId,
  close,
}: {
  existing?: Game;
  initialPoolId?: string;
  close: () => void;
}) {
  const dispatch = useAppDispatch();
  const pools = useAppSelector((s) => poolSelectors.selectAll(s.vault.pools));
  const [poolId, setPoolId] = useState(existing?.poolId ?? initialPoolId ?? "");
  const [mode, setMode] = useState<Mode>(existing?.mode ?? "megasena"),
    [contest, setContest] = useState<string | undefined>(
      existing ? String(existing.contest) : undefined,
    ),
    [enteredDrawDate, setEnteredDrawDate] = useState<string | undefined>(
      undefined,
    ),
    [showContests, setShowContests] = useState(false),
    [drafts, setDrafts] = useState<number[][]>(() => [makeDraft(existing?.mode ?? "megasena", existing?.numbers)]),
    [pickerVersion, setPickerVersion] = useState(0),
    [cost, setCost] = useState(existing ? String(existing.cost) : ""),
    [date, setDate] = useState(
      existing?.date ?? new Date().toLocaleDateString("sv-SE"),
    ),
    [note, setNote] = useState(existing?.note ?? ""),
    [extra, setExtra] = useState(existing?.extra ?? ""),
    [source, setSource] = useState<Game["source"]>(
      existing?.source ?? "manual",
    ),
    [progress, setProgress] = useState(""),
    [error, setError] = useState(""),
    [raw, setRaw] = useState(""),
    [review, setReview] = useState(false),
    [recognizedCount, setRecognizedCount] = useState(0);
  const { latest, upcoming, query: latestQuery } = useLatestContest(mode);
  const contestValue = contest ?? (upcoming ? String(upcoming.contest) : "");
  const contestNumber = Number(contestValue);
  const cachedDraw = useAppSelector(
    (s) => s.vault.draws[key(mode, contestNumber)],
  );
  const [lookupContest, setLookupContest] = useState<number | undefined>(
    existing?.contest,
  );
  const specific = useGetDrawQuery(
    { mode, contest: lookupContest },
    {
      skip:
        !lookupContest ||
        lookupContest !== contestNumber ||
        lookupContest === upcoming?.contest ||
        (mode !== "megadavirada" && (!latest || lookupContest > latest.contest)) ||
        !!cachedDraw,
    },
  );
  const derivedDate =
    contestNumber === upcoming?.contest
      ? upcoming.date
      : toDateInput(
          specific.currentData?.date ??
            cachedDraw?.date ??
            (contestNumber === latest?.contest ? latest?.date : undefined) ??
            knownContestDate(mode, contestNumber),
        );
  const drawDate =
    enteredDrawDate ??
    (existing?.contest === contestNumber && existing?.mode === mode
      ? derivedDate || toDateInput(existing.drawDate)
      : derivedDate);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!drafts.length || !contestValue || !cost || !date) {
      setError("Preencha o concurso, as dezenas, a data e o valor.");
      return;
    }
    if (drafts.some(d => !validDraft(mode, d))) {
      setError("Complete as dezenas de todos os jogos antes de salvar."); return;
    }
    const parsed = drafts.map((draft) =>
      gameSchema.safeParse({
        id: existing?.id ?? crypto.randomUUID(),
        mode,
        contest: contestNumber,
        drawDate: drawDate || undefined,
        poolId: poolId || undefined,
        numbers: ticketNumbers(mode, draft),
        cost: Number(cost),
        date,
        note,
        extra,
        source,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        manual:
          existing?.manual &&
          existing.mode === mode &&
          existing.contest === contestNumber &&
          existing.numbers.join(" ") ===
            ticketNumbers(mode, draft).join(" ")
            ? existing.manual
            : undefined,
      }),
    );
    const invalid = parsed.findIndex((p) => !p.success);
    if (invalid >= 0) {
      setError(
        "Jogo " + (invalid + 1) + ": verifique as dezenas e os valores.",
      );
      return;
    }
    if (existing && drafts.length !== 1) {
      setError("Edite apenas um jogo por vez.");
      return;
    }
    for (const p of parsed) if (p.success) dispatch(saveGame(p.data));
    close();
  };
  async function importFile(file?: File) {
    if (!file) return;
    setError("");
    setProgress("Preparando arquivo…");
    setRaw("");
    setReview(false);
    try {
      const text = await readReceipt(file, setProgress);
      setRaw(text);
      const p = parseReceipt(text, mode);
      if (p.ambiguous) throw Error("O arquivo contém concursos diferentes. Importe um comprovante por concurso para evitar registros incorretos.");
      setMode(p.mode);
      setContest(p.contest || "");
      setEnteredDrawDate(undefined);
      setLookupContest(p.contest ? Number(p.contest) : undefined);
      setDrafts(p.rows.length ? p.rows.map(row => makeDraft(p.mode, row.split(" ").map(Number))) : [makeDraft(p.mode)]);
      setPickerVersion(v => v + 1);
      setRecognizedCount(p.rows.length);
      setSource(
        file.type === "application/pdf" || file.name.endsWith(".pdf")
          ? "pdf"
          : "image",
      );
      setReview(true);
      if (!p.rows.length)
        setError(
          "Não foi possível identificar as dezenas com segurança. Selecione as dezenas manualmente ou consulte o texto reconhecido.",
        );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Não foi possível ler o arquivo.",
      );
    } finally {
      setProgress("");
    }
  }
  return (
    <Modal title={existing ? "Editar jogo" : "Registrar jogos"} close={close}>
      <form onSubmit={submit} className="form">
        {!existing && (
          <div className="import-options">
            <label className="upload">
              <Camera />
              <b>Importar print</b>
              <small>Imagem ou foto</small>
              <input
                disabled={!!progress}
                type="file"
                accept="image/*"
                onChange={(e) => void importFile(e.target.files?.[0])}
              />
            </label>
            <label className="upload">
              <FileText />
              <b>Importar PDF</b>
              <small>Comprovante digital</small>
              <input
                disabled={!!progress}
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => void importFile(e.target.files?.[0])}
              />
            </label>
          </div>
        )}
        {progress && (
          <div role="status" className="notice">
            <ScanLine size={20} />
            {progress}
          </div>
        )}
        {review && (
          <div className="notice">
            <Check size={20} />
            {recognizedCount} jogo(s) identificado(s). Confira as dezenas destacadas abaixo antes de salvar.
          </div>
        )}
        {raw && (
          <details>
            <summary>Ver texto reconhecido</summary>
            <pre className="ocr-text">{raw}</pre>
          </details>
        )}
        <label>
          Modalidade
          <select
            value={mode}
            onChange={(e) => {
              const nextMode = e.target.value as Mode;
              if (!((mode === "megasena" || mode === "megadavirada") &&
                (nextMode === "megasena" || nextMode === "megadavirada"))) {
                setDrafts([makeDraft(nextMode)]);
                setPickerVersion(v => v + 1);
              }
              setMode(nextMode);
              setContest(undefined);
              setLookupContest(undefined);
              setEnteredDrawDate(undefined);
            }}
          >
            {modeKeys.map((k) => (
              <option key={k} value={k}>
                {modes[k].name}
              </option>
            ))}
          </select>
        </label>
        <div className="form-grid">
          <label>
            Concurso
            <input
              required
              inputMode="numeric"
              type="number"
              min="1"
              value={contestValue}
              onChange={(e) => {
                setContest(e.target.value);
                setEnteredDrawDate(undefined);
              }}
              onBlur={() => {
                const n = Number(contestValue);
                const correctMode = contestMode(mode, n);
                if (correctMode !== mode) setMode(correctMode);
                setLookupContest(n || undefined);
              }}
              placeholder="Ex.: 2955"
            />
          </label>
          <label>
            Data da compra
            <input
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>
        <div className="form-grid contest-date-fields">
          <label>
            Data do sorteio
            <input
              type="date"
              value={drawDate}
              onChange={(e) => setEnteredDrawDate(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="secondary"
            onClick={() => setShowContests((v) => !v)}
          >
            {showContests ? "Ocultar concursos" : "Selecionar concurso"}
          </button>
        </div>
        {latestQuery.isFetching && !latest && (
          <small role="status">Consultando calendário da modalidade…</small>
        )}
        {showContests && (
          <ContestBrowser
            key={mode}
            mode={mode}
            latest={latest}
            selected={contestNumber}
            compact
            onSelect={(selection) => {
              setContest(String(selection.contest));
              setEnteredDrawDate(selection.date || undefined);
              setLookupContest(selection.contest);
              setShowContests(false);
            }}
          />
        )}
        <NumberPicker key={pickerVersion} mode={mode} drafts={drafts}
          onChange={setDrafts} single={!!existing} recognized={review && recognizedCount > 0} />
        <div className="form-grid">
          <label>
            Valor por jogo (R$)
            <input
              required
              type="number"
              min="0"
              step=".01"
              inputMode="decimal"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder="0,00"
            />
          </label>
          <label>
            Complemento (opcional)
            <input
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              maxLength={100}
              placeholder="Mês, time, trevos, série…"
            />
          </label>
        </div>
        {pools.length > 0 && (
          <label>
            Bolão (opcional)
            <select value={poolId} onChange={(e) => setPoolId(e.target.value)}>
              <option value="">Jogo individual</option>
              {pools.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <small>
              Vincule apenas jogos do mesmo comprovante coletivo. Informe o
              valor integral do jogo.
            </small>
          </label>
        )}
        <label>
          Observação
          <textarea
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Bolão, comprovante, apelido…"
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="primary wide" disabled={!!progress} type="submit">
          <Plus size={19} />
          {existing ? "Salvar alterações" : "Salvar jogos"}
        </button>
      </form>
    </Modal>
  );
}
