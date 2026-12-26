import { Application, ApplicationEvent, Decision } from "../types";
import { isOpen, opensLater, resultsReleased } from "./local";
export type CardState = {
    pill:
        | "apply"
        | "opens"
        | "closed"
        | "results"
        | "started"
        | "applied"
        | "action"
        | "update"
        | "accepted"
        | "rejected";
    step: 0 | 1 | 2 | 3 | 4;
    href: string;
    // the title of the update behind an action or update pill
    note?: string;
};
export const decisionLabel = (decision: "accepted" | "rejected") =>
    decision === "accepted" ? "Accepted" : "Not Selected";
export function deriveCardState({
    application,
    startedLocally,
    events,
    result,
}: {
    application: Pick<
        Application,
        "slug" | "status" | "opens_at" | "deadline" | "results_released_at"
    >;
    startedLocally: boolean;
    events: ApplicationEvent[] | null;
    result?: Decision;
}): CardState {
    const targeted = (events ?? []).filter((event) => !event.is_broadcast);
    const decided = result === "accepted" || result === "rejected";
    const released = resultsReleased(application);
    // with no sign they applied, a released result isn't theirs to look up
    const known = startedLocally || targeted.length > 0 || decided;
    let step: CardState["step"] = startedLocally ? 1 : 0;
    let note: string | undefined;
    // started but closed with nothing heard back: it's closed, not in progress
    let pill: CardState["pill"] =
        startedLocally && isOpen(application)
            ? "started"
            : startedLocally && !released
              ? "closed"
              : startedLocally
                ? "results"
                : opensLater(application)
                  ? "opens"
                  : isOpen(application)
                    ? "apply"
                    : released && known
                      ? "results"
                      : "closed";
    if (targeted.some((event) => event.kind === "submitted")) {
        step = 2;
        pill = "applied";
    }
    if (
        targeted.some(
            (event) =>
                event.kind === "additional_info" || event.kind === "review",
        )
    ) {
        step = 3;
        pill = "applied";
    }
    if (decided) {
        step = 4;
        pill = "update";
    }
    const newest = [...targeted].sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
    )[0];
    if (newest?.kind === "action_needed" || newest?.kind === "status_update") {
        pill = newest.kind === "action_needed" ? "action" : "update";
        note = newest.title;
    }
    // a released result outranks older updates until the student views it
    if (released && known && !decided) {
        pill = "results";
        note = undefined;
    }
    if (decided) {
        pill = result;
        note = undefined;
    }
    return {
        pill,
        step,
        href: `/apply/${application.slug}`,
        note,
    };
}
