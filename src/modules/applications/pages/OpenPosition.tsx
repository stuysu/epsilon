import { useContext, useEffect, useState } from "react";
import {
    Link,
    useNavigate,
    useParams,
    useSearchParams,
} from "react-router-dom";
import UserContext from "../../../contexts/UserContext";
import useNow from "../../../utils/useNow";
import usePageMeta from "../../../utils/usePageMeta";
import { useActiveElsewhere, useApplication, useStudentData } from "../data";
import { useAnonymity } from "../AnonymityContext";
import {
    closedEarly,
    closesSoon,
    dayDate,
    getRememberedResult,
    getStarted,
    hasCheckedStatus,
    isOpen,
    longDate,
    opensLater,
    resultsReleased,
} from "../lib/local";
import InfoCard from "../components/InfoCard";
import MarkdownBody from "../components/MarkdownBody";
import ProcessDialog from "../components/ProcessDialog";
import { Timeline, TimelineItem } from "../components/Timeline";
import {
    ApplyNotFound,
    button,
    caption,
    LoadError,
    PageHeading,
    PageLoading,
    cta,
    TitleBar,
} from "../components/common";
export default function OpenPosition() {
    const { slug } = useParams();
    const [params, setParams] = useSearchParams();
    const { application, loading, error, retry } = useApplication(slug);
    usePageMeta(
        application
            ? `${application.title} - SU Applications - Epsilon`
            : "SU Applications - Epsilon",
    );
    const anonymity = useAnonymity();
    const user = useContext(UserContext);
    const navigate = useNavigate();
    const { broadcasts, fetchBroadcasts } = useStudentData();
    const activeElsewhere = useActiveElsewhere(
        application && isOpen(application) ? application.public_id : undefined,
    );
    const [dialog, setDialog] = useState(false);
    const [opened, setOpened] = useState(false);
    const [, tick] = useState(0);
    const now = useNow();
    const autoApply = params.get("apply") === "1";
    useEffect(() => {
        const changed = () => tick((value) => value + 1);
        window.addEventListener("epsilon:application-started", changed);
        return () => {
            window.removeEventListener("epsilon:application-started", changed);
        };
    }, []);
    useEffect(() => {
        if (!application) return;
        void fetchBroadcasts(application).catch(() => {
            /* the page just shows no updates */
        });
    }, [application, fetchBroadcasts]);
    // back from Setup, so the Apply dialog opens without a second click
    useEffect(() => {
        if (!autoApply || !application || anonymity.status === "loading")
            return;
        setParams(
            (current) => {
                current.delete("apply");
                return current;
            },
            { replace: true },
        );
        if (anonymity.status === "ready" && isOpen(application)) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setOpened(true);
            setDialog(true);
        }
    }, [autoApply, application, anonymity.status, setParams]);
    if (loading) return <PageLoading />;
    if (error) return <LoadError retry={retry} />;
    if (!application) return <ApplyNotFound />;
    const open = isOpen(application);
    const deadlinePassed = Boolean(
        application.deadline && Date.parse(application.deadline) <= now,
    );
    const upcoming = opensLater(application);
    const closed = !open && !upcoming;
    const released = resultsReleased(application);
    const soon =
        application.deadline &&
        Date.parse(application.deadline) - now < 86_400_000;
    const started = Boolean(getStarted(user.id, application.public_id));
    // signs on this device that they went through the process
    const applied =
        opened ||
        started ||
        hasCheckedStatus(user.id, application.public_id) ||
        Boolean(getRememberedResult(user.id, application.public_id));
    const knownApplicant =
        applied || (closed && application.status !== "draft");
    const atLimit = open && !started && activeElsewhere >= 3;
    const statusHref = `/apply/${application.slug}/status`;
    const updates = broadcasts[application.public_id] ?? [];
    const hybrid = application.anonymity === "hybrid";
    const deadline = application.deadline
        ? `Deadline: ${longDate(application.deadline)}`
        : "No deadline listed";
    return (
        <div className="mx-auto max-w-3xl px-5 pb-12 sm:px-8">
            <PageHeading
                title={closed ? "Closed Position" : "Open Position"}
                icon="bx-user"
                decorative={closed}
            />
            <TitleBar
                title={application.title}
                organizer={application.organizer}
                level={closed ? "h1" : "h2"}
            >
                <p
                    className={`text-[13px] font-medium ${
                        soon && open ? "text-yellow" : "text-typography-2"
                    }`}
                >
                    <i className="bx bx-time-five mr-2" aria-hidden="true" />
                    {upcoming && application.opens_at
                        ? `Opens ${longDate(application.opens_at)} · ${deadline}`
                        : closed
                          ? closedEarly(application)
                              ? "Closed early"
                              : deadlinePassed && application.deadline
                                ? `Closed on ${dayDate(application.deadline)}`
                                : "Closed"
                          : `${deadline}${
                                closesSoon(application)
                                    ? ` · ${closesSoon(application)}`
                                    : ""
                            }`}
                </p>
            </TitleBar>
            <div className="space-y-6">
                <InfoCard
                    dashed
                    icon="bx-hide"
                    title={hybrid ? "Hybrid Anonymity" : "Full Anonymity"}
                >
                    <p>
                        {hybrid
                            ? closed
                                ? "Reviewers see your Anonymity ID, not your name. While it was open, opening the application process recorded that you viewed this application, so the SU could email viewers later; your Anonymity ID stayed in your browser."
                                : "Reviewers see your Anonymity ID, not your name. Opening the application process records that you viewed this application, so the SU can email viewers later; your Anonymity ID stays in your browser."
                            : "Reviewers see your Anonymity ID, not your name. Viewing this application records nothing about you."}{" "}
                        <Link to="/apply/disclosures">How anonymity works</Link>
                        .
                    </p>
                </InfoCard>
                {updates.length > 0 && (
                    <section aria-labelledby="position-updates">
                        <h2
                            id="position-updates"
                            className="mb-5 text-xl font-bold leading-[0.95] text-typography-1"
                        >
                            Updates
                        </h2>
                        <Timeline>
                            {updates.map((item, index) => (
                                <TimelineItem
                                    key={`${item.created_at}-${index}`}
                                    date={item.created_at}
                                    title={item.title}
                                    body={item.body_md}
                                    highlight={item.kind === "action_needed"}
                                />
                            ))}
                        </Timeline>
                    </section>
                )}
                {application.description_md.trim() && (
                    <InfoCard icon="bx-file" title="Position Description">
                        <MarkdownBody>
                            {application.description_md}
                        </MarkdownBody>
                    </InfoCard>
                )}
                {released ? (
                    applied ? (
                        <Link className={`${cta} w-full`} to={statusHref}>
                            View my result
                        </Link>
                    ) : (
                        <div className="text-center">
                            <Link className={button} to={statusHref}>
                                Applied? View your result
                            </Link>
                        </div>
                    )
                ) : (
                    !closed && (
                        <>
                            {open && hybrid && anonymity.status === "ready" && (
                                <p className={`${caption} text-center`}>
                                    Apply Now records that you viewed this
                                    application.
                                </p>
                            )}
                            {atLimit && (
                                <p className="text-center text-[13px] font-medium text-yellow">
                                    <i
                                        className="bx bx-error mr-1.5"
                                        aria-hidden="true"
                                    />
                                    You already have 3 active applications.
                                    Please keep to 3 at a time.
                                </p>
                            )}
                            {/* stays in reach on phones while reading a long description */}
                            <button
                                className={`${cta} apply-sticky-cta w-full`}
                                disabled={
                                    !open || anonymity.status === "loading"
                                }
                                onClick={() => {
                                    if (anonymity.status !== "ready")
                                        return navigate(
                                            `/apply/setup?next=${encodeURIComponent(`/apply/${application.slug}?apply=1`)}`,
                                        );
                                    setOpened(true);
                                    setDialog(true);
                                }}
                            >
                                {upcoming
                                    ? "Opening Soon"
                                    : started
                                      ? "Show my Anonymity ID again"
                                      : "Apply Now"}
                            </button>
                        </>
                    )
                )}
                {knownApplicant && !released && (
                    <div className="text-center">
                        <Link className={button} to={statusHref}>
                            Check my application status
                        </Link>
                    </div>
                )}
            </div>
            <ProcessDialog
                key={application.public_id}
                application={application}
                open={dialog && open}
                onClose={() => setDialog(false)}
                atLimit={atLimit}
            />
        </div>
    );
}
