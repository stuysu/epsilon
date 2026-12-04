import React, { useCallback, useEffect, useState } from "react";
import ContentDialog from "../../components/ui/overlays/ContentDialog";
import AsyncButton from "../../components/ui/buttons/AsyncButton";
import RegulationsContent from "./RegulationsContent";

/* the regulations in a popup; confirming unlocks only after the end is reached */
const RegulationsDialog = ({
    open,
    onClose,
    onConfirm,
}: {
    open: boolean;
    onClose: () => void;
    onConfirm: () => void;
}) => {
    const [end, setEnd] = useState<HTMLDivElement | null>(null);
    const [reachedEnd, setReachedEnd] = useState(false);
    const endRef = useCallback((el: HTMLDivElement | null) => {
        setEnd(el);
        // closing unmounts the text, so reopening starts over
        if (!el) setReachedEnd(false);
    }, []);

    // a fast scroll can jump past the end, so check on every scroll
    // whether it has come into view or gone above
    useEffect(() => {
        if (!end) return;
        const check = () => {
            let bottom = window.innerHeight;
            for (let el = end.parentElement; el; el = el.parentElement) {
                if (getComputedStyle(el).overflowY !== "visible") {
                    bottom = Math.min(
                        bottom,
                        el.getBoundingClientRect().bottom,
                    );
                }
            }
            if (end.getBoundingClientRect().top <= bottom) setReachedEnd(true);
        };
        const frame = requestAnimationFrame(check);
        document.addEventListener("scroll", check, {
            capture: true,
            passive: true,
        });
        window.addEventListener("resize", check);
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener("scroll", check, { capture: true });
            window.removeEventListener("resize", check);
        };
    }, [end]);

    return (
        <ContentDialog
            title="Clubs & Pubs Regulations"
            open={open}
            onClose={onClose}
            focusContent
            actions={
                <div className="flex w-full flex-wrap items-center justify-end gap-3">
                    <p aria-live="polite" className="mr-auto max-sm:w-full">
                        {reachedEnd
                            ? "By confirming, you agree that your club will follow these regulations."
                            : "Scroll to the end to confirm."}
                    </p>
                    <AsyncButton onClick={onClose}>Close</AsyncButton>
                    <AsyncButton
                        isPrimary
                        disabled={!reachedEnd}
                        onClick={onConfirm}
                    >
                        I have read and agree
                    </AsyncButton>
                </div>
            }
        >
            <RegulationsContent />
            <div ref={endRef} aria-hidden="true" className="h-px" />
        </ContentDialog>
    );
};

export default RegulationsDialog;
