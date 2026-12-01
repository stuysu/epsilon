import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import SelectField from "../../../components/ui/input/SelectField";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import { downloadCsv } from "../../../utils/csv";
import { button, LoadError, PageLoading, primary } from "../components/common";
import { longDate } from "../lib/local";
import {
    ActionError,
    AdminApplication,
    ADMIN_COLUMNS,
    fetchAll,
    LIST_COLUMNS,
    ListedApplication,
    TextField,
    useAction,
    useAdminLoad,
} from "./shared";
import { nextStep, slugify, statusLabel } from "./helpers";
const FILTERS = [
    { value: "active", label: "All but archived" },
    { value: "draft", label: "Drafts" },
    { value: "open", label: "Open" },
    { value: "closed", label: "Closed" },
    { value: "results_released", label: "Results released" },
    { value: "archived", label: "Archived" },
];
const RESERVED_SLUGS = ["admin", "setup", "disclosures"];
const COPY_PARTS = [
    ["text", "Summary and description"],
    ["messages", "Acceptance and rejection messages"],
    ["form", "Google Form link and ID question"],
    ["dates", "Opening date and deadline"],
] as const;
type CopyPart = (typeof COPY_PARTS)[number][0];
type Counts = { submitted: number; accepted: number; rejected: number };
// a suggested slug for the next cycle, which the admin can change
const nextSlug = (app: ListedApplication, taken: Set<string>) => {
    const base = (slugify(app.title) || app.slug)
        .slice(0, 58)
        .replace(/-$/, "");
    const year = new Date().getFullYear();
    for (const candidate of [
        `${base}-${year}`,
        `${base}-${year + 1}`,
        `${base}-2`,
    ])
        if (!taken.has(candidate)) return candidate;
    return "";
};
const dateCell = (value: string | null) => value ?? "";
export default function ApplicationList() {
    const [organizer, setOrganizer] = useState("all");
    const [filter, setFilter] = useState("active");
    const [archiving, setArchiving] = useState<ListedApplication | null>(null);
    const [deleting, setDeleting] = useState<ListedApplication | null>(null);
    const [copying, setCopying] = useState<ListedApplication | null>(null);
    const [copyTitle, setCopyTitle] = useState("");
    const [copySlug, setCopySlug] = useState("");
    const [copyParts, setCopyParts] = useState<Record<CopyPart, boolean>>({
        text: true,
        messages: true,
        form: false,
        dates: false,
    });
    const { busy, run } = useAction();
    const navigate = useNavigate();
    const loader = useCallback(async () => {
        const [apps, counts, results] = await Promise.all([
            supabase
                .from("applications")
                .select(LIST_COLUMNS)
                .order("created_at", { ascending: false }),
            supabase.rpc("get_application_submission_counts"),
            fetchAll<{ application_id: number; decision: string }>((from, to) =>
                supabase
                    .from("application_results")
                    .select("application_id,decision")
                    .order("application_id")
                    .order("anonymity_id")
                    .range(from, to),
            ),
        ]);
        if (apps.error || counts.error) throw new Error();
        const byApp = new Map<number, Counts>();
        const entry = (id: number) => {
            if (!byApp.has(id))
                byApp.set(id, { submitted: 0, accepted: 0, rejected: 0 });
            return byApp.get(id)!;
        };
        for (const row of (counts.data ?? []) as {
            application_id: number;
            submitted: number;
        }[])
            entry(row.application_id).submitted = Number(row.submitted);
        for (const row of results)
            if (row.decision === "accepted")
                entry(row.application_id).accepted++;
            else if (row.decision === "rejected")
                entry(row.application_id).rejected++;
        return {
            applications: (apps.data ?? []) as unknown as ListedApplication[],
            counts: byApp,
        };
    }, []);
    const { data, loading, error, reload } = useAdminLoad(loader);
    if (loading) return <PageLoading />;
    if (error || !data) return <LoadError retry={reload} />;
    const countsFor = (id: number) =>
        data.counts.get(id) ?? { submitted: 0, accepted: 0, rejected: 0 };
    const organizers = [
        ...new Set(data.applications.map((app) => app.organizer)),
    ].sort();
    const slugs = new Set(data.applications.map((app) => app.slug));
    const slugError = !/^[a-z0-9-]{1,64}$/.test(copySlug)
        ? "Use 1–64 lowercase letters, numbers and hyphens."
        : RESERVED_SLUGS.includes(copySlug)
          ? "That URL is used by the Apply pages. Pick another."
          : slugs.has(copySlug)
            ? "That URL slug is already taken."
            : "";
    const titleError = !copyTitle.trim()
        ? "Enter a title."
        : copyTitle.length > 128
          ? "Keep the title to 128 characters."
          : "";
    const startCopy = (app: ListedApplication) => {
        setCopyTitle(app.title);
        setCopySlug(nextSlug(app, slugs));
        setCopying(app);
    };
    // a new cycle as a draft, with only the parts the admin picked
    const duplicate = async (app: ListedApplication) => {
        let id = 0;
        const done = await run(async () => {
            const { data: full, error: loadError } = await supabase
                .from("applications")
                .select(ADMIN_COLUMNS)
                .eq("id", app.id)
                .single();
            if (loadError || !full) throw new Error();
            const source = full as unknown as AdminApplication;
            const { data: copy, error } = await supabase
                .from("applications")
                .insert({
                    title: copyTitle.trim(),
                    organizer: source.organizer,
                    slug: copySlug,
                    anonymity: source.anonymity,
                    status: "draft",
                    ...(copyParts.text && {
                        summary: source.summary,
                        description_md: source.description_md,
                    }),
                    ...(copyParts.messages && {
                        acceptance_md: source.acceptance_md,
                        rejection_md: source.rejection_md,
                    }),
                    ...(copyParts.form && {
                        form_url: source.form_url,
                        form_id_param: source.form_id_param,
                    }),
                    ...(copyParts.dates && {
                        opens_at: source.opens_at,
                        deadline: source.deadline,
                    }),
                })
                .select("id")
                .single();
            if (error?.code === "23505")
                throw new ActionError(
                    "That URL slug is already taken. Pick another.",
                );
            if (error || !copy) throw new Error();
            id = copy.id;
        }, "Copied as a draft. Check the dates and form link before opening.");
        if (done)
            navigate(`/apply/admin/${id}`, {
                state: { created: true },
            });
    };
    const setStatus = (
        app: ListedApplication,
        from: string,
        to: string,
        success: string,
    ) =>
        run(async () => {
            const { data: rows, error } = await supabase
                .from("applications")
                .update({ status: to })
                .eq("id", app.id)
                .eq("status", from)
                .select("id");
            if (error?.message?.includes("delete a draft"))
                throw new ActionError(
                    "Drafts can’t be archived. Delete the draft instead.",
                );
            if (error?.message?.includes("released results can only"))
                throw new ActionError(
                    "Results were released, so this application can only be archived.",
                );
            if (error?.message?.includes("only be unarchived"))
                throw new ActionError(
                    "An archived application can only be unarchived to Closed.",
                );
            if (error) throw new Error();
            if (!rows?.length)
                throw new ActionError(
                    "This application changed since the list loaded. Reload and try again.",
                );
            reload();
        }, success);
    const exportCycle = () => {
        const day = new Date().toISOString().slice(0, 10);
        downloadCsv(`applications-${day}.csv`, [
            [
                "Title",
                "Organizer",
                "Slug",
                "Status",
                "Anonymity",
                "Opens",
                "Deadline",
                "Results released",
                "Created",
                "Submitted IDs",
                "Accepted",
                "Rejected",
            ],
            ...data.applications.map((app) => {
                const counts = countsFor(app.id);
                return [
                    app.title,
                    app.organizer,
                    app.slug,
                    statusLabel(app.status),
                    app.anonymity === "hybrid" ? "Hybrid" : "Full",
                    dateCell(app.opens_at),
                    dateCell(app.deadline),
                    dateCell(app.results_released_at),
                    dateCell(app.created_at),
                    counts.submitted,
                    counts.accepted,
                    counts.rejected,
                ];
            }),
        ]);
    };
    const shownApps = data.applications.filter(
        (app) =>
            (organizer === "all" || app.organizer === organizer) &&
            (filter === "active"
                ? app.status !== "archived"
                : app.status === filter),
    );
    const archivingReleased = Boolean(archiving?.results_released_at);
    return (
        <>
            <div className="mb-7 flex flex-wrap items-center justify-between gap-5">
                <div className="w-full sm:w-56">
                    <SelectField
                        label="Status"
                        value={filter}
                        onChange={setFilter}
                        options={FILTERS}
                        fullWidth
                    />
                </div>
                <div className="w-full sm:w-72">
                    <SelectField
                        label="Organizer filter"
                        value={organizer}
                        onChange={setOrganizer}
                        options={[
                            { value: "all", label: "All organizers" },
                            ...organizers.map((name) => ({
                                value: name,
                                label: name,
                            })),
                        ]}
                        fullWidth
                    />
                </div>
                <div className="flex flex-wrap gap-3 sm:ml-auto">
                    <button
                        type="button"
                        className={button}
                        disabled={!data.applications.length}
                        onClick={exportCycle}
                    >
                        <i className="bx bx-download" aria-hidden="true" />
                        Export all as CSV
                    </button>
                    <Link className={primary} to="/apply/admin/new">
                        <i className="bx bx-plus" aria-hidden="true" />
                        New application
                    </Link>
                </div>
            </div>
            <div
                className="overflow-x-auto rounded-xl border border-divider"
                tabIndex={0}
                role="region"
                aria-label="Applications table"
            >
                <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
                    <thead className="bg-layer-2">
                        <tr>
                            {[
                                "Title",
                                "Status",
                                "Next step",
                                "Anonymity",
                                "Opens",
                                "Deadline",
                                "Submitted",
                                "Actions",
                            ].map((label) => (
                                <th className="p-4" key={label} scope="col">
                                    {label}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {shownApps.map((app) => {
                            const counts = countsFor(app.id);
                            const step = nextStep({
                                ...app,
                                submitted: counts.submitted,
                                decided: counts.accepted + counts.rejected,
                            });
                            return (
                                <tr
                                    key={app.id}
                                    className="border-t border-divider"
                                >
                                    <td className="p-4">
                                        <p className="mb-1 text-xs">
                                            {app.organizer}
                                        </p>
                                        <Link
                                            className="text-beige"
                                            to={`/apply/admin/${app.id}`}
                                        >
                                            {app.title}
                                        </Link>
                                    </td>
                                    <td className="p-4">
                                        <span className="whitespace-nowrap rounded border border-divider px-2 py-1">
                                            {statusLabel(app.status)}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        {step || (
                                            <>
                                                <span aria-hidden="true">
                                                    —
                                                </span>
                                                <span className="sr-only">
                                                    Nothing to do
                                                </span>
                                            </>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        {app.anonymity === "hybrid"
                                            ? "Hybrid"
                                            : "Full"}
                                    </td>
                                    <td className="p-4">
                                        {app.opens_at
                                            ? longDate(app.opens_at)
                                            : "When opened"}
                                    </td>
                                    <td className="p-4">
                                        {app.deadline
                                            ? longDate(app.deadline)
                                            : "—"}
                                    </td>
                                    <td className="p-4 tabular-nums">
                                        {counts.submitted}
                                    </td>
                                    <td className="p-4">
                                        <div className="flex gap-2">
                                            <AsyncButton
                                                disabled={busy}
                                                onClick={() => startCopy(app)}
                                            >
                                                Duplicate
                                                <span className="sr-only">
                                                    {" "}
                                                    {app.title}
                                                </span>
                                            </AsyncButton>
                                            {app.status === "draft" ? (
                                                <AsyncButton
                                                    color="error"
                                                    disabled={busy}
                                                    onClick={() =>
                                                        setDeleting(app)
                                                    }
                                                >
                                                    Delete
                                                    <span className="sr-only">
                                                        {" "}
                                                        {app.title}
                                                    </span>
                                                </AsyncButton>
                                            ) : app.status === "archived" ? (
                                                !app.results_released_at && (
                                                    <AsyncButton
                                                        disabled={busy}
                                                        onClick={() =>
                                                            setStatus(
                                                                app,
                                                                "archived",
                                                                "closed",
                                                                "Application unarchived. It’s closed now.",
                                                            )
                                                        }
                                                    >
                                                        Unarchive
                                                        <span className="sr-only">
                                                            {" "}
                                                            {app.title}
                                                        </span>
                                                    </AsyncButton>
                                                )
                                            ) : app.status === "open" ? null : (
                                                // close first, so the form gets turned off too
                                                <AsyncButton
                                                    disabled={busy}
                                                    onClick={() =>
                                                        setArchiving(app)
                                                    }
                                                >
                                                    Archive
                                                    <span className="sr-only">
                                                        {" "}
                                                        {app.title}
                                                    </span>
                                                </AsyncButton>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
            {shownApps.length === 0 && (
                <p className="p-6">
                    {data.applications.length === 0
                        ? "No applications yet. Create a draft to get started."
                        : "No applications match these filters."}
                </p>
            )}
            <ContentDialog
                title="Archive application?"
                open={Boolean(archiving)}
                onClose={() => setArchiving(null)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setArchiving(null)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={async () => {
                                if (!archiving) return;
                                const archived = await setStatus(
                                    archiving,
                                    archiving.status,
                                    "archived",
                                    "Application archived.",
                                );
                                if (archived) setArchiving(null);
                            }}
                        >
                            Archive
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    {archivingReleased ? (
                        <>
                            Archiving{" "}
                            <strong className="text-typography-1">
                                {archiving?.title}
                            </strong>{" "}
                            moves it out of the active list. Students can still
                            see their released results. Since results were
                            released, it can’t be unarchived.
                        </>
                    ) : (
                        <>
                            Archiving{" "}
                            <strong className="text-typography-1">
                                {archiving?.title}
                            </strong>{" "}
                            hides it from students. Results were never released,
                            so you can unarchive it later. It comes back closed.
                        </>
                    )}
                </p>
            </ContentDialog>
            <ContentDialog
                title="Delete this draft?"
                open={Boolean(deleting)}
                onClose={() => setDeleting(null)}
                actions={
                    <>
                        <button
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
                                    const { data: rows, error } = await supabase
                                        .from("applications")
                                        .delete()
                                        .eq("id", deleting.id)
                                        .eq("status", "draft")
                                        .select("id");
                                    if (error || !rows?.length)
                                        throw new ActionError(
                                            "Only drafts can be deleted. Reload and try again.",
                                        );
                                    reload();
                                }, "Draft deleted.");
                                if (removed) setDeleting(null);
                            }}
                        >
                            Delete draft
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    <strong className="text-typography-1">
                        {deleting?.title}
                    </strong>{" "}
                    will be deleted. This can’t be undone.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Duplicate application"
                open={Boolean(copying)}
                onClose={() => setCopying(null)}
                actions={
                    <>
                        <button
                            className={button}
                            onClick={() => setCopying(null)}
                        >
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={busy || Boolean(slugError || titleError)}
                            onClick={async () => {
                                if (copying) await duplicate(copying);
                            }}
                        >
                            Create draft copy
                        </AsyncButton>
                    </>
                }
            >
                <div className="space-y-5">
                    <p>
                        The copy starts as a draft for a new cycle. Submissions,
                        results and reviewers aren’t copied.
                    </p>
                    <TextField
                        label="Title"
                        value={copyTitle}
                        maxLength={128}
                        fullWidth
                        error={Boolean(titleError)}
                        helperText={titleError || undefined}
                        onChange={(event) => setCopyTitle(event.target.value)}
                    />
                    <TextField
                        label="URL slug"
                        value={copySlug}
                        fullWidth
                        error={Boolean(slugError)}
                        helperText={
                            slugError ||
                            `Students will see /apply/${copySlug}. You can change it until the copy opens.`
                        }
                        onChange={(event) => setCopySlug(event.target.value)}
                    />
                    <fieldset className="space-y-3">
                        <legend className="mb-2 text-typography-1">
                            Also copy
                        </legend>
                        {COPY_PARTS.map(([key, label]) => (
                            <label
                                key={key}
                                className="flex items-center gap-3 text-typography-1"
                            >
                                <input
                                    type="checkbox"
                                    className="h-5 w-5 shrink-0 accent-beige"
                                    checked={copyParts[key]}
                                    onChange={(event) =>
                                        setCopyParts((current) => ({
                                            ...current,
                                            [key]: event.target.checked,
                                        }))
                                    }
                                />
                                {label}
                            </label>
                        ))}
                    </fieldset>
                </div>
            </ContentDialog>
        </>
    );
}
