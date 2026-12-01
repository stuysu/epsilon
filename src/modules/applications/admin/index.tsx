import { useCallback, useContext, useEffect, useRef } from "react";
import {
    Link,
    Route,
    Routes,
    useLocation,
    useNavigate,
    useParams,
} from "react-router-dom";
import UserContext from "../../../contexts/UserContext";
import hasPermission from "../../../utils/hasPermission";
import usePageMeta from "../../../utils/usePageMeta";
import ContentUnavailable from "../../../components/ui/content/ContentUnavailable";
import { supabase } from "../../../lib/supabaseClient";
import { button, LoadError, PageLoading, display } from "../components/common";
import {
    AdminApplication,
    ADMIN_COLUMNS,
    AdminTabs,
    BackLink,
    useAdminLoad,
    WorkspaceContext,
} from "./shared";
import ApplicationList from "./ApplicationList";
import Editor from "./Editor";
import Submissions from "./Submissions";
import Results from "./Results";
import People from "./People";
import Settings from "./Settings";
import Admins from "./Admins";
import Reviewers from "./Reviewers";
import Activity from "./Activity";
import { statusLabel } from "./helpers";
function Workspace() {
    const { id } = useParams();
    const user = useContext(UserContext);
    const location = useLocation();
    const navigate = useNavigate();
    const heading = useRef<HTMLHeadingElement>(null);
    const created = Boolean(
        (location.state as { created?: boolean } | null)?.created,
    );
    const loader = useCallback(async () => {
        if (!/^\d+$/.test(id ?? "")) return null;
        const { data, error } = await supabase
            .from("applications")
            .select(ADMIN_COLUMNS)
            .eq("id", Number(id))
            .maybeSingle();
        if (error) throw new Error();
        return data as AdminApplication | null;
    }, [id]);
    const { data, hasData, error, loading, reload } = useAdminLoad(loader);
    usePageMeta(
        data ? `${data.title} - Applications Admin - Epsilon` : undefined,
    );
    // a new application lands here; move focus to its name once
    useEffect(() => {
        if (!created || !data) return;
        heading.current?.focus();
        navigate(location.pathname, { replace: true, state: null });
    }, [created, data, navigate, location.pathname]);
    if (loading) return <PageLoading />;
    if (error && !hasData) return <LoadError retry={reload} />;
    if (!data)
        return (
            <ContentUnavailable
                title="Application not found"
                description="Choose an application from the admin list."
            />
        );
    // same rule as is_apply_owner on the server
    const owner = hasPermission(user, "ADMIN") || data.created_by === user.id;
    return (
        <WorkspaceContext.Provider value={{ application: data, reload, owner }}>
            <BackLink />
            <h2
                ref={heading}
                tabIndex={-1}
                className="mb-3 text-2xl text-typography-1 outline-none"
            >
                {data.title}
            </h2>
            <p className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>
                    {data.organizer} · {statusLabel(data.status)}
                </span>
                <Link
                    className="text-typography-1 underline underline-offset-4"
                    to={`/apply/${data.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    View public page
                    <span className="sr-only"> (opens in a new tab)</span>
                </Link>
            </p>
            <AdminTabs id={data.id} manageReviewers={owner} />
            {error && (
                <div
                    role="alert"
                    className="mb-6 flex flex-wrap items-center gap-4"
                >
                    <p>We couldn’t refresh this application.</p>
                    <button className={button} onClick={reload}>
                        Try again
                    </button>
                </div>
            )}
            <Routes>
                <Route index element={<Editor key={data.id} />} />
                <Route path="submissions" element={<Submissions />} />
                <Route path="results" element={<Results />} />
                <Route path="people" element={<People />} />
                <Route
                    path="reviewers"
                    element={owner ? <Reviewers /> : restricted}
                />
                <Route path="activity" element={<Activity />} />
                <Route
                    path="*"
                    element={
                        <ContentUnavailable
                            title="Page not found"
                            description="Choose a tab above."
                        />
                    }
                />
            </Routes>
        </WorkspaceContext.Provider>
    );
}
const restricted = (
    <ContentUnavailable
        icon="bx-no-entry"
        iconColor="text-red"
        title="Restricted Access"
        description="You do not have access to this page at this time."
    />
);
export default function ApplyAdminRouter() {
    const user = useContext(UserContext);
    const siteAdmin = hasPermission(user, "ADMIN");
    usePageMeta("Applications Admin - Epsilon");
    if (!hasPermission(user, "ADMIN", "APPLICATIONS")) return restricted;
    return (
        <div className="apply-admin mx-auto max-w-6xl px-5 py-10 sm:px-10">
            <h1 className={`${display} mb-8 text-5xl leading-tight`}>
                Applications Admin
            </h1>
            <AdminTabs siteAdmin={siteAdmin} />
            <Routes>
                <Route index element={<ApplicationList />} />
                <Route path="new" element={<Editor />} />
                {/* recruiting settings and admin grants are site-wide */}
                <Route
                    path="settings"
                    element={siteAdmin ? <Settings /> : restricted}
                />
                <Route
                    path="admins"
                    element={siteAdmin ? <Admins /> : restricted}
                />
                <Route path=":id/*" element={<Workspace />} />
            </Routes>
        </div>
    );
}
