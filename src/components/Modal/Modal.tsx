import {useTranslation} from "react-i18next";
import "./Modal.i18n";
import {
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  getFocusableElements,
  isTopLayer,
  nextFocusIndex,
  registerModal,
} from "./modal.helpers";
import "./modal.css";

type ModalProps = {
  title: string;
  close: () => void;
  children: ReactNode;
  size?: "standard" | "wide" | "compact";
};

const Modal: FC<ModalProps> = ({
  title,
  close,
  children,
  size = "standard",
}) => {
  const {t}=useTranslation("components.modal");
  const titleId = useId();
  const layerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef(close);
  const pointerOnBackdrop = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [closing, setClosing] = useState(false);

  useLayoutEffect(() => {
    closeRef.current = close;
  }, [close]);

  const requestClose = useCallback(() => {
    if (timer.current !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      closeRef.current();
      return;
    }
    setClosing(true);
    timer.current = setTimeout(() => closeRef.current(), 180);
  }, []);

  useLayoutEffect(() => {
    const layer = layerRef.current;
    const panel = panelRef.current;
    if (!layer || !panel) return;
    const previous = document.activeElement as HTMLElement | null;
    const unregister = registerModal(layer);
    closeButtonRef.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (!isTopLayer(layer)) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
      } else if (event.key === "Tab") {
        const elements = getFocusableElements(panel);
        const active = elements.indexOf(document.activeElement as HTMLElement);
        const next = nextFocusIndex(elements.length, active, event.shiftKey);
        if (next === -1) {
          event.preventDefault();
          panel.focus({ preventScroll: true });
        } else if (active < 0 || (event.shiftKey && active === 0) ||
          (!event.shiftKey && active === elements.length - 1)) {
          event.preventDefault();
          elements[next]?.focus();
        }
      }
    };
    const onFocus = (event: FocusEvent) => {
      if (isTopLayer(layer) && event.target instanceof Node && !panel.contains(event.target))
        (getFocusableElements(panel)[0] ?? panel).focus({ preventScroll: true });
    };
    const viewport = window.visualViewport;
    const resize = () => {
      if (!viewport) return;
      layer.style.setProperty("--modal-viewport-height", `${viewport.height}px`);
      layer.style.setProperty("--modal-viewport-top", `${viewport.offsetTop}px`);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("focusin", onFocus);
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    resize();
    return () => {
      const wasTop = isTopLayer(layer);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", onFocus);
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      unregister();
      if (wasTop && previous?.isConnected && !previous.closest("[inert]")) previous.focus({ preventScroll: true });
    };
  }, [requestClose]);

  return createPortal(
    <div
      ref={layerRef}
      className={`modal-layer${closing ? " modal-layer-closing" : ""}`}
      onPointerDown={(event) => { pointerOnBackdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (pointerOnBackdrop.current && event.target === event.currentTarget) requestClose();
        pointerOnBackdrop.current = false;
      }}
    >
      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`modal-panel modal-panel-${size}`}
      >
        <header className="modal-header">
          <span className="modal-handle" aria-hidden="true" />
          <h2 id={titleId}>{title}</h2>
          <button ref={closeButtonRef} type="button" className="modal-close icon-btn" aria-label={t("close")} onClick={requestClose}>
            <X size={22} aria-hidden="true" />
          </button>
        </header>
        <div className="modal-body">{children}</div>
      </section>
    </div>,
    document.body,
  );
};
export default Modal;
