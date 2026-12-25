import i18n from "./index";

type Values = Record<string, string | number>;
export type LocalizedMessage = { key: string; ns?: string; values?: Values };

export function formatMessage(message: LocalizedMessage): string {
  return i18n.t(message.key, { ...message.values, ns: message.ns ?? "translation" });
}

/** Store a translation reference rather than a message in the language active at throw time. */
export class LocalizedError extends Error {
  readonly localized: LocalizedMessage;

  constructor(localized: LocalizedMessage) {
    super(formatMessage(localized));
    this.name = "LocalizedError";
    this.localized = localized;
  }
}

/** Dependency errors are technical diagnostics, not localized UI copy. */
export function messageFromError(error: unknown, fallback: LocalizedMessage): LocalizedMessage {
  return error instanceof LocalizedError ? error.localized : fallback;
}
