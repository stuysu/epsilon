import { useContext, useEffect, useState } from "react";
import StatusPill from "../components/StatusPill";
import {
    Link,
    useNavigate,
    useParams,
    useSearchParams,
} from "react-router-dom";
import UserContext from "../../../contexts/UserContext";
import useNow from "../../../utils/useNow";
import usePageMeta from "../../../utils/usePageMeta";
import { useApplication, useStudentData } from "../data";
import { useAnonymity } from "../AnonymityContext";
import {
    closedEarly,
    closesSoon,
    getRememberedResult,
    getStarted,
    hasCheckedStatus,
    isOpen,
    longDate,
    deadlineText,
    opensLater,
    resultsReleased,
} from "../lib/local";
import MarkdownBody from "../components/MarkdownBody";
import { BackLink } from "../components/BackLink";
import ApplyPanel from "../components/ApplyPanel";
import { Timeline, TimelineItem } from "../components/Timeline";
import {
    sectionHeading,
    ApplyNotFound,
    LoadError,
    PageLoading,
    cta,
    display,
    focus,
} from "../components/common";
import { ApplicationStatus } from "./MyApplication";

// centered, with the application's color bar under it
function SectionTitle({
    id,
    color,
    children,
}: {
    id?: string;
    color: string | null;
    children: string;
}) {
    return (
        <div className="mb-5 text-center">
            <div className="inline-block">
                <h2 id={id} className={sectionHeading}>
                    {children}
                </h2>
                <div
                    className="mt-1.5 h-1 w-full rounded-full bg-beige"
                    style={color ? { backgroundColor: color } : undefined}
                    aria-hidden="true"
                />
            </div>
        </div>
    );
}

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
    const { broadcasts, fetchBroadcasts, links, fetchLinked } =
        useStudentData();
    const [applying, setApplying] = useState(false);
    // re-renders as time passes, so the page flips to closed at the deadline
    useNow();
    const autoApply = params.get("apply") === "1";
    useEffect(() => {
        if (!application) return;
        void fetchLinked([application]).catch(() => {});
        void fetchBroadcasts(application).catch(() => {
            /* the page just shows no updates */
        });
    }, [application, fetchBroadcasts, fetchLinked]);
    // back from Setup, so the form shows without a second click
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
        if (anonymity.status === "ready" && isOpen(application))
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setApplying(true);
    }, [autoApply, application, anonymity.status, setParams]);
    if (loading) return <PageLoading />;
    if (error) return <LoadError retry={retry} />;
    if (!application) return <ApplyNotFound />;
    const open = isOpen(application);
    const upcoming = opensLater(application);
    const closed = !open && !upcoming;
    const released = resultsReleased(application);
    const started = Boolean(getStarted(user.id, application.public_id));
    const applied =
        started ||
        Boolean(links[application.public_id]) ||
        hasCheckedStatus(user.id, application.public_id) ||
        Boolean(getRememberedResult(user.id, application.public_id));
    const showStatus = released || closed || applied;
    const updates = broadcasts[application.public_id] ?? [];
    const hybrid = application.anonymity === "hybrid";
    const status = upcoming
        ? `Opens ${application.opens_at ? longDate(application.opens_at) : "Soon"}`
        : open
          ? "Open"
          : released
            ? "Results Out"
            : closedEarly(application)
              ? "Closed Early"
              : "Closed";
    const start = () => {
        if (anonymity.status !== "ready")
            return navigate(
                `/apply/setup?next=${encodeURIComponent(`/apply/${application.slug}?apply=1`)}`,
            );
        setApplying(true);
    };
    return (
        <div className="mx-auto max-w-3xl px-5 pb-12 pt-5 sm:px-8">
            <BackLink to="/apply" />
            <header className="mb-8 mt-3 text-center">
                {/* the bar spans the title */}
                <div className="inline-block max-w-full">
                    <h1 className={`${display} text-3xl sm:text-4xl`}>
                        {application.title}
                    </h1>
                    <div
                        className="mt-2 h-1 w-full rounded-full bg-beige"
                        style={
                            application.color
                                ? { backgroundColor: application.color }
                                : undefined
                        }
                        aria-hidden="true"
                    />
                </div>
                <p className="mt-3 text-sm text-typography-2">
                    {application.organizer}
                    <span aria-hidden="true"> · </span>
                    <Link
                        className={`inline-flex items-center gap-1 text-typography-2 no-underline hover:text-typography-1 ${focus}`}
                        to="/apply/disclosures#variants"
                        title="What does this mean?"
                    >
                        {hybrid ? "Hybrid anonymity" : "Full anonymity"}
                        <i
                            className="bx bx-info-circle text-base"
                            aria-hidden="true"
                        />
                    </Link>
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-typography-2">
                    <StatusPill
                        state={
                            upcoming
                                ? "opens"
                                : open
                                  ? "apply"
                                  : released
                                    ? "results"
                                    : "closed"
                        }
                        label={status}
                    />
                    {application.deadline && !released && !upcoming && (
                        <span>
                            {deadlineText(application.deadline, open)}
                            {open && closesSoon(application) && (
                                <span className="text-yellow">
                                    {" "}
                                    ({closesSoon(application)})
                                </span>
                            )}
                        </span>
                    )}
                </div>
            </header>
            <div className="space-y-6">
                {open &&
                    ((applying || started) && anonymity.status === "ready" ? (
                        <ApplyPanel
                            key={application.public_id}
                            application={application}
                        />
                    ) : (
                        <button
                            className={`${cta} w-full`}
                            disabled={anonymity.status === "loading"}
                            onClick={start}
                        >
                            {started ? "Continue application" : "Apply Now"}
                        </button>
                    ))}
                {upcoming && (
                    <button className={`${cta} w-full`} disabled>
                        Opening Soon
                    </button>
                )}
                {showStatus ? (
                    <ApplicationStatus application={application} />
                ) : (
                    updates.length > 0 && (
                        <section aria-labelledby="position-updates">
                            <SectionTitle
                                id="position-updates"
                                color={application.color}
                            >
                                Updates
                            </SectionTitle>
                            <Timeline>
                                {updates.map((item, index) => (
                                    <TimelineItem
                                        key={`${item.created_at}-${index}`}
                                        date={item.created_at}
                                        title={item.title}
                                        body={item.body_md}
                                        highlight={
                                            item.kind === "action_needed"
                                        }
                                    />
                                ))}
                            </Timeline>
                        </section>
                    )
                )}
                {application.description_md.trim() && (
                    <section>
                        <SectionTitle color={application.color}>
                            About
                        </SectionTitle>
                        <MarkdownBody long>
                            {application.description_md}
                        </MarkdownBody>
                    </section>
                )}
            </div>
        </div>
    );
}
