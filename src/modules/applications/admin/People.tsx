import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import { SUPABASE_URL } from "../../../config/constants";
import { supabase } from "../../../lib/supabaseClient";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { downloadCsv } from "../../../utils/csv";
import { EmailFailure, readEmailResponse } from "./email-response";
import {
    sectionHeading,
    button,
    focus,
    LoadError,
    PageLoading,
} from "../components/common";
import { dayDate } from "../lib/local";
import { TONE_TEXT } from "../components/tones";
import {
    ActionError,
    fetchAll,
    rpc,
    TextField,
    useAction,
    useAdminLoad,
    useWorkspace,
} from "./shared";
const localDryRun = ["localhost", "127.0.0.1"].includes(
    new URL(SUPABASE_URL).hostname,
);

type Person = {
    user_id: number;
    first_name: string;
    last_name: string;
    email: string;
    purpose: string;
    decision: string | null;
};
type Lockout = {
    user_id: number;
    first_name: string;
    last_name: string;
    email: string;
    attempts: number;
};
const decisionLabel = (decision: string | null) =>
    decision === "accepted"
        ? "Accepted"
        : decision === "rejected"
          ? "Rejected"
          : "Not in results";
const VIEWER_ERRORS = {
    "fewer than 5 people viewed":
        "Fewer than 5 people viewed this application, so their emails stay hidden. A list that short could show who applied.",
    "available after the application closes":
        "Viewer emails are available after the application closes.",
};
// a section that opens and closes from its heading
function Collapsible({
    title,
    count,
    action,
    children,
}: {
    title: string;
    count: number;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="relative">
            <details open className="group">
                <summary
                    className={`flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-sm [&::-webkit-details-marker]:hidden ${focus}`}
                >
                    <i
                        className="bx bx-chevron-right text-xl text-typography-2 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                        aria-hidden="true"
                    />
                    <h3 className={sectionHeading}>
                        {title}{" "}
                        {count > 0 && (
                            <span className="ml-1 text-base font-medium text-typography-2">
                                {count}
                            </span>
                        )}
                    </h3>
                </summary>
                <div className="mt-4">{children}</div>
            </details>
            {action && <div className="absolute right-0 top-0">{action}</div>}
        </div>
    );
}

