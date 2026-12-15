import { uploadAnnouncementImage } from "../../../../components/markup/uploadImage";
import { useSnackbar } from "notistack";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Dayjs } from "dayjs";
import { supabase } from "../../../../lib/supabaseClient";
import { invalidate } from "../../../../lib/useCachedQuery";
import AsyncButton from "../../../../components/ui/buttons/AsyncButton";
import MarkupDisplayer from "../../../../components/markup/MarkupDisplayer";
import MarkupEditor from "../../../../components/markup/MarkupEditor";
import isBlankMarkdown from "../../../../components/markup/isBlankMarkdown";
import { DateField } from "../../../../components/ui/input/DateTimeField";
import UserDialog from "../../../../components/ui/overlays/UserDialog";
import { toNewYork, wallClockToISO } from "../../../../utils/NewYorkTime";
import { PUBLIC_URL, SUPPORT_EMAIL } from "../../../../config/constants";

type AdminAnnouncement = Announcement & {
    ends_at: string | null;
    pinned: boolean;
};

const byPinnedThenNewest = (a: AdminAnnouncement, b: AdminAnnouncement) =>
    Number(b.pinned) - Number(a.pinned) ||
    b.created_at.localeCompare(a.created_at);

const isExpired = (a: AdminAnnouncement) =>
    !!a.ends_at && new Date(a.ends_at) <= new Date();

const ICON_BUTTON =
    "flex size-9 max-sm:size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-typography-2 transition-colors sm:hover:bg-layer-3 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-typography-1";

// long announcements are cut to a few lines until opened
const AnnouncementItem = ({
    announcement,
    onEdit,
    onTogglePin,
    onDelete,
}: {
    announcement: AdminAnnouncement;
    onEdit: () => void;
    onTogglePin?: () => Promise<void>;
    onDelete: () => void;
}) => {
    const expired = isExpired(announcement);
    const bodyRef = useRef<HTMLDivElement>(null);
    const [long, setLong] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [pinning, setPinning] = useState(false);
    const pinned = announcement.pinned && !expired;

    useLayoutEffect(() => {
        const el = bodyRef.current;
        if (el && !expanded) setLong(el.scrollHeight > el.clientHeight + 1);
    }, [announcement.content, expanded]);

    return (
        <article className="rounded-lg bg-layer-2 p-3 shadow-control">
            <div className="flex items-center gap-2">
                <p className="flex min-w-0 flex-1 flex-wrap gap-x-3 text-sm text-typography-2">
                    {pinned && (
                        <span className="text-typography-1">
                            <i aria-hidden="true" className="bx bxs-pin mr-1" />
                            Pinned
                        </span>
                    )}
                    <span>
                        Posted{" "}
                        {toNewYork(announcement.created_at).format("MMM D")}
                    </span>
                    {announcement.ends_at && (
                        <span>
                            {expired ? "Ended" : "Until"}{" "}
                            {toNewYork(announcement.ends_at).format("MMM D")}
                        </span>
                    )}
                </p>
                <div className="-my-1 -mr-1 flex shrink-0">
                    <button
                        type="button"
                        aria-label="Edit"
                        title="Edit"
                        className={ICON_BUTTON}
                        onClick={onEdit}
                    >
                        <i
                            aria-hidden="true"
                            className="bx bx-pencil text-lg"
                        />
                    </button>
                    {onTogglePin && (
                        <button
                            type="button"
                            aria-label={
                                announcement.pinned ? "Unpin" : "Pin to top"
                            }
                            title={announcement.pinned ? "Unpin" : "Pin to top"}
                            aria-pressed={announcement.pinned}
                            disabled={pinning}
                            className={ICON_BUTTON}
                            onClick={async () => {
                                setPinning(true);
                                await onTogglePin();
                                setPinning(false);
                            }}
                        >
                            <i
                                aria-hidden="true"
                                className={`bx ${announcement.pinned ? "bxs-pin text-typography-1" : "bx-pin"} text-lg`}
                            />
                        </button>
                    )}
                    <button
                        type="button"
                        aria-label="Delete"
                        title="Delete"
                        className={`${ICON_BUTTON} text-red`}
                        onClick={onDelete}
                    >
                        <i aria-hidden="true" className="bx bx-trash text-lg" />
                    </button>
                </div>
            </div>
            <div
                ref={bodyRef}
                className={`mt-1 text-sm ${expanded ? "" : "max-h-24 overflow-hidden"} ${long && !expanded ? "[mask-image:linear-gradient(to_bottom,#000_60%,transparent)]" : ""}`}
            >
                <MarkupDisplayer
                    className="wrap-break-word"
                    text={announcement.content}
                />
            </div>
            {long && (
                <button
                    type="button"
                    aria-expanded={expanded}
                    className="mt-1 cursor-pointer rounded-sm text-sm text-accent focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-typography-1"
                    onClick={() => setExpanded((v) => !v)}
                >
                    {expanded ? "Show less" : "Show all"}
                </button>
            )}
        </article>
    );
};

