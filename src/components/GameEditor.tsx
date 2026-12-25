import { Select, DateField } from "./Pickers";
import { useState, type FormEvent } from "react";
import { Plus, Check } from "lucide-react";
import {
  gameSchema,
  contestMode,
  modes,
  modeKeys,
  type Game,
  type Mode,
} from "../domain/lotteries";
import type { ReadyReceipt } from "../services/receiptBatch";
import { useAppDispatch } from "../app/hooks";
import { saveGame, poolSelectors } from "../features/vault";

import { LoadingHint } from "./Skeleton/Skeleton";
import ContestBrowser, { useLatestContest } from "./ContestBrowser";
import { toDateInput, knownContestDate } from "../domain/contests";
import { useGetDrawQuery } from "../services/lotteryApi";
import { useAppSelector } from "../app/hooks";
import { key } from "../domain/lotteries";
import NumberPicker from "./NumberPicker/NumberPicker";
import { makeDraft, ticketNumbers, validDraft } from "./NumberPicker/numbers.helpers";
export default function GameEditor({
  existing,
  initialPoolId,
  receipt,
  onSaved,
  onSkip,
  disabled = false,
  batch = false,
  onModeChange,
}: {
  existing?: Game;
  initialPoolId?: string;
  receipt?: ReadyReceipt;
  onSaved: () => void;
  onSkip?: () => void;
  disabled?: boolean;
  batch?: boolean;
  onModeChange?: (mode: Mode) => void;
}) {
  const dispatch = useAppDispatch();
  const pools = useAppSelector((s) => poolSelectors.selectAll(s.vault.pools));
  const [poolId, setPoolId] = useState(existing?.poolId ?? initialPoolId ?? "");
  const [mode, setMode] = useState<Mode>(existing?.mode ?? receipt?.parsed.mode ?? "megasena"),
    [contest, setContest] = useState<string | undefined>(
      existing ? String(existing.contest) : receipt?.parsed.contest,
    ),
    [enteredDrawDate, setEnteredDrawDate] = useState<string | undefined>(
      undefined,
    ),
    [showContests, setShowContests] = useState(false),
    [drafts, setDrafts] = useState<number[][]>(() =>
      receipt?.parsed.rows.length
        ? receipt.parsed.rows.map(row => makeDraft(receipt.parsed.mode, row.split(" ").map(Number)))
        : [makeDraft(existing?.mode ?? receipt?.parsed.mode ?? "megasena", existing?.numbers)]
    ),
    [pickerVersion, setPickerVersion] = useState(0),
    [cost, setCost] = useState(existing ? String(existing.cost) : receipt?.parsed.unitCost ?? ""),
    [date, setDate] = useState(
      existing?.date ?? receipt?.parsed.purchaseDate ?? new Date().toLocaleDateString("sv-SE"),
    ),
    [note, setNote] = useState(existing?.note ?? ""),
    [extra, setExtra] = useState(existing?.extra ?? ""),
    [error, setError] = useState(""),
    [review, setReview] = useState(!!receipt);
  const source = existing?.source ?? receipt?.source ?? "manual";
  const recognizedCount = receipt?.parsed.rows.length ?? 0;
  const { latest, upcoming, query: latestQuery } = useLatestContest(mode);
  const contestValue = contest ?? (upcoming ? String(upcoming.contest) : "");
  const contestNumber = Number(contestValue);
  const cachedDraw = useAppSelector(
    (s) => s.vault.draws[key(mode, contestNumber)],
  );
  const [lookupContest, setLookupContest] = useState<number | undefined>(
    existing?.contest ?? (receipt?.parsed.contest ? Number(receipt.parsed.contest) : undefined),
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
    if (disabled) return;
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
    onSaved();
  };
  return (
      <form onSubmit={submit} className="form" inert={disabled}>
        {receipt && (
          <>
            <div className={"notice " + (recognizedCount ? "" : "warning")}>
              <Check size={20} />
              {recognizedCount
                ? recognizedCount + " jogo(s) identificado(s)." + (receipt.parsed.expectedRows && receipt.parsed.expectedRows !== recognizedCount ? " A tabela contém " + receipt.parsed.expectedRows + " linhas; revise os jogos que faltam." : "") + " Confira as dezenas e o valor antes de salvar."
                : "Não foi possível identificar as dezenas. Confira o texto e selecione-as manualmente."}
            </div>
            <details>
              <summary>Ver texto reconhecido</summary>
              <pre className="ocr-text">{receipt.raw}</pre>
            </details>
          </>
        )}
        <label>
          Modalidade
          <Select
            value={mode}
            onChange={(e) => {
              const nextMode = e.target.value as Mode;
              if (!((mode === "megasena" || mode === "megadavirada") &&
                (nextMode === "megasena" || nextMode === "megadavirada"))) {
                setDrafts([makeDraft(nextMode)]);
                setPickerVersion(v => v + 1);
              }
              setMode(nextMode);
              onModeChange?.(nextMode);
              setReview(false);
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
          </Select>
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
            <DateField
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
            <DateField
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
          <LoadingHint label="Consultando calendário da modalidade…" />
        )}
        {specific.isFetching && !drawDate && <LoadingHint label="Consultando data do sorteio…" />}
        {specific.isError && !drawDate && <small>Data indisponível. Informe a data se souber.</small>}
        {showContests && (
          <ContestBrowser
            key={mode}
            mode={mode}
            latest={latest}
            loading={latestQuery.isFetching && !latest}
            error={latestQuery.isError && !latest}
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
            <Select value={poolId} onChange={(e) => setPoolId(e.target.value)}>
              <option value="">Jogo individual</option>
              {pools.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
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
        <button className="primary wide" disabled={disabled} type="submit">
          <Plus size={19} />
          {existing ? "Salvar alterações" : batch ? "Salvar jogos deste arquivo" : "Salvar jogos"}
        </button>
        {onSkip && <button type="button" className="secondary wide" onClick={onSkip} disabled={disabled}>Ignorar este arquivo</button>}
      </form>
  );
}
