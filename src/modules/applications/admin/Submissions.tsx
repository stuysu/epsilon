import { useSheet } from "./useSheet";
import { useCallback, useMemo, useRef, useState } from "react";
import MarkupEditor from "../../../components/markup/MarkupEditor";
import SelectField from "../../../components/ui/input/SelectField";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ItemList from "../../../components/ui/lists/ItemList";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import { longDate } from "../lib/local";
import {
    sectionHeading,
    button,
    focus,
    LoadError,
    PageLoading,
} from "../components/common";
import { guessIdColumn, hasLink, parseIdPaste } from "./table";
import { Timeline, TimelineItem } from "../components/Timeline";
import {
    ActionError,
    fetchAll,
    IdListField,
    rpc,
    TextField,
    useAction,
    useAdminLoad,
    useWorkspace,
    uploadApplyImage,
} from "./shared";
const kindLabels = {
    submitted: "Application Submitted",
    additional_info: "Additional Information Submitted",
    review: "Review in Progress",
    action_needed: "Action Needed",
    status_update: "An Update to Your Application",
};
type Kind = keyof typeof kindLabels;
const importKinds: Kind[] = ["submitted", "additional_info", "review"];
const messageKinds: Kind[] = ["action_needed", "status_update"];
type Event = {
    id: number;
    anonymity_id: string | null;
    kind: Kind;
    title: string;
    body_md: string;
    created_at: string;
};
type Report = {
    inserted: number;
    event_ids: number[];
    invalid: string[];
    duplicates_in_input: number;
    already_imported?: number;
};
const options = (kinds: Kind[]) =>
    kinds.map((value) => ({ value, label: kindLabels[value] }));
function reportText(report: Report, message = false) {
    const parts = [
        message
            ? `Sent to ${report.inserted} ${report.inserted === 1 ? "ID" : "IDs"}`
            : `${report.inserted} added`,
    ];
    if (report.already_imported)
        parts.push(`${report.already_imported} already imported`);
    if (report.duplicates_in_input)
        parts.push(`${report.duplicates_in_input} repeated in the list`);
    if (report.invalid.length) parts.push(`${report.invalid.length} invalid`);
    return `${parts.join(", ")}.`;
}
const LINK_MESSAGE =
    "Messages to specific IDs can’t include links, since a link could identify the student. Use a broadcast instead.";
const IMPORT_ERRORS = {
    "can’t include links": LINK_MESSAGE,
    "can't include links": LINK_MESSAGE,
};
type LastImport = {
    kind: Kind;
    title: string;
    eventIds: number[];
    inserted: number;
};
// reads the response sheet's CSV export and finds the Anonymity ID column
function SheetImport({
    onIds,
}: {
    onIds: (ids: string[], column: string) => void;
}) {
    const [column, setColumn] = useState<string>("");
    const { table, text, load, read, fileError, setHeader } = useSheet(() => {
        setColumn("");
    });
    const { headers, rows } = table;
    const guess = useMemo(() => guessIdColumn(table), [table]);
    const index = column === "" ? guess : Number(column);
    const values =
        index >= 0 ? rows.map((row) => (row[index] ?? "").trim()) : [];
    const parsed = parseIdPaste(values.join("\n"));
    return (
        <div className="space-y-4">
            <label className="block space-y-2">
                <span className="text-sm">Response sheet file (CSV)</span>
                <input
                    className="block max-w-full text-sm text-typography-1"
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
                label="Or paste the CSV or sheet cells"
                value={text}
                multiline
                rows={4}
                fullWidth
                onChange={(event) => load(event.target.value)}
            />
            {headers.length > 0 && (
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
                    <SelectField
                        label="Anonymity ID column"
                        value={index >= 0 ? String(index) : ""}
                        onChange={setColumn}
                        options={headers.map((header, position) => ({
                            value: String(position),
                            label: header || `Column ${position + 1}`,
                        }))}
                        fullWidth
                    />
                    <p aria-live="polite" className="text-sm">
                        {table.hasHeader
                            ? "First row read as the header. "
                            : "No header row found. "}
                        {rows.length} responses: {parsed.valid.length} valid
                        IDs, {parsed.invalid.length} invalid
                        {parsed.valid.length > 0 &&
                            `. First few: ${parsed.valid.slice(0, 8).join(", ")}${parsed.valid.length > 8 ? "…" : ""}`}
                    </p>
                    {parsed.invalid.length > 0 && (
                        <p className="break-words text-yellow">
                            Invalid: {parsed.invalid.slice(0, 20).join(", ")}
                            {parsed.invalid.length > 20 ? "…" : ""}
                        </p>
                    )}
                    <button
                        type="button"
                        className={button}
                        disabled={!parsed.valid.length}
                        onClick={() =>
                            onIds(parsed.valid, headers[index] ?? "")
                        }
                    >
                        Use{" "}
                        {parsed.valid.length === 1
                            ? "this ID"
                            : `these ${parsed.valid.length} IDs`}
                    </button>
                </>
            )}
        </div>
    );
}
// why a button is unavailable, read out with it
function Reason({ id, children }: { id: string; children: string }) {
    if (!children) return null;
    return (
        <p id={id} className="text-sm text-typography-2">
            {children}
        </p>
    );
}