const AnnouncementList = ({
    id,
    title,
    empty,
    announcements,
    onEdit,
    onTogglePin,
    onDelete,
    defaultOpen = true,
}: {
    id: string;
    title: string;
    empty: string;
    announcements: AdminAnnouncement[];
    onEdit: (a: AdminAnnouncement) => void;
    onTogglePin?: (a: AdminAnnouncement) => Promise<void>;
    onDelete: (a: AdminAnnouncement) => void;
    defaultOpen?: boolean;
}) => {
    const [visible, setVisible] = useState(3);
    const [open, setOpen] = useState(defaultOpen);
    return (
        <section aria-labelledby={id} className="flex flex-col gap-2">
            <h2 id={id} className="as-h3 mb-1">
                <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`${id}-list`}
                    onClick={() => setOpen((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-sm text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-typography-1"
                >
                    <span>{title}</span>
                    <i
                        aria-hidden="true"
                        className={`bx bx-chevron-down text-2xl text-typography-2 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
                    />
                </button>
            </h2>
            <div
                id={`${id}-list`}
                hidden={!open}
                className="flex flex-col gap-2"
            >
                {announcements.length === 0 && (
                    <p className="text-typography-2">{empty}</p>
                )}
                {announcements.slice(0, visible).map((announcement) => (
                    <AnnouncementItem
                        key={announcement.id}
                        announcement={announcement}
                        onEdit={() => onEdit(announcement)}
                        onTogglePin={
                            onTogglePin && (() => onTogglePin(announcement))
                        }
                        onDelete={() => onDelete(announcement)}
                    />
                ))}
                {visible < announcements.length && (
                    <div className="mt-1 flex justify-center">
                        <AsyncButton onClick={() => setVisible((v) => v + 3)}>
                            Show More
                        </AsyncButton>
                    </div>
                )}
            </div>
        </section>
    );
};

const Announcements = () => {
    const [content, setContent] = useState("");
    const [editorKey, setEditorKey] = useState(0);
    const [endsOn, setEndsOn] = useState<Dayjs | null>(null);
    const { enqueueSnackbar } = useSnackbar();
    const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
    const [deleting, setDeleting] = useState<AdminAnnouncement | null>(null);
    const [editing, setEditing] = useState<AdminAnnouncement | null>(null);

    useEffect(() => {
        const fetchAnnouncements = async () => {
            const { data, error } = await supabase
                .from("announcements")
                .select("*")
                .order("pinned", { ascending: false })
                .order("created_at", { ascending: false });

            if (error || !data) {
                enqueueSnackbar(
                    `Failed to load announcements. Contact ${SUPPORT_EMAIL} for support.`,
                    { variant: "error" },
                );
                return;
            }

            setAnnouncements(data as AdminAnnouncement[]);
        };

        fetchAnnouncements();
    }, [enqueueSnackbar]);

    const changed = (
        update: (current: AdminAnnouncement[]) => AdminAnnouncement[],
        resort = false,
    ) => {
        setAnnouncements((current) =>
            resort
                ? [...update(current)].sort(byPinnedThenNewest)
                : update(current),
        );
        invalidate(["home", "announcements"]);
    };

    // a half-written new announcement is kept while another one is edited
    const draft = useRef<{ content: string; endsOn: Dayjs | null } | null>(
        null,
    );

    const startEditing = (announcement: AdminAnnouncement | null) => {
        if (announcement && !editing) draft.current = { content, endsOn };
        const restored = announcement ? null : draft.current;
        if (!announcement) draft.current = null;
        setEditing(announcement);
        setContent(announcement?.content ?? restored?.content ?? "");
        setEndsOn(
            announcement
                ? announcement.ends_at
                    ? toNewYork(announcement.ends_at)
                    : null
                : (restored?.endsOn ?? null),
        );
        setEditorKey((k) => k + 1);
        // the editor is above the lists on small screens
        if (announcement) window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const saveAnnouncement = async () => {
        if (isBlankMarkdown(content)) {
            enqueueSnackbar("Announcement cannot be empty.", {
                variant: "error",
            });
            return;
        }

        // shown through the end of the chosen day, New York time; an
        // unchanged date is kept, so past announcements can still be edited
        const sameDate =
            !!editing?.ends_at &&
            !!endsOn &&
            toNewYork(editing.ends_at).isSame(endsOn, "day");
        const ends_at = sameDate
            ? editing!.ends_at
            : endsOn
              ? wallClockToISO(endsOn.endOf("day"))
              : null;
        if (!sameDate && ends_at && new Date(ends_at) <= new Date()) {
            enqueueSnackbar("Pick an end date that hasn't passed.", {
                variant: "error",
            });
            return;
        }

        const { data, error } = editing
            ? await supabase
                  .from("announcements")
                  .update({ content, ends_at })
                  .eq("id", editing.id)
                  .select("*")
                  .single()
            : await supabase
                  .from("announcements")
                  .insert({ content, ends_at })
                  .select("*")
                  .limit(1)
                  .single();

        if (error || !data) {
            enqueueSnackbar(
                `Failed to ${editing ? "save" : "create"} announcement. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }

        const saved = data as AdminAnnouncement;
        startEditing(null);
        changed(
            (current) =>
                editing
                    ? current.map((a) => (a.id === saved.id ? saved : a))
                    : [saved, ...current],
            true,
        );
        enqueueSnackbar(
            editing ? "Announcement updated." : "Announcement posted.",
            { variant: "success" },
        );
    };

    const togglePin = async (announcement: AdminAnnouncement) => {
        const { error } = await supabase
            .from("announcements")
            .update({ pinned: !announcement.pinned })
            .eq("id", announcement.id);

        if (error) {
            enqueueSnackbar(
                `Failed to update announcement. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }

        changed(
            (current) =>
                current.map((a) =>
                    a.id === announcement.id
                        ? { ...a, pinned: !announcement.pinned }
                        : a,
                ),
            true,
        );
    };

    const deleteAnnouncement = async (id: number) => {
        const { error } = await supabase
            .from("announcements")
            .delete()
            .eq("id", id);

        if (error) {
            enqueueSnackbar(
                `Failed to delete announcement. Contact ${SUPPORT_EMAIL} for support.`,
                { variant: "error" },
            );
            return;
        }

        if (editing?.id === id) startEditing(null);
        changed((current) => current.filter((a) => a.id !== id));
        enqueueSnackbar("Announcement deleted.", { variant: "success" });
    };

    const current = announcements.filter((a) => !isExpired(a));
    // most recently ended first
    const past = announcements
        .filter(isExpired)
        .sort((a, b) => (b.ends_at ?? "").localeCompare(a.ends_at ?? ""));

    return (
        <div className={"w-full p-4 sm:p-12"}>
            <h1>StuyActivities Announcements</h1>
            <p className={"mb-10"}>
                Create an announcement to be broadcasted to everyone.
            </p>
            <div className={"flex w-full flex-col gap-8 lg:flex-row"}>
                <div className={"min-w-0 flex-1"}>
                    <MarkupEditor
                        key={editorKey}
                        markdown={content}
                        onChange={setContent}
                        onSubmit={saveAnnouncement}
                        label="Content"
                        placeholder="Write an announcement"
                        submitVerb={editing ? "save" : "post"}
                        tall
                        rich
                        uploadImage={uploadAnnouncementImage}
                    />
                    {/* the date and buttons share a row, wrapping on phones */}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                        <DateField
                            label="End date (optional)"
                            value={endsOn}
                            onChange={setEndsOn}
                            sx={{ width: "100%", maxWidth: "240px" }}
                        />
                        <div className="ml-auto flex gap-2">
                            {editing && (
                                <AsyncButton onClick={() => startEditing(null)}>
                                    Cancel
                                </AsyncButton>
                            )}
                            <AsyncButton onClick={saveAnnouncement}>
                                {editing ? "Save Changes" : "Post Announcement"}
                            </AsyncButton>
                        </div>
                    </div>
                </div>
                <div className="flex w-full flex-col gap-8 lg:w-80 lg:shrink-0 xl:w-96">
                    <AnnouncementList
                        id="current-announcements"
                        title="Current Announcements"
                        empty="No current announcements."
                        onEdit={startEditing}
                        announcements={current}
                        onTogglePin={togglePin}
                        onDelete={setDeleting}
                    />
                    <AnnouncementList
                        id="past-announcements"
                        title="Past Announcements"
                        empty="No past announcements."
                        onEdit={startEditing}
                        announcements={past}
                        onDelete={setDeleting}
                        defaultOpen={false}
                    />
                </div>
            </div>
            <UserDialog
                title="Delete Announcement?"
                description={
                    deleting?.ends_at && isExpired(deleting)
                        ? "This announcement has already ended. Deleting it removes it for good."
                        : "Everyone will stop seeing this announcement, and it can't be brought back."
                }
                imageSrc={`${PUBLIC_URL}/symbols/warning.png`}
                open={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={() => {
                    if (deleting) return deleteAnnouncement(deleting.id);
                }}
                confirmText="Delete Announcement"
            >
                {deleting && (
                    <div className="max-h-40 overflow-y-auto rounded-sm bg-layer-2 p-3">
                        <MarkupDisplayer text={deleting.content} />
                    </div>
                )}
            </UserDialog>
        </div>
    );
};

export default Announcements;
