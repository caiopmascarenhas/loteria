import { describe, expect, it, vi } from "vitest";
import { MAX_RECEIPTS_PER_SELECTION, nextReceipt, readReceiptBatch } from "./receiptBatch";

const pdf = new File(["pdf"], "primeiro.PDF", { type: "application/pdf" });
const image = new File(["image"], "segundo.png", { type: "image/png" });
const corrupt = new File(["broken"], "erro.pdf", { type: "application/pdf" });

describe("importação em lote", () => {
  it("processa PDF e imagem individualmente, sem misturar concursos e modalidades", async () => {
    const read = vi.fn()
      .mockResolvedValueOnce("MEGA DA VIRADA\nConcurso 3100\n01 02 03 04 05 06\n07 08 09 10 11 12")
      .mockResolvedValueOnce("LOTOFÁCIL\nConcurso 4000\n01 02 03 04 05 06 07 08 09 10 11 12 13 14 15");
    const results = await readReceiptBatch([pdf, image], "megasena", vi.fn(), read);
    expect(read.mock.calls.map(args => args[0])).toEqual([pdf, image]);
    expect(results).toMatchObject([
      { name: "primeiro.PDF", source: "pdf", status: "ready", parsed: { mode: "megasena", contest: "3100", rows: ["1 2 3 4 5 6","7 8 9 10 11 12"] } },
      { name: "segundo.png", source: "image", status: "ready", parsed: { mode: "lotofacil", contest: "4000" } },
    ]);
    expect(results[0].id).not.toBe(results[1].id);
    expect(nextReceipt(results, {})?.id).toBe(results[0].id);
    expect(nextReceipt(results, { [results[0].id]: "saved" })?.id).toBe(results[1].id);
    expect(nextReceipt(results, { [results[0].id]: "saved", [results[1].id]: "skipped" })).toBeUndefined();
  });
  it("mantém o restante do lote quando um arquivo falha", async () => {
    const read = vi.fn().mockRejectedValueOnce(new Error("PDF inválido"))
      .mockResolvedValueOnce("MEGA-SENA\nConcurso 3099\n01 02 03 04 05 06");
    const results = await readReceiptBatch([corrupt, pdf], "megasena", vi.fn(), read);
    expect(results[0]).toMatchObject({ status: "error", message: {key:"Não foi possível ler este arquivo."} });
    expect(nextReceipt(results, {})?.name).toBe(pdf.name);
  });
  it("não junta concursos diferentes dentro de um só comprovante", async () => {
    const read = vi.fn().mockResolvedValue("MEGA-SENA\nConcurso 100\n01 02 03 04 05 06\nConcurso 101\n07 08 09 10 11 12");
    const results = await readReceiptBatch([pdf], "megasena", vi.fn(), read);
    expect(results[0].status).toBe("error");
  });
  it("rejeita lote acima do limite sem começar a leitura", async () => {
    const read = vi.fn();
    await expect(readReceiptBatch(Array(MAX_RECEIPTS_PER_SELECTION + 1).fill(pdf), "megasena", vi.fn(), read)).rejects.toThrow("20");
    expect(read).not.toHaveBeenCalled();
  });
  it("interrompe a fila quando o modal é fechado", async () => {
    const controller = new AbortController();
    const read = vi.fn(async () => { controller.abort(); return ""; });
    const results = await readReceiptBatch([pdf, image], "megasena", vi.fn(), read, controller.signal);
    expect(read).toHaveBeenCalledTimes(1);
    expect(results).toEqual([]);
  });
});
