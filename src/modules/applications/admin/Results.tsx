import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import SelectField from "../../../components/ui/input/SelectField";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import MarkdownBody from "../components/MarkdownBody";
import { button, LoadError, PageLoading } from "../components/common";
import {
    ActionError,
    fetchAll,
    IdListField,
    rpc,
    STALE_MESSAGE,
    TextField,
    useAction,
    useAdminLoad,
    useWorkspace,
} from "./shared";
import {
    guessDecisionColumn,
    guessIdColumn,
    parseIdPaste,
    readDecisions,
    readTable,
} from "./table";
// a reply asked for here can be matched by time to whoever just viewed
const asksForReply = (text: string) =>
    /anonymity\s*id|\bID\b|docs\.google\.com\/forms|forms\.gle|\bform\b|\breply\b|\brespond\b/i.test(
        text,
    );
const plural = (count: number, one: string, many = `${one}s`) =>
    `${count} ${count === 1 ? one : many}`;
function DecisionImport({
    onUse,
}: {
    onUse: (accepted: string[], rejected: string[]) => void;
}) {
    const [text, setText] = useState("");
    const [idColumn, setIdColumn] = useState("");
    const [decisionColumn, setDecisionColumn] = useState("");
    const [fileError, setFileError] = useState("");
    const table = useMemo(() => readTable(text), [text]);
    const idIndex = idColumn === "" ? guessIdColumn(table) : Number(idColumn);
    const decisionIndex =
        decisionColumn === ""
            ? guessDecisionColumn(table, idIndex)
            : Number(decisionColumn);
    const result = readDecisions(table, idIndex, decisionIndex);
    const columns = table.headers.map((header, position) => ({
        value: String(position),
        label: header,
    }));
    const load = (value: string) => {
        setIdColumn("");
        setDecisionColumn("");
        setText(value);
    };
    return (
        <details className="rounded-xl border border-divider p-5">
            <summary className="cursor-pointer text-typography-1">
                Import decisions from a sheet
            </summary>
            <div className="mt-4 space-y-4">
                <p className="text-sm">
                    Use a sheet with an Anonymity ID column and a decision
                    column that says accepted or rejected. Copy the cells and
                    paste them here, or upload a CSV. A header row is optional.
                </p>
                <label className="block space-y-2">
                    <span className="text-sm">Decisions file (CSV)</span>
                    <input
                        className="block max-w-full text-sm text-typography-1"
                        type="file"
                        accept=".csv,.tsv,text/csv,text/tab-separated-values"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (!file) return;
                            if (file.size > 5 * 1024 * 1024) {
                                setFileError("Choose a file under 5 MB.");
                                return;
                            }
                            setFileError("");
                            void file.text().then(load);
                        }}
                    />
                </label>
                {fileError && (
                    <p role="alert" className="text-red">
                        {fileError}
                    </p>
                )}
                <TextField
                    label="Or paste the decisions"
                    value={text}
                    multiline
                    rows={4}
                    fullWidth
                    onChange={(event) => load(event.target.value)}
                />
                {table.headers.length > 0 && (
                    <>
                        <div className="grid gap-4 sm:grid-cols-2">
                            <SelectField
                                label="Anonymity ID column"
                                value={idIndex >= 0 ? String(idIndex) : ""}
                                onChange={setIdColumn}
                                options={columns}
                                fullWidth
                            />
                            <SelectField
                                label="Decision column"
                                value={
                                    decisionIndex >= 0
                                        ? String(decisionIndex)
                                        : ""
                                }
                                onChange={setDecisionColumn}
                                options={columns}
                                fullWidth
                            />
                        </div>
                        <div aria-live="polite" className="space-y-2 text-sm">
                            <p>
                                {table.hasHeader
                                    ? "First row read as the header. "
                                    : ""}
                                {result.accepted.length} accepted,{" "}
                                {result.rejected.length} rejected.
                            </p>
                            {result.invalid.length > 0 && (
                                <p className="break-words text-yellow">
                                    Not valid IDs, skipped:{" "}
                                    {result.invalid.join(", ")}
                                </p>
                            )}
                            {result.unclear.length > 0 && (
                                <p className="break-words text-yellow">
                                    No clear decision, skipped:{" "}
                                    {result.unclear
                                        .map(
                                            (row) =>
                                                `${row.id} (“${row.value || "blank"}”)`,
                                        )
                                        .join(", ")}
                                </p>
                            )}
                            {result.conflicts.length > 0 && (
                                <p className="break-words text-yellow">
                                    Listed as both accepted and rejected,
                                    skipped: {result.conflicts.join(", ")}
                                </p>
                            )}
                        </div>
                        <button
                            type="button"
                            className={button}
                            disabled={
                                !result.accepted.length &&
                                !result.rejected.length
                            }
                            onClick={() =>
                                onUse(result.accepted, result.rejected)
                            }
                        >
                            Fill the lists with these decisions
                        </button>
                        <p className="text-sm">
                            This replaces both lists above. Nothing is saved
                            until you choose Save results.
                        </p>
                    </>
                )}
            </div>
        </details>
    );
}
// owners only: decisions for IDs that were left out of a release
function AddLeftOut({
    applicationId,
    undecided,
    onDone,
}: {
    applicationId: number;
    undecided: string[];
    onDone: () => void;
}) {
    const [accepted, setAccepted] = useState("");
    const [rejected, setRejected] = useState("");
    const [confirm, setConfirm] = useState(false);
    const [report, setReport] = useState("");
    const { busy, run } = useAction();
    const a = parseIdPaste(accepted);
    const r = parseIdPaste(rejected);
    const overlap = a.valid.filter((id) => r.valid.includes(id));
    const ready =
        a.valid.length + r.valid.length > 0 &&
        !a.invalid.length &&
        !r.invalid.length &&
        !overlap.length;
    return (
        <section
            aria-labelledby="left-out-heading"
            className="space-y-4 rounded-xl border border-divider p-5"
        >
            <h3 id="left-out-heading" className="text-xl">
                Add decisions for IDs left out
            </h3>
            <p>
                For submitted IDs that got no decision before release. This only
                adds decisions for IDs that have none. It never changes a
                decision that was already released.
            </p>
            {undecided.length > 0 ? (
                <p className="break-words text-yellow">
                    {plural(undecided.length, "submitted ID")} with no decision:{" "}
                    {undecided.join(", ")}
                </p>
            ) : (
                <p>Every submitted ID has a decision.</p>
            )}
            <div className="grid gap-6 sm:grid-cols-2">
                <IdListField
                    label="IDs to accept"
                    value={accepted}
                    onChange={setAccepted}
                />
                <IdListField
                    label="IDs to reject"
                    value={rejected}
                    onChange={setRejected}
                />
            </div>
            {overlap.length > 0 && (
                <p role="alert" className="break-words text-red">
                    IDs appear in both lists: {overlap.join(", ")}
                </p>
            )}
            <AsyncButton
                disabled={busy || !ready}
                onClick={() => setConfirm(true)}
            >
                Add decisions
            </AsyncButton>
            <p role="status">{report}</p>
            <ContentDialog
                title="Add these decisions?"
                open={confirm}
                onClose={() => setConfirm(false)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setConfirm(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={busy}
                            onClick={async () => {
                                let added = 0;
                                let kept = 0;
                                const done = await run(
                                    async () => {
                                        const result = (await rpc(
                                            "add_released_results",
                                            {
                                                p_application_id: applicationId,
                                                p_accepted: a.valid,
                                                p_rejected: r.valid,
                                            },
                                            {
                                                "application owner required":
                                                    "Only the application’s owner can add decisions after release.",
                                                "results not released":
                                                    "Results aren’t released yet. Use the lists above instead.",
                                                overlap:
                                                    "An ID is in both lists. Keep it in one.",
                                            },
                                        )) as {
                                            added: number;
                                            already_decided: number;
                                        };
                                        added = result.added;
                                        kept = result.already_decided;
                                    },
                                    () => `${plural(added, "decision")} added.`,
                                );
                                if (!done) return;
                                setConfirm(false);
                                setAccepted("");
                                setRejected("");
                                setReport(
                                    `${plural(added, "decision")} added.` +
                                        (kept
                                            ? ` ${plural(kept, "ID")} already had a decision and kept it.`
                                            : ""),
                                );
                                onDone();
                            }}
                        >
                            Add decisions
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    {plural(a.valid.length, "ID")} will be accepted and{" "}
                    {plural(r.valid.length, "ID")} rejected, and those students
                    can see their result right away. IDs that already have a
                    decision keep it. Added decisions can’t be removed.
                </p>
            </ContentDialog>
        </section>
    );
}
export default function Results() {
    const { application, reload, owner } = useWorkspace();
    const loader = useCallback(async () => {
        // read before the rows, so a save in between still conflicts
        const saved = await supabase
            .from("applications")
            .select("results_saved_at")
            .eq("id", application.id)
            .single();
        if (saved.error) throw new Error();
        // saving replaces every row, so a cut-off list would delete decisions
        const [rows, submitted] = await Promise.all([
            fetchAll<{ anonymity_id: string; decision: string }>((from, to) =>
                supabase
                    .from("application_results")
                    .select("anonymity_id,decision")
                    .eq("application_id", application.id)
                    .order("anonymity_id")
                    .range(from, to),
            ),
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
        ]);
        return {
            rows,
            submitted: new Set(submitted.map((row) => row.anonymity_id)),
            savedAt: saved.data.results_saved_at as string | null,
        };
    }, [application.id]);
    const query = useAdminLoad(loader);
    const [accepted, setAccepted] = useState("");
    const [rejected, setRejected] = useState("");
    const [acceptance, setAcceptance] = useState(application.acceptance_md);
    const [rejection, setRejection] = useState(application.rejection_md);
    const [confirm, setConfirm] = useState(false);
    const [typed, setTyped] = useState("");
    // tracked apart, since the two parts are saved separately
    const [savedIds, setSavedIds] = useState("");
    const [savedMessages, setSavedMessages] = useState(() =>
        JSON.stringify([application.acceptance_md, application.rejection_md]),
    );
    // what this page last loaded or saved, so a co-reviewer's save isn't overwritten
    const [savedAt, setSavedAt] = useState(application.results_saved_at);
    const [version, setVersion] = useState(application.updated_at);
    const { busy, run } = useAction();
    useEffect(() => {
        if (query.data) {
            const a = query.data.rows
                .filter((row) => row.decision === "accepted")
                .map((row) => row.anonymity_id)
                .join("\n");
            const r = query.data.rows
                .filter((row) => row.decision === "rejected")
                .map((row) => row.anonymity_id)
                .join("\n");
            // fills the editors once the saved results arrive
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setAccepted(a);
            setRejected(r);
            setSavedIds(JSON.stringify([a, r]));
            setSavedAt(query.data.savedAt);
        }
    }, [query.data]);
    const a = parseIdPaste(accepted);
    const r = parseIdPaste(rejected);
    const overlap = a.valid.filter((id) => r.valid.includes(id));
    const invalid = a.invalid.length + r.invalid.length + overlap.length > 0;
    const ids = JSON.stringify([accepted, rejected]);
    const messages = JSON.stringify([acceptance, rejection]);
    const messagesDirty = messages !== savedMessages;
    const dirty = ids !== savedIds || messagesDirty;
    // takes a co-reviewer's saved messages unless yours are unsaved
    const seen = useRef(application.updated_at);
    useEffect(() => {
        if (messagesDirty || application.updated_at === seen.current) return;
        seen.current = application.updated_at;
        if (application.updated_at === version) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAcceptance(application.acceptance_md);
        setRejection(application.rejection_md);
        setSavedMessages(
            JSON.stringify([
                application.acceptance_md,
                application.rejection_md,
            ]),
        );
        setVersion(application.updated_at);
    }, [application, messagesDirty, version]);
    const released = Boolean(application.results_released_at);
    const total = a.valid.length + r.valid.length;
    const submittedIds = query.data?.submitted ?? new Set<string>();
    // decisions for IDs that never came in as submissions are likely typos
    const unknownIds = [...a.valid, ...r.valid].filter(
        (id) => !submittedIds.has(id),
    );
    const decided = new Set([...a.valid, ...r.valid]);
    const undecided = [...submittedIds].filter((id) => !decided.has(id));
    const releaseReason =
        application.status === "draft" || application.status === "open"
            ? "Close the application first."
            : released
              ? ""
              : application.status === "archived"
                ? "Unarchive the application first."
                : invalid
                  ? "Fix the ID lists first."
                  : dirty
                    ? "Save your changes first."
                    : total === 0
                      ? "Enter results before releasing."
                      : undecided.length
                        ? `${plural(undecided.length, "submitted ID")} ${undecided.length === 1 ? "has" : "have"} no decision. Give each one a decision first.`
                        : a.valid.length && !acceptance.trim()
                          ? "Write the acceptance message first."
                          : r.valid.length && !rejection.trim()
                            ? "Write the rejection message first."
                            : "";
    const replyWarning =
        !released && (asksForReply(acceptance) || asksForReply(rejection));
    const titleMatches =
        typed.trim().toLowerCase() === application.title.trim().toLowerCase();
    // decisions first: they're what students get, and the RPC is all or nothing
    const save = () =>
        run(async () => {
            const idsChanged = ids !== savedIds;
            if (idsChanged) {
                try {
                    const result = (await rpc(
                        "set_application_results",
                        {
                            p_application_id: application.id,
                            p_accepted: a.valid,
                            p_rejected: r.valid,
                            p_expected_saved_at: savedAt,
                        },
                        {
                            "changed by someone else":
                                "Someone else changed these results. Reload to see their changes. Your edits are still here.",
                            "cannot change after release":
                                "Results were released, so they can’t change. Reload to see them.",
                        },
                    )) as { saved_at?: string } | null;
                    if (result?.saved_at) setSavedAt(result.saved_at);
                    reload();
                } catch (error) {
                    if (error instanceof ActionError) throw error;
                    throw new ActionError(
                        "Nothing was saved: the accepted and rejected IDs couldn’t be saved. Try again.",
                    );
                }
                setSavedIds(ids);
            }
            if (messages !== savedMessages) {
                let update = supabase
                    .from("applications")
                    .update({
                        acceptance_md: acceptance,
                        rejection_md: rejection,
                    })
                    .eq("id", application.id);
                if (version) update = update.eq("updated_at", version);
                const { data, error } = await update.select("updated_at");
                if (error)
                    throw new ActionError(
                        idsChanged
                            ? "The IDs were saved, but the messages weren’t. Save again to retry the messages."
                            : "The messages couldn’t be saved. Try again.",
                    );
                if (!data?.length)
                    throw new ActionError(
                        idsChanged
                            ? `The IDs were saved, but the messages weren’t. ${STALE_MESSAGE}`
                            : `${STALE_MESSAGE} Your edits are still here.`,
                    );
                setVersion(data[0].updated_at);
                setSavedMessages(messages);
                // so the workspace (and the next visit here) has the new messages
                reload();
            }
        }, "Results saved.");
    if (query.loading) return <PageLoading />;
    if (query.error) return <LoadError retry={query.reload} />;
    return (
        <div className="space-y-6">
            {released && (
                <p
                    role="status"
                    className="rounded-xl border border-divider p-5"
                >
                    Results have been released, so they can’t change.
                </p>
            )}
            {!released && (
                <DecisionImport
                    onUse={(acceptedIds, rejectedIds) => {
                        setAccepted(acceptedIds.join("\n"));
                        setRejected(rejectedIds.join("\n"));
                    }}
                />
            )}
            <div className="grid gap-6 sm:grid-cols-2">
                <IdListField
                    label="Accepted IDs"
                    value={accepted}
                    onChange={setAccepted}
                    readOnly={released}
                />
                <IdListField
                    label="Rejected IDs"
                    value={rejected}
                    onChange={setRejected}
                    readOnly={released}
                />
            </div>
            {!released && unknownIds.length > 0 && (
                <p role="note" className="break-words text-yellow">
                    {submittedIds.size === 0
                        ? "No submissions have been imported yet, so these IDs can’t be checked against them. Import submitted IDs on the Submissions tab first."
                        : `${unknownIds.length} ID${unknownIds.length === 1 ? " was" : "s were"} never imported as submitted: ${unknownIds.join(", ")}. Check for typos.`}
                </p>
            )}
            {!released && undecided.length > 0 && total > 0 && (
                <p role="note" className="break-words text-yellow">
                    {plural(undecided.length, "submitted ID")} with no decision:{" "}
                    {undecided.join(", ")}
                </p>
            )}
            {overlap.length > 0 && (
                <p role="alert" className="break-words text-red">
                    IDs appear in both lists: {overlap.join(", ")}
                </p>
            )}
            <TextField
                label="Acceptance message (Markdown)"
                value={acceptance}
                fullWidth
                multiline
                rows={5}
                readOnly={released}
                onChange={(event) => setAcceptance(event.target.value)}
            />
            <div className="rounded-xl border border-divider p-5">
                <MarkdownBody showDropped={!released}>
                    {acceptance}
                </MarkdownBody>
            </div>
            <TextField
                label="Rejection message (Markdown)"
                value={rejection}
                fullWidth
                multiline
                rows={5}
                readOnly={released}
                onChange={(event) => setRejection(event.target.value)}
            />
            <div className="rounded-xl border border-divider p-5">
                <MarkdownBody showDropped={!released}>{rejection}</MarkdownBody>
            </div>
            {replyWarning && (
                <p role="note" className="text-yellow">
                    A message mentions an Anonymity ID or asks for a form or a
                    reply. A reply sent right after someone views their result
                    can be matched by time to who viewed it, so the reply may
                    not stay anonymous. Ask only for what you need, and say so
                    in the message.
                </p>
            )}
            {!released && (
                <div className="flex flex-wrap items-center gap-3">
                    <AsyncButton
                        disabled={busy || invalid || !dirty}
                        onClick={save}
                    >
                        Save results
                    </AsyncButton>
                    <AsyncButton
                        disabled={busy || Boolean(releaseReason)}
                        aria-describedby={
                            releaseReason ? "release-reason" : undefined
                        }
                        onClick={() => {
                            setTyped("");
                            setConfirm(true);
                        }}
                    >
                        Release results
                    </AsyncButton>
                    {releaseReason && (
                        <p id="release-reason" className="text-sm text-yellow">
                            {releaseReason}
                        </p>
                    )}
                </div>
            )}
            {released && owner && (
                <AddLeftOut
                    applicationId={application.id}
                    undecided={undecided}
                    onDone={query.reload}
                />
            )}
            {released && !owner && undecided.length > 0 && (
                <p className="break-words">
                    {plural(undecided.length, "submitted ID")} got no decision:{" "}
                    {undecided.join(", ")}. The application’s owner can add
                    decisions for them.
                </p>
            )}
            <ContentDialog
                title="Release application results?"
                open={confirm}
                onClose={() => setConfirm(false)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setConfirm(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={busy || !titleMatches}
                            onClick={() =>
                                run(async () => {
                                    await rpc(
                                        "release_application_results",
                                        { p_application_id: application.id },
                                        {
                                            "enter results before releasing":
                                                "Enter results before releasing.",
                                            "application must be closed":
                                                "Close the application first.",
                                            "submitted IDs have no decision": (
                                                message,
                                            ) => {
                                                const count = Number(
                                                    message.match(/\d+/)?.[0],
                                                );
                                                return `${count ? plural(count, "submitted ID") : "Some submitted IDs"} still ${count === 1 ? "has" : "have"} no decision. Reload, then give each one a decision.`;
                                            },
                                            "write the acceptance message first":
                                                "Write the acceptance message first.",
                                            "write the rejection message first":
                                                "Write the rejection message first.",
                                        },
                                    );
                                    setConfirm(false);
                                    reload();
                                }, "Results released.")
                            }
                        >
                            Confirm release
                        </AsyncButton>
                    </>
                }
            >
                <p className="mb-3">
                    Students will be able to see their decisions:{" "}
                    <strong className="text-typography-1">
                        {a.valid.length} accepted
                    </strong>{" "}
                    and{" "}
                    <strong className="text-typography-1">
                        {r.valid.length} rejected
                    </strong>
                    . Results can’t change after this.
                </p>
                {unknownIds.length > 0 && (
                    <p className="mb-3 text-yellow">
                        {submittedIds.size === 0
                            ? "No submitted IDs were imported, so none of these could be checked."
                            : `${unknownIds.length} ${unknownIds.length === 1 ? "ID was" : "IDs were"} never imported as submitted.`}
                    </p>
                )}
                <p className="mb-5">
                    Type the title,{" "}
                    <strong className="text-typography-1">
                        {application.title}
                    </strong>
                    , to confirm. Capitals don’t matter.
                </p>
                <TextField
                    label="Application title to confirm"
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    fullWidth
                />
            </ContentDialog>
        </div>
    );
}
