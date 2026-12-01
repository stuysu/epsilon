import { useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase } from "../../../lib/supabaseClient";
import UserContext from "../../../contexts/UserContext";
import usePageMeta from "../../../utils/usePageMeta";
import { useAnonymity } from "../AnonymityContext";
import { StatusError, useApplication, useStudentData } from "../data";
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
import { ApplicationEvent, Decision } from "../types";
import {
    ApplyNotFound,
    button,
    caption,
    LoadError,
    PageHeading,
    PageLoading,
    cta,
    SetupPrompt,
    TitleBar,
    textLink,
} from "../components/common";
import { Timeline, TimelineItem } from "../components/Timeline";
import InfoCard from "../components/InfoCard";
import MarkdownBody from "../components/MarkdownBody";
import AnonymityIdBox from "../components/AnonymityIdBox";

const checkConsent =
    "Checking sends this application’s Anonymity ID to Epsilon to look up updates meant for you. To stop too many checks, Epsilon counts how often your account checks, for up to an hour. It doesn’t keep which application or ID you checked.";
const revealConsent =
    "When you view your result, organizers can see that you viewed it and whether you were accepted. They can’t see your Anonymity ID or match it to your form.";
const waitNote =
    "After you submit the form, the organizers mark it as received. That can take a few days, so you may not see any updates until then.";
const CONTACT = "it@stuysu.org";

type Reveal = { decision: Decision; message_md: string; id: string };

function revealError(message: string): string {
    if (/too many unknown/.test(message))
        return `This account has tried too many IDs that aren’t in the results, so viewing is locked. Email ${CONTACT} and the organizers can reset it.`;
    if (/already revealed with another id/.test(message))
        return `This account already viewed a result with a different Anonymity ID. Email ${CONTACT} if that wasn’t you.`;
    if (/results not released/.test(message))
        return "Results aren’t out yet. Please check back later.";
    if (/organizers can.t view results/.test(message))
        return "You help run this application, so you can’t view a result for it.";
    return "We couldn’t show your result. Please try again.";
}

