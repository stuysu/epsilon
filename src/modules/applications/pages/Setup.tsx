import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import UserContext from "../../../contexts/UserContext";
import usePageMeta from "../../../utils/usePageMeta";
import { AnonymityHistoryItem, useAnonymity } from "../AnonymityContext";
import { useApplication } from "../data";
import { longDate, safeNext } from "../lib/local";
import {
    button,
    caption,
    cta,
    danger,
    PageHeading,
    textLink,
} from "../components/common";
import InfoCard from "../components/InfoCard";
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
    const next = safeNext(params.get("next"));
    // from "Use a different Google account" on a result
    const pickAccount = params.get("account") === "other";
    const slug = next.match(/^\/apply\/([a-z0-9-]+)/)?.[1];
    const { application } = useApplication(
        slug && slug !== "disclosures" && slug !== "admin" ? slug : undefined,
    );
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
    const name = returning ? "Reconnect Google Drive" : "Connect Google Drive";
    usePageMeta(`${name} - SU Applications - Epsilon`);
    useEffect(() => {
        if (anonymity.status === "ready") navigate(next, { replace: true });
    }, [anonymity.status, navigate, next]);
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
            <Link
                className={`${textLink} ${caption} mt-4 inline-flex`}
                to={back}
            >
                <i className="bx bx-chevron-left mr-1" aria-hidden="true" />
                Back
            </Link>
            <PageHeading title={name} icon="bxl-google" />
            <div className="space-y-6 rounded-xl border border-divider bg-layer-1 p-6 sm:p-8">
                {application && (
                    <p className="text-typography-1">
                        {next.endsWith("?apply=1")
                            ? "You’re connecting to apply to"
                            : "You’re connecting to follow"}{" "}
                        <strong>{application.title}</strong>. You’ll go right
                        back to it afterwards.
                    </p>
                )}
                {returning ? (
                    <p>
                        Your anonymity secret is saved in your Google Drive.
                        Connect Drive to load it in this tab. It stays in this
                        tab only and is forgotten when you close it.
                    </p>
                ) : (
                    <>
                        <p>
                            SU applications are reviewed anonymously. To make
                            that work, Epsilon creates a private{" "}
                            <strong className="text-typography-1">
                                anonymity secret
                            </strong>
                            : a random code saved in a file in your own Google
                            Drive. Epsilon’s servers never see it.
                        </p>
                        <p>
                            For each application, your browser turns the secret
                            into an 8-character Anonymity ID. You paste that ID
                            into the application form instead of your name, and
                            use it later to see your result.
                        </p>
                    </>
                )}
                <p>
                    When you continue, a Google window opens. Choose{" "}
                    <strong className="text-typography-1">{user.email}</strong>{" "}
                    and allow access to the files Epsilon creates. Epsilon can’t
                    see anything else in your Drive.{" "}
                    <Link to="/apply/disclosures">Read the disclosures</Link>.
                </p>
                {anonymity.lostFile ? (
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
                        {historyState === "loading" && (
                            <p role="status">Loading earlier secrets…</p>
                        )}
                        {historyState === "failed" && (
                            <p role="alert">
                                We couldn’t load your earlier secrets. Please
                                try again.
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
                                                        setLastAction(
                                                            "restore",
                                                        );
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
                                    <p>
                                        There are no earlier secrets to restore.
                                    </p>
                                )}
                            </div>
                        )}
                        <details className="rounded-lg border border-divider p-4">
                            <summary className="cursor-pointer font-bold text-typography-1">
                                None of these worked?
                            </summary>
                            <div className="mt-3 space-y-3">
                                <p>
                                    You can start over with a new secret. This
                                    changes every Anonymity ID you have, so IDs
                                    you already put into application forms will
                                    no longer match you, and you won’t be able
                                    to see those results.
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
                        className={cta}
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
                    Every Anonymity ID changes. IDs from applications you
                    already started or submitted won’t match you any more, and
                    you won’t be able to view those results. This can’t be
                    undone.
                </p>
            </ContentDialog>
        </div>
    );
}
