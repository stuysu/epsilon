export const slugify = (title: string) =>
    title
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 64)
        .replace(/-$/, "");
export const statusLabel = (status: string) =>
    ({
        draft: "Draft",
        open: "Open",
        closed: "Closed",
        results_released: "Results released",
        archived: "Archived",
    })[status] ?? status;
export type StepInput = {
    status: string;
    form_url: string | null;
    opens_at: string | null;
    deadline: string | null;
    submitted: number;
    decided: number;
};
const DAY = 24 * 60 * 60 * 1000;
const inDays = (iso: string, now: number) => {
    const days = Math.ceil((new Date(iso).getTime() - now) / DAY);
    return days <= 0 ? "today" : days === 1 ? "in 1 day" : `in ${days} days`;
};
// a short hint for what the application needs next, or "" when nothing does
export function nextStep(app: StepInput, now = Date.now()): string {
    switch (app.status) {
        case "draft":
            return app.form_url ? "Open when ready" : "Add a form link";
        case "open": {
            if (app.opens_at && new Date(app.opens_at).getTime() > now)
                return `Opens ${inDays(app.opens_at, now)}`;
            if (app.deadline) {
                const left = new Date(app.deadline).getTime() - now;
                if (left <= 3 * DAY && app.decided === 0)
                    return `Closes ${inDays(app.deadline, now)}; results not entered yet`;
            }
            if (app.submitted === 0) return "Import submissions";
            return app.deadline
                ? `Closes ${inDays(app.deadline, now)}`
                : "Set a deadline";
        }
        case "closed":
            if (app.submitted === 0) return "Import submissions";
            if (app.decided === 0) return "Enter decisions";
            if (app.decided < app.submitted) return "Finish entering decisions";
            return "Release results";
        default:
            return "";
    }
}