export default function People({ revision }: { revision: number }) {
    const { application, reload: reloadWorkspace } = useWorkspace();
    const { busy, run } = useAction();
    const [subject, setSubject] = useState("");
    const [body, setBody] = useState("");
    const [feedback, setFeedback] = useState("");
    const [emailBusy, setEmailBusy] = useState(false);
    const [emailFailure, setEmailFailure] = useState<EmailFailure | null>(null);
    const [sendConfirm, setSendConfirm] = useState(false);
    const [resetting, setResetting] = useState<Lockout | null>(null);
    const [confirmRead, setConfirmRead] = useState(false);
    // reading viewer emails stops the application from reopening, so the list
    // loads only on a click
    const [readEmails, setReadEmails] = useState(false);
    const released = Boolean(application.results_released_at);
    // the server keeps viewer emails hidden until the application closes
    const viewersHidden =
        application.status === "draft" || application.status === "open";
    const loader = useCallback(async () => {
        if (!released) {
            const [submitted, results] = await Promise.all([
                fetchAll<{ anonymity_id: string }>((from, to) =>
                    supabase
                        .from("application_events")
                        .select("anonymity_id")
                        .eq("application_id", application.id)
                        .eq("kind", "submitted")
                        .not("anonymity_id", "is", null)
                        .order("id")
                        .range(from, to),
                ),
                fetchAll<{ decision: string }>((from, to) =>
                    supabase
                        .from("application_results")
                        .select("decision")
                        .eq("application_id", application.id)
                        .order("anonymity_id")
                        .range(from, to),
                ),
            ]);
            return {
                people: [] as Person[],
                lockouts: [] as Lockout[],
                counts: {
                    submitted: new Set(submitted.map((row) => row.anonymity_id))
                        .size,
                    accepted: results.filter(
                        (row) => row.decision === "accepted",
                    ).length,
                    rejected: results.filter(
                        (row) => row.decision === "rejected",
                    ).length,
                },
            };
        }
        const [people, lockouts] = await Promise.all([
            fetchAll<Person>((from, to) =>
                supabase
                    .rpc("get_application_people", {
                        p_application_id: application.id,
                    })
                    .range(from, to),
            ),
            rpc("list_reveal_lockouts", { p_application_id: application.id }),
        ]);
        return {
            people,
            lockouts: (lockouts ?? []) as Lockout[],
            counts: null,
        };
    }, [application.id, released]);
    const { data, error, loading, reload } = useAdminLoad(loader, revision);
    const emailLoader = useCallback(async () => {
        if (application.anonymity !== "hybrid" || viewersHidden || !readEmails)
            return null;
        try {
            const emails = (await rpc(
                "get_application_viewer_emails",
                { p_application_id: application.id },
                VIEWER_ERRORS,
            )) as string[] | null;
            return { emails: emails ?? [], notice: "" };
        } catch (error) {
            if (error instanceof ActionError)
                return { emails: [] as string[], notice: error.message };
            throw error;
        }
    }, [application.id, application.anonymity, viewersHidden, readEmails]);
    const viewerQuery = useAdminLoad(emailLoader);
    const emails = viewerQuery.data?.emails ?? [];
    const firstRead =
        Boolean(viewerQuery.data) &&
        !viewerQuery.data?.notice &&
        !application.viewers_read_at;
    // the server notes the first read; the workspace picks it up
    useEffect(() => {
        if (firstRead) reloadWorkspace();
    }, [firstRead, reloadWorkspace]);
    if (loading) return <PageLoading />;
    if (error || !data) return <LoadError retry={reload} />;
    const sendEmail = async () => {
        if (emailBusy) return;
        setEmailBusy(true);
        setFeedback("");
        try {
            const { data: result, error } = await supabase.functions.invoke(
                "apply-email-viewers",
                {
                    body: {
                        application_id: application.id,
                        subject,
                        body,
                        dry_run: localDryRun,
                    },
                },
            );
            const outcome = await readEmailResponse(result, error);
            if (outcome.rejected) {
                setFeedback(outcome.rejected);
                return;
            }
            if (outcome.failure) {
                setEmailFailure(outcome.failure);
                return;
            }
            setEmailFailure(null);
            setSubject("");
            setBody("");
            // sending counts as reading the viewer list
            reloadWorkspace();
            setFeedback(
                outcome.result?.dry_run
                    ? `Dry run complete for ${outcome.result.recipients} ${outcome.result.recipients === 1 ? "viewer" : "viewers"}. No email was sent.`
                    : `Sent ${outcome.result?.sent} viewer ${outcome.result?.sent === 1 ? "email" : "emails"}.`,
            );
        } catch {
            setEmailFailure({ sent: null, failed_batch: null });
        } finally {
            setEmailBusy(false);
        }
    };
    const exportCsv = () =>
        downloadCsv(`${application.slug}-people.csv`, [
            ["First name", "Last name", "Email", "Decision"],
            ...data.people.map((person) => [
                person.first_name,
                person.last_name,
                person.email,
                decisionLabel(person.decision),
            ]),
        ]);
    const name = (person: { first_name: string; last_name: string }) =>
        `${person.first_name} ${person.last_name}`;
    return (
        <div className="space-y-7">
            {!released && data.counts && (
                <section className="space-y-3 rounded-xl border border-divider p-6">
                    <h3 className={`${sectionHeading}`}>Viewed Results</h3>
                    <ul className="list-disc space-y-1 pl-5">
                        <li>
                            {data.counts.submitted} submitted IDs imported (
                            <a
                                className="text-typography-1 underline underline-offset-4"
                                href="#submissions"
                            >
                                Submissions
                            </a>
                            )
                        </li>
                        <li>
                            {data.counts.accepted} accepted and{" "}
                            {data.counts.rejected} rejected IDs entered (
                            <Link
                                className="text-typography-1 underline underline-offset-4"
                                to={`/apply/admin/${application.id}/results`}
                            >
                                Results
                            </Link>
                            )
                        </li>
                    </ul>
                </section>
            )}
            {released && (
                <>
                    <Collapsible
                        title="Viewed Results"
                        count={data.people.length}
                        action={
                            data.people.length > 0 && (
                                <button
                                    type="button"
                                    className={button}
                                    onClick={exportCsv}
                                >
                                    <i
                                        className="bx bx-download text-base"
                                        aria-hidden="true"
                                    />
                                    Export CSV
                                </button>
                            )
                        }
                    >
                        {data.people.length ? (
                            <div
                                className="relative overflow-x-auto rounded-xl border border-divider"
                                role="region"
                                aria-label="Viewed Results"
                                tabIndex={0}
                            >
                                <table className="w-full min-w-[600px] text-left text-sm">
                                    <thead>
                                        <tr>
                                            {["Name", "Email", "Decision"].map(
                                                (title) => (
                                                    <th
                                                        key={title}
                                                        className="p-4"
                                                        scope="col"
                                                    >
                                                        {title}
                                                    </th>
                                                ),
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.people.map((person, index) => (
                                            <tr
                                                className="border-t border-divider"
                                                key={`${person.user_id}-${person.purpose}-${index}`}
                                            >
                                                <td className="p-4">
                                                    {name(person)}
                                                </td>
                                                <td className="p-4">
                                                    {person.email}
                                                </td>
                                                <td
                                                    className={`p-4 ${person.decision === "accepted" ? TONE_TEXT.green : person.decision === "rejected" ? TONE_TEXT.red : ""}`}
                                                >
                                                    {decisionLabel(
                                                        person.decision,
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <p>Nobody has viewed a result yet.</p>
                        )}
                    </Collapsible>
                    <Collapsible
                        title="Locked Out"
                        count={data.lockouts.length}
                    >
                        {data.lockouts.length ? (
                            <ul className="divide-y divide-divider rounded-xl border border-divider">
                                {data.lockouts.map((lockout) => (
                                    <li
                                        key={lockout.user_id}
                                        className="flex flex-wrap items-center justify-between gap-4 p-4"
                                    >
                                        <div>
                                            <p className="text-typography-1">
                                                {name(lockout)}
                                            </p>
                                            <p className="text-sm">
                                                {lockout.email} ·{" "}
                                                {lockout.attempts} unknown IDs
                                            </p>
                                        </div>
                                        <AsyncButton
                                            disabled={busy}
                                            onClick={() =>
                                                setResetting(lockout)
                                            }
                                        >
                                            Reset
                                        </AsyncButton>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p>No accounts are locked out.</p>
                        )}
                    </Collapsible>
                </>
            )}
            {application.anonymity === "hybrid" && (
                <section className="space-y-6 rounded-xl border border-divider bg-layer-1 p-6">
                    <h3 className={`${sectionHeading}`}>Hybrid Viewers</h3>
                    {viewersHidden ? (
                        <p>
                            Viewer emails are available after the application
                            closes.
                        </p>
                    ) : !readEmails ? (
                        <>
                            <AsyncButton
                                disabled={busy}
                                onClick={() =>
                                    application.viewers_read_at
                                        ? setReadEmails(true)
                                        : setConfirmRead(true)
                                }
                            >
                                Show viewer emails
                            </AsyncButton>
                        </>
                    ) : viewerQuery.loading ? (
                        <PageLoading />
                    ) : viewerQuery.error ? (
                        <LoadError retry={viewerQuery.reload} />
                    ) : viewerQuery.data?.notice ? (
                        <p role="status">{viewerQuery.data.notice}</p>
                    ) : (
                        <>
                            <p>
                                {emails.length}{" "}
                                {emails.length === 1 ? "viewer" : "viewers"}.
                                Viewing does not mean they applied.
                                {application.viewers_read_at &&
                                    ` First read on ${dayDate(application.viewers_read_at)}.`}
                            </p>
                            <AsyncButton
                                disabled={busy || !emails.length}
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(
                                            emails.join(", "),
                                        );
                                        setFeedback("Viewer emails copied.");
                                    } catch {
                                        setFeedback(
                                            "We couldn’t copy the viewer emails. Try again.",
                                        );
                                    }
                                }}
                            >
                                Copy emails
                            </AsyncButton>
                            <form
                                className="space-y-6"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    if (localDryRun) void sendEmail();
                                    else setSendConfirm(true);
                                }}
                            >
                                <h4>Email viewers</h4>
                                <TextField
                                    label="Email subject"
                                    value={subject}
                                    maxLength={200}
                                    fullWidth
                                    required
                                    onChange={(event) =>
                                        setSubject(event.target.value)
                                    }
                                />
                                <TextField
                                    label="Email body"
                                    value={body}
                                    maxLength={20000}
                                    fullWidth
                                    multiline
                                    rows={6}
                                    required
                                    onChange={(event) =>
                                        setBody(event.target.value)
                                    }
                                />
                                <AsyncButton
                                    type="submit"
                                    disabled={
                                        emailBusy ||
                                        !emails.length ||
                                        !subject.trim() ||
                                        !body.trim()
                                    }
                                >
                                    {localDryRun
                                        ? "Email viewers (dry run)"
                                        : "Email viewers"}
                                </AsyncButton>
                            </form>
                        </>
                    )}
                </section>
            )}
            {emailFailure && (
                <div
                    role="alert"
                    className="space-y-3 rounded-xl border border-yellow p-5"
                >
                    <p className="text-yellow">
                        {emailFailure.sent === null
                            ? "Delivery status is unknown."
                            : `Sent to ${emailFailure.sent} people, then failed at batch ${emailFailure.failed_batch}.`}
                    </p>
                    <p>
                        Each email can be sent once, at most every 10 minutes.
                        The copied list includes every viewer. Check delivery
                        before resending to avoid duplicates.
                    </p>
                </div>
            )}
            <ContentDialog
                title={`Email ${emails.length} ${emails.length === 1 ? "viewer" : "viewers"}?`}
                open={sendConfirm}
                onClose={() => setSendConfirm(false)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setSendConfirm(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={emailBusy}
                            onClick={async () => {
                                setSendConfirm(false);
                                await sendEmail();
                            }}
                        >
                            Send to {emails.length}{" "}
                            {emails.length === 1 ? "viewer" : "viewers"}
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    <strong className="text-typography-1">{subject}</strong>{" "}
                    goes to everyone who opened Apply Now, including people who
                    didn’t apply. Emails can’t be taken back, and the same email
                    can’t be sent twice.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Show viewer emails?"
                open={confirmRead}
                onClose={() => setConfirmRead(false)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setConfirmRead(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            onClick={() => {
                                setConfirmRead(false);
                                setReadEmails(true);
                            }}
                        >
                            Show emails
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    Once viewer emails are read, {application.title} can’t
                    reopen. This can’t be undone.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Reset result attempts?"
                open={Boolean(resetting)}
                onClose={() => setResetting(null)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setResetting(null)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={busy}
                            onClick={async () => {
                                if (!resetting) return;
                                const done = await run(async () => {
                                    await rpc("reset_reveal_attempts", {
                                        p_application_id: application.id,
                                        p_user_id: resetting.user_id,
                                    });
                                }, "Attempts reset.");
                                if (done) {
                                    setResetting(null);
                                    reload();
                                }
                            }}
                        >
                            Reset attempts
                        </AsyncButton>
                    </>
                }
            >
                {resetting && (
                    <p>
                        {name(resetting)} ({resetting.email}) gets 10 more tries
                        to view their result.
                    </p>
                )}
            </ContentDialog>
            <p role="status">{feedback}</p>
        </div>
    );
}
