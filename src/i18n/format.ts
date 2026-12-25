import i18n from "./index";

/** Display locale only; persisted dates, IDs, amounts and lottery names remain unchanged. */
export const displayLocale = () => i18n.resolvedLanguage || "pt-BR";
export const translate = (key: string, values?: Record<string, unknown>) =>
  i18n.t(key, { ...values, ns: "translation" });

/** The API uses Portuguese tier descriptions; keep originals for prize calculations. */
export function formatPrizeDescription(description: string): string {
  if (displayLocale() === "pt-BR") return description;
  const namedTiers = new Map([
    ["sena", "Sena (6 acertos)"],
    ["quina", "Quina (5 acertos)"],
    ["quadra", "Quadra (4 acertos)"],
    ["terno", "Terno (3 acertos)"],
    ["duque", "Duque (2 acertos)"],
  ]);
  const namedTier = namedTiers.get(description.trim().toLowerCase());
  if (namedTier) return translate(namedTier);
  return description
    .replace(/\b(\d+)\s*[º°ª]\s*sorteio\b/gi, (_, count) =>
      translate("{{count}}º sorteio", { count: Number(count) }))
    .replace(/\b(\d+)\s*colunas?\b/gi, (_, count) =>
      translate("{{count}} colunas", { count: Number(count) }))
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
    .replace(/\bm[eê]s (?:de|da) sorte\b/gi, () => translate("Mês de sorte"))
    .replace(/\s+e\s+/gi, () => " " + translate("e") + " ");
}

/** Only translate metadata inserted by our OCR pipeline, not the receipt text. */
export function formatReceiptPreview(raw: string): string {
  return raw.replace(/^Linhas da tabela:[ \t]*(\d+)[ \t]*\r?$/gm, (_, count) =>
    translate("Linhas da tabela: {{count}}", { count: Number(count) }));
}
