import { longDate } from "../lib/local";
import { statusLabel } from "./helpers";

export type ActivityEntry = {
    id: number;
    application_id?: number | null;
    actor_id: number | null;
    action: string;
    details: Record<string, unknown> | null;
    created_at: string;
    users?: { first_name: string; last_name: string } | null;
};
const FIELD_LABELS: Record<string, string> = {
    slug: "URL slug",
    title: "title",
    organizer: "organizer",
    form_url: "form link",
    form_id_param: "ID question",
    anonymity: "anonymity",
    summary: "summary",
    description_md: "description",
    acceptance_md: "acceptance message",
    rejection_md: "rejection message",
};
const KIND_LABELS: Record<string, string> = {
    submitted: "Application Submitted",
    additional_info: "Additional Information Submitted",
    review: "Review in Progress",
    action_needed: "Action Needed",
    status_update: "Update",
};
const sentence = (action: string) => {
    const text = action.replace(/[_.]+/g, " ").trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
};
const list = (items: string[]) =>
    items.length <= 1
        ? (items[0] ?? "")
        : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
const count = (value: unknown, one: string, many = `${one}s`) => {
    const n = Number(value ?? 0);
    return `${n} ${n === 1 ? one : many}`;
};
const shown = (value: unknown) =>
    value === null || value === undefined || value === ""
        ? "(empty)"
        : String(value);
const when = (value: unknown) =>
    typeof value === "string" && value ? longDate(value) : "none";
const rawDetails = (details: Record<string, unknown>) =>
    Object.entries(details)
        .map(
            ([key, value]) =>
                `${key.replace(/_/g, " ")}: ${
                    typeof value === "string" ? value : JSON.stringify(value)
                }`,
        )
        .join(" · ");

// user ids in the details that a name should replace
export const mentionedUsers = (entries: ActivityEntry[]) => [
    ...new Set(
        entries.flatMap((entry) =>
            ["user_id", "from_user_id", "to_user_id"]
                .map((key) => Number(entry.details?.[key]))
                .filter((id) => Number.isSafeInteger(id) && id > 0),
        ),
    ),
];

// a headline and optional detail lines for one log entry
export function describe(
    entry: ActivityEntry,
    names: Map<number, string> = new Map(),
): { title: string; lines: string[] } {
    const d = entry.details ?? {};
    const person = (key: string) => {
        const id = Number(d[key]);
        return names.get(id) ?? (id ? `user ${id}` : "someone");
    };
    switch (entry.action) {
        case "created":
            return { title: `Created “${shown(d.title)}”`, lines: [] };
        case "deleted":
            return { title: `Deleted “${shown(d.title)}”`, lines: [] };
        case "status_changed":
            return {
                title: `Status changed from ${statusLabel(String(d.from))} to ${statusLabel(String(d.to))}`,
                lines: [],
            };
        case "results_released":
            return { title: "Results released", lines: [] };
        case "dates_changed":
            return {
                title: "Dates changed",
                lines: [
                    `Opens: ${when(d.previous_opens_at)} → ${when(d.opens_at)}`,
                    `Deadline: ${when(d.previous_deadline)} → ${when(d.deadline)}`,
                ],
            };
        case "details_changed": {
            const fields = Array.isArray(d.fields)
                ? d.fields.map(String)
                : Object.keys((d.changes as object) ?? {});
            const changes = (d.changes ?? {}) as Record<
                string,
                { from?: unknown; to?: unknown }
            >;
            return {
                title: `Changed the ${list(fields.map((field) => FIELD_LABELS[field] ?? field))}`,
                lines: Object.entries(changes).map(
                    ([field, change]) =>
                        `${FIELD_LABELS[field] ?? field}: ${shown(change?.from)} → ${shown(change?.to)}`,
                ),
            };
        }
        case "events_posted":
        case "events_deleted": {
            const kind = KIND_LABELS[String(d.kind)] ?? String(d.kind);
            const verb =
                entry.action === "events_posted" ? "Posted" : "Deleted";
            return {
                title: d.broadcast
                    ? `${verb} a broadcast “${kind}”`
                    : `${verb} ${count(d.count, "“" + kind + "” entry", "“" + kind + "” entries")}`,
                lines: [],
            };
        }
        case "results_saved":
            return {
                title: `Results saved: ${Number(d.accepted ?? 0)} accepted, ${Number(d.rejected ?? 0)} rejected`,
                lines: [],
            };
        case "results_added_after_release":
            return {
                title: `Decisions added after release: ${Number(d.accepted ?? 0)} accepted, ${Number(d.rejected ?? 0)} rejected`,
                lines: [],
            };
        case "viewer_emails_read":
            return {
                title:
                    d.count === undefined
                        ? "Viewer emails read"
                        : `Viewer emails read (${count(d.count, "viewer")})`,
                lines: [],
            };
        case "viewer_emails_sent":
            return {
                title: `${d.dry_run ? "Dry run: would have emailed" : "Emailed"} ${count(d.recipients, "viewer")}`,
                lines: d.subject ? [`Subject: ${String(d.subject)}`] : [],
            };
        case "reviewer_added":
            return {
                title: `Added ${person("user_id")} as a reviewer`,
                lines: [],
            };
        case "reviewer_removed":
            return {
                title: `Removed ${person("user_id")} as a reviewer`,
                lines: [],
            };
        case "ownership_transferred":
            return {
                title: `Ownership moved from ${person("from_user_id")} to ${person("to_user_id")}`,
                lines: [],
            };
        case "reveal_attempts_reset":
            return {
                title: `Reset result attempts for ${person("user_id")}`,
                lines: [],
            };
        case "permission_granted":
            return {
                title: `Gave ${person("user_id")} the Applications permission`,
                lines: [],
            };
        case "permission_revoked":
            return {
                title: `Removed the Applications permission from ${person("user_id")}`,
                lines: [],
            };
        default: {
            const extra = rawDetails(d);
            return {
                title: sentence(entry.action),
                lines: extra ? [extra] : [],
            };
        }
    }
}
