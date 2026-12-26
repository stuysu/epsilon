// kept apart from the admin pages so the nav bar can check access without loading them

export type SitePermission =
    | "ADMIN"
    | "CLUBS"
    | "OPPORTUNITIES"
    | "VALENTINES"
    | "APPLICATIONS"
    | "ELECTIONS";

export type Link = {
    to: string;
    // clubs pages live under /stuyactivities/admin, the rest under /admin
    area: "clubs" | "site";
    label: string;
    icon: string;
    permission: SitePermission;
};

export const VALENTINES = false;

export const ALL_LINKS: Link[] = [
    {
        to: "/stuyactivities/admin/approve-pending",
        area: "clubs",
        label: "Pending Clubs",
        icon: "bx-carousel",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/approve-edit",
        area: "clubs",
        label: "Approve Edits",
        icon: "bx-edit",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/strikes",
        area: "clubs",
        label: "Strikes",
        icon: "bx-error",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/send-message",
        area: "clubs",
        label: "Send Message",
        icon: "bx-message-dots",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/announcements",
        area: "clubs",
        label: "Announcements",
        icon: "bxs-megaphone",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/rooms",
        area: "clubs",
        label: "Rooms",
        icon: "bx-door-open",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/reserve",
        area: "clubs",
        label: "Reserve",
        icon: "bx-calendar-check",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/block-rooms",
        area: "clubs",
        label: "Block Rooms",
        icon: "bx-calendar-x",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/analytics",
        area: "clubs",
        label: "Analytics",
        icon: "bx-bar-chart-alt-2",
        permission: "CLUBS",
    },
    {
        to: "/stuyactivities/admin/activity-log",
        area: "clubs",
        label: "Activity Log",
        icon: "bx-history",
        permission: "CLUBS",
    },
    {
        to: "/admin/permissions",
        area: "site",
        label: "Permissions",
        icon: "bx-key",
        permission: "ADMIN",
    },
    {
        to: "/admin/add-user",
        area: "site",
        label: "Add User",
        icon: "bx-user-plus",
        permission: "ADMIN",
    },
    {
        to: "/admin/activity-log",
        area: "site",
        label: "Activity Log",
        icon: "bx-history",
        permission: "ADMIN",
    },
    ...(VALENTINES
        ? ([
              {
                  to: "/admin/valentines",
                  area: "site",
                  label: "Valentines",
                  icon: "bx-heart",
                  permission: "VALENTINES",
              },
              {
                  to: "/admin/approved-valentines",
                  area: "site",
                  label: "Approved Valentines",
                  icon: "bx-book-heart",
                  permission: "VALENTINES",
              },
          ] satisfies Link[])
        : []),
];

// ADMIN opens every page; other permissions open only their own
export const canOpen = (
    user: Pick<UserContextType, "permissions">,
    permission: SitePermission,
) =>
    user.permissions.includes("ADMIN") || user.permissions.includes(permission);

export const getLinks = (
    user: Pick<UserContextType, "permissions">,
    area: Link["area"],
) =>
    ALL_LINKS.filter(
        (link) => link.area === area && canOpen(user, link.permission),
    );
