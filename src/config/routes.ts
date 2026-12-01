export const STUY_ACTIVITIES_PATHS = [
    "/stuyactivities",
    "/charter",
    "/create",
    "/invites",
    "/archives",
    "/rules",
    "/activities-support",
    "/admin",
    "/admin/approve-edit",
    "/admin/approve-pending",
    "/admin/strikes",
    "/admin/send-message",
    "/admin/add-user",
    "/admin/announcements",
    "/admin/rooms",
    "/admin/reserve",
] as const;

export const isStuyActivitiesPath = (pathname: string) =>
    STUY_ACTIVITIES_PATHS.some(
        (p) => pathname === p || pathname.startsWith(`${p}/`),
    );

export const isOpportunitiesPath = (pathname: string) =>
    pathname === "/opportunities" || pathname.startsWith("/opportunities/");

export const OPPORTUNITY_SUBMISSION_URL = "https://forms.gle/FnXCKhnEmKHepwqU7";

export const topNavItems = [
    { label: "Home", path: "/", icon: "bx bx-home-alt", external: false },
    {
        label: "Clubs",
        path: "/stuyactivities",
        icon: "bx bx-group",
        external: false,
    },
    {
        label: "Calendar",
        path: "/meetings",
        icon: "bx bx-calendar",
        external: false,
    },
    {
        label: "Opportunities",
        path: "/opportunities",
        icon: "bx bx-glasses",
        external: false,
    },
    {
        label: "Arista",
        path: "/arista-landing",
        icon: "bx bxs-hot",
        external: false,
    },
    {
        label: "Vote",
        path: "/vote",
        icon: "bx bx-note",
        external: false,
    },
    {
        label: "SU Apply",
        path: "/apply",
        icon: "bx bx-check-double",
        external: false,
    },
    { label: "About", path: "/about", icon: "bx bx-file", external: false },
] as const;

export const APPLY_PATHS = ["/apply"] as const;
export const isApplyPath = (pathname: string) =>
    APPLY_PATHS.some(
        (path) => pathname === path || pathname.startsWith(path + "/"),
    );
