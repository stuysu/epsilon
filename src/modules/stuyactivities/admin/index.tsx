import { Navigate, Route, Routes, useLocation } from "react-router-dom";

import React, { useContext, useEffect } from "react";
import { invalidate } from "../../../lib/queryCache";

import UserContext from "../../../contexts/UserContext";

import AdminNav from "./components/AdminNav";
import AdminRedirect from "./AdminRedirect";
import ApprovePending from "./pages/ApprovePending";
import ApproveEdit from "./pages/ApproveEdit";
import Strikes from "./pages/Strikes";
import SendMessage from "./pages/SendMessage";
import Announcements from "./pages/Announcements";
import Rooms from "./pages/Rooms";
import Reserve from "./pages/Reserve";
import RoomBlocks from "./pages/RoomBlocks";
import Valentines from "./pages/Valentines";
import ApprovedValentines from "./pages/ApprovedValentines";
import ContentUnavailable from "../../../components/ui/content/ContentUnavailable";
import AddUser from "./pages/AddUser";
import Analytics from "./pages/Analytics";
import { ClubActivityLog, SiteActivityLog } from "./pages/ActivityLog";
import Permissions from "./pages/Permissions";
import { ALL_LINKS, canOpen, getLinks, Link } from "./links";
import usePageMeta from "../../../utils/usePageMeta";

const PAGES: Record<string, React.ComponentType> = {
    "/stuyactivities/admin/approve-pending": ApprovePending,
    "/stuyactivities/admin/approve-edit": ApproveEdit,
    "/stuyactivities/admin/strikes": Strikes,
    "/stuyactivities/admin/send-message": SendMessage,
    "/stuyactivities/admin/announcements": Announcements,
    "/stuyactivities/admin/rooms": Rooms,
    "/stuyactivities/admin/reserve": Reserve,
    "/stuyactivities/admin/block-rooms": RoomBlocks,
    "/admin/add-user": AddUser,
    "/stuyactivities/admin/analytics": Analytics,
    "/admin/permissions": Permissions,
    "/stuyactivities/admin/activity-log": ClubActivityLog,
    "/admin/activity-log": SiteActivityLog,
    "/admin/valentines": Valentines,
    "/admin/approved-valentines": ApprovedValentines,
};

const Restricted = () => (
    <ContentUnavailable
        icon="bx-no-entry"
        iconColor="text-red"
        title="Restricted Access"
        description="You do not have access to this page at this time."
    />
);

const BASE = { clubs: "/stuyactivities/admin", site: "/admin" } as const;

// club pages used to live under /admin
const MovedClubPage = () => {
    const { pathname, search } = useLocation();
    return <Navigate to={`/stuyactivities${pathname}${search}`} replace />;
};

const AdminRouter = ({ area }: { area: Link["area"] }) => {
    const user = useContext(UserContext);
    const base = BASE[area];
    const { pathname } = useLocation();
    const page = ALL_LINKS.find((link) => pathname.startsWith(link.to));
    usePageMeta(page ? `${page.label} - Admin - Epsilon` : "Admin - Epsilon");

    // approvals, edits and rooms change shared data, so leaving refreshes it
    useEffect(
        () => () => {
            for (const key of [
                "org",
                "catalog",
                "orgList",
                "rooms",
                "roomGrants",
            ])
                invalidate([key]);
        },
        [],
    );
    const links = getLinks(user, area);

    const moved =
        area === "site" &&
        !ALL_LINKS.some(
            (link) => link.area === "site" && pathname.startsWith(link.to),
        ) &&
        ALL_LINKS.some(
            (link) =>
                link.area === "clubs" &&
                pathname.startsWith(link.to.replace("/stuyactivities", "")),
        );
    if (moved) return <MovedClubPage />;
    if (!links.length) return <Restricted />;

    return (
        <div className={"min-h-screen"}>
            <AdminNav links={links} attached={area === "site"} />
            <Routes>
                <Route path="/" element={<AdminRedirect links={links} />} />
                {ALL_LINKS.filter(({ to }) => to.startsWith(`${base}/`)).map(
                    ({ to, permission }) => (
                        <Route
                            key={to}
                            path={to.slice(base.length)}
                            Component={
                                canOpen(user, permission)
                                    ? PAGES[to]
                                    : Restricted
                            }
                        />
                    ),
                )}
                <Route path="/*" element={<AdminRedirect links={links} />} />
            </Routes>
        </div>
    );
};

export default AdminRouter;
