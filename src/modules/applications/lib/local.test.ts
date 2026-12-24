import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    clearAnonymitySecret,
    closedEarly,
    closesSoon,
    forgetStarted,
    getRememberedResult,
    getStarted,
    hasCheckedStatus,
    isOpen,
    markCheckedStatus,
    isDismissed,
    markStarted,
    opensLater,
    readStoredSecret,
    rememberResult,
    resultsReleased,
    safeNext,
    SECRET_KEY,
    shortDate,
    storeSecret,
} from "./local";

// data lives in own properties, so Object.keys lists stored keys like a browser
class MemoryStorage {
    [key: string]: unknown;
    getItem(key: string) {
        return Object.hasOwn(this, key) ? (this[key] as string) : null;
    }
    setItem(key: string, value: string) {
        this[key] = String(value);
    }
    removeItem(key: string) {
        delete this[key];
    }
}

const NOW = Date.parse("2026-03-10T12:00:00Z");
let local: MemoryStorage;
let session: MemoryStorage;
beforeEach(() => {
    local = new MemoryStorage();
    session = new MemoryStorage();
    vi.stubGlobal("localStorage", local);
    vi.stubGlobal("sessionStorage", session);
    vi.stubGlobal("window", {
        localStorage: local,
        sessionStorage: session,
        dispatchEvent: vi.fn(),
    });
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("started stamps", () => {
    it("are kept per account and only set once", () => {
        expect(markStarted(1, "app")).toBe(true);
        const first = getStarted(1, "app");
        expect(first).toBe(new Date(NOW).toISOString());
        vi.setSystemTime(NOW + 60_000);
        markStarted(1, "app");
        expect(getStarted(1, "app")).toBe(first);
        expect(getStarted(2, "app")).toBeNull();
    });

    it("ignore a value that isn't a date", () => {
        local.setItem("epsilon.apply.started.1.app", "nope");
        expect(getStarted(1, "app")).toBeNull();
    });

    it("are removed with the checked flag", () => {
        markStarted(1, "app");
        markCheckedStatus(1, "app");
        expect(hasCheckedStatus(1, "app")).toBe(true);
        forgetStarted(1, "app");
        expect(getStarted(1, "app")).toBeNull();
        expect(hasCheckedStatus(1, "app")).toBe(false);
    });

    it("come back with undo", () => {
        markStarted(1, "app");
        markCheckedStatus(1, "app");
        const first = getStarted(1, "app");
        const undo = forgetStarted(1, "app");
        expect(isDismissed(1, "app")).toBe(true);
        undo();
        expect(isDismissed(1, "app")).toBe(false);
        expect(getStarted(1, "app")).toBe(first);
        expect(hasCheckedStatus(1, "app")).toBe(true);
    });
});

describe("remembered results", () => {
    it("only keep accepted or rejected", () => {
        rememberResult(1, "app", "rejected");
        expect(getRememberedResult(1, "app")).toBe("rejected");
        session.setItem("epsilon.apply.result.1.other", "unknown");
        expect(getRememberedResult(1, "other")).toBeNull();
    });

    it("go when a different secret is connected", () => {
        storeSecret(JSON.stringify({ fileId: "a", secret: "x" }));
        rememberResult(1, "app", "accepted");
        storeSecret(JSON.stringify({ fileId: "a", secret: "x" }));
        expect(getRememberedResult(1, "app")).toBe("accepted");
        storeSecret(JSON.stringify({ fileId: "b", secret: "y" }));
        expect(getRememberedResult(1, "app")).toBeNull();
    });
});

describe("secrets", () => {
    it("move from localStorage to this tab", () => {
        local.setItem(SECRET_KEY, "old");
        expect(readStoredSecret()).toBe("old");
        expect(local.getItem(SECRET_KEY)).toBeNull();
        storeSecret("new");
        expect(readStoredSecret()).toBe("new");
    });

    it("go on sign-out with every apply key, but nothing else", () => {
        storeSecret("secret");
        markStarted(1, "app");
        local.setItem("epsilon.theme", "dark");
        clearAnonymitySecret();
        expect(readStoredSecret()).toBeNull();
        expect(getStarted(1, "app")).toBeNull();
        expect(local.getItem("epsilon.theme")).toBe("dark");
    });
});

describe("safeNext", () => {
    it("allows Apply pages and the apply flag", () => {
        for (const next of [
            "/apply",
            "/apply/spring-committee",
            "/apply/spring-committee/status",
            "/apply/spring-committee?apply=1",
        ])
            expect(safeNext(next)).toBe(next);
    });

    it("falls back to /apply for anything else", () => {
        for (const next of [
            null,
            "https://example.com",
            "//example.com",
            "/apply/setup",
            "/apply/setup?apply=1",
            "/apply/x/status?apply=1",
            "/apply/x?apply=2",
            "/settings",
        ])
            expect(safeNext(next)).toBe("/apply");
    });
});

describe("open, closed and released", () => {
    const app = {
        status: "open",
        opens_at: "2026-03-01T12:00:00Z",
        deadline: "2026-03-20T12:00:00Z",
    };

    it("follow the status and times", () => {
        expect(isOpen(app)).toBe(true);
        expect(isOpen({ ...app, status: "closed" })).toBe(false);
        expect(isOpen({ ...app, deadline: "2026-03-09T12:00:00Z" })).toBe(
            false,
        );
        const later = { ...app, opens_at: "2026-03-11T12:00:00Z" };
        expect(isOpen(later)).toBe(false);
        expect(opensLater(later)).toBe(true);
    });

    it("count down in the last day", () => {
        expect(closesSoon(app)).toBeNull();
        expect(closesSoon({ ...app, deadline: "2026-03-10T17:30:00Z" })).toBe(
            "Closes in 5 hours",
        );
        expect(closesSoon({ ...app, deadline: "2026-03-10T12:00:30Z" })).toBe(
            "Closes in 1 minute",
        );
    });

    it("notice an early close", () => {
        expect(closedEarly(app)).toBe(false);
        expect(closedEarly({ ...app, status: "closed" })).toBe(true);
        expect(
            closedEarly({
                ...app,
                status: "closed",
                deadline: "2026-03-09T12:00:00Z",
            }),
        ).toBe(false);
    });

    it("treat any release time as released", () => {
        expect(resultsReleased({ results_released_at: null })).toBe(false);
        expect(
            resultsReleased({ results_released_at: "2026-03-08T12:00:00Z" }),
        ).toBe(true);
    });

    it("show dates in school time", () => {
        expect(shortDate("2026-01-01T03:00:00Z")).toBe("12/31");
    });
});
