import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApplicationEvent } from "../types";
import { decisionLabel, deriveCardState } from "./status";

const NOW = Date.parse("2026-03-10T12:00:00Z");
const base = {
    slug: "spring-committee",
    status: "open" as const,
    opens_at: "2026-03-01T12:00:00Z",
    deadline: "2026-03-20T12:00:00Z",
    results_released_at: null,
};
const closed = { ...base, status: "closed" as const };
const released = {
    ...base,
    status: "results_released" as const,
    deadline: "2026-03-05T12:00:00Z",
    results_released_at: "2026-03-08T12:00:00Z",
};
const event = (
    kind: ApplicationEvent["kind"],
    created_at: string,
    title: string = kind,
    is_broadcast = false,
): ApplicationEvent => ({ kind, title, body_md: "", created_at, is_broadcast });

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe("deriveCardState", () => {
    it("invites applying to an open application", () => {
        expect(
            deriveCardState({
                application: base,
                startedLocally: false,
                events: null,
            }),
        ).toEqual({
            pill: "apply",
            step: 0,
            href: "/apply/spring-committee",
            note: undefined,
        });
    });

    it("shows Opening Soon before the opening time", () => {
        const state = deriveCardState({
            application: { ...base, opens_at: "2026-03-15T12:00:00Z" },
            startedLocally: false,
            events: null,
        });
        expect(state.pill).toBe("opens");
    });

    it("links a started application to its status page", () => {
        const state = deriveCardState({
            application: base,
            startedLocally: true,
            events: null,
        });
        expect(state).toMatchObject({
            pill: "started",
            step: 1,
            href: "/apply/spring-committee/status",
        });
    });

    it("moves through applied and review steps", () => {
        expect(
            deriveCardState({
                application: closed,
                startedLocally: true,
                events: [event("submitted", "2026-03-02T12:00:00Z")],
            }),
        ).toMatchObject({ pill: "applied", step: 2 });
        expect(
            deriveCardState({
                application: closed,
                startedLocally: true,
                events: [
                    event("submitted", "2026-03-02T12:00:00Z"),
                    event("review", "2026-03-04T12:00:00Z"),
                ],
            }),
        ).toMatchObject({ pill: "applied", step: 3 });
    });

    it("ignores updates to everyone when working out the step", () => {
        const state = deriveCardState({
            application: closed,
            startedLocally: true,
            events: [event("review", "2026-03-04T12:00:00Z", "Review", true)],
        });
        expect(state).toMatchObject({ pill: "started", step: 1 });
    });

    it("names the newest targeted update behind an action pill", () => {
        const state = deriveCardState({
            application: closed,
            startedLocally: true,
            events: [
                event("submitted", "2026-03-02T12:00:00Z"),
                event("status_update", "2026-03-03T12:00:00Z", "Older"),
                event("action_needed", "2026-03-04T12:00:00Z", "Pick a time"),
            ],
        });
        expect(state).toMatchObject({ pill: "action", note: "Pick a time" });
    });

    it("shows Closed, not Results Out, to people with no sign they applied", () => {
        const state = deriveCardState({
            application: released,
            startedLocally: false,
            events: null,
        });
        expect(state).toEqual({
            pill: "closed",
            step: 0,
            href: "/apply/spring-committee",
            note: undefined,
        });
    });

    it("shows Results Out to applicants until they view it", () => {
        const state = deriveCardState({
            application: released,
            startedLocally: true,
            events: [event("action_needed", "2026-03-04T12:00:00Z", "Old")],
        });
        expect(state).toMatchObject({
            pill: "results",
            href: "/apply/spring-committee/status",
            note: undefined,
        });
    });

    it("shows a viewed decision", () => {
        for (const result of ["accepted", "rejected"] as const)
            expect(
                deriveCardState({
                    application: released,
                    startedLocally: false,
                    events: null,
                    result,
                }),
            ).toMatchObject({
                pill: result,
                step: 4,
                href: "/apply/spring-committee/status",
            });
    });

    it("treats an unknown result like no result", () => {
        const state = deriveCardState({
            application: released,
            startedLocally: false,
            events: null,
            result: "unknown",
        });
        expect(state.pill).toBe("closed");
    });
});

describe("decisionLabel", () => {
    it("uses student wording", () => {
        expect(decisionLabel("accepted")).toBe("Accepted");
        expect(decisionLabel("rejected")).toBe("Not Selected");
    });
});
