import { contestMode, modeKeys, modes, type Mode } from "../domain/lotteries";
export async function readReceipt(
  file: File,
  onProgress: (s: string) => void,
): Promise<string> {
  if (file.size > 15 * 1024 * 1024)
    throw Error("O arquivo deve ter até 15 MB.");
  const { createWorker } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  const ocr = async (source: File | HTMLCanvasElement) => {
    worker ??= await createWorker("por+eng", 1, {
      logger: (m) =>
        onProgress(
          m.status === "recognizing text"
            ? "Lendo texto… " + Math.round(m.progress * 100) + "%"
            : "Preparando reconhecimento…",
        ),
    });
    return (await worker.recognize(source)).data.text;
  };
  try {
    if (
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf")
    ) {
      const pdfjs = await import("pdfjs-dist");
      const workerUrl = (
        await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
      ).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
      const doc = await task.promise;
      try {
        const pages = [];
        if (doc.numPages > 10)
          throw Error("Use um PDF de até 10 páginas por importação.");
        for (let i = 1; i <= doc.numPages; i++) {
          onProgress("Lendo página " + i + " de " + doc.numPages);
          const p = await doc.getPage(i);
          const c = await p.getTextContent();
          const t = c.items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join("");
          if (t.trim().length > 30) pages.push(t);
          else {
            const viewport = p.getViewport({ scale: 1.7 });
            const canvas = document.createElement("canvas");
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await p.render({ canvas, viewport }).promise;
            pages.push(await ocr(canvas));
          }
        }
        return pages.join("\n");
      } finally {
        await task.destroy();
      }
    }
    if (!file.type.startsWith("image/"))
      throw Error("Selecione uma imagem ou PDF.");
    return await ocr(file);
  } finally {
    await worker?.terminate();
  }
}
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\n ]/g, " ");
export function parseReceipt(text: string, preferred: Mode) {
  const normalized = normalize(text);
  const detectedMode =
    (/mega\s+da\s+virada|megadavirada/.test(normalized) ? "megadavirada" : undefined) ?? modeKeys.find(
      (k) =>
        normalized.includes(normalize(modes[k].name).trim()) ||
        normalized.includes(k),
    ) ?? preferred;
  const contests = [...normalized.matchAll(/concurso\s*(?:n(?:o|umero)?\s*)?(\d{1,6})/gi)].map(m => m[1]);
  const contest = contests[0] ?? "";
  const mode = contestMode(detectedMode, Number(contest));
  const m = modes[mode];
  const rows = text.split(/\r?\n/).flatMap((line) => {
    const clean = line.trim()
      .replace(/^(?:jogo|aposta)\s*(?:[A-Z]|\d{1,3})\s*[:.)-]\s*/i, "")
      .replace(/^[A-Z]\s*[:.)-]?\s+/, "");
    if (mode === "federal" && /^\d{5}$/.test(clean)) return [String(Number(clean))];
    if (!/^\d{1,2}(?:[\s,;.-]+\d{1,2})+$/.test(clean)) return [];
    const values = clean.split(/[\s,;.-]+/).map(Number);
    return values.length >= m.min &&
      values.length <= (mode === "supersete" ? 7 : m.max) &&
      (mode === "supersete" || mode === "loteca" || new Set(values).size === values.length) &&
      values.every((n) => n >= m.first && n <= m.range)
      ? [values.join(" ")]
      : [];
  });
  return { mode, contest, rows, ...(new Set(contests).size > 1 ? { ambiguous: true } : {}) };
}
