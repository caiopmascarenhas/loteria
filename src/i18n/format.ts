import i18n from "./index";

/** Display locale only; persisted dates, IDs, amounts and lottery names remain unchanged. */
export const displayLocale = () => i18n.resolvedLanguage || "pt-BR";
export const translate = (key: string, values?: Record<string, unknown>) =>
  i18n.t(key, { ...values, ns: "translation" });

/** The API uses Portuguese tier descriptions; keep originals for prize calculations. */
export function formatPrizeDescription(description: string): string {
  if (displayLocale() === "pt-BR") return description;
  return description
    .replace(/\b(\d+)\s*(?:acertos?|pontos?)\b/gi, (_, count) =>
      translate("{{count}} acertos", { count: Number(count) }))
    .replace(/\b(\d+)\s*trevos?\b/gi, (_, count) =>
      translate("{{count}} trevos", { count: Number(count) }))
    .replace(/\bFaixa\s*(\d+)/gi, (_, count) =>
      translate("Faixa {{count}}", { count: Number(count) }))
    .replace(/\b(\d+)[º°]\s*prêmio\b/gi, (_, count) =>
      translate("Prêmio {{count}}", { count: Number(count) }))
    .replace(/\bsem acertos\b/gi, () => translate("Sem acertos"))
    .replace(/\btime do coração\b/gi, () => translate("Time do coração"))
    .replace(/\bmês de sorte\b/gi, () => translate("Mês de sorte"));
}
