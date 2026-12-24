import { useId, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import { modes, num, type Mode } from "../../domain/lotteries";
import { makeDraft, positionalCount, toggleNumber, validDraft } from "./numbers.helpers";
import "./numbers.css";

type Props = {
  mode: Mode;
  drafts: number[][];
  onChange: (drafts: number[][]) => void;
  single?: boolean;
  recognized?: boolean;
};
export default function NumberPicker({ mode, drafts, onChange, single, recognized }: Props) {
  const title = useId();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const index = Math.min(selectedIndex, drafts.length - 1);
  const draft = drafts[index] ?? makeDraft(mode);
  const m = modes[mode];
  const count = positionalCount(mode);
  const selected = draft.filter(n => n >= 0).length;
  const valid = validDraft(mode, draft);
  const complete = drafts.filter(d => validDraft(mode, d)).length;
  const update = (next: number[]) => onChange(drafts.map((d, i) => i === index ? next : d));
  const choosePosition = (position: number, value: number) => {
    update(draft.map((n, i) => i === position ? (n === value ? -1 : value) : n));
  };

  return (
    <section className="number-picker" aria-labelledby={title}>
      <div className="spread picker-heading">
        <h3 id={title}>{mode === "federal" ? "Número do bilhete" : mode === "loteca" ? "Resultados das partidas" : "Selecione as dezenas"}</h3>
        <span className={"status " + (valid ? "won" : "pending")} aria-live="polite">
          {valid && <Check size={13} />} {selected}/{count || m.max}
        </span>
      </div>
      <p className="muted">{count
        ? mode === "federal" ? "Selecione os cinco algarismos do bilhete." : mode === "loteca" ? "Selecione 1, X ou 2 para cada uma das 14 partidas." : "Selecione uma dezena em cada uma das sete colunas."
        : m.min === m.max ? "Selecione exatamente " + m.min + " dezenas." : "Selecione de " + m.min + " a " + m.max + " dezenas."}</p>
      {!single && (
        <div className="picker-tickets" aria-label="Jogos registrados no formulário">
          {drafts.map((d, i) => (
            <button type="button" key={i} className={"ticket-tab " + (i === index ? "current" : "")}
              aria-pressed={i === index} onClick={() => setSelectedIndex(i)}>
              Jogo {i+1} {validDraft(mode, d) && <Check size={13} />}
            </button>
          ))}
          <button type="button" className="secondary ticket-tab" disabled={complete !== drafts.length || drafts.length >= 100}
            onClick={() => { onChange([...drafts, makeDraft(mode)]); setSelectedIndex(drafts.length); }}>
            <Plus size={16} /> Outro jogo
          </button>
        </div>
      )}
      {recognized && (
        <div className="recognized-games">
          <b>Jogos identificados no comprovante</b>
          {drafts.map((d, i) => (
            <button type="button" className={"recognized-game " + (index === i ? "current" : "")}
              key={i} onClick={() => setSelectedIndex(i)} aria-pressed={index === i}>
              <span>Jogo {i+1}</span>
              <span className="recognized-numbers">
                {d.filter(n => n >= 0).map((n, j) => <span key={j}>{mode === "loteca" ? ["1","X","2"][n-1] : count ? n : num(n, mode)}</span>)}
              </span>
            </button>
          ))}
        </div>
      )}
      {count ? (
        <div className="position-grid">
          {Array.from({length: count}, (_, p) => (
            <div className="position-row" key={p}>
              <b>{mode === "loteca" ? "Partida" : mode === "federal" ? "Dígito" : "Coluna"} {p+1}</b>
              <div className={"position-options " + (mode === "loteca" ? "three-options" : "")}>
                {(mode === "loteca" ? [1,2,3] : Array.from({ length: 10 }, (_, n) => n)).map(n => (
                  <button type="button" key={n} className={"number-option " + (draft[p] === n ? "chosen" : "")}
                    aria-label={(mode === "loteca" ? "Partida " : mode === "federal" ? "Dígito " : "Coluna ") + (p+1) + ": " + (mode === "loteca" ? ["1","X","2"][n-1] : n)}
                    aria-pressed={draft[p] === n} onClick={() => choosePosition(p, n)}>
                    {mode === "loteca" ? ["1","X","2"][n-1] : n}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="number-grid">
          {Array.from({ length: m.range - m.first + 1 }, (_, i) => i + m.first).map(n => (
            <button type="button" key={n} className={"number-option " + (draft.includes(n) ? "chosen" : "")}
              aria-label={"Dezena " + num(n, mode)} aria-pressed={draft.includes(n)}
              disabled={draft.length >= m.max && !draft.includes(n)}
              onClick={() => update(toggleNumber(draft, n, m.max))}>
              {num(n, mode)}
            </button>
          ))}
        </div>
      )}
      <div className="picker-footer">
        <small aria-live="polite">{valid ? "Jogo completo" : "Confira a quantidade de números."} · {complete} de {drafts.length} completo(s)</small>
        <button type="button" className="text-btn" onClick={() => update(makeDraft(mode))} disabled={!selected}>Limpar</button>
        {!single && drafts.length > 1 && <button type="button" className="text-btn" aria-label="Remover jogo selecionado"
          onClick={() => { onChange(drafts.filter((_, i) => i !== index)); setSelectedIndex(Math.max(0, index-1)); }}><Trash2 size={16} /> Remover</button>}
      </div>
    </section>
  );
}
