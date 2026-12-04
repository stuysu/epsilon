import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, motion } from "framer-motion";
import AsyncButton from "../buttons/AsyncButton";
import React, { useLayoutEffect, useRef } from "react";
import keepOpenOnToast from "./keepOpenOnToast";

export default function UserDialog({
    title,
    description,
    open,
    onClose,
    onCancel,
    onConfirm,
    extraText,
    onExtra,
    children,
    footerStart,
    confirmText = "Confirm",
    cancelText = "Cancel",
    imageSrc,
    closeOnConfirm = true,
    showCancel = true,
}: {
    title: string;
    description?: string;
    open: boolean;
    onClose: () => void;
    onCancel?: () => void;
    onConfirm?: () => void;
    extraText?: string;
    onExtra?: () => void;
    children?: React.ReactNode;
    footerStart?: React.ReactNode;
    confirmText?: string;
    cancelText?: string;
    imageSrc?: string;
    closeOnConfirm?: boolean;
    showCancel?: boolean;
}) {
    const hasImage = Boolean(imageSrc);
    const openerRef = useRef<HTMLElement | null>(null);
    // there is no Dialog.Trigger, so remember what opened the dialog before
    // Radix moves focus into it (its focus moves in a later, passive effect)
    useLayoutEffect(() => {
        if (open)
            openerRef.current = document.activeElement as HTMLElement | null;
    }, [open]);

    return (
        <Dialog.Root
            open={open}
            onOpenChange={(v) => {
                if (!v) onClose();
            }}
        >
            <AnimatePresence
                mode="wait"
                // the dialog stays mounted while it animates out, so focus goes
                // back to its opener once that finishes
                onExitComplete={() => {
                    if (openerRef.current?.isConnected)
                        openerRef.current.focus();
                    openerRef.current = null;
                }}
            >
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
                                onInteractOutside={keepOpenOnToast}
                                // focus is handed back in onExitComplete instead
                                onCloseAutoFocus={(event) =>
                                    event.preventDefault()
                                }
                            >
                                <motion.div
                                    className="relative w-[min(480px,92vw)] rounded-2xl bg-layer-1 shadow-2xl border border-divider"
                                    initial={{
                                        opacity: 0,
                                        y: 20,
                                        scale: 0.95,
                                        filter: "blur(20px)",
                                    }}
                                    animate={{
                                        opacity: 1,
                                        y: 0,
                                        scale: 1,
                                        filter: "blur(0px)",
                                    }}
                                    exit={{
                                        opacity: 0,
                                        y: 20,
                                        scale: 0.5,
                                        filter: "blur(20px)",
                                    }}
                                    transition={{
                                        type: "spring",
                                        stiffness: 160,
                                        damping: 18,
                                        mass: 0.6,
                                    }}
                                >
                                    {hasImage && (
                                        <img
                                            alt=""
                                            src={imageSrc}
                                            className={
                                                "pointer-events-none absolute -left-2 -top-14 z-10 w-32"
                                            }
                                        />
                                    )}
                                    <div className="max-h-[90dvh] overflow-y-auto rounded-2xl p-6">
                                        {hasImage && (
                                            <div className={"h-10"}></div>
                                        )}

                                        {title && (
                                            // keeps the font of the h2 it used to sit in
                                            <Dialog.Title asChild>
                                                <h3
                                                    className={
                                                        "mb-6 font-display font-semibold"
                                                    }
                                                >
                                                    {title}
                                                </h3>
                                            </Dialog.Title>
                                        )}

                                        {description && (
                                            <Dialog.Description asChild>
                                                <p className="whitespace-pre-line">
                                                    {description}
                                                </p>
                                            </Dialog.Description>
                                        )}

                                        {children && (
                                            <div className="mt-4">
                                                {children}
                                            </div>
                                        )}

                                        <div className="h-12" />

                                        <div className="flex flex-wrap items-center justify-end gap-3">
                                            {footerStart && (
                                                <div className="mr-auto max-sm:w-full">
                                                    {footerStart}
                                                </div>
                                            )}
                                            {showCancel && (
                                                <AsyncButton
                                                    onClick={() => {
                                                        onClose();
                                                        onCancel?.();
                                                    }}
                                                >
                                                    {cancelText}
                                                </AsyncButton>
                                            )}
                                            {extraText && (
                                                <AsyncButton
                                                    onClick={() => {
                                                        onClose();
                                                        onExtra?.();
                                                    }}
                                                >
                                                    {extraText}
                                                </AsyncButton>
                                            )}
                                            <AsyncButton
                                                onClick={() => {
                                                    if (closeOnConfirm) {
                                                        onClose();
                                                        onConfirm?.();
                                                        return;
                                                    }
                                                    return onConfirm?.();
                                                }}
                                            >
                                                {confirmText}
                                            </AsyncButton>
                                        </div>
                                    </div>
                                </motion.div>
                            </Dialog.Content>
                        </div>
                    </Dialog.Portal>
                )}
            </AnimatePresence>
        </Dialog.Root>
    );
}
