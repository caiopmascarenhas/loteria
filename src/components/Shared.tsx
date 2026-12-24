import { useEffect, useRef, type ReactNode } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { modes, num, type Mode } from "../domain/lotteries";
export function Balls({
  numbers,
  mode,
  hits = [],
}: {
  numbers: number[];
  mode: Mode;
  hits?: number[];
}) {
  return (
    <div className="balls">
      {numbers.map((n, i) => (
        <span key={i} className={"ball " + (hits.includes(n) ? "hit" : "")}>
          {num(n, mode)}
        </span>
      ))}
    </div>
  );
}
export function ModeTag({ mode }: { mode: Mode }) {
  return (
    <span className="mode-tag" style={{ color: modes[mode].color }}>
      <span style={{ background: modes[mode].color }} />
      {modes[mode].name}
    </span>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal">
        <header>
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Fechar" onClick={close}>
            <X size={22} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
export function Pagination({
  page,
  total,
  size,
  onChange,
}: {
  page: number;
  total: number;
  size: number;
  onChange: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return total > size ? (
    <div className="pagination">
      <button
        className="secondary"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Anterior"
      >
        <ChevronLeft size={18} />
      </button>
      <span>
        Página {page} de {pages}
      </span>
      <button
        className="secondary"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        aria-label="Próxima"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  ) : null;
}
