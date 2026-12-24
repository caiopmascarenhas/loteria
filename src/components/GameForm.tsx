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
import "./receiptBatch.css";

export default function GameForm({ existing, initialPoolId, close }: {
  existing?: Game;
  initialPoolId?: string;
  close: () => void;
}) {
  const [items, setItems] = useState<ReceiptReview[]>([]);
  const [completed, setCompleted] = useState<Record<string, ReviewStatus>>({});
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const processing = useRef<AbortController | null>(null);
  const preferredMode = useRef<Mode>("megasena");
  useEffect(() => () => processing.current?.abort(), []);
  const [confirmClose, setConfirmClose] = useState(false);
  const [sourceMenu, setSourceMenu] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const openSource = (input: HTMLInputElement | null) => { input?.click(); setSourceMenu(false); };
  const active = nextReceipt(items, completed);
  const pending = items.filter(item => item.status === "ready" && !completed[item.id]).length;
  const saved = items.filter(item => completed[item.id] === "saved").length;
  const failed = items.filter(item => item.status === "error").length;
  const skipped = items.filter(item => completed[item.id] === "skipped").length;
  const busy = !!progress;

  async function importFiles(files: File[]) {
    if (!files.length || processing.current) return;
    if (files.length > MAX_RECEIPTS_PER_SELECTION) {
      setError("Selecione até " + MAX_RECEIPTS_PER_SELECTION + " arquivos por vez. Você pode adicionar outro lote depois.");
      return;
    }
    const controller = new AbortController();
    processing.current = controller;
    setError("");
    setProgress("Preparando " + files.length + " arquivo(s)…");
    try {
      const reviewed = await readReceiptBatch(files, active?.parsed.mode ?? preferredMode.current, setProgress, undefined, controller.signal);
      if (!controller.signal.aborted) setItems(current => [...current, ...reviewed]);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Não foi possível importar os arquivos.");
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

  return (
    <Modal title={existing ? "Editar jogo" : "Registrar jogos"} close={requestClose}>
      {!existing && (
        <>
          <div className="import-options batch-import-options">
            <button type="button" className="upload" disabled={busy} onClick={() => setSourceMenu(true)}>
              <Camera /><b>Importar prints</b><small>Uma ou várias fotos</small>
            </button>
            <button type="button" className="upload" disabled={busy} onClick={() => setSourceMenu(true)}>
              <FileText /><b>Importar arquivos</b><small>PDFs e imagens</small>
            </button>
            <input hidden ref={photoInput} disabled={busy} type="file" multiple accept="image/*"
              onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void importFiles(files); }} />
            <input hidden ref={cameraInput} disabled={busy} type="file" accept="image/*" capture="environment"
              onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void importFiles(files); }} />
            <input hidden ref={fileInput} disabled={busy} type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.heif,application/pdf"
              onChange={e => { const files = Array.from(e.target.files ?? []); e.target.value = ""; void importFiles(files); }} />
          </div>
          {progress && <div className="notice receipt-progress" role="status"><ScanLine size={20} /><span>{progress}</span></div>}
          {error && <p role="alert" className="error">{error}</p>}
          {items.length > 0 && (
            <section className="receipt-queue" aria-label="Arquivos importados">
              <div className="spread">
                <h3>Comprovantes importados</h3>
                <span className="status">{items.length} arquivo(s)</span>
              </div>
              <p className="muted">{saved} salvo(s) · {pending} para revisar · {failed} com falha{skipped > 0 ? " · " + skipped + " ignorado(s)" : ""}</p>
              <div className="receipt-queue-list">
                {items.map(item => (
                  <article className={"receipt-queue-item " + (active?.id === item.id ? "receipt-current" : "")} key={item.id}>
                    <span className="receipt-icon">{item.status === "error" ? <AlertCircle size={18} /> : completed[item.id] === "saved" ? <CheckCircle size={18} /> : <Clock size={18} />}</span>
                    <div>
                      <b>{item.name}</b>
                      {item.status === "error" ? <small className="error">{item.message}</small> :
                        <small>{modes[item.parsed.mode].name} · {item.parsed.contest ? "Concurso " + item.parsed.contest : "Concurso a confirmar"} · {item.parsed.rows.length} jogo(s) identificado(s)</small>}
                    </div>
                    <span className={"status " + (completed[item.id] === "saved" ? "won" : item.status === "error" || active?.id === item.id ? "pending" : "")}>
                      {item.status === "error" ? "Falha" : completed[item.id] === "saved" ? "Salvo" : completed[item.id] === "skipped" ? "Ignorado" : active?.id === item.id ? "Em revisão" : "Na fila"}
                    </span>
                  </article>
                ))}
              </div>
              {active && <small>Revise e salve um comprovante por vez. Modalidade, concurso e valor são independentes para cada arquivo.</small>}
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
          <h3>{saved ? "Revisão concluída" : "Nenhum jogo salvo"}</h3>
          <p className="muted">{saved} comprovante(s) salvo(s).{failed ? " Os arquivos com falha não foram salvos." : ""}</p>
          <button type="button" className="primary wide" disabled={busy} onClick={close}>Concluir</button>
          <button type="button" className="secondary wide" disabled={busy} onClick={() => { setItems([]); setCompleted({}); }}>Registrar manualmente</button>
        </div>
      )}
      {sourceMenu && (
        <Modal title="Importar comprovantes" size="compact" close={() => setSourceMenu(false)}>
          <div className="form">
            <button type="button" className="secondary wide" onClick={() => openSource(photoInput.current)}> <ScanLine size={20} /> Fototeca</button>
            <button type="button" className="secondary wide" onClick={() => openSource(cameraInput.current)}> <Camera size={20} /> Tirar foto</button>
            <button type="button" className="secondary wide" onClick={() => openSource(fileInput.current)}> <FileText size={20} /> Escolher arquivos</button>
            <button type="button" className="text-btn wide" onClick={() => setSourceMenu(false)}>Cancelar</button>
          </div>
        </Modal>
      )}
      {confirmClose && (
        <Modal title="Encerrar importação?" size="compact" close={() => setConfirmClose(false)}>
          <p>Os jogos já salvos serão mantidos. Os arquivos ainda não revisados não serão registrados.</p>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setConfirmClose(false)}>Continuar revisão</button>
            <button className="danger" onClick={close}>Encerrar</button>
          </div>
        </Modal>
      )}
    </Modal>
  );
}
