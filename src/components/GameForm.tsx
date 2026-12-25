import { formatMessage, messageFromError, type LocalizedMessage } from "../i18n/messages";
import {useTranslation} from "react-i18next";
import "../screens/Games/ImportReceipt/ImportReceipt.i18n";
import { useEffect, useRef, useState } from "react";
import { Camera, FileText, ScanLine, CheckCircle, AlertCircle, Clock, Check } from "lucide-react";
import { modes, type Game, type Mode } from "../domain/lotteries";
import {
  MAX_RECEIPTS_PER_SELECTION,
  nextReceipt,
  readReceiptBatch,
  type ReceiptReview,
  type ReviewStatus,
} from "../services/receiptBatch";
import { Modal } from "./Shared";
import GameEditor from "./GameEditor";
import ExcelImport from "./ExcelImport";
import "./receiptBatch.css";

export default function GameForm({ existing, initialPoolId, close }: {
  existing?: Game;
  initialPoolId?: string;
  close: () => void;
}) {
  const {t}=useTranslation("screens.games.importReceipt");
  const [excel, setExcel] = useState(false);
  const [items, setItems] = useState<ReceiptReview[]>([]);
  const [completed, setCompleted] = useState<Record<string, ReviewStatus>>({});
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<LocalizedMessage | null>(null);
  const processing = useRef<AbortController | null>(null);
  const preferredMode = useRef<Mode>("megasena");
  useEffect(() => () => processing.current?.abort(), []);
  const [confirmClose, setConfirmClose] = useState(false);
  const active = nextReceipt(items, completed);
  const pending = items.filter(item => item.status === "ready" && !completed[item.id]).length;
  const saved = items.filter(item => completed[item.id] === "saved").length;
  const failed = items.filter(item => item.status === "error").length;
  const skipped = items.filter(item => completed[item.id] === "skipped").length;
  const busy = !!progress;

  async function importFiles(files: File[]) {
    if (!files.length || processing.current) return;
    if (files.length > MAX_RECEIPTS_PER_SELECTION) {
      setError({key:"limit",ns:"screens.games.importReceipt",values:{count:MAX_RECEIPTS_PER_SELECTION}});
      return;
    }
    const controller = new AbortController();
    processing.current = controller;
    setError(null);
    setProgress(t("preparing",{count:files.length}));
    try {
      const reviewed = await readReceiptBatch(files, active?.parsed.mode ?? preferredMode.current, setProgress, undefined, controller.signal);
      if (!controller.signal.aborted) setItems(current => [...current, ...reviewed]);
    } catch (err) {
      if (!controller.signal.aborted) setError(messageFromError(err,{key:"error",ns:"screens.games.importReceipt"}));
    } finally {
      processing.current = null;
      if (!controller.signal.aborted) setProgress("");
    }
  }

  const finish = (status: ReviewStatus) => {
    if (!active) return;
    const next = { ...completed, [active.id]: status };
    setCompleted(next);
    if (items.length === 1 && status === "saved") close();
  };

  const requestClose = () => {
    if (busy || pending) setConfirmClose(true);
    else close();
  };

  if (excel) return <ExcelImport initialPoolId={initialPoolId} close={close} />;
  return (
    <Modal title={existing ? t("edit") : t("register")} close={requestClose}>
      {!existing && (
        <>
          <div className="import-options batch-import-options">
            <label className="upload">
              <Camera />
              <b>{t("prints")}</b>
              <small>{t("photos")}</small>
              <input disabled={busy} type="file" multiple accept="image/*"
                onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void importFiles(files); }} />
            </label>
            <label className="upload">
              <FileText />
              <b>{t("files")}</b>
              <small>{t("pdf")}</small>
              <input disabled={busy} type="file" multiple accept="image/*,application/pdf,.pdf"
                onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void importFiles(files); }} />
            </label>
          </div>
          <button type="button" className="secondary wide" disabled={busy || pending > 0} onClick={() => setExcel(true)}>{t("excel")}</button>
          {progress && <div className="notice receipt-progress" role="status"><ScanLine size={20} /><span>{progress}</span></div>}
          {error && <p role="alert" className="error">{formatMessage(error)}</p>}
          {items.length > 0 && (
            <section className="receipt-queue" aria-label={t("imported")}>
              <div className="spread">
                <h3>{t("receipts")}</h3>
                <span className="status">{t("fileCount",{count:items.length})}</span>
              </div>
              <p className="muted">{t("summary",{saved,pending,failed})}{skipped > 0 ? " · " + t("skippedCount",{count:skipped}) : ""}</p>
              <div className="receipt-queue-list">
                {items.map(item => (
                  <article className={"receipt-queue-item " + (active?.id === item.id ? "receipt-current" : "")} key={item.id}>
                    <span className="receipt-icon">{item.status === "error" ? <AlertCircle size={18} /> : completed[item.id] === "saved" ? <CheckCircle size={18} /> : <Clock size={18} />}</span>
                    <div>
                      <b>{item.name}</b>
                      {item.status === "error" ? <small className="error">{formatMessage(item.message)}</small> :
                        <small>{modes[item.parsed.mode].name} · {item.parsed.contest ? t("contest",{number:item.parsed.contest}) : t("confirmContest")} · {t("gameCount",{count:item.parsed.rows.length})}</small>}
                    </div>
                    <span className={"status " + (completed[item.id] === "saved" ? "won" : item.status === "error" || active?.id === item.id ? "pending" : "")}>
                      {item.status === "error" ? t("failed") : completed[item.id] === "saved" ? t("saved") : completed[item.id] === "skipped" ? t("skipped") : active?.id === item.id ? t("review") : t("queue")}
                    </span>
                  </article>
                ))}
              </div>
              {active && <small>{t("hint")}</small>}
            </section>
          )}
        </>
      )}
      {existing || !items.length || active ? (
        <GameEditor key={active?.id ?? existing?.id ?? "manual"} existing={existing}
          receipt={active} initialPoolId={initialPoolId} disabled={busy}
          onModeChange={mode => { preferredMode.current = mode; }}
          batch={items.length > 1} onSaved={active ? () => finish("saved") : close}
          onSkip={active && items.length > 1 ? () => finish("skipped") : undefined} />
      ) : (
        <div className="receipt-completion">
          <Check size={24} />
          <h3>{saved ? t("done") : t("none")}</h3>
          <p className="muted">{t("savedCount",{count:saved})}{failed ? t("failedNote") : ""}</p>
          <button type="button" className="primary wide" disabled={busy} onClick={close}>{t("finish")}</button>
          <button type="button" className="secondary wide" disabled={busy} onClick={() => { setItems([]); setCompleted({}); }}>{t("manual")}</button>
        </div>
      )}
      {confirmClose && (
        <Modal title={t("closeTitle")} size="compact" close={() => setConfirmClose(false)}>
          <p>{t("closeHint")}</p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setConfirmClose(false)}>{t("continue")}</button>
            <button className="danger" onClick={close}>{t("close")}</button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
