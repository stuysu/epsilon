import { useContext, useEffect, useRef, useState } from "react";
import usePageMeta from "../../../utils/usePageMeta";
import UserContext from "../../../contexts/UserContext";
import SearchInput from "../../../components/ui/input/SearchInput";
import { useAnonymity } from "../AnonymityContext";
import { useApplicationListings, useStudentData } from "../data";
import { deriveCardState } from "../lib/status";
import {
    getRememberedResult,
    getStarted,
    hasCheckedStatus,
    isOpen,
    opensLater,
    resultsReleased,
} from "../lib/local";
import { ApplicationListing } from "../types";
import ApplicationCard, { EmptySlotCard } from "../components/ApplicationCard";
import ApplyHero, { RecruitBand, recruitImage } from "../components/ApplyHero";
import {
    button,
    caption,
    display,
    LoadError,
    PageLoading,
    SetupPrompt,
} from "../components/common";
// the sideways row gets arrow buttons once it overflows
function CardRow({ children }: { children: React.ReactNode }) {
    const row = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ start: false, end: false });
    useEffect(() => {
        const element = row.current;
        if (!element) return;
        const measure = () =>
            setEdges({
                start: element.scrollLeft > 4,
                end:
                    element.scrollLeft + element.clientWidth <
                    element.scrollWidth - 4,
            });
        measure();
        element.addEventListener("scroll", measure, { passive: true });
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => {
            element.removeEventListener("scroll", measure);
            observer.disconnect();
        };
    }, []);
    const move = (direction: 1 | -1) =>
        row.current?.scrollBy({
            left: direction * row.current.clientWidth * 0.8,
            behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
        });
    return (
        <>
            {(edges.start || edges.end) && (
                <div className="mb-4 hidden justify-end gap-3 sm:flex">
                    <button
                        className={button}
                        disabled={!edges.start}
                        onClick={() => move(-1)}
                    >
                        <i className="bx bx-chevron-left" aria-hidden="true" />
                        Previous
                    </button>
                    <button
                        className={button}
                        disabled={!edges.end}
                        onClick={() => move(1)}
                    >
                        Next
                        <i className="bx bx-chevron-right" aria-hidden="true" />
                    </button>
                </div>
            )}
            {/* a sideways row as in the design; a stack on phones */}
            <div
                ref={row}
                className="apply-row flex flex-col gap-6 sm:-mx-12 sm:snap-x sm:snap-mandatory sm:flex-row sm:gap-[35px] sm:overflow-x-auto sm:scroll-px-12 sm:px-12 sm:pb-2"
            >
                {children}
            </div>
        </>
    );
}
const newestFirst = (a: ApplicationListing, b: ApplicationListing) =>
    Date.parse(b.deadline ?? b.opens_at ?? b.created_at) -
    Date.parse(a.deadline ?? a.opens_at ?? a.created_at);
