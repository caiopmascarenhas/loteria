import { LocalizedError } from "../i18n/messages";
import { translate } from "../i18n/format";
import { contestMode, modeKeys, modes, type Mode } from "../domain/lotteries";
import type { PSM } from "tesseract.js";
import workerPath from "tesseract.js/dist/worker.min.js?url";
import { fromImage, fromPdfPixels, recognizeRaster } from "./receiptRaster";

export async function readReceipt(
  file: File,
  onProgress: (s: string) => void,
): Promise<string> {
  if (file.size > 15 * 1024 * 1024) throw new LocalizedError({key:"O arquivo deve ter até 15 MB."});
  const { createWorker } = await import("tesseract.js");
  let worker: Awaited<ReturnType<typeof createWorker>> | undefined;
  const ocr = async (source: HTMLCanvasElement, mode: PSM = "6" as PSM, digits = false) => {
    const absolute = (path: string) => new URL(path, window.location.href).href;
    worker ??= await createWorker("por+eng", 1, {
      workerPath: absolute(workerPath), corePath: absolute(import.meta.env.BASE_URL+"ocr"),
      langPath: absolute(import.meta.env.BASE_URL + "ocr"),
      logger: (m) => onProgress(m.status === "recognizing text"
        ? translate("Lendo texto… {{percent}}%",{percent:Math.round(m.progress*100)}) : translate("Preparando reconhecimento…")),
    });
    await worker.setParameters({
      tessedit_pageseg_mode: mode,
      tessedit_char_whitelist: digits ? "0123456789 " : "",
      preserve_interword_spaces: "1",
    });
    return (await worker.recognize(source)).data.text;
  };
  try {
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
      const pdfjs = await import("pdfjs-dist");
      const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
      const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
      const doc = await task.promise;
      try {
        if (doc.numPages > 10) throw new LocalizedError({key:"Use um PDF de até 10 páginas por importação."});
        const pages: string[]=[];
        for(let i=1;i<=doc.numPages;i++) {
          onProgress(translate("Lendo página {{page}} de {{total}}",{page:i,total:doc.numPages}));
          const page=await doc.getPage(i);
          const content=await page.getTextContent();
          const text=content.items.map(item=>"str" in item ? item.str+(item.hasEOL?"\n":" ") : "").join("");
          if(text.trim().length>30) {pages.push(text);continue;}
          const operators=await page.getOperatorList();
          // A full-page iPhone print is a single, very tall embedded image. Use
          // the source pixels instead of rasterizing the A4 thumbnail.
          const candidates=operators.fnArray.flatMap((op,index)=>{
            const args=operators.argsArray[index];
            return op===pdfjs.OPS.paintImageXObject && args && args[2]/args[1]>3 ? [args] : [];
          });
          let extracted=false;
          for(const args of candidates) {
            const image=await new Promise<Parameters<typeof fromPdfPixels>[0]>(resolve=>page.objs.get(args[0],resolve));
            const raster=fromPdfPixels(image);
            if(raster) {
              pages.push(await recognizeRaster(raster,ocr));
              extracted=true;
            }
          }
          if(extracted) continue;
          const viewport=page.getViewport({scale:2.5});
          const canvas=document.createElement("canvas");
          canvas.width=viewport.width;canvas.height=viewport.height;
          await page.render({canvas,viewport}).promise;
          pages.push(await recognizeRaster(fromImage(canvas),ocr));
          canvas.width=canvas.height=1;
        }
        return pages.join("\n");
      } finally { await task.destroy(); }
    }
    if(!file.type.startsWith("image/")) throw new LocalizedError({key:"Selecione uma imagem ou PDF."});
    const bitmap=await createImageBitmap(file);
    try { return await recognizeRaster(fromImage(bitmap),ocr); }
    finally {bitmap.close();}
  } finally {await worker?.terminate();}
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
      (k) => normalized.includes(normalize(modes[k].name).trim()) || normalized.includes(k),
    ) ?? preferred;
  const expected = Number(normalized.match(/linhas da tabela\s+(\d+)/)?.[1] ?? 0);
  const contests = [...normalized.matchAll(/concurso\s*(?:n(?:o|umero)?\s*)?(\d{1,6})/gi)].map(m => m[1]);
  const isTable = expected > 0 || /concurso/i.test(normalized);
  const m = modes[detectedMode];
  const rows: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const clean = line.trim()
      .replace(/^(?:jogo|aposta)\s*(?:[A-Z]|\d{1,3})\s*[:.)-]\s*/i, "")
      .replace(/^[A-Z]\s*[:.)-]?\s+/, "")
      .replace(/[#|]/g,"").replace(/(?<=\d)[Oo](?=\d)|[Oo](?=\d)/g,"0");
    if (detectedMode === "federal" && /^\d{5}$/.test(clean)) { rows.push(String(Number(clean))); continue; }
    if (!/^\d{1,2}(?:[\s,;.-]+\d{1,2})+(?:\s+\d{3,6})?$/.test(clean)) continue;
    const parts=clean.split(/[\s,;.-]+/);
    const hasContest=isTable && parts.at(-1)!.length>=3;
    const contest=hasContest?parts.pop():undefined;
    const values=parts.map(Number);
    if(values.length>=m.min && values.length<=(detectedMode==="supersete"?7:m.max) &&
      (detectedMode==="supersete"||detectedMode==="loteca"||new Set(values).size===values.length) &&
      values.every(n=>n>=m.first&&n<=m.range)) {
      if(expected && !hasContest) continue;
      if(contest) contests.push(contest);
      rows.push(values.join(" "));
    }
  }
  const contest=contests[0]??"";
  const mode=contestMode(detectedMode,Number(contest));
  const purchaseDate=text.match(/Data da Compra:\s*(\d{2})[/-](\d{2})[/-](\d{4})/i);
  const total=text.match(/Total da Compra:\s*R\$\s*([\d.]+),(\d{2})/i);
  const cents=total?Number(total[1].replace(/\./g,""))*100+Number(total[2]):0;
  const unitCost=expected && rows.length===expected && cents>0 && cents%expected===0 &&
    rows.every(row=>row.split(" ").length===rows[0].split(" ").length)?String(cents/expected/100):undefined;
  return {mode,contest,rows,...(new Set(contests).size>1?{ambiguous:true}:{}),
    ...(expected?{expectedRows:expected}:{}),
    ...(purchaseDate?{purchaseDate:purchaseDate[3]+"-"+purchaseDate[2]+"-"+purchaseDate[1]}:{}),
    ...(unitCost?{unitCost}:{})};
}
