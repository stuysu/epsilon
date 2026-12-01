import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { Link, NavLink } from "react-router-dom";
import { useSnackbar } from "notistack";
import TextField from "../../../components/ui/input/TextField";
import { supabase } from "../../../lib/supabaseClient";
import { Application } from "../types";
import { button, buttonBase } from "../components/common";
import { parseIdPaste } from "./table";
export { TextField };
export const ADMIN_COLUMNS =
    "id,public_id,slug,title,organizer,summary,description_md,form_url,form_id_param,anonymity,status,opens_at,deadline,results_released_at,results_saved_at,viewers_read_at,created_by,created_at,updated_at,acceptance_md,rejection_md";
// the list skips the long text columns
export const LIST_COLUMNS =
    "id,slug,title,organizer,form_url,anonymity,status,opens_at,deadline,results_released_at,results_saved_at,created_by,created_at";
export type AdminApplication = Application & {
    acceptance_md: string;
    rejection_md: string;
    form_id_param: string | null;
    viewers_read_at: string | null;
    results_saved_at: string | null;
    created_by: number | null;
    updated_at?: string;
};
export type ListedApplication = Pick<
    AdminApplication,
    | "id"
    | "slug"
    | "title"
    | "organizer"
    | "form_url"
    | "anonymity"
    | "status"
    | "opens_at"
    | "deadline"
    | "results_released_at"
    | "results_saved_at"
    | "created_by"
    | "created_at"
>;
export const STALE_MESSAGE =
    "Someone else changed this application. Reload to see their changes.";
export const WorkspaceContext = createContext<{
    application: AdminApplication;
    reload: () => void;
    // creator or site admin, as is_apply_owner on the server
    owner: boolean;
} | null>(null);
export function useWorkspace() {
    const value = useContext(WorkspaceContext);
    if (!value) throw new Error("Application workspace required");
    return value;
}
// a reload keeps the loaded data on screen, so tabs and focus survive it
export function useAdminLoad<T>(loader: () => Promise<T>) {
    const [result, setResult] = useState<{
        loader: () => Promise<T>;
        value: T;
    } | null>(null);
    const [error, setError] = useState(false);
    const [refreshing, setRefreshing] = useState(true);
    const [revision, setRevision] = useState(0);
    const reload = useCallback(() => setRevision((n) => n + 1), []);
    useEffect(() => {
        let cancelled = false;
        // fetches; shows refreshing until the response arrives
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRefreshing(true);
        setError(false);
        void loader()
            .then((value) => {
                if (!cancelled) setResult({ loader, value });
            })
            .catch(() => {
                if (!cancelled) setError(true);
            })
            .finally(() => {
                if (!cancelled) setRefreshing(false);
            });
        return () => {
            cancelled = true;
        };
    }, [loader, revision]);
    // data from a previous loader (another application) is never shown
    const current = result?.loader === loader ? result : null;
    return {
        data: current ? current.value : null,
        hasData: Boolean(current),
        error,
        loading: refreshing && !current,
        refreshing,
        reload,
    };
}
// an error whose message is safe to show the admin as is
export class ActionError extends Error {}
export function useAction() {
    const { enqueueSnackbar } = useSnackbar();
    const [busy, setBusy] = useState(false);
    // state lags a quick double submit; the ref doesn't
    const running = useRef(false);
    // success may be worked out from what the action did
    const run = async (
        action: () => Promise<void>,
        success: string | (() => string),
    ) => {
        if (running.current) return;
        running.current = true;
        setBusy(true);
        try {
            await action();
            enqueueSnackbar(typeof success === "string" ? success : success(), {
                variant: "success",
            });
            return true;
        } catch (error) {
            enqueueSnackbar(
                error instanceof ActionError
                    ? error.message
                    : "We couldn’t save this change. Check the fields and try again.",
                { variant: "error" },
            );
            return false;
        } finally {
            running.current = false;
            setBusy(false);
        }
    };
    return { busy, run };
}
// known server errors become messages the admin can act on
export async function rpc(
    name: string,
    args: Record<string, unknown>,
    known: Record<string, string | ((message: string) => string)> = {},
) {
    const { data, error } = await supabase.rpc(name, args);
    if (error) {
        const message = error.message ?? "";
        for (const [text, shown] of Object.entries(known))
            if (message.includes(text))
                throw new ActionError(
                    typeof shown === "string" ? shown : shown(message),
                );
        throw new Error("Application action failed");
    }
    return data;
}
// the API caps each response, so long lists are read a page at a time
export async function fetchAll<T>(
    page: (
        from: number,
        to: number,
    ) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
    const size = 1000;
    const rows: T[] = [];
    // the server may cap a page below the size asked for, so only an empty
    // page means the end
    for (;;) {
        const { data, error } = await page(rows.length, rows.length + size - 1);
        if (error) throw new Error("Application load failed");
        if (!data?.length) return rows;
        rows.push(...data);
    }
}
export function AdminTabs({
    id,
    siteAdmin,
    manageReviewers,
}: {
    id?: number;
    siteAdmin?: boolean;
    manageReviewers?: boolean;
}) {
    const links = id
        ? [
              ["Edit", `/apply/admin/${id}`],
              ["Submissions", `/apply/admin/${id}/submissions`],
              ["Results", `/apply/admin/${id}/results`],
              ["People", `/apply/admin/${id}/people`],
              ...(manageReviewers
                  ? [["Reviewers", `/apply/admin/${id}/reviewers`]]
                  : []),
              ["Activity", `/apply/admin/${id}/activity`],
          ]
        : [
              ["Applications", "/apply/admin"],
              ...(siteAdmin
                  ? [
                        ["Settings", "/apply/admin/settings"],
                        ["Admins", "/apply/admin/admins"],
                    ]
                  : []),
          ];
    return (
        <nav
            aria-label={
                id ? "Application management" : "Applications administration"
            }
            className="mb-8 flex flex-wrap gap-3"
        >
            {links.map(([label, to]) => (
                <NavLink
                    end
                    key={to}
                    to={to}
                    // whole class lists, so the active colors don't fight the base ones
                    className={({ isActive }) =>
                        isActive
                            ? `${buttonBase} border-beige bg-layer-3 text-beige`
                            : `${buttonBase} border-divider bg-layer-2 text-typography-1 hover:bg-layer-3`
                    }
                >
                    {label}
                </NavLink>
            ))}
        </nav>
    );
}
export function IdListField({
    label,
    value,
    onChange,
    readOnly,
}: {
    label: string;
    value: string;
    onChange: (value: string) => void;
    readOnly?: boolean;
}) {
    const parsed = parseIdPaste(value);
    const { duplicates } = parsed;
    return (
        <div className="space-y-2">
            <TextField
                label={label}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                multiline
                rows={6}
                fullWidth
                readOnly={readOnly}
            />
            <p aria-live="polite" className="text-xs">
                {parsed.valid.length} valid · {parsed.invalid.length} invalid ·{" "}
                {duplicates} {duplicates === 1 ? "duplicate" : "duplicates"}
            </p>
            {parsed.header && (
                <p className="break-words text-xs">
                    Header row skipped: “{parsed.header}”
                </p>
            )}
            {parsed.invalid.length > 0 && (
                <p className="break-words text-yellow">
                    Invalid: {parsed.invalid.join(", ")}
                </p>
            )}
        </div>
    );
}
export function BackLink() {
    return (
        <Link className={`${button} mb-6`} to="/apply/admin">
            All applications
        </Link>
    );
}