// what the student sees; their email only names the application and links here
function MessagePreview({
    appTitle,
    title,
    body,
    highlight = false,
    broadcast = false,
}: {
    appTitle: string;
    title: string;
    body: string;
    highlight?: boolean;
    broadcast?: boolean;
}) {
    if (!title.trim()) return null;
    return (
        <details className="group rounded-lg border border-divider">
            <summary
                className={`flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 font-semibold text-typography-1 ${focus}`}
            >
                <i
                    className="bx bx-chevron-right text-lg text-typography-2 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                    aria-hidden="true"
                />
                Preview
            </summary>
            <div className="space-y-5 border-t border-divider p-4">
                <div className="space-y-1 text-sm">
                    <p className="text-xs font-semibold uppercase tracking-wide text-typography-2">
                        Email
                    </p>
                    <p className="text-typography-1">
                        Update on your application: {appTitle}
                    </p>
                </div>
                <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-typography-2">
                        On Epsilon
                    </p>
                    <Timeline>
                        <TimelineItem
                            date={new Date().toISOString()}
                            title={title.trim()}
                            body={body.trim() || undefined}
                            tag={
                                broadcast ? "Sent to all applicants" : undefined
                            }
                            highlight={highlight}
                        />
                    </Timeline>
                </div>
            </div>
        </details>
    );
}

