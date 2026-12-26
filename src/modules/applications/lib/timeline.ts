import { ApplicationEvent } from "../types";
export function timelineItems(
    events: ApplicationEvent[],
    started: string | null,
): ApplicationEvent[] {
    const dated = events.filter((event) =>
        Number.isFinite(Date.parse(event.created_at)),
    );
    // updates to everyone can predate this student's start
    const earliest = Math.min(
        ...dated
            .filter((event) => !event.is_broadcast)
            .map((event) => Date.parse(event.created_at)),
    );
    const localTime = started ? Date.parse(started) : NaN;
    const includeLocal = Number.isFinite(localTime) && localTime <= earliest;
    return [
        ...dated,
        ...(includeLocal
            ? [
                  {
                      kind: "submitted" as const,
                      title: "Application Started",
                      body_md: "",
                      created_at: started!,
                      is_broadcast: false,
                  },
              ]
            : []),
    ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}
// the placeholder "Review in Progress" item, until organizers post their own
export function reviewInProgress(
    underReview: boolean,
    events: ApplicationEvent[],
): boolean {
    return (
        underReview &&
        events.some(
            (event) => event.kind === "submitted" && !event.is_broadcast,
        ) &&
        !events.some((event) => event.kind === "review")
    );
}
