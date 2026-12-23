import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";

export default function Modal({
  children,
  show = false,
  maxWidth = "2xl",
  closeable = true,
  onClose = () => {},
}) {
  const close = () => {
    if (closeable) {
      onClose();
    }
  };

  const maxWidthClass =
    {
      sm: "sm:max-w-sm",
      md: "sm:max-w-md",
      lg: "sm:max-w-lg",
      xl: "sm:max-w-xl",
      "2xl": "sm:max-w-2xl",
      "3xl": "sm:max-w-3xl",
      "4xl": "sm:max-w-4xl",
      "5xl": "sm:max-w-5xl",
      "6xl": "sm:max-w-6xl",
      "7xl": "sm:max-w-7xl",
    }[maxWidth] || "sm:max-w-4xl";

  return (
    <Dialog
      className="fixed inset-0 z-50 overflow-y-auto"
      id="modal"
      onClose={close}
      open={show}
    >
      <DialogBackdrop
        className="fixed inset-0 bg-slate-900/40 transition duration-200 ease-out data-[closed]:opacity-0 data-[leave]:duration-150 data-[leave]:ease-in"
        transition
      />

      <div className="flex min-h-full items-center justify-center p-3 sm:p-6">
        <DialogPanel
          className={`relative w-full transform overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl transition duration-200 ease-out data-[closed]:translate-y-2 data-[closed]:opacity-0 data-[leave]:duration-150 data-[leave]:ease-in sm:data-[closed]:translate-y-0 sm:data-[closed]:scale-95 ${maxWidthClass}`}
          transition
        >
          {children}
        </DialogPanel>
      </div>
    </Dialog>
  );
}
