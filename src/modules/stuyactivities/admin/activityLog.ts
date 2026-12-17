import { permissionLabel } from "./permissions";

export type AdminActionRow = {
    id: number;
    action: string;
    target_type: string | null;
    target_id: number | null;
    details: Record<string, unknown> | null;
    old_content: string | null;
    created_at: string;
    users: { first_name: string | null; last_name: string | null } | null;
};

export type Category = {
    key: string;
    // clubs entries show in the Clubs admin log, the rest in the site log
    area: "clubs" | "site";
    label: string;
    icon: string;
    color: string;
    actions: string[];
};

export const CATEGORIES: Category[] = [
    {
        key: "charters",
        area: "clubs",
        label: "Charters",
        icon: "bx-file",
        color: "text-blue",
        actions: [
            "approve_charter",
            "reject_charter",
            "approve_charter_edit",
            "reject_charter_edit",
            "delete_charter",
        ],
    },
    {
        key: "strikes",
        area: "clubs",
        label: "Strikes",
        icon: "bx-error",
        color: "text-red",
        actions: ["issue_strike", "delete_strike"],
    },
    {
        key: "rooms",
        area: "clubs",
        label: "Modified Rooms",
        icon: "bx-door-open",
        color: "text-yellow",
        actions: [
            "create_room",
            "update_room",
            "delete_room",
            "grant_room",
            "remove_room_grant",
        ],
    },
    {
        key: "bookings",
        area: "clubs",
        label: "Bookings & Blocks",
        icon: "bx-calendar-x",
        color: "text-orange-400",
        actions: ["force_reserve", "block_rooms", "unblock_room"],
    },
    {
        key: "users",
        area: "site",
        label: "Users",
        icon: "bx-user-plus",
        color: "text-green",
        actions: ["add_user", "add_users"],
    },
    {
        key: "permissions",
        area: "site",
        label: "Permissions",
        icon: "bx-key",
        color: "text-teal-400",
        actions: ["grant_permission", "remove_permission"],
    },
    {
        key: "announcements",
        area: "clubs",
        label: "Announcements",
        icon: "bx-broadcast",
        color: "text-purple-500",
        actions: [
            "post_announcement",
            "edit_announcement",
            "delete_announcement",
            "pin_announcement",
            "unpin_announcement",
        ],
    },
    {
        key: "valentines",
        area: "site",
        label: "Valentines",
        icon: "bx-heart",
        color: "text-pink-500",
        actions: ["approve_valentine", "reject_valentine"],
    },
];

const OTHER: Category = {
    key: "other",
    area: "site",
    label: "Other",
    icon: "bx-history",
    color: "text-typography-2",
    actions: [],
};

// the same list as is_club_action in the database
export const CLUB_ACTIONS = CATEGORIES.filter(
    (c) => c.area === "clubs",
).flatMap((c) => c.actions);

export const categoryOf = (action: string) =>
    CATEGORIES.find((c) => c.actions.includes(action)) ?? OTHER;

export const actorName = (row: Pick<AdminActionRow, "users">) => {
    const name = [row.users?.first_name, row.users?.last_name]
        .filter(Boolean)
        .join(" ");
    return name || "A former admin";
};

/* pieces of one sentence; `strong` marks what was acted on */
/* `target` marks the club or room the entry points at, so it can link there */
export type Piece = { text: string; strong?: boolean; target?: boolean };

export type Summary = {
    pieces: Piece[];
    /* a reason or title, shown quoted under the sentence */
    quote?: string;
    tags: string[];
};

const text = (value: unknown) =>
    typeof value === "string" || typeof value === "number" ? String(value) : "";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* "2026-12-09" -> "Dec 9" */
export const shortDate = (value: unknown) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text(value));
    if (!m) return text(value);
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
    });
};

const list = (items: string[]) =>
    items.length <= 2
        ? items.join(" and ")
        : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

const ANNOUNCEMENT_VERBS: Record<string, string> = {
    post_announcement: "posted",
    edit_announcement: "edited",
    delete_announcement: "deleted",
    pin_announcement: "pinned",
    unpin_announcement: "unpinned",
};

