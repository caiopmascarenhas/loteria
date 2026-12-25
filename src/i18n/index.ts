import i18n from "i18next";
import {initReactI18next} from "react-i18next";
import pt from "./locales/pt-BR.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
let lng="pt-BR";try{lng=localStorage.getItem("loteria-language")||lng}catch{}
void i18n.use(initReactI18next).init({lng,fallbackLng:"pt-BR",resources:{"pt-BR":{translation:pt},en:{translation:en},es:{translation:es}},keySeparator:false,nsSeparator:false,supportedLngs:["pt-BR","en","es"],initAsync:false,interpolation:{escapeValue:false}});
export default i18n;