export default function Submissions({ onChange }: { onChange: () => void }) {
    const { application } = useWorkspace();
    const [raw, setRaw] = useState("");
    const [source, setSource] = useState<"paste" | "sheet">("paste");
    const importForm = useRef<HTMLFormElement>(null);
    const [kind, setKind] = useState<Kind>("submitted");
    const [title, setTitle] = useState(kindLabels.submitted);
    const [body, setBody] = useState("");
    const [messageIds, setMessageIds] = useState("");
    const [messageKind, setMessageKind] = useState<Kind>("action_needed");
    const [messageTitle, setMessageTitle] = useState(kindLabels.action_needed);
    const [messageBody, setMessageBody] = useState("");
    const [broadcastTitle, setBroadcastTitle] = useState("");
    const [broadcastBody, setBroadcastBody] = useState("");
    // bumped to clear the editors after sending
    const [broadcastSent, setBroadcastSent] = useState(0);
    const [sent, setSent] = useState(0);
    const [confirmBroadcast, setConfirmBroadcast] = useState(false);
    const [deleting, setDeleting] = useState<Event | null>(null);
    const [report, setReport] = useState<Report | null>(null);
    const [messageReport, setMessageReport] = useState<Report | null>(null);
    const [lastImport, setLastImport] = useState<LastImport | null>(null);
    const [leftover, setLeftover] = useState<string[]>([]);
    const [confirmUndo, setConfirmUndo] = useState(false);
    const { busy, run } = useAction({ notify: true });
    const loader = useCallback(
        () =>
            fetchAll<Event>((from, to) =>
                supabase
                    .from("application_events")
                    .select("id,anonymity_id,kind,title,body_md,created_at")
                    .eq("application_id", application.id)
                    .order("created_at", { ascending: false })
                    .order("id", { ascending: false })
                    .range(from, to),
            ),
        [application.id],
    );
    const events = useAdminLoad(loader);
    const refresh = () => {
        events.reload();
        onChange();
    };
    const importIds = (
        ids: string[],
        eventKind: Kind,
        eventTitle: string,
        eventBody: string,
        done: (report: Report) => void,
        message = false,
    ) => {
        let result: Report | null = null;
        return run(
            async () => {
                if (hasLink(`${eventTitle} ${eventBody}`))
                    throw new ActionError(LINK_MESSAGE);
                result = (await rpc(
                    "import_application_ids",
                    {
                        p_application_id: application.id,
                        p_ids: ids,
                        p_kind: eventKind,
                        p_title: eventTitle,
                        p_body_md: eventBody,
                    },
                    IMPORT_ERRORS,
                )) as Report;
                done(result);
                refresh();
            },
            () =>
                result && result.inserted === 0
                    ? `Nothing new: ${reportText(result)}`
                    : result
                      ? reportText(result, message)
                      : "Done.",
        );
    };
    const pastedIds = parseIdPaste(raw);
    const pasted = pastedIds.valid;
    const messageRevision = useRef(0);
    const targeted = parseIdPaste(messageIds).valid;
    const importLink = hasLink(`${title} ${body}`);
    const messageLink = hasLink(`${messageTitle} ${messageBody}`);
    const undoImport = (last: LastImport) => {
        let removed = 0;
        return run(
            async () => {
                try {
                    // short chunks keep the request URL small
                    for (let i = 0; i < last.eventIds.length; i += 200) {
                        const { data, error } = await supabase
                            .from("application_events")
                            .delete()
                            .eq("application_id", application.id)
                            .in("id", last.eventIds.slice(i, i + 200))
                            .select("id");
                        if (error)
                            throw new ActionError(
                                removed
                                    ? `Only ${removed} entries were removed before an error. Reload and check the list.`
                                    : "Nothing was removed. Try again.",
                            );
                        removed += data?.length ?? 0;
                    }
                    setLastImport(null);
                    setReport(null);
                } finally {
                    refresh();
                }
            },
            () =>
                `Import undone: ${removed} ${removed === 1 ? "entry" : "entries"} removed.`,
        );
    };
    const list = events.data ?? [];
    const imported = list.filter(
        (event) => event.anonymity_id && importKinds.includes(event.kind),
    );
    const messages = list.filter(
        (event) => event.anonymity_id && messageKinds.includes(event.kind),
    );
    const broadcasts = list.filter((event) => !event.anonymity_id);
    const eventTable = (rows: Event[], label: string, showId: boolean) => (
        <div
            className="relative max-h-96 overflow-auto rounded-xl border border-divider"
            role="region"
            aria-label={label}
            tabIndex={0}
        >
            <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="sticky top-0 bg-layer-2">
                    <tr>
                        {showId && (
                            <th className="p-3" scope="col">
                                ID
                            </th>
                        )}
                        <th className="p-3" scope="col">
                            Kind
                        </th>
                        <th className="p-3" scope="col">
                            Title
                        </th>
                        <th className="p-3" scope="col">
                            Added
                        </th>
                        <th className="p-3" scope="col">
                            <span className="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((event) => (
                        <tr key={event.id} className="border-t border-divider">
                            {showId && (
                                <td className="p-3 font-mono">
                                    {event.anonymity_id}
                                </td>
                            )}
                            <td className="p-3">{kindLabels[event.kind]}</td>
                            <td className="p-3">{event.title}</td>
                            <td className="whitespace-nowrap p-3">
                                {longDate(event.created_at)}
                            </td>
                            <td className="p-3 text-right">
                                <button
                                    type="button"
                                    className={button}
                                    disabled={busy}
                                    onClick={() => setDeleting(event)}
                                >
                                    Delete
                                    <span className="sr-only">
                                        {" "}
                                        {event.anonymity_id ?? event.title}
                                    </span>
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
    return (
        <div className="space-y-8 scroll-mt-28" id="submissions">
            <ItemList height="auto" title="Import IDs" icon="bx-import">
                <form
                    ref={importForm}
                    className="space-y-6 p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void importIds(pasted, kind, title, body, (result) => {
                            setReport(result);
                            // invalid IDs stay in the box to fix
                            setRaw((current) =>
                                current === raw
                                    ? pastedIds.invalid.join("\n")
                                    : current,
                            );
                            setLeftover(pastedIds.invalid);
                            setLastImport(
                                result.inserted > 0
                                    ? {
                                          kind,
                                          title,
                                          eventIds: result.event_ids,
                                          inserted: result.inserted,
                                      }
                                    : null,
                            );
                        });
                    }}
                >
                    <div
                        role="group"
                        aria-label="Where the IDs come from"
                        className="grid grid-cols-2 gap-1 rounded-xl border border-divider bg-layer-2 p-1 sm:inline-grid"
                    >
                        {(
                            [
                                ["paste", "Paste IDs"],
                                ["sheet", "Response sheet"],
                            ] as const
                        ).map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={source === value}
                                className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${focus} ${
                                    source === value
                                        ? "bg-layer-1 text-typography-1 shadow"
                                        : "text-typography-2 hover:text-typography-1"
                                }`}
                                onClick={() => setSource(value)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    {source === "sheet" && (
                        <SheetImport
                            onIds={(ids) => {
                                setRaw(ids.join("\n"));
                                setSource("paste");
                                // the button that was focused is gone now
                                setTimeout(() =>
                                    importForm.current
                                        ?.querySelector("textarea")
                                        ?.focus(),
                                );
                            }}
                        />
                    )}
                    {source === "paste" && (
                        <IdListField
                            label="Anonymity IDs"
                            value={raw}
                            onChange={setRaw}
                        />
                    )}
                    <SelectField
                        label="Event"
                        value={kind}
                        onChange={(value) => {
                            const next = value as Kind;
                            setKind(next);
                            setTitle(kindLabels[next]);
                        }}
                        options={options(importKinds)}
                        fullWidth
                    />
                    <TextField
                        label="Event title"
                        value={title}
                        maxLength={200}
                        required
                        fullWidth
                        onChange={(event) => setTitle(event.target.value)}
                    />
                    <div>
                        <MarkupEditor
                            rich

                            tall
                            label="Event message (optional)"
                            markdown={body}
                            onChange={setBody}
                        />
                        {importLink && (
                            <p className="mt-1 text-xs text-red">
                                {LINK_MESSAGE}
                            </p>
                        )}
                    </div>
                    <AsyncButton
                        type="submit"
                        aria-describedby="import-reason"
                        disabled={
                            busy ||
                            !pasted.length ||
                            !title.trim() ||
                            importLink
                        }
                    >
                        {pasted.length === 1
                            ? "Import 1 ID"
                            : pasted.length
                              ? `Import ${pasted.length} IDs`
                              : "Import IDs"}
                    </AsyncButton>
                    <Reason id="import-reason">
                        {!pasted.length
                            ? "Paste at least one valid Anonymity ID to import."
                            : !title.trim()
                              ? "Add an event title to import."
                              : ""}
                    </Reason>
                    <div role="status" className="space-y-2">
                        {report && <p>Last import: {reportText(report)}</p>}
                        {report && leftover.length > 0 && (
                            <p className="break-words text-yellow">
                                Not imported, left in the box to fix:{" "}
                                {leftover.join(", ")}
                            </p>
                        )}
                    </div>
                    {lastImport && (
                        <button
                            type="button"
                            className={button}
                            disabled={busy}
                            onClick={() => setConfirmUndo(true)}
                        >
                            Undo last import ({lastImport.inserted} added)
                        </button>
                    )}
                </form>
            </ItemList>
            <ItemList
                height="auto"
                title="Message Specific Applicants"
                icon="bx-message-square-dots"
            >
                <form
                    className="space-y-6 p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        const submittedRevision = messageRevision.current;
                        void importIds(
                            targeted,
                            messageKind,
                            messageTitle,
                            messageBody,
                            (result) => {
                                setMessageReport(result);
                                if (
                                    submittedRevision !==
                                    messageRevision.current
                                )
                                    return;
                                setMessageIds("");
                                setMessageBody("");
                                setSent((n) => n + 1);
                            },
                            true,
                        );
                    }}
                >
                    <IdListField
                        label="Send to these Anonymity IDs"
                        value={messageIds}
                        onChange={(value) => {
                            messageRevision.current++;
                            setMessageIds(value);
                        }}
                    />
                    <SelectField
                        label="Message type"
                        value={messageKind}
                        onChange={(value) => {
                            const next = value as Kind;
                            messageRevision.current++;
                            setMessageKind(next);
                            setMessageTitle(kindLabels[next]);
                        }}
                        options={options(messageKinds)}
                        fullWidth
                    />
                    <TextField
                        label="Message title"
                        value={messageTitle}
                        maxLength={200}
                        required
                        fullWidth
                        onChange={(event) => {
                            messageRevision.current++;
                            setMessageTitle(event.target.value);
                        }}
                    />
                    <div>
                        <MarkupEditor
                            rich

                            tall
                            key={`message-${sent}`}
                            label="Message"
                            markdown={messageBody}
                            onChange={(value) => {
                                messageRevision.current++;
                                setMessageBody(value);
                            }}
                        />
                        <p
                            className={`mt-1 text-xs ${messageLink ? "text-red" : "text-typography-2"}`}
                        >
                            {messageLink ? LINK_MESSAGE : ""}
                        </p>
                    </div>
                    <MessagePreview
                        appTitle={application.title}
                        title={messageTitle}
                        body={messageBody}
                        highlight={messageKind === "action_needed"}
                    />
                    <AsyncButton
                        type="submit"
                        aria-describedby="message-reason"
                        disabled={
                            busy ||
                            !targeted.length ||
                            !messageTitle.trim() ||
                            messageLink
                        }
                    >
                        {messageKind === "action_needed"
                            ? "Send action needed"
                            : "Send update"}
                        {targeted.length
                            ? ` to ${targeted.length} ${targeted.length === 1 ? "ID" : "IDs"}`
                            : ""}
                    </AsyncButton>
                    <Reason id="message-reason">
                        {!targeted.length
                            ? "Paste at least one valid Anonymity ID to send."
                            : !messageTitle.trim()
                              ? "Add a message title to send."
                              : ""}
                    </Reason>
                    {messageReport && (
                        <p role="status">
                            Last message: {reportText(messageReport, true)}
                        </p>
                    )}
                </form>
            </ItemList>
            <ItemList
                height="auto"
                title="Broadcast Update"
                icon="bx-broadcast"
            >
                <form
                    className="space-y-6 p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setConfirmBroadcast(true);
                    }}
                >
                    <TextField
                        label="Broadcast title"
                        required
                        maxLength={200}
                        value={broadcastTitle}
                        fullWidth
                        onChange={(event) =>
                            setBroadcastTitle(event.target.value)
                        }
                    />
                    <MarkupEditor
                        rich
                        uploadImage={uploadApplyImage}
                        tall
                        key={`broadcast-${broadcastSent}`}
                        label="Broadcast message"
                        markdown={broadcastBody}
                        onChange={setBroadcastBody}
                    />
                    <MessagePreview
                        appTitle={application.title}
                        title={broadcastTitle}
                        body={broadcastBody}
                        broadcast
                    />
                    <AsyncButton
                        type="submit"
                        aria-describedby="broadcast-reason"
                        disabled={busy || !broadcastTitle.trim()}
                    >
                        Post broadcast
                    </AsyncButton>
                    <Reason id="broadcast-reason">
                        {broadcastTitle.trim()
                            ? ""
                            : "Add a broadcast title to post."}
                    </Reason>
                </form>
            </ItemList>
            <section className="space-y-4" aria-labelledby="posted-heading">
                <h3 id="posted-heading" className={`${sectionHeading}`}>
                    Past Updates
                </h3>
                {events.loading ? (
                    <PageLoading />
                ) : events.error && !events.data ? (
                    <LoadError retry={events.reload} />
                ) : (
                    <>
                        <details open={imported.length <= 20} className="group">
                            <summary
                                className={`flex cursor-pointer list-none items-center gap-2 py-1 font-semibold text-typography-1 ${focus}`}
                            >
                                <i
                                    className="bx bx-chevron-right text-lg text-typography-2 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                                    aria-hidden="true"
                                />
                                Imported IDs ({imported.length})
                            </summary>
                            <div className="mt-3">
                                {imported.length ? (
                                    eventTable(imported, "Imported IDs", true)
                                ) : (
                                    <p>No IDs imported yet.</p>
                                )}
                            </div>
                        </details>
                        <details open={messages.length <= 20} className="group">
                            <summary
                                className={`flex cursor-pointer list-none items-center gap-2 py-1 font-semibold text-typography-1 ${focus}`}
                            >
                                <i
                                    className="bx bx-chevron-right text-lg text-typography-2 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                                    aria-hidden="true"
                                />
                                Messages to specific IDs ({messages.length})
                            </summary>
                            <div className="mt-3">
                                {messages.length ? (
                                    eventTable(
                                        messages,
                                        "Messages to specific IDs",
                                        true,
                                    )
                                ) : (
                                    <p>No messages sent yet.</p>
                                )}
                            </div>
                        </details>
                        <details open className="group">
                            <summary
                                className={`flex cursor-pointer list-none items-center gap-2 py-1 font-semibold text-typography-1 ${focus}`}
                            >
                                <i
                                    className="bx bx-chevron-right text-lg text-typography-2 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                                    aria-hidden="true"
                                />
                                Broadcasts ({broadcasts.length})
                            </summary>
                            <div className="mt-3">
                                {broadcasts.length ? (
                                    eventTable(broadcasts, "Broadcasts", false)
                                ) : (
                                    <p>No broadcasts yet.</p>
                                )}
                            </div>
                        </details>
                    </>
                )}
            </section>
            <ContentDialog
                title="Post this broadcast?"
                open={confirmBroadcast}
                onClose={() => setConfirmBroadcast(false)}
                actions={
                    <>
                        <button
                            type="button"
                            className={button}
                            onClick={() => setConfirmBroadcast(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={busy}
                            onClick={async () => {
                                const posted = await run(async () => {
                                    await rpc("post_application_broadcast", {
                                        p_application_id: application.id,
                                        p_kind: "status_update",
                                        p_title: broadcastTitle,
                                        p_body_md: broadcastBody,
                                    });
                                    setBroadcastTitle("");
                                    setBroadcastBody("");
                                    setBroadcastSent((n) => n + 1);
                                    refresh();
                                }, "Broadcast posted.");
                                if (posted) setConfirmBroadcast(false);
                            }}
                        >
                            Post to everyone
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    <strong className="text-typography-1">
                        {broadcastTitle}
                    </strong>{" "}
                    will show on the status page for everyone who opens{" "}
                    {application.title}. You can delete it later, but people may
                    already have seen it.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Undo the last import?"
                open={confirmUndo && Boolean(lastImport)}
                onClose={() => setConfirmUndo(false)}
                actions={
                    <>
                        <button
                            type="button"
                            className={button}
                            onClick={() => setConfirmUndo(false)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={async () => {
                                if (!lastImport) return;
                                const done = await undoImport(lastImport);
                                if (done) setConfirmUndo(false);
                            }}
                        >
                            Undo import
                        </AsyncButton>
                    </>
                }
            >
                {lastImport && (
                    <p>
                        The {lastImport.inserted} “{lastImport.title}”{" "}
                        {lastImport.inserted === 1 ? "entry" : "entries"} this
                        import added will be deleted. IDs that were already
                        imported before stay as they are.
                    </p>
                )}
            </ContentDialog>
            <ContentDialog
                title="Delete this entry?"
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                actions={
                    <>
                        <button
                            type="button"
                            className={button}
                            onClick={() => setDeleting(null)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={async () => {
                                if (!deleting) return;
                                const removed = await run(async () => {
                                    const { data, error } = await supabase
                                        .from("application_events")
                                        .delete()
                                        .eq("id", deleting.id)
                                        .eq("application_id", application.id)
                                        .select("id");
                                    if (error || !data?.length)
                                        throw new Error();
                                    refresh();
                                }, "Entry deleted.");
                                if (removed) setDeleting(null);
                            }}
                        >
                            Delete entry
                        </AsyncButton>
                    </>
                }
            >
                {deleting && (
                    <p>
                        {deleting.anonymity_id
                            ? `${kindLabels[deleting.kind]} for ${deleting.anonymity_id}`
                            : `The broadcast “${deleting.title}”`}{" "}
                        will no longer show to students. This can’t be undone.
                    </p>
                )}
            </ContentDialog>
        </div>
    );
}
