import { useCallback, useContext, useEffect, useRef } from "react";
import {
    Navigate,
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
import { button, LoadError, PageLoading } from "../components/common";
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
import Results from "./Results";
import Settings from "./Settings";
import Info from "./Info";
import Applicants from "./Applicants";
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
                className="mb-6 text-center text-2xl text-typography-1 outline-none"
            >
                {data.title}
            </h2>
            <AdminTabs id={data.id} />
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
                <Route index element={<Info />} />
                <Route path="edit" element={<Editor key={data.id} />} />
                <Route path="results" element={<Results />} />
                <Route path="applicants" element={<Applicants />} />
                {["submissions", "people"].map((path) => (
                    <Route
                        key={path}
                        path={path}
                        element={<Navigate to="../applicants" replace />}
                    />
                ))}
                {["reviewers", "activity"].map((path) => (
                    <Route
                        key={path}
                        path={path}
                        element={<Navigate to=".." replace />}
                    />
                ))}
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
    const { pathname } = useLocation();
    usePageMeta("Applications Admin - Epsilon");
    if (!hasPermission(user, "ADMIN", "APPLICATIONS")) return restricted;
    return (
        <div className="apply-admin mx-auto max-w-3xl px-5 py-8 sm:px-8">
            {/^\/apply\/admin(\/settings)?\/?$/.test(pathname) && (
                <AdminTabs siteAdmin={siteAdmin} />
            )}
            <Routes>
                <Route index element={<ApplicationList />} />
                <Route
                    path="new"
                    element={
                        <>
                            <BackLink />
                            <Editor />
                        </>
                    }
                />
                {/* recruiting settings are site-wide; grants live on /admin/permissions */}
                <Route
                    path="settings"
                    element={siteAdmin ? <Settings /> : restricted}
                />
                <Route
                    path="admins"
                    element={<Navigate to="/admin/permissions" replace />}
                />
                <Route path=":id/*" element={<Workspace />} />
            </Routes>
        </div>
    );
}
