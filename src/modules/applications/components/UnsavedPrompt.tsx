import { useEffect, useRef } from "react";
import { useBlocker } from "react-router-dom";
import useLatest from "../../../utils/useLatest";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { button } from "./common";

// Let the router restore the current entry even on multi-page Back jumps.
export function useUnsavedPrompt(
    dirty: boolean,
    save: () => Promise<boolean | undefined>,
    snapshot: string,
) {
    const blocker = useBlocker(dirty);
    const version = useRef(0);
    const current = useLatest({ blocker, snapshot });
    useEffect(() => {
        if (!dirty) return;
        const warn = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);
    const cancel = () => {
        version.current++;
        blocker.reset?.();
    };
    const dialog = (
        <ContentDialog
            title="Save your changes?"
            open={blocker.state === "blocked"}
            onClose={cancel}
            actions={
                <>
                    <button type="button" className={button} onClick={cancel}>
                        Keep editing
                    </button>
                    <button
                        type="button"
                        className={button}
                        onClick={() => {
                            version.current++;
                            blocker.proceed?.();
                        }}
                    >
                        Don’t save
                    </button>
                    <AsyncButton
                        onClick={async () => {
                            const request = ++version.current;
                            const success = await save();
                            const latest = current.current;
                            if (
                                request !== version.current ||
                                latest.blocker.location?.key !==
                                    blocker.location?.key
                            )
                                return;
                            if (success && latest.snapshot === snapshot)
                                latest.blocker.proceed?.();
                            else latest.blocker.reset?.();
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
