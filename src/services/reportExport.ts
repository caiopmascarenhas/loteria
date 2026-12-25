import { assess, key, modes, num, type Game, type Draw } from "../domain/lotteries";
import { summarizePool, type Pool } from "../domain/pools";
type Cell = string | number;
export type Report = { name: string; rows: Cell[][] };
const labels = {won:"Premiado",lost:"Não premiado",pending:"Aguardando",review:"Conferência manual"};
export function gameReport(games: Game[], draws: Record<string,Draw>, pools: Pool[]): Report {
  return {name:"Jogos",rows:[["Modalidade","Concurso","Dezenas","Compra","Sorteio","Valor (R$)","Status","Acertos","Prêmio (R$)","Bolão","Observação"], ...games.map(g => {
    const d=draws[key(g.mode,g.contest)], a=assess(g,d);
    return [modes[g.mode].name,g.contest,g.numbers.map(n=>num(n,g.mode)).join(" "),g.date,d?.date||g.drawDate||"",g.cost,labels[a.status],a.hits??"",a.prize??"A confirmar",pools.find(p=>p.id===g.poolId)?.name??"",g.note];
  })]};
}
export function poolReports(pools: Pool[], games: Game[], draws: Record<string,Draw>): Report[] {
  const summary: Report={name:"Bolões",rows:[["Bolão","Cotas totais","Cotas atribuídas","Jogos","Custo (R$)","Valor por cota (R$)","Prêmio conhecido (R$)","Pendências","Situação"]]};
  const members: Report={name:"Participantes",rows:[["Bolão","Participante","Cotas","Contribuição (R$)","Pagamento","Prêmio conhecido (R$)"]]};
  for(const p of pools){
    const s=summarizePool(p,games,draws);
    summary.rows.push([p.name,p.totalShares,s.assigned,s.linked.length,s.totalCost/100,s.totalCost/100/p.totalShares,s.knownPrize/100,s.open,s.completed?"Conferido":"Parcial"]);
    for(const m of p.participants) members.rows.push([p.name,m.name,m.shares,(s.contribution.byParticipant[m.id]??0)/100,m.contributionPaid?"Recebido":"Pendente",(s.payout.byParticipant[m.id]??0)/100]);
    if(s.unassignedShares) members.rows.push([p.name,"Não atribuídas",s.unassignedShares,s.contribution.unassigned/100,"Não atribuído",s.payout.unassigned/100]);
  }
  return [summary,members,gameReport(games.filter(g=>pools.some(p=>p.id===g.poolId)),draws,pools)];
}
export async function exportReports(reports: Report[], format: "xlsx"|"pdf", filename: string) {
  if(format==="xlsx"){
    const url="https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs";
    const x=await import(/* @vite-ignore */ url);
    const book=x.utils.book_new();
    for(const report of reports){
      const sheet=x.utils.aoa_to_sheet(report.rows);
      sheet["!cols"]=report.rows[0].map((h,i)=>({wch:Math.min(65,Math.max(String(h).length+2,...report.rows.map(r=>String(r[i]??"").length+2)))}));
      x.utils.book_append_sheet(book,sheet,report.name);
    }
    x.writeFile(book,filename+".xlsx");
  }else{
    const pdfUrl="https://cdn.jsdelivr.net/npm/jspdf@3.0.3/+esm";
    const tableUrl="https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.2/+esm";
    const [{jsPDF},{autoTable}]=await Promise.all([import(/* @vite-ignore */ pdfUrl),import(/* @vite-ignore */ tableUrl)]);
    const doc=new jsPDF({orientation:"landscape",unit:"mm",format:"a4"});
    reports.forEach((r,i)=>{
      if(i)doc.addPage();
      doc.setFontSize(16);doc.text(r.name,12,14);
      doc.setFontSize(9);doc.text("Valores conhecidos; confirme os resultados oficiais.",12,20);
      autoTable(doc,{head:[r.rows[0]],body:r.rows.slice(1),startY:25,styles:{fontSize:8,overflow:"linebreak"},headStyles:{fillColor:[24,105,76]},margin:12});
    });
    doc.save(filename+".pdf");
  }
}
