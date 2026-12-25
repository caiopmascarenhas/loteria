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
const headers = ["Modalidade", "Concurso", "Dezenas", "Valor", "Data da compra", "Observação"];
export async function downloadTemplate() {
  const x = await load();
  const book = x.utils.book_new();
  x.utils.book_append_sheet(book, x.utils.aoa_to_sheet([headers, ["Mega-Sena", 2955, "01 02 03 04 05 06", 6, "2026-12-24", "Exemplo"]]), "Jogos");
  x.writeFile(book, "modelo-jogos.xlsx");
}
export type ExcelRow = { id: string; label: string; game?: Game; error?: string };
export async function readExcel(files: File[]): Promise<ExcelRow[]> {
  const x = await load();
  const result: ExcelRow[] = [];
  for (const file of files) {
    try {
      if (file.size > 10 * 1024 * 1024) throw Error("Arquivo acima de 10 MB.");
      const book = x.read(await file.arrayBuffer(), { type: "array" });
      for (const name of book.SheetNames) {
        const rows = x.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: "", raw: false });
        if (!rows.length) continue;
        const columns = rows[0].map(normalize);
        const get = (row: unknown[], ...keys: string[]) => row[columns.findIndex(c => keys.includes(c))];
        for (const [i, row] of rows.slice(1).entries()) {
          if (row.every(v => String(v ?? "").trim() === "")) continue;
          const id = crypto.randomUUID(), label = file.name + " / " + name + " / linha " + (i + 2);
          const modeText = normalize(get(row, "modalidade", "tipo", "mode"));
          const mode = modeText === "megadavirada" ? "megasena" : modeKeys.find(k => normalize(k) === modeText || normalize(modes[k].name) === modeText);
          const raw = String(get(row, "dezenas", "numeros") ?? "").trim();
          const cost = String(get(row, "valor", "valorporjogo") ?? "").trim().replace(/^R\$\s*/, "");
          const date = String(get(row, "datadacompra", "data") ?? "").trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1");
          const parsed = gameSchema.safeParse({ id, mode, contest: Number(get(row, "concurso")), numbers: raw ? raw.split(/[\s,;\-]+/).map(Number) : [], cost: cost ? Number(cost.includes(",") ? cost.replace(/\./g, "").replace(",", ".") : cost) : NaN, date, note: String(get(row, "observacao") ?? ""), extra: "", source: "manual", createdAt: new Date().toISOString() });
          const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
          result.push(parsed.success && validDate ? { id, label, game: parsed.data } : { id, label, error: "Confira modalidade, concurso, dezenas, valor e data." });
          if (result.length >= 2000) throw Error("Limite de 2.000 linhas por importação.");
        }
      }
    } catch (e) { result.push({ id: crypto.randomUUID(), label: file.name, error: e instanceof Error ? e.message : "Falha na leitura." }); }
  }
  return result;
}
