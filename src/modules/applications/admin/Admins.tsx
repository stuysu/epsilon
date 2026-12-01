import { useCallback, useContext, useState } from "react";
import UserContext from "../../../contexts/UserContext";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import { button, LoadError, PageLoading } from "../components/common";
import { ActionError, TextField, useAction, useAdminLoad } from "./shared";
import { ActivityLog } from "./Activity";
type Grant = {
    id: number;
    users: { first_name: string; last_name: string; email: string } | null;
};
// site admins only: the permissions table lets ADMIN users grant and revoke
export default function Admins() {
    const user = useContext(UserContext);
    const [email, setEmail] = useState("");
    const [removing, setRemoving] = useState<Grant | null>(null);
    // remounts the history after a change
    const [changes, setChanges] = useState(0);
    const { busy, run } = useAction();
    const loader = useCallback(async () => {
        const { data, error } = await supabase
            .from("permissions")
            .select("id,users(first_name,last_name,email)")
            .eq("permission", "APPLICATIONS")
            .order("id");
        if (error) throw new Error();
        return (data ?? []) as unknown as Grant[];
    }, []);
    const { data, loading, error, reload } = useAdminLoad(loader);
    if (loading) return <PageLoading />;
    if (error || !data) return <LoadError retry={reload} />;
    const add = () =>
        run(async () => {
            const address = email.trim().toLowerCase();
            const { data: found, error: lookupError } = await supabase
                .from("users")
                .select("id")
                // stored emails may have capitals; escape ilike's wildcards
                .ilike("email", address.replace(/[\\%_]/g, "\\$&"))
                .limit(1)
                .maybeSingle();
            if (lookupError) throw new Error();
            if (!found)
                throw new ActionError(
                    "No Epsilon user has that email. They need to sign in once first.",
                );
            const { error: insertError } = await supabase
                .from("permissions")
                .insert({ user_id: found.id, permission: "APPLICATIONS" });
            if (insertError?.code === "23505")
                throw new ActionError("That person is already an admin.");
            if (insertError) throw new Error();
            setEmail("");
            reload();
            setChanges((n) => n + 1);
        }, "Applications admin added.");
    const remove = async (grant: Grant) => {
        const removed = await run(async () => {
            const { error: deleteError } = await supabase
                .from("permissions")
                .delete()
                .eq("id", grant.id);
            if (deleteError) throw new Error();
        }, "Applications admin removed.");
        if (removed) {
            setRemoving(null);
            reload();
            setChanges((n) => n + 1);
        }
    };
    const name = (grant: Grant) =>
        grant.users
            ? `${grant.users.first_name} ${grant.users.last_name}`
            : "Unknown user";
    const isSelf = (grant: Grant) => grant.users?.email === user.email;
    return (
        <div className="space-y-8">
            <p className="max-w-[75ch]">
                People with the Applications permission can create applications,
                and manage the ones they created or were added to as a reviewer.
                Site admins see every application and aren’t listed here.
            </p>
            <form
                className="flex flex-wrap items-end gap-4"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (email.trim()) void add();
                }}
            >
                <div className="w-full sm:w-96">
                    <TextField
                        label="Student or staff email"
                        type="email"
                        value={email}
                        fullWidth
                        onChange={(event) => setEmail(event.target.value)}
                    />
                </div>
                <AsyncButton disabled={busy || !email.trim()} type="submit">
                    Add admin
                </AsyncButton>
            </form>
            {data.length ? (
                <ul className="divide-y divide-divider rounded-xl border border-divider">
                    {data.map((grant) => (
                        <li
                            key={grant.id}
                            className="flex flex-wrap items-center justify-between gap-4 p-4"
                        >
                            <div>
                                <p className="text-typography-1">
                                    {name(grant)}
                                </p>
                                <p className="text-sm">{grant.users?.email}</p>
                            </div>
                            <AsyncButton
                                disabled={busy}
                                onClick={() => setRemoving(grant)}
                            >
                                {isSelf(grant) ? "Remove myself" : "Remove"}
                            </AsyncButton>
                        </li>
                    ))}
                </ul>
            ) : (
                <p>No Applications admins yet.</p>
            )}
            <section aria-labelledby="permission-history" className="space-y-4">
                <h3 id="permission-history" className="text-xl">
                    Permission history
                </h3>
                <ActivityLog
                    key={changes}
                    applicationId={null}
                    intro="When the Applications permission was given or removed, newest first."
                />
            </section>
            <ContentDialog
                title={
                    removing && isSelf(removing)
                        ? "Remove yourself as admin?"
                        : "Remove Applications admin?"
                }
                open={Boolean(removing)}
                onClose={() => setRemoving(null)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setRemoving(null)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={async () => {
                                if (removing) await remove(removing);
                            }}
                        >
                            {removing && isSelf(removing)
                                ? "Remove myself"
                                : "Remove admin"}
                        </AsyncButton>
                    </>
                }
            >
                {removing && (
                    <p>
                        <strong className="text-typography-1">
                            {name(removing)}
                        </strong>
                        {removing.users?.email
                            ? ` (${removing.users.email})`
                            : ""}{" "}
                        will no longer be an Applications admin. Site admin
                        access isn’t affected.
                    </p>
                )}
            </ContentDialog>
        </div>
    );
}
