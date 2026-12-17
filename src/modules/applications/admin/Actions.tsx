import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import AsyncButton from "../../../components/ui/buttons/AsyncButton";
import ContentDialog from "../../../components/ui/overlays/ContentDialog";
import { supabase } from "../../../lib/supabaseClient";
import { button, danger, primary } from "../components/common";
import {
    fetchAll,
    ActionError,
    TextField,
    useAction,
    useWorkspace,
} from "./shared";
import { slugify } from "./helpers";

const RESERVED_SLUGS = ["admin", "setup", "disclosures"];
const COPY_PARTS = [
    ["text", "Summary and description"],
    ["messages", "Acceptance and rejection messages"],
    ["form", "Google Form link and ID question"],
    ["dates", "Opening date and deadline"],
] as const;
type CopyPart = (typeof COPY_PARTS)[number][0];

// a suggested slug for the next cycle, which the admin can change
const nextSlug = (title: string, slug: string, taken: Set<string>) => {
    const base = (slugify(title) || slug).slice(0, 58).replace(/-$/, "");
    const year = new Date().getFullYear();
    for (const candidate of [
        `${base}-${year}`,
        `${base}-${year + 1}`,
        `${base}-2`,
    ])
        if (!taken.has(candidate)) return candidate;
    return "";
};

