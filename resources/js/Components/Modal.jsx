import {
    Dialog,
    DialogBackdrop,
    DialogPanel,
} from '@headlessui/react';

export default function Modal({
    children,
    show = false,
    maxWidth = '2xl',
    closeable = true,
    onClose = () => {},
}) {
    const close = () => {
        if (closeable) {
            onClose();
        }
    };

    const maxWidthClass = {
        sm: 'sm:max-w-sm',
        md: 'sm:max-w-md',
        lg: 'sm:max-w-lg',
        xl: 'sm:max-w-xl',
        '2xl': 'sm:max-w-2xl',
        '3xl': 'sm:max-w-3xl',
        '4xl': 'sm:max-w-4xl',
        '5xl': 'sm:max-w-5xl',
        '6xl': 'sm:max-w-6xl',
        '7xl': 'sm:max-w-7xl',
    }[maxWidth] || 'sm:max-w-4xl';

    return (
        <Dialog
            open={show}
            id="modal"
            className="fixed inset-0 z-50 flex items-center overflow-y-auto px-4 py-6 sm:px-0"
            onClose={close}
        >
            <DialogBackdrop
                transition
                className="fixed inset-0 bg-gray-500/75 transition duration-300 ease-out data-[closed]:opacity-0 data-[leave]:duration-200 data-[leave]:ease-in"
            />

            <DialogPanel
                transition
                className={`relative mb-6 w-full transform overflow-hidden rounded-lg bg-white shadow-xl transition duration-300 ease-out data-[closed]:translate-y-4 data-[closed]:opacity-0 sm:mx-auto sm:data-[closed]:translate-y-0 sm:data-[closed]:scale-95 data-[leave]:duration-200 data-[leave]:ease-in ${maxWidthClass}`}
            >
                {children}
            </DialogPanel>
        </Dialog>
    );
}
