import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import App from "../App";
import Pools from "../components/Pools";
import CleanupSettings from "../components/Cleanup/CleanupSettings";
import { store } from "../app/store";
import { formatDate } from "../domain/contests";
import { money, translateAssessmentDetail } from "../domain/lotteries";
import { formatPrizeDescription, formatReceiptPreview } from "./format";
import { formatMessage, LocalizedError, messageFromError } from "./messages";
import { gameReport } from "../services/reportExport";
import i18n from "./index";

const catalogs = import.meta.glob<Record<string,string>>("../**/locales/*.json", {
  eager: true, import: "default",
});
const registrations = import.meta.glob<string>("../**/*.i18n.ts", {
  eager: true, query: "?raw", import: "default",
});
const sourceFiles = import.meta.glob<string>(["../**/*.ts","../**/*.tsx","!../**/*.test.*","!../**/*.i18n.ts"], {
  eager: true, query: "?raw", import: "default",
});
afterEach(async () => { await i18n.changeLanguage("pt-BR"); });

describe("complete localization", () => {
  it("has identical keys and interpolation variables in every locale", () => {
    const placeholders = (str: string) => [...str.matchAll(/{{\s*(\w+)\s*}}/g)].map(m=>m[1]).sort();
    for(const [path, pt] of Object.entries(catalogs)) {
      if (!path.endsWith("/pt-BR.json")) continue;
      for (const lang of ["en","es"]) {
        const other = catalogs[path.replace("pt-BR.json",lang+".json")];
        expect(other,path).toBeDefined();
        expect(Object.keys(other).sort(),path).toEqual(Object.keys(pt).sort());
        for(const [key,value] of Object.entries(pt)) {
          expect(other[key],path+":"+key).toBeTruthy();
          expect(placeholders(other[key]),path+":"+key).toEqual(placeholders(value));
        }
      }
    }
  });

  it("registers every catalog without falling back and defines every literal translation call", () => {
    for (const [path, resource] of Object.entries(catalogs)) {
      const lang = path.split("/").at(-1)!.replace(".json","");
      const dir = path.split("/locales/")[0];
      const registration = Object.entries(registrations).find(([file])=>file.startsWith(dir+"/") && file.slice(dir.length+1).indexOf("/") === -1);
      const ns = registration?.[1].match(/addResourceBundle\(lng,"([^"]+)"/)?.[1] ?? "translation";
      expect(i18n.getResourceBundle(lang,ns),path).toEqual(resource);
    }
    for (const [path, source] of Object.entries(sourceFiles)) {
      const ns = source.match(/useTranslation\("([^"]+)"\)/)?.[1] ?? source.match(/ns:"([^"]+)"/)?.[1] ?? "translation";
      for (const [, call, key] of source.matchAll(/\b(t|translate)\("([^"]+)"/g)) {
        for (const lang of ["pt-BR","en","es"]) {
          const actualNs = call === "translate" ? "translation" : ns;
          expect(i18n.getResource(lang,actualNs,key),path+" "+lang+" "+actualNs+" "+key).toBeTruthy();
        }
      }
    }
  });

  it("keeps stored errors translatable after switching languages and hides dependency diagnostics", async () => {
    await i18n.changeLanguage("pt-BR");
    const error = new LocalizedError({key:"O arquivo deve ter até 15 MB."});
    const fallback = {key:"Não foi possível ler este arquivo."};
    const diagnostic = messageFromError(new Error("Unknown PDF library error"), fallback);
    expect(formatMessage(error.localized)).toBe("O arquivo deve ter até 15 MB.");
    await i18n.changeLanguage("en");
    expect(formatMessage(error.localized)).toBe("The file must be no larger than 15 MB.");
    expect(formatMessage(diagnostic)).toBe("Could not read this file.");
    await i18n.changeLanguage("es");
    expect(formatMessage(diagnostic)).toBe("No se pudo leer este archivo.");
  });

  it("translates generated OCR metadata and compound prize tiers without changing receipt data", async () => {
    const raw = "MEGA-SENA\nLinhas da tabela: 2\nTotal da Compra: R$ 12,00";
    await i18n.changeLanguage("en");
    expect(formatReceiptPreview(raw)).toBe("MEGA-SENA\nTable rows: 2\nTotal da Compra: R$ 12,00");
    expect(formatPrizeDescription("1º sorteio - 6 acertos e 2 trevos")).toBe("Draw 1 - 6 matches and 2 clovers");
    expect(gameReport([],{},[]).name).toBe("Games");
    await i18n.changeLanguage("es");
    expect(formatReceiptPreview(raw)).toBe("MEGA-SENA\nFilas de la tabla: 2\nTotal da Compra: R$ 12,00");
    expect(formatPrizeDescription("Quadra")).toBe("Cuatro aciertos");
    expect(gameReport([],{},[]).name).toBe("Juegos");
  });

  it.each([
    ["pt-BR","Visão geral","Meus bolões","Limpar jogos","01/02/2027","Compra:","2× 5 acertos"],
    ["en","Overview","My pools","Clear games","02/01/2027","Purchase:","2× 5 matches"],
    ["es","Resumen","Mis grupos","Limpiar juegos","01/02/2027","Compra:","2× 5 aciertos"],
  ])("renders the main interface and dynamic values in %s",async (lang,nav,pools,cleanup,date,purchase,detail)=>{
    await i18n.changeLanguage(lang);
    const html = renderToStaticMarkup(<Provider store={store}><App/><Pools onRegister={()=>{}} onEditGame={()=>{}} onReviewGame={()=>{}}/><CleanupSettings backup={()=>{}} onDeleted={()=>{}}/></Provider>);
    expect(html).toContain(nav);
    expect(html).toContain(pools);
    expect(html).toContain(cleanup);
    expect(html).not.toContain("text0");
    expect(i18n.t("Compra:")).toBe(purchase);
    expect(formatDate("2027-02-01")).toBe(date);
    expect(translateAssessmentDetail("2× 5 acertos")).toBe(detail);
    expect(money(100)).toBe(new Intl.NumberFormat(lang,{style:"currency",currency:"BRL"}).format(100));
    expect(i18n.t("page",{ns:"components.shared",page:1,pages:3})).toMatch(/1.*3/);
  });

  it("localizes known official payout descriptions without modifying stored text", async () => {
    await i18n.changeLanguage("en");
    expect(formatPrizeDescription("Faixa 2 - 5 acertos")).toBe("Tier 2 - 5 matches");
    await i18n.changeLanguage("es");
    expect(formatPrizeDescription("Faixa 2 - 5 acertos")).toBe("Categoría 2 - 5 aciertos");
  });
});
