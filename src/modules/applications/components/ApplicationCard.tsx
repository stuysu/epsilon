import { useId } from "react";
import { Link } from "react-router-dom";
import { ApplicationListing, Broadcast } from "../types";
import { CardState } from "../lib/status";
import {
    closedEarly,
    closesSoon,
    isOpen,
    longDate,
    opensLater,
    resultsReleased,
} from "../lib/local";
import { DateColumn, focus } from "./common";
import StatusPill from "./StatusPill";
import ProgressDots from "./ProgressDots";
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
    const detailsId = useId();
    const update = state.note ?? currentUpdate(application, latest)?.title;
    const early = closedEarly(application);
    return (
        <Link
            to={state.href}
            aria-labelledby={titleId}
            aria-describedby={detailsId}
            className={`group flex min-h-[343px] gap-4 rounded-[10px] border border-divider bg-layer-1 p-6 text-typography-1 no-underline hover:border-beige sm:gap-[45px] sm:px-7 sm:pb-8 sm:pt-[33px] ${focus}`}
        >
            <DateColumn
                date={application.opens_at ?? application.created_at}
                label={opensLater(application) ? "Opens" : "Opened"}
            />
            <div className="flex min-w-0 flex-1 flex-col">
                <p className="mb-2 text-[13px] font-medium text-typography-2">
                    {application.organizer}
                </p>
                <h3
                    id={titleId}
                    className="mb-[15px] text-xl font-bold leading-[0.95]"
                >
                    {application.title}
                </h3>
                <p className="line-clamp-[8] text-[13px] font-medium leading-[1.3] text-typography-2">
                    {application.summary}
                </p>
                {application.deadline && (
                    <p className="mt-3 text-[13px] font-medium text-typography-2">
                        {early
                            ? "Closed early"
                            : `Deadline: ${longDate(application.deadline)}`}
                    </p>
                )}
                {update && (
                    <p className="mt-3 text-[13px] font-medium text-typography-1">
                        <i
                            className="bx bx-broadcast mr-1.5 text-beige"
                            aria-hidden="true"
                        />
                        Update: {update}
                    </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-x-[22px] gap-y-3 pt-6">
                    <span id={detailsId}>
                        <StatusPill state={state.pill} />
                    </span>
                    <ProgressDots step={state.step} />
                    {closesSoon(application) && (
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-beige">
                            <i
                                className="bx bx-time-five text-base"
                                aria-hidden="true"
                            />
                            {closesSoon(application)}
                        </span>
                    )}
                </div>
            </div>
        </Link>
    );
}
// a placeholder for an unused slot; the count is read out once below the row
export function EmptySlotCard() {
    return (
        <div
            aria-hidden="true"
            className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-[10px] border border-dashed border-divider p-8 text-center opacity-60 sm:min-h-[343px]"
        >
            <i
                className="bx bx-plus text-2xl text-typography-1"
                aria-hidden="true"
            />
            <p className="text-base font-semibold leading-none text-typography-1">
                Open slot
            </p>
        </div>
    );
}
