import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The shared dialog box. It follows the WAI-ARIA Authoring Practices "Modal Dialog":
//   - it is announced as a dialog and named by its title; the page behind it cannot be reached;
//   - focus moves in when it opens (to the element marked data-autofocus, else to the box itself),
//     moves again whenever `focusKey` changes (a new step), and returns to the opener when it closes;
//   - Tab stays inside the box; Esc closes it, unless `busy` (a save is running);
//   - on a phone it becomes a sheet at the bottom of the screen (see .modal in App.css).
// Put the buttons in <ModalActions>. One dialog at a time is supported.
export default function Modal({ title, onClose, busy = false, focusKey, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const opener = useRef(document.activeElement);
  const latest = useRef({ onClose, busy });

  useEffect(() => {
    latest.current = { onClose, busy };
  });

  // While open: the page behind is not scrollable and not reachable. Undone on close.
  useEffect(() => {
    const page = document.getElementById("root");
    const back = opener.current;
    document.body.classList.add("modal-open");
    if (page) page.inert = true;
    return () => {
      document.body.classList.remove("modal-open");
      if (page) page.inert = false;
      if (back && document.contains(back)) back.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      const dialog = dialogRef.current;
      if (!dialog) return;

      if (event.key === "Escape") {
        if (!latest.current.busy) latest.current.onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const items = Array.from(dialog.querySelectorAll(FOCUSABLE));
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    (dialog.querySelector("[data-autofocus]") || dialog).focus();
  }, [focusKey]);

  return createPortal(
    <div className="modal-backdrop">
      <div ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="modal-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="modal-close" onClick={onClose} disabled={busy} aria-label="Close dialog">
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>,
    document.body
  );
}

// The row of buttons at the bottom of a dialog. It stays in view when the content scrolls.
export function ModalActions({ children }) {
  return <div className="modal-actions">{children}</div>;
}
