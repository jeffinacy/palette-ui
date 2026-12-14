import { useEffect, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

export interface UseFocusTrapOptions {
  /** Restore focus to the element that was focused before the trap engaged. Defaults to true. */
  returnFocus?: boolean;
}

function focusableWithin(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (element) => !element.hasAttribute("hidden") && element.getAttribute("aria-hidden") !== "true",
  );
}

/**
 * Contains Tab and stray focus inside `ref` while `active` is true, and optionally restores the
 * previously focused element on teardown. Call it from the component that owns the dialog,
 * not from the dialog's children.
 */
export function useFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  options: UseFocusTrapOptions = {},
): void {
  const { returnFocus = true } = options;

  useEffect(() => {
    const container = ref.current;
    if (!active || container === null) return;

    const restoreTo =
      returnFocus && document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (!container.hasAttribute("tabindex")) container.tabIndex = -1;

    const initial =
      container.querySelector<HTMLElement>("[data-autofocus]") ?? focusableWithin(container)[0] ?? container;
    initial.focus();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Tab") return;

      const targets = focusableWithin(container);
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (first === undefined || last === undefined) {
        event.preventDefault();
        container.focus();
        return;
      }

      const current = document.activeElement;
      if (event.shiftKey ? current === first || current === container : current === last) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    const onFocusIn = (event: FocusEvent): void => {
      if (event.target instanceof Node && !container.contains(event.target)) {
        const fallback = focusableWithin(container)[0];
        if (fallback !== undefined) fallback.focus();
        else container.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      restoreTo?.focus();
    };
  }, [ref, active, returnFocus]);
}
