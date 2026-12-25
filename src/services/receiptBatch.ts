import { LocalizedError, messageFromError, type LocalizedMessage } from "../i18n/messages";
import { translate } from "../i18n/format";
import type { Mode, Game } from "../domain/lotteries";
import { parseReceipt, readReceipt } from "./receipt";

export const MAX_RECEIPTS_PER_SELECTION = 20;
type ParsedReceipt = ReturnType<typeof parseReceipt>;
type ReceiptBase = {
  id: string;
  name: string;
  source: Exclude<Game["source"], "manual">;
};
export type ReadyReceipt = ReceiptBase & {
  status: "ready";
  raw: string;
  parsed: ParsedReceipt;
};
export type FailedReceipt = ReceiptBase & {
  status: "error";
  message: LocalizedMessage;
};
export type ReceiptReview = ReadyReceipt | FailedReceipt;

export const receiptSource = (file: Pick<File, "type" | "name">): ReceiptBase["source"] =>
  file.type === "application/pdf" || /\.pdf$/i.test(file.name) ? "pdf" : "image";

export async function readReceiptBatch(
  files: readonly File[],
  preferred: Mode,
  onProgress: (message: string) => void,
  reader: typeof readReceipt = readReceipt,
  signal?: AbortSignal,
): Promise<ReceiptReview[]> {
  if (files.length > MAX_RECEIPTS_PER_SELECTION)
    throw new LocalizedError({key:"Selecione até {{count}} arquivos por vez.",values:{count:MAX_RECEIPTS_PER_SELECTION}});
  const results: ReceiptReview[] = [];
  for (const [index, file] of files.entries()) {
    if (signal?.aborted) break;
    const base = { id: crypto.randomUUID(), name: file.name, source: receiptSource(file) };
    const prefix = translate("Arquivo {{index}} de {{total}} · {{name}}:",{index:index+1,total:files.length,name:file.name}) + " ";
    try {
      onProgress(prefix + translate("Preparando…"));
      const raw = await reader(file, message => { if (!signal?.aborted) onProgress(prefix + message); });
      if (signal?.aborted) break;
      const parsed = parseReceipt(raw, preferred);
      if (parsed.ambiguous)
        throw new LocalizedError({key:"O arquivo reúne concursos diferentes. Separe os comprovantes por concurso."});
      results.push({ ...base, status: "ready", raw, parsed });
    } catch (error) {
      if (signal?.aborted) break;
      results.push({ ...base, status: "error", message: messageFromError(error,{key:"Não foi possível ler este arquivo."}) });
    }
  }
  return results;
}

export type ReviewStatus = "saved" | "skipped";
export function nextReceipt(
  items: readonly ReceiptReview[],
  completed: Readonly<Record<string, ReviewStatus>>,
): ReadyReceipt | undefined {
  return items.find((item): item is ReadyReceipt => item.status === "ready" && !completed[item.id]);
}
