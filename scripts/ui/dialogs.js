/**
 * Laser Lab: dialogs.
 *
 * Opens the How to play guide and asks for confirmation in a styled native <dialog>, in place
 * of the browser's own confirm box. Focus returns to where it was when a dialog closes.
 */

// --- Shared behavior ---
/** Closes a dialog from its [data-close] buttons and from a click on its backdrop. */
export function setupDialog(dialog) {
  for (const button of dialog.querySelectorAll("[data-close]"))
    button.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

/** Opens a dialog and returns focus to the element that had it when the dialog closes. */
export function openDialog(dialog) {
  const opener = document.activeElement;
  dialog.addEventListener(
    "close",
    () => opener?.focus?.({ preventScroll: true }),
    {
      once: true,
    },
  );
  dialog.showModal();
}

// --- Confirm ---
/**
 * Asks a yes or no question. Escape, the backdrop, and the cancel button all answer no.
 * @param {HTMLDialogElement} dialog
 * @param {{ title: string, text: string, confirm: string }} copy
 * @returns {Promise<boolean>}
 */
export function confirmDialog(dialog, { title, text, confirm }) {
  dialog.querySelector("[data-confirm-title]").textContent = title;
  dialog.querySelector("[data-confirm-text]").textContent = text;
  const ok = dialog.querySelector("[data-confirm-ok]");
  const cancel = dialog.querySelector("[data-confirm-cancel]");
  ok.textContent = confirm;

  return new Promise((resolve) => {
    let answer = false;
    const choose = (value) => () => {
      answer = value;
      dialog.close();
    };
    const onOk = choose(true);
    const onCancel = choose(false);
    const onBackdrop = (event) => {
      if (event.target === dialog) dialog.close();
    };
    ok.addEventListener("click", onOk);
    cancel.addEventListener("click", onCancel);
    dialog.addEventListener("click", onBackdrop);
    dialog.addEventListener(
      "close",
      () => {
        ok.removeEventListener("click", onOk);
        cancel.removeEventListener("click", onCancel);
        dialog.removeEventListener("click", onBackdrop);
        resolve(answer);
      },
      { once: true },
    );
    openDialog(dialog);
    cancel.focus();
  });
}