export default function Home() {
    usePageMeta("SU Applications - Epsilon");
    const { applications, settings, loading, error, retry } =
        useApplicationListings();
    const anonymity = useAnonymity();
    const user = useContext(UserContext);
    const { events, results, broadcasts, fetchEvents, fetchBroadcastsMany } =
        useStudentData();
    const [stampsRevision, setStampsRevision] = useState(0);
    const [statusError, setStatusError] = useState(false);
    const [statusRevision, setStatusRevision] = useState(0);
    const [query, setQuery] = useState("");
    const reconnect = useRef<HTMLDivElement>(null);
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
    // updates to everyone need no ID; one request covers every card shown
    useEffect(() => {
        void fetchBroadcastsMany(
            applications.filter(
                (application) =>
                    getStarted(user.id, application.public_id) ||
                    isOpen(application) ||
                    opensLater(application),
            ),
        ).catch(() => {
            /* the cards just show no update */
        });
    }, [applications, fetchBroadcastsMany, user.id, stampsRevision]);
    const resultOf = (application: ApplicationListing) =>
        results[application.public_id] ??
        getRememberedResult(user.id, application.public_id) ??
        undefined;
    // finished ones move to Past; an unviewed result stays here
    const finished = (application: ApplicationListing) => {
        const result = resultOf(application);
        return (
            application.status === "archived" ||
            (resultsReleased(application) &&
                (result === "accepted" || result === "rejected"))
        );
    };
    // open ones first, then the most recently started
    const started = applications
        .map((application) => ({
            application,
            at: getStarted(user.id, application.public_id),
        }))
        .filter(({ application, at }) => at && !finished(application))
        .sort(
            (a, b) =>
                Number(isOpen(b.application)) - Number(isOpen(a.application)) ||
                Date.parse(b.at as string) - Date.parse(a.at as string),
        )
        .map(({ application }) => application);
    const activeCount = started.filter(isOpen).length;
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (application: ApplicationListing) => {
        const text =
            `${application.title} ${application.organizer} ${application.summary}`.toLowerCase();
        return words.every((word) => text.includes(word));
    };
    const available = applications.filter(
        (application) =>
            (isOpen(application) || opensLater(application)) &&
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
                    getStarted(user.id, application.public_id),
                ),
                events: events[application.public_id] ?? null,
                result: resultOf(application),
            })}
            latest={broadcasts[application.public_id]?.[0]}
        />
    );
    const recruiting = Boolean(settings?.hero_title) && started.length === 0;
    // an image without a title still shows, above the empty slots
    const image =
        !recruiting && started.length === 0 ? recruitImage(settings) : null;
    const emptySlots = Math.max(0, 3 - activeCount);
    const ready = anonymity.status === "ready";
    const disconnect = () => {
        anonymity.disconnect();
        // the button goes away, so focus moves to the reconnect notice
        setTimeout(() => reconnect.current?.focus(), 0);
    };
    if (loading)
        return (
            <div className="mx-auto max-w-6xl px-6">
                <PageLoading />
            </div>
        );
    return (
        <>
            <ApplyHero />
            <div className="mx-auto max-w-[1423px] space-y-20 px-5 pb-12 sm:px-12 sm:pb-20">
                {error ? (
                    <LoadError retry={retry} />
                ) : (
                    <>
                        <section
                            aria-labelledby={
                                recruiting ? undefined : "my-applications"
                            }
                            aria-label={recruiting ? "Recruiting" : undefined}
                            className="apply-my-section relative isolate -mx-5 px-5 py-14 sm:-mx-12 sm:px-12 sm:py-16"
                        >
                            {recruiting && settings ? (
                                <>
                                    <RecruitBand settings={settings} />
                                    {/* first-time students still need setup */}
                                    {anonymity.status !== "ready" &&
                                        anonymity.status !== "loading" && (
                                            <div className="mx-auto mt-10 max-w-2xl">
                                                <SetupPrompt
                                                    focusRef={reconnect}
                                                />
                                            </div>
                                        )}
                                </>
                            ) : (
                                <>
                                    <h2
                                        id="my-applications"
                                        className={`${display} mb-8 text-center text-3xl sm:mb-10 sm:text-6xl`}
                                    >
                                        My Applications
                                    </h2>
                                    {image && (
                                        <img
                                            className="apply-recruit-image mx-auto -mt-4 mb-10 w-full max-w-6xl object-cover"
                                            src={image}
                                            alt=""
                                        />
                                    )}
                                    {anonymity.status === "loading" ? (
                                        <PageLoading />
                                    ) : !ready && started.length === 0 ? (
                                        <SetupPrompt focusRef={reconnect} />
                                    ) : (
                                        <>
                                            {!ready && (
                                                <div className="mb-8">
                                                    <SetupPrompt
                                                        banner
                                                        focusRef={reconnect}
                                                    />
                                                </div>
                                            )}
                                            {activeCount > 3 && (
                                                <p className="mb-5 text-center text-[color:var(--apply-warning)]">
                                                    <i
                                                        className="bx bx-error mr-1.5"
                                                        aria-hidden="true"
                                                    />
                                                    You have more than 3 active
                                                    applications. Please keep
                                                    the 3-application limit in
                                                    mind.
                                                </p>
                                            )}
                                            {statusError && (
                                                <div
                                                    role="alert"
                                                    className="mb-5 flex flex-wrap items-center gap-4"
                                                >
                                                    <p>
                                                        We couldn’t refresh some
                                                        application updates.
                                                    </p>
                                                    <button
                                                        className={button}
                                                        onClick={() =>
                                                            setStatusRevision(
                                                                (value) =>
                                                                    value + 1,
                                                            )
                                                        }
                                                    >
                                                        Try again
                                                    </button>
                                                </div>
                                            )}
                                            <CardRow>
                                                {started.map(card)}
                                                {Array.from(
                                                    { length: emptySlots },
                                                    (_, index) => (
                                                        <EmptySlotCard
                                                            key={index}
                                                        />
                                                    ),
                                                )}
                                            </CardRow>
                                            <p className="mt-6 text-center text-base font-semibold text-typography-1">
                                                {activeCount} of 3 active
                                                applications used
                                            </p>
                                            {ready && (
                                                <p
                                                    className={`${caption} mt-3 text-center`}
                                                >
                                                    <i
                                                        className="bx bxl-google mr-1.5"
                                                        aria-hidden="true"
                                                    />
                                                    Connected to Google Drive in
                                                    this tab. You’ll reconnect
                                                    in each new tab.{" "}
                                                    <button
                                                        className="underline underline-offset-4"
                                                        onClick={disconnect}
                                                    >
                                                        Disconnect
                                                    </button>
                                                    <span className="sr-only">
                                                        {" "}
                                                        (forgets the secret in
                                                        this tab; your Drive
                                                        file stays)
                                                    </span>
                                                </p>
                                            )}
                                        </>
                                    )}
                                </>
                            )}
                        </section>
                        <section aria-labelledby="available-applications">
                            <h2
                                id="available-applications"
                                className={`${display} mb-8 text-center text-3xl sm:mb-10 sm:text-6xl`}
                            >
                                Available Applications
                            </h2>
                            <SearchInput
                                id="apply-search"
                                value={query}
                                onChange={setQuery}
                                placeholder="Search applications"
                                containerClassName="mx-auto mb-10 max-w-xl"
                                // same thin beige line as the cards
                                inputClassName="apply-line border !rounded-[10px] !bg-transparent !shadow-none text-[13px] font-medium focus-visible:!outline-beige"
                            />
                            <div role="status">
                                {!available.length && words.length > 0 && (
                                    <p className="text-center">
                                        No open applications match “{query}”.
                                    </p>
                                )}
                            </div>
                            {available.length ? (
                                <div className="grid grid-cols-1 gap-[35px] sm:grid-cols-2">
                                    {available.map(card)}
                                </div>
                            ) : words.length ? (
                                <div className="mt-4 text-center">
                                    <button
                                        className={button}
                                        onClick={() => {
                                            setQuery("");
                                            document
                                                .getElementById("apply-search")
                                                ?.focus();
                                        }}
                                    >
                                        Clear search
                                    </button>
                                </div>
                            ) : (
                                <p className="text-center">
                                    No applications are open right now. SU
                                    positions usually open in the fall and
                                    spring.
                                </p>
                            )}
                        </section>
                        {past.length > 0 && (
                            <details
                                className="rounded-xl border border-divider p-6"
                                // searching opens past results too
                                open={words.length > 0 || undefined}
                            >
                                <summary
                                    className={`cursor-pointer text-xl text-beige ${button}`}
                                >
                                    Past applications
                                </summary>
                                <div className="mt-6 grid grid-cols-1 gap-[35px] sm:grid-cols-2">
                                    {past.map(card)}
                                </div>
                            </details>
                        )}
                    </>
                )}
            </div>
        </>
    );
}
