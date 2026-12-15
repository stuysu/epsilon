import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { button } from "./common";

type Pending = { to: string } | { back: true };

// Asks to save before leaving with unsaved changes: links in the app and the
// browser's back button get a Save / Don't save dialog; reloading or closing
// the tab gets the browser's own warning. `save` resolves true when it saved.
export function useUnsavedPrompt(
    dirty: boolean,
    save: () => Promise<boolean | undefined>,
) {
    const navigate = useNavigate();
    const [pending, setPending] = useState<Pending | null>(null);
    const leaving = useRef(false);
    const latest = useRef({ dirty, save });
    useEffect(() => {
        latest.current = { dirty, save };
    });

    useEffect(() => {
        if (!dirty) return;
        leaving.current = false;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        // runs before the router's own click handler
        const onClick = (event: MouseEvent) => {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
            )
                return;
            const link = (event.target as Element | null)?.closest("a");
            if (
                !link ||
                link.target === "_blank" ||
                link.hasAttribute("download") ||
                link.origin !== window.location.origin ||
                link.pathname === window.location.pathname
            )
                return;
            event.preventDefault();
            event.stopPropagation();
            setPending({ to: link.pathname + link.search + link.hash });
        };
        // an extra history entry catches the back button
        window.history.pushState(
            { ...window.history.state, unsavedGuard: true },
            "",
        );
        const onPop = () => {
            if (leaving.current || !latest.current.dirty) return;
            window.history.pushState(
                { ...window.history.state, unsavedGuard: true },
                "",
            );
            setPending({ back: true });
        };
        window.addEventListener("beforeunload", warn);
        document.addEventListener("click", onClick, true);
        window.addEventListener("popstate", onPop);
        return () => {
            window.removeEventListener("beforeunload", warn);
            document.removeEventListener("click", onClick, true);
            window.removeEventListener("popstate", onPop);
            // saved in place: drop the extra entry
            if (!leaving.current && window.history.state?.unsavedGuard)
                window.history.back();
        };
    }, [dirty]);

    const leave = (target: Pending) => {
        leaving.current = true;
        setPending(null);
        if ("to" in target) navigate(target.to);
        // past the extra entry, then back one page
        else window.history.go(-2);
    };

    const dialog = (
        <ContentDialog
            title="Save your changes?"
            open={pending !== null}
            onClose={() => setPending(null)}
            actions={
                <>
                    <button
                        type="button"
                        className={button}
                        onClick={() => setPending(null)}
                    >
                        Keep editing
                    </button>
                    <button
                        type="button"
                        className={button}
                        onClick={() => pending && leave(pending)}
                    >
                        Don’t save
                    </button>
                    <AsyncButton
                        onClick={async () => {
                            const target = pending;
                            if (!target) return;
                            if (await latest.current.save()) leave(target);
                            else setPending(null);
                        }}
                    >
                        Save
                    </AsyncButton>
                </>
            }
        >
            <p>You have changes that haven’t been saved.</p>
        </ContentDialog>
    );
    return dialog;
}
