import { describe, expect, it } from "vitest";
import { ApplicationEvent } from "../types";
import { reviewInProgress, timelineItems } from "./timeline";

const event = (
    kind: ApplicationEvent["kind"],
    created_at: string,
    is_broadcast = false,
): ApplicationEvent => ({
    kind,
    title: kind,
    body_md: "",
    created_at,
    is_broadcast,
});

describe("timelineItems", () => {
    it("adds the local start before the first update and sorts newest first", () => {
        const items = timelineItems(
            [
                event("submitted", "2026-03-03T12:00:00Z"),
                event("review", "2026-03-05T12:00:00Z"),
            ],
            "2026-03-02T12:00:00Z",
        );
        expect(items.map((item) => item.title)).toEqual([
            "review",
            "submitted",
            "Application Started",
        ]);
    });

    it("drops the local start when it is newer than an update", () => {
        const items = timelineItems(
            [event("submitted", "2026-03-03T12:00:00Z")],
            "2026-03-04T12:00:00Z",
        );
        expect(items.map((item) => item.title)).toEqual(["submitted"]);
    });

    it("keeps the start when only older updates to everyone exist", () => {
        const items = timelineItems(
            [event("status_update", "2026-03-01T12:00:00Z", true)],
            "2026-03-02T12:00:00Z",
        );
        expect(items.map((item) => item.title)).toEqual([
            "Application Started",
            "status_update",
        ]);
    });

    it("skips undated events and a bad start time", () => {
        expect(
            timelineItems([event("review", "not a date")], "also not a date"),
        ).toEqual([]);
        expect(timelineItems([], null)).toEqual([]);
    });
});

describe("reviewInProgress", () => {
    const submitted = event("submitted", "2026-03-03T12:00:00Z");

    it("needs a submitted form and a closed application", () => {
        expect(reviewInProgress(true, [submitted])).toBe(true);
        expect(reviewInProgress(false, [submitted])).toBe(false);
        expect(reviewInProgress(true, [])).toBe(false);
    });

    it("doesn't count a submitted update sent to everyone", () => {
        expect(
            reviewInProgress(true, [
                event("submitted", "2026-03-03T12:00:00Z", true),
            ]),
        ).toBe(false);
    });

    it("hides once organizers post a review update", () => {
        expect(
            reviewInProgress(true, [
                submitted,
                event("review", "2026-03-04T12:00:00Z", true),
            ]),
        ).toBe(false);
    });
});
