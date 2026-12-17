import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import UserContext from "../../../contexts/UserContext";
import usePageMeta from "../../../utils/usePageMeta";
import { AnonymityHistoryItem, useAnonymity } from "../AnonymityContext";
import { longDate, safeNext } from "../lib/local";
import {
    button,
    caption,
    cta,
    danger,
    display,
    focus,
} from "../components/common";
import InfoCard from "../components/InfoCard";
import { BackLink } from "../components/BackLink";
const messages = {
    popup_blocked:
        "Your browser blocked the Google window. Allow pop-ups for this site and try again.",
    consent_denied:
        "Google Drive access wasn’t granted. Tick the Drive box in the Google window and try again.",
    drive_unavailable: "Google Drive didn’t respond. Please try again.",
    not_found: "We couldn’t find your anonymity file.",
    lookup_failed: "We couldn’t check your saved file. Please try again.",
    save_failed: "We couldn’t save your file ID. Please try again.",
    changed_elsewhere:
        "Your secret was changed on another device while you were here. Connect again to use the new one.",
    already_set:
        "Another device finished setting up first. Connect again to use that secret.",
    restore_failed:
        "We couldn’t read that earlier secret from this Google account. Pick another, or try a different account.",
    too_many_replacements:
        "You’ve started over too many times recently. Restore an earlier secret instead, or email it@stuysu.org.",
};
export default function Setup() {
    const anonymity = useAnonymity();
    const user = useContext(UserContext);
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const recovering = params.get("restore") === "1";
    const next = safeNext(params.get("next"));
    // from "Use a different Google account" on a result
    const pickAccount = params.get("account") === "other";
    const back = next.replace(/\?.*$/, "");
    const [confirm, setConfirm] = useState(false);
    const [history, setHistory] = useState<AnonymityHistoryItem[] | null>(null);
    const [historyState, setHistoryState] = useState<
        "idle" | "loading" | "failed"
    >("idle");
    const [lastAction, setLastAction] = useState<
        "connect" | "another" | "restore" | "startOver"
    >("connect");
    const statusRef = useRef<HTMLDivElement>(null);
    const returning = anonymity.hasRemoteFile;
    const name = recovering
        ? "Restore An Earlier Secret"
        : returning
          ? "Reconnect Google Drive"
          : "Connect Google Drive";
    usePageMeta(`${name} - SU Applications - Epsilon`);
    useEffect(() => {
        if (
            anonymity.status === "ready" &&
            (!recovering || (lastAction === "restore" && !anonymity.busy))
        )
            navigate(next, { replace: true });
    }, [
        anonymity.status,
        anonymity.busy,
        recovering,
        lastAction,
        navigate,
        next,
    ]);
    const loadHistory = async () => {
        setHistoryState("loading");
        try {
            setHistory(await anonymity.getHistory());
            setHistoryState("idle");
        } catch {
            setHistoryState("failed");
        }
    };
    const busyText = {
        connect: "Waiting for Google Drive…",
        another: "Waiting for Google Drive…",
        restore: "Restoring your earlier secret…",
        startOver: "Creating your new secret…",
    }[lastAction];
    return (
        <div className="mx-auto max-w-3xl px-5 pb-12 sm:px-8">
            <div className="pt-5">
                <BackLink to={back} label="Back" />
            </div>
            <h1 className={`${display} mb-6 mt-3 text-center text-3xl`}>
                {name}
            </h1>
            <div className="space-y-6 rounded-xl border border-divider bg-layer-1 p-6 sm:p-8">
                <p>
                    {recovering
                        ? "You need access to the original file in Google Drive."
                        : returning
                          ? "Connect Google Drive to use your Anonymity IDs."
                          : "Connect Google Drive to get your Anonymity IDs."}{" "}
                    Pick{" "}
                    <strong className="text-typography-1">{user.email}</strong>{" "}
                    in the Google window.{" "}
                    <Link to="/apply/disclosures#google-drive">Why?</Link>
                </p>
                {recovering ? (
                    <button
                        className={button}
                        disabled={anonymity.busy || historyState === "loading"}
                        onClick={loadHistory}
                    >
                        Show earlier secrets
                    </button>
                ) : anonymity.lostFile ? (
                    <InfoCard
                        icon="bx-error-circle"
                        title="Anonymity file not found"
                        danger
                    >
                        <p>
                            We couldn’t find your anonymity file in the Google
                            account you picked. Make sure you pick{" "}
                            <strong className="text-typography-1">
                                {user.email}
                            </strong>{" "}
                            in the Google popup.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            <button
                                className={button}
                                disabled={anonymity.busy}
                                onClick={() => {
                                    setLastAction("another");
                                    void anonymity.connectAnotherAccount();
                                }}
                            >
                                Try another account
                            </button>
                            <button
                                className={button}
                                disabled={
                                    anonymity.busy || historyState === "loading"
                                }
                                onClick={() => void loadHistory()}
                            >
                                Restore an earlier secret
                            </button>
                        </div>
                        <details className="group rounded-xl border border-divider p-4">
                            <summary
                                className={`flex cursor-pointer list-none items-center justify-between gap-3 font-bold text-typography-1 ${focus}`}
                            >
                                None of these worked?
                                <i
                                    className="bx bx-chevron-down text-xl transition-transform group-open:rotate-180 motion-reduce:transition-none"
                                    aria-hidden="true"
                                />
                            </summary>
                            <div className="mt-3 space-y-3">
                                <p>
                                    Starting over changes every Anonymity ID, so
                                    you’ll lose access to results for
                                    applications you already submitted.
                                </p>
                                <button
                                    className={danger}
                                    disabled={anonymity.busy}
                                    onClick={() => setConfirm(true)}
                                >
                                    Start over with a new secret
                                </button>
                            </div>
                        </details>
                    </InfoCard>
                ) : (
                    <button
                        className={`${cta} w-full sm:w-auto`}
                        disabled={
                            anonymity.busy || anonymity.status === "loading"
                        }
                        onClick={() => {
                            setLastAction(pickAccount ? "another" : "connect");
                            void (pickAccount
                                ? anonymity.connectAnotherAccount()
                                : anonymity.connect());
                        }}
                    >
                        {anonymity.busy
                            ? "Connecting…"
                            : anonymity.error
                              ? "Try again"
                              : pickAccount
                                ? "Choose a Google account"
                                : name}
                    </button>
                )}
                {historyState === "loading" && (
                    <p role="status">Loading earlier secrets…</p>
                )}
                {historyState === "failed" && (
                    <p role="alert">
                        We couldn’t load your earlier secrets. Please try again.
                    </p>
                )}
                {history && (
                    <div className="space-y-3">
                        {history.length ? (
                            <ul className="space-y-2">
                                {history.map((item) => (
                                    <li
                                        key={item.drive_file_id}
                                        className="flex flex-wrap items-center gap-3"
                                    >
                                        <span>
                                            Replaced{" "}
                                            {longDate(item.replaced_at)}
                                        </span>
                                        <button
                                            className={button}
                                            disabled={anonymity.busy}
                                            onClick={() => {
                                                setLastAction("restore");
                                                void anonymity.restore(
                                                    item.drive_file_id,
                                                );
                                            }}
                                        >
                                            Restore this one
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p>There are no earlier secrets to restore.</p>
                        )}
                    </div>
                )}
                <div
                    ref={statusRef}
                    tabIndex={-1}
                    // stays mounted as a live region, taking no space when idle
                    className={
                        anonymity.busy || anonymity.error
                            ? "space-y-3 outline-none"
                            : "sr-only"
                    }
                >
                    <p role="status">{anonymity.busy ? busyText : ""}</p>
                    {anonymity.error && (
                        <p role="alert">{messages[anonymity.error]}</p>
                    )}
                </div>
                <p className={caption}>
                    Trouble with the Google window? See{" "}
                    <Link to="/apply/disclosures#troubleshooting">
                        the troubleshooting tips
                    </Link>
                    .
                </p>
            </div>
            <ContentDialog
                title="Start over with a new secret?"
                open={confirm}
                onClose={() => setConfirm(false)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setConfirm(false)}
                        >
                            Cancel
                        </button>
                        <button
                            className={danger}
                            disabled={anonymity.busy}
                            onClick={() => {
                                setConfirm(false);
                                setLastAction("startOver");
                                void anonymity.startOver(true);
                                // the button that opened the dialog is now disabled
                                setTimeout(
                                    () => statusRef.current?.focus(),
                                    300,
                                );
                            }}
                        >
                            Create new secret
                        </button>
                    </>
                }
            >
                <p>
                    Every Anonymity ID changes and you’ll lose access to earlier
                    results unless you restore the earlier secret from its
                    original Google Drive file.
                </p>
            </ContentDialog>
        </div>
    );
}
