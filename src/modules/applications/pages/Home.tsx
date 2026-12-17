import { useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import useNow from "../../../utils/useNow";
import usePageMeta from "../../../utils/usePageMeta";
import UserContext from "../../../contexts/UserContext";
import SearchInput from "../../../components/ui/input/SearchInput";
import { useAnonymity } from "../AnonymityContext";
import { useApplicationListings, useStudentData } from "../data";
import { deriveCardState } from "../lib/status";
import {
    getRememberedResult,
    getStarted,
    isDismissed,
    hasCheckedStatus,
    isOpen,
    opensLater,
    resultsReleased,
} from "../lib/local";
import { ApplicationListing } from "../types";
import ApplicationCard from "../components/ApplicationCard";
import { RecruitBand } from "../components/ApplyHero";
import {
    sectionHeading,
    button,
    focus,
    LoadError,
    PageLoading,
    SetupPrompt,
} from "../components/common";
const newestFirst = (a: ApplicationListing, b: ApplicationListing) =>
    Date.parse(b.deadline ?? b.opens_at ?? b.created_at) -
    Date.parse(a.deadline ?? a.opens_at ?? a.created_at);
export default function Home() {
    useNow();
    usePageMeta("SU Applications - Epsilon");
    const { applications, settings, loading, error, retry } =
        useApplicationListings();
    const anonymity = useAnonymity();
    const user = useContext(UserContext);
    const {
        events,
        results,
        broadcasts,
        fetchEvents,
        fetchBroadcastsMany,
        links,
        fetchLinked,
    } = useStudentData();
    const [stampsRevision, setStampsRevision] = useState(0);
    const [statusError, setStatusError] = useState(false);
    const [statusRevision, setStatusRevision] = useState(0);
    const [query, setQuery] = useState("");
    const [showAllPast, setShowAllPast] = useState(false);
    useEffect(() => {
        const changed = () => setStampsRevision((current) => current + 1);
        window.addEventListener("epsilon:application-started", changed);
        window.addEventListener("storage", changed);
        return () => {
            window.removeEventListener("epsilon:application-started", changed);
            window.removeEventListener("storage", changed);
        };
    }, []);
    useEffect(() => {
        if (anonymity.status !== "ready") return;
        let cancelled = false;
        // fetches; clears the old error first
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setStatusError(false);
        // only applications the student already chose to check, once a visit
        const checked = applications.filter(
            (application) =>
                !events[application.public_id] &&
                !application.results_released_at &&
                hasCheckedStatus(user.id, application.public_id),
        );
        void Promise.all(checked.map(fetchEvents)).catch(() => {
            if (!cancelled) setStatusError(true);
        });
        return () => {
            cancelled = true;
        };
        // events is read to skip ones already loaded, not to refetch them
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        applications,
        anonymity.status,
        fetchEvents,
        user.id,
        stampsRevision,
        statusRevision,
    ]);
    // the server's links: applications started on any device, and their updates
    useEffect(() => {
        if (!applications.length) return;
        void fetchLinked(applications).catch(() => {
            /* the list falls back to this device's own record */
        });
    }, [applications, fetchLinked]);
    // updates to everyone need no ID; one request covers every card shown
    useEffect(() => {
        void fetchBroadcastsMany(
            applications.filter(
                (application) =>
                    getStarted(user.id, application.public_id) ||
                    links[application.public_id] ||
                    isOpen(application) ||
                    opensLater(application),
            ),
        ).catch(() => {
            /* the cards just show no update */
        });
    }, [applications, fetchBroadcastsMany, links, user.id, stampsRevision]);
    const resultOf = (application: ApplicationListing) =>
        results[application.public_id] ??
        getRememberedResult(user.id, application.public_id) ??
        undefined;
    // finished ones move to Past; an unviewed result stays here
    const finished = (application: ApplicationListing) => {
        const result = resultOf(application);
        return (
            resultsReleased(application) &&
            (result === "accepted" ||
                result === "rejected" ||
                Boolean(links[application.public_id]?.viewed))
        );
    };
    // open ones first, then the most recently started
    const started = applications
        .filter((app) => !isDismissed(user.id, app.public_id))
        .map((application) => ({
            application,
            // started here, linked on the server, or with updates to their ID
            at:
                getStarted(user.id, application.public_id) ??
                (links[application.public_id]
                    ? (application.opens_at ?? application.created_at)
                    : null) ??
                (events[application.public_id] ?? [])
                    .filter((event) => !event.is_broadcast)
                    .map((event) => event.created_at)
                    .sort()[0] ??
                null,
        }))
        .filter(({ application, at }) => at && !finished(application))
        .sort(
            (a, b) =>
                Number(isOpen(b.application)) - Number(isOpen(a.application)) ||
                Date.parse(b.at as string) - Date.parse(a.at as string),
        )
        .map(({ application }) => application);
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (application: ApplicationListing) => {
        const text =
            `${application.title} ${application.organizer} ${application.summary}`.toLowerCase();
        return words.every((word) => text.includes(word));
    };
    const available = applications.filter(
        (application) =>
            (isOpen(application) || opensLater(application)) &&
            !started.includes(application) &&
            matches(application),
    );
    const past = applications
        .filter(
            (application) =>
                !isOpen(application) &&
                !opensLater(application) &&
                !started.includes(application) &&
                matches(application),
        )
        .sort(newestFirst);
    const card = (application: ApplicationListing) => (
        <ApplicationCard
            key={application.id}
            application={application}
            state={deriveCardState({
                application,
                startedLocally: Boolean(
                    getStarted(user.id, application.public_id) ||
                    links[application.public_id],
                ),
                events: events[application.public_id] ?? null,
                result: resultOf(application),
            })}
            latest={broadcasts[application.public_id]?.[0]}
        />
    );
    if (loading) return <PageLoading />;
    const resultsOut = applications.filter(
        (application) =>
            !isDismissed(user.id, application.public_id) &&
            links[application.public_id]?.released &&
            !links[application.public_id]?.viewed &&
            !resultOf(application),
    );
    const list = (
        title: string,
        items: ApplicationListing[],
        limit = items.length,
    ) =>
        items.length > 0 && (
            <section className="space-y-3">
                <h2 className={sectionHeading}>{title}</h2>
                {items.slice(0, limit).map(card)}
                {items.length > limit && (
                    <div className="text-center">
                        <button
                            className={button}
                            onClick={() => setShowAllPast(true)}
                        >
                            Show all {items.length}
                        </button>
                    </div>
                )}
            </section>
        );
    return (
        <div className="mx-auto max-w-3xl space-y-10 px-5 pb-12 pt-10 sm:px-8">
            {settings?.hero_title && <RecruitBand settings={settings} />}
            {resultsOut.map((application) => (
                <Link
                    key={application.id}
                    to={`/apply/${application.slug}`}
                    className={`flex items-center gap-3 rounded-xl border border-beige bg-layer-1 px-5 py-4 text-typography-1 no-underline hover:bg-layer-2 ${focus}`}
                >
                    <i
                        className="bx bx-envelope-open text-2xl text-beige"
                        aria-hidden="true"
                    />
                    <span className="flex-1">
                        Your result for <strong>{application.title}</strong> is
                        ready.
                    </span>
                    <span className="font-bold text-beige">View</span>
                </Link>
            ))}
            {error ? (
                <LoadError retry={retry} />
            ) : (
                <>
                    {anonymity.status !== "ready" &&
                        anonymity.status !== "loading" && (
                            <SetupPrompt banner />
                        )}
                    {anonymity.status === "ready" && (
                        <Link className={button} to="/apply/setup?restore=1">
                            Restore an earlier secret
                        </Link>
                    )}
                    {statusError && (
                        <div
                            role="alert"
                            className="flex flex-wrap items-center gap-4"
                        >
                            <p>We couldn’t refresh some updates.</p>
                            <button
                                className={button}
                                onClick={() =>
                                    setStatusRevision((value) => value + 1)
                                }
                            >
                                Try again
                            </button>
                        </div>
                    )}
                    {list("Your applications", started)}
                    <SearchInput
                        id="apply-search"
                        value={query}
                        onChange={setQuery}
                        placeholder="Search applications"
                        containerClassName="mx-auto max-w-md"
                    />
                    {list("Open", available)}
                    {!available.length && (
                        <p role="status" className="text-center">
                            {words.length
                                ? `No open applications match “${query}”.`
                                : started.some(isOpen)
                                  ? "No other applications are open right now."
                                  : "No applications are open right now."}
                        </p>
                    )}
                    {list(
                        "Past",
                        past,
                        showAllPast || words.length ? past.length : 10,
                    )}
                </>
            )}
        </div>
    );
}
