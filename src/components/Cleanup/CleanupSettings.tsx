import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Trash2, AlertTriangle, Check, ArrowDownToLine } from "lucide-react";
import { useAppDispatch, useAppSelector, useAppStore } from "../../app/hooks";
import { gameSelectors, deleteGames } from "../../features/vault";
import { modeKeys, modes, type Mode } from "../../domain/lotteries";
import { matchingGames, type CleanupStatus } from "../../domain/gameCleanup";
import { Modal } from "../Shared";
import "./cleanup.css";

const options = [
  { value: "all", label: "Todos os jogos", detail: "Inclui todo o histórico." },
  { value: "completed", label: "Jogos realizados", detail: "Com resultado divulgado ou conferência manual." },
  { value: "pending", label: "Jogos em progresso", detail: "Ainda sem resultado confirmado." },
] as const;

export default function CleanupSettings({ backup, onDeleted }: {
  backup: () => void; onDeleted: (count: number) => void;
}) {
  const {t}=useTranslation();
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const vault = useAppSelector(s=>s.vault);
  const games = gameSelectors.selectAll(vault);
  const [status,setStatus] = useState<CleanupStatus>("all");
  const [categories,setCategories] = useState<Mode[]>([]);
  const [confirm,setConfirm] = useState<string[] | null>(null);
  const [changed,setChanged] = useState(false);
  const filter={status,modes:categories};
  const matched=matchingGames(games,vault.draws,filter);
  const linked=matched.filter(g=>g.poolId).length;
  const counts=Object.fromEntries(options.map(o=>[o.value,matchingGames(games,vault.draws,{status:o.value,modes:categories}).length]));
  const categoryLabel=categories.length?categories.map(m=>modes[m].name).join(", "):t("Todas as modalidades");
  const toggle=(mode:Mode)=>setCategories(current=>current.includes(mode)?current.filter(m=>m!==mode):[...current,mode]);

  const remove=()=>{
    if(!confirm)return;
    const current=store.getState().vault;
    const exact=matchingGames(gameSelectors.selectAll(current),current.draws,filter).map(g=>g.id);
    if(exact.length!==confirm.length||exact.some(id=>!confirm.includes(id))) {
      setConfirm(exact);setChanged(true);return;
    }
    if(!exact.length){setConfirm(null);return;}
    dispatch(deleteGames(exact));
    setConfirm(null);setChanged(false);onDeleted(exact.length);
  };
  return <section className="panel settings cleanup-settings">
    <div className="spread"><h2>{t("Limpar jogos")}</h2><Trash2 size={21} className="cleanup-icon" /></div>
    <p>{t("Exclua somente os registros desejados deste dispositivo.")}</p>
    <fieldset className="cleanup-fieldset">
      <legend>{t("Situação")}</legend>
      {options.map(option=><label className={"cleanup-option "+(status===option.value?"active":"")} key={option.value}>
        <input type="radio" name="cleanup-status" checked={status===option.value}
          onChange={()=>setStatus(option.value)} />
        <span><b>{t(option.label)}</b><small>{t(option.detail)}</small></span>
        <span className="cleanup-count">{counts[option.value]}</span>
      </label>)}
    </fieldset>
    <fieldset className="cleanup-fieldset">
      <legend>{t("Modalidades")}</legend>
      <button type="button" className={"cleanup-chip "+(!categories.length?"active":"")} aria-pressed={!categories.length} onClick={()=>setCategories([])}>
        {t("Todas")}{" "}{!categories.length&&<Check size={14}/>}
      </button>
      <div className="cleanup-categories">
        {modeKeys.map(mode=><button type="button" key={mode} className={"cleanup-chip "+(categories.includes(mode)?"active":"")}
          aria-pressed={categories.includes(mode)} onClick={()=>toggle(mode)}>
          {modes[mode].name} {categories.includes(mode)&&<Check size={14}/>}
        </button>)}
      </div>
    </fieldset>
    <div className="cleanup-summary" aria-live="polite">
      <strong>{t("{{count}} jogo(s) selecionado(s)",{count:matched.length})}</strong>
      {linked>0&&<small>{t("{{count}} vinculado(s) a bolões. A exclusão recalculará os totais, mas preservará os bolões e seus participantes.",{count:linked})}</small>}
      <small>{t("Os resultados dos concursos e os demais registros serão preservados.")}</small>
    </div>
    <button type="button" className="danger cleanup-button" disabled={!matched.length} onClick={()=>{setChanged(false);setConfirm(matched.map(g=>g.id));}}>
      <Trash2 size={18}/> {t("Limpar {{count}} jogo(s)",{count:matched.length})}
    </button>
    {confirm && <Modal size="compact" title={t("Confirmar exclusão")} close={()=>setConfirm(null)}>
      <div className="cleanup-confirm">
        <AlertTriangle size={29} />
        <h3>{t("Excluir {{count}} jogo(s)?",{count:confirm.length})}</h3>
        <p>{t(options.find(o=>o.value===status)?.label??"")} · {categoryLabel}</p>
        <p>{t("Os jogos, seus valores e vínculos serão removidos do dispositivo. Esta ação não pode ser desfeita sem um backup.")}</p>
        {changed&&<p role="alert" className="notice warning">{t("A seleção mudou após uma atualização. Confira a nova quantidade e confirme novamente.")}</p>}
        <button type="button" className="secondary wide" onClick={backup}><ArrowDownToLine size={17}/>{" "}{t("Exportar backup antes")}</button>
      </div>
      <div className="modal-actions">
        <button className="secondary" onClick={()=>setConfirm(null)}>{t("Cancelar")}</button>
        <button className="danger" disabled={!confirm.length} onClick={remove}>{t("Excluir {{count}} jogo(s)",{count:confirm.length})}</button>
      </div>
    </Modal>}
  </section>;
}
