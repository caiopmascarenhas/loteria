import i18n from "../../../i18n";
import pt from "./locales/pt-BR.json";
import en from "./locales/en.json";
import es from "./locales/es.json";
for(const [lng,resource] of Object.entries({"pt-BR":pt,en,es})) i18n.addResourceBundle(lng,"screens.games.importReceipt",resource,true,true);