export default function MyApplication() {
    const { slug } = useParams();
    const { application, loading, error, retry } = useApplication(slug);
    usePageMeta(
        application
            ? `My Application: ${application.title} - SU Applications - Epsilon`
            : "My Application - SU Applications - Epsilon",
    );
    const anonymity = useAnonymity();
    const { getAnonymityId } = anonymity;
    const user = useContext(UserContext);
    const navigate = useNavigate();
    const {
        events,
        checkedAt,
        broadcasts,
        fetchEvents,
        fetchBroadcasts,
        setResult,
    } = useStudentData();
    const [statusError, setStatusError] = useState("");
    const [checking, setChecking] = useState(false);
    const [broadcastError, setBroadcastError] = useState(false);
    const [decision, setDecision] = useState<Reveal | null>(null);
    const [resultError, setResultError] = useState("");
    const [revealing, setRevealing] = useState(false);
    const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
    const [anonymityId, setAnonymityId] = useState<string | null>(null);
    const [removed, setRemoved] = useState(false);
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
    // shown after the deadline, when the Apply dialog is gone
    useEffect(() => {
        if (
            !application ||
            anonymity.status !== "ready" ||
            isOpen(application) ||
            opensLater(application)
        )
            return;
        let cancelled = false;
        void getAnonymityId(application.public_id)
            .then((id) => {
                if (!cancelled) setAnonymityId(id);
            })
            .catch(() => {
                /* the box just stays hidden */
            });
        return () => {
            cancelled = true;
        };
    }, [application, anonymity.status, getAnonymityId]);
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
    if (loading) return <PageLoading />;
    if (error) return <LoadError retry={retry} />;
    if (!application) return <ApplyNotFound />;
    const statusHref = `/apply/${application.slug}/status`;
    const ready = anonymity.status === "ready";
    const released = resultsReleased(application);
    const open = isOpen(application);
    const underReview = !open && !opensLater(application) && !released;
    const updates = ready ? events[application.public_id] : undefined;
    const lastChecked = checkedAt[application.public_id];
    const shared: ApplicationEvent[] = (
        broadcasts[application.public_id] ?? []
    ).map((item) => ({ ...item, is_broadcast: true }));
    const check = async () => {
        if (checking) return;
        setChecking(true);
        setStatusError("");
        try {
            await fetchEvents(application);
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
        <div className="mx-auto max-w-3xl px-5 pb-12 sm:px-8">
            <PageHeading title="My Application" icon="bx-check-double" />
            <TitleBar
                title={application.title}
                organizer={application.organizer}
            />
            <div className="space-y-8">
                {!ready && <SetupPrompt banner next={statusHref} />}
                {ready && released && (
                    <InfoCard
                        icon={
                            decided === "accepted"
                                ? "bx-check-circle"
                                : decided === "rejected"
                                  ? "bx-x-circle"
                                  : decision
                                    ? "bx-help-circle"
                                    : "bx-envelope-open"
                        }
                        title={
                            decided
                                ? decisionLabel(decided)
                                : decision
                                  ? "Result not found"
                                  : "View my result"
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
                                            Your Anonymity ID for this
                                            application,{" "}
                                            <strong className="font-mono text-typography-1">
                                                {decision.id}
                                            </strong>
                                            , isn’t in the results. If you
                                            applied with a different ID, check
                                            that you’re signed in to the same
                                            Google Drive you used then.
                                        </p>
                                        <p>
                                            If you didn’t submit this
                                            application, there’s no result to
                                            show.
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
                                            If your ID isn’t in the results,
                                            that uses one of your {attemptsLeft}{" "}
                                            {attemptsLeft === 1
                                                ? "try"
                                                : "tries"}
                                            .
                                        </p>
                                    )}
                                    <button
                                        className={cta}
                                        disabled={revealing}
                                        onClick={() => void reveal()}
                                    >
                                        {revealing
                                            ? "Loading…"
                                            : "View my result"}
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
                {ready && !released && (
                    <InfoCard
                        icon="bx-search-alt"
                        title="Check your application status"
                    >
                        {underReview && started && !submitted && (
                            <p>
                                This application is closed. If you submitted the
                                form, check your status for updates.
                            </p>
                        )}
                        {!submitted && !underReview && <p>{waitNote}</p>}
                        {!updates && <p>{checkConsent}</p>}
                        <div
                            ref={checkResult}
                            tabIndex={-1}
                            className="space-y-2 outline-none"
                        >
                            {checking && (
                                <p role="status">
                                    Checking application updates…
                                </p>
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
                        {reviewing && (
                            <TimelineItem title="Review in Progress…" />
                        )}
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
                {ready && anonymityId && (
                    <details className="rounded-[10px] border border-divider p-5">
                        <summary
                            className={`cursor-pointer font-bold text-typography-1 ${textLink}`}
                        >
                            Show my Anonymity ID for this application
                        </summary>
                        <div className="mt-5">
                            <AnonymityIdBox
                                id={anonymityId}
                                publicId={application.public_id}
                                title={application.title}
                            />
                        </div>
                    </details>
                )}
                <div className="flex flex-wrap items-center gap-3">
                    <Link className={button} to={`/apply/${application.slug}`}>
                        View position
                    </Link>
                    {started && (
                        <button
                            className={button}
                            onClick={() => {
                                forgetStarted(user.id, application.public_id);
                                setRemoved(true);
                                tick((value) => value + 1);
                                setTimeout(
                                    () => removedNote.current?.focus(),
                                    0,
                                );
                            }}
                        >
                            Remove from My Applications
                        </button>
                    )}
                </div>
                {started ? (
                    <p className={caption}>
                        Removing only changes the list on this device. It
                        doesn’t withdraw your application.
                    </p>
                ) : (
                    removed && (
                        <p
                            ref={removedNote}
                            tabIndex={-1}
                            role="status"
                            className={`${caption} outline-none`}
                        >
                            Removed from My Applications on this device.
                        </p>
                    )
                )}
            </div>
        </div>
    );
}
