import {useTranslation} from "react-i18next";
import {useCallback,useEffect,useState} from "react";
import {Select} from "./Pickers";
export type Language="pt-BR"|"en"|"es";
type Theme="light"|"dark"|"system";
function read(key:string){try{return localStorage.getItem(key)}catch{return null}}
export function usePreferences(){
 const {t,i18n}=useTranslation();
 const active=i18n.resolvedLanguage||i18n.language;
 const language:Language=active==="en"||active==="es"?active:"pt-BR";
 const setLanguage=useCallback((next:Language)=>{void i18n.changeLanguage(next);},[i18n]);
 const [theme,setTheme]=useState<Theme>(()=>{const v=read("loteria-theme");return v==="light"||v==="dark"?v:"system"});
 useEffect(()=>{document.documentElement.lang=language;document.title=t("Loteria — Seus jogos, organizados");document.querySelector('meta[name="description"]')?.setAttribute("content",t("Organize e confira seus comprovantes de loteria, com privacidade."));try{localStorage.setItem("loteria-language",language)}catch{}},[language,t]);
 useEffect(()=>{const media=window.matchMedia("(prefers-color-scheme: dark)");const apply=()=>{document.documentElement.dataset.theme=theme==="system"?(media.matches?"dark":"light"):theme};apply();media.addEventListener("change",apply);try{localStorage.setItem("loteria-theme",theme)}catch{}return()=>media.removeEventListener("change",apply)},[theme]);

 return {language,setLanguage,theme,setTheme,t};
}
export function Preferences({language,setLanguage,theme,setTheme,t}:ReturnType<typeof usePreferences>){
 return <section className="panel settings preferences"><h2>{t("Preferências")}</h2><label>{t("Idioma")}<Select aria-label={t("Idioma")} value={language} onChange={e=>setLanguage(e.target.value as Language)}><option value="pt-BR">Português (Brasil)</option><option value="en">English</option><option value="es">Español</option></Select></label><label>{t("Aparência")}<Select aria-label={t("Aparência")} value={theme} onChange={e=>setTheme(e.target.value as Theme)}><option value="light">{t("Claro")}</option><option value="dark">{t("Escuro")}</option><option value="system">{t("Automático")}</option></Select></label></section>
}
