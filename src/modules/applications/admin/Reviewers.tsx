import { useCallback, useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import UserContext from "../../../contexts/UserContext";
import hasPermission from "../../../utils/hasPermission";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { button, LoadError, PageLoading } from "../components/common";
import {
    rpc,
    TextField,
    useAction,
    useAdminLoad,
    useWorkspace,
} from "./shared";
type Reviewer = {
    user_id: number;
    first_name: string;
    last_name: string;
    email: string;
    is_owner: boolean;
};
// site admins and the application's owner choose who else can review it
export default function Reviewers() {
    const { application, reload: reloadWorkspace } = useWorkspace();
    const user = useContext(UserContext);
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [removing, setRemoving] = useState<Reviewer | null>(null);
    const [newOwner, setNewOwner] = useState("");
    const [confirmTransfer, setConfirmTransfer] = useState(false);
    const { busy, run } = useAction();
    const loader = useCallback(
        async () =>
            ((await rpc("list_application_reviewers", {
                p_application_id: application.id,
            })) ?? []) as Reviewer[],
        [application.id],
    );
    const { data, loading, error, reload } = useAdminLoad(loader);
    if (loading) return <PageLoading />;
    if (error || !data) return <LoadError retry={reload} />;
    const name = (reviewer: Reviewer) =>
        `${reviewer.first_name} ${reviewer.last_name}`.trim() || reviewer.email;
    const add = () =>
        run(async () => {
            await rpc(
                "add_application_reviewer",
                {
                    p_application_id: application.id,
                    p_email: email.trim().toLowerCase(),
                },
                {
                    "needs the Applications permission":
                        "That person needs the Applications permission first. A site admin can add it on the Admins tab.",
                    "no user with that email":
                        "No Epsilon user has that email. They need to sign in once first.",
                    "application owner required":
                        "Only the application’s owner or a site admin can add reviewers.",
                },
            );
            setEmail("");
            reload();
        }, "Reviewer added.");
    const transfer = async () => {
        const done = await run(async () => {
            await rpc(
                "transfer_application_ownership",
                {
                    p_application_id: application.id,
                    p_email: newOwner.trim().toLowerCase(),
                },
                {
                    "no user with that email":
                        "No Epsilon user has that email. They need to sign in once first.",
                    "needs the Applications permission":
                        "That person needs the Applications permission first. A site admin can add it on the Admins tab.",
                    "already own this application":
                        "They already own this application.",
                    "application owner required":
                        "Only the application’s owner or a site admin can transfer it.",
                },
            );
        }, "Ownership transferred.");
        if (!done) return;
        setConfirmTransfer(false);
        setNewOwner("");
        reloadWorkspace();
        // a site admin still owns every application
        if (hasPermission(user, "ADMIN")) reload();
        else navigate(`/apply/admin/${application.id}`);
    };
    return (
        <div className="space-y-8">
            <p className="max-w-[75ch]">
                Reviewers can manage this application: edit it, import IDs,
                enter results and see who viewed results. They need the
                Applications permission. Site admins can see every application
                and aren’t listed.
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
                        label="Reviewer email"
                        type="email"
                        value={email}
                        fullWidth
                        onChange={(event) => setEmail(event.target.value)}
                    />
                </div>
                <AsyncButton disabled={busy || !email.trim()} type="submit">
                    Add reviewer
                </AsyncButton>
            </form>
            <ul className="divide-y divide-divider rounded-xl border border-divider">
                {data.map((reviewer) => (
                    <li
                        key={reviewer.user_id}
                        className="flex flex-wrap items-center justify-between gap-4 p-4"
                    >
                        <div>
                            <p className="text-typography-1">
                                {name(reviewer)}
                                {reviewer.is_owner && (
                                    <span className="ml-2 rounded border border-beige px-2 py-0.5 text-xs text-beige">
                                        Owner
                                    </span>
                                )}
                            </p>
                            <p className="text-sm">{reviewer.email}</p>
                        </div>
                        {!reviewer.is_owner && (
                            <AsyncButton
                                disabled={busy}
                                onClick={() => setRemoving(reviewer)}
                            >
                                Remove
                            </AsyncButton>
                        )}
                    </li>
                ))}
                {!data.length && <li className="p-4">No reviewers yet.</li>}
            </ul>
            <section
                aria-labelledby="transfer-heading"
                className="space-y-4 rounded-xl border border-divider p-6"
            >
                <h3 id="transfer-heading" className="text-xl">
                    Transfer ownership
                </h3>
                <p className="max-w-[75ch]">
                    The owner chooses reviewers and can change the form link
                    while the application is open. The new owner needs the
                    Applications permission. The current owner stays on as a
                    reviewer.
                </p>
                <form
                    className="flex flex-wrap items-end gap-4"
                    onSubmit={(event) => {
                        event.preventDefault();
                        if (newOwner.trim()) setConfirmTransfer(true);
                    }}
                >
                    <div className="w-full sm:w-96">
                        <TextField
                            label="New owner’s email"
                            type="email"
                            value={newOwner}
                            fullWidth
                            onChange={(event) =>
                                setNewOwner(event.target.value)
                            }
                        />
                    </div>
                    <AsyncButton
                        disabled={busy || !newOwner.trim()}
                        type="submit"
                    >
                        Transfer ownership
                    </AsyncButton>
                </form>
            </section>
            <ContentDialog
                title="Transfer ownership?"
                open={confirmTransfer}
                onClose={() => setConfirmTransfer(false)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setConfirmTransfer(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={transfer}
                        >
                            Transfer
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    <strong className="text-typography-1">
                        {newOwner.trim()}
                    </strong>{" "}
                    will own {application.title}. The current owner becomes a
                    reviewer and can’t undo this unless the new owner (or a site
                    admin) transfers it back.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Remove reviewer?"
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
                                if (!removing) return;
                                const removed = await run(async () => {
                                    await rpc("remove_application_reviewer", {
                                        p_application_id: application.id,
                                        p_user_id: removing.user_id,
                                    });
                                }, "Reviewer removed.");
                                if (removed) {
                                    setRemoving(null);
                                    reload();
                                }
                            }}
                        >
                            Remove reviewer
                        </AsyncButton>
                    </>
                }
            >
                {removing && (
                    <p>
                        <strong className="text-typography-1">
                            {name(removing)}
                        </strong>{" "}
                        ({removing.email}) will no longer be able to manage{" "}
                        {application.title}. Their Applications permission isn’t
                        affected.
                    </p>
                )}
            </ContentDialog>
        </div>
    );
}
