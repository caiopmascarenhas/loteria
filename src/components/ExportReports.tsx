import { Select, DateField } from "./Pickers";
import "./reportResponsive.css";
import { useState } from "react";
import { useAppSelector } from "../app/hooks";
import { gameSelectors, poolSelectors } from "../features/vault";
import { assess,key,modeKeys,modes } from "../domain/lotteries";
import { gameReport,poolReports,exportReports } from "../services/reportExport";
import { Modal } from "./Shared";
import { ResultSkeleton } from "./Skeleton/Skeleton";

export default function ExportReports({ kind, ids, close }: {kind:"games"|"pools";ids:string[];close:()=>void}){
 const v=useAppSelector(s=>s.vault);
 const games=gameSelectors.selectAll(v),pools=poolSelectors.selectAll(v.pools);
 const [scope,setScope]=useState("filtered"),[mode,setMode]=useState("all"),[status,setStatus]=useState("all"),[contest,setContest]=useState(""),[from,setFrom]=useState(""),[to,setTo]=useState(""),[format,setFormat]=useState<"xlsx"|"pdf">("xlsx"),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const selectedGames=games.filter(g=>(scope==="all"||ids.includes(g.id))&&(mode==="all"||g.mode===mode)&&(status==="all"||assess(g,v.draws[key(g.mode,g.contest)]).status===status)&&(!contest||g.contest===Number(contest))&&(!from||g.date>=from)&&(!to||g.date<=to));
 const selectedPools=pools.filter(p=>scope==="all"||ids.includes(p.id));
 const count=kind==="games"?selectedGames.length:selectedPools.length;
 return <Modal title={kind==="games"?"Exportar jogos":"Exportar bolões"} close={()=>{if(!busy)close();}}>
 <div className="form report-form">
 <label>Registros<Select value={scope} onChange={e=>setScope(e.target.value)}><option value="filtered">Seleção atual</option><option value="all">Todos os registros</option></Select></label>
 {kind==="games"&&<>
 <label>Modalidade<Select value={mode} onChange={e=>setMode(e.target.value)}><option value="all">Todas</option>{modeKeys.map(k=><option key={k} value={k}>{modes[k].name}</option>)}</Select></label>
 <label>Status<Select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todos</option><option value="won">Premiado</option><option value="lost">Não premiado</option><option value="pending">Aguardando</option><option value="review">Conferência manual</option></Select></label>
 <label>Concurso<input type="number" min="1" value={contest} onChange={e=>setContest(e.target.value)}/></label>
 <div className="form-grid"><label>Compra a partir de<DateField type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Compra até<DateField type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div>
 </>}
 <label>Formato<Select value={format} onChange={e=>setFormat(e.target.value==="pdf"?"pdf":"xlsx")}><option value="xlsx">Excel (.xlsx)</option><option value="pdf">PDF (.pdf)</option></Select></label>
 <p>{count} registro(s) para exportar. {kind==="pools"?"Inclui participantes, cotas, pagamentos, jogos e rateio conhecido.":""}</p>
 {busy&&<ResultSkeleton/>}{error&&<p className="error" role="alert">{error}</p>}
 <button className="primary wide" disabled={busy||!count||!!(from&&to&&from>to)} onClick={async()=>{setBusy(true);setError("");try{await exportReports(kind==="games"?[gameReport(selectedGames,v.draws,pools)]:poolReports(selectedPools,games,v.draws),format,"loteria-"+kind);close();}catch(e){setError(e instanceof Error?e.message:"Falha ao exportar.");}finally{setBusy(false);}}}>{busy?"Gerando arquivo…":"Baixar relatório"}</button>
 </div></Modal>;
}
