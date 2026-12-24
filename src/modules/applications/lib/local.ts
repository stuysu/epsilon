// keys are per account so people sharing a browser don't see each other's
const startedKey = (userId: number, publicId: string) =>
    `epsilon.apply.started.${userId}.${publicId}`;
const checkedKey = (userId: number, publicId: string) =>
    `epsilon.apply.checked.${userId}.${publicId}`;
const resultKey = (userId: number, publicId: string) =>
    `epsilon.apply.result.${userId}.${publicId}`;
// kept in sessionStorage: per tab, and gone when the tab closes
export const SECRET_KEY = "epsilon.apply.secret";

export function isDismissed(userId: number, publicId: string) {
    try {
        return (
            localStorage.getItem(startedKey(userId, publicId)) === "dismissed"
        );
    } catch {
        return false;
    }
}
export function getStarted(userId: number, publicId: string): string | null {
    try {
        const value = localStorage.getItem(startedKey(userId, publicId));
        return value && Number.isFinite(Date.parse(value)) ? value : null;
    } catch {
        return null;
    }
}
export function markStarted(userId: number, publicId: string): boolean {
    try {
        if (!getStarted(userId, publicId))
            localStorage.setItem(
                startedKey(userId, publicId),
                new Date().toISOString(),
            );
        window.dispatchEvent(new Event("epsilon:application-started"));
        return true;
    } catch {
        return false;
    }
}
// "Remove from Your Applications": only this device's list changes.
// Returns an undo.
export function forgetStarted(userId: number, publicId: string): () => void {
    const started = getStarted(userId, publicId);
    const checked = hasCheckedStatus(userId, publicId);
    try {
        localStorage.setItem(startedKey(userId, publicId), "dismissed");
        localStorage.removeItem(checkedKey(userId, publicId));
    } catch {
        /* nothing stored */
    }
    window.dispatchEvent(new Event("epsilon:application-started"));
    return () => {
        try {
            if (started)
                localStorage.setItem(startedKey(userId, publicId), started);
            else localStorage.removeItem(startedKey(userId, publicId));
        } catch {
            /* nothing stored */
        }
        if (checked) markCheckedStatus(userId, publicId);
        window.dispatchEvent(new Event("epsilon:application-started"));
    };
}
// set once the student chooses to check a status, so later visits can refresh it
export function hasCheckedStatus(userId: number, publicId: string): boolean {
    try {
        return localStorage.getItem(checkedKey(userId, publicId)) === "1";
    } catch {
        return false;
    }
}
export function markCheckedStatus(userId: number, publicId: string) {
    try {
        localStorage.setItem(checkedKey(userId, publicId), "1");
    } catch {
        /* the next visit asks again */
    }
}
export function getRememberedResult(
    userId: number,
    publicId: string,
): "accepted" | "rejected" | null {
    try {
        const value = sessionStorage.getItem(resultKey(userId, publicId));
        return value === "accepted" || value === "rejected" ? value : null;
    } catch {
        return null;
    }
}
export function rememberResult(
    userId: number,
    publicId: string,
    decision: "accepted" | "rejected",
) {
    try {
        sessionStorage.setItem(resultKey(userId, publicId), decision);
    } catch {
        /* shown until the page reloads */
    }
}
export function readStoredSecret(): string | null {
    try {
        const legacy = localStorage.getItem(SECRET_KEY);
        if (legacy !== null) {
            // older builds kept it in localStorage; move it to this tab only
            localStorage.removeItem(SECRET_KEY);
            if (!sessionStorage.getItem(SECRET_KEY))
                sessionStorage.setItem(SECRET_KEY, legacy);
        }
    } catch {
        /* storage blocked */
    }
    try {
        return sessionStorage.getItem(SECRET_KEY);
    } catch {
        return null;
    }
}
// the Drive file the remembered results were viewed with
const RESULTS_FILE_KEY = "epsilon.apply.resultsFile";
export function storeSecret(value: string) {
    try {
        sessionStorage.setItem(SECRET_KEY, value);
        // another secret means other IDs, so its results don't apply
        const fileId = String(
            (JSON.parse(value) as { fileId?: string }).fileId ?? "",
        );
        if (sessionStorage.getItem(RESULTS_FILE_KEY) !== fileId) {
            for (const key of Object.keys(sessionStorage))
                if (key.startsWith("epsilon.apply.result."))
                    sessionStorage.removeItem(key);
            sessionStorage.setItem(RESULTS_FILE_KEY, fileId);
        }
    } catch {
        /* kept in memory for this page */
    }
}
// the secret derives every Anonymity ID, so it never outlives the session's account
export function clearSecret() {
    for (const name of ["localStorage", "sessionStorage"] as const) {
        try {
            const storage = window[name];
            storage.removeItem(SECRET_KEY);
            storage.removeItem("epsilon.anonymitySecret");
            storage.removeItem("epsilon.anonymityUserId");
        } catch {
            /* nothing stored */
        }
    }
}
// UserProvider calls this on SIGNED_OUT; started times and checks go too,
// so the next person on a shared computer sees none of them
export function clearAnonymitySecret() {
    clearSecret();
    for (const name of ["localStorage", "sessionStorage"] as const) {
        try {
            const storage = window[name];
            // removing while walking storage.key(i) skips keys in Chrome
            for (const key of Object.keys(storage))
                if (key.startsWith("epsilon.apply.")) storage.removeItem(key);
        } catch {
            /* nothing stored */
        }
    }
}
// ?apply=1 reopens the Apply dialog on a position page
export function safeNext(value: string | null): string {
    return value &&
        /^\/apply(?:\/[a-z0-9-]+(?:\/status|\?apply=1)?)?$/.test(value) &&
        !/^\/apply\/setup(?:\?|$)/.test(value)
        ? value
        : "/apply";
}
export function isOpen(application: {
    status: string;
    opens_at: string | null;
    deadline: string | null;
}): boolean {
    const now = Date.now();
    return (
        application.status === "open" &&
        (!application.opens_at || Date.parse(application.opens_at) <= now) &&
        (!application.deadline || Date.parse(application.deadline) > now)
    );
}
export function opensLater(application: {
    status: string;
    opens_at: string | null;
}): boolean {
    return (
        application.status === "open" &&
        Boolean(application.opens_at) &&
        Date.parse(application.opens_at as string) > Date.now()
    );
}
// "Closes in 5 hours" inside the last day of an open application
export function closesSoon(application: {
    status: string;
    opens_at: string | null;
    deadline: string | null;
}): string | null {
    if (!isOpen(application) || !application.deadline) return null;
    const left = Date.parse(application.deadline) - Date.now();
    if (left >= 86_400_000) return null;
    const hours = Math.floor(left / 3_600_000);
    if (hours >= 1) return `Closes in ${hours} hour${hours === 1 ? "" : "s"}`;
    const minutes = Math.max(1, Math.ceil(left / 60_000));
    return `Closes in ${minutes} minute${minutes === 1 ? "" : "s"}`;
}
// closed while the deadline was still ahead
export function closedEarly(application: {
    status: string;
    opens_at: string | null;
    deadline: string | null;
}): boolean {
    return (
        !isOpen(application) &&
        !opensLater(application) &&
        Boolean(application.deadline) &&
        Date.parse(application.deadline as string) > Date.now()
    );
}
// stays true after archiving, since the release time can't be cleared
export const resultsReleased = (application: {
    results_released_at: string | null;
}) => Boolean(application.results_released_at);
// every time is shown in school time, whatever the device's zone
const ET = "America/New_York";
export const shortDate = (value: string) =>
    new Intl.DateTimeFormat("en-US", {
        month: "numeric",
        day: "numeric",
        timeZone: ET,
    }).format(new Date(value));
export const dayDate = (value: string) =>
    new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeZone: ET,
    }).format(new Date(value));
export const longDate = (value: string) =>
    `${new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: ET,
    }).format(new Date(value))} ET`;
export const timeOnly = (value: string | Date) =>
    `${new Intl.DateTimeFormat("en-US", {
        timeStyle: "short",
        timeZone: ET,
    }).format(new Date(value))} ET`;

// the same deadline wording everywhere: "Closes …" while open, then "Deadline …"
export const deadlineText = (deadline: string, open: boolean) =>
    `${open ? "Closes" : "Deadline"} ${longDate(deadline)}`;
