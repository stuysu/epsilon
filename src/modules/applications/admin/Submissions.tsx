import { useCallback, useMemo, useRef, useState } from "react";
import SelectField from "../../../components/ui/input/SelectField";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ItemList from "../../../components/ui/lists/ItemList";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import { longDate } from "../lib/local";
import { button, LoadError, PageLoading } from "../components/common";
import { guessIdColumn, hasLink, parseIdPaste, readTable } from "./table";
import {
    ActionError,
    fetchAll,
    IdListField,
    rpc,
    TextField,
    useAction,
    useAdminLoad,
    useWorkspace,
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
function reportText(report: Report) {
    const parts = [`${report.inserted} added`];
    if (report.already_imported)
        parts.push(`${report.already_imported} already imported`);
    if (report.duplicates_in_input)
        parts.push(`${report.duplicates_in_input} repeated in the list`);
    if (report.invalid.length) parts.push(`${report.invalid.length} invalid`);
    return `${parts.join(", ")}.`;
}
const LINK_MESSAGE =
    "Messages sent to specific IDs can’t include links, since a link made for one student could show who they are. Post links as a broadcast update to everyone instead.";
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
    const [text, setText] = useState("");
    const [column, setColumn] = useState<string>("");
    const [fileError, setFileError] = useState("");
    const table = useMemo(() => readTable(text), [text]);
    const { headers, rows } = table;
    const guess = useMemo(() => guessIdColumn(table), [table]);
    const index = column === "" ? guess : Number(column);
    const values =
        index >= 0 ? rows.map((row) => (row[index] ?? "").trim()) : [];
    const parsed = parseIdPaste(values.join("\n"));
    return (
        <div className="space-y-4">
            <p className="text-sm">
                In the form’s Responses tab, open the linked sheet and choose
                File › Download › Comma-separated values. Upload that file,
                paste its contents, or copy the columns straight from the sheet
                and paste them here.
            </p>
            <label className="block space-y-2">
                <span className="text-sm">Response sheet file (CSV)</span>
                <input
                    className="block max-w-full text-sm text-typography-1"
                    type="file"
                    accept=".csv,.tsv,text/csv,text/tab-separated-values"
                    onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        if (file.size > 5 * 1024 * 1024) {
                            setFileError("Choose a CSV file under 5 MB.");
                            return;
                        }
                        setFileError("");
                        void file.text().then((value) => {
                            setColumn("");
                            setText(value);
                        });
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
                onChange={(event) => {
                    setColumn("");
                    setText(event.target.value);
                }}
            />
            {headers.length > 0 && (
                <>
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
export default function Submissions() {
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
    const [confirmBroadcast, setConfirmBroadcast] = useState(false);
    const [deleting, setDeleting] = useState<Event | null>(null);
    const [report, setReport] = useState<Report | null>(null);
    const [messageReport, setMessageReport] = useState<Report | null>(null);
    const [lastImport, setLastImport] = useState<LastImport | null>(null);
    const [leftover, setLeftover] = useState<string[]>([]);
    const [confirmUndo, setConfirmUndo] = useState(false);
    const { busy, run } = useAction();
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
    const importIds = (
        ids: string[],
        eventKind: Kind,
        eventTitle: string,
        eventBody: string,
        done: (report: Report) => void,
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
                events.reload();
            },
            () =>
                result && result.inserted === 0
                    ? `Nothing new: ${reportText(result)}`
                    : result
                      ? reportText(result)
                      : "Done.",
        );
    };
    const pastedIds = parseIdPaste(raw);
    const pasted = pastedIds.valid;
    const targeted = parseIdPaste(messageIds).valid;
    const importLink = hasLink(`${title} ${body}`);
    const messageLink = hasLink(`${messageTitle} ${messageBody}`);
    const undoImport = (last: LastImport) => {
        let removed = 0;
        return run(
            async () => {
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
                events.reload();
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
            className="max-h-96 overflow-auto rounded-xl border border-divider"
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
        <div className="space-y-8">
            <ItemList height="auto" title="Import IDs" icon="bx-import">
                <form
                    ref={importForm}
                    className="space-y-6 p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void importIds(pasted, kind, title, body, (result) => {
                            setReport(result);
                            // invalid IDs stay in the box to fix
                            setRaw(pastedIds.invalid.join("\n"));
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
                    <p className="text-sm">
                        Add the IDs from the form’s responses, so each student
                        sees “{kindLabels.submitted}” when they check.
                    </p>
                    <div
                        role="group"
                        aria-label="Where the IDs come from"
                        className="flex flex-wrap gap-3"
                    >
                        {(
                            [
                                ["paste", "Paste IDs"],
                                ["sheet", "Import from response sheet"],
                            ] as const
                        ).map(([value, label]) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={source === value}
                                className={`${button} ${source === value ? "!border-beige !text-beige" : ""}`}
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
                    <TextField
                        label="Event message (Markdown, optional)"
                        multiline
                        rows={4}
                        value={body}
                        fullWidth
                        error={importLink}
                        helperText={importLink ? LINK_MESSAGE : undefined}
                        onChange={(event) => setBody(event.target.value)}
                    />
                    <AsyncButton
                        type="submit"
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
                title="Message specific applicants"
                icon="bx-message-square-dots"
            >
                <form
                    className="space-y-6 p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void importIds(
                            targeted,
                            messageKind,
                            messageTitle,
                            messageBody,
                            (result) => {
                                setMessageReport(result);
                                setMessageIds("");
                                setMessageBody("");
                            },
                        );
                    }}
                >
                    <p className="text-sm">
                        Only students with these Anonymity IDs see this, when
                        they check their status. Use Action Needed when they
                        have to do something.
                    </p>
                    <IdListField
                        label="Send to these Anonymity IDs"
                        value={messageIds}
                        onChange={setMessageIds}
                    />
                    <SelectField
                        label="Message type"
                        value={messageKind}
                        onChange={(value) => {
                            const next = value as Kind;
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
                        onChange={(event) =>
                            setMessageTitle(event.target.value)
                        }
                    />
                    <TextField
                        label="Message (Markdown)"
                        multiline
                        rows={5}
                        value={messageBody}
                        fullWidth
                        error={messageLink}
                        helperText={
                            messageLink
                                ? LINK_MESSAGE
                                : "No links here. To share a link, post it as a broadcast update to everyone."
                        }
                        onChange={(event) => setMessageBody(event.target.value)}
                    />
                    <AsyncButton
                        type="submit"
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
                    {messageReport && (
                        <p role="status">
                            Last message: {reportText(messageReport)}
                        </p>
                    )}
                </form>
            </ItemList>
            <ItemList
                height="auto"
                title="Broadcast update"
                icon="bx-broadcast"
            >
                <form
                    className="space-y-6 p-5"
                    onSubmit={(event) => {
                        event.preventDefault();
                        setConfirmBroadcast(true);
                    }}
                >
                    <p>
                        Everyone who opens this application’s status page sees
                        this update, with no Anonymity ID needed.
                    </p>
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
                    <TextField
                        label="Broadcast message (Markdown)"
                        multiline
                        rows={5}
                        value={broadcastBody}
                        fullWidth
                        onChange={(event) =>
                            setBroadcastBody(event.target.value)
                        }
                    />
                    <AsyncButton
                        type="submit"
                        disabled={busy || !broadcastTitle.trim()}
                    >
                        Post broadcast
                    </AsyncButton>
                </form>
            </ItemList>
            <section className="space-y-4" aria-labelledby="posted-heading">
                <h3 id="posted-heading" className="text-xl">
                    Already posted
                </h3>
                {events.loading ? (
                    <PageLoading />
                ) : events.error && !events.data ? (
                    <LoadError retry={events.reload} />
                ) : (
                    <>
                        <details open={imported.length <= 20}>
                            <summary className="cursor-pointer text-typography-1">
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
                        <details open={messages.length <= 20}>
                            <summary className="cursor-pointer text-typography-1">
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
                        <details open>
                            <summary className="cursor-pointer text-typography-1">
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
                                    events.reload();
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
                                    events.reload();
                                }, "Entry deleted.");
                                if (removed) setDeleting(null);
                            }}
                        >
                            Delete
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
