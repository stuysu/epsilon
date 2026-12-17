import { invalidateApplicationListings } from "../data";
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import { useSnackbar } from "notistack";
import TextField from "../../../components/ui/input/TextField";
import { supabase } from "../../../lib/supabaseClient";
import { uploadMarkdownImage } from "../../../components/markup/uploadImage";
import { Application } from "../types";
import { focus } from "../components/common";
import { parseIdPaste } from "./table";
export { TextField };
export const ADMIN_COLUMNS =
    "id,public_id,slug,title,organizer,summary,description_md,form_url,form_id_param,anonymity,status,opens_at,deadline,results_released_at,results_saved_at,viewers_read_at,created_by,created_at,updated_at,acceptance_md,rejection_md,color";
// the list skips the long text columns
export const LIST_COLUMNS =
    "id,slug,title,organizer,form_url,anonymity,status,opens_at,deadline,results_released_at,results_saved_at,created_by,created_at,color";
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
    | "color"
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
export function useAdminLoad<T>(loader: () => Promise<T>, refreshKey = 0) {
    const [result, setResult] = useState<{
        loader: () => Promise<T>;
        value: T;
    } | null>(null);
    const [failedLoader, setFailedLoader] = useState<{
        loader: () => Promise<T>;
    } | null>(null);
    const [refreshing, setRefreshing] = useState(true);
    const [revision, setRevision] = useState(0);
    const reload = useCallback(() => setRevision((n) => n + 1), []);
    useEffect(() => {
        let cancelled = false;
        // fetches; shows refreshing until the response arrives
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setRefreshing(true);
        setFailedLoader(null);
        void loader()
            .then((value) => {
                if (!cancelled) setResult({ loader, value });
            })
            .catch(() => {
                if (!cancelled) setFailedLoader({ loader });
            })
            .finally(() => {
                if (!cancelled) setRefreshing(false);
            });
        return () => {
            cancelled = true;
        };
    }, [loader, revision, refreshKey]);
    // data from a previous loader (another application) is never shown
    const current = result?.loader === loader ? result : null;
    const error = failedLoader?.loader === loader;
    return {
        data: current ? current.value : null,
        hasData: Boolean(current),
        error,
        loading: !error && !current,
        refreshing: refreshing || (!current && !error),
        reload,
    };
}
// an error whose message is safe to show the admin as is
export class ActionError extends Error {}
async function sendQueuedEmails() {
    for (let pass = 0; pass < 2; pass++) {
        let after = 0;
        let failed = false;
        while (true) {
            const { data, error } = await supabase.functions.invoke(
                "apply-notify",
                { body: { after } },
            );
            let batch = data;
            if (error) {
                if (error.context?.status !== 502) throw error;
                batch = await error.context.json();
                if (batch.error !== "Some emails failed") throw error;
                failed = true;
            }
            if (!batch || (batch.more && batch.next == null))
                throw new Error("Incomplete batch");
            if (batch.next == null) break;
            if (!Number.isSafeInteger(batch.next) || batch.next <= after)
                throw new Error("Invalid batch cursor");
            after = batch.next;
        }
        if (!failed) return;
        if (pass === 0)
            await new Promise((resolve) => setTimeout(resolve, 2000));
    }
    throw new Error("Delivery incomplete");
}
// notify: actions here may message students, so queued emails go out after
export function useAction({ notify = false } = {}) {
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
            invalidateApplicationListings();
            if (notify) {
                void sendQueuedEmails().catch(() => {
                    enqueueSnackbar(
                        "Changes saved. Some notification emails may still be pending.",
                        { variant: "warning" },
                    );
                });
            }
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
}: {
    id?: number;
    siteAdmin?: boolean;
}) {
    const { pathname: path } = useLocation();
    const pathname = path
        .replace(/^([/]apply[/]admin[/])0+(?=\d)/, "$1")
        .replace(/\/$/, "");
    const base = id ? `/apply/admin/${id}` : "/apply/admin";
    const links: [string, string, boolean][] = id
        ? [
              ["Info", base, pathname === base || pathname === `${base}/edit`],
              ["Results", `${base}/results`, pathname === `${base}/results`],
              [
                  "Applicants",
                  `${base}/applicants`,
                  pathname === `${base}/applicants`,
              ],
          ]
        : [
              ["Applications", base, pathname !== `${base}/settings`],
              ...(siteAdmin
                  ? [
                        [
                            "Settings",
                            `${base}/settings`,
                            pathname === `${base}/settings`,
                        ] as [string, string, boolean],
                    ]
                  : []),
          ];
    if (links.length < 2) return null;
    return (
        <MotionConfig reducedMotion="user">
            <nav
                aria-label={
                    id
                        ? "Application management"
                        : "Applications administration"
                }
                className="mx-auto mb-8 flex max-w-3xl justify-center border-b border-divider"
            >
                {links.map(([label, to, active]) => (
                    <Link
                        key={to}
                        to={to}
                        aria-current={active ? "page" : undefined}
                        className={`relative -mb-px flex-1 px-4 py-3 text-center font-bold no-underline transition-colors duration-200 sm:flex-none sm:px-8 ${focus} ${
                            active
                                ? "text-beige"
                                : "text-typography-2 hover:text-typography-1"
                        }`}
                    >
                        {label}
                        {active && (
                            <motion.span
                                layoutId={
                                    id ? "apply-app-tab" : "apply-admin-tab"
                                }
                                className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-beige"
                                transition={{
                                    type: "spring",
                                    stiffness: 500,
                                    damping: 40,
                                }}
                            />
                        )}
                    </Link>
                ))}
            </nav>
        </MotionConfig>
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
export { BackLink } from "../components/BackLink";

// images in descriptions and messages, stored with the other Apply files
export const uploadApplyImage = (file: File) =>
    uploadMarkdownImage("apply", "content", file);
