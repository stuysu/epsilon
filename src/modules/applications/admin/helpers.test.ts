import { describe, expect, it } from "vitest";
import { nextStep } from "./helpers";

const now = Date.parse("2026-11-26T12:00:00Z");
const base = {
    form_url: "https://docs.google.com/forms/d/x/viewform",
    opens_at: null,
    deadline: null,
    submitted: 0,
    decided: 0,
};

describe("nextStep", () => {
    it("points drafts at the form link", () => {
        expect(
            nextStep({ ...base, status: "draft", form_url: null }, now),
        ).toBe("Add a form link");
    });

    it("warns when an open application closes soon with no results", () => {
        expect(
            nextStep(
                {
                    ...base,
                    status: "open",
                    deadline: "2026-11-28T12:00:00Z",
                    submitted: 4,
                },
                now,
            ),
        ).toBe("Closes in 2 days; results not entered yet");
    });

    it("walks a closed application to release", () => {
        const closed = { ...base, status: "closed" };
        expect(nextStep(closed, now)).toBe("Import submissions");
        expect(nextStep({ ...closed, submitted: 3 }, now)).toBe(
            "Enter decisions",
        );
        expect(nextStep({ ...closed, submitted: 3, decided: 2 }, now)).toBe(
            "Finish entering decisions",
        );
        expect(nextStep({ ...closed, submitted: 3, decided: 3 }, now)).toBe(
            "Release results",
        );
        expect(nextStep({ ...closed, status: "archived" }, now)).toBe("");
    });
});
