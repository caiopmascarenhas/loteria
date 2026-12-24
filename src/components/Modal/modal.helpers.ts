const focusableSelector = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type=hidden])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "summary",
  "[tabindex]",
  "[contenteditable=true]",
].join(",");

export function getFocusableElements(container: HTMLElement) {
  return [...container.querySelectorAll<HTMLElement>(focusableSelector)].filter(
    (element) =>
      element.tabIndex >= 0 &&
      element.getClientRects().length > 0 &&
      !element.closest("[inert], [hidden], [aria-hidden=true]") &&
      getComputedStyle(element).visibility !== "hidden",
  );
}

export function nextFocusIndex(
  length: number,
  current: number,
  backwards: boolean,
) {
  if (length === 0) return -1;
  if (current < 0) return backwards ? length - 1 : 0;
  return (current + (backwards ? -1 : 1) + length) % length;
}

const layers: HTMLElement[] = [];
let restoreBackground: (() => void) | undefined;

function updateLayers() {
  layers.forEach((layer, i) => {
    const top = i === layers.length - 1;
    layer.inert = !top;
    if (top) layer.removeAttribute("aria-hidden");
    else layer.setAttribute("aria-hidden", "true");
  });
}

export const isTopLayer = (layer: HTMLElement) =>
  layers.at(-1) === layer;

export function registerModal(layer: HTMLElement) {
  if (!layers.length) {
    const root = document.getElementById("root");
    const previousInert = root?.inert ?? false;
    const body = document.body;
    const styles = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      paddingRight: body.style.paddingRight,
    };
    const scrollY = window.scrollY;
    const scrollX = window.scrollX;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    const currentPadding = parseFloat(getComputedStyle(body).paddingRight) || 0;
    if (root) root.inert = true;
    Object.assign(body.style, {
      overflow: "hidden",
      position: "fixed",
      top: `-${scrollY}px`,
      left: "0",
      right: "0",
      width: "100%",
      paddingRight: `${currentPadding + Math.max(0, scrollbar)}px`,
    });
    restoreBackground = () => {
      if (root) root.inert = previousInert;
      Object.assign(body.style, styles);
      window.scrollTo(scrollX, scrollY);
    };
  }
  layers.push(layer);
  updateLayers();
  return () => {
    const index = layers.indexOf(layer);
    if (index >= 0) layers.splice(index, 1);
    updateLayers();
    if (!layers.length) {
      restoreBackground?.();
      restoreBackground = undefined;
    }
  };
}
