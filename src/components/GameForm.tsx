import { useState, type FormEvent } from "react";
import { Camera, FileText, ScanLine, Plus, Check } from "lucide-react";
import {
  gameSchema,
  modes,
  modeKeys,
  type Game,
  type Mode,
} from "../domain/lotteries";
import { readReceipt, parseReceipt } from "../services/receipt";
import { useAppDispatch } from "../app/hooks";
import { saveGame } from "../features/vault";
import { Modal } from "./Shared";
export default function GameForm({
  existing,
  close,
}: {
  existing?: Game;
  close: () => void;
}) {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<Mode>(existing?.mode ?? "megasena"),
    [contest, setContest] = useState(existing ? String(existing.contest) : ""),
    [rows, setRows] = useState(existing?.numbers.join(" ") ?? ""),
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
    [review, setReview] = useState(false);
  const m = modes[mode];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const lines = rows.trim().split(/\n+/).filter(Boolean);
    if (!lines.length || !contest || !cost || !date) {
      setError("Preencha o concurso, as dezenas, a data e o valor.");
      return;
    }
    const parsed = lines.map((line, i) =>
      gameSchema.safeParse({
        id: existing?.id ?? crypto.randomUUID(),
        mode,
        contest: Number(contest),
        numbers: line
          .trim()
          .split(/[\s,;]+/)
          .map(Number),
        cost: Number(cost),
        date,
        note,
        extra,
        source,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
      }),
    );
    const invalid = parsed.findIndex((p) => !p.success);
    if (invalid >= 0) {
      setError(
        "Jogo " + (invalid + 1) + ": verifique as dezenas e os valores.",
      );
      return;
    }
    if (existing && lines.length !== 1) {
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
      setMode(p.mode);
      if (p.contest) setContest(p.contest);
      if (p.rows.length) setRows(p.rows.join("\n"));
      setSource(
        file.type === "application/pdf" || file.name.endsWith(".pdf")
          ? "pdf"
          : "image",
      );
      setReview(true);
      if (!p.rows.length)
        setError(
          "Não foi possível identificar as dezenas com segurança. Copie-as do texto reconhecido ou digite manualmente.",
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
            Confira os campos reconhecidos antes de salvar. Nenhum arquivo é
            enviado para análise externa.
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
            onChange={(e) => setMode(e.target.value as Mode)}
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
              value={contest}
              onChange={(e) => setContest(e.target.value)}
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
        <label>
          Dezenas{" "}
          <small>
            Separe por espaços; um jogo por linha. {m.min}–
            {mode === "supersete" ? 7 : m.max} números, de {m.first} a {m.range}
            .
            {mode === "supersete" || mode === "loteca"
              ? " Mantenha a ordem das colunas/partidas."
              : ""}
          </small>
          <textarea
            required
            rows={4}
            value={rows}
            onChange={(e) => setRows(e.target.value)}
            placeholder={
              mode === "megasena" ? "01 14 22 35 46 59" : "Digite as dezenas"
            }
          />
        </label>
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
