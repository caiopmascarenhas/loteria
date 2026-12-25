import { Select } from "./Pickers";
import "./reportResponsive.css";
import { useState } from "react";
import { useAppDispatch, useAppSelector } from "../app/hooks";
import { poolSelectors, saveGame } from "../features/vault";
import { modes, money } from "../domain/lotteries";
import { downloadTemplate, readExcel, type ExcelRow } from "../services/excelImport";
import { Balls, Modal } from "./Shared";
import { ResultSkeleton } from "./Skeleton/Skeleton";

export default function ExcelImport({ close, initialPoolId }: { close: () => void; initialPoolId?: string }) {
  const dispatch = useAppDispatch();
  const pools = useAppSelector(s => poolSelectors.selectAll(s.vault.pools));
  const [pool, setPool] = useState(initialPoolId ?? "");
  const [rows, setRows] = useState<ExcelRow[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = rows.filter(r => r.game && !excluded.includes(r.id));
  async function run(action: () => Promise<void>) {
    setBusy(true); setError("");
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível concluir a operação."); }
    finally { setBusy(false); }
  }
  return <Modal title="Importar planilhas Excel" close={() => { if (!busy) close(); }}>
    <div className="form report-form">
      <p>Use a planilha modelo. Cada linha representa um jogo, com modalidade, concurso, dezenas, valor e data da compra.</p>
      <button type="button" className="secondary wide" disabled={busy} onClick={() => void run(downloadTemplate)}>Baixar planilha modelo</button>
      <label className="secondary file-btn">Selecionar planilhas
        <input type="file" accept=".xlsx,.xls" multiple disabled={busy} onChange={e => {
          const files = Array.from(e.target.files ?? []); e.target.value = "";
          if (!files.length) return;
          if (files.length > 20) { setError("Selecione até 20 arquivos por vez."); return; }
          void run(async () => { setRows(await readExcel(files)); setExcluded([]); });
        }} />
      </label>
      {busy && <ResultSkeleton />}
      {error && <p className="error" role="alert">{error}</p>}
      <label>Bolão para os jogos selecionados
        <Select value={pool} disabled={busy} onChange={e => setPool(e.target.value)}>
          <option value="">Jogos individuais</option>
          {pools.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </label>
      {!!rows.length && <p>{selected.length} selecionado(s) · {rows.filter(r => !r.game).length} inválido(s)</p>}
      {rows.map(r => <article key={r.id} className="game-card" style={{minWidth:0, overflowWrap:"anywhere"}}>
        <small>{r.label}</small>
        {r.game ? <>
          <label style={{display:"flex", alignItems:"center", gap:8}}>
            <input type="checkbox" checked={!excluded.includes(r.id)} disabled={busy} onChange={e => setExcluded(old => e.target.checked ? old.filter(id => id !== r.id) : [...old,r.id])}/>
            {modes[r.game.mode].name} · Concurso {r.game.contest}
          </label>
          <Balls mode={r.game.mode} numbers={r.game.numbers}/>
          <small>{money(r.game.cost)} · {r.game.date}</small>
        </> : <p className="error">{r.error}</p>}
      </article>)}
      <button className="primary wide" disabled={busy || !selected.length} onClick={() => {
        for (const r of selected) if (r.game) dispatch(saveGame({...r.game, poolId: pool || undefined}));
        close();
      }}>Salvar {selected.length} jogo(s)</button>
    </div>
  </Modal>;
}
