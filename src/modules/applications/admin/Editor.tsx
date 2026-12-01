import { useContext, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dayjs } from "dayjs";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import SelectField from "../../../components/ui/input/SelectField";
import SwitchField from "../../../components/ui/input/SwitchField";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import {
    DateField,
    TimeField,
} from "../../../components/ui/input/DateTimeField";
import { supabase } from "../../../lib/supabaseClient";
import {
    isoToWallClock,
    usesNewYorkTime,
    wallClockToISO,
} from "../../../utils/NewYorkTime";
import MarkdownBody from "../components/MarkdownBody";
import { button, display } from "../components/common";
import useLeaveWarning from "../../../utils/useLeaveWarning";
import { dayDate, longDate } from "../lib/local";
import {
    ActionError,
    STALE_MESSAGE,
    TextField,
    useAction,
    WorkspaceContext,
} from "./shared";
import { slugify } from "./helpers";
// these paths belong to the Apply pages themselves
const RESERVED_SLUGS = ["admin", "setup", "disclosures"];
const FORM_PARAM = /^entry\.[0-9]+$/;
// the same hosts the database allows
const GOOGLE_FORM = /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/;
const FORM_HOST_MESSAGE =
    "Use a Google Forms link that starts with https://docs.google.com/forms/ or https://forms.gle/.";
const SHORT_LINK_MESSAGE =
    "A short forms.gle link can’t fill in the Anonymity ID. Open it, copy the full docs.google.com/forms address from your browser, and paste that here.";
const OWNER_LINK_MESSAGE =
    "Only the application’s owner can change the form link while it’s open.";
const FORM_CLOSE_REMINDER =
    "Also turn off “Accepting responses” in the Google Form’s Responses tab. Epsilon stops linking to the form, but anyone who has the link can still submit until you do.";
// a day picked on its own (or a cleared time) means the start of the day to
// open and the very end of it to close
const startOfDay = (day: Dayjs) => day.hour(0).minute(0).second(0);
const endOfDay = (day: Dayjs) => day.hour(23).minute(59).second(59);
const withDefaultTime =
    (
        previous: Dayjs | null,
        set: (value: Dayjs | null) => void,
        end: boolean,
    ) =>
    (next: Dayjs | null) => {
        if (next && !previous) set(end ? endOfDay(next) : startOfDay(next));
        else set(next);
    };
type Field =
    | "title"
    | "organizer"
    | "slug"
    | "summary"
    | "formUrl"
    | "formIdParam"
    | "dates";
