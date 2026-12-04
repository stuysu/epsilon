import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import React, { useRef } from "react";
import keepOpenOnToast from "./keepOpenOnToast";

/* A dialog for forms that manage their own actions, unlike UserDialog which closes on confirm. */
export default function ContentDialog({
    title,
    open,
    onClose,
    actions,
    children,
    focusContent = false,
}: {
    title: string;
    open: boolean;
    onClose: () => void;
    actions?: React.ReactNode;
    children: React.ReactNode;
    // for reading: focus starts on the text so arrow keys scroll it
    focusContent?: boolean;
}) {
    const openerRef = useRef<HTMLElement | null>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(v) => {
                if (!v) onClose();
            }}
        >
            <AnimatePresence mode="wait">
                {open && (
                    <Dialog.Portal forceMount>
                        <div className="fixed inset-0 z-1100 flex items-center justify-center">
                            <Dialog.Overlay asChild>
                                <motion.div
                                    className="absolute inset-0 bg-blurDark backdrop-blur-xl"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                />
                            </Dialog.Overlay>

                            <Dialog.Content
                                asChild
                                aria-describedby={undefined}
                                onInteractOutside={keepOpenOnToast}
                                onOpenAutoFocus={(event) => {
                                    // there is no Dialog.Trigger, so remember what opened the dialog
                                    openerRef.current =
                                        document.activeElement as HTMLElement | null;
                                    if (focusContent) {
                                        event.preventDefault();
                                        contentRef.current?.focus();
                                    }
                                }}
                                onCloseAutoFocus={(event) => {
                                    event.preventDefault();
                                    if (openerRef.current?.isConnected)
                                        openerRef.current.focus();
                                }}
                            >
                                <motion.div
                                    className="relative flex max-h-[calc(100dvh-1.5rem)] w-[min(600px,calc(100vw-1.5rem))] sm:max-h-[90vh] sm:w-[min(600px,92vw)] flex-col rounded-2xl border border-divider bg-layer-1 shadow-2xl [@media(max-height:400px)]:overflow-y-auto"
                                    initial={{ opacity: 0, y: 20, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 20, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                >
                                    <Dialog.Title asChild>
                                        <h3 className="px-4 pb-2 pt-5 sm:px-6 sm:pt-6">
                                            {title}
                                        </h3>
                                    </Dialog.Title>
                                    {/* on very short screens (400% zoom) the whole dialog scrolls instead,
                                        so the actions stay reachable */}
                                    <div
                                        ref={contentRef}
                                        tabIndex={focusContent ? 0 : undefined}
                                        role={
                                            focusContent ? "region" : undefined
                                        }
                                        aria-label={
                                            focusContent ? title : undefined
                                        }
                                        className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6 rounded-sm focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-typography-1 [@media(max-height:400px)]:flex-none [@media(max-height:400px)]:overflow-visible"
                                    >
                                        {children}
                                    </div>
                                    {actions && (
                                        <div className="flex justify-end gap-3 px-4 pb-4 pt-3 sm:p-6 sm:pt-3">
                                            {actions}
                                        </div>
                                    )}
                                </motion.div>
                            </Dialog.Content>
                        </div>
                    </Dialog.Portal>
                )}
            </AnimatePresence>
        </Dialog.Root>
    );
}
