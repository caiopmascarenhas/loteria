import { formatMessage, messageFromError, type LocalizedMessage } from "../i18n/messages";
import { formatDate } from "../domain/contests";
import {useTranslation} from "react-i18next";
import "../screens/Games/ImportExcel/ImportExcel.i18n";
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
  const {t}=useTranslation("screens.games.importExcel");
  const dispatch = useAppDispatch();
  const pools = useAppSelector(s => poolSelectors.selectAll(s.vault.pools));
  const [pool, setPool] = useState(initialPoolId ?? "");
  const [rows, setRows] = useState<ExcelRow[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LocalizedMessage | null>(null);
  const selected = rows.filter(r => r.game && !excluded.includes(r.id));
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(null);
    try { await action(); } catch (e) { setError(messageFromError(e,{key:"error",ns:"screens.games.importExcel"})); }
    finally { setBusy(false); }
  }
  return <Modal title={t("title")} close={() => { if (!busy) close(); }}>
    <div className="form report-form">
      <p>{t("hint")}</p>
      <button type="button" className="secondary wide" disabled={busy} onClick={() => void run(downloadTemplate)}>{t("template")}</button>
      <label className="secondary file-btn">{t("select")}
        <input type="file" accept=".xlsx,.xls" multiple disabled={busy} onChange={e => {
          const files = Array.from(e.target.files ?? []); e.target.value = "";
          if (!files.length) return;
          if (files.length > 20) { setError({key:"limit",ns:"screens.games.importExcel"}); return; }
          void run(async () => { setRows(await readExcel(files)); setExcluded([]); });
        }} />
      </label>
      {busy && <ResultSkeleton />}
      {error && <p className="error" role="alert">{formatMessage(error)}</p>}
      <label>{t("pool")}
        <Select value={pool} disabled={busy} onChange={e => setPool(e.target.value)}>
          <option value="">{t("individual")}</option>
          {pools.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </label>
      {!!rows.length && <p>{t("summary",{selected:selected.length,invalid:rows.filter(r=>!r.game).length})}</p>}
      {rows.map(r => <article key={r.id} className="game-card" style={{minWidth:0, overflowWrap:"anywhere"}}>
        <small>{r.label}{r.rowNumber ? " / " + formatMessage({key:"row",ns:"services.excelImport",values:{number:r.rowNumber}}) : ""}</small>
        {r.game ? <>
          <label style={{display:"flex", alignItems:"center", gap:8}}>
            <input type="checkbox" checked={!excluded.includes(r.id)} disabled={busy} onChange={e => setExcluded(old => e.target.checked ? old.filter(id => id !== r.id) : [...old,r.id])}/>
            {modes[r.game.mode].name} · {t("contest",{number:r.game.contest})}
          </label>
          <Balls mode={r.game.mode} numbers={r.game.numbers}/>
          <small>{money(r.game.cost)} · {formatDate(r.game.date)}</small>
        </> : <p className="error">{r.error ? formatMessage(r.error) : t("error")}</p>}
      </article>)}
      <button className="primary wide" disabled={busy || !selected.length} onClick={() => {
        for (const r of selected) if (r.game) dispatch(saveGame({...r.game, poolId: pool || undefined}));
        close();
      }}>{t("save",{count:selected.length})}</button>
    </div>
  </Modal>;
}
