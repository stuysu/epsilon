import { useSheet } from "./useSheet";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import SelectField from "../../../components/ui/input/SelectField";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import MarkdownBody, { DroppedNotice } from "../components/MarkdownBody";
import { useUnsavedPrompt } from "../components/UnsavedPrompt";
import MarkupEditor from "../../../components/markup/MarkupEditor";
import {
    sectionHeading,
    button,
    focus,
    LoadError,
    PageLoading,
} from "../components/common";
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
    uploadApplyImage,
} from "./shared";
import {
    guessDecisionColumn,
    guessIdColumn,
    parseIdPaste,
    readDecisions,
} from "./table";
const plural = (count: number, one: string, many = `${one}s`) =>
    `${count} ${count === 1 ? one : many}`;
function DecisionImport({
    onUse,
}: {
    onUse: (accepted: string[], rejected: string[]) => void;
}) {
    const [idColumn, setIdColumn] = useState("");
    const [decisionColumn, setDecisionColumn] = useState("");
    const { table, text, load, read, fileError, setHeader } = useSheet(() => {
        setIdColumn("");
        setDecisionColumn("");
    });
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
    return (
        <details className="group rounded-xl border border-divider bg-layer-1">
            <summary
                className={`flex cursor-pointer list-none items-center gap-3 p-4 sm:px-6 ${focus}`}
            >
                <i
                    className="bx bx-spreadsheet text-2xl text-beige"
                    aria-hidden="true"
                />
                <span className="flex-1">
                    <span className="block font-bold text-typography-1">
                        Import decisions from a spreadsheet
                    </span>
                </span>
                <i
                    className="bx bx-chevron-down text-xl transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                />
            </summary>
            <div className="space-y-5 border-t border-divider p-4 sm:p-6">
                <pre className="overflow-x-auto rounded-lg border border-divider bg-layer-2 px-4 py-3 text-xs leading-relaxed text-typography-2">
                    {
                        "Anonymity ID, Decision\n1A2B3C4D, accepted\n5E6F7A8B, rejected"
                    }
                </pre>
                <label
                    className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-divider px-4 py-2 text-sm font-semibold text-typography-1 hover:bg-layer-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2`}
                >
                    <i className="bx bx-upload text-lg" aria-hidden="true" />
                    Upload CSV
                    <input
                        className="sr-only"
                        type="file"
                        accept=".csv,.tsv,text/csv,text/tab-separated-values"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            if (file) void read(file);
                        }}
                    />
                </label>
                {fileError && (
                    <p role="alert" className="text-red">
                        {fileError}
                    </p>
                )}
                <TextField
                    label="Or paste from your sheet"
                    value={text}
                    multiline
                    rows={4}
                    fullWidth
                    onChange={(event) => load(event.target.value)}
                />
                {table.headers.length > 0 && (
                    <>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={table.hasHeader}
                                onChange={(event) =>
                                    setHeader(event.target.checked)
                                }
                            />
                            First row contains headers
                        </label>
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
    const { busy, run } = useAction({ notify: true });
    const a = parseIdPaste(accepted);
    const r = parseIdPaste(rejected);
    const overlap = a.valid.filter((id) => r.valid.includes(id));
    const { application } = useWorkspace();
    const missingMessage =
        (a.valid.length > 0 && !application.acceptance_md?.trim()) ||
        (r.valid.length > 0 && !application.rejection_md?.trim());
    const ready =
        !missingMessage &&
        a.valid.length + r.valid.length > 0 &&
        !a.invalid.length &&
        !r.invalid.length &&
        !overlap.length;
    return (
        <section
            aria-labelledby="left-out-heading"
            className="space-y-4 rounded-xl border border-divider p-5"
        >
            <h3 id="left-out-heading" className={`${sectionHeading}`}>
                Add decisions for IDs left out
            </h3>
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
            {missingMessage && (
                <p role="alert">
                    This decision has no published message. Contact a site admin
                    before adding it.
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
                                                "decision message":
                                                    "A message is required for each new decision.",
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
                    {plural(r.valid.length, "ID")} rejected. Added decisions
                    can’t be removed.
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
    // remounts the editors when messages are replaced from outside
    const [editorKey, setEditorKey] = useState(0);
    const [confirm, setConfirm] = useState(false);
    const [confirmationVersion, setConfirmationVersion] = useState("");
    const [typed, setTyped] = useState("");
    // tracked apart, since the two parts are saved separately
    const [savedIds, setSavedIds] = useState(JSON.stringify(["", ""]));
    const [savedMessages, setSavedMessages] = useState(() =>
        JSON.stringify([application.acceptance_md, application.rejection_md]),
    );
    // what this page last loaded or saved, so a co-reviewer's save isn't overwritten
    const [savedAt, setSavedAt] = useState(application.results_saved_at);
    const [version, setVersion] = useState(application.updated_at);
    const { busy, run } = useAction({ notify: true });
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
        setEditorKey((key) => key + 1);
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
                    : undecided.length
                      ? `${plural(undecided.length, "submitted ID")} ${undecided.length === 1 ? "has" : "have"} no decision. Give each one a decision first.`
                      : a.valid.length && !acceptance.trim()
                        ? "Write the acceptance message first."
                        : r.valid.length && !rejection.trim()
                          ? "Write the rejection message first."
                          : "";
    // nothing entered yet: the empty lists already say so
    const nothingEntered = !released && total === 0;
    const shownReason =
        nothingEntered &&
        application.status !== "draft" &&
        application.status !== "open" &&
        application.status !== "archived"
            ? ""
            : releaseReason;
    const revision = JSON.stringify([
        savedAt,
        version,
        ids,
        messages,
        application.title,
    ]);
    const titleMatches =
        !dirty &&
        !invalid &&
        revision === confirmationVersion &&
        typed.trim().toLowerCase() === application.title.trim().toLowerCase();
    // decisions first: they're what students get, and the RPC is all or nothing
    const save = () =>
        run(async () => {
            if (invalid)
                throw new ActionError(
                    "Fix invalid or overlapping IDs before saving.",
                );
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
    const unsavedPrompt = useUnsavedPrompt(
        dirty,
        save,
        JSON.stringify([ids, messages]),
    );
    if (query.loading) return <PageLoading />;
    if (query.error) return <LoadError retry={query.reload} />;
    const actionBar = (top: boolean) => (
        <div className="flex flex-wrap items-center justify-center gap-3">
            <AsyncButton disabled={busy || invalid || !dirty} onClick={save}>
                Save results
            </AsyncButton>
            <AsyncButton
                disabled={busy || nothingEntered || Boolean(releaseReason)}
                aria-describedby={
                    shownReason && top ? "release-reason" : undefined
                }
                onClick={() => {
                    setConfirmationVersion(revision);
                    setTyped("");
                    setConfirm(true);
                }}
            >
                Release results
            </AsyncButton>
            {shownReason && top && (
                <p
                    id="release-reason"
                    className="w-full text-center text-sm text-yellow"
                >
                    {shownReason}
                </p>
            )}
            {top && application.status === "open" && (
                <Link
                    className={button}
                    to={`/apply/admin/${application.id}/edit`}
                >
                    Go to Edit
                </Link>
            )}
        </div>
    );
    return (
        <div className="space-y-6">
            {unsavedPrompt}
            {released && (
                <p
                    role="status"
                    className="rounded-xl border border-divider p-5"
                >
                    Results have been released, so they can’t change.
                </p>
            )}
            {!released && actionBar(true)}
            {(
                [
                    [
                        "Accepted",
                        accepted,
                        setAccepted,
                        "Message to accepted students",
                        acceptance,
                        setAcceptance,
                    ],
                    [
                        "Rejected",
                        rejected,
                        setRejected,
                        "Message to rejected students",
                        rejection,
                        setRejection,
                    ],
                ] as const
            ).map(([heading, ids, setIds, label, value, set]) => (
                <section
                    key={heading}
                    aria-labelledby={`${heading}-heading`}
                    className="space-y-5 rounded-xl border border-divider bg-layer-1 p-5 sm:p-6"
                >
                    <h3
                        id={`${heading}-heading`}
                        className="flex items-center gap-2 text-lg font-bold text-typography-1"
                    >
                        <i
                            className={`bx ${heading === "Accepted" ? "bx-check-circle text-green" : "bx-x-circle text-red"} text-2xl`}
                            aria-hidden="true"
                        />
                        {heading}
                    </h3>
                    <IdListField
                        label="Anonymity IDs"
                        value={ids}
                        onChange={setIds}
                        readOnly={released}
                    />
                    <div>
                        <p className="mb-2 text-sm font-semibold text-typography-1">
                            {label}
                        </p>
                        {released ? (
                            <div className="rounded-xl border border-divider p-5">
                                <MarkdownBody>{value}</MarkdownBody>
                            </div>
                        ) : (
                            <div key={`${label}-${editorKey}`}>
                                <MarkupEditor
                                    rich
                                    uploadImage={uploadApplyImage}
                                    tall
                                    ariaLabel={label}
                                    markdown={value}
                                    onChange={set}
                                />
                                <DroppedNotice markdown={value} />
                            </div>
                        )}
                    </div>
                </section>
            ))}
            {!released && unknownIds.length > 0 && submittedIds.size > 0 && (
                <p role="note" className="break-words text-yellow">
                    {`${unknownIds.length} ID${unknownIds.length === 1 ? " was" : "s were"} never imported as submitted: ${unknownIds.join(", ")}. Check for typos.`}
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
            {!released && (
                <DecisionImport
                    onUse={(acceptedIds, rejectedIds) => {
                        setAccepted(acceptedIds.join("\n"));
                        setRejected(rejectedIds.join("\n"));
                    }}
                />
            )}
            {!released && dirty && actionBar(false)}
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
                                        {
                                            p_application_id: application.id,
                                            p_expected_saved_at: savedAt,
                                            p_expected_updated_at: version,
                                        },
                                        {
                                            "results changed before release":
                                                "The results or application changed. Reload and review the latest version before releasing.",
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
                            Release results
                        </AsyncButton>
                    </>
                }
            >
                <p className="mb-3">
                    {confirmationVersion !== revision && (
                        <strong role="alert">
                            Results changed. Close this dialog and review them
                            again.{" "}
                        </strong>
                    )}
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