export const summarize = ({ action, details }: AdminActionRow): Summary => {
    const d = details ?? {};
    const org = text(d.organization) || "a club";
    const room = text(d.room) || "a room";
    const rooms = Array.isArray(d.rooms) ? d.rooms.map(text) : [];
    const reason = text(d.reason) || undefined;
    const tags: string[] = [];
    if (typeof d.cancelled === "number" && d.cancelled > 0) {
        tags.push(`${plural(d.cancelled, "meeting")} cancelled`);
    }
    const s = (...pieces: (string | Piece)[]): Piece[] =>
        pieces.map((p) => (typeof p === "string" ? { text: p } : p));
    const b = (value: string): Piece => ({ text: value, strong: true });
    const t = (value: string): Piece => ({ ...b(value), target: true });

    switch (action) {
        case "approve_charter":
            return { pieces: s("approved ", t(org)), tags };
        case "reject_charter":
            return { pieces: s("rejected ", t(org)), quote: reason, tags };
        case "approve_charter_edit":
        case "reject_charter_edit": {
            const fields = Array.isArray(d.fields)
                ? d.fields.map((f) => text(f).replace(/_/g, " "))
                : [];
            if (fields.length) tags.push(list(fields));
            const verb =
                action === "approve_charter_edit" ? "approved" : "rejected";
            return { pieces: s(`${verb} changes to `, t(org)), tags };
        }
        case "delete_charter": {
            const state = text(d.state);
            if (state) tags.push(state.toLowerCase());
            return {
                pieces: s("deleted the charter of ", b(text(d.name) || org)),
                tags,
            };
        }
        case "issue_strike":
            return {
                pieces: s("gave ", t(org), " a strike"),
                quote: reason,
                tags,
            };
        case "delete_strike":
            return {
                pieces: s("removed a strike from ", t(org)),
                quote: reason,
                tags,
            };
        case "force_reserve":
            return {
                pieces: s("force reserved ", t(room), " for ", b(org)),
                quote: text(d.title) || undefined,
                tags,
            };
        case "block_rooms":
            return {
                pieces: s(
                    "blocked ",
                    rooms.length > 1 ? b(list(rooms)) : t(rooms[0] ?? room),
                    ` on ${shortDate(d.date)}`,
                ),
                quote: reason,
                tags,
            };
        case "unblock_room":
            return {
                pieces: s("unblocked ", t(room), ` on ${shortDate(d.date)}`),
                tags,
            };
        case "create_room":
            return { pieces: s("added room ", t(room)), tags };
        case "update_room":
            return { pieces: s("edited room ", t(room)), tags };
        case "delete_room":
            return { pieces: s("deleted room ", b(room)), tags };
        case "grant_room":
            return { pieces: s("gave ", b(org), " access to ", t(room)), tags };
        case "remove_room_grant":
            return {
                pieces: s("took back ", t(room), " from ", b(org)),
                tags,
            };
        case "add_user":
            if (d.is_faculty === true) tags.push("faculty");
            return { pieces: s("added ", b(text(d.name) || "a user")), tags };
        case "add_users":
            return {
                pieces: s("added ", b(plural(Number(d.count) || 0, "user"))),
                tags,
            };
        case "grant_permission":
            return {
                pieces: s(
                    "gave ",
                    b(text(d.name) || "someone"),
                    ` the ${permissionLabel(text(d.permission))} permission`,
                ),
                tags,
            };
        case "remove_permission":
            return {
                pieces: s(
                    "removed the ",
                    `${permissionLabel(text(d.permission))} permission from `,
                    b(text(d.name) || "someone"),
                ),
                tags,
            };
        case "post_announcement":
        case "edit_announcement":
        case "delete_announcement":
        case "pin_announcement":
        case "unpin_announcement":
            return {
                pieces: s(`${ANNOUNCEMENT_VERBS[action]} an announcement`),
                quote: text(d.title) || undefined,
                tags,
            };
        case "approve_valentine":
            return { pieces: s("approved a valentine"), tags };
        case "reject_valentine":
            return { pieces: s("removed a valentine"), tags };
        default:
            return { pieces: s(action.replace(/_/g, " ")), tags };
    }
};
