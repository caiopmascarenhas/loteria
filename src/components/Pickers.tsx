import { Children, isValidElement, useState, type ReactNode } from "react";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import Modal from "./Modal/Modal";
import "./pickers.css";

type Change = { target: { value: string } };
type SelectProps = { value: string | number; onChange: (e: Change) => void; children: ReactNode; disabled?: boolean; required?: boolean; className?: string; "aria-label"?: string; id?: string };
function options(nodes: ReactNode): {value:string;label:ReactNode;disabled?:boolean}[] {
 return Children.toArray(nodes).flatMap(node => {
  if (!isValidElement<{value?:string|number;children?:ReactNode;disabled?:boolean}>(node)) return [];
  if(node.type==="option") return [{value:String(node.props.value??node.props.children??""),label:node.props.children,disabled:node.props.disabled}];
  return options(node.props.children);
 });
}
export function Select({value,onChange,children,disabled,required,className,id,"aria-label":label}:SelectProps){
 const [open,setOpen]=useState(false), items=options(children);
 return <><button id={id} type="button" className={"picker-trigger "+(className??"")} disabled={disabled} aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={()=>setOpen(true)}><span>{items.find(i=>i.value===String(value))?.label??"Selecionar"}</span><ChevronDown size={18}/></button>
 {required&&<input className="picker-validation" tabIndex={-1} aria-hidden="true" required value={value} onChange={()=>{}} onFocus={()=>setOpen(true)}/>}
 {open&&<Modal title={label??"Selecione uma opção"} close={()=>setOpen(false)} size="compact"><div className="picker-options">{items.map(i=><button type="button" key={i.value} disabled={i.disabled} aria-pressed={i.value===String(value)} onClick={()=>{onChange({target:{value:i.value}});setOpen(false);}}><span>{i.label}</span>{i.value===String(value)&&<Check size={19}/>}</button>)}</div></Modal>}</>;
}
const months=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat("pt-BR",{month:"long"}).format(new Date(2020,i,1)));
const pad=(n:number)=>String(n).padStart(2,"0");
type DateProps={type:"date"|"month";value?:string;onChange:(e:Change)=>void;disabled?:boolean;required?:boolean;min?:string;max?:string;className?:string;id?:string;"aria-label"?:string};
export function DateField({type,value="",onChange,disabled,required,min,max,className,id,"aria-label":label}:DateProps){
 const [open,setOpen]=useState(false),[year,setYear]=useState(2026),[month,setMonth]=useState(0),[years,setYears]=useState(false);
 const now=new Date(), monthOnly=type==="month";
 const start=()=>{const parts=value.split("-").map(Number);setYear(parts[0]||now.getFullYear());setMonth(parts[1]?parts[1]-1:now.getMonth());setYears(false);setOpen(true);};
 const choose=(v:string)=>{onChange({target:{value:v}});setOpen(false);};
 const allowed=(v:string)=>(!min||v>=min)&&(!max||v<=max);
 const shift=(n:number)=>{const d=new Date(year,month+n,1);setYear(d.getFullYear());setMonth(d.getMonth());};
 const prefix=year+"-"+pad(month+1), offset=new Date(year,month,1).getDay(), days=new Date(year,month+1,0).getDate();
 const display=value?(monthOnly?months[Number(value.slice(5,7))-1]+" de "+value.slice(0,4):value.split("-").reverse().join("/")):"Selecionar "+(monthOnly?"mês e ano":"data");
 return <><button id={id} type="button" className={"picker-trigger "+(className??"")} disabled={disabled} aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={start}><span>{display}</span><CalendarDays size={18}/></button>
 {required&&<input className="picker-validation" tabIndex={-1} aria-hidden="true" required value={value} onChange={()=>{}} onFocus={start}/>}
 {open&&<Modal title={monthOnly?"Selecionar mês e ano":"Selecionar data"} close={()=>setOpen(false)} size="compact"><div className="picker-calendar">
 <div className="picker-nav"><button type="button" className="icon-btn" aria-label="Anterior" onClick={()=>monthOnly||years?setYear(y=>y-(years?12:1)):shift(-1)}><ChevronLeft/></button><button type="button" className="text-btn" onClick={()=>setYears(v=>!v)}>{monthOnly||years?year:months[month]+" de "+year}</button><button type="button" className="icon-btn" aria-label="Próximo" onClick={()=>monthOnly||years?setYear(y=>y+(years?12:1)):shift(1)}><ChevronRight/></button></div>
 {years?<div className="picker-months">{Array.from({length:12},(_,i)=>year-5+i).map(y=><button type="button" key={y} onClick={()=>{setYear(y);setYears(false);}}>{y}</button>)}</div>:monthOnly?<div className="picker-months">{months.map((m,i)=>{const v=year+"-"+pad(i+1);return <button type="button" key={m} disabled={!allowed(v)} aria-pressed={value===v} onClick={()=>choose(v)}>{m}</button>})}</div>:<div className="picker-days">{["D","S","T","Q","Q","S","S"].map((d,i)=><small key={i}>{d}</small>)}{Array.from({length:offset},(_,i)=><span key={"blank"+i}/>)}{Array.from({length:days},(_,i)=>{const v=prefix+"-"+pad(i+1);return <button type="button" key={v} disabled={!allowed(v)} aria-pressed={value===v} onClick={()=>choose(v)}>{i+1}</button>})}</div>}
 {!required&&<button type="button" className="text-btn" onClick={()=>choose("")}>Limpar</button>}</div></Modal>}</>;
}
