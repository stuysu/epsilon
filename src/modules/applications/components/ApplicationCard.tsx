import { useId } from "react";
import { Link } from "react-router-dom";
import { ApplicationListing, Broadcast } from "../types";
import { CardState } from "../lib/status";
import {
    closedEarly,
    closesSoon,
    isOpen,
    longDate,
    deadlineText,
    opensLater,
    resultsReleased,
} from "../lib/local";
import { focus } from "./common";
import { ApplicationIcon, edge } from "./colors";
import StatusPill, { pillText } from "./StatusPill";
// closed cards keep only news from after closing; results replace it
function currentUpdate(
    application: ApplicationListing,
    latest: Broadcast | undefined,
): Broadcast | undefined {
    if (!latest || resultsReleased(application)) return undefined;
    if (isOpen(application) || opensLater(application)) return latest;
    return !application.deadline ||
        closedEarly(application) ||
        Date.parse(latest.created_at) >= Date.parse(application.deadline)
        ? latest
        : undefined;
}
// one row in the list, like the old site: color edge, title, deadline, type
export default function ApplicationCard({
    application,
    state,
    latest,
}: {
    application: ApplicationListing;
    state: CardState;
    // the newest update posted to everyone
    latest?: Broadcast;
}) {
    const titleId = useId();
    const note = state.note ?? currentUpdate(application, latest)?.title;
    // "Action Needed" twice says nothing new
    const update =
        note && note.toLowerCase() !== pillText(state.pill).toLowerCase()
            ? note
            : undefined;
    const soon = closesSoon(application);
    return (
        <Link
            to={state.href}
            aria-labelledby={titleId}
            className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-l-4 border-divider bg-layer-1 px-5 py-4 text-typography-1 no-underline hover:border-beige ${focus}`}
            style={edge(application.color)}
        >
            <ApplicationIcon color={application.color} />
            <div className="min-w-0 flex-1 space-y-1">
                <h3 id={titleId} className="text-base font-bold leading-snug">
                    {application.title}
                </h3>
                <p className="text-[13px] font-medium text-typography-2">
                    {opensLater(application) && application.opens_at
                        ? `Opens ${longDate(application.opens_at)}`
                        : closedEarly(application)
                          ? "Closed early"
                          : application.deadline
                            ? deadlineText(
                                  application.deadline,
                                  isOpen(application),
                              )
                            : application.organizer}
                    {soon && isOpen(application) && (
                        <span className="text-yellow"> · {soon}</span>
                    )}
                </p>
                <p className="text-[13px] font-medium text-typography-2">
                    {application.anonymity === "hybrid"
                        ? "Hybrid anonymity"
                        : "Full anonymity"}
                </p>
                {update && (
                    <p className="text-[13px] font-medium text-typography-1">
                        <i
                            className="bx bx-broadcast mr-1.5 text-beige"
                            aria-hidden="true"
                        />
                        Update: {update}
                    </p>
                )}
            </div>
            {/* on phones the pill gets its own line so titles keep their width */}
            <div className="max-sm:basis-full max-sm:pl-11">
                <StatusPill state={state.pill} />
            </div>
        </Link>
    );
}
