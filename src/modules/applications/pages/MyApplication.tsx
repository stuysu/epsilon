import { useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../../lib/supabaseClient";
import UserContext from "../../../contexts/UserContext";
import { useAnonymity } from "../AnonymityContext";
import { StatusError, useStudentData } from "../data";
import {
    forgetStarted,
    getRememberedResult,
    getStarted,
    hasCheckedStatus,
    isOpen,
    markCheckedStatus,
    opensLater,
    resultsReleased,
    timeOnly,
} from "../lib/local";
import { decisionLabel } from "../lib/status";
import { reviewInProgress, timelineItems } from "../lib/timeline";
import { Application, ApplicationEvent, Decision } from "../types";
import { button, caption, cta, focus, SetupPrompt } from "../components/common";
import { Timeline, TimelineItem } from "../components/Timeline";
import InfoCard from "../components/InfoCard";
import MarkdownBody from "../components/MarkdownBody";

const checkConsent =
    "Checking sends this application’s Anonymity ID to Epsilon. Only a count of your checks is kept, not the ID.";
const revealConsent =
    "Organizers will see that you viewed your result and what it was, but not your Anonymity ID or form.";
const waitNote =
    "Updates appear once the organizers mark your form received, usually within a few days.";
const CONTACT = "it@stuysu.org";

type Reveal = { decision: Decision; message_md: string; id: string };

function revealError(message: string): string {
    if (/too many unknown/.test(message))
        return `This account has tried too many IDs that aren’t in the results, so viewing is locked. Email ${CONTACT} and the organizers can reset it.`;
    if (/already revealed with another id/.test(message))
        return `This account already viewed a result with a different Anonymity ID. Email ${CONTACT} if that wasn’t you.`;
    if (/results not released/.test(message)) return "Results aren’t out yet.";
    if (/organizers can.t view results/.test(message))
        return "You help run this application, so you can’t view a result for it.";
    return "We couldn’t show your result. Try again.";
}

// the old status page's address now opens the application page
export default function MyApplication() {
    const { slug } = useParams();
    return <Navigate to={`/apply/${slug}`} replace />;
}

// updates and the result for one application, shown on its page
export function ApplicationStatus({
    application,
}: {
    application: Application;
}) {
    const anonymity = useAnonymity();
    const user = useContext(UserContext);
    const navigate = useNavigate();
    const {
        events,
        checkedAt,
        broadcasts,
        fetchEvents,
        fetchBroadcasts,
        setResult,
        links,
        fetchLinked,
        linkApplication,
    } = useStudentData();
    const [statusError, setStatusError] = useState("");
    const [checking, setChecking] = useState(false);
    const [broadcastError, setBroadcastError] = useState(false);
    const [decision, setDecision] = useState<Reveal | null>(null);
    const [resultError, setResultError] = useState("");
    const [revealing, setRevealing] = useState(false);
    const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
    const [undoRemove, setUndoRemove] = useState<(() => void) | null>(null);
    const [, tick] = useState(0);
    const active = useRef(true);
    const autoRevealed = useRef(false);
    const checkResult = useRef<HTMLDivElement>(null);
    const resultHeading = useRef<HTMLDivElement>(null);
    const removedNote = useRef<HTMLParagraphElement>(null);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    // updates posted to everyone need no ID
    useEffect(() => {
        if (!application) return;
        let cancelled = false;
        // fetches; clears the old error first
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setBroadcastError(false);
        void fetchBroadcasts(application).catch(() => {
            if (!cancelled) setBroadcastError(true);
        });
        return () => {
            cancelled = true;
        };
    }, [application, fetchBroadcasts]);
    useEffect(() => {
        // only refresh once the student has chosen to check this application
        if (
            !application ||
            anonymity.status !== "ready" ||
            resultsReleased(application) ||
            events[application.public_id] ||
            !hasCheckedStatus(user.id, application.public_id)
        )
            return;
        let cancelled = false;
        // fetches; shows checking until the response arrives
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setChecking(true);
        void fetchEvents(application)
            .catch((error) => {
                if (!cancelled)
                    setStatusError(
                        error instanceof StatusError
                            ? error.message
                            : "We couldn’t check your status.",
                    );
            })
            .finally(() => {
                if (!cancelled) setChecking(false);
            });
        return () => {
            cancelled = true;
        };
        // events is read once per application, not on every update
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [application, anonymity.status, fetchEvents, user.id]);
    useEffect(() => {
        if (
            !application ||
            !resultsReleased(application) ||
            anonymity.status !== "ready"
        )
            return;
        let cancelled = false;
        void (async () => {
            try {
                const { data, error } = await supabase.rpc(
                    "get_my_reveal_attempts",
                    { p_application_id: application.id },
                );
                if (!cancelled && !error && Number.isFinite(Number(data)))
                    setAttemptsLeft(Number(data));
            } catch {
                /* the count is only a hint */
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [application, anonymity.status, decision]);
    const reveal = async () => {
        if (!application || revealing) return;
        setRevealing(true);
        setResultError("");
        try {
            const id = await anonymity.getAnonymityId(application.public_id);
            if (!active.current) return;
            const { data, error } = await supabase.rpc(
                "reveal_application_result",
                { p_application_id: application.id, p_anonymity_id: id },
            );
            if (!active.current) return;
            if (error) throw new StatusError(revealError(error.message ?? ""));
            if (
                !data?.[0] ||
                !["accepted", "rejected", "unknown"].includes(data[0].decision)
            )
                throw new Error();
            setDecision({ ...data[0], id });
            if (data[0].decision !== "unknown")
                linkApplication(application, id);
            setResult(application.public_id, data[0].decision);
            setTimeout(() => resultHeading.current?.focus(), 0);
        } catch (error) {
            setResultError(
                error instanceof StatusError
                    ? error.message
                    : "We couldn’t show your result. Please try again.",
            );
        } finally {
            setRevealing(false);
        }
    };
    const remembered = application
        ? getRememberedResult(user.id, application.public_id)
        : null;
    // viewing the same result again records nothing new
    useEffect(() => {
        if (
            !application ||
            !resultsReleased(application) ||
            anonymity.status !== "ready" ||
            !remembered ||
            autoRevealed.current
        )
            return;
        autoRevealed.current = true;
        void reveal();
        // reveal is recreated every render; this runs once per page
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [application, anonymity.status, remembered]);
    const statusHref = `/apply/${application.slug}`;
    const ready = anonymity.status === "ready";
    const released = resultsReleased(application);
    const open = isOpen(application);
    const underReview = !open && !opensLater(application) && !released;
    const linked = Boolean(links[application.public_id]);
    const updates = ready || linked ? events[application.public_id] : undefined;
    const lastChecked = checkedAt[application.public_id];
    const shared: ApplicationEvent[] = (
        broadcasts[application.public_id] ?? []
    ).map((item) => ({ ...item, is_broadcast: true }));
    const check = async () => {
        if (checking) return;
        setChecking(true);
        setStatusError("");
        try {
            if (ready) await fetchEvents(application);
            else await fetchLinked([application]);
            markCheckedStatus(user.id, application.public_id);
            setTimeout(() => checkResult.current?.focus(), 0);
        } catch (error) {
            setStatusError(
                error instanceof StatusError
                    ? error.message
                    : "We couldn’t check your status.",
            );
        } finally {
            setChecking(false);
        }
    };
    const switchAccount = () => {
        anonymity.disconnect();
        navigate(
            `/apply/setup?next=${encodeURIComponent(statusHref)}&account=other`,
        );
    };
    const started = getStarted(user.id, application.public_id);
    const submitted = (updates ?? []).some(
        (event) => event.kind === "submitted",
    );
    const reviewing = reviewInProgress(underReview, [
        ...(updates ?? []),
        ...shared,
    ]);
    const lockedOut = attemptsLeft === 0 && !decision && !remembered;
    const items = timelineItems([...(updates ?? []), ...shared], started);
    const decided =
        decision && decision.decision !== "unknown" ? decision.decision : null;
    return (
        <div className="space-y-6">
            {!ready && (released || !linked) && (
                <SetupPrompt
                    banner
                    next={statusHref}
                    reason={released ? "to see your result" : undefined}
                />
            )}
            {ready && released && (
                <InfoCard
                    icon={
                        decided === "accepted"
                            ? "bx-check-circle"
                            : decided === "rejected"
                              ? "bx-x-circle"
                              : decision
                                ? "bx-help-circle"
                                : lockedOut
                                  ? "bx-lock-alt"
                                  : "bx-envelope-open"
                    }
                    title={
                        decided
                            ? decisionLabel(decided)
                            : decision
                              ? "Result not found"
                              : lockedOut
                                ? "Viewing is locked"
                                : "Your result is out"
                    }
                >
                    <div
                        ref={resultHeading}
                        tabIndex={-1}
                        className="space-y-4 outline-none"
                    >
                        {decision ? (
                            decision.decision === "unknown" ? (
                                <>
                                    <p>
                                        Your Anonymity ID,{" "}
                                        <strong className="font-mono text-typography-1">
                                            {decision.id}
                                        </strong>
                                        , isn’t in the results. If you applied,
                                        check that you’re using the same Google
                                        Drive as then.
                                    </p>
                                    {attemptsLeft !== null && (
                                        <p>
                                            {attemptsLeft} more{" "}
                                            {attemptsLeft === 1
                                                ? "try"
                                                : "tries"}{" "}
                                            with unknown IDs before viewing
                                            locks.
                                        </p>
                                    )}
                                    <div className="flex flex-wrap gap-3">
                                        <button
                                            className={button}
                                            onClick={switchAccount}
                                        >
                                            Use a different Google account
                                        </button>
                                        <Link
                                            className={button}
                                            to={`/apply/setup?restore=1&next=${encodeURIComponent(statusHref)}`}
                                        >
                                            Restore an earlier secret
                                        </Link>
                                        <a
                                            className={button}
                                            href={`mailto:${CONTACT}`}
                                        >
                                            Email {CONTACT}
                                        </a>
                                    </div>
                                </>
                            ) : (
                                <MarkdownBody>
                                    {decision.message_md}
                                </MarkdownBody>
                            )
                        ) : lockedOut ? (
                            <p role="alert">
                                {revealError("too many unknown")}
                            </p>
                        ) : remembered ? (
                            <>
                                <p>
                                    You’ve already viewed this result:{" "}
                                    <strong className="text-typography-1">
                                        {decisionLabel(remembered)}
                                    </strong>
                                    .
                                </p>
                                <button
                                    className={button}
                                    disabled={revealing}
                                    onClick={() => void reveal()}
                                >
                                    {revealing
                                        ? "Loading…"
                                        : "Show the full message"}
                                </button>
                            </>
                        ) : (
                            <>
                                <p>{revealConsent}</p>
                                {attemptsLeft !== null && (
                                    <p className={caption}>
                                        If your ID isn’t in the results, that
                                        uses one of your {attemptsLeft}{" "}
                                        {attemptsLeft === 1 ? "try" : "tries"}.
                                    </p>
                                )}
                                <button
                                    className={cta}
                                    disabled={revealing}
                                    onClick={() => void reveal()}
                                >
                                    {revealing ? "Loading…" : "View my result"}
                                </button>
                            </>
                        )}
                    </div>
                    {resultError && <p role="alert">{resultError}</p>}
                    <span role="status" className="sr-only">
                        {decision
                            ? decided
                                ? decisionLabel(decided)
                                : "Result not found"
                            : ""}
                    </span>
                </InfoCard>
            )}
            {(ready || linked) && !released && (
                <InfoCard
                    icon="bx-search-alt"
                    title={
                        linked
                            ? "Your Updates"
                            : "Check your application status"
                    }
                >
                    {underReview && started && !submitted && (
                        <p>This application is closed.</p>
                    )}
                    {!submitted && !underReview && <p>{waitNote}</p>}
                    {!updates && !linked && <p>{checkConsent}</p>}
                    <div
                        ref={checkResult}
                        tabIndex={-1}
                        className="space-y-2 outline-none"
                    >
                        {checking && (
                            <p role="status">Checking application updates…</p>
                        )}
                        {updates && !checking && (
                            <p role="status">
                                {updates.length === 0
                                    ? "No updates for you yet."
                                    : `${updates.length} update${updates.length === 1 ? "" : "s"} for you, shown below.`}
                                {lastChecked &&
                                    ` Last checked ${timeOnly(lastChecked)}.`}
                            </p>
                        )}
                        {statusError && <p role="alert">{statusError}</p>}
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <button
                            className={updates ? button : cta}
                            disabled={checking}
                            onClick={() => void check()}
                        >
                            {checking
                                ? "Checking…"
                                : updates
                                  ? "Check again"
                                  : "Check my status"}
                        </button>
                        {!updates && (
                            <Link className={button} to="/apply">
                                Not now
                            </Link>
                        )}
                    </div>
                </InfoCard>
            )}
            {broadcastError && (
                <p role="alert">
                    We couldn’t load updates for everyone.{" "}
                    <button
                        className="underline"
                        onClick={() =>
                            void fetchBroadcasts(application)
                                .then(() => setBroadcastError(false))
                                .catch(() => setBroadcastError(true))
                        }
                    >
                        Try again
                    </button>
                </p>
            )}
            {(reviewing || items.length > 0) && (
                <Timeline>
                    {reviewing && <TimelineItem title="Review in Progress…" />}
                    {items.map((event, index) => (
                        <TimelineItem
                            key={`${event.created_at}-${index}`}
                            date={event.created_at}
                            title={event.title}
                            body={event.body_md}
                            tag={
                                event.is_broadcast
                                    ? "Sent to all applicants"
                                    : undefined
                            }
                            highlight={event.kind === "action_needed"}
                        />
                    ))}
                </Timeline>
            )}
            {started && (
                <p className={caption}>
                    <button
                        type="button"
                        className={`underline underline-offset-2 hover:text-typography-1 ${focus}`}
                        onClick={() => {
                            const undo = forgetStarted(
                                user.id,
                                application.public_id,
                            );
                            setUndoRemove(() => undo);
                            tick((value) => value + 1);
                            setTimeout(() => removedNote.current?.focus(), 0);
                        }}
                    >
                        Remove from Your Applications
                    </button>{" "}
                    (this doesn’t withdraw your application)
                </p>
            )}
            {!started && undoRemove && (
                <p
                    ref={removedNote}
                    tabIndex={-1}
                    role="status"
                    className={`${caption} outline-none`}
                >
                    Removed.{" "}
                    <button
                        type="button"
                        className={`underline underline-offset-2 hover:text-typography-1 ${focus}`}
                        onClick={() => {
                            undoRemove();
                            setUndoRemove(null);
                        }}
                    >
                        Undo
                    </button>
                </p>
            )}
        </div>
    );
}
