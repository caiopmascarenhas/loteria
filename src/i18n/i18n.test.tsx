import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import App from "../App";
import Pools from "../components/Pools";
import CleanupSettings from "../components/Cleanup/CleanupSettings";
import { store } from "../app/store";
import { formatDate } from "../domain/contests";
import { money, translateAssessmentDetail } from "../domain/lotteries";
import { formatPrizeDescription } from "./format";
import i18n from "./index";

const catalogs = import.meta.glob<Record<string,string>>("../**/locales/*.json", {
  eager: true, import: "default",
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