// in form order, for focusing the first problem
const fieldLabels: Record<Field, string> = {
    title: "Title",
    organizer: "Organizer",
    slug: "URL slug",
    summary: "Summary",
    formUrl: "Google Form link",
    formIdParam: "Anonymity ID question (optional)",
    dates: "Deadline date (ET)",
};
// server errors that have a clear fix
const KNOWN_ERRORS: [RegExp, string][] = [
    [
        /can.t reopen because viewer emails were read/,
        "This application can’t reopen because viewer emails were read.",
    ],
    [
        /deadline has already passed/,
        "The deadline has already passed. Set a later deadline first.",
    ],
    [/applications_form_url_check/, FORM_HOST_MESSAGE],
    [/applications_prefill_needs_full_link/, SHORT_LINK_MESSAGE],
    [/only the owner can change the form link/, OWNER_LINK_MESSAGE],
    [
        /anonymity cannot change/,
        "Anonymity can’t change once IDs, views or results exist. Nothing was saved, and your edits are still here.",
    ],
];
function Reason({ id, children }: { id: string; children: string }) {
    return (
        <p id={id} className="w-full text-sm text-yellow sm:w-auto">
            {children}
        </p>
    );
}
type FormState = { dirty: boolean; version?: string };
// rebuilds the form when someone else's change loads and nothing is unsaved
export default function Editor() {
    const workspace = useContext(WorkspaceContext);
    const latest = workspace?.application.updated_at;
    const [form, setForm] = useState<FormState>({
        dirty: false,
        version: latest,
    });
    const [key, setKey] = useState(0);
    // only a newly loaded version counts, not the one from before your save
    const seen = useRef(latest);
    useEffect(() => {
        if (form.dirty || latest === seen.current) return;
        seen.current = latest;
        if (!latest || latest === form.version) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setForm({ dirty: false, version: latest });
        setKey((k) => k + 1);
    }, [form, latest]);
    return <EditorForm key={key} onState={setForm} />;
}
function EditorForm({ onState }: { onState: (state: FormState) => void }) {
    const workspace = useContext(WorkspaceContext);
    const app = workspace?.application;
    const [title, setTitle] = useState(app?.title ?? "");
    const [slug, setSlug] = useState(app?.slug ?? "");
    const [customSlug, setCustomSlug] = useState(Boolean(app));
    const [organizer, setOrganizer] = useState(
        app?.organizer ?? "Student Union",
    );
    const [summary, setSummary] = useState(app?.summary ?? "");
    const [description, setDescription] = useState(app?.description_md ?? "");
    const [formUrl, setFormUrl] = useState(app?.form_url ?? "");
    const [formIdParam, setFormIdParam] = useState(app?.form_id_param ?? "");
    const [anonymity, setAnonymity] = useState(app?.anonymity ?? "hybrid");
    const [opens, setOpens] = useState(
        app?.opens_at ? isoToWallClock(app.opens_at) : null,
    );
    const [deadline, setDeadline] = useState(
        app?.deadline ? isoToWallClock(app.deadline) : null,
    );
    const [preview, setPreview] = useState(true);
    const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
    const [submitted, setSubmitted] = useState(false);
    const [confirm, setConfirm] = useState<
        "close" | "delete" | "open" | "reopen" | null
    >(null);
    // the updated_at this page last loaded or saved
    const [version, setVersion] = useState(app?.updated_at);
    const { busy, run } = useAction();
    const navigate = useNavigate();
    const reasonId = useId();
    const status = app?.status ?? "draft";
    const owner = workspace?.owner ?? true;
    const linkLocked = status === "open" && !owner;
    const trimmedUrl = formUrl.trim();
    const snapshot = JSON.stringify([
        title,
        slug,
        organizer,
        summary,
        description,
        formUrl,
        formIdParam,
        anonymity,
        opens ? wallClockToISO(opens) : null,
        deadline ? wallClockToISO(deadline) : null,
    ]);
    const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
    const dirty = snapshot !== savedSnapshot;
    useLeaveWarning(dirty);
    useEffect(() => onState({ dirty, version }), [dirty, version, onState]);
    const errors: Partial<Record<Field, string>> = {
        title: !title.trim()
            ? "Enter a title."
            : title.length > 128
              ? "Keep the title to 128 characters."
              : undefined,
        organizer: !organizer.trim()
            ? "Enter who runs this application."
            : organizer.length > 80
              ? "Keep the organizer to 80 characters."
              : undefined,
        slug: !/^[a-z0-9-]{1,64}$/.test(slug)
            ? "Use 1–64 lowercase letters, numbers and hyphens."
            : RESERVED_SLUGS.includes(slug)
              ? "That URL is used by the Apply pages. Pick another."
              : undefined,
        summary:
            summary.length > 600
                ? "Keep the summary to 600 characters."
                : undefined,
        formUrl:
            trimmedUrl && !GOOGLE_FORM.test(trimmedUrl)
                ? FORM_HOST_MESSAGE
                : trimmedUrl.startsWith("https://forms.gle/") &&
                    formIdParam.trim()
                  ? SHORT_LINK_MESSAGE
                  : undefined,
        formIdParam:
            formIdParam.trim() && !FORM_PARAM.test(formIdParam.trim())
                ? "Use the form’s entry parameter, like entry.123456789."
                : undefined,
        dates:
            opens && deadline && !deadline.isAfter(opens)
                ? "The deadline must be after the opening time."
                : undefined,
    };
    const valid = Object.values(errors).every((error) => !error);
    const shown = (field: Field) =>
        (touched[field] || submitted) && errors[field]
            ? errors[field]
            : undefined;
    const touch = (field: Field) => () =>
        setTouched((current) => ({ ...current, [field]: true }));
    const deadlinePassed = Boolean(
        deadline && !deadline.isAfter(isoToWallClock(new Date().toISOString())),
    );
    const save = (next: string, success = "Application saved.") => {
        setSubmitted(true);
        if (!valid) {
            const first = (Object.keys(fieldLabels) as Field[]).find(
                (field) => errors[field],
            );
            if (first)
                setTimeout(() =>
                    document
                        .querySelector<HTMLElement>(
                            `main [aria-label="${fieldLabels[first]}"]`,
                        )
                        ?.focus(),
                );
        }
        return run(async () => {
            if (!valid)
                throw new ActionError("Fix the highlighted fields first.");
            if (next === "open" && !trimmedUrl)
                throw new ActionError("Add a form link to open.");
            const values = {
                title: title.trim(),
                slug,
                organizer: organizer.trim(),
                summary,
                description_md: description,
                form_url: trimmedUrl || null,
                form_id_param: formIdParam.trim() || null,
                anonymity,
                opens_at: opens ? wallClockToISO(opens) : null,
                deadline: deadline ? wallClockToISO(deadline) : null,
                status: next,
            };
            const explain = (error: { code?: string; message?: string }) => {
                if (error.code === "23505")
                    throw new ActionError("That URL slug is already taken.");
                if (
                    error.code === "23514" &&
                    /deadline/.test(error.message ?? "")
                )
                    throw new ActionError(
                        "The deadline must be after the opening time.",
                    );
                for (const [pattern, text] of KNOWN_ERRORS)
                    if (pattern.test(error.message ?? ""))
                        throw new ActionError(text);
                throw new Error();
            };
            if (app) {
                // only if nobody changed it since this page loaded
                let update = supabase
                    .from("applications")
                    .update(values)
                    .eq("id", app.id)
                    .eq("status", status);
                if (version) update = update.eq("updated_at", version);
                const { data, error } = await update.select("id,updated_at");
                if (error) explain(error);
                if (!data?.length)
                    throw new ActionError(
                        `${STALE_MESSAGE} Your edits are still here.`,
                    );
                setVersion(data[0].updated_at);
                setSavedSnapshot(snapshot);
                workspace.reload();
            } else {
                const { data, error } = await supabase
                    .from("applications")
                    .insert(values)
                    .select("id")
                    .single();
                if (error) explain(error);
                if (!data) throw new Error();
                setSavedSnapshot(snapshot);
                navigate(`/apply/admin/${data.id}`, {
                    state: { created: true },
                });
            }
        }, success);
    };
    const remove = () =>
        run(async () => {
            if (!app) return;
            const { data, error } = await supabase
                .from("applications")
                .delete()
                .eq("id", app.id)
                .eq("status", "draft")
                .select("id");
            if (error || !data?.length)
                throw new ActionError(
                    "Only drafts can be deleted. Reload and try again.",
                );
            setSavedSnapshot(snapshot);
            navigate("/apply/admin");
        }, "Draft deleted.");
    // why the lifecycle button is unavailable, shown next to it
    const openReason = !valid
        ? "Fix the highlighted fields to open."
        : !trimmedUrl
          ? "Add a form link to open."
          : deadlinePassed
            ? "The deadline has passed. Set a later deadline to open."
            : "";
    const reopenReason = app?.viewers_read_at
        ? `Viewer emails were read on ${dayDate(app.viewers_read_at)}, so this application can’t reopen.`
        : !valid
          ? "Fix the highlighted fields to reopen."
          : deadlinePassed
            ? "The deadline has passed. Set a later deadline to reopen."
            : "";
    return (
        <form
            className="space-y-6"
            noValidate
            onSubmit={(event) => {
                event.preventDefault();
                void save(
                    status,
                    status === "draft" ? "Draft saved." : undefined,
                );
            }}
        >
            {!app && (
                <h2 className={`${display} text-4xl leading-tight`}>
                    New application
                </h2>
            )}
            <div className="grid gap-6 sm:grid-cols-2">
                <TextField
                    label="Title"
                    value={title}
                    maxLength={128}
                    required
                    fullWidth
                    error={Boolean(shown("title"))}
                    helperText={shown("title")}
                    onBlur={touch("title")}
                    onChange={(event) => {
                        setTitle(event.target.value);
                        if (!customSlug) setSlug(slugify(event.target.value));
                    }}
                />
                <TextField
                    label="Organizer"
                    value={organizer}
                    maxLength={80}
                    required
                    fullWidth
                    error={Boolean(shown("organizer"))}
                    helperText={shown("organizer")}
                    onBlur={touch("organizer")}
                    onChange={(event) => setOrganizer(event.target.value)}
                />
                <TextField
                    label="URL slug"
                    value={slug}
                    disabled={status !== "draft"}
                    fullWidth
                    error={Boolean(shown("slug"))}
                    helperText={
                        shown("slug") ??
                        `Students see /apply/${slug || "…"}. Lowercase letters, numbers and hyphens; editable only while a draft.`
                    }
                    onBlur={touch("slug")}
                    onChange={(event) => {
                        setCustomSlug(true);
                        setSlug(event.target.value);
                    }}
                />
                <div className="space-y-2">
                    <SelectField
                        label="Anonymity"
                        value={anonymity}
                        onChange={(value) =>
                            setAnonymity(value as "hybrid" | "full")
                        }
                        options={[
                            { value: "hybrid", label: "Hybrid anonymity" },
                            { value: "full", label: "Full anonymity" },
                        ]}
                        disabled={status !== "draft"}
                        fullWidth
                    />
                    <p className="text-sm">
                        {anonymity === "hybrid"
                            ? "Hybrid: Epsilon keeps a list of who opened Apply Now, with no times, so you can email likely applicants after it closes."
                            : "Full: nothing about viewers is kept, so you can only reach applicants by messaging everyone."}{" "}
                        Applicants are anonymous either way. Fixed once opened.
                    </p>
                </div>
            </div>
            <TextField
                label="Summary"
                value={summary}
                multiline
                rows={3}
                maxLength={600}
                fullWidth
                error={Boolean(shown("summary"))}
                helperText={
                    shown("summary") ?? `${summary.length}/600, shown on cards.`
                }
                onBlur={touch("summary")}
                onChange={(event) => setSummary(event.target.value)}
            />
            <TextField
                label="Description (Markdown)"
                value={description}
                multiline
                rows={8}
                fullWidth
                onChange={(event) => setDescription(event.target.value)}
            />
            <SwitchField
                label="Show description preview"
                checked={preview}
                onChange={setPreview}
            />
            {preview && (
                <section
                    aria-label="Description preview"
                    className="rounded-xl border border-divider bg-layer-1 p-6"
                >
                    <MarkdownBody showDropped>
                        {description || "Description preview will appear here."}
                    </MarkdownBody>
                </section>
            )}
            <TextField
                label="Google Form link"
                value={formUrl}
                type="url"
                fullWidth
                disabled={linkLocked}
                error={Boolean(shown("formUrl"))}
                helperText={
                    shown("formUrl") ??
                    (linkLocked
                        ? OWNER_LINK_MESSAGE
                        : "Needed to open. Use the full docs.google.com/forms link so the ID can be filled in.")
                }
                onBlur={touch("formUrl")}
                onChange={(event) => setFormUrl(event.target.value)}
            />
            {/https:\/\/(docs\.google\.com\/forms|forms\.gle)/.test(
                formUrl,
            ) && (
                <p className="text-yellow">
                    Make sure the Google Form doesn’t collect email addresses
                    and has no file upload questions. File uploads make
                    applicants sign in to Google, and Google adds their name to
                    each uploaded file.
                </p>
            )}
            <TextField
                label="Anonymity ID question (optional)"
                value={formIdParam}
                fullWidth
                placeholder="entry.123456789"
                disabled={linkLocked}
                error={Boolean(shown("formIdParam"))}
                helperText={
                    shown("formIdParam") ??
                    "Fills in the student’s Anonymity ID for them. In the form, choose ⋮ › Get pre-filled link, type anything in the ID question, copy the link, and paste the entry.… part here."
                }
                onBlur={touch("formIdParam")}
                onChange={(event) => setFormIdParam(event.target.value)}
            />
            <div className="grid gap-6 sm:grid-cols-2">
                <DateField
                    label="Opens date (ET)"
                    value={opens}
                    onChange={(value) => {
                        touch("dates")();
                        withDefaultTime(opens, setOpens, false)(value);
                    }}
                    sx={{ width: "100%" }}
                />
                <TimeField
                    label="Opens time (ET)"
                    value={opens}
                    // clearing the time keeps the date
                    onChange={(value) =>
                        setOpens(value ?? (opens ? startOfDay(opens) : null))
                    }
                    sx={{ width: "100%" }}
                />
                <DateField
                    label="Deadline date (ET)"
                    value={deadline}
                    onChange={(value) => {
                        touch("dates")();
                        withDefaultTime(deadline, setDeadline, true)(value);
                    }}
                    sx={{ width: "100%" }}
                />
                <TimeField
                    label="Deadline time (ET)"
                    value={deadline}
                    onChange={(value) =>
                        setDeadline(
                            value
                                ? // 11:59 PM means the whole minute
                                  value.hour() === 23 && value.minute() === 59
                                    ? value.second(59)
                                    : value
                                : deadline
                                  ? endOfDay(deadline)
                                  : null,
                        )
                    }
                    sx={{ width: "100%" }}
                />
            </div>
            {shown("dates") && (
                <p role="alert" className="text-red">
                    {shown("dates")}
                </p>
            )}
            <p className="text-sm">
                Type dates as MM/DD/YYYY and times as hh:mm AM, or use the
                pickers. Times are New York time (ET)
                {usesNewYorkTime() ? "." : ", not your device’s time zone."} A
                deadline with no time closes at 11:59:59 PM. Open applications
                close automatically at the deadline, within about five minutes.
            </p>
            {submitted && !valid && (
                <p role="alert" className="text-yellow">
                    Fix the highlighted fields before saving.
                </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
                <AsyncButton disabled={busy} type="submit">
                    {!app
                        ? "Create draft"
                        : status === "draft"
                          ? "Save draft"
                          : "Save changes"}
                </AsyncButton>
                {status === "draft" && (
                    <>
                        <AsyncButton
                            disabled={busy || Boolean(openReason)}
                            aria-describedby={
                                openReason ? `${reasonId}-open` : undefined
                            }
                            onClick={() => setConfirm("open")}
                        >
                            Open
                        </AsyncButton>
                        {app && (
                            <AsyncButton
                                color="error"
                                disabled={busy}
                                onClick={() => setConfirm("delete")}
                            >
                                Delete draft
                            </AsyncButton>
                        )}
                        {openReason && (
                            <Reason id={`${reasonId}-open`}>
                                {openReason}
                            </Reason>
                        )}
                    </>
                )}
                {status === "open" && (
                    <AsyncButton
                        disabled={busy || !valid}
                        onClick={() => setConfirm("close")}
                    >
                        Close
                    </AsyncButton>
                )}
                {status === "closed" && (
                    <>
                        <AsyncButton
                            disabled={busy || Boolean(reopenReason)}
                            aria-describedby={
                                reopenReason ? `${reasonId}-reopen` : undefined
                            }
                            onClick={() => setConfirm("reopen")}
                        >
                            Reopen
                        </AsyncButton>
                        {reopenReason && (
                            <Reason id={`${reasonId}-reopen`}>
                                {reopenReason}
                            </Reason>
                        )}
                    </>
                )}
            </div>
            {status === "closed" && (
                <div className="space-y-3 text-sm">
                    {app?.form_url && (
                        <p role="note" className="text-yellow">
                            {FORM_CLOSE_REMINDER}
                        </p>
                    )}
                    <p>
                        Release results from the Results tab. A closed
                        application can reopen only with a deadline in the
                        future, and never after viewer emails have been read.
                    </p>
                </div>
            )}
            <ContentDialog
                title={
                    confirm === "delete"
                        ? "Delete this draft?"
                        : confirm === "open"
                          ? "Open this application?"
                          : confirm === "reopen"
                            ? "Reopen this application?"
                            : "Close this application?"
                }
                open={Boolean(confirm)}
                onClose={() => setConfirm(null)}
                actions={
                    <>
                        <button
                            type="button"
                            className={button}
                            onClick={() => setConfirm(null)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            color={confirm === "delete" ? "error" : undefined}
                            disabled={busy}
                            onClick={async () => {
                                const done =
                                    confirm === "delete"
                                        ? await remove()
                                        : confirm === "close"
                                          ? await save(
                                                "closed",
                                                `Application closed. ${FORM_CLOSE_REMINDER}`,
                                            )
                                          : await save(
                                                "open",
                                                confirm === "open"
                                                    ? "Application opened."
                                                    : "Application reopened.",
                                            );
                                if (done) setConfirm(null);
                            }}
                        >
                            {confirm === "delete"
                                ? "Delete draft"
                                : confirm === "open"
                                  ? "Open now"
                                  : confirm === "reopen"
                                    ? "Reopen now"
                                    : "Close now"}
                        </AsyncButton>
                    </>
                }
            >
                {confirm === "delete" ? (
                    <p>{`${title || "This draft"} will be deleted. This can’t be undone.`}</p>
                ) : confirm === "close" ? (
                    <div className="space-y-3">
                        <p>
                            Students won’t be able to open the form from Epsilon
                            any more. You can reopen it later, unless the
                            deadline passes or viewer emails are read first.
                        </p>
                        <p className="text-yellow">{FORM_CLOSE_REMINDER}</p>
                    </div>
                ) : confirm === "open" ? (
                    <div className="space-y-3">
                        <p>
                            Students can apply{" "}
                            {opens &&
                            opens.isAfter(
                                isoToWallClock(new Date().toISOString()),
                            )
                                ? `from ${longDate(wallClockToISO(opens))}`
                                : "right away"}
                            {deadline
                                ? ` until ${longDate(wallClockToISO(deadline))}`
                                : ""}
                            . Any unsaved edits are saved too.
                        </p>
                        <p>
                            The URL slug and the anonymity setting can’t change
                            once it’s open.
                        </p>
                    </div>
                ) : (
                    <p>
                        Students can apply again
                        {deadline
                            ? ` until ${longDate(wallClockToISO(deadline))}`
                            : ""}
                        . Any unsaved edits are saved too.
                    </p>
                )}
            </ContentDialog>
        </form>
    );
}