// Edit, Duplicate, Archive and Delete for one application
export default function Actions() {
    const { application: app, reload } = useWorkspace();
    const [dialog, setDialog] = useState<"archive" | "delete" | "copy" | null>(
        null,
    );
    const [taken, setTaken] = useState<Set<string>>(new Set());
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
    const close = () => setDialog(null);
    const released = Boolean(app.results_released_at);

    const setStatus = (from: string, to: string, success: string) =>
        run(async () => {
            const { data: rows, error } = await supabase
                .from("applications")
                .update({ status: to })
                .eq("id", app.id)
                .eq("status", from)
                .select("id");
            if (error?.message?.includes("released results can only"))
                throw new ActionError(
                    "Results were released, so this application can only be archived.",
                );
            if (error) throw new Error();
            if (!rows?.length)
                throw new ActionError(
                    "This application changed. Reload and try again.",
                );
            reload();
        }, success);

    const remove = () =>
        run(async () => {
            const { data: rows, error } = await supabase
                .from("applications")
                .delete()
                .eq("id", app.id)
                .eq("status", "draft")
                .select("id");
            if (error || !rows?.length)
                throw new ActionError(
                    "Only drafts can be deleted. Reload and try again.",
                );
            navigate("/apply/admin");
        }, "Draft deleted.");

    const lookingUp = useRef(false);
    const [copying, setCopying] = useState(false);
    const [copyError, setCopyError] = useState(false);
    const startCopy = async () => {
        if (lookingUp.current) return;
        lookingUp.current = true;
        setCopying(true);
        setCopyError(false);
        try {
            const data = await fetchAll<{ slug: string }>((from, to) =>
                supabase
                    .from("applications")
                    .select("slug")
                    .order("id")
                    .range(from, to),
            );
            const slugs = new Set(
                (data ?? []).map((row) => row.slug as string),
            );
            setTaken(slugs);
            setCopyTitle(`${app.title} (copy)`.slice(0, 128));
            setCopySlug(nextSlug(app.title, app.slug, slugs));
            setDialog("copy");
        } catch {
            setCopyError(true);
        } finally {
            lookingUp.current = false;
            setCopying(false);
        }
    };
    const slugError = !/^[a-z0-9-]{1,64}$/.test(copySlug)
        ? "Use 1–64 lowercase letters, numbers and hyphens."
        : RESERVED_SLUGS.includes(copySlug)
          ? "That URL is used by the Apply pages. Pick another."
          : taken.has(copySlug)
            ? "That URL slug is already taken."
            : "";
    const titleError = !copyTitle.trim()
        ? "Enter a title."
        : copyTitle.length > 128
          ? "Keep the title to 128 characters."
          : "";
    const duplicate = async () => {
        let id = 0;
        const done = await run(async () => {
            const { data: copy, error } = await supabase
                .from("applications")
                .insert({
                    title: copyTitle.trim(),
                    organizer: app.organizer,
                    slug: copySlug,
                    anonymity: app.anonymity,
                    color: app.color,
                    status: "draft",
                    ...(copyParts.text && {
                        summary: app.summary,
                        description_md: app.description_md,
                    }),
                    ...(copyParts.messages && {
                        acceptance_md: app.acceptance_md,
                        rejection_md: app.rejection_md,
                    }),
                    ...(copyParts.form && {
                        form_url: app.form_url,
                        form_id_param: app.form_id_param,
                    }),
                    ...(copyParts.dates && {
                        opens_at: app.opens_at,
                        deadline: app.deadline,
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
        }, "Copied as a draft.");
        if (done) {
            close();
            navigate(`/apply/admin/${id}`, { state: { created: true } });
        }
    };

    return (
        <>
            <div className="mb-8 flex flex-wrap justify-center gap-2 max-sm:[&>*]:flex-1 sm:gap-3">
                {copyError && (
                    <p role="alert">
                        Couldn’t load application URLs. Try Duplicate again.
                    </p>
                )}
                <Link className={primary} to={`/apply/admin/${app.id}/edit`}>
                    <i className="bx bx-pencil" aria-hidden="true" />
                    Edit
                </Link>
                <button
                    type="button"
                    className={button}
                    disabled={busy || copying}
                    onClick={startCopy}
                >
                    <i className="bx bx-copy" aria-hidden="true" />
                    Duplicate
                </button>
                {app.status === "closed" ||
                app.status === "results_released" ? (
                    <button
                        type="button"
                        className={button}
                        disabled={busy}
                        onClick={() => setDialog("archive")}
                    >
                        <i className="bx bx-archive-in" aria-hidden="true" />
                        Archive
                    </button>
                ) : (
                    app.status === "archived" && (
                        <AsyncButton
                            disabled={busy}
                            onClick={() =>
                                setStatus(
                                    "archived",
                                    released ? "results_released" : "closed",
                                    "Application restored. Submissions remain closed.",
                                )
                            }
                        >
                            Unarchive
                        </AsyncButton>
                    )
                )}
                {app.status === "draft" && (
                    <button
                        type="button"
                        className={danger}
                        disabled={busy}
                        onClick={() => setDialog("delete")}
                    >
                        <i className="bx bx-trash" aria-hidden="true" />
                        Delete
                    </button>
                )}
            </div>
            <ContentDialog
                title="Archive application?"
                open={dialog === "archive"}
                onClose={close}
                actions={
                    <>
                        <button className={button} onClick={close}>
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={async () => {
                                if (
                                    await setStatus(
                                        app.status,
                                        "archived",
                                        "Application archived.",
                                    )
                                )
                                    close();
                            }}
                        >
                            Archive application
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    This hides the application from the student homepage and
                    search.
                    {released &&
                        " Direct links to results will still work."}{" "}
                    You can unarchive it later.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Delete this draft?"
                open={dialog === "delete"}
                onClose={close}
                actions={
                    <>
                        <button className={button} onClick={close}>
                            Cancel
                        </button>
                        <AsyncButton
                            color="error"
                            disabled={busy}
                            onClick={remove}
                        >
                            Delete draft
                        </AsyncButton>
                    </>
                }
            >
                <p>
                    <strong className="text-typography-1">{app.title}</strong>{" "}
                    will be deleted. This can’t be undone.
                </p>
            </ContentDialog>
            <ContentDialog
                title="Duplicate application"
                open={dialog === "copy"}
                onClose={close}
                actions={
                    <>
                        <button className={button} onClick={close}>
                            Cancel
                        </button>
                        <AsyncButton
                            disabled={busy || Boolean(slugError || titleError)}
                            onClick={duplicate}
                        >
                            Create draft copy
                        </AsyncButton>
                    </>
                }
            >
                <div className="space-y-5">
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
                        helperText={slugError || undefined}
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
