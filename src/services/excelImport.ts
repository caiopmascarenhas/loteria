import { LocalizedError, messageFromError, type LocalizedMessage } from "../i18n/messages";
import i18n from "../i18n";
import "./ExcelImport/ExcelImport.i18n";
const t=(key:string,options?:Record<string,unknown>)=>i18n.t(key,{...options,ns:"services.excelImport"});
import { gameSchema, modes, modeKeys, type Game } from "../domain/lotteries";

type Sheet = { SheetNames: string[]; Sheets: Record<string, unknown> };
type Excel = {
  read: (data: ArrayBuffer, options: object) => Sheet;
  utils: {
    sheet_to_json: (sheet: unknown, options: object) => unknown[][];
    aoa_to_sheet: (rows: unknown[][]) => unknown;
    book_new: () => Sheet;
    book_append_sheet: (book: Sheet, sheet: unknown, name: string) => void;
  };
  writeFile: (book: Sheet, name: string) => void;
};
const url = "https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs";
const load = async (): Promise<Excel> => await import(/* @vite-ignore */ url) as Excel;
const normalize = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const headers = () => [t("mode"), t("contest"), t("numbers"), t("amount"), t("date"), t("note")];
export async function downloadTemplate() {
  const x = await load();
  const book = x.utils.book_new();
  x.utils.book_append_sheet(book, x.utils.aoa_to_sheet([headers(), ["Mega-Sena", 2955, "01 02 03 04 05 06", 6, "2026-12-24", t("example")]]), t("games"));
  x.writeFile(book, t("filename"));
}
export type ExcelRow = { id: string; label: string; game?: Game; error?: LocalizedMessage; rowNumber?: number };
export async function readExcel(files: File[]): Promise<ExcelRow[]> {
  const x = await load();
  const result: ExcelRow[] = [];
  for (const file of files) {
    try {
      if (file.size > 10 * 1024 * 1024) throw new LocalizedError({key:"size",ns:"services.excelImport"});
      const book = x.read(await file.arrayBuffer(), { type: "array" });
      for (const name of book.SheetNames) {
        const rows = x.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: "", raw: false });
        if (!rows.length) continue;
        const columns = rows[0].map(normalize);
        const get = (row: unknown[], ...keys: string[]) => row[columns.findIndex(c => keys.includes(c))];
        for (const [i, row] of rows.slice(1).entries()) {
          if (row.every(v => String(v ?? "").trim() === "")) continue;
          const id = crypto.randomUUID(), label = file.name + " / " + name;
          const modeText = normalize(get(row, "modalidade", "tipo", "mode", "lottery"));
          const mode = modeText === "megadavirada" ? "megasena" : modeKeys.find(k => normalize(k) === modeText || normalize(modes[k].name) === modeText);
          const raw = String(get(row, "dezenas", "numeros", "numbers") ?? "").trim();
          const cost = String(get(row, "valor", "valorporjogo", "amount", "importe") ?? "").trim().replace(/^R\$\s*/, "");
          const date = String(get(row, "datadacompra", "data", "purchasedate", "fechadecompra") ?? "").trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
          const parsed = gameSchema.safeParse({ id, mode, contest: Number(get(row, "concurso", "draw", "sorteo")), numbers: raw ? raw.split(/[\s,;\-]+/).map(Number) : [], cost: cost ? Number(cost.includes(",") ? cost.replace(/\./g, "").replace(",", ".") : cost) : NaN, date, note: String(get(row, "observacao", "note", "observacion") ?? ""), extra: "", source: "manual", createdAt: new Date().toISOString() });
          const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
          result.push(parsed.success && validDate ? { id, label, rowNumber:i+2, game: parsed.data } : { id, label, rowNumber:i+2, error: {key:"invalid",ns:"services.excelImport"} });
          if (result.length >= 2000) throw new LocalizedError({key:"limit",ns:"services.excelImport"});
        }
      }
    } catch (e) { result.push({ id: crypto.randomUUID(), label: file.name, error: messageFromError(e,{key:"error",ns:"services.excelImport"}) }); }
  }
  return result;
}
