import { createConfirm, type UiAlertDialogElement } from "@ui-sdk/web/alert-dialog";

const confirmations = new WeakMap<UiAlertDialogElement, ReturnType<typeof createConfirm<void>>>();

/** One SDK controller per mounted dialog. Escape and disconnect both cancel. */
export function confirmAction(dialog: UiAlertDialogElement): Promise<boolean> {
  let confirm = confirmations.get(dialog);
  if (!confirm) {
    confirm = createConfirm<void>();
    dialog.controller = confirm.controller;
    confirmations.set(dialog, confirm);
  }
  return confirm();
}
