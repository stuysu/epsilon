import { useCallback } from "react";
import { supabase } from "../../../lib/supabaseClient";
import { LoadError, PageLoading } from "../components/common";
import { longDate } from "../lib/local";
import { useAdminLoad, useWorkspace } from "./shared";
import { ActivityEntry, describe, mentionedUsers } from "./activity-format";
const LIMIT = 200;
const COLUMNS = "id,application_id,actor_id,action,details,created_at";
// null lists the site-wide entries, such as permission changes
async function loadActivity(applicationId: number | null) {
    const query = (columns: string) => {
        const base = supabase
            .from("application_activity")
            .select(columns)
            .order("created_at", { ascending: false })
            .limit(LIMIT);
        return applicationId === null
            ? base.is("application_id", null)
            : base.eq("application_id", applicationId);
    };
    let { data, error } = await query(`${COLUMNS},users(first_name,last_name)`);
    // only a missing relationship (PGRST2xx) is worth retrying without names
    if (error?.code?.startsWith("PGRST2"))
        ({ data, error } = await query(COLUMNS));
    if (error) throw new Error();
    const entries = (data ?? []) as unknown as ActivityEntry[];
    const names = new Map<number, string>();
    const ids = mentionedUsers(entries);
    if (ids.length) {
        // names are a nicety; entries read fine with user numbers
        const { data: users } = await supabase
            .from("users")
            .select("id,first_name,last_name,email")
            .in("id", ids.slice(0, 200));
        for (const user of (users ?? []) as {
            id: number;
            first_name: string;
            last_name: string;
            email: string;
        }[])
            names.set(
                user.id,
                `${user.first_name} ${user.last_name}`.trim() || user.email,
            );
    }
    return { entries, names };
}
export function ActivityLog({
    applicationId,
    intro,
}: {
    applicationId: number | null;
    intro: string;
}) {
    const loader = useCallback(
        () => loadActivity(applicationId),
        [applicationId],
    );
    const { data, loading, error, reload } = useAdminLoad(loader);
    if (loading) return <PageLoading />;
    if (error || !data) return <LoadError retry={reload} />;
    const { entries, names } = data;
    return (
        <div className="space-y-6">
            <p className="max-w-[75ch]">
                {intro}
                {entries.length === LIMIT && ` Showing the latest ${LIMIT}.`}
            </p>
            {entries.length ? (
                <ol className="divide-y divide-divider rounded-xl border border-divider">
                    {entries.map((entry) => {
                        const { title, lines } = describe(entry, names);
                        return (
                            <li key={entry.id} className="space-y-1 p-4">
                                <p className="text-typography-1">{title}</p>
                                <p className="text-sm">
                                    {entry.users
                                        ? `${entry.users.first_name} ${entry.users.last_name}`
                                        : entry.actor_id
                                          ? (names.get(entry.actor_id) ??
                                            `User ${entry.actor_id}`)
                                          : "System"}{" "}
                                    · {longDate(entry.created_at)}
                                </p>
                                {lines.map((line, index) => (
                                    <p
                                        key={index}
                                        className="break-words text-xs"
                                    >
                                        {line}
                                    </p>
                                ))}
                            </li>
                        );
                    })}
                </ol>
            ) : (
                <p>No activity recorded yet.</p>
            )}
        </div>
    );
}
export default function Activity() {
    const { application } = useWorkspace();
    return (
        <ActivityLog
            applicationId={application.id}
            intro="Changes admins and reviewers made to this application, newest first."
        />
    );
}
