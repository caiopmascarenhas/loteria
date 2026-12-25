import { formatMessage, type LocalizedMessage } from "../i18n/messages";
import { formatReceiptPreview } from "../i18n/format";
import { displayLocale } from "../i18n/format";
import {useTranslation} from "react-i18next";
import "../screens/Games/Editor/Editor.i18n";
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
  const {t}=useTranslation("screens.games.editor");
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
    [error, setError] = useState<LocalizedMessage | null>(null),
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
    setError(null);
    if (!drafts.length || !contestValue || !cost || !date) {
      setError({key:"required",ns:"screens.games.editor"});
      return;
    }
    if (drafts.some(d => !validDraft(mode, d))) {
      setError({key:"complete",ns:"screens.games.editor"}); return;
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
        {key:"invalid",ns:"screens.games.editor",values:{number:invalid+1}},
      );
      return;
    }
    if (existing && drafts.length !== 1) {
      setError({key:"single",ns:"screens.games.editor"});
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
                ? t("recognized",{count:recognizedCount}) + (receipt.parsed.expectedRows && receipt.parsed.expectedRows !== recognizedCount ? t("missing",{count:receipt.parsed.expectedRows}) : "") + t("verify")
                : t("notRecognized")}
            </div>
            <details>
              <summary>{t("raw")}</summary>
              <pre className="ocr-text">{formatReceiptPreview(receipt.raw)}</pre>
            </details>
          </>
        )}
        <label>
          {t("mode")}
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
            {t("contest")}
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
              placeholder={t("example")}
            />
          </label>
          <label>
            {t("purchase")}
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
            {t("draw")}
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
            {showContests ? t("hide") : t("select")}
          </button>
        </div>
        {latestQuery.isFetching && !latest && (
          <LoadingHint label={t("calendar")} />
        )}
        {specific.isFetching && !drawDate && <LoadingHint label={t("loading")} />}
        {specific.isError && !drawDate && <small>{t("unavailable")}</small>}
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
            {t("cost")}
            <input
              required
              type="number"
              min="0"
              step=".01"
              inputMode="decimal"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              placeholder={new Intl.NumberFormat(displayLocale(),{minimumFractionDigits:2}).format(0)}
            />
          </label>
          <label>
            {t("extra")}
            <input
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              maxLength={100}
              placeholder={t("extraHint")}
            />
          </label>
        </div>
        {pools.length > 0 && (
          <label>
            {t("pool")}
            <Select value={poolId} onChange={(e) => setPoolId(e.target.value)}>
              <option value="">{t("individual")}</option>
              {pools.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <small>
              {t("poolHint")}
            </small>
          </label>
        )}
        <label>
          {t("note")}
          <textarea
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("noteHint")}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {formatMessage(error)}
          </p>
        )}
        <button className="primary wide" disabled={disabled} type="submit">
          <Plus size={19} />
          {existing ? t("saveEdit") : batch ? t("saveFile") : t("save")}
        </button>
        {onSkip && <button type="button" className="secondary wide" onClick={onSkip} disabled={disabled}>{t("skip")}</button>}
      </form>
  );
}
